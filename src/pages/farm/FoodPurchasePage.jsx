import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, Save, Trash2 } from 'lucide-react'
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
import { Card, ConfirmDialog, Modal, PageHeader } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  FormButtonSlot,
  InputField,
  SelectField,
} from '../../components/common'
import { AddFoodModal, AddSupplierModal } from '../../components/InlineCreateModals'

export function FoodPurchasePage() {
  const queryClient = useQueryClient()
  const month = useMemo(() => getCurrentMonthRange(), [])

  const [foodId, setFoodId] = useState('')
  const [supplierId, setSupplierId] = useState('')
  const [date, setDate] = useState(getTodayISO())
  const [rate, setRate] = useState('')
  const [qty, setQty] = useState('')
  const [amount, setAmount] = useState('')
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [showAddFood, setShowAddFood] = useState(false)
  const [showAddSupplier, setShowAddSupplier] = useState(false)

  // Edit & Delete state
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    food_id: '',
    supplier_id: '',
    created_date: '',
    rate: '',
    qty: '',
    amount: '',
  })
  const [updating, setUpdating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const { data: foods = [] } = useQuery({
    queryKey: ['foods'],
    queryFn: async () => {
      const { data, error } = await supabase.from('foods').select('*').order('name')
      if (error) throw error
      return data
    },
  })

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data, error } = await supabase.from('suppliers').select('*').order('name')
      if (error) throw error
      return data
    },
  })

  const selectedFood = foods.find((f) => String(f.id) === foodId)

  const { data: listResult, isLoading } = useQuery({
    queryKey: ['food_purchases', month.start, month.end, page],
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE - 1
      const { data, count, error } = await supabase
        .from('food_purchases')
        .select('*, foods(name, unit), suppliers(name)', { count: 'exact' })
        .gte('created_date', month.start)
        .lte('created_date', month.end)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
      if (error) throw error
      return { rows: data ?? [], count: count ?? 0 }
    },
  })

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['food_purchases'] })
    queryClient.invalidateQueries({ queryKey: ['supplier_purchases'] })
    queryClient.invalidateQueries({ queryKey: ['foods'] })
    queryClient.invalidateQueries({ queryKey: ['suppliers'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleRateOrQtyChange = (nextRate, nextQty) => {
    setRate(nextRate)
    setQty(nextQty)
    const r = parseFloat(nextRate)
    const q = parseFloat(nextQty)
    if (r > 0 && q > 0) {
      setAmount(String(round2(r * q)))
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const r = parseFloat(rate)
    const q = parseFloat(qty)
    const a = parseFloat(amount)
    if (!foodId || !supplierId || !date) {
      toast.error('Please select food item, supplier, and date.')
      return
    }
    if (!(r > 0 && q > 0 && a > 0)) {
      toast.error('Rate, Qty, and Amount must be greater than 0.')
      return
    }
    setSaving(true)
    try {
      const { error } = await supabase.rpc('record_food_purchase', {
        p_food_id: Number(foodId),
        p_supplier_id: Number(supplierId),
        p_rate: round2(r),
        p_qty: round2(q),
        p_amount: round2(a),
        p_created_date: date,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Food purchase recorded & stock updated!')
      setRate('')
      setQty('')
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
      food_id: String(row.food_id),
      supplier_id: String(row.supplier_id),
      created_date: row.created_date,
      rate: String(row.rate),
      qty: String(row.qty),
      amount: String(row.amount),
    })
  }

  const handleEditCalc = (nextRate, nextQty) => {
    const r = parseFloat(nextRate)
    const q = parseFloat(nextQty)
    setEditForm((prev) => ({
      ...prev,
      rate: nextRate,
      qty: nextQty,
      amount: r > 0 && q > 0 ? String(round2(r * q)) : prev.amount,
    }))
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    const r = parseFloat(editForm.rate)
    const q = parseFloat(editForm.qty)
    const a = parseFloat(editForm.amount)
    if (!editForm.food_id || !editForm.supplier_id || !editForm.created_date) {
      toast.error('Please fill all required fields.')
      return
    }
    if (!(r > 0 && q > 0 && a > 0)) {
      toast.error('Rate, Qty, and Amount must be greater than 0.')
      return
    }
    setUpdating(true)
    try {
      const { error } = await supabase.rpc('update_food_purchase', {
        p_purchase_id: editTarget.id,
        p_food_id: Number(editForm.food_id),
        p_supplier_id: Number(editForm.supplier_id),
        p_rate: round2(r),
        p_qty: round2(q),
        p_amount: round2(a),
        p_created_date: editForm.created_date,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Food purchase updated!')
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
      const { error } = await supabase.rpc('delete_food_purchase', {
        p_purchase_id: deleteTarget.id,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Food purchase deleted & stock/balance reversed!')
      setDeleteTarget(null)
      invalidateAll()
    } finally {
      setDeleting(false)
    }
  }

  const foodOptions = foods.map((f) => ({
    value: f.id,
    label: `${f.name} (Stock: ${formatNumber(f.stock)} ${f.unit})`,
  }))
  const supplierOptions = suppliers.map((s) => ({ value: s.id, label: s.name }))

  const columns = [
    {
      key: 'created_date',
      label: 'Date',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => formatDate(r.created_date),
    },
    {
      key: 'food',
      label: 'Food',
      className: 'font-semibold text-slate-900',
      render: (r) => (
        <>
          {r.foods?.name}{' '}
          <span className="text-xs font-normal text-slate-400">({r.foods?.unit})</span>
        </>
      ),
    },
    {
      key: 'supplier',
      label: 'Supplier',
      className: 'text-slate-700',
      render: (r) => r.suppliers?.name,
    },
    { key: 'qty', label: 'Qty', align: 'right', render: (r) => formatNumber(r.qty) },
    {
      key: 'remaining_qty',
      label: 'Remaining',
      align: 'right',
      className: 'text-slate-600',
      render: (r) => formatNumber(r.remaining_qty),
    },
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
            title="Edit purchase"
            onClick={() => openEdit(r)}
          />
          <CommonButton
            variant="iconDanger"
            size="icon"
            icon={Trash2}
            title="Delete purchase"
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
        title="Food Purchase"
        subtitle="FIFO batch stock entry • Automatically updates food stock & supplier payable"
        action={
          <>
            <CommonButton variant="secondary" size="sm" icon={Plus} onClick={() => setShowAddFood(true)}>
              New Food
            </CommonButton>
            <CommonButton variant="secondary" size="sm" icon={Plus} onClick={() => setShowAddSupplier(true)}>
              New Supplier
            </CommonButton>
          </>
        }
      />

      <Card className="p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-900">Record Food Purchase</h2>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <SelectField
            label="Food Item"
            required
            placeholder="Select food..."
            value={foodId}
            onChange={(e) => setFoodId(e.target.value)}
            options={foodOptions}
          />
          <InputField label="Unit" value={selectedFood?.unit ?? ''} readOnly disabled />
          <SelectField
            label="Supplier"
            required
            placeholder="Select supplier..."
            value={supplierId}
            onChange={(e) => setSupplierId(e.target.value)}
            options={supplierOptions}
          />
          <InputField label="Date" required type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <InputField
            label="Rate (₹)"
            required
            type="number"
            step="0.01"
            min="0"
            value={rate}
            onChange={(e) => handleRateOrQtyChange(e.target.value, qty)}
            placeholder="0.00"
          />
          <InputField
            label="Quantity"
            required
            type="number"
            step="0.01"
            min="0"
            value={qty}
            onChange={(e) => handleRateOrQtyChange(rate, e.target.value)}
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
            hint="Auto-calculated, editable if needed"
          />
          <FormButtonSlot>
            <CommonButton type="submit" icon={Save} loading={saving} loadingText="Saving..." className="w-full">
              Save Purchase
            </CommonButton>
          </FormButtonSlot>
        </form>
      </Card>

      <DataTable
        title={`This Month Food Purchases (${totalCount})`}
        columns={columns}
        data={rows}
        loading={isLoading}
        emptyMessage="No food purchases recorded for this month."
        page={page}
        totalCount={totalCount}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />

      {/* Edit Purchase Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Food Purchase"
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUpdate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            label="Food Item"
            required
            value={editForm.food_id}
            onChange={(e) => setEditForm((p) => ({ ...p, food_id: e.target.value }))}
            options={foodOptions}
          />
          <SelectField
            label="Supplier"
            required
            value={editForm.supplier_id}
            onChange={(e) => setEditForm((p) => ({ ...p, supplier_id: e.target.value }))}
            options={supplierOptions}
          />
          <InputField
            label="Date"
            required
            type="date"
            value={editForm.created_date}
            onChange={(e) => setEditForm((p) => ({ ...p, created_date: e.target.value }))}
          />
          <InputField
            label="Rate (₹)"
            required
            type="number"
            step="0.01"
            min="0"
            value={editForm.rate}
            onChange={(e) => handleEditCalc(e.target.value, editForm.qty)}
          />
          <InputField
            label="Quantity"
            required
            type="number"
            step="0.01"
            min="0"
            value={editForm.qty}
            onChange={(e) => handleEditCalc(editForm.rate, e.target.value)}
            hint={
              editTarget && Number(editTarget.qty) - Number(editTarget.remaining_qty) > 0
                ? `Already used: ${formatNumber(Number(editTarget.qty) - Number(editTarget.remaining_qty))}`
                : undefined
            }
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
              Update Purchase
            </CommonButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Food Purchase?"
        variant="danger"
        confirmLabel="Delete"
        loading={deleting}
        description={
          deleteTarget && (
            <p>
              Delete purchase of{' '}
              <strong>
                {formatNumber(deleteTarget.qty)} {deleteTarget.foods?.unit}
              </strong>{' '}
              of <strong>{deleteTarget.foods?.name}</strong> (
              {formatCurrency(deleteTarget.amount)})? Stock and supplier balance will be
              reversed automatically.
            </p>
          )
        }
      />

      <AddFoodModal open={showAddFood} onClose={() => setShowAddFood(false)} onCreated={(id) => setFoodId(String(id))} />
      <AddSupplierModal open={showAddSupplier} onClose={() => setShowAddSupplier(false)} onCreated={(id) => setSupplierId(String(id))} />
    </div>
  )
}
