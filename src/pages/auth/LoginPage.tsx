import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { useToast } from '@/context/ToastContext';
import { authService } from '@/services/firebase/authService';
import { Input } from '@/components/ui/Input';
import { Eye, EyeOff, Sparkles, ArrowRight } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const { isFirebaseConfigured, reloadUserAndBusiness, loginUser, loginDemoUser } = useAuth();
  const { error: toastError, success: toastSuccess } = useToast();
  const navigate = useNavigate();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toastError('Please fill in both email and password.');
      return;
    }

    setIsLoading(true);
    try {
      if (!isFirebaseConfigured) {
        loginUser(email, password);
        toastSuccess('Signed in successfully!');
        navigate('/');
        return;
      }

      await authService.login(email, password);
      await reloadUserAndBusiness();
      toastSuccess('Signed in successfully!');
      navigate('/');
    } catch (err: any) {
      toastError(err.message || 'Failed to sign in. Please verify your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoSignIn = () => {
    loginDemoUser();
    toastSuccess('Signed into Demo Store with full administrative access!');
    navigate('/');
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
          <p className="text-xs text-cyan mt-1">Multi-User Inventory & Sales Management</p>
        </div>

        {/* Form Body */}
        <div className="p-6 sm:p-8">
          {/* Quick Demo Access Mode Banner if .env is missing real credentials */}
          {!isFirebaseConfigured && (
            <div className="mb-6 p-4 bg-teal/10 border border-teal/30 rounded-xl text-center">
              <div className="flex items-center justify-center gap-1.5 text-teal font-bold text-sm mb-1">
                <Sparkles className="w-4 h-4 text-teal" />
                <span>Instant Demo Access</span>
              </div>
              <p className="text-xs text-gray-600 mb-3">
                Experience the complete Stockwise platform with preloaded products, inventory valuation, and sales analytics.
              </p>
              <button
                type="button"
                onClick={handleDemoSignIn}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#167D8D] hover:bg-[#126370] text-white font-bold text-xs shadow transition-all cursor-pointer"
              >
                <span>Launch Demo Store (One-Click)</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="mb-5">
            <h3 className="text-base font-bold text-navy">Sign In to Your Account</h3>
            <p className="text-xs text-gray-500 mt-0.5">
              Enter your authorized email and password.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@stockwise.com"
              required
              autoFocus
            />

            <div className="relative">
              <Input
                label="Password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-8 text-gray-400 hover:text-navy"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-gray-600">
                <input
                  type="checkbox"
                  className="rounded border-gray-300 text-teal focus:ring-teal"
                  defaultChecked
                />
                <span>Remember me</span>
              </label>
              <Link to="/forgot-password" className="text-teal font-medium hover:underline">
                Forgot password?
              </Link>
            </div>

            {/* SIGN IN SUBMIT BUTTON */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#167D8D] hover:bg-[#126370] text-white font-bold text-sm shadow-md transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#167D8D] disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Signing In...</span>
                ) : (
                  <>
                    <span>Sign In to Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Quick Registration Helper */}
          <div className="mt-6 pt-5 border-t border-gray-100 text-center">
            <p className="text-xs text-gray-500">
              Need to register a new business?{' '}
              <Link to="/register" className="text-teal font-bold hover:underline">
                Create New Store
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
