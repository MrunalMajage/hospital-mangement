import { useState } from 'react';
import { Shield, Database, CheckCircle2 } from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, extractReadableError, handleFirestoreError, OperationType } from '../lib/firebase';
import { seedHospitalSampleData } from '../lib/seedData';
import type { Department, UserAccount, UserRole, UserStatus } from '../types/hospital';
import { StatusText } from './StatusText';

interface AccessControlViewProps {
  users: UserAccount[];
  departments: Department[];
  isSeeded: boolean;
}

export function AccessControlView({
  users,
  departments,
  isSeeded,
}: AccessControlViewProps) {
  const { firebaseUser, isActualAdmin } = useAuth();
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [seeding, setSeeding] = useState(false);

  if (!isActualAdmin) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
        <Shield className="w-8 h-8 text-rose-600 mx-auto mb-3" />
        <h2 className="font-display text-lg font-bold text-slate-900">
          Administrator Clearance Required
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Only active hospital administrators can manage user roles and department access scopes.
        </p>
      </div>
    );
  }

  const handleUpdateUser = async (
    targetUser: UserAccount,
    updates: Partial<Pick<UserAccount, 'role' | 'status' | 'assignedDepartmentId'>>
  ) => {
    if (targetUser.uid === firebaseUser?.uid && updates.status === 'suspended') {
      setFeedback({ type: 'error', text: 'You cannot suspend your own active administrator account.' });
      return;
    }

    const nextRole: UserRole = updates.role ?? targetUser.role;
    const nextStatus: UserStatus = updates.status ?? targetUser.status;
    let nextDept = updates.assignedDepartmentId ?? targetUser.assignedDepartmentId;
    if (nextRole === 'staff' && (!nextDept || nextDept === 'none')) {
      nextDept = 'all';
    }
    if (nextRole === 'admin') {
      nextDept = 'all';
    }

    setUpdatingUid(targetUser.uid);
    setFeedback(null);
    try {
      await updateDoc(doc(db, 'users', targetUser.uid), {
        role: nextRole,
        status: nextStatus,
        assignedDepartmentId: nextDept,
        updatedAt: serverTimestamp(),
      });
      setFeedback({
        type: 'success',
        text: `Updated access policy for ${targetUser.displayName}.`,
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUser.uid}`);
      } catch (wrapped) {
        setFeedback({ type: 'error', text: extractReadableError(wrapped) });
      }
    } finally {
      setUpdatingUid(null);
    }
  };

  const handleSeed = async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    setFeedback(null);
    try {
      await seedHospitalSampleData(firebaseUser.uid);
      setFeedback({ type: 'success', text: 'Fictional hospital sample dataset initialized.' });
    } catch (err) {
      setFeedback({ type: 'error', text: extractReadableError(err) });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Staff Access & Role Management
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Approve new sign-ins, assign Staff or Administrator roles, and restrict staff members to specific clinical departments.
          </p>
        </div>

        {!isSeeded && (
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Database className="w-4 h-4" />
            <span>{seeding ? 'Seeding Data...' : 'Load Fictional Sample Data'}</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          role="status"
          className={`flex items-center gap-2 p-3.5 rounded-lg text-xs font-medium border ${
            feedback.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          {feedback.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-5">User</th>
                <th className="py-3 px-3">Role</th>
                <th className="py-3 px-3">Department Scope</th>
                <th className="py-3 px-3">Account Status</th>
                <th className="py-3 px-5 text-right">Quick Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-5 text-center text-xs text-slate-500">
                    No user accounts found yet.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.uid === firebaseUser?.uid;
                  const busy = updatingUid === u.uid;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-5">
                        <p className="font-medium text-slate-900">
                          {u.displayName} {isSelf ? '(You)' : ''}
                        </p>
                        <p className="text-xs text-slate-500">
                          {u.email} · {u.jobTitle}
                        </p>
                      </td>
                      <td className="py-3.5 px-3">
                        <select
                          value={u.role}
                          disabled={busy || isSelf}
                          aria-label={`Role for ${u.displayName}`}
                          onChange={(e) =>
                            void handleUpdateUser(u, { role: e.target.value as UserRole })
                          }
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                        >
                          <option value="pending">Pending</option>
                          <option value="staff">Staff</option>
                          <option value="admin">Administrator</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-3">
                        <select
                          value={u.assignedDepartmentId}
                          disabled={busy || u.role === 'admin'}
                          aria-label={`Department scope for ${u.displayName}`}
                          onChange={(e) =>
                            void handleUpdateUser(u, { assignedDepartmentId: e.target.value })
                          }
                          className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white disabled:bg-slate-100"
                        >
                          <option value="all">All Departments</option>
                          <option value="none">None (Unassigned)</option>
                          {departments.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusText status={u.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        {u.status !== 'active' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void handleUpdateUser(u, {
                                status: 'active',
                                role: u.role === 'pending' ? 'staff' : u.role,
                              })
                            }
                            className="px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md cursor-pointer whitespace-nowrap"
                          >
                            Approve as Staff
                          </button>
                        ) : !isSelf ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateUser(u, { status: 'suspended' })}
                            className="px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md cursor-pointer whitespace-nowrap"
                          >
                            Suspend
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">Protected</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
