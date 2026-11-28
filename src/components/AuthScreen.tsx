import { useState } from 'react';
import { motion, useReducedMotion, AnimatePresence } from 'framer-motion';
import {
  Eye,
  EyeOff,
  LogIn,
  Building2,
  Users,
  CheckCircle,
  Search,
  Shield,
  GitBranch,
} from 'lucide-react';

type AuthTab = 'signin' | 'create-org' | 'join-org';

interface AuthScreenProps {
  onAuthenticated: (user: {
    name: string;
    email: string;
    orgName: string;
    role?: string;
  }) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

const INDUSTRIES = [
  'Technology & SaaS',
  'Financial Services',
  'Healthcare',
  'Manufacturing',
  'Retail & E-commerce',
  'Education',
  'Government',
  'Other',
];

const ORG_SIZES = [
  '1-10 employees',
  '11-50 employees',
  '51-200 employees',
  '201-1000 employees',
  '1000+ employees',
];

/* ───── Reusable styled input ───── */
function FormInput({
  label,
  placeholder,
  type = 'text',
  value,
  onChange,
  required = true,
  hint,
}: {
  label: string;
  placeholder: string;
  type?: string;
  value: string;
  onChange: (v: string) => void;
  required?: boolean;
  hint?: string;
}) {
  const [showPw, setShowPw] = useState(false);
  const isPw = type === 'password';

  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
        {label} {required && <span style={{ color: 'var(--cobalt-electric)' }}>*</span>}
      </label>
      <div className="relative">
        <input
          type={isPw && showPw ? 'text' : type}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full rounded-xl px-4 py-3 text-sm outline-none transition-shadow focus:ring-2"
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            color: 'var(--text-primary)',
            boxShadow: 'none',
          }}
        />
        {isPw && (
          <button
            type="button"
            onClick={() => setShowPw((s) => !s)}
            className="absolute right-3 top-1/2 -translate-y-1/2 cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {hint && (
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {hint}
        </p>
      )}
    </div>
  );
}

function FormSelect({
  label,
  value,
  onChange,
  options,
  required = true,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  required?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
        {label} {required && <span style={{ color: 'var(--cobalt-electric)' }}>*</span>}
      </label>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl px-4 py-3 text-sm outline-none cursor-pointer"
        style={{
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </div>
  );
}

/* ───── Sign In Form ───── */
function SignInForm({ onSubmit }: { onSubmit: (email: string) => void }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(false);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
          Sign in to your workspace
        </h2>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Enter your work credentials to access your role-specific dashboard.
        </p>
      </div>

      <FormInput label="Work email" placeholder="name@company.com" type="email" value={email} onChange={setEmail} />
      <FormInput label="Password" placeholder="Enter your password" type="password" value={password} onChange={setPassword} />

      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 text-sm cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="rounded"
            style={{ accentColor: 'var(--cobalt-electric)' }}
          />
          Remember me
        </label>
        <button type="button" className="text-sm font-medium cursor-pointer" style={{ color: 'var(--cobalt-electric)' }}>
          Forgot password?
        </button>
      </div>

      <button
        type="button"
        onClick={() => onSubmit(email || 'demo@company.com')}
        className="cobalt-pill-btn w-full flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold cursor-pointer"
      >
        <LogIn className="h-4 w-4" />
        Login
      </button>

      <div className="text-center space-y-1">
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          New organization?{' '}
          <span className="font-medium cursor-pointer" style={{ color: 'var(--cobalt-electric)' }}>
            Create an organization →
          </span>
        </p>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Have an invitation code?{' '}
          <span className="font-medium cursor-pointer" style={{ color: 'var(--cobalt-electric)' }}>
            Join existing organization
          </span>
        </p>
      </div>
    </div>
  );
}

/* ───── Create Org Form ───── */
function CreateOrgForm({ onSubmit }: { onSubmit: (name: string, email: string, orgName: string) => void }) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [orgName, setOrgName] = useState('');
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [orgSize, setOrgSize] = useState(ORG_SIZES[2]);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
          Create your organization
        </h2>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Set up a tenant workspace and register as its Organization Admin.
        </p>
      </div>

      <div
        className="flex items-center gap-2 rounded-xl px-4 py-3 text-sm"
        style={{
          background: 'var(--blue-soft)',
          border: '1px solid var(--border-subtle)',
          color: 'var(--cobalt-electric)',
        }}
      >
        <CheckCircle className="h-4 w-4 shrink-0" />
        The founding user is automatically provisioned as Organization Admin.
      </div>

      <FormInput label="Full name" placeholder="Alex Morgan" value={fullName} onChange={setFullName} />
      <FormInput label="Work email" placeholder="alex@company.com" type="email" value={email} onChange={setEmail} />

      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Password" placeholder="Create password" type="password" value={password} onChange={setPassword} hint="Min 8 chars, letters & numbers" />
        <FormInput label="Confirm password" placeholder="Repeat password" type="password" value={confirmPw} onChange={setConfirmPw} />
      </div>

      <FormInput label="Organization name" placeholder="Acme Global Operations" value={orgName} onChange={setOrgName} />

      <div className="grid grid-cols-2 gap-3">
        <FormSelect label="Industry" value={industry} onChange={setIndustry} options={INDUSTRIES} />
        <FormSelect label="Organization size" value={orgSize} onChange={setOrgSize} options={ORG_SIZES} />
      </div>

      <button
        type="button"
        onClick={() => onSubmit(fullName || 'Alex Morgan', email || 'alex@company.com', orgName || 'Acme Global Operations')}
        className="cobalt-pill-btn w-full flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold cursor-pointer"
      >
        <Building2 className="h-4 w-4" />
        Create Organization & Continue
      </button>

      <p className="text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Already have an account?{' '}
        <span className="font-medium cursor-pointer" style={{ color: 'var(--cobalt-electric)' }}>
          Sign in
        </span>
      </p>
    </div>
  );
}

