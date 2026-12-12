import React, { useState } from 'react';
import { Clock, LogOut, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, extractReadableError, handleFirestoreError, OperationType } from '../lib/firebase';
import { FIELD_LIMITS } from '../lib/validation';

export function PendingAccessView() {
  const { firebaseUser, userProfile, logout } = useAuth();
  const [displayName, setDisplayName] = useState(userProfile?.displayName ?? firebaseUser?.displayName ?? '');
  const [jobTitle, setJobTitle] = useState(userProfile?.jobTitle ?? 'Clinical Staff');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isSuspended = userProfile?.status === 'suspended';

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const trimmedName = displayName.trim();
    const trimmedTitle = jobTitle.trim();

    if (trimmedName.length < FIELD_LIMITS.fullName.min || trimmedName.length > FIELD_LIMITS.fullName.max) {
      setFeedback({ type: 'error', text: 'Display name must be 2–100 characters.' });
      return;
    }
    if (trimmedTitle.length < FIELD_LIMITS.jobTitle.min || trimmedTitle.length > FIELD_LIMITS.jobTitle.max) {
      setFeedback({ type: 'error', text: 'Job title must be 2–80 characters.' });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        displayName: trimmedName,
        jobTitle: trimmedTitle,
        updatedAt: serverTimestamp(),
      });
      setFeedback({ type: 'success', text: 'Profile updated for administrator review.' });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      } catch (wrapped) {
        setFeedback({ type: 'error', text: extractReadableError(wrapped) });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white px-6 py-4 flex items-center justify-between gap-4">
        <span className="font-display text-lg font-bold text-slate-900">Cedarview Medical Center</span>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
          <div className="flex items-center gap-3 mb-4">
            {isSuspended ? (
              <ShieldAlert className="w-6 h-6 text-rose-600 shrink-0" />
            ) : (
              <Clock className="w-6 h-6 text-amber-600 shrink-0" />
            )}
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                {isSuspended ? 'Account Access Suspended' : 'Role Assignment Pending'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {firebaseUser?.email} · Status: {userProfile?.status ?? 'pending'}
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {isSuspended
              ? 'Your hospital portal account is currently suspended. Contact a Cedarview system administrator to restore access.'
              : 'For patient privacy, newly signed-in accounts cannot view clinical records until an administrator verifies your role and department assignment.'}
          </p>

          {!isSuspended && (
            <form onSubmit={handleProfileSave} className="space-y-4 pt-5 border-t border-slate-200">
              <div>
                <label htmlFor="pending-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Full Name
                </label>
                <input
                  id="pending-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  required
                />
              </div>
              <div>
                <label htmlFor="pending-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Requested Role / Title
                </label>
                <input
                  id="pending-title"
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  placeholder="e.g. Triage Nurse, Intake Coordinator"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
                  required
                />
              </div>

              {feedback && (
                <div
                  role="status"
                  className={`flex items-center gap-2 p-3 rounded-lg text-xs font-medium ${
                    feedback.type === 'success'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-50 text-rose-800 border border-rose-200'
                  }`}
                >
                  {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                  <span>{feedback.text}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {saving ? 'Saving Details...' : 'Update Request Details'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
