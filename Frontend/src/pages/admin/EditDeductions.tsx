import React, { useState, useEffect } from 'react';
import AdminLayout from './AdminLayout';
import { apiClient } from '../../lib/apiClient';
import EditDeductionsView from '../../components/bursary/EditDeductionsView';
import { MemberSearchItem } from '../../components/bursary/MemberSearch';
import { Loader2, LayoutDashboard, FileEdit } from 'lucide-react';

export default function EditDeductions() {
  const [members, setMembers] = useState<MemberSearchItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const loadMembers = async () => {
      try {
        setLoading(true);
        const [apiMembers, apiDeductions] = await Promise.all([
          apiClient.members.list(),
          apiClient.deductions.list().catch(() => []),
        ]);

        const deductionsByMember = new Map<string, any[]>();
        (Array.isArray(apiDeductions) ? apiDeductions : []).forEach((d: any) => {
          const memId = String(d.member_id || '').trim().toUpperCase();
          if (!memId) return;
          const cycle = d.cycle_period || 'Current Cycle';
          const list = deductionsByMember.get(memId) || [];
          list.push({
            id: String(d.id),
            month: cycle,
            monthName: cycle,
            cycle,
            date: d.created_at
              ? new Date(d.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
              : cycle,
            ordinarySavings: Number(d.ordinary_savings_allocated || 0),
            specialSavings: Number(d.special_savings_allocated || 0),
            investment: Number(d.investment_allocated || 0),
            commodityPurchase: Number(d.commodity_purchase_deduction || 0),
            muslimCommunity: Number(d.muslim_community_allocated || 0),
            loanReimbursement: Number(d.loan_repayment_deduction || 0),
            total: Number(d.calculated_total || 0),
            status: d.is_posted ? 'verified' : (d.reconciliation_status || 'staged'),
            createdAt: d.created_at,
          });
          deductionsByMember.set(memId, list);
        });

        const list: MemberSearchItem[] = (Array.isArray(apiMembers) ? apiMembers : [])
          .filter((data: any) => !data.isStaff && (data.role || 'member').toLowerCase() === 'member')
          .map((data: any) => {
            const canonicalId = String(data.id || data.memberId || '').trim().toUpperCase();
            const history = (deductionsByMember.get(canonicalId) || []).reverse();
            return {
              ...data,
              id: canonicalId,
              docId: canonicalId,
              fullName: data.fullName || data.name || canonicalId,
              department: data.department || '',
              status: data.status || 'active',
              role: 'member',
              monthlySavingsRecords: history,
            };
          });

        if (isMounted) setMembers(list);
      } catch (err) {
        console.error('Failed to load members from PostgreSQL in EditDeductions page:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    loadMembers();
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <AdminLayout
      portalName="Bursary"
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
            <Loader2 size={24} className="animate-spin text-emerald-700" />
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
