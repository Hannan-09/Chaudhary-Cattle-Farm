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
import { ANIMAL_TYPE_OPTIONS, PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, PageHeader, StatCard } from '../../components/ui'
import {
  CommonButton,
  DataTable,
  InputField,
  SelectField,
} from '../../components/common'

export function MilkReportPage() {
  const month = useMemo(() => getCurrentMonthRange(), [])
  const [fromDate, setFromDate] = useState(month.start)
  const [toDate, setToDate] = useState(month.end)
  const [code, setCode] = useState('')
  const [animalType, setAnimalType] = useState('')
  const [shift, setShift] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [exporting, setExporting] = useState(false)
  const [exportingPDF, setExportingPDF] = useState(false)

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

  const { data: result, isLoading, isFetching, error } = useQuery({
    queryKey: ['milk_report', fromDate, toDate, code, animalType, shift, page, pageSize],
    queryFn: async () => {
      const from = (page - 1) * pageSize
      const to = from + pageSize - 1
      let query = supabase
        .from('milk')
        .select('*', { count: 'exact' })
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
      if (code) query = query.eq('code', code)
      if (animalType) query = query.eq('animal_type', animalType)
      if (shift) query = query.eq('shift', shift)
      const { data, count, error } = await query
      if (error) throw error
      return { rows: data ?? [], count: count ?? 0 }
    },
  })

  const { data: allFiltered = [] } = useQuery({
    queryKey: ['milk_report_all', fromDate, toDate, code, animalType, shift],
    queryFn: async () => {
      let query = supabase
        .from('milk')
        .select('*')
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
      if (code) query = query.eq('code', code)
      if (animalType) query = query.eq('animal_type', animalType)
      if (shift) query = query.eq('shift', shift)
      const { data, error } = await query
      if (error) throw error
      return data ?? []
    },
  })

  const stats = useMemo(() => {
    const morning = allFiltered
      .filter((r) => r.shift === 'MORNING')
      .reduce((acc, r) => acc + Number(r.liters), 0)
    const evening = allFiltered
      .filter((r) => r.shift === 'EVENING')
      .reduce((acc, r) => acc + Number(r.liters), 0)
    const totalLiters = round2(morning + evening)
    const totalAmount = round2(allFiltered.reduce((acc, r) => acc + Number(r.amount), 0))
    const avgFat = allFiltered.length
      ? round2(allFiltered.reduce((acc, r) => acc + Number(r.fat), 0) / allFiltered.length)
      : 0
    const avgRate = allFiltered.length
      ? round2(allFiltered.reduce((acc, r) => acc + Number(r.rate), 0) / allFiltered.length)
      : 0
    return {
      morning: round2(morning),
      evening: round2(evening),
      totalLiters,
      totalAmount,
      avgFat,
      avgRate,
    }
  }, [allFiltered])

  const handleExportCSV = async () => {
    setExporting(true)
    try {
      if (allFiltered.length === 0) {
        toast.error('No records to export for the selected filters.')
        return
      }
      const csvRows = [
        ['', ''],
        ['Total Liters', stats.totalLiters],
        ['Morning', stats.morning],
        ['Evening', stats.evening],
        ['Fat', stats.avgFat],
        ['Rate', stats.avgRate],
        ['Amount', stats.totalAmount],
        ['', ''],
        ['Code', 'Animal', 'Shift', 'Liters', 'Fat', 'Rate', 'Amount', 'Date'],
        ...allFiltered.map((r) => [
          r.code,
          r.animal_type || 'BUFFALO',
          r.shift,
          r.liters,
          r.fat,
          r.rate,
          r.amount,
          r.created_date,
        ]),
      ]
      const fromLbl = formatDate(fromDate).replace(/\//g, '-')
      const toLbl = formatDate(toDate).replace(/\//g, '-')
      downloadCSV(`Chaudhary-Cattle-Farm Milk-Report FROM ${fromLbl} TO ${toLbl}.csv`, csvRows)
      toast.success(`Exported ${allFiltered.length} rows to CSV!`)
    } finally {
      setExporting(false)
    }
  }

  const handleExportPDF = () => {
    setExportingPDF(true)
    try {
      if (allFiltered.length === 0) {
        toast.error('No records to export for the selected filters.')
        return
      }
      const filterParts = [
        `${formatDate(fromDate)} to ${formatDate(toDate)}`,
        code ? `Code: ${code}` : 'All Codes',
        animalType ? (animalType === 'COW' ? 'Cow' : 'Buffalo') : 'All Animals',
        shift || 'All Shifts',
      ]
      const fromLbl = formatDate(fromDate).replace(/\//g, '-')
      const toLbl = formatDate(toDate).replace(/\//g, '-')
      exportBrandedPDF({
        filename: `Chaudhary-Cattle-Farm Milk-Report FROM ${fromLbl} TO ${toLbl}.pdf`,
        title: 'Milk Report',
        subtitle: filterParts.join('  |  '),
        summaryItems: [
          { label: 'Total Liters', value: `${formatNumber(stats.totalLiters)} L` },
          { label: 'Morning', value: `${formatNumber(stats.morning)} L` },
          { label: 'Evening', value: `${formatNumber(stats.evening)} L` },
          { label: 'Avg Fat', value: formatNumber(stats.avgFat) },
          { label: 'Avg Rate', value: pdfCurrency(stats.avgRate) },
          { label: 'Total Amount', value: pdfCurrency(stats.totalAmount) },
        ],
        tables: [
          {
            heading: `Milk Entries (${allFiltered.length})`,
            columns: ['Date', 'Code', 'Animal', 'Shift', 'Liters', 'Fat', 'Rate', 'Amount'],
            rows: allFiltered.map((r) => [
              formatDate(r.created_date),
              r.code,
              (r.animal_type || 'BUFFALO') === 'COW' ? 'Cow' : 'Buffalo',
              r.shift,
              formatNumber(r.liters),
              formatNumber(r.fat),
              pdfCurrency(r.rate),
              pdfCurrency(r.amount),
            ]),
            foot: [
              'TOTAL',
              '',
              '',
              '',
              `${formatNumber(stats.totalLiters)} L`,
              formatNumber(stats.avgFat),
              pdfCurrency(stats.avgRate),
              pdfCurrency(stats.totalAmount),
            ],
          },
        ],
      })
      toast.success(`Exported ${allFiltered.length} rows to PDF!`)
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
  ]

  const rows = result?.rows ?? []
  const totalCount = result?.count ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Milk Report"
        subtitle="Filter dairy slips and export complete CSV or PDF report"
        action={
          <>
            <CommonButton
              variant="secondary"
              icon={Download}
              onClick={handleExportCSV}
              loading={exporting}
              loadingText="Exporting..."
              disabled={allFiltered.length === 0}
            >
              Export CSV ({allFiltered.length})
            </CommonButton>
            <CommonButton
              icon={FileText}
              onClick={handleExportPDF}
              loading={exportingPDF}
              loadingText="Generating..."
              disabled={allFiltered.length === 0}
            >
              Export PDF ({allFiltered.length})
            </CommonButton>
          </>
        }
      />

      <Card className="p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
            label="Dairy Code"
            placeholder="All Codes"
            value={code}
            onChange={(e) => {
              setCode(e.target.value)
              setPage(1)
            }}
            options={dairyCodes.map((dc) => ({
              value: dc.code,
              label: `${dc.code} — ${dc.label}`,
            }))}
          />
          <SelectField
            label="Animal Type"
            placeholder="All Animals"
            value={animalType}
            onChange={(e) => {
              setAnimalType(e.target.value)
              setPage(1)
            }}
            options={ANIMAL_TYPE_OPTIONS}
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <StatCard label="Total Liters" value={`${formatNumber(stats.totalLiters)} L`} tone="brand" />
        <StatCard label="Morning" value={`${formatNumber(stats.morning)} L`} />
        <StatCard label="Evening" value={`${formatNumber(stats.evening)} L`} />
        <StatCard label="Avg Fat" value={formatNumber(stats.avgFat)} />
        <StatCard label="Avg Rate" value={formatCurrency(stats.avgRate)} />
        <StatCard label="Total Amount" value={formatCurrency(stats.totalAmount)} tone="success" />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        loading={isLoading}
        fetching={isFetching}
        error={error}
        emptyMessage="No milk records found for selected filters."
        page={page}
        totalCount={totalCount}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next)
          setPage(1)
        }}
      />
    </div>
  )
}
