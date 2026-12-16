import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FileText } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { formatCurrency, formatDate, getCurrentMonthRange } from '../../lib/utils'
import { exportBrandedPDF, pdfCurrency } from '../../lib/pdf'
import {
  PAGE_SIZE,
  REPAYMENT_MODE_LABELS,
  REPAYMENT_MODE_OPTIONS,
} from '../../lib/constants'
import { Badge, Card, PageHeader, StatCard } from '../../components/ui'
import { CommonButton, DataTable, InputField, SelectField } from '../../components/common'

function modeTone(mode) {
  if (mode === 'ONLINE') return 'sky'
  if (mode === 'CHEQUE') return 'amber'
  if (mode === 'BANK_TRANSFER') return 'slate'
  return 'emerald'
}

export function RepaymentStatementPage() {
  const month = useMemo(() => getCurrentMonthRange(), [])
  const [fromDate, setFromDate] = useState(month.start)
  const [toDate, setToDate] = useState(month.end)
  const [supplierId, setSupplierId] = useState('')
  const [paymentMode, setPaymentMode] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)
  const [exportingPDF, setExportingPDF] = useState(false)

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

  const { data: result, isLoading, isFetching, error } = useQuery({
    queryKey: ['repayment_statement', fromDate, toDate, supplierId, paymentMode, page, pageSize],
    queryFn: async () => {
      const from = (page - 1) * pageSize
      const to = from + pageSize - 1
      let query = supabase
        .from('supplier_repayments')
        .select('*, suppliers(name)', { count: 'exact' })
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
      if (supplierId) query = query.eq('supplier_id', Number(supplierId))
      if (paymentMode) query = query.eq('payment_mode', paymentMode)
      const { data, count, error } = await query
      if (error) throw error
      return { rows: data ?? [], count: count ?? 0 }
    },
  })

  const { data: totalAmount = 0 } = useQuery({
    queryKey: ['repayment_statement_total', fromDate, toDate, supplierId, paymentMode],
    queryFn: async () => {
      let query = supabase
        .from('supplier_repayments')
        .select('amount')
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
      if (supplierId) query = query.eq('supplier_id', Number(supplierId))
      if (paymentMode) query = query.eq('payment_mode', paymentMode)
      const { data, error } = await query
      if (error) throw error
      return (data ?? []).reduce((acc, r) => acc + Number(r.amount), 0)
    },
  })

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
  ]

  const rows = result?.rows ?? []
  const totalCount = result?.count ?? 0

  const handleExportPDF = async () => {
    setExportingPDF(true)
    try {
      let query = supabase
        .from('supplier_repayments')
        .select('*, suppliers(name)')
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
      if (supplierId) query = query.eq('supplier_id', Number(supplierId))
      if (paymentMode) query = query.eq('payment_mode', paymentMode)
      const { data, error } = await query
      if (error) {
        toast.error(error.message)
        return
      }
      if (!data?.length) {
        toast.error('No records to export.')
        return
      }
      const fromLbl = formatDate(fromDate).replace(/\//g, '-')
      const toLbl = formatDate(toDate).replace(/\//g, '-')
      exportBrandedPDF({
        filename: `Chaudhary-Cattle-Farm Repayment-Statement FROM ${fromLbl} TO ${toLbl}.pdf`,
        title: 'Repayment Statement',
        subtitle: `${formatDate(fromDate)} to ${formatDate(toDate)}`,
        summaryItems: [
          { label: 'Records', value: String(data.length) },
          { label: 'Total Repaid', value: pdfCurrency(totalAmount) },
        ],
        tables: [
          {
            heading: `Supplier Repayments (${data.length})`,
            columns: ['Date', 'Supplier', 'Payment Mode', 'Amount Paid'],
            rows: data.map((r) => [
              formatDate(r.created_date),
              r.suppliers?.name ?? '',
              REPAYMENT_MODE_LABELS[r.payment_mode || 'CASH'] || r.payment_mode || 'Cash',
              pdfCurrency(r.amount),
            ]),
            foot: ['TOTAL', '', '', pdfCurrency(totalAmount)],
          },
        ],
      })
      toast.success(`Exported ${data.length} rows to PDF!`)
    } finally {
      setExportingPDF(false)
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Repayment Statement"
        subtitle="Filter supplier repayment history by date range, supplier, and payment mode"
        action={
          <CommonButton
            icon={FileText}
            onClick={handleExportPDF}
            loading={exportingPDF}
            loadingText="Generating..."
            disabled={totalCount === 0}
          >
            Export PDF ({totalCount})
          </CommonButton>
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
            label="Supplier"
            placeholder="All Suppliers"
            value={supplierId}
            onChange={(e) => {
              setSupplierId(e.target.value)
              setPage(1)
            }}
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
          />
          <SelectField
            label="Payment Mode"
            placeholder="All Modes"
            value={paymentMode}
            onChange={(e) => {
              setPaymentMode(e.target.value)
              setPage(1)
            }}
            options={REPAYMENT_MODE_OPTIONS}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <StatCard label="Matching Records" value={String(totalCount)} tone="brand" />
        <StatCard
          label="Total Repaid (Filtered)"
          value={formatCurrency(totalAmount)}
          tone="success"
        />
      </div>

      <DataTable
        columns={columns}
        data={rows}
        loading={isLoading}
        fetching={isFetching}
        error={error}
        emptyMessage="No repayments found for selected filters."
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
