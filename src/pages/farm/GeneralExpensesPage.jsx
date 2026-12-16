import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, FileText, Pencil, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import {
  downloadCSV,
  formatCurrency,
  formatDate,
  getCurrentMonthRange,
  getTodayISO,
  round2,
} from '../../lib/utils'
import { exportBrandedPDF, pdfCurrency } from '../../lib/pdf'
import { PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, ConfirmDialog, Modal, PageHeader, StatCard } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  FormButtonSlot,
  InputField,
  SelectField,
} from '../../components/common'

const PAYMENT_OPTIONS = [
  { value: 'CASH', label: 'Cash' },
  { value: 'ONLINE', label: 'Online / UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
]

export function GeneralExpensesPage() {
  const queryClient = useQueryClient()
  const month = useMemo(() => getCurrentMonthRange(), [])

  // Form
  const [categoryId, setCategoryId] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [expenseDate, setExpenseDate] = useState(getTodayISO())
  const [saving, setSaving] = useState(false)

  // Filters & Pagination
  const [fromDate, setFromDate] = useState(month.start)
  const [toDate, setToDate] = useState(month.end)
  const [filterCat, setFilterCat] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  // Edit / Delete
  const [editTarget, setEditTarget] = useState(null)
  const [updating, setUpdating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)

  const { data: categories = [] } = useQuery({
    queryKey: ['expense_categories'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('expense_categories')
        .select('*')
        .eq('is_active', true)
        .order('id')
      if (error) throw error
      return data ?? []
    },
  })

  const { data: rows = [], isLoading, isFetching, error } = useQuery({
    queryKey: ['general_expenses', fromDate, toDate, filterCat],
    queryFn: async () => {
      let query = supabase
        .from('general_expenses')
        .select('*, expense_categories(id, name)')
        .gte('expense_date', fromDate)
        .lte('expense_date', toDate)
        .order('expense_date', { ascending: false })
        .order('id', { ascending: false })
      if (filterCat) query = query.eq('category_id', Number(filterCat))
      const { data, error } = await query
      if (error) throw error
      return data ?? []
    },
  })

  const totalAmount = useMemo(
    () => round2(rows.reduce((acc, r) => acc + Number(r.amount), 0)),
    [rows]
  )

  const byCategory = useMemo(() => {
    const map = new Map()
    for (const r of rows) {
      const name = r.expense_categories?.name ?? 'Other'
      map.set(name, round2((map.get(name) ?? 0) + Number(r.amount)))
    }
    return Array.from(map.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
  }, [rows])

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize
    return rows.slice(start, start + pageSize)
  }, [rows, page, pageSize])

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['general_expenses'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const a = parseFloat(amount)
    if (!categoryId || !description.trim() || !expenseDate) {
      toast.error('Please select category, description, and date.')
      return
    }
    if (!(a > 0)) {
      toast.error('Amount must be greater than 0.')
      return
    }
    setSaving(true)
    try {
      const { error } = await supabase.from('general_expenses').insert({
        category_id: Number(categoryId),
        description: description.trim(),
        amount: round2(a),
        payment_mode: paymentMode,
        expense_date: expenseDate,
      })
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Expense recorded!')
      setDescription('')
      setAmount('')
      setPage(1)
      invalidateAll()
    } finally {
      setSaving(false)
    }
  }

  const handleUpdate = async (e) => {
    e.preventDefault()
    if (!editTarget) return
    const a = parseFloat(editTarget.amount)
    if (!(a > 0) || !editTarget.description.trim()) {
      toast.error('Please enter valid description and amount.')
      return
    }
    setUpdating(true)
    try {
      const { error } = await supabase
        .from('general_expenses')
        .update({
          category_id: Number(editTarget.category_id),
          description: editTarget.description.trim(),
          amount: round2(a),
          payment_mode: editTarget.payment_mode,
          expense_date: editTarget.expense_date,
        })
        .eq('id', editTarget.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Expense updated!')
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
      const { error } = await supabase
        .from('general_expenses')
        .delete()
        .eq('id', deleteTarget.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Expense deleted.')
      setDeleteTarget(null)
      invalidateAll()
    } finally {
      setDeleting(false)
    }
  }

  const handleExportCSV = () => {
    if (rows.length === 0) return toast.error('No records to export.')
    const fromLbl = formatDate(fromDate).replace(/\//g, '-')
    const toLbl = formatDate(toDate).replace(/\//g, '-')
    const csvRows = [
      ['Date', 'Category', 'Description', 'Mode', 'Amount'],
      ...rows.map((r) => [
        r.expense_date,
        r.expense_categories?.name ?? '',
        r.description,
        r.payment_mode,
        r.amount,
      ]),
    ]
    downloadCSV(`Chaudhary-Cattle-Farm General-Expenses FROM ${fromLbl} TO ${toLbl}.csv`, csvRows)
    toast.success(`Exported ${rows.length} rows to CSV!`)
  }

  const handleExportPDF = () => {
    if (rows.length === 0) return toast.error('No records to export.')
    const fromLbl = formatDate(fromDate).replace(/\//g, '-')
    const toLbl = formatDate(toDate).replace(/\//g, '-')
    exportBrandedPDF({
      filename: `Chaudhary-Cattle-Farm General-Expenses FROM ${fromLbl} TO ${toLbl}.pdf`,
      title: 'General Expenses',
      subtitle: `${formatDate(fromDate)} to ${formatDate(toDate)}`,
      summaryItems: [
        { label: 'Total Entries', value: String(rows.length) },
        { label: 'Total Amount', value: pdfCurrency(totalAmount) },
      ],
      tables: [
        {
          heading: `Farm Overheads & Staff Expenses (${rows.length})`,
          columns: ['Date', 'Category', 'Description', 'Mode', 'Amount'],
          rows: rows.map((r) => [
            formatDate(r.expense_date),
            r.expense_categories?.name ?? '',
            r.description,
            r.payment_mode,
            pdfCurrency(r.amount),
          ]),
          foot: ['TOTAL', '', '', '', pdfCurrency(totalAmount)],
        },
      ],
    })
    toast.success(`Exported ${rows.length} rows to PDF!`)
  }

  const categoryOptions = categories.map((c) => ({ value: String(c.id), label: c.name }))

  const columns = [
    {
      key: 'expense_date',
      label: 'Date',
      className: 'whitespace-nowrap text-slate-700',
      render: (r) => formatDate(r.expense_date),
    },
    {
      key: 'category',
      label: 'Category',
      render: (r) => <Badge tone="sky">{r.expense_categories?.name ?? 'Other'}</Badge>,
    },
    { key: 'description', label: 'Description', className: 'font-semibold text-slate-800' },
    {
      key: 'payment_mode',
      label: 'Mode',
      render: (r) => <Badge tone={r.payment_mode === 'CASH' ? 'emerald' : 'slate'}>{r.payment_mode}</Badge>,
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
            title="Edit expense"
            onClick={() =>
              setEditTarget({
                id: r.id,
                category_id: String(r.category_id),
                description: r.description,
                amount: String(r.amount),
                payment_mode: r.payment_mode,
                expense_date: r.expense_date,
              })
            }
          />
          <CommonButton
            variant="iconDanger"
            size="icon"
            icon={Trash2}
            title="Delete expense"
            onClick={() => setDeleteTarget(r)}
          />
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="General Farm Expenses"
        subtitle="Staff salary, electricity, diesel, maintenance • Included in Dashboard Net Profit"
        action={
          <>
            <CommonButton variant="secondary" icon={Download} onClick={handleExportCSV} disabled={rows.length === 0}>
              Export CSV ({rows.length})
            </CommonButton>
            <CommonButton icon={FileText} onClick={handleExportPDF} disabled={rows.length === 0}>
              Export PDF ({rows.length})
            </CommonButton>
          </>
        }
      />

      <Card className="p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-900">Record Farm Expense</h2>
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 items-start gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <SelectField
            label="Category"
            required
            placeholder="Select category..."
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            options={categoryOptions}
          />
          <InputField
            label="Description"
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Raju monthly salary / Diesel 20L"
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
          <SelectField
            label="Payment Mode"
            required
            value={paymentMode}
            onChange={(e) => setPaymentMode(e.target.value)}
            options={PAYMENT_OPTIONS}
          />
          <InputField
            label="Date"
            required
            type="date"
            value={expenseDate}
            onChange={(e) => setExpenseDate(e.target.value)}
          />
          <FormButtonSlot>
            <CommonButton type="submit" icon={Save} loading={saving} loadingText="Saving..." className="w-full">
              Save Expense
            </CommonButton>
          </FormButtonSlot>
        </form>
      </Card>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <InputField
            label="From Date"
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value)
              setPage(1)
            }}
          />
          <InputField
            label="To Date"
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value)
              setPage(1)
            }}
          />
          <SelectField
            label="Filter Category"
            placeholder="All Categories"
            value={filterCat}
            onChange={(e) => {
              setFilterCat(e.target.value)
              setPage(1)
            }}
            options={categoryOptions}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard label="Matching Entries" value={String(rows.length)} tone="brand" />
        <StatCard label="Filtered Total Expense" value={formatCurrency(totalAmount)} tone="danger" />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <DataTable
          className="lg:col-span-2"
          title={`Expense Records (${rows.length})`}
          columns={columns}
          data={paginated}
          loading={isLoading}
          fetching={isFetching}
          error={error}
          emptyMessage="No general expenses found for selected filters."
          page={page}
          totalCount={rows.length}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next)
            setPage(1)
          }}
        />

        <DataTable
          title="Category Summary"
          data={byCategory}
          rowKey="name"
          emptyMessage="No expenses."
          columns={[
            { key: 'name', label: 'Category', className: 'font-semibold text-slate-800' },
            {
              key: 'total',
              label: 'Total',
              align: 'right',
              className: 'font-bold text-slate-900',
              render: (item) => formatCurrency(item.total),
            },
          ]}
        />
      </div>

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Farm Expense"
        maxWidth="max-w-md"
      >
        {editTarget && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <SelectField
              label="Category"
              required
              value={editTarget.category_id}
              onChange={(e) => setEditTarget((p) => ({ ...p, category_id: e.target.value }))}
              options={categoryOptions}
            />
            <InputField
              label="Description"
              required
              value={editTarget.description}
              onChange={(e) => setEditTarget((p) => ({ ...p, description: e.target.value }))}
            />
            <InputField
              label="Amount (₹)"
              required
              type="number"
              step="0.01"
              min="0"
              value={editTarget.amount}
              onChange={(e) => setEditTarget((p) => ({ ...p, amount: e.target.value }))}
            />
            <SelectField
              label="Payment Mode"
              required
              value={editTarget.payment_mode}
              onChange={(e) => setEditTarget((p) => ({ ...p, payment_mode: e.target.value }))}
              options={PAYMENT_OPTIONS}
            />
            <InputField
              label="Date"
              required
              type="date"
              value={editTarget.expense_date}
              onChange={(e) => setEditTarget((p) => ({ ...p, expense_date: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2">
              <CommonButton variant="secondary" onClick={() => setEditTarget(null)}>
                Cancel
              </CommonButton>
              <CommonButton type="submit" icon={Save} loading={updating} loadingText="Updating...">
                Update
              </CommonButton>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Expense?"
        variant="danger"
        confirmLabel="Delete"
        loading={deleting}
        description={
          deleteTarget && (
            <p>
              Delete <strong>{deleteTarget.description}</strong> (
              {formatCurrency(deleteTarget.amount)})?
            </p>
          )
        }
      />
    </div>
  )
}
