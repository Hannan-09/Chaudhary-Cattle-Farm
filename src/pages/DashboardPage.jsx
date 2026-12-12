import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  AlertTriangle,
  Milk,
  Banknote
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { supabase } from "../lib/supabase";
import {
  formatCurrency,
  formatNumber,
  getCurrentMonthRange,
  round2
} from "../lib/utils";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "../components/ui";
import { DataTable } from "../components/common";
function DashboardPage() {
  const month = useMemo(() => getCurrentMonthRange(), []);
  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ["dashboard", "summary", month.start, month.end],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("get_dashboard_summary", {
        p_month_start: month.start,
        p_month_end: month.end
      });
      if (error) throw error;
      return data;
    }
  });
  const { data: foods = [], isLoading: foodsLoading } = useQuery({
    queryKey: ["foods"],
    queryFn: async () => {
      const { data, error } = await supabase.from("foods").select("*").order("stock", { ascending: true });
      if (error) throw error;
      return data;
    }
  });
  const { data: suppliers = [], isLoading: suppliersLoading } = useQuery({
    queryKey: ["suppliers"],
    queryFn: async () => {
      const { data, error } = await supabase.from("suppliers").select("*").order("balance", { ascending: false });
      if (error) throw error;
      return data;
    }
  });
  const income = Number(summary?.monthly_income ?? 0);
  const foodExpense = Number(summary?.monthly_food_expense ?? 0);
  const medicalExpense = Number(summary?.monthly_medical_expense ?? 0);
  const profit = round2(income - (foodExpense + medicalExpense));
  const totalPayable = Number(summary?.total_payable ?? 0);
  const cashBalance = round2(
    Number(summary?.all_time_milk_income ?? 0) - (Number(summary?.all_time_cash_medical ?? 0) + Number(summary?.all_time_repayments ?? 0))
  );
  const chartData = [
    { name: "Milk Income", amount: income, color: "#0099DB" },
    { name: "Feed (FIFO)", amount: foodExpense, color: "#facc15" },
    { name: "Medical", amount: medicalExpense, color: "#f43f5e" },
    { name: "Profit", amount: profit, color: profit >= 0 ? "#10b981" : "#e11d48" }
  ];
  return <div className="space-y-5">
      <PageHeader
    title="Dashboard"
    subtitle={`Financial & production overview for ${month.label}`}
  />

      {
    /* Primary KPIs */
  }
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
    label="Monthly Profit / Loss"
    value={summaryLoading ? "\u2014" : formatCurrency(profit)}
    subtext={`Income \u2212 (Feed + Medical)`}
    tone={profit >= 0 ? "success" : "danger"}
    icon={profit >= 0 ? <TrendingUp className="h-5 w-5" /> : <TrendingDown className="h-5 w-5" />}
  />
        <StatCard
    label="Cash Balance (All-Time)"
    value={summaryLoading ? "\u2014" : formatCurrency(cashBalance)}
    subtext="Milk Income − (Cash Med + Repay)"
    tone="brand"
    icon={<Banknote className="h-5 w-5" />}
  />
        <StatCard
    label="Pending Supplier Payables"
    value={summaryLoading ? "\u2014" : formatCurrency(totalPayable)}
    subtext="Total unpaid across suppliers"
    tone="amber"
    icon={<Wallet className="h-5 w-5" />}
  />
        <StatCard
    label="Monthly Milk Income"
    value={summaryLoading ? "\u2014" : formatCurrency(income)}
    subtext={`Feed: ${formatCurrency(foodExpense)} \u2022 Med: ${formatCurrency(medicalExpense)}`}
    tone="brand"
    icon={<Milk className="h-5 w-5" />}
  />
      </div>

      {
    /* Milk Production by Code & Shift */
  }
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">
            Income vs Expenses ({month.label})
          </h2>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#475569" }} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b" }} width={64} />
                <Tooltip
    formatter={(value) => formatCurrency(Number(value))}
    contentStyle={{
      borderRadius: 10,
      border: "1px solid #e2e8f0",
      fontSize: 12
    }}
  />
                <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                  {chartData.map((entry) => <Cell key={entry.name} fill={entry.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            Milk Summary ({month.label})
          </h2>
          <div className="space-y-3">
            {(summary?.milk_by_code ?? []).length === 0 ? <EmptyState message="No active dairy codes found." /> : (summary?.milk_by_code ?? []).map((item) => <div
    key={item.code}
    className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
  >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-slate-900">
                      Code {item.code}
                    </span>
                    <span className="text-xs font-semibold text-emerald-700">
                      {formatCurrency(Number(item.total_amount))}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-md bg-white px-2.5 py-1.5">
                      <p className="text-slate-400">Morning</p>
                      <p className="font-semibold text-sky-700">
                        {formatNumber(Number(item.morning_liters))} L
                      </p>
                    </div>
                    <div className="rounded-md bg-white px-2.5 py-1.5">
                      <p className="text-slate-400">Evening</p>
                      <p className="font-semibold text-amber-700">
                        {formatNumber(Number(item.evening_liters))} L
                      </p>
                    </div>
                  </div>
                </div>)}
          </div>
        </Card>
      </div>

      {
    /* Low Stock & Supplier Balances */
  }
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DataTable
          title="Feed Stock (Lowest First)"
          headerRight={<AlertTriangle className="h-4 w-4 text-amber-500" />}
          loading={foodsLoading}
          data={foods}
          maxHeightClass="max-h-72"
          skeletonRows={4}
          emptyMessage="No food items added yet."
          columns={[
            { key: "name", label: "Food Item", className: "font-medium text-slate-800" },
            {
              key: "stock",
              label: "Stock",
              align: "right",
              className: "font-semibold text-slate-900",
              render: (food) => `${formatNumber(Number(food.stock))} ${food.unit}`
            },
            {
              key: "status",
              label: "Status",
              align: "right",
              render: (food) => {
                const stock = Number(food.stock);
                return stock <= 0 ? (
                  <Badge tone="rose">Out</Badge>
                ) : stock < 50 ? (
                  <Badge tone="amber">Low</Badge>
                ) : (
                  <Badge tone="emerald">OK</Badge>
                );
              }
            }
          ]}
        />

        <DataTable
          title="Supplier Balances"
          headerRight={
            <span className="text-xs font-semibold text-slate-500">
              Total: {formatCurrency(totalPayable)}
            </span>
          }
          loading={suppliersLoading}
          data={suppliers}
          maxHeightClass="max-h-72"
          skeletonRows={4}
          emptyMessage="No suppliers added yet."
          columns={[
            { key: "name", label: "Supplier", className: "font-medium text-slate-800" },
            { key: "contact", label: "Contact", className: "text-slate-500" },
            {
              key: "balance",
              label: "Pending Due",
              align: "right",
              className: "font-semibold text-slate-900",
              render: (s) => formatCurrency(Number(s.balance))
            }
          ]}
        />
      </div>
    </div>;
}
export {
  DashboardPage
};
