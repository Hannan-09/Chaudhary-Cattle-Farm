import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  CheckCircle2,
  Milk,
  PawPrint,
  Plus,
  Stethoscope,
  TrendingDown,
  TrendingUp,
  Wallet,
  Wheat,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { supabase } from '../lib/supabase'
import {
  formatCurrency,
  formatDate,
  formatNumber,
  getCurrentMonthRange,
  getTodayISO,
  round2,
} from '../lib/utils'
import { Badge, Card, EmptyState, PageHeader, StatCard } from '../components/ui'
import { CommonButton, DataTable } from '../components/common'

const MILKING_STATES = new Set([
  'Fresh Lactation',
  'Early Lactation',
  'Mid Lactation',
  'Late Lactation',
])

const DRY_STATES = new Set(['Dry', 'Dry - Close Up'])

function stateBadgeTone(stateName) {
  if (stateName === 'Fresh Lactation') return 'emerald'
  if (MILKING_STATES.has(stateName)) return 'sky'
  if (DRY_STATES.has(stateName)) return 'amber'
  return 'slate'
}

export function DashboardPage() {
  const month = useMemo(() => getCurrentMonthRange(), [])
  const today = getTodayISO()

  // 1. Core Financial & Monthly Milk Summary RPC
  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['dashboard', 'summary', month.start, month.end],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_dashboard_summary', {
        p_month_start: month.start,
        p_month_end: month.end,
      })
      if (error) throw error
      return data
    },
  })

  // 2. Today's Milk Entries
  const { data: todayMilk = [], isLoading: todayMilkLoading } = useQuery({
    queryKey: ['dashboard', 'today_milk', today],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('milk')
        .select('code, animal_type, shift, liters, amount')
        .eq('created_date', today)
      if (error) throw error
      return data ?? []
    },
  })

  // 3. Active Foods Stock
  const { data: foods = [], isLoading: foodsLoading } = useQuery({
    queryKey: ['foods'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('foods')
        .select('*')
        .eq('is_active', true)
        .order('stock', { ascending: true })
      if (error) throw error
      return data ?? []
    },
  })

  // 4. Suppliers Balances
  const { data: suppliers = [], isLoading: suppliersLoading } = useQuery({
    queryKey: ['suppliers'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('suppliers')
        .select('*')
        .eq('is_active', true)
        .order('balance', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })

  // 5. This Month Repayments Total
  const { data: monthlyRepayments = 0 } = useQuery({
    queryKey: ['dashboard', 'monthly_repayments', month.start, month.end],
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

  // 6. This Month Medical Records (CASH vs PAYLATER + recent 5)
  const { data: monthMedical = [], isLoading: medicalLoading } = useQuery({
    queryKey: ['dashboard', 'month_medical', month.start, month.end],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('medical_records')
        .select('id, description, amount, payment_mode, created_date, suppliers(name)')
        .gte('created_date', month.start)
        .lte('created_date', month.end)
        .order('created_date', { ascending: false })
        .order('id', { ascending: false })
      if (error) throw error
      return data ?? []
    },
  })

  // 7. Active Animals & Lactation States
  const { data: animals = [], isLoading: animalsLoading } = useQuery({
    queryKey: ['dashboard', 'animals'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('animals')
        .select('id, animal_type, lactation_states(name, gujarati_label)')
        .eq('is_active', true)
      if (error) throw error
      return data ?? []
    },
  })

  // Financial Metrics
  const income = Number(summary?.monthly_income ?? 0)
  const foodExpense = Number(summary?.monthly_food_expense ?? 0)
  const medicalExpense = Number(summary?.monthly_medical_expense ?? 0)
  const otherExpense = Number(summary?.monthly_other_expense ?? 0)
  const totalExpenses = round2(foodExpense + medicalExpense + otherExpense)
  const profit = round2(income - totalExpenses)
  const totalPayable = Number(summary?.total_payable ?? 0)
  const allTimeRepayments = Number(summary?.all_time_repayments ?? 0)
  const allTimeOtherExpense = Number(summary?.all_time_other_expense ?? 0)
  const cashBalance = round2(
    Number(summary?.all_time_milk_income ?? 0) -
      (Number(summary?.all_time_cash_medical ?? 0) + allTimeRepayments + allTimeOtherExpense)
  )

  // Today's Milk Metrics
  const todayStats = useMemo(() => {
    const morningL = todayMilk
      .filter((r) => r.shift === 'MORNING')
      .reduce((acc, r) => acc + Number(r.liters), 0)
    const eveningL = todayMilk
      .filter((r) => r.shift === 'EVENING')
      .reduce((acc, r) => acc + Number(r.liters), 0)
    const totalAmount = todayMilk.reduce((acc, r) => acc + Number(r.amount), 0)
    return {
      morningL: round2(morningL),
      eveningL: round2(eveningL),
      totalL: round2(morningL + eveningL),
      totalAmount: round2(totalAmount),
      count: todayMilk.length,
    }
  }, [todayMilk])

  // Today vs Monthly by Dairy Code
  const milkByCodeCombined = useMemo(() => {
    return (summary?.milk_by_code ?? []).map((item) => {
      const tRows = todayMilk.filter((r) => r.code === item.code)
      const tMorning = tRows
        .filter((r) => r.shift === 'MORNING')
        .reduce((acc, r) => acc + Number(r.liters), 0)
      const tEvening = tRows
        .filter((r) => r.shift === 'EVENING')
        .reduce((acc, r) => acc + Number(r.liters), 0)
      const tAmount = tRows.reduce((acc, r) => acc + Number(r.amount), 0)
      const mMorning = Number(item.morning_liters)
      const mEvening = Number(item.evening_liters)
      return {
        code: item.code,
        label: item.label,
        todayMorning: round2(tMorning),
        todayEvening: round2(tEvening),
        todayTotal: round2(tMorning + tEvening),
        todayAmount: round2(tAmount),
        monthMorning: round2(mMorning),
        monthEvening: round2(mEvening),
        monthTotal: round2(mMorning + mEvening),
        monthAmount: round2(Number(item.total_amount)),
      }
    })
  }, [summary, todayMilk])

  // Stock Alerts
  const lowStockFoods = useMemo(
    () => foods.filter((f) => Number(f.stock) < 50),
    [foods]
  )
  const outOfStockCount = useMemo(
    () => foods.filter((f) => Number(f.stock) <= 0).length,
    [foods]
  )

  // Medicine Breakdown
  const medBreakdown = useMemo(() => {
    const cash = monthMedical
      .filter((r) => r.payment_mode === 'CASH')
      .reduce((acc, r) => acc + Number(r.amount), 0)
    const payLater = monthMedical
      .filter((r) => r.payment_mode === 'PAYLATER')
      .reduce((acc, r) => acc + Number(r.amount), 0)
    return {
      cash: round2(cash),
      payLater: round2(payLater),
      total: round2(cash + payLater),
      recent: monthMedical.slice(0, 5),
    }
  }, [monthMedical])

  // Animal Herd Breakdown
  const herdStats = useMemo(() => {
    const buffaloes = animals.filter((a) => a.animal_type === 'BUFFALO').length
    const cows = animals.filter((a) => a.animal_type === 'COW').length
    const milking = animals.filter((a) =>
      MILKING_STATES.has(a.lactation_states?.name)
    ).length
    const dry = animals.filter((a) =>
      DRY_STATES.has(a.lactation_states?.name)
    ).length

    const byStateMap = new Map()
    for (const a of animals) {
      const name = a.lactation_states?.name ?? 'Unknown'
      const guj = a.lactation_states?.gujarati_label ?? ''
      const prev = byStateMap.get(name) ?? { name, guj, count: 0 }
      prev.count += 1
      byStateMap.set(name, prev)
    }
    const byState = Array.from(byStateMap.values()).sort((a, b) => b.count - a.count)

    return { total: animals.length, buffaloes, cows, milking, dry, byState }
  }, [animals])

  const chartData = [
    { name: 'Milk Income', amount: income, color: '#0099DB' },
    { name: 'Feed (FIFO)', amount: foodExpense, color: '#facc15' },
    { name: 'Medical', amount: medicalExpense, color: '#f43f5e' },
    { name: 'Other Exp', amount: otherExpense, color: '#8b5cf6' },
    { name: 'Profit', amount: profit, color: profit >= 0 ? '#10b981' : '#e11d48' },
  ]

  const pct = (part, total) => (total > 0 ? Math.min(100, Math.round((part / total) * 100)) : 0)

  return (
    <div className="space-y-5">
      <PageHeader
        title="Farm Dashboard"
        subtitle={`Complete live overview • Today (${formatDate(today)}) & ${month.label}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Link to="/farm/milk">
              <CommonButton size="sm" icon={Plus}>
                Milk Entry
              </CommonButton>
            </Link>
            <Link to="/farm/food-usage">
              <CommonButton variant="secondary" size="sm" icon={Wheat}>
                Food Usage
              </CommonButton>
            </Link>
            <Link to="/farm/medicine">
              <CommonButton variant="secondary" size="sm" icon={Stethoscope}>
                Medicine
              </CommonButton>
            </Link>
            <Link to="/suppliers/repayments">
              <CommonButton variant="secondary" size="sm" icon={Wallet}>
                Repayment
              </CommonButton>
            </Link>
          </div>
        }
      />

      {/* Low Stock Alert Strip (only shown if any food is low or out) */}
      {lowStockFoods.length > 0 && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-300/80 bg-gradient-to-r from-[#fef9c3] to-amber-50 px-5 py-3.5 shadow-xs sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-amber-500/15 p-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-extrabold text-amber-900">
                Stock Alert: {lowStockFoods.length} feed{' '}
                {lowStockFoods.length === 1 ? 'item needs' : 'items need'} restocking
                {outOfStockCount > 0 ? ` (${outOfStockCount} out of stock!)` : ''}
              </p>
              <p className="text-xs font-medium text-amber-800/85">
                {lowStockFoods
                  .slice(0, 4)
                  .map((f) => `${f.name} (${formatNumber(f.stock)} ${f.unit})`)
                  .join('  •  ')}
              </p>
            </div>
          </div>
          <Link to="/farm/food-purchase">
            <CommonButton size="sm" icon={ArrowRight}>
              Purchase Stock
            </CommonButton>
          </Link>
        </div>
      )}

      {/* Band 1: Today's Snapshot Banner */}
      <div className="brand-gradient relative overflow-hidden rounded-2xl p-5 text-white shadow-lg shadow-[#005f93]/15">
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-[#FFE119]/20 blur-2xl" />
        <div className="relative grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFE119]">
              Today&apos;s Milk
            </p>
            <p className="tabular-nums mt-1 text-2xl font-extrabold">
              {todayMilkLoading ? '—' : `${formatNumber(todayStats.totalL)} L`}
            </p>
            <p className="mt-0.5 text-xs text-white/80">
              M: {formatNumber(todayStats.morningL)} L • E: {formatNumber(todayStats.eveningL)} L
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFE119]">
              Today&apos;s Milk Income
            </p>
            <p className="tabular-nums mt-1 text-2xl font-extrabold">
              {todayMilkLoading ? '—' : formatCurrency(todayStats.totalAmount)}
            </p>
            <p className="mt-0.5 text-xs text-white/80">
              {todayStats.count} {todayStats.count === 1 ? 'slip' : 'slips'} recorded today
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFE119]">
              Active Herd
            </p>
            <p className="tabular-nums mt-1 text-2xl font-extrabold">
              {animalsLoading ? '—' : herdStats.total}
            </p>
            <p className="mt-0.5 text-xs text-white/80">
              Buffalo: {herdStats.buffaloes} • Cow: {herdStats.cows}
            </p>
          </div>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#FFE119]">
              Feed Stock Health
            </p>
            <p className="tabular-nums mt-1 text-2xl font-extrabold">
              {foodsLoading ? '—' : `${foods.length - lowStockFoods.length}/${foods.length} OK`}
            </p>
            <p className="mt-0.5 text-xs text-white/80">
              {lowStockFoods.length === 0
                ? 'All feed items well stocked'
                : `${lowStockFoods.length} low / out alert`}
            </p>
          </div>
        </div>
      </div>

      {/* Band 2: Core Financial KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Monthly Profit / Loss"
          value={summaryLoading ? '—' : formatCurrency(profit)}
          subtext={`Income: ${formatCurrency(income)}`}
          tone={profit >= 0 ? 'success' : 'danger'}
          icon={
            profit >= 0 ? (
              <TrendingUp className="h-5 w-5" />
            ) : (
              <TrendingDown className="h-5 w-5" />
            )
          }
        />
        <StatCard
          label="Cash Balance (All-Time)"
          value={summaryLoading ? '—' : formatCurrency(cashBalance)}
          subtext="Milk − (Cash Med + Repay)"
          tone="brand"
          icon={<Banknote className="h-5 w-5" />}
        />
        <StatCard
          label="Supplier Pending (Dena Baaki)"
          value={summaryLoading ? '—' : formatCurrency(totalPayable)}
          subtext={`${suppliers.filter((s) => Number(s.balance) > 0).length} suppliers pending`}
          tone="amber"
          icon={<Wallet className="h-5 w-5" />}
        />
        <StatCard
          label="Supplier Paid (De Diya)"
          value={summaryLoading ? '—' : formatCurrency(allTimeRepayments)}
          subtext={`This month: ${formatCurrency(monthlyRepayments)}`}
          tone="success"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
      </div>

      {/* Band 3: Charts & Monthly Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">
              Income vs Expenses ({month.label})
            </h2>
            <Badge tone="sky">Live Monthly</Badge>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} width={64} />
                <Tooltip
                  formatter={(value) => formatCurrency(Number(value))}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #dcebf5',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="amount" radius={[8, 8, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-4 text-sm font-bold text-slate-900">
            Expense Breakdown ({month.label})
          </h2>
          <div className="space-y-4">
            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span className="text-slate-600">Feed Used</span>
                <span className="tabular-nums text-slate-900">
                  {formatCurrency(foodExpense)} ({pct(foodExpense, totalExpenses)}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-[#facc15] transition-all"
                  style={{ width: `${pct(foodExpense, totalExpenses)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span className="text-slate-600">Medicine (Cash)</span>
                <span className="tabular-nums text-slate-900">
                  {formatCurrency(medBreakdown.cash)} ({pct(medBreakdown.cash, totalExpenses)}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all"
                  style={{ width: `${pct(medBreakdown.cash, totalExpenses)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span className="text-slate-600">Medicine (Pay Later)</span>
                <span className="tabular-nums text-slate-900">
                  {formatCurrency(medBreakdown.payLater)} ({pct(medBreakdown.payLater, totalExpenses)}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-rose-500 transition-all"
                  style={{ width: `${pct(medBreakdown.payLater, totalExpenses)}%` }}
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-xs font-semibold">
                <span className="text-slate-600">General / Staff Expenses</span>
                <span className="tabular-nums text-slate-900">
                  {formatCurrency(otherExpense)} ({pct(otherExpense, totalExpenses)}%)
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-violet-500 transition-all"
                  style={{ width: `${pct(otherExpense, totalExpenses)}%` }}
                />
              </div>
            </div>

            <div className="space-y-1.5 rounded-xl border border-[#dcebf5] bg-[#f4f9fd] p-3 text-xs">
              <div className="flex justify-between">
                <span className="font-semibold text-slate-500">Total Income</span>
                <span className="tabular-nums font-bold text-[#0077b6]">
                  {formatCurrency(income)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-semibold text-slate-500">Total Expenses</span>
                <span className="tabular-nums font-bold text-rose-600">
                  {formatCurrency(totalExpenses)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#d7e9f5] pt-1.5 text-sm">
                <span className="font-extrabold text-slate-800">Net Profit</span>
                <span
                  className={`tabular-nums font-extrabold ${
                    profit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                  }`}
                >
                  {formatCurrency(profit)}
                </span>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Band 4: Milk Production (Today vs This Month per Dairy Code) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {milkByCodeCombined.map((item, idx) => (
          <Card key={item.code} className="relative overflow-hidden p-5">
            <div
              className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${
                idx % 2 === 0
                  ? 'from-[#0099DB] to-[#38bdf8]'
                  : 'from-[#facc15] to-[#ffe119]'
              }`}
            />
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="rounded-lg bg-[#e0f4fd] p-2 text-[#0077b6]">
                  <Milk className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Code {item.code} — {item.label}
                  </h3>
                  <p className="text-[11px] text-slate-400">Today vs {month.label}</p>
                </div>
              </div>
              <Link
                to="/reports/milk"
                className="text-xs font-bold text-[#0099DB] hover:underline"
              >
                Report →
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-[#eef7fc] p-3">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#0077b6]">
                  Today ({formatDate(today)})
                </p>
                <p className="tabular-nums mt-1 text-lg font-extrabold text-slate-900">
                  {formatNumber(item.todayTotal)} L
                </p>
                <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                  {formatCurrency(item.todayAmount)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  M: {formatNumber(item.todayMorning)} L • E: {formatNumber(item.todayEvening)} L
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/80">
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                  {month.label}
                </p>
                <p className="tabular-nums mt-1 text-lg font-extrabold text-slate-900">
                  {formatNumber(item.monthTotal)} L
                </p>
                <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                  {formatCurrency(item.monthAmount)}
                </p>
                <p className="mt-1 text-[11px] text-slate-500">
                  M: {formatNumber(item.monthMorning)} L • E: {formatNumber(item.monthEvening)} L
                </p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Band 5: Animal Herd Status Overview */}
      <Card className="p-5">
        <div className="mb-4 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2.5">
            <div className="rounded-xl bg-[#e0f4fd] p-2 text-[#0077b6]">
              <PawPrint className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Animal Herd Status
              </h2>
              <p className="text-xs text-slate-500">
                Total active animals &amp; lactation state breakdown
              </p>
            </div>
          </div>
          <Link to="/farm/animals">
            <CommonButton variant="secondary" size="sm" icon={ArrowRight}>
              Manage Animals
            </CommonButton>
          </Link>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl bg-[#eef7fc] px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase text-[#0077b6]">Total Active</p>
            <p className="tabular-nums text-xl font-extrabold text-slate-900">
              {herdStats.total}
            </p>
          </div>
          <div className="rounded-xl bg-slate-100 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase text-slate-500">Buffaloes</p>
            <p className="tabular-nums text-xl font-extrabold text-slate-900">
              {herdStats.buffaloes}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase text-emerald-700">Cows</p>
            <p className="tabular-nums text-xl font-extrabold text-slate-900">
              {herdStats.cows}
            </p>
          </div>
          <div className="rounded-xl bg-[#e0f4fd] px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase text-[#0077b6]">Milking</p>
            <p className="tabular-nums text-xl font-extrabold text-slate-900">
              {herdStats.milking}
            </p>
          </div>
          <div className="rounded-xl bg-[#fef9c3]/70 px-3.5 py-2.5">
            <p className="text-[10px] font-bold uppercase text-amber-700">Dry / Close-Up</p>
            <p className="tabular-nums text-xl font-extrabold text-slate-900">
              {herdStats.dry}
            </p>
          </div>
        </div>

        {animalsLoading ? (
          <p className="py-4 text-center text-xs text-slate-400">Loading herd status...</p>
        ) : herdStats.byState.length === 0 ? (
          <EmptyState message="No animals added yet. Add animals from Farm Management → Animal Entry." />
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {herdStats.byState.map((st) => (
              <div
                key={st.name}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#dcebf5] bg-white px-3.5 py-2.5"
              >
                <div className="min-w-0">
                  <Badge tone={stateBadgeTone(st.name)}>{st.name}</Badge>
                  {st.guj && (
                    <p className="mt-1 truncate text-[11px] font-medium text-slate-500">
                      {st.guj}
                    </p>
                  )}
                </div>
                <span className="tabular-nums shrink-0 rounded-lg bg-[#f0f7fc] px-2.5 py-1 text-base font-extrabold text-[#005f93]">
                  {st.count}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Band 6: Medicine & Supplier Balances */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DataTable
          title={`Recent Medicine (${month.label})`}
          headerRight={
            <div className="flex items-center gap-2 text-xs font-bold">
              <Badge tone="emerald">Cash: {formatCurrency(medBreakdown.cash)}</Badge>
              <Badge tone="amber">Due: {formatCurrency(medBreakdown.payLater)}</Badge>
            </div>
          }
          loading={medicalLoading}
          data={medBreakdown.recent}
          skeletonRows={4}
          emptyMessage="No medical expenses recorded this month."
          columns={[
            {
              key: 'created_date',
              label: 'Date',
              className: 'whitespace-nowrap text-slate-600',
              render: (r) => formatDate(r.created_date),
            },
            {
              key: 'description',
              label: 'Description',
              className: 'font-semibold text-slate-800',
            },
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
          ]}
        />

        <DataTable
          title="Supplier Balances (Dena Baaki)"
          headerRight={
            <span className="text-xs font-bold text-[#005f93]">
              Total: {formatCurrency(totalPayable)}
            </span>
          }
          loading={suppliersLoading}
          data={suppliers}
          maxHeightClass="max-h-72"
          skeletonRows={4}
          emptyMessage="No suppliers added yet."
          columns={[
            { key: 'name', label: 'Supplier', className: 'font-semibold text-slate-800' },
            { key: 'contact', label: 'Contact', className: 'text-slate-500' },
            {
              key: 'balance',
              label: 'Pending Due',
              align: 'right',
              className: 'font-bold text-slate-900',
              render: (s) => (
                <span className={Number(s.balance) > 0 ? 'text-amber-700' : 'text-emerald-600'}>
                  {formatCurrency(Number(s.balance))}
                </span>
              ),
            },
          ]}
        />
      </div>

      {/* Band 7: Feed Stock & Alerts */}
      <DataTable
        title={`Feed Stock Inventory (${foods.length} active items)`}
        headerRight={
          <div className="flex items-center gap-2">
            {lowStockFoods.length > 0 ? (
              <Badge tone="amber">{lowStockFoods.length} Low / Out</Badge>
            ) : (
              <Badge tone="emerald">All Stock Healthy</Badge>
            )}
            <Link
              to="/farm/food-purchase"
              className="text-xs font-bold text-[#0099DB] hover:underline"
            >
              Add Stock →
            </Link>
          </div>
        }
        loading={foodsLoading}
        data={foods}
        maxHeightClass="max-h-80"
        skeletonRows={5}
        emptyMessage="No food items added yet."
        columns={[
          { key: 'name', label: 'Food Item', className: 'font-bold text-slate-900' },
          {
            key: 'unit',
            label: 'Unit',
            render: (f) => <Badge tone="sky">{f.unit}</Badge>,
          },
          {
            key: 'stock',
            label: 'Current Stock',
            align: 'right',
            className: 'font-extrabold text-slate-900',
            render: (f) => `${formatNumber(Number(f.stock))} ${f.unit}`,
          },
          {
            key: 'status',
            label: 'Stock Alert',
            align: 'center',
            render: (f) => {
              const stock = Number(f.stock)
              return stock <= 0 ? (
                <Badge tone="rose">Out of Stock</Badge>
              ) : stock < 50 ? (
                <Badge tone="amber">Low Stock</Badge>
              ) : (
                <Badge tone="emerald">Healthy</Badge>
              )
            },
          },
        ]}
      />
    </div>
  )
}
