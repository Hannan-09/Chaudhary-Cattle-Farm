import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "sonner";
import { AuthProvider } from "./contexts/AuthContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { DashboardPage } from "./pages/DashboardPage";
import { MilkEntryPage } from "./pages/farm/MilkEntryPage";
import { AnimalEntryPage } from "./pages/farm/AnimalEntryPage";
import { FoodPurchasePage } from "./pages/farm/FoodPurchasePage";
import { FoodUsagePage } from "./pages/farm/FoodUsagePage";
import { MedicinePage } from "./pages/farm/MedicinePage";
import { SupplierPurchasesPage } from "./pages/suppliers/SupplierPurchasesPage";
import { SupplierMedicalPage } from "./pages/suppliers/SupplierMedicalPage";
import { RepaymentEntryPage } from "./pages/suppliers/RepaymentEntryPage";
import { RepaymentStatementPage } from "./pages/suppliers/RepaymentStatementPage";
import { MilkReportPage } from "./pages/reports/MilkReportPage";
import { UsageReportPage } from "./pages/reports/UsageReportPage";
import { FoodsPage } from "./pages/master/FoodsPage";
import { SuppliersPage } from "./pages/master/SuppliersPage";
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1e3 * 30,
      refetchOnWindowFocus: false,
      retry: 1
    }
  }
});
function App() {
  return <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/farm/milk" element={<MilkEntryPage />} />
                <Route path="/farm/animals" element={<AnimalEntryPage />} />
                <Route path="/farm/food-purchase" element={<FoodPurchasePage />} />
                <Route path="/farm/food-usage" element={<FoodUsagePage />} />
                <Route path="/farm/medicine" element={<MedicinePage />} />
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
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
        <Toaster position="top-right" richColors closeButton />
      </AuthProvider>
    </QueryClientProvider>;
}
var stdin_default = App;
export {
  App,
  stdin_default as default
};
