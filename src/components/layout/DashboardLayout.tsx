import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopNavbar } from './TopNavbar';
import { PosModal } from '@/components/pos/PosModal';
import { useAuth } from '@/context/AuthContext';
import { Sparkles } from 'lucide-react';

export const DashboardLayout: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [posOpen, setPosOpen] = useState(false);
  const { isFirebaseConfigured } = useAuth();

  return (
    <div className="min-h-screen bg-surface flex">
      {/* Sidebar */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onOpenPos={() => setPosOpen(true)}
      />

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ease-in-out ${
          sidebarOpen ? 'lg:ml-64' : 'lg:ml-0'
        }`}
      >
        <TopNavbar
          isSidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
          onOpenPos={() => setPosOpen(true)}
        />

        {/* Demo Mode / Firebase status helper banner */}
        {!isFirebaseConfigured && (
          <div className="bg-teal/10 border-b border-teal/20 px-4 py-2 flex items-center justify-between gap-3 text-xs text-navy">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-teal shrink-0" />
              <span>
                <strong>Interactive Demo Mode:</strong> Running with live in-browser storage. To connect your cloud database, provide Firebase keys in <code className="bg-white/80 px-1 py-0.5 rounded font-mono border border-teal/30">.env</code>.
              </span>
            </div>
            <a
              href="https://console.firebase.google.com"
              target="_blank"
              rel="noreferrer"
              className="text-teal font-semibold hover:underline shrink-0"
            >
              Firebase Console &rarr;
            </a>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {children || <Outlet />}
        </main>
      </div>

      {/* Speed POS Terminal Dialog */}
      <PosModal isOpen={posOpen} onClose={() => setPosOpen(false)} />
    </div>
  );
};
