import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Info, Pencil, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getCurrentMonthRange,
  getTodayISO,
  round2,
} from '../../lib/utils'
import { ANIMAL_TYPE_OPTIONS, PAGE_SIZE_OPTIONS } from '../../lib/constants'
import {
  Badge,
  Card,
  ConfirmDialog,
  Modal,
  PageHeader,
} from '../../components/ui'
import {
  CommonButton,
  DataTable,
  InputField,
  ReceiptModal,
  SelectField,
} from '../../components/common'

export function MilkEntryPage() {
  const queryClient = useQueryClient()
  const month = useMemo(() => getCurrentMonthRange(), [])
  const today = getTodayISO()

  // Form state
  const [code, setCode] = useState('0599')
  const [animalType, setAnimalType] = useState('BUFFALO')
  const [date, setDate] = useState(getTodayISO())
  const [shift, setShift] = useState('MORNING')
  const [liters, setLiters] = useState('')
  const [fat, setFat] = useState('')
  const [rate, setRate] = useState('')
  const [amount, setAmount] = useState('')

  // Pagination (default 6 per page for Milk Entry)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(6)

  const [confirmSave, setConfirmSave] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [breakdown, setBreakdown] = useState(null)

  // Edit modal state
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    code: '0599',
    animal_type: 'BUFFALO',
    created_date: '',
    shift: 'MORNING',
    liters: '',
    fat: '',
    rate: '',
    amount: '',
  })
  const [updating, setUpdating] = useState(false)

  const { data: dairyCodes = [] } = useQuery({
    queryKey: ['dairy_codes'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('dairy_codes')
        .select('*')
        .eq('is_active', true)
        .order('code')
      if (error) throw error
      return data
    },
  })

  const { data: listResult, isLoading, isFetching, error } = useQuery({
    queryKey: ['milk', month.start, month.end, page, pageSize],
    queryFn: async () => {
      const from = (page - 1) * pageSize
      const to = from + pageSize - 1
      const { data, count, error } = await supabase
        .from('milk')
        .select('*', { count: 'exact' })
        .gte('created_date', month.start)
        .lte('created_date', month.end)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
      if (error) throw error
      return { rows: data ?? [], count: count ?? 0 }
    },
  })

  const { data: dayAll = [] } = useQuery({
    queryKey: ['milk_summary', today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('milk')
        .select('code, animal_type, shift, liters, fat, rate, amount')
        .eq('created_date', today)
      if (error) throw error
      return data ?? []
    },
  })

  const codeSummaries = useMemo(() => {
    const activeList =
      dairyCodes.length > 0
        ? dairyCodes
        : [
            { code: '0599', label: 'Dairy 0599' },
            { code: '0868', label: 'Dairy 0868' },
          ]

    return activeList.map((dc) => {
      const filtered = dayAll.filter((r) => r.code === dc.code)
      const isCow = (r) => (r.animal_type || 'BUFFALO') === 'COW'
      const morningRows = filtered.filter((r) => r.shift === 'MORNING')
      const eveningRows = filtered.filter((r) => r.shift === 'EVENING')

      const sumField = (arr, field) => arr.reduce((acc, r) => acc + Number(r[field]), 0)

      const morningLiters = sumField(morningRows, 'liters')
      const morningBuffalo = sumField(morningRows.filter((r) => !isCow(r)), 'liters')
      const morningCow = sumField(morningRows.filter(isCow), 'liters')

      const eveningLiters = sumField(eveningRows, 'liters')
      const eveningBuffalo = sumField(eveningRows.filter((r) => !isCow(r)), 'liters')
      const eveningCow = sumField(eveningRows.filter(isCow), 'liters')

      const totalLiters = morningLiters + eveningLiters
      const totalAmount = sumField(filtered, 'amount')
      const buffaloAmount = sumField(filtered.filter((r) => !isCow(r)), 'amount')
      const cowAmount = sumField(filtered.filter(isCow), 'amount')

      const avgFat = filtered.length ? sumField(filtered, 'fat') / filtered.length : 0
      const avgRate = filtered.length ? sumField(filtered, 'rate') / filtered.length : 0

      return {
        code: dc.code,
        label: dc.label,
        morningLiters,
        morningBuffalo,
        morningCow,
        eveningLiters,
        eveningBuffalo,
        eveningCow,
        totalLiters,
        totalAmount,
        buffaloAmount,
        cowAmount,
        avgFat,
        avgRate,
        count: filtered.length,
      }
    })
  }, [dayAll, dairyCodes])

  const handleLitersOrRateChange = (nextLiters, nextRate) => {
    setLiters(nextLiters)
    setRate(nextRate)
    const l = parseFloat(nextLiters)
    const r = parseFloat(nextRate)
    if (l > 0 && r > 0) {
      setAmount(String(round2(l * r)))
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    const l = parseFloat(liters)
    const f = parseFloat(fat)
    const r = parseFloat(rate)
    const a = parseFloat(amount)
    if (!code || !animalType || !date || !shift) {
      toast.error('Please select dairy code, animal type, date, and shift.')
      return
    }
    if (!(l > 0 && f > 0 && r > 0 && a > 0)) {
      toast.error('Liters, Fat, Rate, and Amount must all be greater than 0.')
      return
    }
    setConfirmSave(true)
  }

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['milk'] })
    queryClient.invalidateQueries({ queryKey: ['milk_summary'] })
    queryClient.invalidateQueries({ queryKey: ['milk_report'] })
    queryClient.invalidateQueries({ queryKey: ['milk_report_all'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const saveMilk = async () => {
    setSaving(true)
    try {
      const { error } = await supabase.from('milk').insert({
        code,
        animal_type: animalType,
        created_date: date,
        shift,
        liters: round2(parseFloat(liters)),
        fat: round2(parseFloat(fat)),
        rate: round2(parseFloat(rate)),
        amount: round2(parseFloat(amount)),
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Milk entry saved!')
      setLiters('')
      setFat('')
      setRate('')
      setAmount('')
      setConfirmSave(false)
      setPage(1)
      invalidateAll()
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (row) => {
    setEditTarget(row)
    setEditForm({
      code: row.code,
      animal_type: row.animal_type || 'BUFFALO',
      created_date: row.created_date,
      shift: row.shift,
      liters: String(row.liters),
      fat: String(row.fat),
      rate: String(row.rate),
      amount: String(row.amount),
    })
  }

  const handleEditCalc = (nextLiters, nextRate) => {
    const l = parseFloat(nextLiters)
    const r = parseFloat(nextRate)
    setEditForm((prev) => ({
      ...prev,
      liters: nextLiters,
      rate: nextRate,
      amount: l > 0 && r > 0 ? String(round2(l * r)) : prev.amount,
    }))
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    const l = parseFloat(editForm.liters)
    const f = parseFloat(editForm.fat)
    const r = parseFloat(editForm.rate)
    const a = parseFloat(editForm.amount)
    if (!editForm.code || !editForm.animal_type || !editForm.created_date || !editForm.shift) {
      toast.error('Please fill all required fields.')
      return
    }
    if (!(l > 0 && f > 0 && r > 0 && a > 0)) {
      toast.error('Liters, Fat, Rate, and Amount must all be greater than 0.')
      return
    }
    setUpdating(true)
    try {
      const { error } = await supabase
        .from('milk')
        .update({
          code: editForm.code,
          animal_type: editForm.animal_type,
          created_date: editForm.created_date,
          shift: editForm.shift,
          liters: round2(l),
          fat: round2(f),
          rate: round2(r),
          amount: round2(a),
        })
        .eq('id', editTarget.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Milk entry updated!')
      setEditTarget(null)
      invalidateAll()
    } finally {
      setUpdating(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      const { error } = await supabase.from('milk').delete().eq('id', deleteTarget.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Milk entry deleted.')
      setDeleteTarget(null)
      invalidateAll()
    } finally {
      setDeleting(false)
    }
  }

  const codeOptions = (
    dairyCodes.length > 0
      ? dairyCodes
      : [
          { code: '0599', label: 'Dairy 0599' },
          { code: '0868', label: 'Dairy 0868' },
        ]
  ).map((dc) => ({ value: dc.code, label: `${dc.code} — ${dc.label}` }))

  const shiftOptions = [
    { value: 'MORNING', label: 'Morning' },
    { value: 'EVENING', label: 'Evening' },
  ]

  const columns = [
    {
      key: 'created_date',
      label: 'Date',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => formatDate(r.created_date),
    },
    { key: 'code', label: 'Code', className: 'font-semibold text-slate-900' },
    {
      key: 'animal_type',
      label: 'Animal',
      render: (r) => {
        const type = r.animal_type || 'BUFFALO'
        return (
          <Badge tone={type === 'COW' ? 'emerald' : 'slate'}>
            {type === 'COW' ? 'Cow' : 'Buffalo'}
          </Badge>
        )
      },
    },
    {
      key: 'shift',
      label: 'Shift',
      render: (r) => (
        <Badge tone={r.shift === 'MORNING' ? 'sky' : 'amber'}>{r.shift}</Badge>
      ),
    },
    { key: 'liters', label: 'Liters', align: 'right', render: (r) => formatNumber(r.liters) },
    { key: 'fat', label: 'Fat', align: 'right', render: (r) => formatNumber(r.fat) },
    { key: 'rate', label: 'Rate', align: 'right', render: (r) => formatCurrency(r.rate) },
    {
      key: 'amount',
      label: 'Amount',
      align: 'right',
      className: 'font-bold text-slate-900',
      render: (r) => formatCurrency(r.amount),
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
            title="Edit entry"
            onClick={() => openEdit(r)}
          />
          <CommonButton
            variant="iconDanger"
            size="icon"
            icon={Trash2}
            title="Delete entry"
            onClick={() => setDeleteTarget(r)}
          />
        </div>
      ),
    },
  ]

  const rows = listResult?.rows ?? []
  const totalCount = listResult?.count ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Milk Entry"
        subtitle={`Today's dairy code-wise summary (${formatDate(today)}) • Table shows ${month.label}`}
      />

      {/* Dairy Code-wise Stats Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {codeSummaries.map((dc, idx) => (
          <Card key={dc.code} className="relative overflow-hidden p-4">
            <div
              className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${
                idx % 2 === 0
                  ? 'from-[#0099DB] to-[#38bdf8]'
                  : 'from-[#facc15] to-[#ffe119]'
              }`}
            />
            <div className="mb-3 flex items-center justify-between gap-2 pt-0.5">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center rounded-lg bg-[#0099DB] px-2.5 py-1 text-xs font-extrabold tracking-wide text-white shadow-xs">
                  {dc.code}
                </span>
                <div>
                  <h3 className="text-sm font-bold leading-tight text-slate-900">
                    {dc.label}
                  </h3>
                  <p className="text-[11px] font-medium text-slate-400">
                    {dc.count} {dc.count === 1 ? 'entry' : 'entries'}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="flex items-center justify-end gap-1">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Total Amount
                  </p>
                  <button
                    type="button"
                    title="Buffalo vs Cow amount breakdown"
                    aria-label="View amount breakdown"
                    onClick={() =>
                      setBreakdown({
                        title: 'Total Amount Breakdown',
                        code: dc.code,
                        subtitle: `${dc.label} • Today (${formatDate(today)})`,
                        buffaloLabel: 'Buffalo Amount',
                        buffaloValue: formatCurrency(dc.buffaloAmount),
                        cowLabel: 'Cow Amount',
                        cowValue: formatCurrency(dc.cowAmount),
                        totalLabel: 'Total Amount',
                        totalValue: formatCurrency(dc.totalAmount),
                        tone: 'emerald',
                      })
                    }
                    className="rounded-full p-0.5 text-slate-400 transition hover:bg-emerald-50 hover:text-emerald-600"
                  >
                    <Info className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="tabular-nums text-lg font-extrabold text-emerald-600">
                  {formatCurrency(dc.totalAmount)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              <div className="relative rounded-xl bg-[#eef7fc] px-3 py-2">
                <button
                  type="button"
                  title="Morning Buffalo vs Cow liters"
                  aria-label="View morning breakdown"
                  onClick={() =>
                    setBreakdown({
                      title: 'Morning Shift Breakdown',
                      code: dc.code,
                      subtitle: `${dc.label} • Today (${formatDate(today)})`,
                      buffaloLabel: 'Buffalo Liters',
                      buffaloValue: `${formatNumber(dc.morningBuffalo)} L`,
                      cowLabel: 'Cow Liters',
                      cowValue: `${formatNumber(dc.morningCow)} L`,
                      totalLabel: 'Total Morning',
                      totalValue: `${formatNumber(dc.morningLiters)} L`,
                      tone: 'brand',
                    })
                  }
                  className="absolute right-1.5 top-1.5 rounded-full p-0.5 text-[#0077b6]/70 transition hover:bg-white hover:text-[#0077b6]"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
                <p className="text-[10px] font-bold uppercase tracking-wide text-[#0077b6]">
                  Morning
                </p>
                <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900">
                  {formatNumber(dc.morningLiters)} L
                </p>
              </div>
              <div className="relative rounded-xl bg-[#fef9c3]/70 px-3 py-2">
                <button
                  type="button"
                  title="Evening Buffalo vs Cow liters"
                  aria-label="View evening breakdown"
                  onClick={() =>
                    setBreakdown({
                      title: 'Evening Shift Breakdown',
                      code: dc.code,
                      subtitle: `${dc.label} • Today (${formatDate(today)})`,
                      buffaloLabel: 'Buffalo Liters',
                      buffaloValue: `${formatNumber(dc.eveningBuffalo)} L`,
                      cowLabel: 'Cow Liters',
                      cowValue: `${formatNumber(dc.eveningCow)} L`,
                      totalLabel: 'Total Evening',
                      totalValue: `${formatNumber(dc.eveningLiters)} L`,
                      tone: 'amber',
                    })
                  }
                  className="absolute right-1.5 top-1.5 rounded-full p-0.5 text-amber-700/70 transition hover:bg-white hover:text-amber-800"
                >
                  <Info className="h-3.5 w-3.5" />
                </button>
                <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700">
                  Evening
                </p>
                <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900">
                  {formatNumber(dc.eveningLiters)} L
                </p>
              </div>
              <div className="rounded-xl bg-slate-100 px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Total Liters
                </p>
                <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900">
                  {formatNumber(dc.totalLiters)} L
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/70">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Avg Fat
                </p>
                <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900">
                  {formatNumber(dc.avgFat)}
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 px-3 py-2 ring-1 ring-slate-200/70">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                  Avg Rate
                </p>
                <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900">
                  {formatCurrency(dc.avgRate)}
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <Card className="p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-900">New Milk Entry</h2>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <SelectField
            label="Dairy Code"
            required
            value={code}
            onChange={(e) => setCode(e.target.value)}
            options={codeOptions}
          />
          <SelectField
            label="Animal Type"
            required
            value={animalType}
            onChange={(e) => setAnimalType(e.target.value)}
            options={ANIMAL_TYPE_OPTIONS}
          />
          <InputField
            label="Date"
            required
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <SelectField
            label="Shift"
            required
            value={shift}
            onChange={(e) => setShift(e.target.value)}
            options={shiftOptions}
          />
          <InputField
            label="Liters"
            required
            type="number"
            step="0.01"
            min="0"
            value={liters}
            onChange={(e) => handleLitersOrRateChange(e.target.value, rate)}
            placeholder="0.00"
          />
          <InputField
            label="Fat"
            required
            type="number"
            step="0.01"
            min="0"
            value={fat}
            onChange={(e) => setFat(e.target.value)}
            placeholder="0.00"
          />
          <InputField
            label="Rate (₹/L)"
            required
            type="number"
            step="0.01"
            min="0"
            value={rate}
            onChange={(e) => handleLitersOrRateChange(liters, e.target.value)}
            placeholder="0.00"
          />
          <InputField
            label="Total Amount (₹)"
            required
            type="number"
            step="0.01"
            min="0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            hint="Auto-calculated, editable if dairy slip differs"
          />
          <div className="flex justify-end sm:col-span-2 lg:col-span-4">
            <CommonButton type="submit" icon={Save} className="w-full sm:w-52">
              Save Entry
            </CommonButton>
          </div>
        </form>
      </Card>

      <DataTable
        title={`This Month Milk Entries (${totalCount})`}
        columns={columns}
        data={rows}
        loading={isLoading}
        fetching={isFetching}
        error={error}
        skeletonRows={pageSize > 6 ? 6 : pageSize}
        emptyMessage={`No milk entries recorded for ${month.label}.`}
        page={page}
        totalCount={totalCount}
        pageSize={pageSize}
        pageSizeOptions={PAGE_SIZE_OPTIONS}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next)
          setPage(1)
        }}
      />

      <ReceiptModal
        open={confirmSave}
        onClose={() => setConfirmSave(false)}
        onConfirm={saveMilk}
        slipType="MILK SLIP"
        title="Confirm Milk Entry"
        subtitle="Please verify dairy slip details before saving"
        loading={saving}
        confirmLabel="Save Entry"
        badge={<Badge tone={shift === 'MORNING' ? 'sky' : 'amber'}>{shift}</Badge>}
        metaRows={[
          { label: 'Dairy Code', value: code },
          { label: 'Animal', value: animalType === 'COW' ? 'Cow' : 'Buffalo' },
          { label: 'Date', value: formatDate(date) },
        ]}
        detailRows={[
          { label: 'Liters', value: `${formatNumber(parseFloat(liters || '0'))} L` },
          { label: 'Fat %', value: formatNumber(parseFloat(fat || '0')) },
          { label: 'Rate (₹ / L)', value: formatCurrency(parseFloat(rate || '0')) },
        ]}
        totalLabel="Total Amount"
        totalValue={formatCurrency(parseFloat(amount || '0'))}
      />

      {/* Edit Milk Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Milk Entry"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUpdate} className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2">
          <SelectField
            label="Dairy Code"
            required
            value={editForm.code}
            onChange={(e) => setEditForm((p) => ({ ...p, code: e.target.value }))}
            options={codeOptions}
          />
          <SelectField
            label="Animal Type"
            required
            value={editForm.animal_type}
            onChange={(e) => setEditForm((p) => ({ ...p, animal_type: e.target.value }))}
            options={ANIMAL_TYPE_OPTIONS}
          />
          <InputField
            label="Date"
            required
            type="date"
            value={editForm.created_date}
            onChange={(e) => setEditForm((p) => ({ ...p, created_date: e.target.value }))}
          />
          <SelectField
            label="Shift"
            required
            value={editForm.shift}
            onChange={(e) => setEditForm((p) => ({ ...p, shift: e.target.value }))}
            options={shiftOptions}
          />
          <InputField
            label="Liters"
            required
            type="number"
            step="0.01"
            min="0"
            value={editForm.liters}
            onChange={(e) => handleEditCalc(e.target.value, editForm.rate)}
          />
          <InputField
            label="Fat"
            required
            type="number"
            step="0.01"
            min="0"
            value={editForm.fat}
            onChange={(e) => setEditForm((p) => ({ ...p, fat: e.target.value }))}
          />
          <InputField
            label="Rate (₹/L)"
            required
            type="number"
            step="0.01"
            min="0"
            value={editForm.rate}
            onChange={(e) => handleEditCalc(editForm.liters, e.target.value)}
          />
          <InputField
            label="Total Amount (₹)"
            required
            type="number"
            step="0.01"
            min="0"
            value={editForm.amount}
            onChange={(e) => setEditForm((p) => ({ ...p, amount: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <CommonButton variant="secondary" onClick={() => setEditTarget(null)}>
              Cancel
            </CommonButton>
            <CommonButton type="submit" icon={Save} loading={updating} loadingText="Updating...">
              Update Entry
            </CommonButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Milk Entry?"
        variant="danger"
        confirmLabel="Delete"
        loading={deleting}
        description={
          deleteTarget && (
            <p>
              Delete milk entry of{' '}
              <strong>{formatNumber(deleteTarget.liters)} L</strong> (
              {formatCurrency(deleteTarget.amount)}) on{' '}
              {formatDate(deleteTarget.created_date)}?
            </p>
          )
        }
      />

      {/* Animal-wise Breakdown Popup */}
      <Modal
        open={Boolean(breakdown)}
        onClose={() => setBreakdown(null)}
        title={breakdown?.title ?? 'Breakdown'}
        maxWidth="max-w-xs"
      >
        {breakdown && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">{breakdown.subtitle}</p>
              <span className="inline-flex items-center rounded-md bg-[#0099DB] px-2 py-0.5 text-[11px] font-extrabold text-white">
                {breakdown.code}
              </span>
            </div>

            <div className="space-y-2 rounded-2xl border border-[#dcebf5] bg-[#f8fbfd] p-3.5">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <Badge tone="slate">Buffalo</Badge>
                </span>
                <span className="tabular-nums font-extrabold text-slate-900">
                  {breakdown.buffaloValue}
                </span>
              </div>
              <div className="border-t border-slate-200/70" />
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-2 font-semibold text-slate-700">
                  <Badge tone="emerald">Cow</Badge>
                </span>
                <span className="tabular-nums font-extrabold text-slate-900">
                  {breakdown.cowValue}
                </span>
              </div>
            </div>

            <div
              className={`flex items-center justify-between rounded-xl border-l-4 px-3.5 py-2.5 ${
                breakdown.tone === 'emerald'
                  ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                  : breakdown.tone === 'amber'
                    ? 'border-[#facc15] bg-[#fef9c3]/70 text-slate-900'
                    : 'border-[#0099DB] bg-[#eef7fc] text-[#005f93]'
              }`}
            >
              <span className="text-xs font-bold uppercase tracking-wide opacity-80">
                {breakdown.totalLabel}
              </span>
              <span className="tabular-nums text-base font-extrabold">
                {breakdown.totalValue}
              </span>
            </div>

            <CommonButton
              variant="secondary"
              size="sm"
              className="w-full"
              onClick={() => setBreakdown(null)}
            >
              Close
            </CommonButton>
          </div>
        )}
      </Modal>
    </div>
  )
}
