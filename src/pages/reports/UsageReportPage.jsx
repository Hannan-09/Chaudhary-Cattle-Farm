import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../../lib/supabase'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getCurrentMonthRange,
  round2,
} from '../../lib/utils'
import { PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, PageHeader, StatCard } from '../../components/ui'
import { DataTable, InputField, SelectField } from '../../components/common'

export function UsageReportPage() {
  const month = useMemo(() => getCurrentMonthRange(), [])
  const [fromDate, setFromDate] = useState(month.start)
  const [toDate, setToDate] = useState(month.end)
  const [foodId, setFoodId] = useState('')
  const [shift, setShift] = useState('')
  const [page, setPage] = useState(1)

  const { data: foods = [] } = useQuery({
    queryKey: ['foods'],
    queryFn: async () => {
      const { data, error } = await supabase.from('foods').select('*').order('name')
      if (error) throw error
      return data
    },
  })

  const { data: result, isLoading } = useQuery({
    queryKey: ['usage_report', fromDate, toDate, foodId, shift, page],
    queryFn: async () => {
      const from = (page - 1) * PAGE_SIZE
      const to = from + PAGE_SIZE - 1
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
        .select('qty, amount, foods(name, unit)')
        .gte('created_date', fromDate)
        .lte('created_date', toDate)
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
        subtitle="FIFO feed consumption cost breakdown by food and shift"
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
          emptyMessage="No usage records found for selected filters."
          page={page}
          totalCount={totalCount}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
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
