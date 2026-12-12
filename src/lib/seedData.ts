import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';

function formatOffsetDate(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export async function checkSeedStatus(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'seedStatus'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'meta/seedStatus');
  }
}

export async function seedHospitalSampleData(adminUid: string): Promise<void> {
  const alreadySeeded = await checkSeedStatus();
  if (alreadySeeded) {
    throw new Error('Sample hospital data has already been initialized.');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  const departments = [
    {
      id: 'dept-cardiology',
      name: 'Cardiology & Vascular Care',
      code: 'CARD-01',
      floor: '3rd Floor, East Wing',
      headDoctorName: 'Dr. Arthur Baines',
      bedCapacity: 36,
      occupiedBeds: 27,
      status: 'Operational',
      description: 'Non-invasive diagnostics, cardiac telemetry, and interventional cardiology care.',
    },
    {
      id: 'dept-pediatrics',
      name: 'Pediatrics & Family Medicine',
      code: 'PEDS-02',
      floor: '2nd Floor, North Wing',
      headDoctorName: 'Dr. Sarah Jenkins',
      bedCapacity: 28,
      occupiedBeds: 19,
      status: 'Operational',
      description: 'Primary pediatric care, adolescent wellness, and family clinical consultations.',
    },
    {
      id: 'dept-orthopedics',
      name: 'Orthopedics & Rehabilitation',
      code: 'ORTH-03',
      floor: '4th Floor, West Wing',
      headDoctorName: 'Dr. Marcus Vance',
      bedCapacity: 24,
      occupiedBeds: 22,
      status: 'At Capacity',
      description: 'Musculoskeletal surgery, sports injury recovery, and physical rehabilitation.',
    },
    {
      id: 'dept-neurology',
      name: 'Neurology & Stroke Unit',
      code: 'NEUR-04',
      floor: '5th Floor, East Wing',
      headDoctorName: 'Dr. Priya Nair',
      bedCapacity: 20,
      occupiedBeds: 12,
      status: 'Operational',
      description: 'Neurological evaluation, migraine clinic, and acute neurovascular monitoring.',
    },
  ];

  for (const dept of departments) {
    const { id, ...fields } = dept;
    batch.set(doc(db, 'departments', id), {
      ...fields,
      createdAt: now,
      updatedAt: now,
    });
  }

  const doctors = [
    {
      id: 'doc-arthur-baines',
      fullName: 'Dr. Arthur Baines',
      specialty: 'Interventional Cardiology',
      departmentId: 'dept-cardiology',
      departmentName: 'Cardiology & Vascular Care',
      licenseNumber: 'MD-40912-CA',
      availabilityStatus: 'On Duty',
      consultationRoom: 'Suite 304',
      shiftHours: '08:00 - 16:30',
      avatarVariant: 'senior',
    },
    {
      id: 'doc-sarah-jenkins',
      fullName: 'Dr. Sarah Jenkins',
      specialty: 'Pediatric & Adolescent Medicine',
      departmentId: 'dept-pediatrics',
      departmentName: 'Pediatrics & Family Medicine',
      licenseNumber: 'MD-51820-PD',
      availabilityStatus: 'On Duty',
      consultationRoom: 'Suite 210',
      shiftHours: '07:30 - 15:30',
      avatarVariant: 'physician',
    },
    {
      id: 'doc-marcus-vance',
      fullName: 'Dr. Marcus Vance',
      specialty: 'Orthopedic Spine Surgery',
      departmentId: 'dept-orthopedics',
      departmentName: 'Orthopedics & Rehabilitation',
      licenseNumber: 'MD-33910-OR',
      availabilityStatus: 'In Surgery',
      consultationRoom: 'OR-2 / Suite 402',
      shiftHours: '07:00 - 17:00',
      avatarVariant: 'initials',
    },
    {
      id: 'doc-priya-nair',
      fullName: 'Dr. Priya Nair',
      specialty: 'Clinical Neurology',
      departmentId: 'dept-neurology',
      departmentName: 'Neurology & Stroke Unit',
      licenseNumber: 'MD-62104-NR',
      availabilityStatus: 'On Call',
      consultationRoom: 'Suite 508',
      shiftHours: '09:00 - 18:00',
      avatarVariant: 'initials',
    },
    {
      id: 'doc-daniel-okafor',
      fullName: 'Dr. Daniel Okafor',
      specialty: 'Electrophysiology',
      departmentId: 'dept-cardiology',
      departmentName: 'Cardiology & Vascular Care',
      licenseNumber: 'MD-71249-CA',
      availabilityStatus: 'On Duty',
      consultationRoom: 'Suite 312',
      shiftHours: '10:00 - 18:30',
      avatarVariant: 'initials',
    },
  ];

  for (const doctor of doctors) {
    const { id, ...fields } = doctor;
    batch.set(doc(db, 'doctors', id), {
      ...fields,
      createdAt: now,
      updatedAt: now,
    });
  }

  const patients = [
    {
      id: 'pat-101',
      mrn: 'MRN-204819',
      fullName: 'Eleanor Vance',
      dateOfBirth: '1964-08-14',
      gender: 'Female',
      bloodType: 'A+',
      departmentId: 'dept-cardiology',
      primaryDoctorId: 'doc-arthur-baines',
      status: 'Outpatient',
      allergies: ['Penicillin', 'Contrast Dye'],
      chronicConditions: ['Atrial Fibrillation', 'Hypertension'],
      triageNotes: 'Routine 12-lead ECG follow-up. Resting BP 128/78 mmHg; medication adherence verified.',
      sensitive: {
        phone: '+1 (555) 234-8812',
        email: 'eleanor.vance.fictional@example.org',
        address: '418 Maple Ridge Ave, Apt 4B, Oakwood',
        emergencyContactName: 'Thomas Vance (Spouse)',
        emergencyContactPhone: '+1 (555) 234-8819',
        insuranceProvider: 'Pacific Mutual Health',
        policyNumber: 'PMH-8841209',
        nationalIdLast4: '4821',
      },
    },
    {
      id: 'pat-102',
      mrn: 'MRN-309412',
      fullName: 'Lucas Alvarez',
      dateOfBirth: '2015-03-22',
      gender: 'Male',
      bloodType: 'O+',
      departmentId: 'dept-pediatrics',
      primaryDoctorId: 'doc-sarah-jenkins',
      status: 'Outpatient',
      allergies: ['Peanuts'],
      chronicConditions: ['Mild Asthma'],
      triageNotes: 'Annual pediatric respiratory check. Peak flow nominal; inhaler refill requested.',
      sensitive: {
        phone: '+1 (555) 481-0291',
        email: 'alvarez.family.fictional@example.org',
        address: '922 Birchwood Lane, Oakwood',
        emergencyContactName: 'Camila Alvarez (Mother)',
        emergencyContactPhone: '+1 (555) 481-0299',
        insuranceProvider: 'Horizon Care Select',
        policyNumber: 'HCS-1920442',
        nationalIdLast4: '1934',
      },
    },
    {
      id: 'pat-103',
      mrn: 'MRN-417205',
      fullName: 'Hannah Lindqvist',
      dateOfBirth: '1981-11-05',
      gender: 'Female',
      bloodType: 'B-',
      departmentId: 'dept-orthopedics',
      primaryDoctorId: 'doc-marcus-vance',
      status: 'Admitted',
      allergies: [],
      chronicConditions: ['Lumbar Disc Herniation'],
      triageNotes: 'Post-operative day 1 microdiscectomy recovery. Mobilizing with physical therapy.',
      sensitive: {
        phone: '+1 (555) 790-3341',
        email: 'hannah.l.fictional@example.org',
        address: '1504 Cedar Heights Blvd, Oakwood',
        emergencyContactName: 'Erik Lindqvist (Brother)',
        emergencyContactPhone: '+1 (555) 790-3345',
        insuranceProvider: 'Northstar Medical Plan',
        policyNumber: 'NMP-5510293',
        nationalIdLast4: '7702',
      },
    },
    {
      id: 'pat-104',
      mrn: 'MRN-512890',
      fullName: 'Samuel Chen',
      dateOfBirth: '1973-01-29',
      gender: 'Male',
      bloodType: 'AB+',
      departmentId: 'dept-neurology',
      primaryDoctorId: 'doc-priya-nair',
      status: 'Outpatient',
      allergies: ['Sulfa Drugs'],
      chronicConditions: ['Chronic Migraine'],
      triageNotes: 'Evaluating response to preventative CGRP therapy over the past 8 weeks.',
      sensitive: {
        phone: '+1 (555) 612-7740',
        email: 'samuel.chen.fictional@example.org',
        address: '77 Harbor View Terrace, Oakwood',
        emergencyContactName: 'Mei Chen (Spouse)',
        emergencyContactPhone: '+1 (555) 612-7748',
        insuranceProvider: 'Pacific Mutual Health',
        policyNumber: 'PMH-3029184',
        nationalIdLast4: '6410',
      },
    },
    {
      id: 'pat-105',
      mrn: 'MRN-619044',
      fullName: 'Miriam Goldstein',
      dateOfBirth: '1952-06-17',
      gender: 'Female',
      bloodType: 'O-',
      departmentId: 'dept-cardiology',
      primaryDoctorId: 'doc-daniel-okafor',
      status: 'Admitted',
      allergies: ['Aspirin'],
      chronicConditions: ['Bradycardia', 'Type 2 Diabetes'],
      triageNotes: 'Telemetry monitoring after dual-chamber pacemaker check. Stable rhythm at 68 bpm.',
      sensitive: {
        phone: '+1 (555) 901-4420',
        email: 'miriam.g.fictional@example.org',
        address: '2840 Willow Creek Rd, Oakwood',
        emergencyContactName: 'David Goldstein (Son)',
        emergencyContactPhone: '+1 (555) 901-4429',
        insuranceProvider: 'Federal Senior Care',
        policyNumber: 'FSC-7742108',
        nationalIdLast4: '3359',
      },
    },
    {
      id: 'pat-106',
      mrn: 'MRN-728311',
      fullName: 'Jordan Mercer',
      dateOfBirth: '1994-09-03',
      gender: 'Non-binary',
      bloodType: 'A-',
      departmentId: 'dept-orthopedics',
      primaryDoctorId: 'doc-marcus-vance',
      status: 'Discharged',
      allergies: ['Latex'],
      chronicConditions: [],
      triageNotes: 'Cleared from outpatient orthopedic brace check; follow up in 6 weeks as needed.',
      sensitive: {
        phone: '+1 (555) 342-9901',
        email: 'jordan.mercer.fictional@example.org',
        address: '612 Pine Street, Unit 12, Oakwood',
        emergencyContactName: 'Robin Mercer (Parent)',
        emergencyContactPhone: '+1 (555) 342-9908',
        insuranceProvider: 'Horizon Care Select',
        policyNumber: 'HCS-9018423',
        nationalIdLast4: '9125',
      },
    },
  ];

  for (const patient of patients) {
    const { id, sensitive, ...clinicalFields } = patient;
    batch.set(doc(db, 'patients', id), {
      ...clinicalFields,
      createdByUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
    batch.set(doc(db, 'patients', id, 'sensitive', 'details'), {
      ...sensitive,
      updatedAt: now,
    });
  }

  const today = formatOffsetDate(0);
  const tomorrow = formatOffsetDate(1);
  const inTwoDays = formatOffsetDate(2);

  const appointments = [
    {
      id: 'appt-201',
      patientId: 'pat-101',
      patientName: 'Eleanor Vance',
      patientMrn: 'MRN-204819',
      doctorId: 'doc-arthur-baines',
      doctorName: 'Dr. Arthur Baines',
      departmentId: 'dept-cardiology',
      departmentName: 'Cardiology & Vascular Care',
      scheduledDate: today,
      scheduledTime: '09:30',
      visitType: 'Follow-up',
      reason: 'Quarterly arrhythmia review & 12-lead ECG',
      status: 'Checked In',
      notes: 'Patient arrived 10 minutes early; vitals recorded at triage desk.',
    },
    {
      id: 'appt-202',
      patientId: 'pat-102',
      patientName: 'Lucas Alvarez',
      patientMrn: 'MRN-309412',
      doctorId: 'doc-sarah-jenkins',
      doctorName: 'Dr. Sarah Jenkins',
      departmentId: 'dept-pediatrics',
      departmentName: 'Pediatrics & Family Medicine',
      scheduledDate: today,
      scheduledTime: '10:45',
      visitType: 'Consultation',
      reason: 'Pediatric asthma action plan & inhaler check',
      status: 'Scheduled',
      notes: 'Parent bringing spirometry diary from school nurse.',
    },
    {
      id: 'appt-203',
      patientId: 'pat-104',
      patientName: 'Samuel Chen',
      patientMrn: 'MRN-512890',
      doctorId: 'doc-priya-nair',
      doctorName: 'Dr. Priya Nair',
      departmentId: 'dept-neurology',
      departmentName: 'Neurology & Stroke Unit',
      scheduledDate: today,
      scheduledTime: '13:15',
      visitType: 'Follow-up',
      reason: '8-week migraine prevention efficacy check',
      status: 'Scheduled',
      notes: 'Review headache frequency log and blood pressure trend.',
    },
    {
      id: 'appt-204',
      patientId: 'pat-105',
      patientName: 'Miriam Goldstein',
      patientMrn: 'MRN-619044',
      doctorId: 'doc-daniel-okafor',
      doctorName: 'Dr. Daniel Okafor',
      departmentId: 'dept-cardiology',
      departmentName: 'Cardiology & Vascular Care',
      scheduledDate: today,
      scheduledTime: '15:00',
      visitType: 'Diagnostic',
      reason: 'Pacemaker telemetry interrogation',
      status: 'Checked In',
      notes: 'Inpatient bedside telemetry evaluation scheduled.',
    },
    {
      id: 'appt-205',
      patientId: 'pat-103',
      patientName: 'Hannah Lindqvist',
      patientMrn: 'MRN-417205',
      doctorId: 'doc-marcus-vance',
      doctorName: 'Dr. Marcus Vance',
      departmentId: 'dept-orthopedics',
      departmentName: 'Orthopedics & Rehabilitation',
      scheduledDate: tomorrow,
      scheduledTime: '09:00',
      visitType: 'Procedure',
      reason: 'Post-op wound inspection & mobility clearance',
      status: 'Scheduled',
      notes: 'Coordinate with physical therapy unit prior to discharge.',
    },
    {
      id: 'appt-206',
      patientId: 'pat-106',
      patientName: 'Jordan Mercer',
      patientMrn: 'MRN-728311',
      doctorId: 'doc-marcus-vance',
      doctorName: 'Dr. Marcus Vance',
      departmentId: 'dept-orthopedics',
      departmentName: 'Orthopedics & Rehabilitation',
      scheduledDate: inTwoDays,
      scheduledTime: '11:30',
      visitType: 'Follow-up',
      reason: '6-week knee ligament stability evaluation',
      status: 'Scheduled',
      notes: 'Bring recent physical therapy progress summary.',
    },
  ];

  for (const appt of appointments) {
    const { id, ...fields } = appt;
    batch.set(doc(db, 'appointments', id), {
      ...fields,
      createdByUid: adminUid,
      createdAt: now,
      updatedAt: now,
    });
  }

  batch.set(doc(db, 'meta', 'seedStatus'), {
    seeded: true,
    seededByUid: adminUid,
    seededAt: now,
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'batch-seed');
  }
}
