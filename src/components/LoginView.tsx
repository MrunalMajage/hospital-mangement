import { useState } from 'react';
import { ShieldCheck, ArrowRight, Lock, UserCheck, Building2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginView() {
  const { signInWithGoogle, authError, clearAuthError } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imgError, setImgError] = useState(false);

  const handleSignIn = async () => {
    clearAuthError();
    setIsSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean 3-Zone Top Bar */}
      <header className="w-full border-b border-slate-200 bg-white">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Cedarview Medical Center
          </span>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#access-tiers" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Access Tiers
            </a>
            <a href="#safeguards" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Data Safeguards
            </a>
            <a href="#clinical-scope" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
              Clinical Scope
            </a>
          </nav>
          <button
            type="button"
            onClick={handleSignIn}
            disabled={isSubmitting}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isSubmitting ? 'Signing in...' : 'Portal Sign In'}
          </button>
        </div>
      </header>

      {/* Main Split Hero */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-12 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center">
          <p className="text-xs font-medium text-teal-800 tracking-wide mb-3">
            Clinical Operations & Administration
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15] text-balance mb-5">
            Role-based hospital management built for patient privacy.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl mb-8">
            Dedicated workspaces for hospital administrators and clinical intake staff. Search patient charts, coordinate department capacity, and schedule physician appointments with strict server-enforced access control.
          </p>

          {authError && (
            <div
              role="alert"
              className="mb-6 p-4 bg-rose-50 border border-rose-200 rounded-lg text-sm text-rose-800"
            >
              {authError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-4 mb-10">
            <button
              type="button"
              onClick={handleSignIn}
              disabled={isSubmitting}
              className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              <span>{isSubmitting ? 'Connecting with Google...' : 'Sign in with Google Workspace'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-500">
              Verified organizational email required · Fictional sample records
            </span>
          </div>

          {/* Clean Structural Access Tiers */}
          <div id="access-tiers" className="grid sm:grid-cols-3 gap-4 pt-6 border-t border-slate-200">
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Administrator</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Full control of departments, physicians, staff role permissions, and restricted patient PII.
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <UserCheck className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Clinical Staff</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Patient search, triage note updates, and appointment scheduling scoped by department.
              </p>
            </div>
            <div id="safeguards">
              <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm mb-1">
                <Lock className="w-4 h-4 text-teal-700 shrink-0" />
                <span>PII Isolation</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Contact, billing, and ID numbers sit in an isolated Admin-only Firestore subcollection.
              </p>
            </div>
          </div>
        </div>

        <div id="clinical-scope" className="lg:col-span-6 flex">
          <div className="w-full rounded-xl overflow-hidden border border-slate-200 bg-white flex flex-col">
            <div className="relative flex-1 min-h-[280px] bg-slate-100">
              {!imgError ? (
                <img
                  src="/src/assets/images/hospital_atrium_login_1797059992275.jpg"
                  alt="Cedarview Medical Center reception atrium bathed in natural morning light"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-teal-50 text-slate-600">
                  <Building2 className="w-10 h-10 text-teal-700 mb-3" />
                  <p className="text-sm font-medium text-slate-900">Cedarview Medical Center</p>
                  <p className="text-xs text-slate-500 mt-1">Clinical Operations Portal</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/40 to-transparent p-6">
                <p className="text-xs text-teal-200 font-medium mb-1">
                  Cedarview Health Network · Oakwood Campus
                </p>
                <p className="text-sm text-white font-medium">
                  Central intake, bed capacity oversight, and synchronized clinical scheduling.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
