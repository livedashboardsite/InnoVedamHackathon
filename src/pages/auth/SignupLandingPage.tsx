import { Link } from 'react-router-dom';
import { Users, ShieldCheck } from 'lucide-react';
import { AuthLayout } from '../../components/auth/AuthLayout';

/**
 * Public signup landing page offering two distinct flows:
 *  • Create a new organization (admin registration)
 *  • Join an existing organization via invitation
 *
 * The page is styled with the same Tailwind classes used across the app.
 * It simply routes the user to the appropriate form pages – the backend
 * logic for those flows already exists.
 */
export function SignupLandingPage() {
  return (
    <AuthLayout
      title="Create or Join an Organization"
      subtitle="Choose how you want to get started"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Link
          to="/signup/create-organization"
          className="glass-surface lumen-card-hover group block rounded-xl p-5"
        >
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 text-[#2563EB]" />
            <h3 className="text-base font-semibold text-slate-900">Create Organization</h3>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Register your company and become its Organization Admin with full governance control.
          </p>
        </Link>
        <Link
          to="/signup/join-organization"
          className="glass-surface lumen-card-hover group block rounded-xl p-5"
        >
          <div className="flex items-center gap-3">
            <Users className="h-7 w-7 text-[#2563EB]" />
            <h3 className="text-base font-semibold text-slate-900">Join Organization</h3>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Use an invitation code from your administrator to join your company workspace.
          </p>
        </Link>
      </div>
    </AuthLayout>
  );
}
