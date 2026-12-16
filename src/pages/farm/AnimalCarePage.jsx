import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Baby, HeartPulse, Pencil, Save, ShieldPlus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { formatCurrency, formatDate, getTodayISO, round2 } from '../../lib/utils'
import { PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, ConfirmDialog, Modal, PageHeader, StatCard } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  FormButtonSlot,
  InputField,
  SelectField,
} from '../../components/common'

function addDaysISO(iso, days) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return ''
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + days)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

function diffDaysFromToday(iso) {
  if (!iso) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const [y, m, d] = iso.split('-').map(Number)
  const target = new Date(y, m - 1, d)
  return Math.round((target - today) / (1000 * 60 * 60 * 24))
}

const PD_OPTIONS = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'PREGNANT', label: 'Pregnant' },
  { value: 'NOT_PREGNANT', label: 'Not Pregnant' },
]

const HEALTH_TYPE_OPTIONS = [
  { value: 'VACCINATION', label: 'Vaccination' },
  { value: 'TREATMENT', label: 'Treatment' },
  { value: 'DEWORMING', label: 'Deworming' },
]

export function AnimalCarePage() {
  const queryClient = useQueryClient()
  const [tab, setTab] = useState('breeding') // 'breeding' | 'health'

  // Breeding Form
  const [bAnimalId, setBAnimalId] = useState('')
  const [aiDate, setAiDate] = useState(getTodayISO())
  const [bullOrSemen, setBullOrSemen] = useState('')
  const [pdCheckDate, setPdCheckDate] = useState(() => addDaysISO(getTodayISO(), 60))
  const [pdResult, setPdResult] = useState('PENDING')
  const [expectedCalvingDate, setExpectedCalvingDate] = useState(() => addDaysISO(getTodayISO(), 310))
  const [bNotes, setBNotes] = useState('')
  const [savingB, setSavingB] = useState(false)
  const [bPage, setBPage] = useState(1)
  const [bPageSize, setBPageSize] = useState(PAGE_SIZE)

  // Breeding Edit / Delete
  const [editBreeding, setEditBreeding] = useState(null)
  const [updatingB, setUpdatingB] = useState(false)
  const [deleteBreeding, setDeleteBreeding] = useState(null)
  const [deletingB, setDeletingB] = useState(false)

  // Health Form
  const [hAnimalId, setHAnimalId] = useState('')
  const [eventType, setEventType] = useState('VACCINATION')
  const [title, setTitle] = useState('')
  const [eventDate, setEventDate] = useState(getTodayISO())
  const [nextDueDate, setNextDueDate] = useState('')
  const [cost, setCost] = useState('')
  const [hNotes, setHNotes] = useState('')
  const [savingH, setSavingH] = useState(false)
  const [hPage, setHPage] = useState(1)
  const [hPageSize, setHPageSize] = useState(PAGE_SIZE)

  // Health Edit / Delete
  const [editHealth, setEditHealth] = useState(null)
  const [updatingH, setUpdatingH] = useState(false)
  const [deleteHealth, setDeleteHealth] = useState(null)
  const [deletingH, setDeletingH] = useState(false)

  const { data: animals = [] } = useQuery({
    queryKey: ['animals_active'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('animals')
        .select('id, name, tag_number, animal_type')
        .eq('is_active', true)
        .order('tag_number')
      if (error) throw error
      return data ?? []
    },
  })

  const {
    data: breedingEvents = [],
    isLoading: bLoading,
    isFetching: bFetching,
    error: bError,
  } = useQuery({
    queryKey: ['animal_breeding_events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('animal_breeding_events')
        .select('*, animals(id, name, tag_number, animal_type)')
        .order('ai_date', { ascending: false })
        .order('id', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })

  const {
    data: healthEvents = [],
    isLoading: hLoading,
    isFetching: hFetching,
    error: hError,
  } = useQuery({
    queryKey: ['animal_health_events'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('animal_health_events')
        .select('*, animals(id, name, tag_number, animal_type)')
        .order('event_date', { ascending: false })
        .order('id', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })

  const animalOptions = useMemo(
    () =>
      animals.map((a) => ({
        value: String(a.id),
        label: `${a.tag_number} — ${a.name} (${a.animal_type === 'COW' ? 'Cow' : 'Buffalo'})`,
      })),
    [animals]
  )

  const recalcBreedingDates = (animalId, nextAiDate) => {
    const animal = animals.find((a) => String(a.id) === String(animalId))
    const gestationDays = animal?.animal_type === 'COW' ? 280 : 310
    setPdCheckDate(addDaysISO(nextAiDate, 60))
    setExpectedCalvingDate(addDaysISO(nextAiDate, gestationDays))
  }

  // Alerts (next 15 days for PD/Vaccines, next 30 days for Calving)
  const alerts = useMemo(() => {
    const items = []
    for (const b of breedingEvents) {
      if (b.pd_result === 'PENDING' && b.pd_check_date) {
        const diff = diffDaysFromToday(b.pd_check_date)
        if (diff !== null && diff <= 15) {
          items.push({
            id: `pd-${b.id}`,
            label: `${b.animals?.tag_number ?? ''} ${b.animals?.name ?? ''} — PD Check ${
              diff < 0 ? `${Math.abs(diff)}d overdue` : diff === 0 ? 'Today' : `in ${diff}d`
            }`,
            tone: diff <= 0 ? 'rose' : 'amber',
          })
        }
      }
      if (b.pd_result === 'PREGNANT' && !b.actual_calving_date && b.expected_calving_date) {
        const diff = diffDaysFromToday(b.expected_calving_date)
        if (diff !== null && diff <= 30) {
          items.push({
            id: `calv-${b.id}`,
            label: `${b.animals?.tag_number ?? ''} ${b.animals?.name ?? ''} — Calving ${
              diff < 0 ? `${Math.abs(diff)}d overdue` : diff === 0 ? 'Today' : `in ${diff}d`
            }`,
            tone: diff <= 3 ? 'rose' : 'sky',
          })
        }
      }
    }
    for (const h of healthEvents) {
      if (h.next_due_date) {
        const diff = diffDaysFromToday(h.next_due_date)
        if (diff !== null && diff <= 15) {
          items.push({
            id: `hlth-${h.id}`,
            label: `${h.animals?.tag_number ?? ''} ${h.animals?.name ?? ''} — ${h.title} ${
              diff < 0 ? `${Math.abs(diff)}d overdue` : diff === 0 ? 'Today' : `in ${diff}d`
            }`,
            tone: diff <= 0 ? 'rose' : 'amber',
          })
        }
      }
    }
    return items
  }, [breedingEvents, healthEvents])

  const pregnantCount = useMemo(
    () => breedingEvents.filter((b) => b.pd_result === 'PREGNANT' && !b.actual_calving_date).length,
    [breedingEvents]
  )
  const pendingPdCount = useMemo(
    () => breedingEvents.filter((b) => b.pd_result === 'PENDING').length,
    [breedingEvents]
  )

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['animal_breeding_events'] })
    queryClient.invalidateQueries({ queryKey: ['animal_health_events'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  // Breeding Submit
  const handleAddBreeding = async (e) => {
    e.preventDefault()
    if (!bAnimalId || !aiDate) {
      toast.error('Please select animal and AI/mating date.')
      return
    }
    setSavingB(true)
    try {
      const { error } = await supabase.from('animal_breeding_events').insert({
        animal_id: Number(bAnimalId),
        ai_date: aiDate,
        bull_or_semen: bullOrSemen.trim(),
        pd_check_date: pdCheckDate || null,
        pd_result: pdResult,
        expected_calving_date: expectedCalvingDate || null,
        notes: bNotes.trim(),
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Breeding / AI record saved!')
      setBullOrSemen('')
      setBNotes('')
      setBPage(1)
      invalidateAll()
    } finally {
      setSavingB(false)
    }
  }

  const handleUpdateBreeding = async (e) => {
    e.preventDefault()
    if (!editBreeding) return
    setUpdatingB(true)
    try {
      const { error } = await supabase
        .from('animal_breeding_events')
        .update({
          animal_id: Number(editBreeding.animal_id),
          ai_date: editBreeding.ai_date,
          bull_or_semen: editBreeding.bull_or_semen.trim(),
          pd_check_date: editBreeding.pd_check_date || null,
          pd_result: editBreeding.pd_result,
          expected_calving_date: editBreeding.expected_calving_date || null,
          actual_calving_date: editBreeding.actual_calving_date || null,
          notes: editBreeding.notes.trim(),
        })
        .eq('id', editBreeding.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Breeding record updated!')
      setEditBreeding(null)
      invalidateAll()
    } finally {
      setUpdatingB(false)
    }
  }

  const handleDeleteBreeding = async () => {
    if (!deleteBreeding) return
    setDeletingB(true)
    try {
      const { error } = await supabase
        .from('animal_breeding_events')
        .delete()
        .eq('id', deleteBreeding.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Breeding record deleted.')
      setDeleteBreeding(null)
      invalidateAll()
    } finally {
      setDeletingB(false)
    }
  }

  // Health Submit
  const handleAddHealth = async (e) => {
    e.preventDefault()
    if (!hAnimalId || !title.trim() || !eventDate) {
      toast.error('Please select animal, title, and date.')
      return
    }
    const c = parseFloat(cost || '0')
    if (c < 0) {
      toast.error('Cost cannot be negative.')
      return
    }
    setSavingH(true)
    try {
      const { error } = await supabase.from('animal_health_events').insert({
        animal_id: Number(hAnimalId),
        event_type: eventType,
        title: title.trim(),
        event_date: eventDate,
        next_due_date: nextDueDate || null,
        cost: round2(c),
        notes: hNotes.trim(),
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Health / vaccination record saved!')
      setTitle('')
      setCost('')
      setNextDueDate('')
      setHNotes('')
      setHPage(1)
      invalidateAll()
    } finally {
      setSavingH(false)
    }
  }

  const handleUpdateHealth = async (e) => {
    e.preventDefault()
    if (!editHealth) return
    setUpdatingH(true)
    try {
      const { error } = await supabase
        .from('animal_health_events')
        .update({
          animal_id: Number(editHealth.animal_id),
          event_type: editHealth.event_type,
          title: editHealth.title.trim(),
          event_date: editHealth.event_date,
          next_due_date: editHealth.next_due_date || null,
          cost: round2(parseFloat(editHealth.cost || '0')),
          notes: editHealth.notes.trim(),
        })
        .eq('id', editHealth.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Health record updated!')
      setEditHealth(null)
      invalidateAll()
    } finally {
      setUpdatingH(false)
    }
  }

  const handleDeleteHealth = async () => {
    if (!deleteHealth) return
    setDeletingH(true)
    try {
      const { error } = await supabase
        .from('animal_health_events')
        .delete()
        .eq('id', deleteHealth.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Health record deleted.')
      setDeleteHealth(null)
      invalidateAll()
    } finally {
      setDeletingH(false)
    }
  }

  const paginatedBreeding = useMemo(() => {
    const start = (bPage - 1) * bPageSize
    return breedingEvents.slice(start, start + bPageSize)
  }, [breedingEvents, bPage, bPageSize])

  const paginatedHealth = useMemo(() => {
    const start = (hPage - 1) * hPageSize
    return healthEvents.slice(start, start + hPageSize)
  }, [healthEvents, hPage, hPageSize])

  const breedingColumns = [
    {
      key: 'animal',
      label: 'Animal',
      className: 'font-bold text-slate-900',
      render: (r) => (
        <>
          <span className="text-[#005f93]">{r.animals?.tag_number}</span> — {r.animals?.name}
        </>
      ),
    },
    {
      key: 'ai_date',
      label: 'AI / Mating',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => formatDate(r.ai_date),
    },
    { key: 'bull_or_semen', label: 'Bull / Semen', render: (r) => r.bull_or_semen || '—' },
    {
      key: 'pd_check_date',
      label: 'PD Check',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => (r.pd_check_date ? formatDate(r.pd_check_date) : '—'),
    },
    {
      key: 'pd_result',
      label: 'PD Status',
      render: (r) => (
        <Badge
          tone={
            r.pd_result === 'PREGNANT'
              ? 'emerald'
              : r.pd_result === 'NOT_PREGNANT'
                ? 'rose'
                : 'amber'
          }
        >
          {r.pd_result === 'NOT_PREGNANT' ? 'Not Pregnant' : r.pd_result}
        </Badge>
      ),
    },
    {
      key: 'expected_calving_date',
      label: 'Exp. Calving',
      className: 'whitespace-nowrap font-semibold text-slate-800',
      render: (r) =>
        r.actual_calving_date
          ? `Calved: ${formatDate(r.actual_calving_date)}`
          : r.expected_calving_date
            ? formatDate(r.expected_calving_date)
            : '—',
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <CommonButton
            variant="iconBrand"
            size="icon"
            icon={Pencil}
            title="Edit breeding record"
            onClick={() =>
              setEditBreeding({
                id: r.id,
                animal_id: String(r.animal_id),
                ai_date: r.ai_date,
                bull_or_semen: r.bull_or_semen || '',
                pd_check_date: r.pd_check_date || '',
                pd_result: r.pd_result,
                expected_calving_date: r.expected_calving_date || '',
                actual_calving_date: r.actual_calving_date || '',
                notes: r.notes || '',
              })
            }
          />
          <CommonButton
            variant="iconDanger"
            size="icon"
            icon={Trash2}
            title="Delete breeding record"
            onClick={() => setDeleteBreeding(r)}
          />
        </div>
      ),
    },
  ]

  const healthColumns = [
    {
      key: 'event_date',
      label: 'Date',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => formatDate(r.event_date),
    },
    {
      key: 'animal',
      label: 'Animal',
      className: 'font-bold text-slate-900',
      render: (r) => (
        <>
          <span className="text-[#005f93]">{r.animals?.tag_number}</span> — {r.animals?.name}
        </>
      ),
    },
    {
      key: 'event_type',
      label: 'Type',
      render: (r) => (
        <Badge
          tone={
            r.event_type === 'VACCINATION'
              ? 'sky'
              : r.event_type === 'TREATMENT'
                ? 'rose'
                : 'emerald'
          }
        >
          {r.event_type}
        </Badge>
      ),
    },
    { key: 'title', label: 'Vaccine / Treatment', className: 'font-semibold text-slate-800' },
    {
      key: 'next_due_date',
      label: 'Next Due',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => (r.next_due_date ? formatDate(r.next_due_date) : '—'),
    },
    {
      key: 'cost',
      label: 'Cost',
      align: 'right',
      className: 'font-bold text-slate-900',
      render: (r) => formatCurrency(r.cost),
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <CommonButton
            variant="iconBrand"
            size="icon"
            icon={Pencil}
            title="Edit health record"
            onClick={() =>
              setEditHealth({
                id: r.id,
                animal_id: String(r.animal_id),
                event_type: r.event_type,
                title: r.title,
                event_date: r.event_date,
                next_due_date: r.next_due_date || '',
                cost: String(r.cost),
                notes: r.notes || '',
              })
            }
          />
          <CommonButton
            variant="iconDanger"
            size="icon"
            icon={Trash2}
            title="Delete health record"
            onClick={() => setDeleteHealth(r)}
          />
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Animal Care & Breeding"
        subtitle="Track AI/mating, pregnancy checks, calving dates, and vaccinations"
        action={
          <div className="flex items-center gap-2">
            <CommonButton
              variant={tab === 'breeding' ? 'primary' : 'secondary'}
              size="sm"
              icon={Baby}
              onClick={() => setTab('breeding')}
            >
              Breeding &amp; Calving ({breedingEvents.length})
            </CommonButton>
            <CommonButton
              variant={tab === 'health' ? 'primary' : 'secondary'}
              size="sm"
              icon={ShieldPlus}
              onClick={() => setTab('health')}
            >
              Vaccination &amp; Health ({healthEvents.length})
            </CommonButton>
          </div>
        }
      />

      {/* Upcoming Alerts */}
      {alerts.length > 0 && (
        <div className="rounded-2xl border border-amber-300/80 bg-[#fef9c3]/70 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-extrabold text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            Upcoming &amp; Due Alerts ({alerts.length})
          </div>
          <div className="flex flex-wrap gap-2">
            {alerts.map((a) => (
              <Badge key={a.id} tone={a.tone}>
                {a.label}
              </Badge>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Pregnant Animals" value={String(pregnantCount)} tone="success" icon={<Baby className="h-5 w-5" />} />
        <StatCard label="Pending PD Checks" value={String(pendingPdCount)} tone="amber" icon={<HeartPulse className="h-5 w-5" />} />
        <StatCard label="Health Records" value={String(healthEvents.length)} tone="brand" icon={<ShieldPlus className="h-5 w-5" />} />
        <StatCard label="Active Alerts" value={String(alerts.length)} tone={alerts.length > 0 ? 'danger' : 'default'} icon={<AlertTriangle className="h-5 w-5" />} />
      </div>

      {tab === 'breeding' ? (
        <>
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-bold text-slate-900">
              Record AI / Breeding Event
            </h2>
            <form
              onSubmit={handleAddBreeding}
              className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <SelectField
                label="Animal"
                required
                placeholder="Select animal..."
                value={bAnimalId}
                onChange={(e) => {
                  setBAnimalId(e.target.value)
                  recalcBreedingDates(e.target.value, aiDate)
                }}
                options={animalOptions}
              />
              <InputField
                label="AI / Mating Date"
                required
                type="date"
                value={aiDate}
                onChange={(e) => {
                  setAiDate(e.target.value)
                  recalcBreedingDates(bAnimalId, e.target.value)
                }}
              />
              <InputField
                label="Bull / Semen Straw"
                value={bullOrSemen}
                onChange={(e) => setBullOrSemen(e.target.value)}
                placeholder="e.g. Murrah #402"
              />
              <InputField
                label="PD Check Date (+60d)"
                type="date"
                value={pdCheckDate}
                onChange={(e) => setPdCheckDate(e.target.value)}
              />
              <SelectField
                label="PD Result"
                value={pdResult}
                onChange={(e) => setPdResult(e.target.value)}
                options={PD_OPTIONS}
              />
              <InputField
                label="Expected Calving Date"
                type="date"
                value={expectedCalvingDate}
                onChange={(e) => setExpectedCalvingDate(e.target.value)}
                hint="Auto: +280d Cow / +310d Buffalo"
              />
              <InputField
                label="Notes"
                value={bNotes}
                onChange={(e) => setBNotes(e.target.value)}
                placeholder="Optional notes"
              />
              <FormButtonSlot>
                <CommonButton
                  type="submit"
                  icon={Save}
                  loading={savingB}
                  loadingText="Saving..."
                  className="w-full"
                >
                  Save Breeding
                </CommonButton>
              </FormButtonSlot>
            </form>
          </Card>

          <DataTable
            title={`Breeding & Calving Records (${breedingEvents.length})`}
            columns={breedingColumns}
            data={paginatedBreeding}
            loading={bLoading}
            fetching={bFetching}
            error={bError}
            emptyMessage="No breeding records yet."
            page={bPage}
            totalCount={breedingEvents.length}
            pageSize={bPageSize}
            onPageChange={setBPage}
            onPageSizeChange={(next) => {
              setBPageSize(next)
              setBPage(1)
            }}
          />
        </>
      ) : (
        <>
          <Card className="p-5">
            <h2 className="mb-4 text-sm font-bold text-slate-900">
              Record Vaccination / Health Event
            </h2>
            <form
              onSubmit={handleAddHealth}
              className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <SelectField
                label="Animal"
                required
                placeholder="Select animal..."
                value={hAnimalId}
                onChange={(e) => setHAnimalId(e.target.value)}
                options={animalOptions}
              />
              <SelectField
                label="Event Type"
                required
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                options={HEALTH_TYPE_OPTIONS}
              />
              <InputField
                label="Vaccine / Treatment Name"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. FMD Vaccine / Deworming"
              />
              <InputField
                label="Event Date"
                required
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
              <InputField
                label="Next Due Date"
                type="date"
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
              />
              <InputField
                label="Cost (₹)"
                type="number"
                step="0.01"
                min="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.00"
              />
              <InputField
                label="Notes"
                value={hNotes}
                onChange={(e) => setHNotes(e.target.value)}
                placeholder="Optional notes"
              />
              <FormButtonSlot>
                <CommonButton
                  type="submit"
                  icon={Save}
                  loading={savingH}
                  loadingText="Saving..."
                  className="w-full"
                >
                  Save Event
                </CommonButton>
              </FormButtonSlot>
            </form>
          </Card>

          <DataTable
            title={`Vaccination & Health Records (${healthEvents.length})`}
            columns={healthColumns}
            data={paginatedHealth}
            loading={hLoading}
            fetching={hFetching}
            error={hError}
            emptyMessage="No vaccination or health records yet."
            page={hPage}
            totalCount={healthEvents.length}
            pageSize={hPageSize}
            onPageChange={setHPage}
            onPageSizeChange={(next) => {
              setHPageSize(next)
              setHPage(1)
            }}
          />
        </>
      )}

      {/* Edit Breeding Modal */}
      <Modal
        open={Boolean(editBreeding)}
        onClose={() => setEditBreeding(null)}
        title="Edit Breeding Record"
        maxWidth="max-w-lg"
      >
        {editBreeding && (
          <form onSubmit={handleUpdateBreeding} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Animal"
              required
              value={editBreeding.animal_id}
              onChange={(e) => setEditBreeding((p) => ({ ...p, animal_id: e.target.value }))}
              options={animalOptions}
            />
            <InputField
              label="AI Date"
              required
              type="date"
              value={editBreeding.ai_date}
              onChange={(e) => setEditBreeding((p) => ({ ...p, ai_date: e.target.value }))}
            />
            <InputField
              label="Bull / Semen"
              value={editBreeding.bull_or_semen}
              onChange={(e) => setEditBreeding((p) => ({ ...p, bull_or_semen: e.target.value }))}
            />
            <InputField
              label="PD Check Date"
              type="date"
              value={editBreeding.pd_check_date}
              onChange={(e) => setEditBreeding((p) => ({ ...p, pd_check_date: e.target.value }))}
            />
            <SelectField
              label="PD Result"
              value={editBreeding.pd_result}
              onChange={(e) => setEditBreeding((p) => ({ ...p, pd_result: e.target.value }))}
              options={PD_OPTIONS}
            />
            <InputField
              label="Expected Calving Date"
              type="date"
              value={editBreeding.expected_calving_date}
              onChange={(e) =>
                setEditBreeding((p) => ({ ...p, expected_calving_date: e.target.value }))
              }
            />
            <InputField
              label="Actual Calving Date"
              type="date"
              value={editBreeding.actual_calving_date}
              onChange={(e) =>
                setEditBreeding((p) => ({ ...p, actual_calving_date: e.target.value }))
              }
            />
            <InputField
              label="Notes"
              value={editBreeding.notes}
              onChange={(e) => setEditBreeding((p) => ({ ...p, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
              <CommonButton variant="secondary" onClick={() => setEditBreeding(null)}>
                Cancel
              </CommonButton>
              <CommonButton type="submit" icon={Save} loading={updatingB} loadingText="Updating...">
                Update
              </CommonButton>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Health Modal */}
      <Modal
        open={Boolean(editHealth)}
        onClose={() => setEditHealth(null)}
        title="Edit Health Event"
        maxWidth="max-w-lg"
      >
        {editHealth && (
          <form onSubmit={handleUpdateHealth} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Animal"
              required
              value={editHealth.animal_id}
              onChange={(e) => setEditHealth((p) => ({ ...p, animal_id: e.target.value }))}
              options={animalOptions}
            />
            <SelectField
              label="Event Type"
              required
              value={editHealth.event_type}
              onChange={(e) => setEditHealth((p) => ({ ...p, event_type: e.target.value }))}
              options={HEALTH_TYPE_OPTIONS}
            />
            <InputField
              label="Title"
              required
              value={editHealth.title}
              onChange={(e) => setEditHealth((p) => ({ ...p, title: e.target.value }))}
            />
            <InputField
              label="Event Date"
              required
              type="date"
              value={editHealth.event_date}
              onChange={(e) => setEditHealth((p) => ({ ...p, event_date: e.target.value }))}
            />
            <InputField
              label="Next Due Date"
              type="date"
              value={editHealth.next_due_date}
              onChange={(e) => setEditHealth((p) => ({ ...p, next_due_date: e.target.value }))}
            />
            <InputField
              label="Cost (₹)"
              type="number"
              step="0.01"
              min="0"
              value={editHealth.cost}
              onChange={(e) => setEditHealth((p) => ({ ...p, cost: e.target.value }))}
            />
            <InputField
              className="sm:col-span-2"
              label="Notes"
              value={editHealth.notes}
              onChange={(e) => setEditHealth((p) => ({ ...p, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
              <CommonButton variant="secondary" onClick={() => setEditHealth(null)}>
                Cancel
              </CommonButton>
              <CommonButton type="submit" icon={Save} loading={updatingH} loadingText="Updating...">
                Update
              </CommonButton>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteBreeding)}
        onClose={() => setDeleteBreeding(null)}
        onConfirm={handleDeleteBreeding}
        title="Delete Breeding Record?"
        variant="danger"
        confirmLabel="Delete"
        loading={deletingB}
        description="This breeding / AI record will be permanently deleted."
      />

      <ConfirmDialog
        open={Boolean(deleteHealth)}
        onClose={() => setDeleteHealth(null)}
        onConfirm={handleDeleteHealth}
        title="Delete Health Record?"
        variant="danger"
        confirmLabel="Delete"
        loading={deletingH}
        description="This vaccination / health record will be permanently deleted."
      />
    </div>
  )
}
