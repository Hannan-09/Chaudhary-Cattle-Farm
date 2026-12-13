import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import {
  downloadCSV,
  formatCurrency,
  formatDate,
  formatNumber,
  getCurrentMonthRange,
  round2,
} from '../../lib/utils'
import { exportBrandedPDF, pdfCurrency } from '../../lib/pdf'
import { PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, PageHeader, StatCard } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  InputField,
  SelectField,
} from '../../components/common'

export function UsageReportPage() {
  const month = useMemo(() => getCurrentMonthRange(), [])
  const [fromDate, setFromDate] = useState(month.start)
  const [toDate, setToDate] = useState(month.end)
  const [foodId, setFoodId] = useState('')
  const [shift, setShift] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [exportingCSV, setExportingCSV] = useState(false)
  const [exportingPDF, setExportingPDF] = useState(false)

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

  const { data: result, isLoading, isFetching, error } = useQuery({
    queryKey: ['usage_report', fromDate, toDate, foodId, shift, page, pageSize],
    queryFn: async () => {
      const from = (page - 1) * pageSize
      const to = from + pageSize - 1
      let query = supabase
        .from('food_usages')
        .select('*, foods(name, unit)', { count: 'exact' })
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
      if (foodId) query = query.eq('food_id', Number(foodId))
      if (shift) query = query.eq('shift', shift)
      const { data, count, error } = await query
      if (error) throw error
      return { rows: data ?? [], count: count ?? 0 }
    },
  })

  const { data: summaryRows = [] } = useQuery({
    queryKey: ['usage_report_summary', fromDate, toDate, foodId, shift],
    queryFn: async () => {
      let query = supabase
        .from('food_usages')
        .select('created_date, shift, qty, rate, amount, foods(name, unit)')
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
      if (foodId) query = query.eq('food_id', Number(foodId))
      if (shift) query = query.eq('shift', shift)
      const { data, error } = await query
      if (error) throw error
      return data ?? []
    },
  })

  const perFoodCost = useMemo(() => {
    const map = new Map()
    for (const r of summaryRows) {
      const name = r.foods?.name ?? 'Unknown'
      const unit = r.foods?.unit ?? ''
      const prev = map.get(name) ?? { name, unit, qty: 0, cost: 0 }
      prev.qty += Number(r.qty)
      prev.cost += Number(r.amount)
      map.set(name, prev)
    }
    return Array.from(map.values()).sort((a, b) => b.cost - a.cost)
  }, [summaryRows])

  const grandTotal = useMemo(
    () => round2(perFoodCost.reduce((acc, r) => acc + r.cost, 0)),
    [perFoodCost]
  )

  const handleExportCSV = () => {
    setExportingCSV(true)
    try {
      if (summaryRows.length === 0) {
        toast.error('No records to export for the selected filters.')
        return
      }
      const csvRows = [
        ['', ''],
        ['Report', 'Food Usage Report'],
        ['From Date', fromDate],
        ['To Date', toDate],
        ['Total Records', summaryRows.length],
        ['Grand Total Cost', grandTotal],
        ['', ''],
        ['Summary by Food', 'Unit', 'Total Qty', 'Total Cost'],
        ...perFoodCost.map((item) => [item.name, item.unit, round2(item.qty), round2(item.cost)]),
        ['', ''],
        ['Date', 'Food', 'Unit', 'Shift', 'Qty', 'Rate', 'Cost'],
        ...summaryRows.map((r) => [
          r.created_date,
          r.foods?.name ?? 'Unknown',
          r.foods?.unit ?? '',
          r.shift,
          r.qty,
          r.rate,
          r.amount,
        ]),
      ]
      const fromLbl = formatDate(fromDate).replace(/\//g, '-')
      const toLbl = formatDate(toDate).replace(/\//g, '-')
      downloadCSV(`Chaudhary-Cattle-Farm Usage-Report FROM ${fromLbl} TO ${toLbl}.csv`, csvRows)
      toast.success(`Exported ${summaryRows.length} rows to CSV!`)
    } finally {
      setExportingCSV(false)
    }
  }

  const handleExportPDF = () => {
    setExportingPDF(true)
    try {
      if (summaryRows.length === 0) {
        toast.error('No records to export for the selected filters.')
        return
      }
      const selectedFoodName = foodId
        ? foods.find((f) => String(f.id) === foodId)?.name ?? 'Selected Food'
        : 'All Foods'
      const fromLbl = formatDate(fromDate).replace(/\//g, '-')
      const toLbl = formatDate(toDate).replace(/\//g, '-')
      exportBrandedPDF({
        filename: `Chaudhary-Cattle-Farm Usage-Report FROM ${fromLbl} TO ${toLbl}.pdf`,
        title: 'Food Usage Report',
        subtitle: `${formatDate(fromDate)} to ${formatDate(toDate)}  |  ${selectedFoodName}  |  ${shift || 'All Shifts'}`,
        summaryItems: [
          { label: 'Total Entries', value: String(summaryRows.length) },
          { label: 'Foods Used', value: String(perFoodCost.length) },
          { label: 'Grand Total Cost', value: pdfCurrency(grandTotal) },
        ],
        tables: [
          {
            heading: 'Cost Summary by Food',
            columns: ['Food Item', 'Total Qty', 'Total Cost'],
            rows: perFoodCost.map((item) => [
              item.name,
              `${formatNumber(item.qty)} ${item.unit}`,
              pdfCurrency(item.cost),
            ]),
            foot: ['GRAND TOTAL', '', pdfCurrency(grandTotal)],
          },
          {
            heading: `Usage Entries (${summaryRows.length})`,
            columns: ['Date', 'Food', 'Shift', 'Qty', 'Rate', 'Cost'],
            rows: summaryRows.map((r) => [
              formatDate(r.created_date),
              `${r.foods?.name ?? 'Unknown'} (${r.foods?.unit ?? ''})`,
              r.shift,
              formatNumber(r.qty),
              pdfCurrency(r.rate),
              pdfCurrency(r.amount),
            ]),
            foot: ['TOTAL', '', '', '', '', pdfCurrency(grandTotal)],
          },
        ],
      })
      toast.success(`Exported ${summaryRows.length} rows to PDF!`)
    } finally {
      setExportingPDF(false)
    }
  }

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
    { key: 'rate', label: 'Rate', align: 'right', render: (r) => formatCurrency(r.rate) },
    {
      key: 'amount',
      label: 'Cost',
      align: 'right',
      className: 'font-bold text-slate-900',
      render: (r) => formatCurrency(r.amount),
    },
  ]

  const summaryColumns = [
    { key: 'name', label: 'Food', className: 'font-semibold text-slate-800' },
    {
      key: 'qty',
      label: 'Qty',
      align: 'right',
      className: 'text-slate-600',
      render: (item) => `${formatNumber(item.qty)} ${item.unit}`,
    },
    {
      key: 'cost',
      label: 'Cost',
      align: 'right',
      className: 'font-bold text-slate-900',
      render: (item) => formatCurrency(item.cost),
    },
  ]

  const rows = result?.rows ?? []
  const totalCount = result?.count ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Food Usage Report"
        subtitle="FIFO feed consumption cost breakdown • Export complete CSV or PDF report"
        action={
          <>
            <CommonButton
              variant="secondary"
              icon={Download}
              onClick={handleExportCSV}
              loading={exportingCSV}
              loadingText="Exporting..."
              disabled={summaryRows.length === 0}
            >
              Export CSV ({summaryRows.length})
            </CommonButton>
            <CommonButton
              icon={FileText}
              onClick={handleExportPDF}
              loading={exportingPDF}
              loadingText="Generating..."
              disabled={summaryRows.length === 0}
            >
              Export PDF ({summaryRows.length})
            </CommonButton>
          </>
        }
      />

      <Card className="p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
            label="Food Item"
            placeholder="All Foods"
            value={foodId}
            onChange={(e) => {
              setFoodId(e.target.value)
              setPage(1)
            }}
            options={foods.map((f) => ({ value: f.id, label: f.name }))}
          />
          <SelectField
            label="Shift"
            placeholder="All Shifts"
            value={shift}
            onChange={(e) => {
              setShift(e.target.value)
              setPage(1)
            }}
            options={[
              { value: 'MORNING', label: 'Morning' },
              { value: 'EVENING', label: 'Evening' },
            ]}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard label="Matching Entries" value={String(totalCount)} tone="brand" />
        <StatCard
          label="Grand Total Feed Cost"
          value={formatCurrency(grandTotal)}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <DataTable
          className="lg:col-span-2"
          title={`Usage Records (${totalCount})`}
          columns={columns}
          data={rows}
          loading={isLoading}
          fetching={isFetching}
          error={error}
          emptyMessage="No usage records found for selected filters."
          page={page}
          totalCount={totalCount}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next)
            setPage(1)
          }}
        />

        <DataTable
          title="Cost Summary by Food"
          columns={summaryColumns}
          data={perFoodCost}
          rowKey="name"
          emptyMessage="No data."
          footerRow={
            <tr className="bg-[#f0f7fc] font-bold">
              <td colSpan={2} className="px-4 py-2.5 text-slate-900">
                Grand Total
              </td>
              <td className="px-4 py-2.5 text-right text-slate-900">
                {formatCurrency(grandTotal)}
              </td>
            </tr>
          }
        />
      </div>
    </div>
  )
}
