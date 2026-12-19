import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { authService } from '@/services/firebase/authService';
import { Button } from '@/components/ui/Button';
import { Input, Select } from '@/components/ui/Input';
import { ArrowRight, Sparkles } from 'lucide-react';

export const RegisterPage: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [storeName, setStoreName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currency, setCurrency] = useState('PKR');
  const [timezone, setTimezone] = useState('Asia/Karachi');
  const [isLoading, setIsLoading] = useState(false);

  const { isFirebaseConfigured, reloadUserAndBusiness, registerStore } = useAuth();
  const { error: toastError, success: toastSuccess } = useToast();
  const navigate = useNavigate();

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !storeName.trim() || !email.trim() || !password) {
      toastError('Please complete all required fields.');
      return;
    }
    if (password !== confirmPassword) {
      toastError('Passwords do not match.');
      return;
    }
    if (password.length < 6) {
      toastError('Password must be at least 6 characters.');
      return;
    }

    setIsLoading(true);
    try {
      if (!isFirebaseConfigured) {
        registerStore(fullName, storeName, email, password, currency, timezone);
        toastSuccess(`Welcome to Stockwise! Store "${storeName}" is created.`);
        navigate('/');
        return;
      }

      await authService.register(email, password, fullName, storeName, currency, timezone);
      await reloadUserAndBusiness();
      toastSuccess(`Welcome to Stockwise! Store "${storeName}" is ready.`);
      navigate('/');
    } catch (err: any) {
      toastError(err.message || 'Failed to complete registration.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-gray-200 shadow-xl overflow-hidden">
        {/* Header */}
        <div className="bg-navy p-6 text-white text-center">
          <div className="w-12 h-12 rounded-xl bg-teal flex items-center justify-center mx-auto mb-3 font-bold text-xl shadow-md text-white">
            SW
          </div>
          <h2 className="text-2xl font-bold tracking-tight">Stockwise</h2>
          <p className="text-xs text-cyan mt-1">Create Your Multi-User Business Account</p>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-8">
          <form onSubmit={handleRegister} className="space-y-4">
            <Input
              label="Full Name *"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Mahad Fahim"
              required
              autoFocus
            />

            <Input
              label="Business / Store Name *"
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="e.g. Stoke Gadget"
              required
            />

            <Input
              label="Email Address *"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@store.com"
              required
            />

            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                <option value="PKR">PKR (₨)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
                <option value="INR">INR (₹)</option>
                <option value="CAD">CAD (CA$)</option>
                <option value="AUD">AUD (AU$)</option>
                <option value="AED">AED</option>
                <option value="SAR">SAR</option>
              </Select>

              <Select
                label="Timezone"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
              >
                <option value="Asia/Karachi">Asia/Karachi (UTC+5)</option>
                <option value="Asia/Dubai">Asia/Dubai (UTC+4)</option>
                <option value="Asia/Kolkata">Asia/Kolkata (UTC+5:30)</option>
                <option value="Europe/London">Europe/London (GMT)</option>
                <option value="America/New_York">America/New_York (EST)</option>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Password *"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />

              <Input
                label="Confirm *"
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
            </div>

            {/* CREATE STORE SUBMIT BUTTON */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#167D8D] hover:bg-[#126370] text-white font-bold text-sm shadow-md transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#167D8D] disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Creating Account & Store...</span>
                ) : (
                  <>
                    <span>Create Store & Enter Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          <div className="mt-6 pt-4 border-t border-gray-100 text-center text-xs text-gray-500">
            Already registered?{' '}
            <Link to="/login" className="text-teal font-bold hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
