import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  Layers,
  Boxes,
  ShoppingCart,
  Truck,
  RotateCcw,
  Users,
  Building2,
  Receipt,
  BarChart3,
  UserCog,
  Settings,
  X,
  PlusCircle,
  Activity,
  Sparkles,
  Scale,
  Tags,
  Compass,
  MessageSquare,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPos: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, onOpenPos }) => {
  const { activeBusiness, userRole, currentMember } = useAuth();
  const currentRole: UserRole = userRole || currentMember?.role || 'owner';

  const allNavItems = [
    { label: 'Overview', to: '/', icon: LayoutDashboard, roles: ['owner', 'admin', 'viewer'] },
    { label: 'Products', to: '/products', icon: Package, roles: ['owner', 'admin', 'manager', 'viewer'] },
    { label: 'Categories', to: '/categories', icon: Layers, roles: ['owner', 'admin', 'manager'] },
    { label: 'Inventory', to: '/inventory', icon: Boxes, roles: ['owner', 'admin', 'manager'] },
    { label: 'Sales', to: '/sales', icon: ShoppingCart, roles: ['owner', 'admin', 'manager', 'staff'] },
    { label: 'Purchases', to: '/purchases', icon: Truck, roles: ['owner', 'admin'] },
    { label: 'Returns', to: '/returns', icon: RotateCcw, roles: ['owner', 'admin', 'staff'] },
    { label: 'Customers', to: '/customers', icon: Users, roles: ['owner', 'admin', 'staff'] },
    { label: 'Suppliers', to: '/suppliers', icon: Building2, roles: ['owner', 'admin', 'manager'] },
    { label: 'Expenses', to: '/expenses', icon: Receipt, roles: ['owner', 'admin', 'manager'] },
    { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['owner', 'admin', 'manager'] },
    { label: 'AI Insights', to: '/ai-insights', icon: Sparkles, roles: ['owner', 'admin', 'manager'] },
    { label: 'Profit & Loss', to: '/profit-loss', icon: Scale, roles: ['owner', 'admin', 'manager'] },
    { label: 'Product Performance', to: '/product-performance', icon: Package, roles: ['owner', 'admin', 'manager'] },
    { label: 'Pricing & Discounts', to: '/pricing-discounts', icon: Tags, roles: ['owner', 'admin', 'manager'] },
    { label: 'Stock Forecast', to: '/stock-forecast', icon: Boxes, roles: ['owner', 'admin', 'manager'] },
    { label: 'Sales Strategy', to: '/sales-strategy', icon: Compass, roles: ['owner', 'admin', 'manager'] },
    { label: 'Ask AI', to: '/ask-ai', icon: MessageSquare, roles: ['owner', 'admin', 'manager'] },
    { label: 'Team Activity', to: '/activity', icon: Activity, roles: ['owner', 'admin', 'manager'] },
    { label: 'Team Members', to: '/team', icon: UserCog, roles: ['owner', 'admin', 'manager'] },
    { label: 'Settings', to: '/settings', icon: Settings, roles: ['owner', 'admin'] },
  ];

  const navItems = allNavItems.filter((item) => item.roles.includes(currentRole));
  const canUsePos = currentRole === 'owner' || currentRole === 'admin' || currentRole === 'staff';

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy/50 backdrop-blur-xs lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar Container */}
      <aside
        style={{ backgroundColor: '#071B2B' }}
        className={`fixed top-0 bottom-0 left-0 z-40 w-64 bg-navy text-white flex flex-col border-r border-[#152e42] shadow-2xl transition-transform duration-200 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              style={{ backgroundColor: '#167D8D' }}
              className="w-8 h-8 rounded-lg bg-teal flex items-center justify-center font-bold text-white text-sm shadow-sm"
            >
              SW
            </div>
            <div>
              <h1 className="font-bold text-sm tracking-wide text-white leading-none">Stockwise</h1>
              <span className="text-[10px] leading-none font-medium" style={{ color: '#B9E4E8' }}>Business Suite</span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-300 hover:text-white hover:bg-white/10 transition-colors"
            title="Close sidebar"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action: Quick POS Terminal Button */}
        {canUsePos && (
          <div className="p-3 border-b border-white/10">
            <button
              onClick={onOpenPos}
              style={{ backgroundColor: '#167D8D' }}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-teal hover:bg-teal/90 text-white font-semibold text-xs transition-colors shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Speed POS Terminal</span>
            </button>
          </div>
        )}

        {/* Navigation Items (13 items) */}
        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => {
                  if (window.innerWidth < 1024) onClose();
                }}
                style={({ isActive }) =>
                  isActive
                    ? { backgroundColor: '#167D8D', color: '#FFFFFF' }
                    : { color: '#E2E8F0' }
                }
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'shadow-sm font-semibold'
                      : 'hover:text-white hover:bg-white/10'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Footer Organization Card */}
        <div
          style={{ backgroundColor: '#051420' }}
          className="p-3 border-t border-white/10 text-xs shrink-0"
        >
          <div className="flex items-center gap-2">
            <div
              style={{ backgroundColor: '#167D8D', color: '#FFFFFF' }}
              className="w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs uppercase"
            >
              {activeBusiness?.name?.charAt(0) || 'S'}
            </div>
            <div className="overflow-hidden flex-1">
              <p className="font-semibold text-white truncate text-xs">
                {activeBusiness?.name || 'My Store'}
              </p>
              <p className="text-[10px] text-gray-400 truncate">
                {activeBusiness?.currency || 'PKR'} &bull; {activeBusiness?.timezone || 'Asia/Karachi'}
              </p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
};
