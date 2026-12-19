import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { authService } from '@/services/firebase/authService';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { ArrowLeft } from 'lucide-react';

export const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const { isFirebaseConfigured } = useAuth();
  const { error: toastError, success: toastSuccess } = useToast();

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      toastError('Please enter your email address.');
      return;
    }

    setIsLoading(true);
    try {
      if (!isFirebaseConfigured) {
        setSent(true);
        toastSuccess('Demo reset link generated. Check instructions on screen.');
        return;
      }
      await authService.sendPasswordReset(email);
      setSent(true);
      toastSuccess('Password reset link sent to your email.');
    } catch (err: any) {
      toastError(err.message || 'Failed to send password reset email.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-brand-bg flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-card border border-brand-border shadow-lg p-6 sm:p-8">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 text-xs text-brand-teal hover:underline mb-4 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Sign In</span>
        </Link>

        <h3 className="text-lg font-bold text-brand-navy mb-1">Reset Store Password</h3>
        <p className="text-xs text-brand-textMuted mb-5">
          Enter your registered email address to receive password reset instructions.
        </p>

        {sent ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-card text-emerald-900 text-xs">
            <p className="font-semibold mb-1">Reset Link Sent!</p>
            <p>Check your email inbox for instructions to reset your password.</p>
          </div>
        ) : (
          <form onSubmit={handleReset} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="name@store.com"
              required
              autoFocus
            />

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#167D8D] hover:bg-[#126370] text-white font-bold text-sm shadow-md transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#167D8D] disabled:opacity-50"
              >
                {isLoading ? <span>Sending Link...</span> : <span>Send Password Reset Link</span>}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
