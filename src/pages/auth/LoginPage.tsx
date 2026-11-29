import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, LogIn } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { ROLE_DASHBOARD_PATHS } from '../../types/auth';
import { AuthLayout } from '../../components/auth/AuthLayout';
import {
  AlertBanner,
  enterpriseInputClass,
  FormField,
  PasswordInput,
} from '../../components/common/FormControls';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!email.trim() || !password) {
      setError('Please enter both your work email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const auth = await login({
        email: email.trim(),
        password,
        remember_me: rememberMe,
      });
      navigate(ROLE_DASHBOARD_PATHS[auth.user.role], { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to reach the authentication server. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in to your workspace"
      subtitle="Enter your work credentials to access your role-specific dashboard."
      activeTab="login"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <AlertBanner variant="error" message={error} />}

        <FormField id="login-email" label="Work email" required>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            placeholder="name@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={enterpriseInputClass}
            required
          />
        </FormField>

        <FormField id="login-password" label="Password" required>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </FormField>

        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-sm text-[#94A3B8] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 bg-white text-[#2563EB] focus:ring-[#2563EB]"
            />
            Remember me
          </label>

          <Link
            to="/forgot-password"
            className="text-sm font-medium text-[#3B82F6] hover:text-[#60A5FA]"
          >
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="lumen-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60 cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : (
            <>
              <LogIn className="h-4 w-4" />
              Login
            </>
          )}
        </button>

        <div className="pt-4 border-t border-[rgba(148,163,184,0.16)] space-y-2 text-center text-sm text-[#94A3B8]">
          <p>
            New organization?{' '}
            <Link
              to="/signup/create-organization"
              className="font-semibold text-[#3B82F6] hover:text-[#60A5FA] inline-flex items-center gap-1"
            >
              Create an organization <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </p>
          <p>
            Have an invitation code?{' '}
            <Link
              to="/signup/join-organization"
              className="font-semibold text-slate-900 hover:text-[#2563EB]"
            >
              Join existing organization
            </Link>
          </p>
        </div>
      </form>
    </AuthLayout>
  );
}
