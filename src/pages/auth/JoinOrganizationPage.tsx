import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, KeyRound, Loader2, UserPlus } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { authService } from '../../services/authService';
import {
  ROLE_DASHBOARD_PATHS,
  ROLE_LABELS,
  type InvitationValidation,
} from '../../types/auth';
import { AuthLayout } from '../../components/auth/AuthLayout';
import {
  AlertBanner,
  enterpriseInputClass,
  FormField,
  PasswordInput,
} from '../../components/common/FormControls';

export function JoinOrganizationPage() {
  const { signupJoinOrganization } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [invitationCode, setInvitationCode] = useState('');

  const [invitePreview, setInvitePreview] = useState<InvitationValidation | null>(null);
  const [inviteCheckError, setInviteCheckError] = useState<string | null>(null);
  const [isValidatingInvite, setIsValidatingInvite] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleValidateCode() {
    const trimmed = invitationCode.trim();
    if (!trimmed) {
      setInvitePreview(null);
      setInviteCheckError('Enter your organization invitation code.');
      return;
    }

    setIsValidatingInvite(true);
    setInviteCheckError(null);
    try {
      const preview = await authService.validateInvitationCode(trimmed);
      setInvitePreview(preview);
    } catch (err) {
      setInvitePreview(null);
      setInviteCheckError(
        err instanceof ApiError ? err.message : 'Unable to verify invitation code.'
      );
    } finally {
      setIsValidatingInvite(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!fullName.trim() || !email.trim() || !invitationCode.trim()) {
      setError('Please complete all required fields including your invitation code.');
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
      const auth = await signupJoinOrganization({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        confirm_password: confirmPassword,
        invitation_code: invitationCode.trim(),
      });
      navigate(ROLE_DASHBOARD_PATHS[auth.user.role], { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('Unable to join organization. Please verify your invitation code.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Join an organization"
      subtitle="Use an administrator-issued invitation code. Your role is assigned by the invitation."
      activeTab="join"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && <AlertBanner variant="error" message={error} />}

        <FormField
          id="join-invite-code"
          label="Organization invitation code"
          hint="Example: INV-A4K9-P7M2 (issued by your Organization Admin)"
          error={inviteCheckError || undefined}
          required
        >
          <div className="flex gap-2">
            <input
              id="join-invite-code"
              type="text"
              placeholder="INV-XXXX-XXXX"
              value={invitationCode}
              onChange={(e) => {
                setInvitationCode(e.target.value.toUpperCase());
                setInvitePreview(null);
                setInviteCheckError(null);
              }}
              className={`${enterpriseInputClass} font-mono-data uppercase`}
              required
            />
            <button
              type="button"
              onClick={handleValidateCode}
              disabled={isValidatingInvite || !invitationCode.trim()}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50 transition cursor-pointer"
            >
              {isValidatingInvite ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <KeyRound className="h-3.5 w-3.5 text-violet-700" />
              )}
              Verify
            </button>
          </div>
        </FormField>

        {invitePreview && (
          <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
            <div>
              <div>
                Verified for <strong>{invitePreview.organization_name}</strong>
              </div>
              <div className="mt-0.5">
                Assigned Role:{' '}
                <span className="font-semibold">
                  {ROLE_LABELS[invitePreview.assigned_role]}
                </span>
                {invitePreview.invited_email && (
                  <span> &bull; Restricted to {invitePreview.invited_email}</span>
                )}
              </div>
            </div>
          </div>
        )}

        <FormField id="join-full-name" label="Full name" required>
          <input
            id="join-full-name"
            type="text"
            placeholder="Priya Nair"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={enterpriseInputClass}
            required
          />
        </FormField>

        <FormField id="join-email" label="Work email" required>
          <input
            id="join-email"
            type="email"
            autoComplete="email"
            placeholder="priya@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={enterpriseInputClass}
            required
          />
        </FormField>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <FormField
            id="join-password"
            label="Password"
            hint="Min 8 chars, letters & numbers"
            required
          >
            <PasswordInput
              id="join-password"
              autoComplete="new-password"
              placeholder="Create password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </FormField>

          <FormField id="join-confirm" label="Confirm password" required>
            <PasswordInput
              id="join-confirm"
              autoComplete="new-password"
              placeholder="Repeat password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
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
              Joining organization...
            </>
          ) : (
            <>
              <UserPlus className="h-4 w-4" />
              Join Organization
            </>
          )}
        </button>

        <p className="text-center text-sm text-slate-600 pt-2">
          Already registered?{' '}
          <Link to="/login" className="font-semibold text-violet-700 hover:text-violet-800">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
