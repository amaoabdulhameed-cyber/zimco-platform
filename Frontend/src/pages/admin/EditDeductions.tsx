import React, { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import { frontendStore, subscribeStore } from '../../lib/frontendStore';
import EditDeductionsView from '../../components/bursary/EditDeductionsView';
import { MemberSearchItem } from '../../components/bursary/MemberSearch';
import { Loader2, LayoutDashboard, FileEdit, Users, User, Settings } from 'lucide-react';

export default function EditDeductions() {
  const [members, setMembers] = useState<MemberSearchItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  useEffect(() => {
    const loadMembers = () => {
      try {
        setLoading(true);
        const allMembers = frontendStore.getMembers();
        const list: MemberSearchItem[] = allMembers
          .filter((data) => {
            if (data.isAlias) return false;
            const idStr = String(data.id || data.docId || '');
            if (data.isStaff || (data.role && data.role !== 'member') || idStr.startsWith('STF-')) {
              return false;
            }
            return true;
          })
          .map((data) => ({
            ...data,
            id: data.id || data.memberId,
            docId: data.docId || data.id,
            fullName: data.fullName || data.name || data.id,
            department: data.department || '',
            status: data.status || 'active',
            role: 'member',
          }));

        setMembers(list);
      } catch (err) {
        console.error('Failed to load members in EditDeductions page:', err);
      } finally {
        setLoading(false);
      }
    };

    loadMembers();
    const unsubscribe = subscribeStore('members', loadMembers);
    return () => unsubscribe();
  }, []);

  return (
    <AdminLayout
      role="Bursary Operations"
      icon="📊"
      customNavItems={[
        {
          to: '/admin/bursary',
          icon: <LayoutDashboard size={18} />,
          label: 'Dashboard',
        },
        {
          to: '/admin/bursary/deductions',
          icon: <FileEdit size={18} />,
          label: 'Edit Deductions',
          active: true,
        },
      ]}
    >
      <div className="max-w-6xl mx-auto py-4">
        {loading ? (
          <div className="p-16 text-center flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 size={24} className="animate-spin text-[#059669]" />
            <span className="text-sm font-semibold">Loading members roster...</span>
          </div>
        ) : (
          <EditDeductionsView
            members={members}
            selectedMemberId={selectedMemberId}
            onSelectMember={setSelectedMemberId}
            onMemberUpdated={(updated) => {
              setMembers(prev => prev.map(m => (m.id === updated.id || m.docId === updated.id ? updated : m)));
            }}
          />
        )}
      </div>
    </AdminLayout>
  );
}
