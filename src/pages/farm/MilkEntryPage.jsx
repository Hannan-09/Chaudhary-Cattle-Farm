import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Save, Trash2 } from 'lucide-react'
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
import { PAGE_SIZE } from '../../lib/constants'
import {
  Badge,
  Card,
  ConfirmDialog,
  Modal,
  PageHeader,
  StatCard,
} from '../../components/ui'
import {
  CommonButton,
  DataTable,
  FormButtonSlot,
  InputField,
  ReceiptModal,
  SelectField,
} from '../../components/common'

export function MilkEntryPage() {
  const queryClient = useQueryClient()
  const month = useMemo(() => getCurrentMonthRange(), [])

  const [code, setCode] = useState('0599')
  const [date, setDate] = useState(getTodayISO())
  const [shift, setShift] = useState('MORNING')
  const [liters, setLiters] = useState('')
  const [fat, setFat] = useState('')
  const [rate, setRate] = useState('')
  const [amount, setAmount] = useState('')
  const [page, setPage] = useState(1)
  const [confirmSave, setConfirmSave] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  // Edit modal state
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    code: '0599',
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

  const { data: listResult, isLoading } = useQuery({
    queryKey: ['milk', month.start, month.end, page],
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE - 1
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

  const { data: monthAll = [] } = useQuery({
    queryKey: ['milk_summary', month.start, month.end],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('milk')
        .select('code, shift, liters, fat, rate, amount')
        .gte('created_date', month.start)
        .lte('created_date', month.end)
      if (error) throw error
      return data
    },
  })

  const summary = useMemo(() => {
    const filtered = code ? monthAll.filter((r) => r.code === code) : monthAll
    const morningLiters = filtered
      .filter((r) => r.shift === 'MORNING')
      .reduce((acc, r) => acc + Number(r.liters), 0)
    const eveningLiters = filtered
      .filter((r) => r.shift === 'EVENING')
      .reduce((acc, r) => acc + Number(r.liters), 0)
    const totalAmount = filtered.reduce((acc, r) => acc + Number(r.amount), 0)
    const avgFat = filtered.length
      ? filtered.reduce((acc, r) => acc + Number(r.fat), 0) / filtered.length
      : 0
    const avgRate = filtered.length
      ? filtered.reduce((acc, r) => acc + Number(r.rate), 0) / filtered.length
      : 0
    return { morningLiters, eveningLiters, totalAmount, avgFat, avgRate }
  }, [monthAll, code])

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
    if (!code || !date || !shift) {
      toast.error('Please select dairy code, date, and shift.')
      return
    }
    if (!(l > 0 && f > 0 && r > 0 && a > 0)) {
      toast.error('Liters, Fat, Rate, and Amount must all be greater than 0.')
      return
    }
    setConfirmSave(true)
  }

  const saveMilk = async () => {
    setSaving(true)
    try {
      const { error } = await supabase.from('milk').insert({
        code,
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
      queryClient.invalidateQueries({ queryKey: ['milk'] })
      queryClient.invalidateQueries({ queryKey: ['milk_summary'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (row) => {
    setEditTarget(row)
    setEditForm({
      code: row.code,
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
    if (!editForm.code || !editForm.created_date || !editForm.shift) {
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
      queryClient.invalidateQueries({ queryKey: ['milk'] })
      queryClient.invalidateQueries({ queryKey: ['milk_summary'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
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
      queryClient.invalidateQueries({ queryKey: ['milk'] })
      queryClient.invalidateQueries({ queryKey: ['milk_summary'] })
      queryClient.invalidateQueries({ queryKey: ['dashboard'] })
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
        subtitle={`Daily dairy slips • Summary for ${month.label} (${code || 'ALL'})`}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Morning Liters" value={`${formatNumber(summary.morningLiters)} L`} tone="brand" />
        <StatCard label="Evening Liters" value={`${formatNumber(summary.eveningLiters)} L`} tone="amber" />
        <StatCard label="Avg Fat" value={formatNumber(summary.avgFat)} />
        <StatCard label="Avg Rate" value={formatCurrency(summary.avgRate)} />
        <StatCard label="Total Amount" value={formatCurrency(summary.totalAmount)} tone="success" />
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
          <InputField label="Date" required type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <SelectField label="Shift" required value={shift} onChange={(e) => setShift(e.target.value)} options={shiftOptions} />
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
          <FormButtonSlot>
            <CommonButton type="submit" icon={Save} className="w-full">
              Save Entry
            </CommonButton>
          </FormButtonSlot>
        </form>
      </Card>

      <DataTable
        title={`This Month Milk Entries (${totalCount})`}
        columns={columns}
        data={rows}
        loading={isLoading}
        emptyMessage="No milk entries recorded for this month yet."
        page={page}
        totalCount={totalCount}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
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
        <form onSubmit={handleUpdate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Dairy Code"
            required
            value={editForm.code}
            onChange={(e) => setEditForm((p) => ({ ...p, code: e.target.value }))}
            options={codeOptions}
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
            className="sm:col-span-2"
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
    </div>
  )
}
