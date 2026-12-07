import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ToastProvider } from './contexts/ToastContext';
import { ThemeProvider } from './contexts/ThemeContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppLayout from './components/AppLayout';
import LoginPage from './pages/LoginPage';
import FirstLoginPage from './pages/FirstLoginPage';
import DashboardPage from './pages/DashboardPage';
import ClientsPage from './pages/ClientsPage';
import BookingsPage from './pages/BookingsPage';
import BookingsCalendarPage from './pages/BookingsCalendarPage';
import SessionsPage from './pages/SessionsPage';
import ClientDebtsPage from './pages/ClientDebtsPage';
import TasksPage from './pages/TasksPage';
import TaskTrackingPage from './pages/TaskTrackingPage';
import LeaderboardPage from './pages/LeaderboardPage';
import ReportsPage from './pages/ReportsPage';
import UsersPage from './pages/UsersPage';
import ProfilePage from './pages/ProfilePage';
import DeletionRequestsPage from './pages/DeletionRequestsPage';
import CategoriesPage from './pages/CategoriesPage';
import PackagesPage from './pages/PackagesPage';
import SalaryPaymentsPage from './pages/SalaryPaymentsPage';
import ExpensesPage from './pages/ExpensesPage';
import NotesPage from './pages/NotesPage';

const adminNav = [
  { path: '/admin', label: 'لوحة التحكم', icon: '📊' },
  { path: '/admin/clients', label: 'العملاء', icon: '👥' },
  { path: '/admin/debts', label: 'ديون العملاء', icon: '💰' },
  { path: '/admin/bookings', label: 'الحجوزات', icon: '📅' },
  { path: '/admin/bookings-calendar', label: 'تقويم الحجوزات', icon: '🗓️' },
  { path: '/admin/sessions', label: 'الجلسات', icon: '🎬' },
  { path: '/admin/categories', label: 'الفئات', icon: '🏷️' },
  { path: '/admin/packages', label: 'الباقات', icon: '📦' },
  { path: '/admin/tasks', label: 'المهام', icon: '📋' },
  { path: '/admin/task-tracking', label: 'تتبع المهام', icon: '🛰️' },
  { path: '/admin/notes', label: 'الملاحظات', icon: '📝' },
  { path: '/admin/users', label: 'المستخدمين', icon: '👤' },
  { path: '/admin/leaderboard', label: 'المتصدرين', icon: '🏆' },
  { path: '/admin/reports', label: 'التقارير', icon: '📈' },
  { path: '/admin/expenses', label: 'المصروفات', icon: '💸' },
  { path: '/admin/deletion-requests', label: 'طلبات الحذف', icon: '🗑️' },
  { path: '/admin/salaries', label: 'الأجور', icon: '💰' },
];

const receptionistNav = [
  { path: '/receptionist', label: 'لوحة التحكم', icon: '📊' },
  { path: '/receptionist/clients', label: 'العملاء', icon: '👥' },
  { path: '/receptionist/debts', label: 'ديون العملاء', icon: '💰' },
  { path: '/receptionist/bookings', label: 'الحجوزات', icon: '📅' },
  { path: '/receptionist/bookings-calendar', label: 'تقويم الحجوزات', icon: '🗓️' },
  { path: '/receptionist/sessions', label: 'الجلسات', icon: '🎬' },
  { path: '/receptionist/tasks', label: 'المهام', icon: '📋' },
  { path: '/receptionist/task-tracking', label: 'تتبع المهام', icon: '🛰️' },
  { path: '/receptionist/notes', label: 'الملاحظات', icon: '📝' },
];

const montirNav = [
  { path: '/montir', label: 'لوحة التحكم', icon: '📊' },
  { path: '/montir/tasks', label: 'المهام الجديدة', icon: '📋' },
  { path: '/montir/tasks/in-progress', label: 'مهام قيد التنفيذ', icon: '⏳' },
  { path: '/montir/tasks/completed', label: 'المهام المكتملة', icon: '✅' },
  { path: '/montir/task-tracking', label: 'تتبع المهام', icon: '🛰️' },
  { path: '/montir/bookings', label: 'الحجوزات', icon: '📅' },
  { path: '/montir/bookings-calendar', label: 'تقويم الحجوزات', icon: '🗓️' },
  { path: '/montir/notes', label: 'الملاحظات', icon: '📝' },
];

function AdminLayout({ children, title }) {
  return <AppLayout navItems={adminNav} title={title}>{children}</AppLayout>;
}

function ReceptionistLayout({ children, title }) {
  return <AppLayout navItems={receptionistNav} title={title}>{children}</AppLayout>;
}

