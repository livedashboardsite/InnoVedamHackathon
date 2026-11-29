import { useState, type ReactNode } from 'react';
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ROLE_LABELS } from '../../types/auth';
import { LumenLogo } from '../common/LumenLogo';

export interface NavSectionItem {
  id: string;
  label: string;
  icon: LucideIcon;
}

interface DashboardShellProps {
  sections: NavSectionItem[];
  activeSectionId: string;
  onSelectSection: (id: string) => void;
  workspaceBadge: string;
  children: ReactNode;
}

export function DashboardShell({
  sections,
  activeSectionId,
  onSelectSection,
  workspaceBadge,
  children,
}: DashboardShellProps) {
  const { user, organization, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const activeSection = sections.find((s) => s.id === activeSectionId) || sections[0];

  const renderSidebar = (isMobile = false) => (
    <div className="glass-sidebar flex h-full flex-col text-slate-900">
      <div className="flex items-center justify-between px-3 py-4 border-b border-slate-200/80">
        {!collapsed || isMobile ? (
          <LumenLogo size="md" showTagline />
        ) : (
          <div className="w-full flex items-center justify-center">
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="cursor-pointer group flex items-center justify-center"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <LumenLogo size="sm" iconOnly />
            </button>
          </div>
        )}
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-900/[0.05] hover:text-slate-900 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        ) : !collapsed ? (
          <button
            type="button"
            onClick={() => setCollapsed(true)}
            className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-900/[0.05] hover:text-slate-900 cursor-pointer"
            title="Collapse sidebar"
            aria-label="Collapse sidebar"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      {organization && (!collapsed || isMobile) && (
        <div className="mx-3 mt-4 rounded-xl border border-slate-200/80 bg-white/75 px-3.5 py-2.5 shadow-2xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 truncate">
            <Building2 className="h-3.5 w-3.5 text-[#2563EB] shrink-0" />
            <span className="truncate">{organization.name}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500 truncate">
            {organization.industry} &bull; {organization.size}
          </div>
        </div>
      )}

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1" aria-label="Workspace sections">
        {sections.map((item) => {
          const Icon = item.icon;
          const isActive = item.id === activeSection.id;
          return (
            <button
              key={item.id}
              type="button"
              title={collapsed && !isMobile ? item.label : undefined}
              onClick={() => {
                onSelectSection(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition cursor-pointer ${
                isActive
                  ? 'bg-blue-50 text-[#1D4ED8] border border-blue-200/90 shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-900/[0.04] hover:text-slate-900 border border-transparent'
              }`}
            >
              <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-[#2563EB]' : ''}`} />
              {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
            </button>
          );
        })}
      </nav>

      {user && (
        <div className="border-t border-slate-200/80 p-3 space-y-2.5">
          {(!collapsed || isMobile) && (
            <div className="px-2">
              <div className="text-xs font-semibold text-slate-900 truncate">
                {user.full_name}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {user.email}
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/80 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            {(!collapsed || isMobile) && <span>Sign out</span>}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="lumen-dark-workspace min-h-screen bg-[#F8FAFC] text-slate-900 flex relative">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 ${
          collapsed ? 'w-20' : 'w-68'
        }`}
      >
        <div className="relative h-full">
          {renderSidebar(false)}

          {/* Dedicated Expand Button on right edge when collapsed */}
          {collapsed && (
            <button
              type="button"
              onClick={() => setCollapsed(false)}
              className="absolute -right-3 top-6 z-20 flex h-6 w-6 items-center justify-center rounded-full border border-slate-300/80 bg-white shadow-md text-slate-600 hover:text-blue-600 hover:border-blue-400 hover:scale-110 transition cursor-pointer"
              title="Expand sidebar"
              aria-label="Expand sidebar"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/35 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[82vw] h-full">
            {renderSidebar(true)}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="glass-navbar sticky top-0 z-30 px-4 py-3.5 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden glass-btn rounded-lg p-2 text-slate-700 cursor-pointer"
                aria-label="Open navigation"
              >
                <Menu className="h-4.5 w-4.5" />
              </button>
              <div>
                <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                  {activeSection.label}
                </h1>
                <p className="text-xs text-slate-500">
                  {workspaceBadge} &bull; {user ? ROLE_LABELS[user.role] : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                {user ? ROLE_LABELS[user.role] : 'Authenticated'}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Lumen Live
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
