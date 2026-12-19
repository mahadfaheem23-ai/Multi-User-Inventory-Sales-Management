import React, { useState } from 'react';
import { Menu, Search, LogOut, User as UserIcon, Building, ShieldCheck, ChevronDown } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { useNavigate } from 'react-router-dom';

interface TopNavbarProps {
  isSidebarOpen?: boolean;
  onToggleSidebar: () => void;
  onOpenPos: () => void;
}

export const TopNavbar: React.FC<TopNavbarProps> = ({ isSidebarOpen = true, onToggleSidebar, onOpenPos }) => {
  const { currentUser, userProfile, activeBusiness, userRole, logout } = useAuth();
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    try {
      await logout();
      navigate('/login');
    } catch (e) {
      console.error('Logout error:', e);
    }
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 sticky top-0 z-30 px-4 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: Hamburger & Page Info */}
      <div className="flex items-center gap-3">
        {!isSidebarOpen && (
          <button
            onClick={onToggleSidebar}
            className="p-2 rounded-lg text-navy hover:bg-gray-100 transition-colors focus:outline-none focus:ring-2 focus:ring-teal/30"
            title="Open Navigation Menu"
            aria-label="Open navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="hidden sm:flex flex-col">
          <span className="text-sm font-bold text-navy leading-none">
            {activeBusiness?.name || 'Stock Management'}
          </span>
          <span className="text-[11px] text-gray-500 mt-1">
            {activeBusiness?.timezone || 'Asia/Karachi'} &bull; {activeBusiness?.currency || 'PKR'}
          </span>
        </div>
      </div>

      {/* Center: Search */}
      <div className="flex-1 max-w-md hidden md:block">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search products, SKU, sales invoices..."
            className="w-full h-9 pl-9 pr-4 bg-gray-50 border border-gray-200 rounded-lg text-xs text-navy placeholder:text-gray-400 focus:bg-white focus:border-teal focus:ring-2 focus:ring-teal/20 outline-none transition-all"
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                navigate(`/products?search=${(e.target as HTMLInputElement).value}`);
              }
            }}
          />
        </div>
      </div>

      {/* Right: Actions & User Menu */}
      <div className="flex items-center gap-3">
        {/* Quick POS Trigger */}
        {(userRole === 'owner' || userRole === 'admin' || userRole === 'staff') && (
          <button
            onClick={onOpenPos}
            className="hidden sm:inline-flex items-center justify-center px-3.5 h-8 rounded-lg bg-teal hover:bg-teal/90 text-white text-xs font-semibold transition-colors shadow-sm cursor-pointer"
          >
            Speed POS
          </button>
        )}

        {/* User Profile Menu */}
        <div className="relative">
          <button
            onClick={() => setProfileDropdownOpen((prev) => !prev)}
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-gray-100 transition-colors text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-full bg-navy text-white text-xs font-semibold flex items-center justify-center uppercase shadow-sm">
              {userProfile?.fullName?.charAt(0) || currentUser?.email?.charAt(0) || 'U'}
            </div>
            <div className="hidden md:flex flex-col">
              <span className="text-xs font-semibold text-navy leading-none">
                {userProfile?.fullName || currentUser?.displayName || 'Administrator'}
              </span>
              <span className="text-[10px] text-teal font-bold uppercase tracking-wider mt-0.5">
                {userRole || 'Owner'}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-gray-400 hidden md:block" />
          </button>

          {/* Profile Dropdown */}
          {profileDropdownOpen && (
            <div
              className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-gray-200 shadow-xl py-1.5 z-50 text-xs"
              onClick={() => setProfileDropdownOpen(false)}
            >
              <div className="px-3.5 py-2 border-b border-gray-100">
                <p className="font-semibold text-navy truncate">
                  {userProfile?.fullName || 'Administrator'}
                </p>
                <p className="text-[11px] text-gray-500 truncate font-mono">
                  {currentUser?.email || 'admin@stockwise.com'}
                </p>
                <div className="mt-1">
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-cyan-100 text-teal uppercase">
                    Role: {userRole || 'Owner'}
                  </span>
                </div>
              </div>

              {(userRole === 'owner' || userRole === 'admin') && (
                <button
                  onClick={() => navigate('/settings')}
                  className="w-full px-3.5 py-2 flex items-center gap-2 text-navy hover:bg-gray-50 text-left cursor-pointer"
                >
                  <Building className="w-3.5 h-3.5 text-teal" />
                  <span>Store Settings</span>
                </button>
              )}

              {(userRole === 'owner' || userRole === 'admin' || userRole === 'manager') && (
                <button
                  onClick={() => navigate('/team')}
                  className="w-full px-3.5 py-2 flex items-center gap-2 text-navy hover:bg-gray-50 text-left cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-teal" />
                  <span>Team & Permissions</span>
                </button>
              )}

              <button
                onClick={() => navigate('/profile')}
                className="w-full px-3.5 py-2 flex items-center gap-2 text-navy hover:bg-gray-50 text-left cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5 text-teal" />
                <span>Personal Profile</span>
              </button>

              <div className="border-t border-gray-100 my-1" />

              <button
                onClick={handleLogout}
                className="w-full px-3.5 py-2 flex items-center gap-2 text-rose-600 hover:bg-rose-50 text-left cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