function MontirLayout({ children, title }) {
  return <AppLayout navItems={montirNav} title={title}>{children}</AppLayout>;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-spinner" style={{ minHeight: '100vh' }}><div className="spinner"></div></div>;
  if (!user) return <Navigate to="/login" replace />;
  const routes = { super_admin: '/admin', receptionist: '/receptionist', montir: '/montir' };
  return <Navigate to={routes[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <Router>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
          <Routes>
            {/* Public */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/first-login" element={<FirstLoginPage />} />

            {/* Root redirect */}
            <Route path="/" element={<RootRedirect />} />

            {/* Admin Routes */}
            <Route element={<ProtectedRoute allowedRoles={['super_admin']} />}>
              <Route path="/admin" element={<AdminLayout title="لوحة التحكم"><DashboardPage /></AdminLayout>} />
              <Route path="/admin/clients" element={<AdminLayout title="العملاء"><ClientsPage /></AdminLayout>} />
              <Route path="/admin/debts" element={<AdminLayout title="ديون العملاء"><ClientDebtsPage /></AdminLayout>} />
              <Route path="/admin/bookings" element={<AdminLayout title="الحجوزات"><BookingsPage /></AdminLayout>} />
              <Route path="/admin/bookings-calendar" element={<AdminLayout title="تقويم الحجوزات"><BookingsCalendarPage /></AdminLayout>} />
              <Route path="/admin/sessions" element={<AdminLayout title="الجلسات"><SessionsPage /></AdminLayout>} />
              <Route path="/admin/categories" element={<AdminLayout title="الفئات"><CategoriesPage /></AdminLayout>} />
              <Route path="/admin/packages" element={<AdminLayout title="الباقات"><PackagesPage /></AdminLayout>} />
              <Route path="/admin/tasks" element={<AdminLayout title="المهام"><TasksPage /></AdminLayout>} />
              <Route path="/admin/task-tracking" element={<AdminLayout title="تتبع المهام"><TaskTrackingPage /></AdminLayout>} />
              <Route path="/admin/users" element={<AdminLayout title="المستخدمين"><UsersPage /></AdminLayout>} />
              <Route path="/admin/leaderboard" element={<AdminLayout title="المتصدرين"><LeaderboardPage /></AdminLayout>} />
              <Route path="/admin/reports" element={<AdminLayout title="التقارير"><ReportsPage /></AdminLayout>} />
              <Route path="/admin/expenses" element={<AdminLayout title="المصروفات"><ExpensesPage /></AdminLayout>} />
              <Route path="/admin/deletion-requests" element={<AdminLayout title="طلبات الحذف"><DeletionRequestsPage /></AdminLayout>} />
              <Route path="/admin/salaries" element={<AdminLayout title="إدارة الأجور"><SalaryPaymentsPage /></AdminLayout>} />
              <Route path="/admin/notes" element={<AdminLayout title="الملاحظات"><NotesPage /></AdminLayout>} />
              <Route path="/admin/profile" element={<AdminLayout title="الملف الشخصي"><ProfilePage /></AdminLayout>} />
            </Route>

            {/* Receptionist Routes */}
            <Route element={<ProtectedRoute allowedRoles={['receptionist']} />}>
              <Route path="/receptionist" element={<ReceptionistLayout title="لوحة التحكم"><DashboardPage /></ReceptionistLayout>} />
              <Route path="/receptionist/clients" element={<ReceptionistLayout title="العملاء"><ClientsPage /></ReceptionistLayout>} />
              <Route path="/receptionist/debts" element={<ReceptionistLayout title="ديون العملاء"><ClientDebtsPage /></ReceptionistLayout>} />
              <Route path="/receptionist/bookings" element={<ReceptionistLayout title="الحجوزات"><BookingsPage /></ReceptionistLayout>} />
              <Route path="/receptionist/bookings-calendar" element={<ReceptionistLayout title="تقويم الحجوزات"><BookingsCalendarPage /></ReceptionistLayout>} />
              <Route path="/receptionist/sessions" element={<ReceptionistLayout title="الجلسات"><SessionsPage /></ReceptionistLayout>} />
              <Route path="/receptionist/tasks" element={<ReceptionistLayout title="المهام"><TasksPage /></ReceptionistLayout>} />
              <Route path="/receptionist/task-tracking" element={<ReceptionistLayout title="تتبع المهام"><TaskTrackingPage /></ReceptionistLayout>} />
              <Route path="/receptionist/leaderboard" element={<ReceptionistLayout title="المتصدرين"><LeaderboardPage /></ReceptionistLayout>} />
              <Route path="/receptionist/notes" element={<ReceptionistLayout title="الملاحظات"><NotesPage /></ReceptionistLayout>} />
              <Route path="/receptionist/profile" element={<ReceptionistLayout title="الملف الشخصي"><ProfilePage /></ReceptionistLayout>} />
            </Route>

            {/* Montir Routes */}
            <Route element={<ProtectedRoute allowedRoles={['montir']} />}>
              <Route path="/montir" element={<MontirLayout title="لوحة التحكم"><DashboardPage /></MontirLayout>} />
              <Route path="/montir/tasks" element={<MontirLayout title="المهام الجديدة"><TasksPage filterStatus="pending" /></MontirLayout>} />
              <Route path="/montir/tasks/in-progress" element={<MontirLayout title="مهام قيد التنفيذ"><TasksPage filterStatus="in_progress" /></MontirLayout>} />
              <Route path="/montir/tasks/completed" element={<MontirLayout title="المهام المكتملة"><TasksPage filterStatus="completed" /></MontirLayout>} />
              <Route path="/montir/task-tracking" element={<MontirLayout title="تتبع المهام"><TaskTrackingPage /></MontirLayout>} />
              <Route path="/montir/bookings" element={<MontirLayout title="عرض الحجوزات"><BookingsPage readOnly /></MontirLayout>} />
              <Route path="/montir/bookings-calendar" element={<MontirLayout title="تقويم الحجوزات"><BookingsCalendarPage readOnly /></MontirLayout>} />
              <Route path="/montir/notes" element={<MontirLayout title="الملاحظات"><NotesPage /></MontirLayout>} />
              <Route path="/montir/profile" element={<MontirLayout title="الملف الشخصي"><ProfilePage /></MontirLayout>} />
            </Route>

            {/* Catch all */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </Router>
  );
}
