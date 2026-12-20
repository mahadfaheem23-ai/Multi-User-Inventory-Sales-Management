import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ToastProvider } from '@/context/ToastContext';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { UserRole } from '@/types';

// Auth Pages
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';

// Main Application Pages
import { DashboardPage } from '@/pages/overview/DashboardPage';
import { ProductsPage } from '@/pages/products/ProductsPage';
import { CategoriesPage } from '@/pages/products/CategoriesPage';
import { InventoryPage } from '@/pages/inventory/InventoryPage';
import { SalesPage } from '@/pages/sales/SalesPage';
import { PurchasesPage } from '@/pages/purchases/PurchasesPage';
import { ReturnsPage } from '@/pages/returns/ReturnsPage';
import { CustomersPage } from '@/pages/customers/CustomersPage';
import { SuppliersPage } from '@/pages/suppliers/SuppliersPage';
import { ExpensesPage } from '@/pages/expenses/ExpensesPage';
import { ReportsPage } from '@/pages/reports/ReportsPage';
import { AIInsightsPage } from '@/pages/ai/AIInsightsPage';
import { ProfitLossPage } from '@/pages/ai/ProfitLossPage';
import { PricingDiscountsPage } from '@/pages/ai/PricingDiscountsPage';
import { ProductPerformancePage } from '@/pages/ai/ProductPerformancePage';
import { StockForecastPage } from '@/pages/ai/StockForecastPage';
import { SalesStrategyPage } from '@/pages/ai/SalesStrategyPage';
import { AskAIPage } from '@/pages/ai/AskAIPage';
import { ActivityLogPage } from '@/pages/activity/ActivityLogPage';
import { TeamPage } from '@/pages/team/TeamPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';
import { UserProfilePage } from '@/pages/profile/UserProfilePage';

/**
 * Route Guard for Authenticated Users
 */
const ProtectedRoute: React.FC = () => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface flex flex-col items-center justify-center">
        <div className="w-12 h-12 border-4 border-navy border-t-teal rounded-full animate-spin"></div>
        <p className="mt-4 text-sm font-semibold text-navy tracking-wide">
          Securing session with Firebase...
        </p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return (
    <DashboardLayout>
      <Outlet />
    </DashboardLayout>
  );
};

/**
 * Public Route Guard: Redirects authenticated users directly to dashboard
 */
const PublicOnlyRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return null;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

function getDefaultRouteForRole(role: UserRole): string {
  if (role === 'staff') return '/sales';
  if (role === 'manager') return '/products';
  return '/';
}

/**
 * Role-Based Route Guard: Enforces role permissions on protected routes
 */
const RoleRoute: React.FC<{ allowedRoles: UserRole[]; children: React.ReactNode }> = ({
  allowedRoles,
  children,
}) => {
  const { userRole, currentMember, loading } = useAuth();

  if (loading) {
    return null;
  }

  const role = userRole || currentMember?.role || 'owner';
  if (!allowedRoles.includes(role)) {
    return <Navigate to={getDefaultRouteForRole(role)} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            {/* Public Authentication Routes */}
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <RegisterPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicOnlyRoute>
                  <ForgotPasswordPage />
                </PublicOnlyRoute>
              }
            />

            {/* Protected Business Management Routes */}
            <Route element={<ProtectedRoute />}>
              <Route
                path="/"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'viewer']}>
                    <DashboardPage />
                  </RoleRoute>
                }
              />
              <Route path="/overview" element={<Navigate to="/" replace />} />
              <Route
                path="/products"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager', 'viewer']}>
                    <ProductsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/categories"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <CategoriesPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/inventory"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <InventoryPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/sales"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager', 'staff']}>
                    <SalesPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/purchases"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin']}>
                    <PurchasesPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/returns"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'staff']}>
                    <ReturnsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/customers"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'staff']}>
                    <CustomersPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/suppliers"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <SuppliersPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/expenses"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <ExpensesPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/reports"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <ReportsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/ai-insights"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <AIInsightsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/profit-loss"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <ProfitLossPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/pricing-discounts"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <PricingDiscountsPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/product-performance"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <ProductPerformancePage />
                  </RoleRoute>
                }
              />
              <Route
                path="/stock-forecast"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <StockForecastPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/sales-strategy"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <SalesStrategyPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/ask-ai"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <AskAIPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/activity"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <ActivityLogPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/team"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin', 'manager']}>
                    <TeamPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <RoleRoute allowedRoles={['owner', 'admin']}>
                    <SettingsPage />
                  </RoleRoute>
                }
              />
              <Route path="/profile" element={<UserProfilePage />} />
            </Route>

            {/* Fallback Catch-all Route */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
};

export default App;