/* ───── Join Org Form ───── */
function JoinOrgForm({ onSubmit }: { onSubmit: (name: string, email: string) => void }) {
  const [invCode, setInvCode] = useState('');
  const [verified, setVerified] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPw, setConfirmPw] = useState('');

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-2xl font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>
          Join an organization
        </h2>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Use an administrator-issued invitation code. Your role is assigned by the invitation.
        </p>
      </div>

      <div className="space-y-1.5">
        <label className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
          Organization invitation code <span style={{ color: 'var(--cobalt-electric)' }}>*</span>
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="INV-XXXX-XXXX"
            value={invCode}
            onChange={(e) => { setInvCode(e.target.value); setVerified(false); }}
            className="flex-1 rounded-xl px-4 py-3 text-sm font-mono-data outline-none"
            style={{
              background: 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          <button
            type="button"
            onClick={() => setVerified(true)}
            className="rounded-xl px-4 py-3 text-sm font-medium cursor-pointer flex items-center gap-1.5"
            style={{
              background: verified ? 'var(--emerald-soft)' : 'var(--bg-elevated)',
              border: '1px solid var(--border-subtle)',
              color: verified ? 'var(--emerald)' : 'var(--text-secondary)',
            }}
          >
            <Search className="h-3.5 w-3.5" />
            {verified ? 'Verified' : 'Verify'}
          </button>
        </div>
        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
          Example: INV-A4K9-P7M2 (issued by your Organization Admin)
        </p>
      </div>

      <FormInput label="Full name" placeholder="Priya Nair" value={fullName} onChange={setFullName} />
      <FormInput label="Work email" placeholder="priya@company.com" type="email" value={email} onChange={setEmail} />

      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Password" placeholder="Create password" type="password" value={password} onChange={setPassword} hint="Min 8 chars, letters & numbers" />
        <FormInput label="Confirm password" placeholder="Repeat password" type="password" value={confirmPw} onChange={setConfirmPw} />
      </div>

      <button
        type="button"
        onClick={() => onSubmit(fullName || 'Priya Nair', email || 'priya@company.com')}
        className="cobalt-pill-btn w-full flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold cursor-pointer"
      >
        <Users className="h-4 w-4" />
        Join Organization
      </button>

      <p className="text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        Already registered?{' '}
        <span className="font-medium cursor-pointer" style={{ color: 'var(--cobalt-electric)' }}>
          Sign in
        </span>
      </p>
    </div>
  );
}

