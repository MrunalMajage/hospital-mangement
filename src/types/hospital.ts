import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'staff' | 'pending';
export type UserStatus = 'active' | 'pending' | 'suspended';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  assignedDepartmentId: string;
  jobTitle: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type DepartmentStatus = 'Operational' | 'At Capacity' | 'Maintenance';

export interface Department {
  id: string;
  name: string;
  code: string;
  floor: string;
  headDoctorName: string;
  bedCapacity: number;
  occupiedBeds: number;
  status: DepartmentStatus;
  description: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type DoctorAvailability = 'On Duty' | 'In Surgery' | 'On Call' | 'Off Duty';
export type AvatarVariant = 'senior' | 'physician' | 'initials';

export interface Doctor {
  id: string;
  fullName: string;
  specialty: string;
  departmentId: string;
  departmentName: string;
  licenseNumber: string;
  availabilityStatus: DoctorAvailability;
  consultationRoom: string;
  shiftHours: string;
  avatarVariant: AvatarVariant;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PatientGender = 'Female' | 'Male' | 'Non-binary' | 'Prefer not to say';
export type BloodType = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-' | 'Unknown';
export type PatientStatus = 'Outpatient' | 'Admitted' | 'Discharged';

export interface Patient {
  id: string;
  mrn: string;
  fullName: string;
  dateOfBirth: string;
  gender: PatientGender;
  bloodType: BloodType;
  departmentId: string;
  primaryDoctorId: string;
  status: PatientStatus;
  allergies: string[];
  chronicConditions: string[];
  triageNotes: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PatientSensitiveDetails {
  phone: string;
  email: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  insuranceProvider: string;
  policyNumber: string;
  nationalIdLast4: string;
  updatedAt?: Timestamp;
}

export type VisitType = 'Consultation' | 'Follow-up' | 'Urgent Care' | 'Diagnostic' | 'Procedure';
export type AppointmentStatus = 'Scheduled' | 'Checked In' | 'In Progress' | 'Completed' | 'Cancelled';

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  patientMrn: string;
  doctorId: string;
  doctorName: string;
  departmentId: string;
  departmentName: string;
  scheduledDate: string;
  scheduledTime: string;
  visitType: VisitType;
  reason: string;
  status: AppointmentStatus;
  notes: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PortalView =
  | 'dashboard'
  | 'patients'
  | 'appointments'
  | 'doctors'
  | 'departments'
  | 'access';
