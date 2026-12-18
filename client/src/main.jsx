import React, { Suspense } from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { LangProvider } from './context/LangContext.jsx'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { SocketProvider } from './context/SocketContext.jsx'
import { ToastProvider } from './components/ui/Toast.jsx'
import ProtectedRoute from './components/admin/ProtectedRoute.jsx'
import './index.css'

// ── Lazy-load routes so Three.js, R3F, and GSAP are never downloaded on customer or admin pages ──
const App = React.lazy(() => import('./App.jsx'))
const CustomerMenuPage = React.lazy(() => import('./pages/CustomerMenuPage.jsx'))
const PlaceholderPage = React.lazy(() => import('./pages/PlaceholderPage.jsx'))

// ── Admin routes (code-split) ──
const AdminLayout = React.lazy(() => import('./components/admin/AdminLayout.jsx'))
const AdminLoginPage = React.lazy(() => import('./pages/admin/AdminLoginPage.jsx'))
const AdminHomePage = React.lazy(() => import('./pages/admin/AdminHomePage.jsx'))
const AdminOrdersPage = React.lazy(() => import('./pages/admin/AdminOrdersPage.jsx'))
const AdminServicePage = React.lazy(() => import('./pages/admin/AdminServicePage.jsx'))
const AdminTablesPage = React.lazy(() => import('./pages/admin/AdminTablesPage.jsx'))
const AdminAvailabilityPage = React.lazy(() => import('./pages/admin/AdminAvailabilityPage.jsx'))
const AdminMenuPage = React.lazy(() => import('./pages/admin/AdminMenuPage.jsx'))
const AdminSettingsPage = React.lazy(() => import('./pages/admin/AdminSettingsPage.jsx'))
const AdminTablesSetupPage = React.lazy(() => import('./pages/admin/AdminTablesSetupPage.jsx'))
const AdminQrPrintPage = React.lazy(() => import('./pages/admin/AdminQrPrintPage.jsx'))
const AdminStaffPage = React.lazy(() => import('./pages/admin/AdminStaffPage.jsx'))
const AdminAccountPage = React.lazy(() => import('./pages/admin/AdminAccountPage.jsx'))

// Lightweight loading indicator during lazy route transitions
const RouteLoadingFallback = () => (
  <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
    <div className="flex flex-col items-center gap-3">
      <div className="w-9 h-9 border-3 border-orange-500 border-t-transparent rounded-full animate-spin" />
      <span className="text-xs font-semibold text-slate-300 tracking-wider uppercase">Loading...</span>
    </div>
  </div>
)

// Default /admin landing page redirection based on user role
function AdminDefaultRedirect() {
  const { isAuthenticated, user } = useAuth()
  if (!isAuthenticated || !user) {
    return <Navigate to="/admin/login" replace />
  }
  if (user.role === 'staff') {
    return <Navigate to="/admin/service" replace />
  }
  if (user.role === 'superadmin') {
    return <Navigate to="/superadmin" replace />
  }
  if (['owner', 'manager'].includes(user.role)) {
    return <Navigate to="/admin/home" replace />
  }
  return <Navigate to="/admin/orders" replace />
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <LangProvider>
        <AuthProvider>
          <SocketProvider>
            <ToastProvider>
              <Suspense fallback={<RouteLoadingFallback />}>
                <Routes>
                  {/* ── Marketing landing page (owner-facing) ── */}
                  <Route path="/" element={<App />} />

                  {/* ── Customer digital menu (QR scan destination) ── */}
                  <Route path="/r/:restaurantSlug/t/:tableNumber" element={<CustomerMenuPage />} />
                  <Route path="/r/:restaurantSlug" element={<CustomerMenuPage />} />

                  {/* ── Admin Login ── */}
                  <Route path="/admin/login" element={<AdminLoginPage />} />

                  {/* ── Admin Root Dispatch ── */}
                  <Route path="/admin" element={<AdminDefaultRedirect />} />

                  {/* ── Admin Live Operations Portal ── */}
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager', 'reception', 'staff']}>
                        <AdminLayout />
                      </ProtectedRoute>
                    }
                  >
                    {/* Home dashboard: owner and manager only */}
                    <Route
                      path="home"
                      element={
                        <ProtectedRoute allowedRoles={['owner', 'manager']}>
                          <AdminHomePage />
                        </ProtectedRoute>
                      }
                    />

                    {/* Orders counter: owner, manager, reception */}
                    <Route
                      path="orders"
                      element={
                        <ProtectedRoute allowedRoles={['owner', 'manager', 'reception']}>
                          <AdminOrdersPage />
                        </ProtectedRoute>
                      }
                    />

                  {/* Kitchen & Floor Service: all staff roles */}
                  <Route
                    path="service"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager', 'reception', 'staff']}>
                        <AdminServicePage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Table status & checkout drawer: owner, manager, reception */}
                  <Route
                    path="tables"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager', 'reception']}>
                        <AdminTablesPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* 86'd Dish availability toggle: all staff roles */}
                  <Route
                    path="availability"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager', 'reception', 'staff']}>
                        <AdminAvailabilityPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Menu management: owner and manager only */}
                  <Route
                    path="menu"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager']}>
                        <AdminMenuPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Restaurant settings: owner only */}
                  <Route
                    path="settings"
                    element={
                      <ProtectedRoute allowedRoles={['owner']}>
                        <AdminSettingsPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Tables setup: owner and manager */}
                  <Route
                    path="setup/tables"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager']}>
                        <AdminTablesSetupPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* QR Print sheet: owner and manager */}
                  <Route
                    path="setup/qr-print"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager']}>
                        <AdminQrPrintPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Staff management: owner only */}
                  <Route
                    path="staff"
                    element={
                      <ProtectedRoute allowedRoles={['owner']}>
                        <AdminStaffPage />
                      </ProtectedRoute>
                    }
                  />

                  {/* Account & password change: all logged-in roles */}
                  <Route
                    path="account"
                    element={
                      <ProtectedRoute allowedRoles={['owner', 'manager', 'reception', 'staff']}>
                        <AdminAccountPage />
                      </ProtectedRoute>
                    }
                  />
                </Route>

                {/* ── Super-admin portal ── */}
                <Route
                  path="/superadmin/login"
                  element={
                    <PlaceholderPage
                      title="Super Admin Login"
                      description="Super-admin login. Coming soon."
                    />
                  }
                />
                <Route
                  path="/superadmin/*"
                  element={
                    <PlaceholderPage
                      title="Super Admin"
                      description="Super-admin portal. Coming soon."
                    />
                  }
                />

                {/* ── Catch-all redirect ── */}
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
            </ToastProvider>
          </SocketProvider>
        </AuthProvider>
      </LangProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
