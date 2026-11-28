import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Activity, GitBranch, Lock, ShieldCheck } from 'lucide-react';

interface AuthLayoutProps {
  title: string;
  subtitle: string;
  activeTab?: 'login' | 'create' | 'join';
  children: ReactNode;
}

export function AuthLayout({
  title,
  subtitle,
  activeTab,
  children,
}: AuthLayoutProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Left Enterprise Brand Panel */}
      <aside className="lg:w-[42%] xl:w-[38%] bg-white border-b lg:border-b-0 lg:border-r border-slate-200 px-6 py-8 sm:px-10 lg:py-12 flex flex-col justify-between">
        <div>
          <Link to="/login" className="inline-flex items-center gap-3 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-700 text-white shadow-sm">
              <GitBranch className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-lg font-bold tracking-tight text-slate-900">
                InnoVedam
              </div>
              <div className="text-xs font-medium text-violet-700">
                The Unwritten Process
              </div>
            </div>
          </Link>

          <div className="mt-10 max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 border border-violet-200 px-3 py-1 text-xs font-semibold text-violet-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              AI-Powered Process Intelligence
            </span>
            <h1 className="mt-4 font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              Discover how your organization actually operates.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              Reconstruct real operational workflows, pinpoint queue bottlenecks,
              and govern deviations across HR, IT, and enterprise operations with
              role-isolated visibility.
            </p>
          </div>

          <div className="mt-8 space-y-4 max-w-md hidden lg:block">
            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <Activity className="h-5 w-5 text-violet-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Workflow &amp; Deviation Discovery
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Separate harmful compliance gaps from approved fast paths.
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <Lock className="h-5 w-5 text-violet-700 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-semibold text-slate-900">
                  Tenant-Isolated RBAC
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  Dedicated workspaces for Employees, HR Managers, IT Managers,
                  and Organization Admins.
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 hidden lg:flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 pt-5">
          <span>InnoVedam 2026 &bull; Enterprise Platform</span>
          <span>JWT + bcrypt + MongoDB</span>
        </div>
      </aside>

      {/* Right Auth Card Area */}
      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          {activeTab && (
            <div className="mb-6 grid grid-cols-3 rounded-xl bg-slate-200/70 p-1 text-xs font-semibold">
              <Link
                to="/login"
                className={`rounded-lg py-2 text-center transition ${
                  activeTab === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/signup/create-organization"
                className={`rounded-lg py-2 text-center transition ${
                  activeTab === 'create'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Create Org
              </Link>
              <Link
                to="/signup/join-organization"
                className={`rounded-lg py-2 text-center transition ${
                  activeTab === 'join'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Join Org
              </Link>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">{subtitle}</p>
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
