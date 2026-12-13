import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import {
  formatCurrency,
  formatDate,
  getCurrentMonthRange,
  getTodayISO,
  round2,
} from '../../lib/utils'
import {
  PAGE_SIZE,
  REPAYMENT_MODE_LABELS,
  REPAYMENT_MODE_OPTIONS,
} from '../../lib/constants'
import { Badge, Card, ConfirmDialog, Modal, PageHeader, StatCard } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  FormButtonSlot,
  InputField,
  ReceiptModal,
  SelectField,
} from '../../components/common'

function modeTone(mode) {
  if (mode === 'ONLINE') return 'sky'
  if (mode === 'CHEQUE') return 'amber'
  if (mode === 'BANK_TRANSFER') return 'slate'
  return 'emerald'
}

export function RepaymentEntryPage() {
  const queryClient = useQueryClient()
  const month = useMemo(() => getCurrentMonthRange(), [])

  const [supplierId, setSupplierId] = useState('')
  const [amount, setAmount] = useState('')
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [date, setDate] = useState(getTodayISO())
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [saving, setSaving] = useState(false)

  // Edit & Delete state
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    supplier_id: '',
    amount: '',
    payment_mode: 'CASH',
    created_date: '',
  })
  const [updating, setUpdating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('is_active', true)
        .order('name')
      if (error) throw error
      return data
    },
  })

  const selectedSupplier = suppliers.find((s) => String(s.id) === supplierId)
  const oldBalance = Number(selectedSupplier?.balance ?? 0)
  const repayVal = parseFloat(amount || '0')
  const remainingBalance = round2(oldBalance - (Number.isFinite(repayVal) ? repayVal : 0))

  const { data: result, isLoading, isFetching, error } = useQuery({
    queryKey: ['supplier_repayments', month.start, month.end, page, pageSize],
    queryFn: async () => {
      const from = (page - 1) * pageSize
      const to = from + pageSize - 1
      const { data, count, error } = await supabase
        .from('supplier_repayments')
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

  const { data: monthTotal = 0 } = useQuery({
    queryKey: ['supplier_repayments_total', month.start, month.end],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('supplier_repayments')
        .select('amount')
        .gte('created_date', month.start)
        .lte('created_date', month.end)
      if (error) throw error
      return (data ?? []).reduce((acc, r) => acc + Number(r.amount), 0)
    },
  })

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['suppliers'] })
    queryClient.invalidateQueries({ queryKey: ['suppliers_all'] })
    queryClient.invalidateQueries({ queryKey: ['supplier_repayments'] })
    queryClient.invalidateQueries({ queryKey: ['supplier_repayments_total'] })
    queryClient.invalidateQueries({ queryKey: ['repayment_statement'] })
    queryClient.invalidateQueries({ queryKey: ['repayment_statement_total'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!supplierId || !date || !paymentMode) {
      toast.error('Please select supplier, payment mode, and date.')
      return
    }
    if (!(repayVal > 0)) {
      toast.error('Repayment amount must be greater than 0.')
      return
    }
    setConfirmOpen(true)
  }

  const saveRepayment = async () => {
    setSaving(true)
    try {
      const { error } = await supabase.rpc('record_supplier_repayment', {
        p_supplier_id: Number(supplierId),
        p_amount: round2(repayVal),
        p_created_date: date,
        p_payment_mode: paymentMode,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Repayment saved & supplier balance updated!')
      setAmount('')
      setConfirmOpen(false)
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
      amount: String(row.amount),
      payment_mode: row.payment_mode || 'CASH',
      created_date: row.created_date,
    })
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    const amt = parseFloat(editForm.amount)
    if (!editForm.supplier_id || !editForm.created_date || !editForm.payment_mode) {
      toast.error('Please fill all required fields.')
      return
    }
    if (!(amt > 0)) {
      toast.error('Repayment amount must be greater than 0.')
      return
    }
    setUpdating(true)
    try {
      const { error } = await supabase.rpc('update_supplier_repayment', {
        p_repayment_id: editTarget.id,
        p_supplier_id: Number(editForm.supplier_id),
        p_amount: round2(amt),
        p_created_date: editForm.created_date,
        p_payment_mode: editForm.payment_mode,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Repayment updated & supplier balance recalculated!')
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
      const { error } = await supabase.rpc('delete_supplier_repayment', {
        p_repayment_id: deleteTarget.id,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Repayment deleted & balance restored!')
      setDeleteTarget(null)
      invalidateAll()
    } finally {
      setDeleting(false)
    }
  }

  const supplierOptions = suppliers.map((s) => ({
    value: s.id,
    label: `${s.name} (Due: ${formatCurrency(s.balance)})`,
  }))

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
    {
      key: 'payment_mode',
      label: 'Payment Mode',
      render: (r) => {
        const mode = r.payment_mode || 'CASH'
        return <Badge tone={modeTone(mode)}>{REPAYMENT_MODE_LABELS[mode] || mode}</Badge>
      },
    },
    {
      key: 'amount',
      label: 'Amount Paid',
      align: 'right',
      className: 'font-bold text-emerald-700',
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
            title="Edit repayment"
            onClick={() => openEdit(r)}
          />
          <CommonButton
            variant="iconDanger"
            size="icon"
            icon={Trash2}
            title="Delete repayment"
            onClick={() => setDeleteTarget(r)}
          />
        </div>
      ),
    },
  ]

  const rows = result?.rows ?? []
  const totalCount = result?.count ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Supplier Repayment Entry"
        subtitle={`Record payments made to suppliers • ${month.label}`}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard
          label="This Month Total Repayments"
          value={formatCurrency(monthTotal)}
          tone="success"
        />
        <StatCard
          label="Selected Supplier Balance"
          value={selectedSupplier ? formatCurrency(oldBalance) : '—'}
          tone="amber"
        />
      </div>

      <Card className="p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-900">Record Repayment</h2>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <SelectField
            label="Supplier"
            required
            placeholder="Select supplier..."
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            options={supplierOptions}
          />
          <InputField
            label="Old Balance"
            value={selectedSupplier ? formatCurrency(oldBalance) : ''}
            readOnly
            disabled
          />
          <SelectField
            label="Payment Mode"
            required
            value={paymentMode}
            onChange={(e) => setPaymentMode(e.target.value)}
            options={REPAYMENT_MODE_OPTIONS}
          />
          <InputField
            label="Repay Amount (₹)"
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
          <FormButtonSlot>
            <CommonButton type="submit" icon={Save} className="w-full">
              Save Repayment
            </CommonButton>
          </FormButtonSlot>
        </form>
      </Card>

      <DataTable
        title={`This Month Repayments (${totalCount})`}
        columns={columns}
        data={rows}
        loading={isLoading}
        fetching={isFetching}
        error={error}
        emptyMessage="No repayments recorded this month."
        page={page}
        totalCount={totalCount}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next)
          setPage(1)
        }}
      />

      <ReceiptModal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={saveRepayment}
        slipType="PAYMENT SLIP"
        title="Confirm Repayment"
        subtitle="Supplier ledger balance will update immediately"
        confirmLabel="Confirm & Save"
        loading={saving}
        badge={
          <Badge tone={modeTone(paymentMode)}>
            {REPAYMENT_MODE_LABELS[paymentMode] || paymentMode}
          </Badge>
        }
        metaRows={[
          { label: 'Supplier', value: selectedSupplier?.name ?? '' },
          { label: 'Date', value: formatDate(date) },
        ]}
        detailRows={[
          { label: 'Old Balance', value: formatCurrency(oldBalance) },
          {
            label: 'Repay Amount',
            value: `− ${formatCurrency(repayVal)}`,
            valueClassName: 'text-emerald-600',
          },
        ]}
        totalLabel="Remaining Balance"
        totalValue={formatCurrency(remainingBalance)}
        totalTone="emerald"
      />

      {/* Edit Repayment Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Supplier Repayment"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <SelectField
            label="Supplier"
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
            options={REPAYMENT_MODE_OPTIONS}
          />
          <InputField
            label="Repay Amount (₹)"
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
          <div className="flex justify-end gap-2 pt-2">
            <CommonButton variant="secondary" onClick={() => setEditTarget(null)}>
              Cancel
            </CommonButton>
            <CommonButton type="submit" icon={Save} loading={updating} loadingText="Updating...">
              Update Repayment
            </CommonButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Repayment?"
        variant="danger"
        confirmLabel="Delete"
        loading={deleting}
        description={
          deleteTarget && (
            <p>
              Delete repayment of <strong>{formatCurrency(deleteTarget.amount)}</strong> to{' '}
              <strong>{deleteTarget.suppliers?.name}</strong>? The supplier's pending
              balance will be restored automatically.
            </p>
          )
        }
      />
    </div>
  )
}
