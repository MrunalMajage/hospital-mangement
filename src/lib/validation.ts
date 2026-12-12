// Validation rules synchronized verbatim with firebase-blueprint.json & firestore.rules

export const VALIDATION_PATTERNS = {
  id: /^[a-zA-Z0-9_-]+$/,
  deptCode: /^[A-Z0-9-]+$/,
  licenseNumber: /^[A-Z0-9-]+$/,
  mrn: /^MRN-[A-Z0-9-]+$/,
  isoDate: /^\d{4}-\d{2}-\d{2}$/,
  time24h: /^\d{2}:\d{2}$/,
  phone: /^[0-9+()\-\s]+$/,
  policyNumber: /^[A-Z0-9-]+$/,
  nationalIdLast4: /^\d{4}$/,
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
};

export const FIELD_LIMITS = {
  fullName: { min: 2, max: 100 },
  deptName: { min: 2, max: 80 },
  deptCode: { min: 2, max: 12 },
  deptDescription: { min: 4, max: 300 },
  floor: { min: 1, max: 32 },
  specialty: { min: 2, max: 80 },
  licenseNumber: { min: 4, max: 32 },
  consultationRoom: { min: 2, max: 32 },
  shiftHours: { min: 3, max: 48 },
  mrn: { min: 5, max: 24 },
  triageNotes: { max: 600 },
  maxTags: 10,
  tagLength: { min: 1, max: 60 },
  phone: { min: 7, max: 32 },
  email: { max: 160 },
  address: { min: 4, max: 200 },
  insuranceProvider: { min: 2, max: 80 },
  policyNumber: { min: 4, max: 40 },
  reason: { min: 3, max: 240 },
  appointmentNotes: { max: 400 },
  jobTitle: { min: 2, max: 80 },
};

export type FieldErrors<T extends string> = Partial<Record<T, string>>;

export function sanitizeTagList(raw: string): string[] {
  return raw
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .slice(0, FIELD_LIMITS.maxTags)
    .map((item) => item.slice(0, FIELD_LIMITS.tagLength.max));
}

