import { useState } from 'react';
import {
  Building2,
  CalendarClock,
  Database,
  Shield,
  Stethoscope,
  Users,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { extractReadableError } from '../lib/firebase';
import { seedHospitalSampleData } from '../lib/seedData';
import type {
  Appointment,
  Department,
  Doctor,
  Patient,
  PortalView,
  UserAccount,
} from '../types/hospital';
import { StatusText } from './StatusText';

interface AdminDashboardProps {
  departments: Department[];
  doctors: Doctor[];
  patients: Patient[];
  appointments: Appointment[];
  users: UserAccount[];
  isSeeded: boolean;
  loading: boolean;
  onNavigate: (view: PortalView) => void;
  onOpenScheduleModal: () => void;
}

export function AdminDashboard({
  departments,
  doctors,
  patients,
  appointments,
  users,
  isSeeded,
  loading,
  onNavigate,
  onOpenScheduleModal,
}: AdminDashboardProps) {
  const { firebaseUser } = useAuth();
  const [seeding, setSeeding] = useState(false);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [seedSuccess, setSeedSuccess] = useState(false);

  const totalBeds = departments.reduce((sum, d) => sum + d.bedCapacity, 0);
  const occupiedBeds = departments.reduce((sum, d) => sum + d.occupiedBeds, 0);
  const occupancyPct = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

  const activeAppointments = appointments.filter(
    (a) => a.status !== 'Completed' && a.status !== 'Cancelled'
  );
  const pendingAccounts = users.filter((u) => u.status === 'pending').length;

  const handleSeedData = async () => {
    if (!firebaseUser) return;
    setSeeding(true);
    setSeedError(null);
    setSeedSuccess(false);
    try {
      await seedHospitalSampleData(firebaseUser.uid);
      setSeedSuccess(true);
    } catch (err) {
      setSeedError(extractReadableError(err));
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Hospital Administration Overview
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            Monitor bed utilization, clinical staffing, patient intake, and staff access permissions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('access')}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            Manage Staff Roles ({pendingAccounts} pending)
          </button>
          <button
            type="button"
            onClick={onOpenScheduleModal}
            className="px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            New Appointment
          </button>
        </div>
      </div>

      {/* One-time Fictional Sample Data Banner */}
      {!loading && departments.length === 0 && !isSeeded && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Database className="w-5 h-5 text-teal-700 mt-0.5 shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Initialize Fictional Hospital Sample Dataset
              </h2>
              <p className="text-xs text-slate-600 mt-1 max-w-2xl">
                Your database is currently empty. Load fictional departments, physicians, patient charts, isolated PII details, and sample appointments to test every workflow immediately.
              </p>
              {seedError && (
                <p className="text-xs text-rose-700 font-medium mt-2">{seedError}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSeedData}
            disabled={seeding}
            className="px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {seeding ? 'Loading Sample Data...' : 'Load Fictional Sample Data'}
          </button>
        </div>
      )}

      {seedSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800">
          Fictional sample hospital data initialized across departments, doctors, patients, and appointments.
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('patients')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Registered Patients</span>
            <Users className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {patients.length}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {patients.filter((p) => p.status === 'Admitted').length} currently admitted
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('appointments')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Active Appointments</span>
            <CalendarClock className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {activeAppointments.length}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {appointments.length} total scheduled records
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('doctors')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Attending Physicians</span>
            <Stethoscope className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {doctors.length}
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {doctors.filter((d) => d.availabilityStatus === 'On Duty').length} on duty right now
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('departments')}
          className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium mb-2">
            <span>Hospital Bed Occupancy</span>
            <Building2 className="w-4 h-4 text-teal-700" />
          </div>
          <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {occupancyPct}%
          </p>
          <p className="text-xs text-slate-500 mt-1 tabular-nums">
            {occupiedBeds} of {totalBeds} beds occupied
          </p>
        </button>
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Department Capacity Table */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Department Capacity & Status
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('departments')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
            >
              <span>Manage Departments</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-2.5 px-5">Department</th>
                  <th className="py-2.5 px-3">Code</th>
                  <th className="py-2.5 px-3 text-right">Beds</th>
                  <th className="py-2.5 px-5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {departments.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 px-5 text-center text-xs text-slate-500">
                      No departments configured yet.
                    </td>
                  </tr>
                ) : (
                  departments.map((dept) => {
                    const ratio = Math.round((dept.occupiedBeds / dept.bedCapacity) * 100);
                    return (
                      <tr key={dept.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-5">
                          <p className="font-medium text-slate-900">{dept.name}</p>
                          <p className="text-xs text-slate-500">{dept.headDoctorName}</p>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-slate-600">{dept.code}</td>
                        <td className="py-3 px-3 text-right font-mono text-xs text-slate-700 tabular-nums">
                          {dept.occupiedBeds}/{dept.bedCapacity} ({ratio}%)
                        </td>
                        <td className="py-3 px-5">
                          <StatusText status={dept.status} />
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Governance & Upcoming Appointments */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Upcoming Appointments
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('appointments')}
              className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {appointments.length === 0 ? (
              <div className="py-8 px-5 text-center text-xs text-slate-500">
                No appointments scheduled.
              </div>
            ) : (
              appointments.slice(0, 5).map((appt) => (
                <div key={appt.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">
                      {appt.patientName}
                    </p>
                    <p className="text-xs text-slate-500 truncate">
                      {appt.doctorName} · {appt.departmentName}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs text-slate-700 tabular-nums">
                      {appt.scheduledDate} · {appt.scheduledTime}
                    </p>
                    <div className="mt-0.5 flex justify-end">
                      <StatusText status={appt.status} />
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Shield className="w-4 h-4 text-teal-700 shrink-0" />
              <span>{users.length} portal user accounts</span>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('access')}
              className="text-xs font-medium text-teal-700 hover:text-teal-900 cursor-pointer whitespace-nowrap"
            >
              Review Access
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
