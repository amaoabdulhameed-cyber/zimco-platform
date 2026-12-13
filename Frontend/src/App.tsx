import { BrowserRouter as Router, Routes, Route, useLocation, Navigate } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import RequireStaffAuth from './components/RequireStaffAuth';
import { resolveEmployeeDestination } from './lib/staffAuth';

// Lazy-loaded public & auth pages
const Services = lazy(() => import('./pages/Services'));
const Contact = lazy(() => import('./pages/Contact'));
const Placeholder = lazy(() => import('./pages/Placeholder'));
const Portal = lazy(() => import('./pages/Portal'));
const Login = lazy(() => import('./pages/Login'));
const MemberLogin = lazy(() => import('./pages/MemberLogin'));
const StaffLogin = lazy(() => import('./pages/StaffLogin'));
const SetNewPassword = lazy(() => import('./pages/SetNewPassword'));
const Terms = lazy(() => import('./pages/Terms'));
const Privacy = lazy(() => import('./pages/Privacy'));

// Lazy-loaded role dashboards (split into separate chunks)
const MemberDashboard = lazy(() => import('./pages/MemberDashboard'));
const BursaryDashboard = lazy(() => import('./pages/admin/BursaryDashboard'));
const StockManagement = lazy(() => import('./pages/admin/StockManagement'));
const LoanManagement = lazy(() => import('./pages/admin/LoanManagement'));
const StaffManagement = lazy(() => import('./pages/admin/StaffManagement'));
const MemberDatabase = lazy(() => import('./pages/admin/MemberDatabase'));
const AdminProfilePage = lazy(() => import('./pages/admin/AdminProfilePage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));
const AuditDashboard = lazy(() => import('./pages/admin/AuditDashboard'));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-surface text-on-surface-variant text-xs font-semibold">
      <div className="flex items-center gap-2.5">
        <span className="w-4 h-4 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        <span>Loading portal...</span>
      </div>
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AdminRootRedirect() {
  const role = localStorage.getItem('zimco_role') || localStorage.getItem('zimco_officer_role');
  const id = localStorage.getItem('zimco_id');
  const destination = resolveEmployeeDestination(id, role);
  return <Navigate to={destination} replace />;
}

function GlobalTextSizeSync() {
  useEffect(() => {
    const saved = localStorage.getItem('zimco_text_size');
    if (saved === 'large' || saved === 'xl') {
      document.documentElement.setAttribute('data-text-size', saved);
    } else {
      document.documentElement.removeAttribute('data-text-size');
    }
  }, []);
  return null;
}

export default function App() {
  return (
    <Router>
      <ScrollToTop />
      <GlobalTextSizeSync />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          {/* Portal & Login Routes */}
          <Route path="/portal" element={<Portal />} />
          <Route path="/login" element={<Login />} />
          <Route path="/login/member" element={<MemberLogin />} />
          <Route path="/member-login" element={<MemberLogin />} />
          <Route path="/login/staff" element={<StaffLogin />} />
          <Route path="/staff-login" element={<StaffLogin />} />

          {/* Mandatory Password Change Route */}
          <Route path="/set-new-password" element={<SetNewPassword />} />
          <Route path="/change-password" element={<SetNewPassword />} />
          <Route path="/member/set-password" element={<SetNewPassword />} />

          {/* Member Dashboard */}
          <Route path="/dashboard" element={<MemberDashboard />} />
          <Route path="/member/dashboard" element={<MemberDashboard />} />
          <Route path="/portal/member/dashboard" element={<MemberDashboard />} />
          <Route path="/member-dashboard" element={<MemberDashboard />} />

          {/* Bursary Routes */}
          <Route path="/admin/bursary" element={<RequireStaffAuth allowedRoles={['bursary']}><BursaryDashboard /></RequireStaffAuth>} />
          <Route path="/admin/bursary/import" element={<RequireStaffAuth allowedRoles={['bursary']}><BursaryDashboard /></RequireStaffAuth>} />
          <Route path="/admin/bursary/deductions" element={<RequireStaffAuth allowedRoles={['bursary']}><BursaryDashboard /></RequireStaffAuth>} />
          <Route path="/admin/bursary/members" element={<RequireStaffAuth allowedRoles={['bursary']}><BursaryDashboard /></RequireStaffAuth>} />
          <Route path="/admin/bursary/records" element={<RequireStaffAuth allowedRoles={['bursary']}><BursaryDashboard /></RequireStaffAuth>} />

          {/* Loan Routes */}
          <Route path="/admin/loans" element={<RequireStaffAuth allowedRoles={['loan', 'audit']}><LoanManagement /></RequireStaffAuth>} />
          <Route path="/admin/loans/overview" element={<RequireStaffAuth allowedRoles={['loan', 'audit']}><LoanManagement /></RequireStaffAuth>} />
          <Route path="/admin/loans/active" element={<RequireStaffAuth allowedRoles={['loan', 'audit']}><LoanManagement /></RequireStaffAuth>} />
          <Route path="/admin/loans/requests" element={<RequireStaffAuth allowedRoles={['loan', 'audit']}><LoanManagement /></RequireStaffAuth>} />
          <Route path="/admin/loans/history" element={<RequireStaffAuth allowedRoles={['loan', 'audit']}><LoanManagement /></RequireStaffAuth>} />

          {/* Stock Routes */}
          <Route path="/admin/stock" element={<RequireStaffAuth allowedRoles={['stock']}><StockManagement /></RequireStaffAuth>} />
          <Route path="/admin/stock/levels" element={<RequireStaffAuth allowedRoles={['stock']}><StockManagement /></RequireStaffAuth>} />
          <Route path="/admin/stock/add" element={<RequireStaffAuth allowedRoles={['stock']}><StockManagement /></RequireStaffAuth>} />
          <Route path="/admin/stock/sale" element={<RequireStaffAuth allowedRoles={['stock']}><StockManagement /></RequireStaffAuth>} />
          <Route path="/admin/stock/orders" element={<RequireStaffAuth allowedRoles={['stock']}><StockManagement /></RequireStaffAuth>} />
          <Route path="/admin/stock/requests" element={<RequireStaffAuth allowedRoles={['stock']}><StockManagement /></RequireStaffAuth>} />
          <Route path="/stock" element={<RequireStaffAuth allowedRoles={['stock']}><StockManagement /></RequireStaffAuth>} />

          {/* Admin Routes */}
          <Route path="/admin/staff" element={<RequireStaffAuth allowedRoles={['admin']}><StaffManagement /></RequireStaffAuth>} />
          <Route path="/admin/members" element={<RequireStaffAuth allowedRoles={['admin']}><MemberDatabase /></RequireStaffAuth>} />
          <Route path="/admin/profile" element={<RequireStaffAuth><AdminProfilePage /></RequireStaffAuth>} />
          <Route path="/admin/settings" element={<RequireStaffAuth><AdminSettingsPage /></RequireStaffAuth>} />
          <Route path="/admin/dashboard" element={<RequireStaffAuth allowedRoles={['admin']}><StaffManagement /></RequireStaffAuth>} />
          <Route path="/admin" element={<RequireStaffAuth><AdminRootRedirect /></RequireStaffAuth>} />

          {/* Audit Routes */}
          <Route path="/admin/audit" element={<RequireStaffAuth allowedRoles={['audit']}><AuditDashboard /></RequireStaffAuth>} />
          <Route path="/admin/audit/logs" element={<RequireStaffAuth allowedRoles={['audit']}><AuditDashboard /></RequireStaffAuth>} />
          <Route path="/admin/audit/financial" element={<RequireStaffAuth allowedRoles={['audit']}><AuditDashboard /></RequireStaffAuth>} />
          <Route path="/admin/audit/reports" element={<RequireStaffAuth allowedRoles={['audit']}><AuditDashboard /></RequireStaffAuth>} />
          <Route path="/admin/audit/profile" element={<RequireStaffAuth allowedRoles={['audit']}><AuditDashboard /></RequireStaffAuth>} />

          {/* Main Public Layout */}
          <Route
            path="*"
            element={
              <div className="flex flex-col min-h-screen">
                <Navbar />
                <div className="flex-grow">
                  <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/services" element={<Services />} />
                    <Route path="/contact" element={<Contact />} />
                    <Route path="/support" element={<Contact />} />
                    <Route path="/join" element={<Navigate to="/login/member" replace />} />
                    <Route path="/register" element={<Navigate to="/login/member" replace />} />
                    <Route path="/faq" element={<Placeholder title="Frequently Asked Questions" />} />
                    <Route path="/privacy" element={<Privacy />} />
                    <Route path="/terms" element={<Terms />} />
                    <Route path="*" element={<Home />} />
                  </Routes>
                </div>
                <Footer />
              </div>
            }
          />
        </Routes>
      </Suspense>
    </Router>
  );
}
