import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import {
  formatCurrency,
  formatDate,
  getCurrentMonthRange,
  getTodayISO,
  round2,
} from '../../lib/utils'
import { PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, ConfirmDialog, Modal, PageHeader } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  InputField,
  SelectField,
} from '../../components/common'
import { AddSupplierModal } from '../../components/InlineCreateModals'

export function MedicinePage() {
  const queryClient = useQueryClient()
  const month = useMemo(() => getCurrentMonthRange(), [])

  const [supplierId, setSupplierId] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(getTodayISO())
  const [paymentMode, setPaymentMode] = useState('PAYLATER')
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [showAddSupplier, setShowAddSupplier] = useState(false)

  // Edit & Delete states
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    supplier_id: '',
    description: '',
    amount: '',
    created_date: '',
    payment_mode: 'PAYLATER',
  })
  const [updating, setUpdating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data, error } = await supabase.from('suppliers').select('*').order('name')
      if (error) throw error
      return data
    },
  })

  const { data: listResult, isLoading } = useQuery({
    queryKey: ['medical_records', month.start, month.end, page],
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE - 1
      const { data, count, error } = await supabase
        .from('medical_records')
        .select('*, suppliers(name)', { count: 'exact' })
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
    queryKey: ['medical_summary', month.start, month.end],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('medical_records')
        .select('amount, suppliers(name)')
        .gte('created_date', month.start)
        .lte('created_date', month.end)
      if (error) throw error
      return data ?? []
    },
  })

  const supplierSummary = useMemo(() => {
    const map = new Map()
    for (const row of monthAll) {
      const name = row.suppliers?.name ?? 'Unknown'
      map.set(name, (map.get(name) ?? 0) + Number(row.amount))
    }
    return Array.from(map.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
  }, [monthAll])

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['medical_records'] })
    queryClient.invalidateQueries({ queryKey: ['medical_summary'] })
    queryClient.invalidateQueries({ queryKey: ['supplier_medical'] })
    queryClient.invalidateQueries({ queryKey: ['suppliers'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const a = parseFloat(amount)
    if (!supplierId || !description.trim() || !date) {
      toast.error('Please fill supplier, description, and date.')
      return
    }
    if (!(a > 0)) {
      toast.error('Amount must be greater than 0.')
      return
    }
    setSaving(true)
    try {
      const { error } = await supabase.rpc('record_medical_expense', {
        p_supplier_id: Number(supplierId),
        p_description: description.trim(),
        p_amount: round2(a),
        p_payment_mode: paymentMode,
        p_created_date: date,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Medical expense saved!')
      setDescription('')
      setAmount('')
      setPage(1)
      invalidateAll()
    } finally {
      setSaving(false)
    }
  }

  const openEdit = (row) => {
    setEditTarget(row)
    setEditForm({
      supplier_id: String(row.supplier_id),
      description: row.description,
      amount: String(row.amount),
      created_date: row.created_date,
      payment_mode: row.payment_mode,
    })
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    const a = parseFloat(editForm.amount)
    if (!editForm.supplier_id || !editForm.description.trim() || !editForm.created_date) {
      toast.error('Please fill all required fields.')
      return
    }
    if (!(a > 0)) {
      toast.error('Amount must be greater than 0.')
      return
    }
    setUpdating(true)
    try {
      const { error } = await supabase.rpc('update_medical_expense', {
        p_medical_id: editTarget.id,
        p_supplier_id: Number(editForm.supplier_id),
        p_description: editForm.description.trim(),
        p_amount: round2(a),
        p_payment_mode: editForm.payment_mode,
        p_created_date: editForm.created_date,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Medical expense updated!')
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
      const { error } = await supabase.rpc('delete_medical_expense', {
        p_medical_id: deleteTarget.id,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Medical record deleted!')
      setDeleteTarget(null)
      invalidateAll()
    } finally {
      setDeleting(false)
    }
  }

  const supplierOptions = suppliers.map((s) => ({ value: s.id, label: s.name }))
  const modeOptions = [
    { value: 'PAYLATER', label: 'Pay Later (Adds to Supplier Balance)' },
    { value: 'CASH', label: 'Cash (Deducts from Cash Balance)' },
  ]

  const columns = [
    {
      key: 'created_date',
      label: 'Date',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => formatDate(r.created_date),
    },
    {
      key: 'supplier',
      label: 'Supplier',
      className: 'font-semibold text-slate-900',
      render: (r) => r.suppliers?.name,
    },
    { key: 'description', label: 'Description', className: 'text-slate-700' },
    {
      key: 'payment_mode',
      label: 'Mode',
      render: (r) => (
        <Badge tone={r.payment_mode === 'CASH' ? 'emerald' : 'amber'}>
          {r.payment_mode}
        </Badge>
      ),
    },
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
            title="Edit medical record"
            onClick={() => openEdit(r)}
          />
          <CommonButton
            variant="iconDanger"
            size="icon"
            icon={Trash2}
            title="Delete medical record"
            onClick={() => setDeleteTarget(r)}
          />
        </div>
      ),
    },
  ]

  const summaryColumns = [
    { key: 'name', label: 'Supplier', className: 'font-semibold text-slate-800' },
    {
      key: 'total',
      label: 'Total',
      align: 'right',
      className: 'font-bold text-slate-900',
      render: (item) => formatCurrency(item.total),
    },
  ]

  const rows = listResult?.rows ?? []
  const totalCount = listResult?.count ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Medicine Entry"
        subtitle="Veterinary & medical expenses • Supports Cash and Pay Later"
        action={
          <CommonButton
            variant="secondary"
            size="sm"
            icon={Plus}
            onClick={() => setShowAddSupplier(true)}
          >
            New Supplier
          </CommonButton>
        }
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Record Medical Expense</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SelectField
              label="Supplier / Doctor"
              required
              placeholder="Select supplier..."
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              options={supplierOptions}
            />
            <SelectField
              label="Payment Mode"
              required
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              options={modeOptions}
            />
            <InputField
              className="sm:col-span-2"
              label="Description"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Vaccination, calcium tonic, vet visit"
            />
            <InputField
              label="Amount (₹)"
              required
              type="number"
              step="0.01"
              min="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
            />
            <InputField
              label="Date"
              required
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <div className="sm:col-span-2">
              <CommonButton type="submit" icon={Save} loading={saving} loadingText="Saving...">
                Save Medical Expense
              </CommonButton>
            </div>
          </form>
        </Card>

        <DataTable
          title={`${month.label} by Supplier`}
          columns={summaryColumns}
          data={supplierSummary}
          rowKey="name"
          emptyMessage="No medical expenses this month."
        />
      </div>

      <DataTable
        title={`This Month Medical Records (${totalCount})`}
        columns={columns}
        data={rows}
        loading={isLoading}
        emptyMessage="No medical records found for this month."
        page={page}
        totalCount={totalCount}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {/* Edit Medical Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Medical Expense"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUpdate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Supplier / Doctor"
            required
            value={editForm.supplier_id}
            onChange={(e) => setEditForm((p) => ({ ...p, supplier_id: e.target.value }))}
            options={supplierOptions}
          />
          <SelectField
            label="Payment Mode"
            required
            value={editForm.payment_mode}
            onChange={(e) => setEditForm((p) => ({ ...p, payment_mode: e.target.value }))}
            options={modeOptions}
          />
          <InputField
            className="sm:col-span-2"
            label="Description"
            required
            value={editForm.description}
            onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))}
          />
          <InputField
            label="Amount (₹)"
            required
            type="number"
            step="0.01"
            min="0"
            value={editForm.amount}
            onChange={(e) => setEditForm((p) => ({ ...p, amount: e.target.value }))}
          />
          <InputField
            label="Date"
            required
            type="date"
            value={editForm.created_date}
            onChange={(e) => setEditForm((p) => ({ ...p, created_date: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2 sm:col-span-2">
            <CommonButton variant="secondary" onClick={() => setEditTarget(null)}>
              Cancel
            </CommonButton>
            <CommonButton type="submit" icon={Save} loading={updating} loadingText="Updating...">
              Update Expense
            </CommonButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Medical Expense?"
        variant="danger"
        confirmLabel="Delete"
        loading={deleting}
        description={
          deleteTarget && (
            <p>
              Delete medical expense <strong>{deleteTarget.description}</strong> (
              {formatCurrency(deleteTarget.amount)})? If it was <strong>PAYLATER</strong>,
              the supplier balance will be adjusted automatically.
            </p>
          )
        }
      />

      <AddSupplierModal
        open={showAddSupplier}
        onClose={() => setShowAddSupplier(false)}
        onCreated={(id) => setSupplierId(String(id))}
      />
    </div>
  )
}
