import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import AppShell from './components/AppShell.jsx';
import RequirePermission from './components/RequirePermission.jsx';
import { FullPageLoader, NotFoundState } from './components/ui.jsx';
import LoginPage from './pages/LoginPage.jsx';
import SetupPage from './pages/SetupPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import SuppliersPage from './pages/SuppliersPage.jsx';
import LumberTypesPage from './pages/LumberTypesPage.jsx';
import OrdersPage from './pages/OrdersPage.jsx';
import OrderFormPage from './pages/OrderFormPage.jsx';
import OrderDetailPage from './pages/OrderDetailPage.jsx';
import DeliveriesPage from './pages/DeliveriesPage.jsx';
import RecordDeliveryPage from './pages/RecordDeliveryPage.jsx';
import DeliveryDetailPage from './pages/DeliveryDetailPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import UsersPage from './pages/UsersPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';

export default function App() {
  const { user, loading, needsSetup } = useAuth();

  if (loading) return <FullPageLoader />;

  if (needsSetup) {
    return (
      <Routes>
        <Route path="/setup" element={<SetupPage />} />
        <Route path="*" element={<Navigate to="/setup" replace />} />
      </Routes>
    );
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/setup" element={<Navigate to="/" replace />} />
      <Route path="/login" element={<Navigate to="/" replace />} />
      <Route element={<AppShell />}>
        <Route
          index
          element={
            <RequirePermission permission="dashboard.view">
              <DashboardPage />
            </RequirePermission>
          }
        />
        <Route
          path="suppliers"
          element={
            <RequirePermission permission="suppliers.view">
              <SuppliersPage />
            </RequirePermission>
          }
        />
        <Route
          path="lumber-types"
          element={
            <RequirePermission permission="lumber.view">
              <LumberTypesPage />
            </RequirePermission>
          }
        />
        <Route
          path="orders"
          element={
            <RequirePermission permission="orders.view">
              <OrdersPage />
            </RequirePermission>
          }
        />
        <Route
          path="orders/new"
          element={
            <RequirePermission permission="orders.manage">
              <OrderFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="orders/:id/edit"
          element={
            <RequirePermission permission="orders.manage">
              <OrderFormPage />
            </RequirePermission>
          }
        />
        <Route
          path="orders/:id"
          element={
            <RequirePermission permission="orders.view">
              <OrderDetailPage />
            </RequirePermission>
          }
        />
        <Route
          path="deliveries"
          element={
            <RequirePermission permission="deliveries.view">
              <DeliveriesPage />
            </RequirePermission>
          }
        />
        <Route
          path="deliveries/new"
          element={
            <RequirePermission permission="deliveries.create">
              <RecordDeliveryPage />
            </RequirePermission>
          }
        />
        <Route
          path="deliveries/:id"
          element={
            <RequirePermission permission="deliveries.view">
              <DeliveryDetailPage />
            </RequirePermission>
          }
        />
        <Route
          path="reports"
          element={
            <RequirePermission permission="reports.view">
              <ReportsPage />
            </RequirePermission>
          }
        />
        <Route
          path="users"
          element={
            <RequirePermission permission="users.manage">
              <UsersPage />
            </RequirePermission>
          }
        />
        <Route path="settings" element={<SettingsPage />} />
        <Route
          path="*"
          element={
            <div className="content-narrow">
              <NotFoundState />
            </div>
          }
        />
      </Route>
    </Routes>
  );
}