/* ───── Main AuthScreen ───── */
export function AuthScreen({ onAuthenticated, theme: _theme, onToggleTheme: _onToggleTheme }: AuthScreenProps) {
  const prefersReduced = useReducedMotion();
  const [activeTab, setActiveTab] = useState<AuthTab>('signin');

  const tabs: { key: AuthTab; label: string }[] = [
    { key: 'signin', label: 'Sign In' },
    { key: 'create-org', label: 'Create Org' },
    { key: 'join-org', label: 'Join Org' },
  ];

  const handleSignIn = (email: string) => {
    onAuthenticated({ name: 'Demo User', email, orgName: 'InnoVedam' });
  };

  const handleCreateOrg = (name: string, email: string, orgName: string) => {
    onAuthenticated({ name, email, orgName, role: 'admin' });
  };

  const handleJoinOrg = (name: string, email: string) => {
    onAuthenticated({ name, email, orgName: 'InnoVedam' });
  };

  return (
    <div className="relative min-h-screen flex flex-col">
      {/* Ambient glow */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none fixed -inset-32 opacity-40 z-0"
        style={{
          background:
            'radial-gradient(circle at 20% 30%, rgba(25, 81, 252, 0.3), transparent 50%), radial-gradient(circle at 80% 60%, rgba(55, 129, 252, 0.2), transparent 50%)',
        }}
        animate={prefersReduced ? undefined : { x: [0, 20, -15, 0], y: [0, -15, 10, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className="relative z-10 flex-1 flex items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-5xl grid lg:grid-cols-2 gap-8 lg:gap-12 items-center">
          {/* Left Panel — Branding */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="space-y-8"
          >
            <div className="flex items-center gap-3">
              <div
                className="h-10 w-10 rounded-xl flex items-center justify-center"
                style={{
                  background: 'linear-gradient(135deg, #0b2cb1, #1951fc)',
                  boxShadow: '0 0 20px rgba(25, 81, 252, 0.4)',
                }}
              >
                <span className="text-white font-display font-bold text-lg">IV</span>
              </div>
              <div>
                <span className="font-display text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
                  InnoVedam
                </span>
                <span className="block text-xs font-medium" style={{ color: 'var(--cobalt-electric)' }}>
                  The Unwritten Process
                </span>
              </div>
            </div>

            <span
              className="inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-xs font-medium"
              style={{
                background: 'var(--blue-soft)',
                color: 'var(--cobalt-electric)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <CheckCircle className="h-3 w-3" />
              AI-Powered Process Intelligence
            </span>

            <h1 className="font-display text-3xl sm:text-4xl font-semibold leading-tight" style={{ color: 'var(--text-primary)' }}>
              Discover how your organization{' '}
              <span className="cobalt-gradient-text">actually operates.</span>
            </h1>

            <p className="text-sm sm:text-base max-w-md" style={{ color: 'var(--text-secondary)' }}>
              Reconstruct real operational workflows, pinpoint queue bottlenecks, and govern deviations across HR, IT, and enterprise operations with role-isolated visibility.
            </p>

            <div className="space-y-4">
              {[
                {
                  icon: GitBranch,
                  title: 'Workflow & Deviation Discovery',
                  desc: 'Separate harmful compliance gaps from approved fast paths.',
                },
                {
                  icon: Shield,
                  title: 'Tenant-Isolated RBAC',
                  desc: 'Dedicated workspaces for Employees, HR Managers, IT Managers, and Organization Admins.',
                },
              ].map((f) => (
                <motion.div
                  key={f.title}
                  className="cobalt-glass-card rounded-2xl p-4 flex items-start gap-3"
                  whileHover={prefersReduced ? undefined : { x: 4 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                >
                  <div
                    className="shrink-0 mt-0.5 h-8 w-8 rounded-lg flex items-center justify-center"
                    style={{ background: 'var(--blue-soft)', color: 'var(--cobalt-electric)' }}
                  >
                    <f.icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>{f.title}</h3>
                    <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{f.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Right Panel — Tabbed Auth Forms */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            <div
              className="cobalt-glass-card rounded-3xl p-6 sm:p-8"
              style={{ boxShadow: '0 32px 80px -20px rgba(0,0,0,0.5)' }}
            >
              {/* Tab bar */}
              <div
                className="flex rounded-xl p-1 mb-6"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
              >
                {tabs.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className="flex-1 rounded-lg px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer"
                    style={{
                      background: activeTab === tab.key ? 'var(--bg-surface)' : 'transparent',
                      color: activeTab === tab.key ? 'var(--text-primary)' : 'var(--text-muted)',
                      boxShadow: activeTab === tab.key ? 'var(--shadow-card)' : 'none',
                      border: activeTab === tab.key ? '1px solid var(--border-subtle)' : '1px solid transparent',
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Form content */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={prefersReduced ? false : { opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReduced ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.25 }}
                >
                  {activeTab === 'signin' && <SignInForm onSubmit={handleSignIn} />}
                  {activeTab === 'create-org' && <CreateOrgForm onSubmit={handleCreateOrg} />}
                  {activeTab === 'join-org' && <JoinOrgForm onSubmit={handleJoinOrg} />}
                </motion.div>
              </AnimatePresence>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Footer */}
      <footer className="relative z-10 py-4 text-center">
        <p className="font-mono-data text-xs" style={{ color: 'var(--text-muted)' }}>
          InnoVedam 2026 • Enterprise Platform&nbsp;&nbsp;&nbsp;&nbsp;Demo mode — no real authentication
        </p>
      </footer>
    </div>
  );
}

export default AuthScreen;
