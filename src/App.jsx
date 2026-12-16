import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";

const LoginPage = lazy(() =>
  import("./pages/LoginPage").then((m) => ({ default: m.LoginPage }))
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const MilkEntryPage = lazy(() =>
  import("./pages/farm/MilkEntryPage").then((m) => ({ default: m.MilkEntryPage }))
);
const AnimalEntryPage = lazy(() =>
  import("./pages/farm/AnimalEntryPage").then((m) => ({ default: m.AnimalEntryPage }))
);
const AnimalCarePage = lazy(() =>
  import("./pages/farm/AnimalCarePage").then((m) => ({ default: m.AnimalCarePage }))
);
const FoodPurchasePage = lazy(() =>
  import("./pages/farm/FoodPurchasePage").then((m) => ({ default: m.FoodPurchasePage }))
);
const FoodUsagePage = lazy(() =>
  import("./pages/farm/FoodUsagePage").then((m) => ({ default: m.FoodUsagePage }))
);
const MedicinePage = lazy(() =>
  import("./pages/farm/MedicinePage").then((m) => ({ default: m.MedicinePage }))
);
const GeneralExpensesPage = lazy(() =>
  import("./pages/farm/GeneralExpensesPage").then((m) => ({
    default: m.GeneralExpensesPage,
  }))
);
const SupplierPurchasesPage = lazy(() =>
  import("./pages/suppliers/SupplierPurchasesPage").then((m) => ({
    default: m.SupplierPurchasesPage,
  }))
);
const SupplierMedicalPage = lazy(() =>
  import("./pages/suppliers/SupplierMedicalPage").then((m) => ({
    default: m.SupplierMedicalPage,
  }))
);
const RepaymentEntryPage = lazy(() =>
  import("./pages/suppliers/RepaymentEntryPage").then((m) => ({
    default: m.RepaymentEntryPage,
  }))
);
const RepaymentStatementPage = lazy(() =>
  import("./pages/suppliers/RepaymentStatementPage").then((m) => ({
    default: m.RepaymentStatementPage,
  }))
);
const MilkReportPage = lazy(() =>
  import("./pages/reports/MilkReportPage").then((m) => ({ default: m.MilkReportPage }))
);
const UsageReportPage = lazy(() =>
  import("./pages/reports/UsageReportPage").then((m) => ({ default: m.UsageReportPage }))
);
const FoodsPage = lazy(() =>
  import("./pages/master/FoodsPage").then((m) => ({ default: m.FoodsPage }))
);
const SuppliersPage = lazy(() =>
  import("./pages/master/SuppliersPage").then((m) => ({ default: m.SuppliersPage }))
);
const SettingsPage = lazy(() =>
  import("./pages/master/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function PageLoader() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center">
      <div className="h-7 w-7 animate-spin rounded-full border-3 border-[#0099DB]/20 border-t-[#0099DB]" />
    </div>
  );
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route element={<ProtectedRoute />}>
                <Route element={<Layout />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/farm/milk" element={<MilkEntryPage />} />
                  <Route path="/farm/animals" element={<AnimalEntryPage />} />
                  <Route path="/farm/animal-care" element={<AnimalCarePage />} />
                  <Route path="/farm/food-purchase" element={<FoodPurchasePage />} />
                  <Route path="/farm/food-usage" element={<FoodUsagePage />} />
                  <Route path="/farm/medicine" element={<MedicinePage />} />
                  <Route path="/farm/expenses" element={<GeneralExpensesPage />} />
                  <Route path="/suppliers/purchases" element={<SupplierPurchasesPage />} />
                  <Route path="/suppliers/medical" element={<SupplierMedicalPage />} />
                  <Route path="/suppliers/repayments" element={<RepaymentEntryPage />} />
                  <Route
                    path="/suppliers/repayment-statement"
                    element={<RepaymentStatementPage />}
                  />
                  <Route path="/reports/milk" element={<MilkReportPage />} />
                  <Route path="/reports/usage" element={<UsageReportPage />} />
                  <Route path="/master/foods" element={<FoodsPage />} />
                  <Route path="/master/suppliers" element={<SuppliersPage />} />
                  <Route path="/master/settings" element={<SettingsPage />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
        <Toaster position="top-right" richColors closeButton />
      </AuthProvider>
    </QueryClientProvider>
  );
}

export default App;
