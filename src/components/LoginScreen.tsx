import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  ShieldCheck,
  Sun,
  UserCheck,
  UserPlus,
} from 'lucide-react';

export interface DemoSession {
  role: 'employee' | 'organisation';
  subRoleLabel: string;
  userName: string;
  orgName: string;
}

interface LoginScreenProps {
  onLogin: (session: DemoSession) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

type AuthTab = 'signin' | 'create' | 'join';

export function LoginScreen({ onLogin, theme, onToggleTheme }: LoginScreenProps) {
  const prefersReduced = useReducedMotion();
  const [tab, setTab] = useState<AuthTab>('signin');
  const [showPw, setShowPw] = useState(false);

  // Sign In state
  const [email, setEmail] = useState('vedika@company.com');
  const [password, setPassword] = useState('demo-pass-2026');
  const [selectedRole, setSelectedRole] = useState<'employee' | 'organisation'>('organisation');
  const [subRole, setSubRole] = useState<string>('Admin / Operations');

  // Create Org state
  const [createName, setCreateName] = useState('Alex Morgan');
  const [createEmail, setCreateEmail] = useState('alex@company.com');
  const [orgName, setOrgName] = useState('Acme Global Operations');
  const [industry, setIndustry] = useState('Technology & SaaS');
  const [orgSize, setOrgSize] = useState('51-200 employees');

  // Join Org state
  const [inviteCode, setInviteCode] = useState('INV-A4K9-P7M2');
  const [joinName, setJoinName] = useState('Priya Nair');
  const [joinEmail, setJoinEmail] = useState('priya@company.com');
  const [joinRole, setJoinRole] = useState<'employee' | 'organisation'>('employee');

  const handleSignInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const display = email.split('@')[0] || 'Demo User';
    onLogin({
      role: selectedRole,
      subRoleLabel: subRole,
      userName: display.charAt(0).toUpperCase() + display.slice(1),
      orgName: orgName || 'Acme Global Operations',
    });
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLogin({
      role: 'organisation',
      subRoleLabel: `Org Admin • ${industry} (${orgSize})`,
      userName: createName || 'Alex Morgan',
      orgName: orgName || 'Acme Global Operations',
    });
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onLogin({
      role: joinRole,
      subRoleLabel: joinRole === 'employee' ? 'Employee' : 'Department Manager',
      userName: joinName || 'Priya Nair',
      orgName: `Org (${inviteCode || 'INV-DEMO'})`,
    });
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12">
      {/* Left Brand & Value Panel (Obsidian -> Sapphire -> Cobalt) */}
      <div
        className="relative lg:col-span-5 flex flex-col justify-between p-7 sm:p-10 lg:p-12 overflow-hidden"
        style={{
          background:
            theme === 'dark'
              ? 'linear-gradient(155deg, #02050d 0%, #03195b 52%, #0b2cb1 100%)'
              : 'linear-gradient(155deg, #f5f9ff 0%, #e4f0ff 55%, #cbe7fd 100%)',
          borderRight: '1px solid var(--border-subtle)',
        }}
      >
        {/* Subtle animated glow orb */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full opacity-45 blur-3xl"
          style={{ background: '#1951fc' }}
          animate={prefersReduced ? undefined : { scale: [1, 1.15, 1], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
        />

        {/* Brand Header */}
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl text-white font-bold"
              style={{
                background: 'linear-gradient(135deg, #0b2cb1, #1951fc, #3781fc)',
                boxShadow: '0 8px 20px rgba(25, 81, 252, 0.45)',
              }}
            >
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-lg font-semibold leading-tight">
                Unwritten Process
              </div>
              <div className="text-xs font-mono-data" style={{ color: 'var(--azure-bright)' }}>
                Operational Process Intelligence
              </div>
            </div>
          </div>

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

        {/* Left Main Copy + 2 Feature Cards */}
        <div className="relative z-10 my-10 space-y-6 max-w-md">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-mono-data"
            style={{
              background: 'var(--blue-soft)',
              color: 'var(--azure-bright)',
              border: '1px solid var(--border-strong)',
            }}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Client-Side Process Intelligence &bull; SheetJS
          </span>

          <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-[1.12] tracking-tight">
            Discover how your organization{' '}
            <span className="cobalt-gradient-text">actually operates.</span>
          </h1>

          <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            Reconstruct shuffled workflows from Excel logs, pinpoint queue bottlenecks, and map
            dependency blast radius across departments.
          </p>

          <div className="space-y-3 pt-1">
            <div className="cobalt-glass-card rounded-2xl p-4 flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ background: 'var(--blue-soft)', color: 'var(--azure-bright)' }}
              >
                <Activity className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">Workflow &amp; Deviation Discovery</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Separate harmful compliance gaps from approved fast paths (P1–P5).
                </div>
              </div>
            </div>

            <div className="cobalt-glass-card rounded-2xl p-4 flex items-start gap-3">
              <div
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                style={{ background: 'var(--blue-soft)', color: 'var(--azure-bright)' }}
              >
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold">Role-Based Workspaces &amp; Blast Radius</div>
                <div className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Dedicated Employee stepper and Organisation Intelligence + Before It Breaks (R1–R5).
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Left Footer */}
        <div
          className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-data"
          style={{ color: 'var(--text-muted)' }}
        >
          <span>Unwritten Process &bull; 100% Client-Side</span>
          <span>SheetJS + React + Framer Motion</span>
        </div>
      </div>

      {/* Right Workspace Entry Panel (Sign In / Create Org / Join Org) */}
      <div className="lg:col-span-7 flex flex-col items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md space-y-5">
          {/* Segmented Auth Tabs */}
          <div
            className="grid grid-cols-3 rounded-2xl p-1"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
            }}
            role="tablist"
          >
            {(
              [
                { id: 'signin', label: 'Sign In' },
                { id: 'create', label: 'Create Org' },
                { id: 'join', label: 'Join Org' },
              ] as const
            ).map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(item.id)}
                  className="relative rounded-xl py-2 text-xs font-semibold cursor-pointer"
                  style={{ color: active ? '#ffffff' : 'var(--text-secondary)' }}
                >
                  {active && (
                    <motion.span
                      layoutId="auth-mode-pill"
                      transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                      className="absolute inset-0 rounded-xl"
                      style={{
                        background: 'linear-gradient(135deg, #0b2cb1, #1951fc, #3781fc)',
                        boxShadow: '0 4px 14px rgba(25, 81, 252, 0.4)',
                      }}
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Auth Card */}
          <AnimatePresence mode="wait">
            {tab === 'signin' && (
              <motion.form
                key="signin"
                onSubmit={handleSignInSubmit}
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="cobalt-glass-card rounded-3xl p-6 sm:p-7 space-y-5"
              >
                <div>
                  <h2 className="font-display text-2xl font-semibold">Sign in to your workspace</h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Pick a demo role below to open your tailored dashboard.
                  </p>
                </div>

                {/* Role Switch Cards (Employee & Organisation) */}
                <div>
                  <div className="text-xs font-mono-data mb-2" style={{ color: 'var(--text-muted)' }}>
                    Choose Role
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRole('employee');
                        setSubRole('Employee');
                      }}
                      className="text-left rounded-2xl p-3 transition cursor-pointer"
                      style={{
                        background: selectedRole === 'employee' ? 'var(--blue-soft)' : 'var(--bg-elevated)',
                        border: `1.5px solid ${selectedRole === 'employee' ? '#1951fc' : 'var(--border-subtle)'}`,
                      }}
                    >
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <UserCheck className="h-4 w-4 text-[#3781fc]" />
                        <span>Employee</span>
                      </div>
                      <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                        Case stepper &amp; requests
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedRole('organisation');
                        setSubRole('Admin / Operations');
                      }}
                      className="text-left rounded-2xl p-3 transition cursor-pointer"
                      style={{
                        background: selectedRole === 'organisation' ? 'var(--blue-soft)' : 'var(--bg-elevated)',
                        border: `1.5px solid ${selectedRole === 'organisation' ? '#1951fc' : 'var(--border-subtle)'}`,
                      }}
                    >
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <Building2 className="h-4 w-4 text-[#3781fc]" />
                        <span>Organisation</span>
                      </div>
                      <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                        4 Depts &amp; Blast Radius
                      </div>
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label htmlFor="signin-email" className="block text-xs font-medium mb-1">
                      Work email
                    </label>
                    <input
                      id="signin-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full rounded-xl px-3.5 py-2.5 text-sm"
                      style={{
                        background: 'var(--bg-canvas)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--text-primary)',
                      }}
                    />
                  </div>

