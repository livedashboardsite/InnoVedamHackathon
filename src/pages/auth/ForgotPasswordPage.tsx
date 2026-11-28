import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Loader2, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { authService } from '../../services/authService';
import { AuthLayout } from '../../components/auth/AuthLayout';
import {
  AlertBanner,
  enterpriseInputClass,
  FormField,
  PasswordInput,
} from '../../components/common/FormControls';

export function ForgotPasswordPage() {
  const { notifySuccess } = useAuth();
  const [step, setStep] = useState<'request' | 'reset'>('request');

  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [devResetToken, setDevResetToken] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleRequestReset(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setStatusMessage(null);

    if (!email.trim()) {
      setError('Please enter your work email.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.forgotPassword({ email: email.trim() });
      setStatusMessage(res.message);
      if (res.dev_reset_token) {
        setDevResetToken(res.dev_reset_token);
        setResetToken(res.dev_reset_token);
      }
      setStep('reset');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to initiate password reset.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleResetPassword(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (!resetToken.trim()) {
      setError('Please enter your password reset token.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await authService.resetPassword({
        token: resetToken.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setStatusMessage(res.message);
      setDevResetToken(null);
      notifySuccess('Password updated. You can now sign in.');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Failed to reset password.'
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title={step === 'request' ? 'Reset your password' : 'Set a new password'}
      subtitle={
        step === 'request'
          ? 'Enter your work email and we will issue a secure password reset token.'
          : 'Enter your reset token and choose a new password.'
      }
    >
      <div className="space-y-4">
        {error && <AlertBanner variant="error" message={error} />}
        {statusMessage && <AlertBanner variant="success" message={statusMessage} />}

        {devResetToken && (
          <AlertBanner
            variant="info"
            title="Development Mode Reset Token"
            message={`Token prefilled for local testing: ${devResetToken}`}
          />
        )}

        {step === 'request' ? (
          <form onSubmit={handleRequestReset} className="space-y-4" noValidate>
            <FormField id="forgot-email" label="Work email" required>
              <input
                id="forgot-email"
                type="email"
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={enterpriseInputClass}
                required
              />
            </FormField>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 transition cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending instructions...
                </>
              ) : (
                <>
                  <Mail className="h-4 w-4" />
                  Request Password Reset
                </>
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4" noValidate>
            <FormField id="reset-token" label="Reset token" required>
              <input
                id="reset-token"
                type="text"
                placeholder="Paste reset token"
                value={resetToken}
                onChange={(e) => setResetToken(e.target.value)}
                className={`${enterpriseInputClass} font-mono-data`}
                required
              />
            </FormField>

            <FormField
              id="reset-new-password"
              label="New password"
              hint="Min 8 chars, letters & numbers"
              required
            >
              <PasswordInput
                id="reset-new-password"
                placeholder="Create new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </FormField>

            <FormField id="reset-confirm-password" label="Confirm new password" required>
              <PasswordInput
                id="reset-confirm-password"
                placeholder="Repeat new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </FormField>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 transition cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Updating password...
                </>
              ) : (
                <>
                  <KeyRound className="h-4 w-4" />
                  Update Password
                </>
              )}
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-sm">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-violet-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Sign in
          </Link>

          {step === 'request' ? (
            <button
              type="button"
              onClick={() => setStep('reset')}
              className="font-medium text-violet-700 hover:text-violet-800 cursor-pointer"
            >
              Already have a token?
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStep('request')}
              className="font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Request another token
            </button>
          )}
        </div>
      </div>
    </AuthLayout>
  );
}
