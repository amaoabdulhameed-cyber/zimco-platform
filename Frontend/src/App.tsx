import { BrowserRouter as Router, Routes, Route, useLocation, Link, Navigate } from 'react-router-dom';
import { useEffect, lazy, Suspense } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Home from './pages/Home';
import Services from './pages/Services';
import Contact from './pages/Contact';
import Placeholder from './pages/Placeholder';
import Portal from './pages/Portal';
import Login from './pages/Login';
import MemberLogin from './pages/MemberLogin';
import StaffLogin from './pages/StaffLogin';
import SetNewPassword from './pages/SetNewPassword';
const MemberDashboard = lazy(() => import('./pages/MemberDashboard'));
const BursaryDashboard = lazy(() => import('./pages/admin/BursaryDashboard'));
const EditDeductions = lazy(() => import('./pages/admin/EditDeductions'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const LoanManagement = lazy(() => import('./pages/admin/LoanManagement'));
const StaffManagement = lazy(() => import('./pages/admin/StaffManagement'));
const MemberDatabase = lazy(() => import('./pages/admin/MemberDatabase'));
const AdminProfilePage = lazy(() => import('./pages/admin/AdminProfilePage'));
const AdminSettingsPage = lazy(() => import('./pages/admin/AdminSettingsPage'));
const AuditDashboard = lazy(() => import('./pages/admin/AuditDashboard'));
const SupportDashboard = lazy(() => import('./pages/admin/SupportDashboard'));
const RBACManager = lazy(() => import('./pages/admin/RBACManager'));
import RequireStaffAuth from './components/RequireStaffAuth';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import TermsConsentBanner from './components/TermsConsentBanner';
import { getFirstAllowedRoute } from './lib/staffAuth';
import { frontendStore } from './lib/frontendStore';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function AdminRootRedirect() {
  const role = localStorage.getItem('zimco_role') || localStorage.getItem('zimco_officer_role') || '';
  const id = localStorage.getItem('zimco_id') || '';
  const email = localStorage.getItem('zimco_email') || '';
  const liveRecord =
    (id ? frontendStore.findStaff(id) : null) ||
    (email ? frontendStore.findStaff(email) : null);

  let storedPermissions: unknown = undefined;
  try {
    const raw = localStorage.getItem('zimco_permissions');
    if (raw) storedPermissions = JSON.parse(raw);
  } catch {
    storedPermissions = undefined;
  }

  const destination = getFirstAllowedRoute({
    role: liveRecord?.role || role,
    permissions: Array.isArray(liveRecord?.permissions)
      ? liveRecord.permissions
      : Array.isArray(storedPermissions)
      ? storedPermissions
      : undefined,
  });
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
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-sm text-slate-500">Loading...</div>}>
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
        <Route path="/member/support" element={<MemberDashboard initialView="helpdesk" />} />
        <Route path="/portal/member/dashboard" element={<MemberDashboard />} />
        <Route path="/member-dashboard" element={<MemberDashboard />} />
        
        {/* Permission-Guarded Multi-Dashboard Staff Portals */}
        {/* Bursary Routes */}
        <Route path="/admin/bursary" element={<RequireStaffAuth requiredPermission="bursary"><BursaryDashboard /></RequireStaffAuth>} />
        <Route path="/admin/bursary/import" element={<RequireStaffAuth requiredPermission="bursary"><BursaryDashboard /></RequireStaffAuth>} />
        <Route path="/admin/bursary/deductions" element={<RequireStaffAuth requiredPermission="bursary"><BursaryDashboard /></RequireStaffAuth>} />
        <Route path="/admin/bursary/members" element={<RequireStaffAuth requiredPermission="bursary"><BursaryDashboard /></RequireStaffAuth>} />
        <Route path="/admin/bursary/records" element={<RequireStaffAuth requiredPermission="bursary"><BursaryDashboard /></RequireStaffAuth>} />
        
        {/* Loan Routes */}
        <Route path="/admin/loans" element={<RequireStaffAuth requiredPermission="loans"><LoanManagement /></RequireStaffAuth>} />
        <Route path="/admin/loans/overview" element={<RequireStaffAuth requiredPermission="loans"><LoanManagement /></RequireStaffAuth>} />
        <Route path="/admin/loans/active" element={<RequireStaffAuth requiredPermission="loans"><LoanManagement /></RequireStaffAuth>} />
        <Route path="/admin/loans/requests" element={<RequireStaffAuth requiredPermission="loans"><LoanManagement /></RequireStaffAuth>} />
        <Route path="/admin/loans/history" element={<RequireStaffAuth requiredPermission="loans"><LoanManagement /></RequireStaffAuth>} />

        {/* Audit Routes */}
        <Route path="/admin/audit" element={<RequireStaffAuth requiredPermission="audit"><AuditDashboard /></RequireStaffAuth>} />

        {/* Support Routes */}
        <Route path="/admin/support" element={<RequireStaffAuth requiredPermission="support"><SupportDashboard /></RequireStaffAuth>} />

        {/* Admin & Core Routes */}
        <Route path="/admin/staff" element={<RequireStaffAuth requiredPermission="staff"><StaffManagement /></RequireStaffAuth>} />
        <Route path="/admin/rbac" element={<RequireStaffAuth requiredPermission="staff"><RBACManager /></RequireStaffAuth>} />
        <Route path="/admin/members" element={<RequireStaffAuth requiredPermission="members"><MemberDatabase /></RequireStaffAuth>} />
        <Route path="/admin/profile" element={<RequireStaffAuth><AdminProfilePage /></RequireStaffAuth>} />
        <Route path="/admin/settings" element={<RequireStaffAuth requiredPermission="settings"><AdminSettingsPage /></RequireStaffAuth>} />
        <Route path="/admin/dashboard" element={<RequireStaffAuth requiredPermission="staff"><StaffManagement /></RequireStaffAuth>} />
        <Route path="/admin" element={<RequireStaffAuth><AdminRootRedirect /></RequireStaffAuth>} />

        {/* Main Layout */}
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
