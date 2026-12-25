import React from 'react';
import AdminLayout from './AdminLayout';
import StaffProfile from './StaffProfile';

export default function AdminProfilePage() {
  const role =
    localStorage.getItem('zimco_role') ||
    localStorage.getItem('zimco_officer_role') ||
    'Admin';

  return (
    <AdminLayout
      role={role}
      title="My Profile"
      subtitle="Manage your staff identity, security credentials, and portal permissions"
    >
      <StaffProfile />
    </AdminLayout>
  );
}
