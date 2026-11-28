import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, Loader2, ShieldCheck } from 'lucide-react';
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

const INDUSTRIES = [
  'Technology & SaaS',
  'Financial Services',
  'Healthcare & Life Sciences',
  'Manufacturing',
  'Retail & E-Commerce',
  'Logistics & Supply Chain',
  'Consulting & Professional Services',
  'Education',
  'Other',
];

const ORG_SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+'];

export function CreateOrganizationPage() {
  const { signupCreateOrganization } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [industry, setIndustry] = useState(INDUSTRIES[0]);
  const [organizationSize, setOrganizationSize] = useState('51-200');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!fullName.trim() || !email.trim() || !organizationName.trim()) {
      setError('Please complete all required personal and organization fields.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and confirm password do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const auth = await signupCreateOrganization({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
        organization_name: organizationName.trim(),
        industry,
        organization_size: organizationSize,
      });
      navigate(ROLE_DASHBOARD_PATHS[auth.user.role], { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to create organization. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Create your organization"
      subtitle="Set up a tenant workspace and register as its Organization Admin."
      activeTab="create"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="flex items-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-xs font-medium text-violet-900">
          <ShieldCheck className="h-4 w-4 shrink-0 text-violet-700" />
          <span>
            The founding user is automatically provisioned as{' '}
            <strong>Organization Admin</strong>.
          </span>
        </div>

        {error && <AlertBanner variant="error" message={error} />}

        <FormField id="create-full-name" label="Full name" required>
          <input
            id="create-full-name"
            type="text"
            placeholder="Alex Morgan"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={enterpriseInputClass}
            required
          />
        </FormField>

        <FormField id="create-email" label="Work email" required>
          <input
            id="create-email"
            type="email"
            autoComplete="email"
            placeholder="alex@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={enterpriseInputClass}
            required
          />
        </FormField>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <FormField
            id="create-password"
            label="Password"
            hint="Min 8 chars, letters & numbers"
            required
          >
            <PasswordInput
              id="create-password"
              autoComplete="new-password"
              placeholder="Create password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </FormField>

          <FormField id="create-confirm" label="Confirm password" required>
            <PasswordInput
              id="create-confirm"
              autoComplete="new-password"
              placeholder="Repeat password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </FormField>
        </div>

        <FormField id="create-org-name" label="Organization name" required>
          <input
            id="create-org-name"
            type="text"
            placeholder="Acme Global Operations"
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            className={enterpriseInputClass}
            required
          />
        </FormField>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <FormField id="create-industry" label="Industry" required>
            <select
              id="create-industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              className={enterpriseInputClass}
            >
              {INDUSTRIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </FormField>

          <FormField id="create-size" label="Organization size" required>
            <select
              id="create-size"
              value={organizationSize}
              onChange={(e) => setOrganizationSize(e.target.value)}
              className={enterpriseInputClass}
            >
              {ORG_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size} employees
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-violet-800 disabled:opacity-60 transition cursor-pointer"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating organization...
            </>
          ) : (
            <>
              <Building2 className="h-4 w-4" />
              Create Organization &amp; Continue
            </>
          )}
        </button>

        <p className="text-center text-sm text-slate-600 pt-2">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-violet-700 hover:text-violet-800">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