export function isValidCalendarDate(value: string): boolean {
  if (!VALIDATION_PATTERNS.isoDate.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.toISOString().slice(0, 10) === value;
}

export function validateDepartmentForm(input: {
  name: string;
  code: string;
  floor: string;
  headDoctorName: string;
  bedCapacity: number;
  occupiedBeds: number;
  description: string;
}): FieldErrors<'name' | 'code' | 'floor' | 'headDoctorName' | 'bedCapacity' | 'occupiedBeds' | 'description'> {
  const errors: FieldErrors<'name' | 'code' | 'floor' | 'headDoctorName' | 'bedCapacity' | 'occupiedBeds' | 'description'> = {};
  const name = input.name.trim();
  const code = input.code.trim().toUpperCase();
  const floor = input.floor.trim();
  const head = input.headDoctorName.trim();
  const desc = input.description.trim();

  if (name.length < FIELD_LIMITS.deptName.min || name.length > FIELD_LIMITS.deptName.max) {
    errors.name = `Department name must be ${FIELD_LIMITS.deptName.min}–${FIELD_LIMITS.deptName.max} characters.`;
  }
  if (!VALIDATION_PATTERNS.deptCode.test(code) || code.length < FIELD_LIMITS.deptCode.min || code.length > FIELD_LIMITS.deptCode.max) {
    errors.code = 'Code must be 2–12 uppercase letters, numbers, or hyphens (e.g. CARD-01).';
  }
  if (floor.length < FIELD_LIMITS.floor.min || floor.length > FIELD_LIMITS.floor.max) {
    errors.floor = `Floor / wing must be 1–${FIELD_LIMITS.floor.max} characters.`;
  }
  if (head.length < FIELD_LIMITS.fullName.min || head.length > FIELD_LIMITS.deptName.max) {
    errors.headDoctorName = 'Department head name must be 2–80 characters.';
  }
  if (!Number.isInteger(input.bedCapacity) || input.bedCapacity < 1 || input.bedCapacity > 500) {
    errors.bedCapacity = 'Bed capacity must be a whole number between 1 and 500.';
  }
  if (!Number.isInteger(input.occupiedBeds) || input.occupiedBeds < 0 || input.occupiedBeds > input.bedCapacity) {
    errors.occupiedBeds = 'Occupied beds cannot be negative or exceed bed capacity.';
  }
  if (desc.length < FIELD_LIMITS.deptDescription.min || desc.length > FIELD_LIMITS.deptDescription.max) {
    errors.description = `Description must be ${FIELD_LIMITS.deptDescription.min}–${FIELD_LIMITS.deptDescription.max} characters.`;
  }

  return errors;
}

export function validateDoctorForm(input: {
  fullName: string;
  specialty: string;
  departmentId: string;
  licenseNumber: string;
  consultationRoom: string;
  shiftHours: string;
}): FieldErrors<'fullName' | 'specialty' | 'departmentId' | 'licenseNumber' | 'consultationRoom' | 'shiftHours'> {
  const errors: FieldErrors<'fullName' | 'specialty' | 'departmentId' | 'licenseNumber' | 'consultationRoom' | 'shiftHours'> = {};
  const name = input.fullName.trim();
  const specialty = input.specialty.trim();
  const license = input.licenseNumber.trim().toUpperCase();
  const room = input.consultationRoom.trim();
  const shift = input.shiftHours.trim();

  if (name.length < FIELD_LIMITS.fullName.min || name.length > FIELD_LIMITS.fullName.max) {
    errors.fullName = 'Physician name must be 2–100 characters.';
  }
  if (specialty.length < FIELD_LIMITS.specialty.min || specialty.length > FIELD_LIMITS.specialty.max) {
    errors.specialty = 'Specialty must be 2–80 characters.';
  }
  if (!input.departmentId || !VALIDATION_PATTERNS.id.test(input.departmentId)) {
    errors.departmentId = 'Select a valid department.';
  }
  if (!VALIDATION_PATTERNS.licenseNumber.test(license) || license.length < FIELD_LIMITS.licenseNumber.min || license.length > FIELD_LIMITS.licenseNumber.max) {
    errors.licenseNumber = 'License must be 4–32 uppercase letters, digits, or hyphens (e.g. MD-48291).';
  }
  if (room.length < FIELD_LIMITS.consultationRoom.min || room.length > FIELD_LIMITS.consultationRoom.max) {
    errors.consultationRoom = 'Consultation room must be 2–32 characters.';
  }
  if (shift.length < FIELD_LIMITS.shiftHours.min || shift.length > FIELD_LIMITS.shiftHours.max) {
    errors.shiftHours = 'Shift hours must be 3–48 characters (e.g. 08:00 - 16:00).';
  }

  return errors;
}

export function validatePatientClinicalForm(input: {
  mrn: string;
  fullName: string;
  dateOfBirth: string;
  departmentId: string;
  primaryDoctorId: string;
  allergiesRaw: string;
  chronicConditionsRaw: string;
  triageNotes: string;
}): FieldErrors<'mrn' | 'fullName' | 'dateOfBirth' | 'departmentId' | 'primaryDoctorId' | 'allergiesRaw' | 'chronicConditionsRaw' | 'triageNotes'> {
  const errors: FieldErrors<'mrn' | 'fullName' | 'dateOfBirth' | 'departmentId' | 'primaryDoctorId' | 'allergiesRaw' | 'chronicConditionsRaw' | 'triageNotes'> = {};
  const mrn = input.mrn.trim().toUpperCase();
  const fullName = input.fullName.trim();

  if (!VALIDATION_PATTERNS.mrn.test(mrn) || mrn.length < FIELD_LIMITS.mrn.min || mrn.length > FIELD_LIMITS.mrn.max) {
    errors.mrn = 'MRN must start with "MRN-" followed by 1–20 uppercase letters or digits (e.g. MRN-204819).';
  }
  if (fullName.length < FIELD_LIMITS.fullName.min || fullName.length > FIELD_LIMITS.fullName.max) {
    errors.fullName = 'Patient name must be 2–100 characters.';
  }
  if (!isValidCalendarDate(input.dateOfBirth)) {
    errors.dateOfBirth = 'Enter a valid date of birth (YYYY-MM-DD).';
  } else {
    const today = new Date().toISOString().slice(0, 10);
    if (input.dateOfBirth > today) {
      errors.dateOfBirth = 'Date of birth cannot be in the future.';
    }
  }
  if (!input.departmentId || !VALIDATION_PATTERNS.id.test(input.departmentId)) {
    errors.departmentId = 'Select an assigned department.';
  }
  if (!input.primaryDoctorId || !VALIDATION_PATTERNS.id.test(input.primaryDoctorId)) {
    errors.primaryDoctorId = 'Select an attending physician.';
  }
  const allergiesArr = input.allergiesRaw.split(',').map((s) => s.trim()).filter(Boolean);
  if (allergiesArr.length > FIELD_LIMITS.maxTags) {
    errors.allergiesRaw = `Maximum ${FIELD_LIMITS.maxTags} allergy entries allowed.`;
  }
  const conditionsArr = input.chronicConditionsRaw.split(',').map((s) => s.trim()).filter(Boolean);
  if (conditionsArr.length > FIELD_LIMITS.maxTags) {
    errors.chronicConditionsRaw = `Maximum ${FIELD_LIMITS.maxTags} chronic condition entries allowed.`;
  }
  if (input.triageNotes.length > FIELD_LIMITS.triageNotes.max) {
    errors.triageNotes = `Triage notes cannot exceed ${FIELD_LIMITS.triageNotes.max} characters.`;
  }

  return errors;
}

export function validatePatientSensitiveForm(input: {
  phone: string;
  email: string;
  address: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  insuranceProvider: string;
  policyNumber: string;
  nationalIdLast4: string;
}): FieldErrors<'phone' | 'email' | 'address' | 'emergencyContactName' | 'emergencyContactPhone' | 'insuranceProvider' | 'policyNumber' | 'nationalIdLast4'> {
  const errors: FieldErrors<'phone' | 'email' | 'address' | 'emergencyContactName' | 'emergencyContactPhone' | 'insuranceProvider' | 'policyNumber' | 'nationalIdLast4'> = {};
  const phone = input.phone.trim();
  const email = input.email.trim();
  const address = input.address.trim();
  const ecName = input.emergencyContactName.trim();
  const ecPhone = input.emergencyContactPhone.trim();
  const ins = input.insuranceProvider.trim();
  const pol = input.policyNumber.trim().toUpperCase();
  const last4 = input.nationalIdLast4.trim();

  if (!VALIDATION_PATTERNS.phone.test(phone) || phone.length < FIELD_LIMITS.phone.min || phone.length > FIELD_LIMITS.phone.max) {
    errors.phone = 'Enter a valid phone number (7–32 digits/symbols).';
  }
  if (email.length > 0 && (!VALIDATION_PATTERNS.email.test(email) || email.length > FIELD_LIMITS.email.max)) {
    errors.email = 'Enter a valid email address or leave blank.';
  }
  if (address.length < FIELD_LIMITS.address.min || address.length > FIELD_LIMITS.address.max) {
    errors.address = 'Street address must be 4–200 characters.';
  }
  if (ecName.length < FIELD_LIMITS.fullName.min || ecName.length > FIELD_LIMITS.fullName.max) {
    errors.emergencyContactName = 'Emergency contact name must be 2–100 characters.';
  }
  if (!VALIDATION_PATTERNS.phone.test(ecPhone) || ecPhone.length < FIELD_LIMITS.phone.min || ecPhone.length > FIELD_LIMITS.phone.max) {
    errors.emergencyContactPhone = 'Enter a valid emergency contact phone number.';
  }
  if (ins.length < FIELD_LIMITS.insuranceProvider.min || ins.length > FIELD_LIMITS.insuranceProvider.max) {
    errors.insuranceProvider = 'Insurance provider must be 2–80 characters.';
  }
  if (!VALIDATION_PATTERNS.policyNumber.test(pol) || pol.length < FIELD_LIMITS.policyNumber.min || pol.length > FIELD_LIMITS.policyNumber.max) {
    errors.policyNumber = 'Policy number must be 4–40 uppercase letters, digits, or hyphens.';
  }
  if (!VALIDATION_PATTERNS.nationalIdLast4.test(last4)) {
    errors.nationalIdLast4 = 'Enter exactly 4 numeric digits.';
  }

  return errors;
}

export function validateAppointmentForm(input: {
  patientId: string;
  doctorId: string;
  departmentId: string;
  scheduledDate: string;
  scheduledTime: string;
  reason: string;
  notes: string;
}): FieldErrors<'patientId' | 'doctorId' | 'departmentId' | 'scheduledDate' | 'scheduledTime' | 'reason' | 'notes'> {
  const errors: FieldErrors<'patientId' | 'doctorId' | 'departmentId' | 'scheduledDate' | 'scheduledTime' | 'reason' | 'notes'> = {};

  if (!input.patientId || !VALIDATION_PATTERNS.id.test(input.patientId)) {
    errors.patientId = 'Select a registered patient.';
  }
  if (!input.departmentId || !VALIDATION_PATTERNS.id.test(input.departmentId)) {
    errors.departmentId = 'Select a department.';
  }
  if (!input.doctorId || !VALIDATION_PATTERNS.id.test(input.doctorId)) {
    errors.doctorId = 'Select an attending physician.';
  }
  if (!isValidCalendarDate(input.scheduledDate)) {
    errors.scheduledDate = 'Select a valid appointment date.';
  }
  if (!VALIDATION_PATTERNS.time24h.test(input.scheduledTime)) {
    errors.scheduledTime = 'Select a valid 24-hour time (HH:MM).';
  }
  const reason = input.reason.trim();
  if (reason.length < FIELD_LIMITS.reason.min || reason.length > FIELD_LIMITS.reason.max) {
    errors.reason = `Reason for visit must be ${FIELD_LIMITS.reason.min}–${FIELD_LIMITS.reason.max} characters.`;
  }
  if (input.notes.length > FIELD_LIMITS.appointmentNotes.max) {
    errors.notes = `Notes cannot exceed ${FIELD_LIMITS.appointmentNotes.max} characters.`;
  }

  return errors;
}
