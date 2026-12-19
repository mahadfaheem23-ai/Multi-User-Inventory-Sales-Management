import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { businessService } from '@/services/firebase/businessService';
import { auditService } from '@/services/firebase/auditService';
import { AuditLog } from '@/types';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { formatDateTime } from '@/utils/formatters';
import {
  Settings,
  Shield,
  Building,
  Database,
  Save,
  Clock,
  History,
  AlertCircle
} from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { currentBusiness, currentMember, userProfile } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'general' | 'audit' | 'system'>('general');

  // Business Form State
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState('PKR');
  const [timezone, setTimezone] = useState('Asia/Karachi');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [lowStockThreshold, setLowStockThreshold] = useState(5);
  const [saving, setSaving] = useState(false);

  // Audit Logs State
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  useEffect(() => {
    if (currentBusiness) {
      setName(currentBusiness.name || '');
      setCurrency(currentBusiness.currency || 'PKR');
      setTimezone(currentBusiness.timezone || 'Asia/Karachi');
      setPhone(currentBusiness.phone || '');
      setAddress(currentBusiness.address || '');
      setLowStockThreshold(currentBusiness.lowStockThreshold || 5);
    }
  }, [currentBusiness]);

  const loadAuditLogs = async () => {
    if (!currentBusiness?.id) return;
    try {
      setLoadingLogs(true);
      const logs = await auditService.getLogs(currentBusiness.id, 100);
      setAuditLogs(logs);
    } catch (err: any) {
      console.error(err);
      showToast('Failed to load audit logs', 'error');
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'audit') {
      loadAuditLogs();
    }
  }, [activeTab, currentBusiness?.id]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentBusiness?.id) return;

    if (!name.trim()) {
      showToast('Business name cannot be empty', 'error');
      return;
    }

    try {
      setSaving(true);
      await businessService.updateBusiness(currentBusiness.id, {
        name: name.trim(),
        currency,
        timezone,
        phone: phone.trim(),
        address: address.trim(),
        lowStockThreshold: Number(lowStockThreshold) || 5,
      });

      if (userProfile?.id) {
        await auditService.log(
          currentBusiness.id,
          userProfile.id,
          userProfile.fullName || 'Admin',
          'update',
          'business_settings',
          currentBusiness.id,
          `Updated business settings: Name=${name}, Currency=${currency}`
        );
      }

      showToast('Business preferences updated successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update settings', 'error');
    } finally {
      setSaving(false);
    }
  };

  const isOwnerOrAdmin = currentMember?.role === 'owner' || currentMember?.role === 'admin';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">System Settings & Governance</h1>
        <p className="text-sm text-gray-500">
          Configure business details, audit security trails, and database parameters
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-gray-200">
        <button
          onClick={() => setActiveTab('general')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'general'
              ? 'border-teal text-teal'
              : 'border-transparent text-gray-500 hover:text-navy'
          }`}
        >
          <Building className="w-4 h-4" />
          Business Profile
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'audit'
              ? 'border-teal text-teal'
              : 'border-transparent text-gray-500 hover:text-navy'
          }`}
        >
          <History className="w-4 h-4" />
          Audit Trail ({auditLogs.length})
        </button>

        <button
          onClick={() => setActiveTab('system')}
          className={`flex items-center gap-2 py-3 px-5 text-sm font-semibold border-b-2 transition-colors ${
            activeTab === 'system'
              ? 'border-teal text-teal'
              : 'border-transparent text-gray-500 hover:text-navy'
          }`}
        >
          <Database className="w-4 h-4" />
          Cloud Architecture
        </button>
      </div>

      {/* Tab 1: Business Profile */}
      {activeTab === 'general' && (
        <Card>
          <CardHeader className="border-b border-gray-100 pb-3">
            <CardTitle className="text-base font-bold text-navy">Organization Details</CardTitle>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={handleSaveGeneral} className="space-y-5 max-w-2xl">
              <Input
                label="Registered Business Name *"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!isOwnerOrAdmin}
                required
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Base Currency
                  </label>
                  <select
                    value={currency}
                    onChange={(e) => setCurrency(e.target.value)}
                    disabled={!isOwnerOrAdmin}
                    className="w-full text-sm rounded-lg border border-gray-300 py-2.5 px-3 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal"
                  >
                    <option value="PKR">PKR (₨ - Pakistani Rupee)</option>
                    <option value="USD">USD ($ - US Dollar)</option>
                    <option value="EUR">EUR (€ - Euro)</option>
                    <option value="GBP">GBP (£ - British Pound)</option>
                    <option value="AED">AED (د.إ - UAE Dirham)</option>
                    <option value="SAR">SAR (﷼ - Saudi Riyal)</option>
                    <option value="INR">INR (₹ - Indian Rupee)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Operating Timezone
                  </label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    disabled={!isOwnerOrAdmin}
                    className="w-full text-sm rounded-lg border border-gray-300 py-2.5 px-3 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal"
                  >
                    <option value="Asia/Karachi">Asia/Karachi (GMT+5)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GMT+4)</option>
                    <option value="UTC">UTC (GMT+0)</option>
                    <option value="Europe/London">Europe/London (GMT+1)</option>
                    <option value="America/New_York">America/New_York (EST)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Official Contact Phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +92 300 1234567"
                  disabled={!isOwnerOrAdmin}
                />

                <Input
                  label="Global Low-Stock Alert Threshold"
                  type="number"
                  min="1"
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                  disabled={!isOwnerOrAdmin}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Primary Store / Warehouse Address
                </label>
                <textarea
                  className="w-full text-sm rounded-lg border border-gray-300 p-2.5 focus:outline-none focus:ring-2 focus:ring-teal/30 focus:border-teal resize-none"
                  rows={2}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Street Address, City, Country"
                  disabled={!isOwnerOrAdmin}
                />
              </div>

              {isOwnerOrAdmin && (
                <div className="pt-3">
                  <Button type="submit" isLoading={saving} leftIcon={<Save className="w-4 h-4" />}>
                    Save Business Changes
                  </Button>
                </div>
              )}
            </form>
          </CardContent>
        </Card>
      )}

      {/* Tab 2: Audit Logs */}
      {activeTab === 'audit' && (
        <Card>
          <CardHeader className="border-b border-gray-100 pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-base font-bold text-navy flex items-center gap-2">
              <Shield className="w-4 h-4 text-teal" />
              Immutable Audit Logs
            </CardTitle>
            <Button variant="outline" size="sm" onClick={loadAuditLogs}>
              Refresh Logs
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            {loadingLogs ? (
              <div className="p-8 text-center text-gray-500">Querying security logs...</div>
            ) : auditLogs.length === 0 ? (
              <div className="p-8 text-center text-gray-400">No audit log records recorded yet.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 font-semibold text-gray-600 uppercase">
                      <th className="py-2.5 px-4">Timestamp</th>
                      <th className="py-2.5 px-4">Operator</th>
                      <th className="py-2.5 px-4">Action</th>
                      <th className="py-2.5 px-4">Entity</th>
                      <th className="py-2.5 px-4">Summary</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-cyan-50/20">
                        <td className="py-2.5 px-4 text-gray-500 whitespace-nowrap">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="py-2.5 px-4 font-medium text-navy">
                          {log.actorName || log.actorId.substring(0, 8)}
                        </td>
                        <td className="py-2.5 px-4">
                          <Badge variant="teal">{log.action}</Badge>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-gray-600">
                          {log.entityType} ({log.entityId.substring(0, 6)})
                        </td>
                        <td className="py-2.5 px-4 text-gray-700 max-w-md truncate">
                          {log.summary}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Tab 3: System / Architecture */}
      {activeTab === 'system' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader className="border-b border-gray-100 pb-3">
              <CardTitle className="text-base font-bold text-navy flex items-center gap-2">
                <Database className="w-4 h-4 text-teal" />
                Firebase Cloud Architecture
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-500">Database Engine</span>
                <span className="font-semibold text-navy">Google Cloud Firestore (NoSQL)</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-500">Authentication Service</span>
                <span className="font-semibold text-navy">Firebase Auth (Email / Password)</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-500">Storage Layer</span>
                <span className="font-semibold text-navy">Firebase Cloud Storage</span>
              </div>
              <div className="flex justify-between py-2 border-b border-gray-100">
                <span className="text-gray-500">Security Rules</span>
                <span className="font-semibold text-emerald-600">RBAC Active (13 Subcollections)</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-gray-500">Active Business Document</span>
                <span className="font-mono text-xs text-navy font-bold">{currentBusiness?.id}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-gray-100 pb-3">
              <CardTitle className="text-base font-bold text-navy flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-teal" />
                Inventory Policies & Safety
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4 text-sm text-gray-600 leading-relaxed">
              <div className="p-3 bg-cyan-50/50 rounded-lg border border-cyan/40">
                <p className="font-semibold text-navy text-xs uppercase mb-1">Atomic Transactions</p>
                <p className="text-xs">
                  Sales check inventory levels and deduct stock inside strict Firestore transactions (`runTransaction`), preventing race conditions and overselling.
                </p>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="font-semibold text-navy text-xs uppercase mb-1">Audited Movements</p>
                <p className="text-xs">
                  Every product quantity change writes a permanent `stockMovements` document recording who adjusted it, the reason, before/after values, and reference IDs.
                </p>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                <p className="font-semibold text-navy text-xs uppercase mb-1">Strict Currency Formatting</p>
                <p className="text-xs">
                  All financials default to Pakistani Rupee (`PKR`) with comma separation and timestamps in `Asia/Karachi`.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
