import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
import { AuthProvider, useAuth } from './context/AuthContext';
import { db, handleFirestoreError, OperationType } from './lib/firebase';
import type {
  Appointment,
  Department,
  Doctor,
  Patient,
  PortalView,
  UserAccount,
} from './types/hospital';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { PendingAccessView } from './components/PendingAccessView';
import { WorkspaceShell } from './components/WorkspaceShell';
import { AdminDashboard } from './components/AdminDashboard';
import { StaffDashboard } from './components/StaffDashboard';
import { PatientsView } from './components/PatientsView';
import { AppointmentsView } from './components/AppointmentsView';
import { DoctorsView } from './components/DoctorsView';
import { DepartmentsView } from './components/DepartmentsView';
import { AccessControlView } from './components/AccessControlView';

function HospitalPortal() {
  const {
    firebaseUser,
    userProfile,
    authReady,
    isActualAdmin,
    isActiveClinicalUser,
    effectiveRole,
  } = useAuth();

  const [activeView, setActiveView] = useState<PortalView>('dashboard');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [isSeeded, setIsSeeded] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);

  const [patientSearchPreset, setPatientSearchPreset] = useState('');
  const [scheduleSignal, setScheduleSignal] = useState<{
    patient?: Patient | null;
    nonce: number;
  } | null>(null);

  const uid = firebaseUser?.uid;
  const assignedDept = userProfile?.assignedDepartmentId || 'all';

  useEffect(() => {
    if (!authReady || !uid || !isActiveClinicalUser) {
      setDepartments([]);
      setDoctors([]);
      setPatients([]);
      setAppointments([]);
      setUsers([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    const unsubs: (() => void)[] = [];

    // 1. Departments
    unsubs.push(
      onSnapshot(
        query(collection(db, 'departments'), limit(50)),
        (snap) => {
          setDepartments(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Department, 'id'>) }))
          );
          setDataLoading(false);
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'departments')
      )
    );

    // 2. Doctors
    unsubs.push(
      onSnapshot(
        query(collection(db, 'doctors'), limit(100)),
        (snap) => {
          setDoctors(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Doctor, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'doctors')
      )
    );

    // 3. Patients (department-scoped for staff assigned to a single department)
    const patientsQuery =
      !isActualAdmin && assignedDept !== 'all'
        ? query(
            collection(db, 'patients'),
            where('departmentId', '==', assignedDept),
            limit(100)
          )
        : query(collection(db, 'patients'), limit(100));

    unsubs.push(
      onSnapshot(
        patientsQuery,
        (snap) => {
          setPatients(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Patient, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'patients')
      )
    );

    // 4. Appointments (department-scoped for staff assigned to a single department)
    const apptsQuery =
      !isActualAdmin && assignedDept !== 'all'
        ? query(
            collection(db, 'appointments'),
            where('departmentId', '==', assignedDept),
            limit(100)
          )
        : query(collection(db, 'appointments'), limit(100));

    unsubs.push(
      onSnapshot(
        apptsQuery,
        (snap) => {
          setAppointments(
            snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Appointment, 'id'>) }))
          );
        },
        (error) => handleFirestoreError(error, OperationType.LIST, 'appointments')
      )
    );

    // 5. Seed status sentinel
    unsubs.push(
      onSnapshot(
        doc(db, 'meta', 'seedStatus'),
        (snap) => {
          setIsSeeded(snap.exists() && snap.data()?.seeded === true);
        },
        (error) => handleFirestoreError(error, OperationType.GET, 'meta/seedStatus')
      )
    );

    // 6. Admin-only Users list
    if (isActualAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(100)),
          (snap) => {
            setUsers(snap.docs.map((d) => d.data() as UserAccount));
          },
          (error) => handleFirestoreError(error, OperationType.LIST, 'users')
        )
      );
    }

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [authReady, uid, isActiveClinicalUser, isActualAdmin, assignedDept]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-teal-700 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-600">Verifying hospital session...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return <LoginView />;
  }

  if (!isActiveClinicalUser) {
    return <PendingAccessView />;
  }

  const triggerScheduleModal = (patient?: Patient | null) => {
    setActiveView('appointments');
    setScheduleSignal({ patient: patient ?? null, nonce: Date.now() });
  };

  return (
    <WorkspaceShell
      activeView={activeView}
      onNavigate={setActiveView}
      onQuickSchedule={() => triggerScheduleModal(null)}
    >
      {activeView === 'dashboard' &&
        (effectiveRole === 'admin' ? (
          <AdminDashboard
            departments={departments}
            doctors={doctors}
            patients={patients}
            appointments={appointments}
            users={users}
            isSeeded={isSeeded}
            loading={dataLoading}
            onNavigate={setActiveView}
            onOpenScheduleModal={() => triggerScheduleModal(null)}
          />
        ) : (
          <StaffDashboard
            patients={patients}
            appointments={appointments}
            doctors={doctors}
            onNavigate={setActiveView}
            onSearchPatients={(text) => setPatientSearchPreset(text)}
            onOpenScheduleModal={() => triggerScheduleModal(null)}
          />
        ))}

      {activeView === 'patients' && (
        <PatientsView
          patients={patients}
          departments={departments}
          doctors={doctors}
          initialSearch={patientSearchPreset}
          onScheduleForPatient={(p) => triggerScheduleModal(p)}
        />
      )}

      {activeView === 'appointments' && (
        <AppointmentsView
          appointments={appointments}
          patients={patients}
          doctors={doctors}
          departments={departments}
          externalCreateSignal={scheduleSignal}
        />
      )}

      {activeView === 'doctors' && (
        <DoctorsView doctors={doctors} departments={departments} />
      )}

      {activeView === 'departments' && <DepartmentsView departments={departments} />}

      {activeView === 'access' && (
        <AccessControlView
          users={users}
          departments={departments}
          isSeeded={isSeeded}
        />
      )}
    </WorkspaceShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <HospitalPortal />
      </AuthProvider>
    </ErrorBoundary>
  );
}
