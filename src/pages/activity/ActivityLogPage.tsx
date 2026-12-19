import React, { useState, useEffect, useMemo } from 'react';
import {
  Activity,
  Search,
  RefreshCw,
  Package,
  ShoppingCart,
  RotateCcw,
  Truck,
  Receipt,
  Users,
  ShieldCheck,
  Filter,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { businessService } from '@/services/firebase/businessService';
import { AuditLog, BusinessMember, UserRole } from '@/types';
import { Card, CardHeader, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateTime } from '@/utils/formatters';

export const ActivityLogPage: React.FC = () => {
  const { currentBusiness, userRole, currentMember } = useAuth();
  const { showToast } = useToast();

  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [memberFilter, setMemberFilter] = useState<string>('all');

  const activeRole: UserRole = userRole || currentMember?.role || 'staff';
  const isManager = activeRole === 'manager';

  const loadActivities = async () => {
    if (!currentBusiness?.id) return;
    try {
      setLoading(true);
      const [auditData, memberData] = await Promise.all([
        businessService.getAuditLogs(currentBusiness.id),
        businessService.getMembers(currentBusiness.id),
      ]);
      setLogs(auditData);
      setMembers(memberData);
    } catch (err: any) {
      console.error(err);
      showToast(err.message || 'Failed to load team activities', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivities();
  }, [currentBusiness?.id]);

  // Resolve actor role from log or current members list
  const resolveActorRole = (log: AuditLog): UserRole => {
    if (log.actorRole) return log.actorRole;
    const matched = members.find(
      (m) => m.userId === log.actorId || m.id === log.actorId
    );
    return matched?.role || 'staff';
  };

  // Visibility rule:
  // - Owner & Admin see ALL team members' activities.
  // - Manager sees ALL team members' activities EXCEPT Admin.
  const roleVisibleLogs = useMemo(() => {
    return logs.filter((log) => {
      const actorRole = resolveActorRole(log);
      if (isManager && actorRole === 'admin') {
        return false;
      }
      return true;
    });
  }, [logs, members, isManager]);

  const visibleMembers = useMemo(() => {
    return members.filter((m) => !(isManager && m.role === 'admin'));
  }, [members, isManager]);

  const filteredLogs = useMemo(() => {
    return roleVisibleLogs.filter((log) => {
      if (memberFilter !== 'all' && log.actorId !== memberFilter) {
        return false;
      }

      if (categoryFilter !== 'all') {
        const type = log.entityType;
        if (categoryFilter === 'products' && !['product', 'category', 'inventory'].includes(type)) {
          return false;
        }
        if (categoryFilter === 'sales' && !['sale', 'return', 'customer'].includes(type)) {
          return false;
        }
        if (categoryFilter === 'operations' && !['purchase', 'supplier', 'expense'].includes(type)) {
          return false;
        }
        if (categoryFilter === 'team' && type !== 'business') {
          return false;
        }
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const actorName = (log.actorName || log.actorId || '').toLowerCase();
        const summary = (log.summary || '').toLowerCase();
        const action = (log.action || '').toLowerCase();
        if (!actorName.includes(q) && !summary.includes(q) && !action.includes(q)) {
          return false;
        }
      }

      return true;
    });
  }, [roleVisibleLogs, memberFilter, categoryFilter, search]);

  const getEntityBadge = (entityType: string, action: string) => {
    switch (entityType) {
      case 'product':
      case 'category':
      case 'inventory':
        return (
          <Badge variant="teal">
            <Package className="w-3 h-3 mr-1 inline" />
            {action.replace(/_/g, ' ').toUpperCase()}
          </Badge>
        );
      case 'sale':
        return (
          <Badge variant="success">
            <ShoppingCart className="w-3 h-3 mr-1 inline" />
            SALE
          </Badge>
        );
      case 'return':
        return (
          <Badge variant="warning">
            <RotateCcw className="w-3 h-3 mr-1 inline" />
            RETURN
          </Badge>
        );
      case 'purchase':
      case 'supplier':
        return (
          <Badge variant="info">
            <Truck className="w-3 h-3 mr-1 inline" />
            {entityType.toUpperCase()}
          </Badge>
        );
      case 'expense':
        return (
          <Badge variant="danger">
            <Receipt className="w-3 h-3 mr-1 inline" />
            EXPENSE
          </Badge>
        );
      case 'customer':
        return (
          <Badge variant="default">
            <Users className="w-3 h-3 mr-1 inline" />
            CUSTOMER
          </Badge>
        );
      default:
        return (
          <Badge variant="default">
            <ShieldCheck className="w-3 h-3 mr-1 inline" />
            {action.replace(/_/g, ' ').toUpperCase()}
          </Badge>
        );
    }
  };

  const getRoleBadgeVariant = (role: UserRole) => {
    switch (role) {
      case 'owner':
        return 'default';
      case 'admin':
        return 'info';
      case 'manager':
        return 'teal';
      case 'staff':
        return 'warning';
      default:
        return 'default';
    }
  };

  const productActionsCount = roleVisibleLogs.filter((l) =>
    ['product', 'category', 'inventory'].includes(l.entityType)
  ).length;
  const salesActionsCount = roleVisibleLogs.filter((l) =>
    ['sale', 'return'].includes(l.entityType)
  ).length;
  const activeActorsCount = new Set(roleVisibleLogs.map((l) => l.actorId)).size;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-navy flex items-center gap-2">
            <Activity className="w-6 h-6 text-teal" />
            <span>Team Member Activities</span>
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {isManager
              ? 'Monitor all team member actions across products, sales, returns, and inventory (excluding Admin activities).'
              : 'Monitor all team member actions across products, sales, returns, purchases, and team changes.'}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={loadActivities}
          leftIcon={<RefreshCw className="w-4 h-4" />}
        >
          Refresh Log
        </Button>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase">Total Activities</p>
          <p className="text-2xl font-bold text-navy mt-1">{roleVisibleLogs.length}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase">Products & Stock</p>
          <p className="text-2xl font-bold text-teal mt-1">{productActionsCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase">Sales & Returns</p>
          <p className="text-2xl font-bold text-emerald-600 mt-1">{salesActionsCount}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-200">
          <p className="text-xs font-semibold text-gray-500 uppercase">Active Members</p>
          <p className="text-2xl font-bold text-navy mt-1">{activeActorsCount}</p>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <div className="p-4 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by member name, product, invoice, or action..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 border border-gray-200 rounded-lg outline-none focus:bg-white focus:border-teal"
            />
          </div>

          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg outline-none focus:border-teal"
            >
              <option value="all">All Activity Types</option>
              <option value="products">Products & Inventory</option>
              <option value="sales">Sales, Returns & Customers</option>
              <option value="operations">Purchases, Suppliers & Expenses</option>
              <option value="team">Team & Store Setup</option>
            </select>
          </div>

          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            className="h-9 px-3 text-xs bg-white border border-gray-200 rounded-lg outline-none focus:border-teal"
          >
            <option value="all">All Visible Members</option>
            {visibleMembers.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.fullName || m.email || m.userId} ({m.role.toUpperCase()})
              </option>
            ))}
          </select>
        </div>
      </Card>

      {/* Activity Table */}
      <Card>
        <CardHeader className="border-b border-gray-100 pb-3">
          <h2 className="text-base font-bold text-navy">Activity Audit Feed</h2>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="p-8 text-center text-gray-500 text-sm">
              Loading team activity feed...
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-8">
              <EmptyState
                icon={<Activity className="w-6 h-6" />}
                title="No activities recorded"
                description="Actions performed by team members such as adding products, completing sales, or processing returns will appear here."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50/75 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase">
                    <th className="py-3 px-4">Team Member</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Activity</th>
                    <th className="py-3 px-4">Details</th>
                    <th className="py-3 px-4 text-right">Date & Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredLogs.map((log) => {
                    const actorRole = resolveActorRole(log);
                    const displayName = log.actorName || log.actorId || 'Team Member';
                    return (
                      <tr key={log.id} className="hover:bg-cyan-50/20 transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-full bg-navy text-white flex items-center justify-center font-bold text-xs uppercase shrink-0">
                              {displayName.substring(0, 2).toUpperCase()}
                            </div>
                            <span className="font-semibold text-navy text-xs">
                              {displayName}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <Badge variant={getRoleBadgeVariant(actorRole)}>
                            {actorRole.toUpperCase()}
                          </Badge>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          {getEntityBadge(log.entityType, log.action)}
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-700 max-w-md">
                          {log.summary}
                        </td>
                        <td className="py-3 px-4 text-xs text-gray-500 text-right whitespace-nowrap">
                          {formatDateTime(log.createdAt, currentBusiness?.timezone)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
