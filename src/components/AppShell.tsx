import { useState, type ReactNode } from 'react';
import {
  Activity,
  Building2,
  FlaskConical,
  LogOut,
  Menu,
  Moon,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import type { DemoSession } from './LoginScreen';

export interface SidebarNavItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: string;
}

interface AppShellProps {
  session: DemoSession;
  navItems: SidebarNavItem[];
  activeNavId: string;
  onSelectNav: (id: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSwitchRole: (role: 'employee' | 'organisation') => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function AppShell({
  session,
  navItems,
  activeNavId,
  onSelectNav,
  theme,
  onToggleTheme,
  onSwitchRole,
  onSignOut,
  children,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-2.5">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
              style={{
                background: 'linear-gradient(135deg, #0b2cb1, #1951fc, #3781fc)',
                boxShadow: '0 6px 16px rgba(25, 81, 252, 0.4)',
              }}
            >
              <Activity className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-sm font-semibold leading-tight">
                Unwritten Process
              </div>
              <div className="text-[11px] font-mono-data truncate max-w-[140px]" style={{ color: 'var(--text-muted)' }}>
                {session.orgName}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="lg:hidden p-1 rounded-lg"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="space-y-1" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const active = item.id === activeNavId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectNav(item.id);
                  setMobileOpen(false);
                }}
                className="w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-medium transition cursor-pointer"
                style={{
                  background: active
                    ? 'linear-gradient(135deg, #0b2cb1, #1951fc)'
                    : 'transparent',
                  color: active ? '#ffffff' : 'var(--text-secondary)',
                  boxShadow: active ? '0 8px 18px -6px rgba(25, 81, 252, 0.55)' : undefined,
                }}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.badge && (
                  <span
                    className="rounded-full px-2 py-0.5 text-[10px] font-mono-data"
                    style={{
                      background: active ? 'rgba(255,255,255,0.2)' : 'var(--bg-elevated)',
                      color: active ? '#ffffff' : 'var(--text-muted)',
                    }}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Demo Role Switch & Sign out */}
      <div className="space-y-2.5 pt-4" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        <div
          className="rounded-xl p-3 text-xs space-y-2"
          style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold truncate">{session.userName}</span>
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-mono-data capitalize"
              style={{ background: 'var(--blue-soft)', color: 'var(--azure-bright)' }}
            >
              {session.role}
            </span>
          </div>
          <div className="text-[10px] font-mono-data" style={{ color: 'var(--text-muted)' }}>
            Demo role switch, not real auth
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onSwitchRole('employee')}
              className="inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium cursor-pointer"
              style={{
                background: session.role === 'employee' ? '#1951fc' : 'var(--bg-surface)',
                color: session.role === 'employee' ? '#fff' : 'var(--text-secondary)',
              }}
            >
              <UserCheck className="h-3 w-3" />
              Employee
            </button>
            <button
              type="button"
              onClick={() => onSwitchRole('organisation')}
              className="inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium cursor-pointer"
              style={{
                background: session.role === 'organisation' ? '#1951fc' : 'var(--bg-surface)',
                color: session.role === 'organisation' ? '#fff' : 'var(--text-secondary)',
              }}
            >
              <Building2 className="h-3 w-3" />
              Org
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-medium cursor-pointer"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-primary)',
          }}
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside
        className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen"
        style={{
          background: 'var(--bg-surface)',
          borderRight: '1px solid var(--border-subtle)',
        }}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="w-68 h-full"
            style={{
              background: 'var(--bg-canvas)',
              borderRight: '1px solid var(--border-strong)',
            }}
          >
            {sidebarContent}
          </div>
          <button
            type="button"
            aria-label="Close menu backdrop"
            className="flex-1 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className="sticky top-0 z-30 flex items-center justify-between gap-3 px-4 py-3 sm:px-6 backdrop-blur-xl"
          style={{
            background: 'color-mix(in srgb, var(--bg-canvas) 82%, transparent)',
            borderBottom: '1px solid var(--border-subtle)',
          }}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-1.5"
              style={{ border: '1px solid var(--border-subtle)' }}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="text-xs font-mono-data" style={{ color: 'var(--text-muted)' }}>
              {session.orgName} &bull; {session.subRoleLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectNav('selftest')}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                background: activeNavId === 'selftest' ? '#1951fc' : 'var(--bg-surface)',
                color: activeNavId === 'selftest' ? '#ffffff' : 'var(--text-secondary)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>Self-Test</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium cursor-pointer"
              style={{
                background: 'var(--bg-surface)',
                border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
