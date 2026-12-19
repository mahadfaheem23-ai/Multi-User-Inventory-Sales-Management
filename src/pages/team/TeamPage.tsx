import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { businessService } from '@/services/firebase/businessService';
import { BusinessMember, UserRole } from '@/types';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate } from '@/utils/formatters';
import {
  ShieldCheck,
  UserPlus,
  Trash2,
  Edit2,
  Users,
  ShieldAlert,
  CheckCircle,
  Clock
} from 'lucide-react';

const ROLE_PERMISSIONS: Record<UserRole, string[]> = {
  owner: ['all'],
  admin: ['manage_products', 'manage_inventory', 'manage_sales', 'manage_purchases', 'view_reports', 'manage_team', 'manage_settings'],
  manager: ['manage_products', 'manage_inventory', 'manage_sales', 'manage_purchases', 'view_reports', 'manage_expenses'],
  staff: ['create_sale', 'view_products', 'view_inventory', 'process_return', 'manage_customers'],
  viewer: ['read_only']
};

export const TeamPage: React.FC = () => {
  const { currentBusiness, userProfile, currentMember, userRole } = useAuth();
  const { showToast } = useToast();

  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('staff');

  const isOwnerOrAdmin =
    userRole === 'owner' ||
    userRole === 'admin' ||
    currentMember?.role === 'owner' ||
    currentMember?.role === 'admin';
  const isManager = userRole === 'manager' || currentMember?.role === 'manager';
  const canManageTeam = isOwnerOrAdmin || isManager;

  const loadMembers = async () => {
    if (!currentBusiness?.id) return;
    try {
      setLoading(true);
      const data = await businessService.getMembers(currentBusiness.id);
      setMembers(data);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Failed to load team members', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMembers();
  }, [currentBusiness?.id]);

  const openInviteModal = () => {
    setFullName('');
    setEmail('');
    setPassword('');
    setRole('staff');
    setIsModalOpen(true);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBusiness?.id) return;

    if (!fullName.trim()) {
      showToast('Team member name is required', 'error');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      showToast('A valid email address is required', 'error');
      return;
    }
    if (!password || password.length < 6) {
      showToast('Password must be at least 6 characters long', 'error');
      return;
    }
    if (isManager && role !== 'staff') {
      showToast('Managers can only add Staff / Cashier members.', 'error');
      return;
    }

    try {
      setSubmitting(true);
      await businessService.addMember(currentBusiness.id, {
        userId: '',
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        password: password,
        role,
        permissions: ROLE_PERMISSIONS[role] || ['read_only'],
        status: 'active',
      });
      showToast(`Team member "${fullName.trim()}" added successfully as ${role.toUpperCase()}`, 'success');
      setIsModalOpen(false);
      setFullName('');
      setEmail('');
      setPassword('');
      setRole('staff');
      loadMembers();
    } catch (err: any) {
      showToast(err.message || 'Failed to add member', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRoleChange = async (memberId: string, newRole: UserRole) => {
    if (!currentBusiness?.id) return;
    try {
      await businessService.updateMemberRole(currentBusiness.id, memberId, newRole);
      showToast('Role updated successfully', 'success');
      loadMembers();
    } catch (err: any) {
      showToast('Failed to change role', 'error');
    }
  };

  const handleRemoveMember = async (m: BusinessMember) => {
    if (!currentBusiness?.id) return;
    if (m.role === 'owner') {
      showToast('The business owner cannot be removed.', 'error');
      return;
    }
    if (m.userId === userProfile?.id) {
      showToast('You cannot remove yourself from the business here.', 'error');
      return;
    }
    if (isManager && m.role !== 'staff') {
      showToast('Managers can only remove Staff / Cashier members.', 'error');
      return;
    }

    const memberDisplayName = m.fullName || m.email || m.userId;
    if (!confirm(`Are you sure you want to revoke portal access for "${memberDisplayName}"?`)) return;

    try {
      await businessService.removeMember(currentBusiness.id, m.id || m.userId);
      showToast('Member access revoked', 'success');
      loadMembers();
    } catch (err: any) {
      showToast(err.message || 'Failed to remove member', 'error');
    }
  };

  if (!canManageTeam) {
    return (
      <div className="max-w-xl mx-auto py-12 px-4 text-center">
        <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto mb-4 border border-amber-200 shadow-sm">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-navy mb-2">Access Restricted</h2>
        <p className="text-sm text-gray-600 mb-6">
          Your assigned role (<strong>{userRole?.toUpperCase() || 'STAFF'}</strong>) does not have authorization to manage team members or configure portal access.
        </p>
        <Button onClick={() => window.location.href = '/'}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy">Team Members & Access Control</h1>
          <p className="text-sm text-gray-500">
            Manage staff credentials, portal access passwords, and role permissions
          </p>
        </div>
        {canManageTeam && (
          <Button onClick={openInviteModal} leftIcon={<UserPlus className="w-4 h-4" />}>
            Add Team Member
          </Button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase">Total Members</p>
          <p className="text-2xl font-bold text-navy mt-1">{members.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase">Owners & Admins</p>
          <p className="text-2xl font-bold text-teal mt-1">
            {members.filter((m) => m.role === 'owner' || m.role === 'admin').length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase">Managers</p>
          <p className="text-2xl font-bold text-navy mt-1">
            {members.filter((m) => m.role === 'manager').length}
          </p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase">Staff & Cashiers</p>
          <p className="text-2xl font-bold text-navy mt-1">
            {members.filter((m) => m.role === 'staff' || m.role === 'viewer').length}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-gray-100 pb-3">
          <h2 className="text-base font-bold text-navy">Authorized Business Members</h2>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading team roster...</div>
          ) : members.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<Users className="w-6 h-6" />}
                title="No members listed"
                description="Invite staff to operate sales terminals and manage stocks."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase">
                    <th className="py-3 px-4">Team Member</th>
                    <th className="py-3 px-4">Assigned Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Permissions Scope</th>
                    <th className="py-3 px-4">Member Since</th>
                    {canManageTeam && <th className="py-3 px-4 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {members.map((m) => {
                    const isSelf = m.userId === userProfile?.id;
                    const displayName = m.fullName || m.userId;
                    return (
                      <tr key={m.id || m.userId} className="hover:bg-cyan-50/20 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-navy text-white flex items-center justify-center font-bold text-xs uppercase shadow-sm">
                              {(m.fullName || m.email || m.userId).substring(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-navy flex items-center gap-1.5">
                                <span>{displayName}</span>
                                {isSelf && (
                                  <span className="text-[10px] bg-cyan/40 text-navy px-1.5 py-0.5 rounded font-bold">
                                    YOU
                                  </span>
                                )}
                              </p>
                              {m.email && (
                                <p className="text-xs text-gray-500 font-mono">{m.email}</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {isOwnerOrAdmin && m.role !== 'owner' && !isSelf ? (
                            <select
                              value={m.role}
                              onChange={(e) => handleRoleChange(m.id || m.userId, e.target.value as UserRole)}
                              className="text-xs font-semibold rounded-md border border-gray-300 py-1 px-2 focus:ring-1 focus:ring-teal"
                            >
                              <option value="admin">Admin</option>
                              <option value="manager">Manager</option>
                              <option value="staff">Staff / Cashier</option>
                              <option value="viewer">Viewer</option>
                            </select>
                          ) : (
                            <Badge
                              variant={
                                m.role === 'owner'
                                  ? 'default'
                                  : m.role === 'admin'
                                  ? 'info'
                                  : m.role === 'manager'
                                  ? 'teal'
                                  : 'warning'
                              }
                            >
                              {m.role.toUpperCase()}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={m.status === 'active' ? 'success' : 'default'}>
                            {m.status}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-500 max-w-xs truncate">
                          {m.role === 'owner'
                            ? 'Full Business Governance'
                            : m.permissions?.join(', ') || 'Default Role Rights'}
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-500 whitespace-nowrap">
                          {formatDate(m.joinedAt)}
                        </td>
                        {canManageTeam && (
                          <td className="py-3 px-4 text-right">
                            {((isOwnerOrAdmin && m.role !== 'owner' && !isSelf) ||
                              (isManager && m.role === 'staff' && !isSelf)) && (
                              <button
                                onClick={() => handleRemoveMember(m)}
                                title="Revoke Membership"
                                className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Member Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Add Team Member">
        <form onSubmit={handleAddMember} className="space-y-4">
          <Input
            label="Full Name *"
            placeholder="e.g. Tariq Khan"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            autoFocus
          />

          <Input
            label="Email Address (Login Username) *"
            type="email"
            placeholder="e.g. tariq@stockwise.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            helperText="The team member will enter this email on the login page."
          />

          <Input
            label="Portal Login Password *"
            type="password"
            placeholder="At least 6 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            helperText="The password used to access the portal."
          />

          <div>
            <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
              Permission Role *
            </label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full text-sm rounded-lg border border-gray-300 py-2 px-3 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal"
            >
              <option value="staff">Staff / Cashier (Speed POS, Sales, Returns & Customers)</option>
              {isOwnerOrAdmin && (
                <>
                  <option value="manager">Manager (Products, Categories, Inventory, Sales, Suppliers, Expenses, Reports & Team Activity)</option>
                  <option value="admin">Admin (Full Management, Team Members & Store Settings)</option>
                  <option value="viewer">Viewer (Read-only view of dashboard and products)</option>
                </>
              )}
            </select>
          </div>

          <div className="p-3 bg-cyan-50/60 border border-teal/20 rounded-lg text-xs text-navy/80 space-y-1">
            <p className="font-semibold text-teal flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-teal" />
              <span>Role Limitations & Access Scope</span>
            </p>
            <p className="text-gray-600 leading-relaxed">
              When this member signs in with their password, their navigation and portal features will be limited strictly according to their role. Cashiers cannot view supplier pricing, purchase orders, expenses, reports, or store settings.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={submitting} className="bg-teal hover:bg-teal/90 text-white">
              Add Team Member
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
