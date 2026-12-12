import React, { useState } from 'react';
import {
  CalendarClock,
  Check,
  Play,
  Search,
  Stethoscope,
  UserCheck,
  Users,
  ArrowRight,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, extractReadableError, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  Appointment,
  AppointmentStatus,
  Doctor,
  Patient,
  PortalView,
} from '../types/hospital';
import { StatusText } from './StatusText';

interface StaffDashboardProps {
  patients: Patient[];
  appointments: Appointment[];
  doctors: Doctor[];
  onNavigate: (view: PortalView) => void;
  onSearchPatients: (queryText: string) => void;
  onOpenScheduleModal: () => void;
}

export function StaffDashboard({
  patients,
  appointments,
  doctors,
  onNavigate,
  onSearchPatients,
  onOpenScheduleModal,
}: StaffDashboardProps) {
  const { userProfile } = useAuth();
  const [quickQuery, setQuickQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaysQueue = appointments.filter(
    (a) => a.scheduledDate === todayStr || a.status === 'Checked In' || a.status === 'In Progress'
  );
  const waitingCount = appointments.filter((a) => a.status === 'Checked In').length;
  const onDutyDoctors = doctors.filter((d) => d.availabilityStatus === 'On Duty').length;

  const handleQuickSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchPatients(quickQuery.trim());
    onNavigate('patients');
  };

  const handleStatusUpdate = async (appt: Appointment, nextStatus: AppointmentStatus) => {
    setUpdatingId(appt.id);
    setActionError(null);
    try {
      await updateDoc(doc(db, 'appointments', appt.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `appointments/${appt.id}`);
      } catch (wrapped) {
        setActionError(extractReadableError(wrapped));
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Clinical Staff Desk
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Search patient records, check in arrivals, and manage scheduled appointments.
            {userProfile?.assignedDepartmentId && userProfile.assignedDepartmentId !== 'all'
              ? ` Scoped to department: ${userProfile.assignedDepartmentId}.`
              : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenScheduleModal}
          className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Schedule Appointment
        </button>
      </div>

      {/* Quick Patient Search */}
      <form
        onSubmit={handleQuickSearchSubmit}
        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Search patients by full name, MRN (e.g. MRN-204819), or blood type..."
            aria-label="Quick patient search"
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>
        <button
          type="submit"
          className="px-5 py-2.5 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
        >
          Find Patient
        </button>
      </form>

      {/* Staff KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Active Clinic Queue</span>
            <CalendarClock className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {todaysQueue.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Today & in-progress visits</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Checked In Waiting</span>
            <UserCheck className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {waitingCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Ready for physician intake</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Accessible Patients</span>
            <Users className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {patients.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">Clinical summary records</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 mb-2">
            <span>Physicians On Duty</span>
            <Stethoscope className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {onDutyDoctors}
          </p>
          <p className="text-xs text-slate-500 mt-1">Of {doctors.length} directory doctors</p>
        </div>
      </div>

      {actionError && (
        <div role="alert" className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
          {actionError}
        </div>
      )}

      {/* Today's Appointment Queue */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Active Appointment Queue
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Update arrival statuses in real time. Completed or cancelled visits are locked.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('appointments')}
            className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
          >
            <span>Full Schedule</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-2.5 px-5">Time</th>
                <th className="py-2.5 px-3">Patient & MRN</th>
                <th className="py-2.5 px-3">Physician</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-5 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {todaysQueue.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 px-5 text-center text-xs text-slate-500">
                    No active appointments in today&apos;s queue. Schedule a visit to get started.
                  </td>
                </tr>
              ) : (
                todaysQueue.map((appt) => {
                  const isLocked = appt.status === 'Completed' || appt.status === 'Cancelled';
                  const isBusy = updatingId === appt.id;
                  return (
                    <tr key={appt.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-5 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {appt.scheduledDate} · {appt.scheduledTime}
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-900">{appt.patientName}</p>
                        <p className="font-mono text-xs text-slate-500">{appt.patientMrn}</p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-slate-900">{appt.doctorName}</p>
                        <p className="text-xs text-slate-500">{appt.departmentName}</p>
                      </td>
                      <td className="py-3 px-3">
                        <StatusText status={appt.status} />
                      </td>
                      <td className="py-3 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {appt.status === 'Scheduled' && (
                            <button
                              type="button"
                              disabled={isBusy || isLocked}
                              onClick={() => handleStatusUpdate(appt, 'Checked In')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              <span>Check In</span>
                            </button>
                          )}
                          {appt.status === 'Checked In' && (
                            <button
                              type="button"
                              disabled={isBusy || isLocked}
                              onClick={() => handleStatusUpdate(appt, 'In Progress')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              <span>Start Visit</span>
                            </button>
                          )}
                          {(appt.status === 'Checked In' || appt.status === 'In Progress') && (
                            <button
                              type="button"
                              disabled={isBusy || isLocked}
                              onClick={() => handleStatusUpdate(appt, 'Completed')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Complete</span>
                            </button>
                          )}
                          {isLocked && (
                            <span className="text-xs text-slate-400">Locked</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
