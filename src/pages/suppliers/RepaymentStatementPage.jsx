import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import { formatCurrency, formatDate, getCurrentMonthRange } from '../../lib/utils'
import { PAGE_SIZE } from '../../lib/constants'
import { Card, PageHeader, StatCard } from '../../components/ui'
import { DataTable, InputField, SelectField } from '../../components/common'

export function RepaymentStatementPage() {
  const month = useMemo(() => getCurrentMonthRange(), [])
  const [fromDate, setFromDate] = useState(month.start)
  const [toDate, setToDate] = useState(month.end)
  const [supplierId, setSupplierId] = useState('')
  const [page, setPage] = useState(1)

  const { data: suppliers = [] } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data, error } = await supabase.from('suppliers').select('*').order('name')
      if (error) throw error
      return data
    },
  })

  const { data: result, isLoading } = useQuery({
    queryKey: ['repayment_statement', fromDate, toDate, supplierId, page],
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE - 1
      let query = supabase
        .from('supplier_repayments')
        .select('*, suppliers(name)', { count: 'exact' })
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to)
      if (supplierId) query = query.eq('supplier_id', Number(supplierId))
      const { data, count, error } = await query
      if (error) throw error
      return { rows: data ?? [], count: count ?? 0 }
    },
  })

  const { data: totalAmount = 0 } = useQuery({
    queryKey: ['repayment_statement_total', fromDate, toDate, supplierId],
    queryFn: async () => {
      let query = supabase
        .from('supplier_repayments')
        .select('amount')
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
      if (supplierId) query = query.eq('supplier_id', Number(supplierId))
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
      key: 'amount',
      label: 'Amount Paid',
      align: 'right',
      className: 'font-bold text-emerald-700',
      render: (r) => formatCurrency(r.amount),
    },
  ]

  const rows = result?.rows ?? []
  const totalCount = result?.count ?? 0

  return (
    <div className="space-y-5">
      <PageHeader
        title="Repayment Statement"
        subtitle="Filter supplier repayment history by date range and supplier"
      />

      <Card className="p-5">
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
            label="Supplier"
            placeholder="All Suppliers"
            value={supplierId}
            onChange={(e) => {
              setSupplierId(e.target.value)
              setPage(1)
            }}
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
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
        emptyMessage="No repayments found for selected filters."
        page={page}
        totalCount={totalCount}
        pageSize={PAGE_SIZE}
        onPageChange={setPage}
      />
    </div>
  )
}
