import React, { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, Edit3, Search, Trash2, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, extractReadableError, handleFirestoreError, OperationType } from '../lib/firebase';
import { validateAppointmentForm, type FieldErrors } from '../lib/validation';
import type {
  Appointment,
  AppointmentStatus,
  Department,
  Doctor,
  Patient,
  VisitType,
} from '../types/hospital';
import { StatusText } from './StatusText';

interface AppointmentsViewProps {
  appointments: Appointment[];
  patients: Patient[];
  doctors: Doctor[];
  departments: Department[];
  externalCreateSignal?: { patient?: Patient | null; nonce: number } | null;
}

const VISIT_TYPES: VisitType[] = [
  'Consultation',
  'Follow-up',
  'Urgent Care',
  'Diagnostic',
  'Procedure',
];

const APPOINTMENT_STATUSES: AppointmentStatus[] = [
  'Scheduled',
  'Checked In',
  'In Progress',
  'Completed',
  'Cancelled',
];

export function AppointmentsView({
  appointments,
  patients,
  doctors,
  departments,
  externalCreateSignal,
}: AppointmentsViewProps) {
  const { firebaseUser, effectiveRole } = useAuth();
  const isAdminView = effectiveRole === 'admin';

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAppt, setEditingAppt] = useState<Appointment | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  // Form fields
  const [patientId, setPatientId] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10));
  const [scheduledTime, setScheduledTime] = useState('09:30');
  const [visitType, setVisitType] = useState<VisitType>('Consultation');
  const [status, setStatus] = useState<AppointmentStatus>('Scheduled');
  const [reason, setReason] = useState('');
  const [notes, setNotes] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<string>>({});

  const openScheduleModal = (preselectedPatient?: Patient | null) => {
    const p = preselectedPatient ?? patients[0] ?? null;
    const deptId = p?.departmentId ?? departments[0]?.id ?? '';
    const matchingDoc =
      doctors.find((d) => d.id === p?.primaryDoctorId) ??
      doctors.find((d) => d.departmentId === deptId) ??
      doctors[0];

    setEditingAppt(null);
    setPatientId(p?.id ?? '');
    setDepartmentId(deptId);
    setDoctorId(matchingDoc?.id ?? '');
    setScheduledDate(new Date().toISOString().slice(0, 10));
    setScheduledTime('10:00');
    setVisitType('Consultation');
    setStatus('Scheduled');
    setReason('');
    setNotes('');
    setFieldErrors({});
    setBannerError(null);
    setModalOpen(true);
  };

  useEffect(() => {
    if (externalCreateSignal && externalCreateSignal.nonce > 0) {
      openScheduleModal(externalCreateSignal.patient);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalCreateSignal?.nonce]);

  const openEditModal = (appt: Appointment) => {
    setEditingAppt(appt);
    setPatientId(appt.patientId);
    setDepartmentId(appt.departmentId);
    setDoctorId(appt.doctorId);
    setScheduledDate(appt.scheduledDate);
    setScheduledTime(appt.scheduledTime);
    setVisitType(appt.visitType);
    setStatus(appt.status);
    setReason(appt.reason);
    setNotes(appt.notes);
    setFieldErrors({});
    setBannerError(null);
    setModalOpen(true);
  };

  const filteredAppointments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return appointments
      .filter((appt) => {
        if (statusFilter !== 'All' && appt.status !== statusFilter) return false;
        if (!q) return true;
        return (
          appt.patientName.toLowerCase().includes(q) ||
          appt.patientMrn.toLowerCase().includes(q) ||
          appt.doctorName.toLowerCase().includes(q) ||
          appt.departmentName.toLowerCase().includes(q) ||
          appt.reason.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        `${a.scheduledDate} ${a.scheduledTime}`.localeCompare(
          `${b.scheduledDate} ${b.scheduledTime}`
        )
      );
  }, [appointments, searchTerm, statusFilter]);

  const handleDoctorChange = (nextDoctorId: string) => {
    setDoctorId(nextDoctorId);
    const matched = doctors.find((d) => d.id === nextDoctorId);
    if (matched) {
      setDepartmentId(matched.departmentId);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;

    const errors = validateAppointmentForm({
      patientId,
      doctorId,
      departmentId,
      scheduledDate,
      scheduledTime,
      reason,
      notes,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBannerError('Please correct the highlighted fields before saving.');
      return;
    }

    const selectedPatient = patients.find((p) => p.id === patientId);
    const selectedDoctor = doctors.find((d) => d.id === doctorId);
    const selectedDept = departments.find((d) => d.id === departmentId);

    if (!selectedPatient || !selectedDoctor || !selectedDept) {
      setBannerError('Selected patient, physician, or department could not be verified.');
      return;
    }

    setSaving(true);
    setBannerError(null);

    try {
      if (!editingAppt) {
        const newId = `appt-${Date.now()}`;
        const initialStatus: AppointmentStatus =
          status === 'Checked In' ? 'Checked In' : 'Scheduled';
        await setDoc(doc(db, 'appointments', newId), {
          patientId: selectedPatient.id,
          patientName: selectedPatient.fullName,
          patientMrn: selectedPatient.mrn,
          doctorId: selectedDoctor.id,
          doctorName: selectedDoctor.fullName,
          departmentId: selectedDept.id,
          departmentName: selectedDept.name,
          scheduledDate,
          scheduledTime,
          visitType,
          reason: reason.trim(),
          status: initialStatus,
          notes: notes.trim(),
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'appointments', editingAppt.id), {
          doctorId: selectedDoctor.id,
          doctorName: selectedDoctor.fullName,
          departmentId: selectedDept.id,
          departmentName: selectedDept.name,
          scheduledDate,
          scheduledTime,
          visitType,
          reason: reason.trim(),
          status,
          notes: notes.trim(),
          updatedAt: serverTimestamp(),
        });
      }
      setModalOpen(false);
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          editingAppt ? OperationType.UPDATE : OperationType.CREATE,
          editingAppt ? `appointments/${editingAppt.id}` : 'appointments'
        );
      } catch (wrapped) {
        setBannerError(extractReadableError(wrapped));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (apptId: string) => {
    try {
      await deleteDoc(doc(db, 'appointments', apptId));
      setConfirmDeleteId(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `appointments/${apptId}`);
      } catch (wrapped) {
        setBannerError(extractReadableError(wrapped));
      }
    }
  };

  const canModify = (appt: Appointment) =>
    isAdminView || (appt.status !== 'Completed' && appt.status !== 'Cancelled');

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Clinical Appointments
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Schedule patient visits, assign physicians, and track check-in status.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openScheduleModal(null)}
          disabled={patients.length === 0 || doctors.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <CalendarPlus className="w-4 h-4" />
          <span>Schedule Appointment</span>
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by patient, MRN, physician, or reason..."
            aria-label="Search appointments"
            className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', ...APPOINTMENT_STATUSES] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Schedule Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-5">Date & Time</th>
                <th className="py-3 px-3">Patient</th>
                <th className="py-3 px-3">Physician & Dept</th>
                <th className="py-3 px-3">Type & Reason</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredAppointments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-xs text-slate-500">
                    No appointments match your filter criteria.
                  </td>
                </tr>
              ) : (
                filteredAppointments.map((appt) => {
                  const editable = canModify(appt);
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        <div>{appt.scheduledDate}</div>
                        <div className="text-slate-500">{appt.scheduledTime}</div>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-medium text-slate-900">{appt.patientName}</p>
                        <p className="font-mono text-xs text-slate-500">{appt.patientMrn}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="text-slate-900">{appt.doctorName}</p>
                        <p className="text-xs text-slate-500">{appt.departmentName}</p>
                      </td>
                      <td className="py-3.5 px-3 max-w-xs">
                        <p className="text-xs font-medium text-slate-700">{appt.visitType}</p>
                        <p className="text-xs text-slate-500 truncate">{appt.reason}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusText status={appt.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {editable ? (
                            <button
                              type="button"
                              onClick={() => openEditModal(appt)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Update</span>
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400 px-2">Locked</span>
                          )}

                          {isAdminView &&
                            (confirmDeleteId === appt.id ? (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDelete(appt.id)}
                                  className="px-2 py-1 text-xs font-medium text-white bg-rose-600 rounded cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 text-xs text-slate-600 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(appt.id)}
                                aria-label={`Delete appointment for ${appt.patientName}`}
                                className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Schedule / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white border border-slate-200 rounded-xl max-w-xl w-full max-h-[90vh] overflow-y-auto p-6 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingAppt
                  ? `Update Visit — ${editingAppt.patientName}`
                  : 'Schedule Clinical Appointment'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close appointment modal"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {bannerError && (
                <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                  {bannerError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Patient</label>
                <select
                  value={patientId}
                  onChange={(e) => setPatientId(e.target.value)}
                  disabled={Boolean(editingAppt)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                >
                  <option value="">Select patient...</option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.mrn})
                    </option>
                  ))}
                </select>
                {fieldErrors.patientId && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.patientId}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Attending Physician
                  </label>
                  <select
                    value={doctorId}
                    onChange={(e) => handleDoctorChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Select physician...</option>
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.fullName} ({d.availabilityStatus})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.doctorId && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.doctorId}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department
                  </label>
                  <select
                    value={departmentId}
                    onChange={(e) => setDepartmentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Select department...</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.departmentId && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.departmentId}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Date</label>
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.scheduledDate && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.scheduledDate}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Time (24h)
                  </label>
                  <input
                    type="time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.scheduledTime && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.scheduledTime}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Visit Type
                  </label>
                  <select
                    value={visitType}
                    onChange={(e) => setVisitType(e.target.value as VisitType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {VISIT_TYPES.map((vt) => (
                      <option key={vt} value={vt}>
                        {vt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as AppointmentStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {(editingAppt
                      ? APPOINTMENT_STATUSES
                      : (['Scheduled', 'Checked In'] as AppointmentStatus[])
                    ).map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Reason for Visit
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Post-operative follow-up & ECG review"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {fieldErrors.reason && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.reason}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Scheduling / Intake Notes
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional preparation notes..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {fieldErrors.notes && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.notes}</p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {saving ? 'Saving...' : editingAppt ? 'Update Appointment' : 'Schedule Visit'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
