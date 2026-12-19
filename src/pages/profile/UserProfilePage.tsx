import React, { useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { authService } from '@/services/firebase/authService';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { formatDate } from '@/utils/formatters';
import {
  User,
  Mail,
  Phone,
  Shield,
  Key,
  Copy,
  Building,
  Check
} from 'lucide-react';

export const UserProfilePage: React.FC = () => {
  const { user, userProfile, currentBusiness, currentMember, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(userProfile?.fullName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [saving, setSaving] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [resettingPassword, setResettingPassword] = useState(false);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.uid) return;

    if (!fullName.trim()) {
      showToast('Name cannot be empty', 'error');
      return;
    }

    try {
      setSaving(true);
      await authService.updateUserProfile(user.uid, {
        fullName: fullName.trim(),
        phone: phone.trim() || undefined,
      });
      await refreshProfile();
      showToast('Profile updated successfully', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const copyUidToClipboard = () => {
    if (!user?.uid) return;
    navigator.clipboard.writeText(user.uid);
    setCopiedUid(true);
    showToast('User ID copied to clipboard! Share this with your business owner.', 'info');
    setTimeout(() => setCopiedUid(false), 2000);
  };

  const handleSendPasswordReset = async () => {
    if (!user?.email) return;
    try {
      setResettingPassword(true);
      await authService.sendPasswordReset(user.email);
      showToast(`Password reset link dispatched to ${user.email}`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to send password reset', 'error');
    } finally {
      setResettingPassword(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-navy">Account & User Profile</h1>
        <p className="text-sm text-gray-500">Manage your personal details, credentials, and organizational roles</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Left Column: Identity Card */}
        <Card className="md:col-span-1">
          <CardContent className="p-6 text-center">
            <div className="w-20 h-20 mx-auto rounded-full bg-navy text-white text-2xl font-bold flex items-center justify-center shadow-md">
              {fullName ? fullName.charAt(0).toUpperCase() : 'U'}
            </div>
            <h2 className="mt-4 font-bold text-lg text-navy">{fullName || 'User Profile'}</h2>
            <p className="text-xs text-gray-500">{user?.email}</p>

            <div className="mt-4 pt-4 border-t border-gray-100 flex flex-col items-center gap-2">
              <Badge variant="teal">{currentMember?.role?.toUpperCase() || 'MEMBER'}</Badge>
              <span className="text-xs text-gray-400">
                Joined: {formatDate(userProfile?.createdAt)}
              </span>
            </div>

            <div className="mt-6 pt-4 border-t border-gray-100 text-left">
              <label className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider block mb-1">
                Your Firebase UID
              </label>
              <div className="flex items-center gap-1.5 p-2 bg-gray-50 rounded border border-gray-200">
                <code className="text-xs text-gray-700 truncate flex-1 font-mono">
                  {user?.uid}
                </code>
                <button
                  onClick={copyUidToClipboard}
                  title="Copy User ID"
                  className="p-1 hover:text-teal text-gray-400"
                >
                  {copiedUid ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[10px] text-gray-400 mt-1">
                Provide this ID to owners of other businesses to be added to their team.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Right Column: Edit Profile & Security */}
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader className="border-b border-gray-100 pb-3">
              <CardTitle className="text-base font-bold text-navy flex items-center gap-2">
                <User className="w-4 h-4 text-teal" />
                Personal Information
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <form onSubmit={handleUpdateProfile} className="space-y-4">
                <Input
                  label="Full Name *"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Tariq Khan"
                  required
                />

                <Input
                  label="Email Address"
                  value={user?.email || ''}
                  disabled
                  helperText="Email cannot be edited directly; it is bound to your Firebase Auth identity."
                />

                <Input
                  label="Phone Number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 0300-1234567"
                />

                <div className="pt-2">
                  <Button type="submit" isLoading={saving}>
                    Update Profile
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="border-b border-gray-100 pb-3">
              <CardTitle className="text-base font-bold text-navy flex items-center gap-2">
                <Key className="w-4 h-4 text-teal" />
                Security & Authentication
              </CardTitle>
            </CardHeader>
            <CardContent className="p-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <h4 className="font-semibold text-sm text-navy">Password Reset</h4>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Trigger a secure password reset link sent directly to your registered email address.
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSendPasswordReset}
                  isLoading={resettingPassword}
                  leftIcon={<Mail className="w-4 h-4" />}
                >
                  Send Reset Link
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
