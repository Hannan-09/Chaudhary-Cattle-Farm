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
import { Badge, Card, ConfirmDialog, Modal, PageHeader } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  FormButtonSlot,
  InputField,
  SelectField,
} from '../../components/common'

export function FoodUsagePage() {
  const queryClient = useQueryClient()
  const month = useMemo(() => getCurrentMonthRange(), [])

  const [foodId, setFoodId] = useState('')
  const [qty, setQty] = useState('')
  const [shift, setShift] = useState('MORNING')
  const [date, setDate] = useState(getTodayISO())
  const [saving, setSaving] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  // Edit & Delete state
  const [editTarget, setEditTarget] = useState(null)
  const [editForm, setEditForm] = useState({
    food_id: '',
    qty: '',
    shift: 'MORNING',
    created_date: '',
  })
  const [updating, setUpdating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const { data: foods = [] } = useQuery({
    queryKey: ['foods'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('foods')
        .select('*')
        .eq('is_active', true)
        .order('name')
      if (error) throw error
      return data
    },
  })

  const selectedFood = foods.find((f) => String(f.id) === foodId)

  const { data: listResult, isLoading, isFetching, error } = useQuery({
    queryKey: ['food_usages', month.start, month.end, page, pageSize],
    queryFn: async () => {
      const from = (page - 1) * pageSize
      const to = from + pageSize - 1
      const { data, count, error } = await supabase
        .from('food_usages')
        .select('*, foods(name, unit)', { count: 'exact' })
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
    queryKey: ['food_usages_summary', month.start, month.end],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('food_usages')
        .select('qty, foods(name, unit)')
        .gte('created_date', month.start)
        .lte('created_date', month.end)
      if (error) throw error
      return data ?? []
    },
  })

  const groupedSummary = useMemo(() => {
    const map = new Map()
    for (const row of monthAll) {
      const name = row.foods?.name ?? 'Unknown'
      const unit = row.foods?.unit ?? ''
      const prev = map.get(name) ?? { name, unit, qty: 0 }
      prev.qty += Number(row.qty)
      map.set(name, prev)
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name))
  }, [monthAll])

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['food_usages'] })
    queryClient.invalidateQueries({ queryKey: ['food_usages_summary'] })
    queryClient.invalidateQueries({ queryKey: ['food_purchases'] })
    queryClient.invalidateQueries({ queryKey: ['foods'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const q = parseFloat(qty)
    if (!foodId || !date || !shift) {
      toast.error('Please select food item, shift, and date.')
      return
    }
    if (!(q > 0)) {
      toast.error('Quantity must be greater than 0.')
      return
    }
    setSaving(true)
    try {
      const { error } = await supabase.rpc('record_food_usage_fifo', {
        p_food_id: Number(foodId),
        p_qty: round2(q),
        p_shift: shift,
        p_created_date: date,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Food usage recorded using FIFO stock!')
      setQty('')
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
      qty: String(row.qty),
      shift: row.shift,
      created_date: row.created_date,
    })
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    const q = parseFloat(editForm.qty)
    if (!editForm.food_id || !editForm.created_date || !editForm.shift) {
      toast.error('Please fill all required fields.')
      return
    }
    if (!(q > 0)) {
      toast.error('Quantity must be greater than 0.')
      return
    }
    setUpdating(true)
    try {
      const { error } = await supabase.rpc('update_food_usage', {
        p_usage_id: editTarget.id,
        p_food_id: Number(editForm.food_id),
        p_qty: round2(q),
        p_shift: editForm.shift,
        p_created_date: editForm.created_date,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Food usage updated & FIFO stock recalculated!')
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
      const { error } = await supabase.rpc('delete_food_usage', {
        p_usage_id: deleteTarget.id,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Usage deleted and stock restored!')
      setDeleteTarget(null)
      invalidateAll()
    } finally {
      setDeleting(false)
    }
  }

  const foodOptions = foods.map((f) => ({
    value: f.id,
    label: `${f.name} (Available: ${formatNumber(f.stock)} ${f.unit})`,
  }))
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
      key: 'shift',
      label: 'Shift',
      render: (r) => (
        <Badge tone={r.shift === 'MORNING' ? 'sky' : 'amber'}>{r.shift}</Badge>
      ),
    },
    { key: 'qty', label: 'Qty', align: 'right', render: (r) => formatNumber(r.qty) },
    { key: 'rate', label: 'FIFO Rate', align: 'right', render: (r) => formatCurrency(r.rate) },
    {
      key: 'amount',
      label: 'Cost',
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
            title="Edit usage"
            onClick={() => openEdit(r)}
          />
          <CommonButton
            variant="iconDanger"
            size="icon"
            icon={Trash2}
            title="Delete & restore stock"
            onClick={() => setDeleteTarget(r)}
          />
        </div>
      ),
    },
  ]

  const summaryColumns = [
    { key: 'name', label: 'Food', className: 'font-semibold text-slate-800' },
    {
      key: 'qty',
      label: 'Used Qty',
      align: 'right',
      className: 'text-slate-700',
      render: (item) => `${formatNumber(item.qty)} ${item.unit}`,
    },
  ]

  const rows = listResult?.rows ?? []
  const totalCount = listResult?.count ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Food Usage"
        subtitle="FIFO batch deduction • Editing or deleting automatically recalculates stock"
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-bold text-slate-900">Record Daily Food Usage</h2>
          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2"
          >
            <SelectField
              label="Food Item"
              required
              placeholder="Select food..."
              value={foodId}
              onChange={(e) => setFoodId(e.target.value)}
              options={foodOptions}
            />
            <InputField
              label="Available Stock"
              value={
                selectedFood
                  ? `${formatNumber(selectedFood.stock)} ${selectedFood.unit}`
                  : ''
              }
              readOnly
              disabled
            />
            <InputField
              label="Quantity Used"
              required
              type="number"
              step="0.01"
              min="0"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="0.00"
            />
            <SelectField
              label="Shift"
              required
              value={shift}
              onChange={(e) => setShift(e.target.value)}
              options={shiftOptions}
            />
            <InputField
              label="Date"
              required
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <FormButtonSlot>
              <CommonButton type="submit" icon={Save} loading={saving} loadingText="Saving..." className="w-full">
                Save Usage
              </CommonButton>
            </FormButtonSlot>
          </form>
        </Card>

        <DataTable
          title={`${month.label} Summary`}
          columns={summaryColumns}
          data={groupedSummary}
          rowKey="name"
          emptyMessage="No usage this month."
        />
      </div>

      <DataTable
        title={`This Month Food Usage (${totalCount})`}
        columns={columns}
        data={rows}
        loading={isLoading}
        fetching={isFetching}
        error={error}
        emptyMessage="No food usage recorded this month."
        page={page}
        totalCount={totalCount}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next)
          setPage(1)
        }}
      />

      {/* Edit Usage Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Food Usage"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleUpdate} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            className="sm:col-span-2"
            label="Food Item"
            required
            value={editForm.food_id}
            onChange={(e) => setEditForm((p) => ({ ...p, food_id: e.target.value }))}
            options={foodOptions}
          />
          <InputField
            label="Quantity Used"
            required
            type="number"
            step="0.01"
            min="0"
            value={editForm.qty}
            onChange={(e) => setEditForm((p) => ({ ...p, qty: e.target.value }))}
          />
          <SelectField
            label="Shift"
            required
            value={editForm.shift}
            onChange={(e) => setEditForm((p) => ({ ...p, shift: e.target.value }))}
            options={shiftOptions}
          />
          <InputField
            className="sm:col-span-2"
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
              Update Usage
            </CommonButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Food Usage & Restore Stock?"
        variant="danger"
        confirmLabel="Delete & Restore"
        loading={deleting}
        description={
          deleteTarget && (
            <p>
              This will restore{' '}
              <strong>
                {formatNumber(deleteTarget.qty)} {deleteTarget.foods?.unit}
              </strong>{' '}
              of <strong>{deleteTarget.foods?.name}</strong> back to stock and its FIFO
              purchase batch.
            </p>
          )
        }
      />
    </div>
  )
}
