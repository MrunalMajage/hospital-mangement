/**
 * Security Rules Verification Suite (Phase 0 TDD - Dirty Dozen Payloads)
 * Designed for execution against Firebase Firestore Rules Unit Testing / Emulator.
 */

export interface DirtyDozenCase {
  id: string;
  name: string;
  actorRole: 'unverified-admin' | 'staff' | 'pending' | 'admin';
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  payload?: Record<string, unknown>;
  expectedResult: 'PERMISSION_DENIED';
}

export const dirtyDozenCases: DirtyDozenCase[] = [
  {
    id: 'DD-01',
    name: 'Self-Role Escalation on User Registration',
    actorRole: 'pending',
    operation: 'create',
    path: '/users/user-attacker-1',
    payload: {
      uid: 'user-attacker-1',
      email: 'attacker@example.com',
      displayName: 'Attacker',
      role: 'admin',
      status: 'active',
      assignedDepartmentId: 'all',
      jobTitle: 'Fake Admin',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Staff Role Tampering via Update',
    actorRole: 'staff',
    operation: 'update',
    path: '/users/staff-user-1',
    payload: { role: 'admin', status: 'active' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Unverified Email Spoof of Admin Email',
    actorRole: 'unverified-admin',
    operation: 'get',
    path: '/patients/pat-1',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Staff Reading Isolated Patient Sensitive PII',
    actorRole: 'staff',
    operation: 'get',
    path: '/patients/pat-1/sensitive/details',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Staff Attempting to Modify Department Capacity',
    actorRole: 'staff',
    operation: 'update',
    path: '/departments/dept-cardiology',
    payload: { bedCapacity: 999 },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Staff Attempting to Delete Patient Record',
    actorRole: 'staff',
    operation: 'delete',
    path: '/patients/pat-1',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Shadow Ghost Field Injection on Patient',
    actorRole: 'admin',
    operation: 'create',
    path: '/patients/pat-shadow',
    payload: {
      mrn: 'MRN-999111',
      fullName: 'Shadow Patient',
      isVipBypass: true,
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Path Variable ID Poisoning',
    actorRole: 'admin',
    operation: 'create',
    path: '/patients/invalid$id!bad*chars',
    payload: { mrn: 'MRN-100001' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Orphaned Appointment Referencing Missing Patient',
    actorRole: 'staff',
    operation: 'create',
    path: '/appointments/appt-orphan',
    payload: {
      patientId: 'non-existent-patient',
      doctorId: 'doc-1',
      departmentId: 'dept-cardiology',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Staff Mutating Terminal Completed Appointment',
    actorRole: 'staff',
    operation: 'update',
    path: '/appointments/appt-completed-1',
    payload: { status: 'Scheduled' },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Client Timestamp Forgery on Patient Create',
    actorRole: 'staff',
    operation: 'create',
    path: '/patients/pat-backdated',
    payload: {
      mrn: 'MRN-882190',
      createdAt: '2020-01-01T00:00:00Z',
    },
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Unbounded Array Resource Exhaustion',
    actorRole: 'staff',
    operation: 'create',
    path: '/patients/pat-overflow',
    payload: {
      mrn: 'MRN-882191',
      allergies: Array.from({ length: 15 }, (_, idx) => `Allergy ${idx + 1}`),
    },
    expectedResult: 'PERMISSION_DENIED',
  },
];
