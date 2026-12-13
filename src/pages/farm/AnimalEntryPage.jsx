import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { formatDate, getTodayISO } from '../../lib/utils'
import { ANIMAL_TYPE_OPTIONS, PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, ConfirmDialog, Modal, PageHeader, StatCard } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  FormButtonSlot,
  InputField,
  SelectField,
} from '../../components/common'

const ADD_OTHER_BREED = '__ADD_OTHER_BREED__'
const ADD_OTHER_STATE = '__ADD_OTHER_STATE__'

const MILKING_STATES = new Set([
  'Fresh Lactation',
  'Early Lactation',
  'Mid Lactation',
  'Late Lactation',
])

const DRY_STATES = new Set(['Dry', 'Dry - Close Up'])

function stateBadgeTone(stateName) {
  if (stateName === 'Fresh Lactation') return 'emerald'
  if (MILKING_STATES.has(stateName)) return 'sky'
  if (DRY_STATES.has(stateName)) return 'amber'
  return 'slate'
}

export function AnimalEntryPage() {
  const queryClient = useQueryClient()

  // New Animal form
  const [name, setName] = useState('')
  const [tagNumber, setTagNumber] = useState('')
  const [animalType, setAnimalType] = useState('BUFFALO')
  const [breedId, setBreedId] = useState('')
  const [entryDate, setEntryDate] = useState(getTodayISO())
  const [lactationNumber, setLactationNumber] = useState('1')
  const [lactationStateId, setLactationStateId] = useState('')
  const [saving, setSaving] = useState(false)

  // Filters & Pagination
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('')
  const [filterBreed, setFilterBreed] = useState('')
  const [filterState, setFilterState] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  // Edit modal
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    name: '',
    tag_number: '',
    animal_type: 'BUFFALO',
    breed_id: '',
    entry_date: '',
    lactation_number: '0',
    lactation_state_id: '',
  })
  const [updating, setUpdating] = useState(false)

  // Archive / Delete confirm
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [processing, setProcessing] = useState(false)

  // Add "Other" Breed modal (context: 'form' | 'edit')
  const [breedModalContext, setBreedModalContext] = useState(null)
  const [newBreedName, setNewBreedName] = useState('')
  const [savingBreed, setSavingBreed] = useState(false)

  // Add "Other" Lactation State modal (context: 'form' | 'edit')
  const [stateModalContext, setStateModalContext] = useState(null)
  const [newStateName, setNewStateName] = useState('')
  const [newStateGujarati, setNewStateGujarati] = useState('')
  const [savingState, setSavingState] = useState(false)

  const { data: breeds = [] } = useQuery({
    queryKey: ['animal_breeds'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('animal_breeds')
        .select('*')
        .eq('is_active', true)
        .order('name')
      if (error) throw error
      return data ?? []
    },
  })

  const { data: lactationStates = [] } = useQuery({
    queryKey: ['lactation_states'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('lactation_states')
        .select('*')
        .eq('is_active', true)
        .order('id')
      if (error) throw error
      return data ?? []
    },
  })

  const {
    data: animals = [],
    isLoading,
    isFetching,
    error,
  } = useQuery({
    queryKey: ['animals'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('animals')
        .select(
          '*, animal_breeds(id, name), lactation_states(id, name, gujarati_label)'
        )
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })

  const activeAnimals = useMemo(
    () => animals.filter((a) => a.is_active !== false),
    [animals]
  )

  const stats = useMemo(() => {
    const buffaloes = activeAnimals.filter((a) => a.animal_type === 'BUFFALO').length
    const cows = activeAnimals.filter((a) => a.animal_type === 'COW').length
    const milking = activeAnimals.filter((a) =>
      MILKING_STATES.has(a.lactation_states?.name)
    ).length
    const dry = activeAnimals.filter((a) =>
      DRY_STATES.has(a.lactation_states?.name)
    ).length
    return { total: activeAnimals.length, buffaloes, cows, milking, dry }
  }, [activeAnimals])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return animals.filter((a) => {
      const activeMatch = showArchived ? a.is_active === false : a.is_active !== false
      const searchMatch =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.tag_number.toLowerCase().includes(q)
      const typeMatch = !filterType || a.animal_type === filterType
      const breedMatch = !filterBreed || String(a.breed_id) === filterBreed
      const stateMatch = !filterState || String(a.lactation_state_id) === filterState
      return activeMatch && searchMatch && typeMatch && breedMatch && stateMatch
    })
  }, [animals, search, filterType, filterBreed, filterState, showArchived])

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, page, pageSize])

  const breedOptions = useMemo(
    () => [
      ...breeds.map((b) => ({ value: String(b.id), label: b.name })),
      { value: ADD_OTHER_BREED, label: '+ Other (Add New Breed)' },
    ],
    [breeds]
  )

  const breedFilterOptions = useMemo(
    () => breeds.map((b) => ({ value: String(b.id), label: b.name })),
    [breeds]
  )

  const stateOptions = useMemo(
    () => [
      ...lactationStates.map((s) => ({
        value: String(s.id),
        label: s.gujarati_label ? `${s.name} — ${s.gujarati_label}` : s.name,
      })),
      { value: ADD_OTHER_STATE, label: '+ Other (Add New State)' },
    ],
    [lactationStates]
  )

  const stateFilterOptions = useMemo(
    () =>
      lactationStates.map((s) => ({
        value: String(s.id),
        label: s.gujarati_label ? `${s.name} — ${s.gujarati_label}` : s.name,
      })),
    [lactationStates]
  )

  const handleBreedSelect = (val, context) => {
    if (val === ADD_OTHER_BREED) {
      setNewBreedName('')
      setBreedModalContext(context)
      return
    }
    if (context === 'form') setBreedId(val)
    else setEditForm((p) => ({ ...p, breed_id: val }))
  }

  const handleStateSelect = (val, context) => {
    if (val === ADD_OTHER_STATE) {
      setNewStateName('')
      setNewStateGujarati('')
      setStateModalContext(context)
      return
    }
    if (context === 'form') setLactationStateId(val)
    else setEditForm((p) => ({ ...p, lactation_state_id: val }))
  }

  const handleAddBreed = async (e) => {
    e.preventDefault()
    const clean = newBreedName.trim()
    if (!clean) {
      toast.error('Please enter breed name.')
      return
    }
    setSavingBreed(true)
    try {
      const { data, error } = await supabase
        .from('animal_breeds')
        .insert({ name: clean, is_active: true })
        .select('id, name')
        .single()
      if (error) {
        toast.error(
          error.code === '23505' ? `Breed "${clean}" already exists.` : error.message
        )
        return
      }
      toast.success(`Added breed "${data.name}"!`)
      await queryClient.invalidateQueries({ queryKey: ['animal_breeds'] })
      if (breedModalContext === 'form') setBreedId(String(data.id))
      else if (breedModalContext === 'edit')
        setEditForm((p) => ({ ...p, breed_id: String(data.id) }))
      setBreedModalContext(null)
    } finally {
      setSavingBreed(false)
    }
  }

  const handleAddState = async (e) => {
    e.preventDefault()
    const cleanName = newStateName.trim()
    const cleanGuj = newStateGujarati.trim()
    if (!cleanName) {
      toast.error('Please enter lactation state name.')
      return
    }
    setSavingState(true)
    try {
      const { data, error } = await supabase
        .from('lactation_states')
        .insert({ name: cleanName, gujarati_label: cleanGuj, is_active: true })
        .select('id, name')
        .single()
      if (error) {
        toast.error(
          error.code === '23505'
            ? `State "${cleanName}" already exists.`
            : error.message
        )
        return
      }
      toast.success(`Added state "${data.name}"!`)
      await queryClient.invalidateQueries({ queryKey: ['lactation_states'] })
      if (stateModalContext === 'form') setLactationStateId(String(data.id))
      else if (stateModalContext === 'edit')
        setEditForm((p) => ({ ...p, lactation_state_id: String(data.id) }))
      setStateModalContext(null)
    } finally {
      setSavingState(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const cleanName = name.trim()
    const cleanTag = tagNumber.trim().toUpperCase()
    const lactNum = parseInt(lactationNumber, 10)
    if (!cleanName || !cleanTag || !animalType || !breedId || !entryDate || !lactationStateId) {
      toast.error('Please fill all required fields.')
      return
    }
    if (Number.isNaN(lactNum) || lactNum < 0) {
      toast.error('Lactation number must be 0 or greater.')
      return
    }
    setSaving(true)
    try {
      const { error } = await supabase.from('animals').insert({
        name: cleanName,
        tag_number: cleanTag,
        animal_type: animalType,
        breed_id: Number(breedId),
        entry_date: entryDate,
        lactation_number: lactNum,
        lactation_state_id: Number(lactationStateId),
        is_active: true,
      })
      if (error) {
        toast.error(
          error.code === '23505'
            ? `Tag number "${cleanTag}" already exists.`
            : error.message
        )
        return
      }
      toast.success(`Animal "${cleanName}" (${cleanTag}) saved!`)
      setName('')
      setTagNumber('')
      setLactationNumber('1')
      setPage(1)
      queryClient.invalidateQueries({ queryKey: ['animals'] })
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (row) => {
    setEditTarget(row)
    setEditForm({
      name: row.name,
      tag_number: row.tag_number,
      animal_type: row.animal_type,
      breed_id: String(row.breed_id),
      entry_date: row.entry_date,
      lactation_number: String(row.lactation_number),
      lactation_state_id: String(row.lactation_state_id),
    })
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    const cleanName = editForm.name.trim()
    const cleanTag = editForm.tag_number.trim().toUpperCase()
    const lactNum = parseInt(editForm.lactation_number, 10)
    if (
      !cleanName ||
      !cleanTag ||
      !editForm.animal_type ||
      !editForm.breed_id ||
      !editForm.entry_date ||
      !editForm.lactation_state_id
    ) {
      toast.error('Please fill all required fields.')
      return
    }
    if (Number.isNaN(lactNum) || lactNum < 0) {
      toast.error('Lactation number must be 0 or greater.')
      return
    }
    setUpdating(true)
    try {
      const { error } = await supabase
        .from('animals')
        .update({
          name: cleanName,
          tag_number: cleanTag,
          animal_type: editForm.animal_type,
          breed_id: Number(editForm.breed_id),
          entry_date: editForm.entry_date,
          lactation_number: lactNum,
          lactation_state_id: Number(editForm.lactation_state_id),
        })
        .eq('id', editTarget.id)
      if (error) {
        toast.error(
          error.code === '23505'
            ? `Tag number "${cleanTag}" already exists.`
            : error.message
        )
        return
      }
      toast.success(`Updated "${cleanName}"!`)
      setEditTarget(null)
      queryClient.invalidateQueries({ queryKey: ['animals'] })
    } finally {
      setUpdating(false)
    }
  }

  const handleToggleActive = async (row, nextActive) => {
    setProcessing(true)
    try {
      const { error } = await supabase
        .from('animals')
        .update({ is_active: nextActive })
        .eq('id', row.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success(
        nextActive
          ? `Restored "${row.name}" (${row.tag_number}).`
          : `Removed "${row.name}" (${row.tag_number}) from active herd.`
      )
      setArchiveTarget(null)
      queryClient.invalidateQueries({ queryKey: ['animals'] })
    } finally {
      setProcessing(false)
    }
  }

  const columns = [
    {
      key: 'tag_number',
      label: 'Tag No',
      className: 'whitespace-nowrap font-extrabold text-[#005f93]',
    },
    {
      key: 'name',
      label: 'Animal Name',
      className: 'font-bold text-slate-900',
    },
    {
      key: 'animal_type',
      label: 'Type',
      render: (r) => (
        <Badge tone={r.animal_type === 'COW' ? 'emerald' : 'slate'}>
          {r.animal_type === 'COW' ? 'Cow' : 'Buffalo'}
        </Badge>
      ),
    },
    {
      key: 'breed',
      label: 'Breed',
      className: 'font-medium text-slate-700',
      render: (r) => r.animal_breeds?.name ?? '—',
    },
    {
      key: 'entry_date',
      label: 'Date',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => formatDate(r.entry_date),
    },
    {
      key: 'lactation_number',
      label: 'Lact. No',
      align: 'center',
      className: 'font-bold text-slate-900',
    },
    {
      key: 'lactation_state',
      label: 'Lactation State',
      render: (r) => {
        const st = r.lactation_states
        if (!st) return '—'
        return (
          <div className="space-y-0.5">
            <Badge tone={stateBadgeTone(st.name)}>{st.name}</Badge>
            {st.gujarati_label && (
              <p className="text-[11px] font-medium text-slate-500">
                {st.gujarati_label}
              </p>
            )}
          </div>
        )
      },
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
            title="Edit animal"
            onClick={() => openEdit(r)}
          />
          {r.is_active === false ? (
            <CommonButton
              variant="iconBrand"
              size="icon"
              icon={RotateCcw}
              title="Restore animal"
              onClick={() => handleToggleActive(r, true)}
            />
          ) : (
            <CommonButton
              variant="iconDanger"
              size="icon"
              icon={Trash2}
              title="Remove animal"
              onClick={() => setArchiveTarget(r)}
            />
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Animal Entry"
        subtitle="Herd registry • Track Buffalo & Cow details, breeds, and lactation states"
      />

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Total Active" value={String(stats.total)} tone="brand" />
        <StatCard label="Buffaloes" value={String(stats.buffaloes)} />
        <StatCard label="Cows" value={String(stats.cows)} tone="success" />
        <StatCard label="Milking" value={String(stats.milking)} tone="brand" />
        <StatCard label="Dry / Close-Up" value={String(stats.dry)} tone="amber" />
      </div>

      {/* Add Animal Form */}
      <Card className="p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-900">Add New Animal</h2>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <InputField
            label="Animal Name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Ganga / Kali"
          />
          <InputField
            label="Tag Number"
            required
            value={tagNumber}
            onChange={(e) => setTagNumber(e.target.value)}
            placeholder="e.g. CCF-001"
          />
          <SelectField
            label="Animal Type"
            required
            value={animalType}
            onChange={(e) => setAnimalType(e.target.value)}
            options={ANIMAL_TYPE_OPTIONS}
          />
          <SelectField
            label="Breed"
            required
            placeholder="Select breed..."
            value={breedId}
            onChange={(e) => handleBreedSelect(e.target.value, 'form')}
            options={breedOptions}
          />
          <InputField
            label="Date"
            required
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
          />
          <InputField
            label="Lactation Number"
            required
            type="number"
            min="0"
            step="1"
            value={lactationNumber}
            onChange={(e) => setLactationNumber(e.target.value)}
            placeholder="0"
          />
          <SelectField
            label="Lactation State"
            required
            placeholder="Select lactation state..."
            value={lactationStateId}
            onChange={(e) => handleStateSelect(e.target.value, 'form')}
            options={stateOptions}
          />
          <FormButtonSlot>
            <CommonButton
              type="submit"
              icon={Save}
              loading={saving}
              loadingText="Saving..."
              className="w-full"
            >
              Save Animal
            </CommonButton>
          </FormButtonSlot>
        </form>
      </Card>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <InputField
            label="Search Name / Tag"
            icon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search..."
          />
          <SelectField
            label="Animal Type"
            placeholder="All Types"
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value)
              setPage(1)
            }}
            options={ANIMAL_TYPE_OPTIONS}
          />
          <SelectField
            label="Breed"
            placeholder="All Breeds"
            value={filterBreed}
            onChange={(e) => {
              setFilterBreed(e.target.value)
              setPage(1)
            }}
            options={breedFilterOptions}
          />
          <SelectField
            label="Lactation State"
            placeholder="All States"
            value={filterState}
            onChange={(e) => {
              setFilterState(e.target.value)
              setPage(1)
            }}
            options={stateFilterOptions}
          />
          <div className="flex items-center gap-2">
            <CommonButton
              variant={!showArchived ? 'primary' : 'secondary'}
              size="sm"
              className="flex-1"
              onClick={() => {
                setShowArchived(false)
                setPage(1)
              }}
            >
              Active ({stats.total})
            </CommonButton>
            <CommonButton
              variant={showArchived ? 'primary' : 'secondary'}
              size="sm"
              className="flex-1"
              onClick={() => {
                setShowArchived(true)
                setPage(1)
              }}
            >
              Removed ({animals.length - stats.total})
            </CommonButton>
          </div>
        </div>
      </Card>

      {/* Animals Table */}
      <DataTable
        title={`${showArchived ? 'Removed' : 'Active'} Animals (${filtered.length})`}
        columns={columns}
        data={paginated}
        loading={isLoading}
        fetching={isFetching}
        error={error}
        emptyMessage={
          showArchived
            ? 'No removed animals.'
            : 'No animals found. Add your first animal above!'
        }
        page={page}
        totalCount={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next)
          setPage(1)
        }}
      />

      {/* Edit Animal Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Animal"
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleUpdate} className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <InputField
            label="Animal Name"
            required
            value={editForm.name}
            onChange={(e) => setEditForm((p) => ({ ...p, name: e.target.value }))}
          />
          <InputField
            label="Tag Number"
            required
            value={editForm.tag_number}
            onChange={(e) => setEditForm((p) => ({ ...p, tag_number: e.target.value }))}
          />
          <SelectField
            label="Animal Type"
            required
            value={editForm.animal_type}
            onChange={(e) => setEditForm((p) => ({ ...p, animal_type: e.target.value }))}
            options={ANIMAL_TYPE_OPTIONS}
          />
          <SelectField
            label="Breed"
            required
            value={editForm.breed_id}
            onChange={(e) => handleBreedSelect(e.target.value, 'edit')}
            options={breedOptions}
          />
          <InputField
            label="Date"
            required
            type="date"
            value={editForm.entry_date}
            onChange={(e) => setEditForm((p) => ({ ...p, entry_date: e.target.value }))}
          />
          <InputField
            label="Lactation Number"
            required
            type="number"
            min="0"
            step="1"
            value={editForm.lactation_number}
            onChange={(e) =>
              setEditForm((p) => ({ ...p, lactation_number: e.target.value }))
            }
          />
          <SelectField
            className="sm:col-span-2"
            label="Lactation State"
            required
            value={editForm.lactation_state_id}
            onChange={(e) => handleStateSelect(e.target.value, 'edit')}
            options={stateOptions}
          />
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <CommonButton variant="secondary" onClick={() => setEditTarget(null)}>
              Cancel
            </CommonButton>
            <CommonButton
              type="submit"
              icon={Save}
              loading={updating}
              loadingText="Updating..."
            >
              Update Animal
            </CommonButton>
          </div>
        </form>
      </Modal>

      {/* Add Other Breed Modal */}
      <Modal
        open={Boolean(breedModalContext)}
        onClose={() => setBreedModalContext(null)}
        title="Add New Breed"
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleAddBreed} className="space-y-4">
          <InputField
            label="Breed Name"
            required
            value={newBreedName}
            onChange={(e) => setNewBreedName(e.target.value)}
            placeholder="e.g. Gir / Kankrej / HF"
            hint="Added permanently to the Breed dropdown"
            autoFocus
          />
          <div className="flex justify-end gap-2 pt-1">
            <CommonButton
              variant="secondary"
              onClick={() => setBreedModalContext(null)}
            >
              Cancel
            </CommonButton>
            <CommonButton
              type="submit"
              icon={Plus}
              loading={savingBreed}
              loadingText="Adding..."
            >
              Add Breed
            </CommonButton>
          </div>
        </form>
      </Modal>

      {/* Add Other Lactation State Modal */}
      <Modal
        open={Boolean(stateModalContext)}
        onClose={() => setStateModalContext(null)}
        title="Add New Lactation State"
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleAddState} className="space-y-4">
          <InputField
            label="State Name (English)"
            required
            value={newStateName}
            onChange={(e) => setNewStateName(e.target.value)}
            placeholder="e.g. Pregnant"
            autoFocus
          />
          <InputField
            label="Simple Meaning (Gujarati)"
            value={newStateGujarati}
            onChange={(e) => setNewStateGujarati(e.target.value)}
            placeholder="e.g. ગાભણ"
            hint="Optional — shown alongside English label in dropdown & table"
          />
          <div className="flex justify-end gap-2 pt-1">
            <CommonButton
              variant="secondary"
              onClick={() => setStateModalContext(null)}
            >
              Cancel
            </CommonButton>
            <CommonButton
              type="submit"
              icon={Plus}
              loading={savingState}
              loadingText="Adding..."
            >
              Add State
            </CommonButton>
          </div>
        </form>
      </Modal>

      {/* Remove Animal Confirm Dialog */}
      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => handleToggleActive(archiveTarget, false)}
        title="Remove Animal?"
        variant="danger"
        confirmLabel="Remove"
        loading={processing}
        description={
          archiveTarget && (
            <p>
              Remove <strong>{archiveTarget.name}</strong> (Tag:{' '}
              <strong>{archiveTarget.tag_number}</strong>) from active herd? You can
              restore it anytime from the <strong>Removed</strong> tab.
            </p>
          )
        }
      />
    </div>
  )
}
