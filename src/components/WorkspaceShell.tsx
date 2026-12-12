import React, { useState } from 'react';
import {
  Activity,
  Building2,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { PortalView } from '../types/hospital';

interface WorkspaceShellProps {
  activeView: PortalView;
  onNavigate: (view: PortalView) => void;
  onQuickSchedule: () => void;
  children: React.ReactNode;
}

const VIEW_TITLES: Record<PortalView, string> = {
  dashboard: 'Overview Dashboard',
  patients: 'Patient Records',
  appointments: 'Appointments',
  doctors: 'Attending Physicians',
  departments: 'Departments & Beds',
  access: 'Staff Access & Roles',
};

export function WorkspaceShell({
  activeView,
  onNavigate,
  onQuickSchedule,
  children,
}: WorkspaceShellProps) {
  const {
    userProfile,
    firebaseUser,
    isActualAdmin,
    previewRole,
    setPreviewRole,
    effectiveRole,
    logout,
  } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isAdminView = effectiveRole === 'admin';

  const navItems: { id: PortalView; label: string; icon: React.ComponentType<{ className?: string }>; adminOnly?: boolean }[] = [
    { id: 'dashboard', label: isAdminView ? 'Admin Dashboard' : 'Staff Dashboard', icon: LayoutDashboard },
    { id: 'patients', label: 'Patient Records', icon: Users },
    { id: 'appointments', label: 'Appointments', icon: CalendarClock },
    { id: 'doctors', label: 'Doctors', icon: Stethoscope },
    { id: 'departments', label: 'Departments', icon: Building2 },
    { id: 'access', label: 'Access Control', icon: Shield, adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdminView);

  const handleSelectNav = (id: PortalView) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const handleSwitchPreview = (nextRole: 'admin' | 'staff') => {
    setPreviewRole(nextRole);
    if (nextRole === 'staff' && activeView === 'access') {
      onNavigate('dashboard');
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200">
      <div className="px-5 py-5 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <Activity className="w-5 h-5 text-teal-700 shrink-0" />
            <span className="font-display text-base font-bold text-slate-900 truncate">
              Cedarview Medical
            </span>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <p className="text-xs text-slate-500 mt-1.5">
          {isAdminView ? 'Administrator Workspace' : 'Clinical Staff Workspace'}
        </p>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {visibleNav.map((item) => {
          const Icon = item.icon;
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-teal-50 text-teal-800'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-teal-700' : 'text-slate-500'}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {isActualAdmin && (
        <div className="px-4 py-3 border-t border-slate-200 bg-slate-50">
          <p className="text-xs font-medium text-slate-700 mb-2">Role View Switcher</p>
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => handleSwitchPreview('admin')}
              className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                previewRole === 'admin'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => handleSwitchPreview('staff')}
              className={`px-2 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                previewRole === 'staff'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Staff View
            </button>
          </div>
        </div>
      )}

      <div className="p-4 border-t border-slate-200">
        <div className="mb-3 min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">
            {userProfile?.displayName || firebaseUser?.displayName || 'Portal User'}
          </p>
          <p className="text-xs text-slate-500 truncate">
            {userProfile?.jobTitle || (isAdminView ? 'Administrator' : 'Clinical Staff')} ·{' '}
            {userProfile?.assignedDepartmentId === 'all' || !userProfile?.assignedDepartmentId
              ? 'All Depts'
              : userProfile.assignedDepartmentId}
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full z-10">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>{isAdminView ? 'Administrator' : 'Clinical Staff'}</span>
                <span aria-hidden="true">/</span>
                <span className="text-slate-900 font-medium truncate">
                  {VIEW_TITLES[activeView]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onQuickSchedule}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Schedule Appointment
            </button>
          </div>
        </header>

        {isActualAdmin && previewRole === 'staff' && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-8 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900">
            <span>
              Previewing Staff Dashboard view — administrative tools and sensitive patient PII are hidden as they are for Staff accounts.
            </span>
            <button
              type="button"
              onClick={() => handleSwitchPreview('admin')}
              className="font-semibold underline hover:text-amber-950 cursor-pointer whitespace-nowrap"
            >
              Return to Admin View
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