                  <div>
                    <label htmlFor="signin-pw" className="block text-xs font-medium mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        id="signin-pw"
                        type={showPw ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-xl px-3.5 py-2.5 pr-10 text-sm"
                        style={{
                          background: 'var(--bg-canvas)',
                          border: '1px solid var(--border-strong)',
                          color: 'var(--text-primary)',
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((s) => !s)}
                        aria-label={showPw ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-2.5 cursor-pointer"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="cobalt-pill-btn w-full rounded-xl py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Enter {selectedRole === 'employee' ? 'Employee' : 'Organisation'} Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <div className="text-center text-xs space-y-1 pt-1" style={{ color: 'var(--text-secondary)' }}>
                  <div>
                    New organization?{' '}
                    <button type="button" onClick={() => setTab('create')} className="font-semibold underline cursor-pointer" style={{ color: 'var(--azure-bright)' }}>
                      Create an organization &rarr;
                    </button>
                  </div>
                  <div>
                    Have an invitation code?{' '}
                    <button type="button" onClick={() => setTab('join')} className="font-semibold underline cursor-pointer" style={{ color: 'var(--ice-glow)' }}>
                      Join existing organization
                    </button>
                  </div>
                </div>
              </motion.form>
            )}

            {tab === 'create' && (
              <motion.form
                key="create"
                onSubmit={handleCreateSubmit}
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="cobalt-glass-card rounded-3xl p-6 sm:p-7 space-y-4"
              >
                <div>
                  <h2 className="font-display text-2xl font-semibold">Create your organization</h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Set up a client-side demo workspace as Organization Admin.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Full name</label>
                    <input
                      type="text"
                      value={createName}
                      onChange={(e) => setCreateName(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-sm"
                      style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Work email</label>
                    <input
                      type="email"
                      value={createEmail}
                      onChange={(e) => setCreateEmail(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-sm"
                      style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Organization name</label>
                  <input
                    type="text"
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    className="w-full rounded-xl px-3 py-2 text-sm"
                    style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Industry</label>
                    <select
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-sm"
                      style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    >
                      <option>Technology &amp; SaaS</option>
                      <option>Financial Services</option>
                      <option>Enterprise Operations</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Organization size</label>
                    <select
                      value={orgSize}
                      onChange={(e) => setOrgSize(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-sm"
                      style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    >
                      <option>51-200 employees</option>
                      <option>201-1,000 employees</option>
                      <option>1,000+ employees</option>
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  className="cobalt-pill-btn w-full rounded-xl py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Building2 className="h-4 w-4" />
                  <span>Create Organization &amp; Continue</span>
                </button>
              </motion.form>
            )}

            {tab === 'join' && (
              <motion.form
                key="join"
                onSubmit={handleJoinSubmit}
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                transition={{ duration: 0.22 }}
                className="cobalt-glass-card rounded-3xl p-6 sm:p-7 space-y-4"
              >
                <div>
                  <h2 className="font-display text-2xl font-semibold">Join an organization</h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Enter a demo invitation code and pick your workspace view.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Organization invitation code</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 pl-9 font-mono-data text-sm"
                      style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    />
                    <KeyRound className="h-4 w-4 absolute left-3 top-2.5" style={{ color: 'var(--text-muted)' }} />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium mb-1">Full name</label>
                    <input
                      type="text"
                      value={joinName}
                      onChange={(e) => setJoinName(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-sm"
                      style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Work email</label>
                    <input
                      type="email"
                      value={joinEmail}
                      onChange={(e) => setJoinEmail(e.target.value)}
                      className="w-full rounded-xl px-3 py-2 text-sm"
                      style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1">Workspace Role</label>
                  <select
                    value={joinRole}
                    onChange={(e) => setJoinRole(e.target.value as 'employee' | 'organisation')}
                    className="w-full rounded-xl px-3 py-2 text-sm"
                    style={{ background: 'var(--bg-canvas)', border: '1px solid var(--border-strong)', color: 'var(--text-primary)' }}
                  >
                    <option value="employee">Employee (Case Stepper &amp; Requests)</option>
                    <option value="organisation">Organisation Manager (Process &amp; Graph)</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="cobalt-pill-btn w-full rounded-xl py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserPlus className="h-4 w-4" />
                  <span>Join Organization</span>
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <p className="text-center font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
            Demo role switch, not real authentication.
          </p>
        </div>
      </div>
    </div>
  );
}
