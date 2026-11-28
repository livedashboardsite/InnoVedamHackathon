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
      <div className="grid gap-6 sm:grid-cols-2">
        {/* Create Organization Card */}
        <Link
          to="/signup/create-organization"
          className="group block rounded-xl border border-violet-200 bg-white p-6 shadow-sm transition hover:bg-violet-50 hover:border-violet-300"
        >
          <div className="flex items-center gap-4">
            <ShieldCheck className="h-8 w-8 text-violet-700" />
            <h3 className="text-lg font-medium text-violet-900">Create a New Organization</h3>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Register your company and become its Organization Admin. You'll get a dedicated workspace and full control.
          </p>
        </Link>
        {/* Join Organization Card */}
        <Link
          to="/signup/join-organization"
          className="group block rounded-xl border border-violet-200 bg-white p-6 shadow-sm transition hover:bg-violet-50 hover:border-violet-300"
        >
          <div className="flex items-center gap-4">
            <Users className="h-8 w-8 text-violet-700" />
            <h3 className="text-lg font-medium text-violet-900">Join an Existing Organization</h3>
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Use an invitation code from your administrator to join your company and get assigned your role.
          </p>
        </Link>
      </div>
    </AuthLayout>
  );
}
