import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarPlus,
  Edit3,
  Eye,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, extractReadableError, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  sanitizeTagList,
  validatePatientClinicalForm,
  validatePatientSensitiveForm,
  type FieldErrors,
} from '../lib/validation';
import type {
  BloodType,
  Department,
  Doctor,
  Patient,
  PatientGender,
  PatientSensitiveDetails,
  PatientStatus,
} from '../types/hospital';
import { StatusText } from './StatusText';

interface PatientsViewProps {
  patients: Patient[];
  departments: Department[];
  doctors: Doctor[];
  initialSearch?: string;
  onScheduleForPatient: (patient: Patient) => void;
}

const BLOOD_TYPES: BloodType[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Unknown'];
const GENDERS: PatientGender[] = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];
const STATUSES: PatientStatus[] = ['Outpatient', 'Admitted', 'Discharged'];

function generateMrnSuggestion(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `MRN-${num}`;
}

export function PatientsView({
  patients,
  departments,
  doctors,
  initialSearch = '',
  onScheduleForPatient,
}: PatientsViewProps) {
  const { firebaseUser, effectiveRole, isActualAdmin, userProfile } = useAuth();
  const isAdminView = effectiveRole === 'admin';

  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [statusFilter, setStatusFilter] = useState<'All' | PatientStatus>('All');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [sensitiveDetails, setSensitiveDetails] = useState<PatientSensitiveDetails | null>(null);
  const [loadingSensitive, setLoadingSensitive] = useState(false);
  const [sensitiveError, setSensitiveError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [formBannerError, setFormBannerError] = useState<string | null>(null);

  // Form State
  const [mrn, setMrn] = useState('');
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState<PatientGender>('Female');
  const [bloodType, setBloodType] = useState<BloodType>('O+');
  const [departmentId, setDepartmentId] = useState('');
  const [primaryDoctorId, setPrimaryDoctorId] = useState('');
  const [status, setStatus] = useState<PatientStatus>('Outpatient');
  const [allergiesRaw, setAllergiesRaw] = useState('');
  const [chronicConditionsRaw, setChronicConditionsRaw] = useState('');
  const [triageNotes, setTriageNotes] = useState('');

  // Admin-Only Sensitive PII Form State
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [insuranceProvider, setInsuranceProvider] = useState('');
  const [policyNumber, setPolicyNumber] = useState('');
  const [nationalIdLast4, setNationalIdLast4] = useState('');

  const [fieldErrors, setFieldErrors] = useState<FieldErrors<string>>({});

  useEffect(() => {
    if (initialSearch) {
      setSearchTerm(initialSearch);
    }
  }, [initialSearch]);

  const deptMap = useMemo(() => {
    const map = new Map<string, Department>();
    departments.forEach((d) => map.set(d.id, d));
    return map;
  }, [departments]);

  const doctorMap = useMemo(() => {
    const map = new Map<string, Doctor>();
    doctors.forEach((d) => map.set(d.id, d));
    return map;
  }, [doctors]);

  const filteredPatients = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return patients.filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (!q) return true;
      const deptName = deptMap.get(p.departmentId)?.name.toLowerCase() ?? '';
      const docName = doctorMap.get(p.primaryDoctorId)?.fullName.toLowerCase() ?? '';
      return (
        p.fullName.toLowerCase().includes(q) ||
        p.mrn.toLowerCase().includes(q) ||
        p.bloodType.toLowerCase().includes(q) ||
        deptName.includes(q) ||
        docName.includes(q)
      );
    });
  }, [patients, searchTerm, statusFilter, deptMap, doctorMap]);

  // Fetch isolated PII only when Admin opens a patient detail drawer
  useEffect(() => {
    let active = true;
    if (!selectedPatient) {
      setSensitiveDetails(null);
      setSensitiveError(null);
      return;
    }
    if (!isAdminView || !isActualAdmin) {
      setSensitiveDetails(null);
      setSensitiveError(null);
      return;
    }

    const fetchSensitive = async () => {
      setLoadingSensitive(true);
      setSensitiveError(null);
      try {
        const snap = await getDoc(doc(db, 'patients', selectedPatient.id, 'sensitive', 'details'));
        if (!active) return;
        setSensitiveDetails(snap.exists() ? (snap.data() as PatientSensitiveDetails) : null);
      } catch (err) {
        if (!active) return;
        try {
          handleFirestoreError(
            err,
            OperationType.GET,
            `patients/${selectedPatient.id}/sensitive/details`
          );
        } catch (wrapped) {
          setSensitiveError(extractReadableError(wrapped));
        }
      } finally {
        if (active) setLoadingSensitive(false);
      }
    };

    void fetchSensitive();
    return () => {
      active = false;
    };
  }, [selectedPatient, isAdminView, isActualAdmin]);

  const openCreateModal = () => {
    const defaultDept =
      userProfile?.assignedDepartmentId &&
      userProfile.assignedDepartmentId !== 'all' &&
      userProfile.assignedDepartmentId !== 'none'
        ? userProfile.assignedDepartmentId
        : departments[0]?.id ?? '';
    const matchingDoctor =
      doctors.find((d) => d.departmentId === defaultDept)?.id ?? doctors[0]?.id ?? '';

    setEditingPatient(null);
    setMrn(generateMrnSuggestion());
    setFullName('');
    setDateOfBirth('');
    setGender('Female');
    setBloodType('O+');
    setDepartmentId(defaultDept);
    setPrimaryDoctorId(matchingDoctor);
    setStatus('Outpatient');
    setAllergiesRaw('');
    setChronicConditionsRaw('');
    setTriageNotes('');
    setPhone('');
    setEmail('');
    setAddress('');
    setEmergencyContactName('');
    setEmergencyContactPhone('');
    setInsuranceProvider('');
    setPolicyNumber('');
    setNationalIdLast4('');
    setFieldErrors({});
    setFormBannerError(null);
    setModalOpen(true);
  };

  const openEditModal = async (patient: Patient) => {
    setEditingPatient(patient);
    setMrn(patient.mrn);
    setFullName(patient.fullName);
    setDateOfBirth(patient.dateOfBirth);
    setGender(patient.gender);
    setBloodType(patient.bloodType);
    setDepartmentId(patient.departmentId);
    setPrimaryDoctorId(patient.primaryDoctorId);
    setStatus(patient.status);
    setAllergiesRaw(patient.allergies.join(', '));
    setChronicConditionsRaw(patient.chronicConditions.join(', '));
    setTriageNotes(patient.triageNotes);
    setFieldErrors({});
    setFormBannerError(null);

    if (isAdminView && isActualAdmin) {
      try {
        const snap = await getDoc(doc(db, 'patients', patient.id, 'sensitive', 'details'));
        if (snap.exists()) {
          const s = snap.data() as PatientSensitiveDetails;
          setPhone(s.phone);
          setEmail(s.email);
          setAddress(s.address);
          setEmergencyContactName(s.emergencyContactName);
          setEmergencyContactPhone(s.emergencyContactPhone);
          setInsuranceProvider(s.insuranceProvider);
          setPolicyNumber(s.policyNumber);
          setNationalIdLast4(s.nationalIdLast4);
        } else {
          setPhone('');
          setEmail('');
          setAddress('');
          setEmergencyContactName('');
          setEmergencyContactPhone('');
          setInsuranceProvider('');
          setPolicyNumber('');
          setNationalIdLast4('');
        }
      } catch (err) {
        setFormBannerError(extractReadableError(err));
      }
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;

    const clinicalErrors = validatePatientClinicalForm({
      mrn,
      fullName,
      dateOfBirth,
      departmentId,
      primaryDoctorId,
      allergiesRaw,
      chronicConditionsRaw,
      triageNotes,
    });

    const includeSensitive =
      isAdminView &&
      isActualAdmin &&
      (!editingPatient ||
        phone.trim() ||
        address.trim() ||
        emergencyContactName.trim() ||
        policyNumber.trim() ||
        nationalIdLast4.trim());

    const sensitiveErrors = includeSensitive
      ? validatePatientSensitiveForm({
          phone,
          email,
          address,
          emergencyContactName,
          emergencyContactPhone,
          insuranceProvider,
          policyNumber,
          nationalIdLast4,
        })
      : {};

    const combinedErrors = { ...clinicalErrors, ...sensitiveErrors };
    setFieldErrors(combinedErrors);
    if (Object.keys(combinedErrors).length > 0) {
      setFormBannerError('Please correct the highlighted fields before saving.');
      return;
    }

    setSaving(true);
    setFormBannerError(null);

    const allergies = sanitizeTagList(allergiesRaw);
    const chronicConditions = sanitizeTagList(chronicConditionsRaw);

    try {
      if (!editingPatient) {
        const newId = `pat-${Date.now()}`;
        const patientRef = doc(db, 'patients', newId);
        const clinicalPayload = {
          mrn: mrn.trim().toUpperCase(),
          fullName: fullName.trim(),
          dateOfBirth,
          gender,
          bloodType,
          departmentId,
          primaryDoctorId,
          status,
          allergies,
          chronicConditions,
          triageNotes: triageNotes.trim(),
          createdByUid: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };

        if (includeSensitive) {
          const batch = writeBatch(db);
          batch.set(patientRef, clinicalPayload);
          batch.set(doc(db, 'patients', newId, 'sensitive', 'details'), {
            phone: phone.trim(),
            email: email.trim(),
            address: address.trim(),
            emergencyContactName: emergencyContactName.trim(),
            emergencyContactPhone: emergencyContactPhone.trim(),
            insuranceProvider: insuranceProvider.trim(),
            policyNumber: policyNumber.trim().toUpperCase(),
            nationalIdLast4: nationalIdLast4.trim(),
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
        } else {
          await setDoc(patientRef, clinicalPayload);
        }
      } else {
        const patientRef = doc(db, 'patients', editingPatient.id);
        if (isAdminView && isActualAdmin) {
          const batch = writeBatch(db);
          batch.update(patientRef, {
            mrn: mrn.trim().toUpperCase(),
            fullName: fullName.trim(),
            dateOfBirth,
            gender,
            bloodType,
            departmentId,
            primaryDoctorId,
            status,
            allergies,
            chronicConditions,
            triageNotes: triageNotes.trim(),
            updatedAt: serverTimestamp(),
          });
          if (includeSensitive) {
            batch.set(doc(db, 'patients', editingPatient.id, 'sensitive', 'details'), {
              phone: phone.trim(),
              email: email.trim(),
              address: address.trim(),
              emergencyContactName: emergencyContactName.trim(),
              emergencyContactPhone: emergencyContactPhone.trim(),
              insuranceProvider: insuranceProvider.trim(),
              policyNumber: policyNumber.trim().toUpperCase(),
              nationalIdLast4: nationalIdLast4.trim(),
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        } else {
          // Staff clinical-only update (enforced by Firestore rules)
          await updateDoc(patientRef, {
            departmentId,
            primaryDoctorId,
            status,
            allergies,
            chronicConditions,
            triageNotes: triageNotes.trim(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      setModalOpen(false);
      if (selectedPatient && editingPatient && selectedPatient.id === editingPatient.id) {
        setSelectedPatient(null);
      }
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          editingPatient ? OperationType.UPDATE : OperationType.CREATE,
          editingPatient ? `patients/${editingPatient.id}` : 'patients'
        );
      } catch (wrapped) {
        setFormBannerError(extractReadableError(wrapped));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePatient = async (patientId: string) => {
    try {
      await deleteDoc(doc(db, 'patients', patientId));
      setConfirmDeleteId(null);
      if (selectedPatient?.id === patientId) {
        setSelectedPatient(null);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `patients/${patientId}`);
      } catch (wrapped) {
        setSensitiveError(extractReadableError(wrapped));
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Patient Records
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isAdminView
              ? 'Manage clinical summaries and restricted patient contact, emergency, and insurance PII.'
              : 'Search clinical summaries, update triage notes, and schedule patient appointments.'}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          disabled={departments.length === 0 || doctors.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Register Patient</span>
        </button>
      </div>

      {(departments.length === 0 || doctors.length === 0) && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
          At least one department and one attending physician must exist before registering new patients.
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by patient name, MRN, blood type, doctor..."
            aria-label="Search patients"
            className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', ...STATUSES] as const).map((tab) => (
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

      {/* Patient Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-5">MRN</th>
                <th className="py-3 px-3">Patient</th>
                <th className="py-3 px-3">DOB / Blood</th>
                <th className="py-3 px-3">Department & Physician</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 px-5 text-center text-xs text-slate-500">
                    {patients.length === 0
                      ? 'No patient records found. Register a patient or load sample hospital data from the Admin Dashboard.'
                      : 'No patients match your current search or filter.'}
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => {
                  const dept = deptMap.get(patient.departmentId);
                  const doctor = doctorMap.get(patient.primaryDoctorId);
                  return (
                    <tr key={patient.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                        {patient.mrn}
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-medium text-slate-900">{patient.fullName}</p>
                        <p className="text-xs text-slate-500">
                          {patient.gender}
                          {patient.allergies.length > 0
                            ? ` · Allergies: ${patient.allergies.join(', ')}`
                            : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="font-mono text-xs text-slate-700 tabular-nums">
                          {patient.dateOfBirth}
                        </p>
                        <p className="text-xs text-slate-500">Blood: {patient.bloodType}</p>
                      </td>
                      <td className="py-3.5 px-3">
                        <p className="text-slate-900">{dept?.name ?? patient.departmentId}</p>
                        <p className="text-xs text-slate-500">
                          {doctor?.fullName ?? patient.primaryDoctorId}
                        </p>
                      </td>
                      <td className="py-3.5 px-3">
                        <StatusText status={patient.status} />
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedPatient(patient)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Chart</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void openEditModal(patient)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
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

      {/* Slide-Over Patient Chart Drawer */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setSelectedPatient(null)}
            aria-hidden="true"
          />
          <div className="relative w-full max-w-xl bg-white h-full overflow-y-auto border-l border-slate-200 p-6 z-10 flex flex-col">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
              <div>
                <p className="font-mono text-xs text-teal-700 font-medium">
                  {selectedPatient.mrn}
                </p>
                <h2 className="font-display text-xl font-bold text-slate-900 mt-0.5">
                  {selectedPatient.fullName}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  DOB {selectedPatient.dateOfBirth} · {selectedPatient.gender} · Blood {selectedPatient.bloodType}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                aria-label="Close patient chart"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-5 space-y-6 flex-1">
              {/* Clinical Overview */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Clinical Summary
                  </h3>
                  <StatusText status={selectedPatient.status} />
                </div>
                <div className="grid grid-cols-2 gap-4 p-4 bg-slate-50 border border-slate-200 rounded-lg text-sm">
                  <div>
                    <p className="text-xs text-slate-500">Department</p>
                    <p className="font-medium text-slate-900 mt-0.5">
                      {deptMap.get(selectedPatient.departmentId)?.name ?? selectedPatient.departmentId}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Primary Physician</p>
                    <p className="font-medium text-slate-900 mt-0.5">
                      {doctorMap.get(selectedPatient.primaryDoctorId)?.fullName ?? selectedPatient.primaryDoctorId}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Recorded Allergies</p>
                    <p className="text-slate-900 mt-0.5">
                      {selectedPatient.allergies.length > 0
                        ? selectedPatient.allergies.join(', ')
                        : 'No known allergies'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Chronic Conditions</p>
                    <p className="text-slate-900 mt-0.5">
                      {selectedPatient.chronicConditions.length > 0
                        ? selectedPatient.chronicConditions.join(', ')
                        : 'None documented'}
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-700 mb-1">Clinical & Triage Notes</p>
                  <p className="text-sm text-slate-700 bg-white border border-slate-200 rounded-lg p-3.5 leading-relaxed">
                    {selectedPatient.triageNotes || 'No triage notes recorded.'}
                  </p>
                </div>
              </section>

              {/* Protected Sensitive Information Section */}
              <section className="pt-4 border-t border-slate-200 space-y-3">
                <div className="flex items-center gap-2">
                  <Lock className="w-4 h-4 text-teal-700" />
                  <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    Protected Contact, Emergency & Insurance PII
                  </h3>
                </div>

                {!isAdminView ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 leading-relaxed">
                    Restricted Information: Phone numbers, residential address, emergency contacts, insurance policy numbers, and national ID digits are isolated by server-side access rules and accessible only to authorized Administrators.
                  </div>
                ) : loadingSensitive ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
                    Loading restricted patient details...
                  </div>
                ) : sensitiveError ? (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                    {sensitiveError}
                  </div>
                ) : !sensitiveDetails ? (
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-500">
                    No sensitive contact or insurance record saved for this patient yet. Click Edit to add protected details.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs">
                    <div>
                      <p className="text-slate-500">Phone</p>
                      <p className="font-mono text-slate-900 mt-0.5">{sensitiveDetails.phone}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Email</p>
                      <p className="text-slate-900 mt-0.5 truncate">
                        {sensitiveDetails.email || 'Not provided'}
                      </p>
                    </div>
                    <div className="sm:col-span-2">
                      <p className="text-slate-500">Residential Address</p>
                      <p className="text-slate-900 mt-0.5">{sensitiveDetails.address}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Emergency Contact</p>
                      <p className="text-slate-900 mt-0.5">{sensitiveDetails.emergencyContactName}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Emergency Phone</p>
                      <p className="font-mono text-slate-900 mt-0.5">
                        {sensitiveDetails.emergencyContactPhone}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Insurance & Policy</p>
                      <p className="text-slate-900 mt-0.5">
                        {sensitiveDetails.insuranceProvider} ·{' '}
                        <span className="font-mono">{sensitiveDetails.policyNumber}</span>
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">National ID (Masked)</p>
                      <p className="font-mono text-slate-900 mt-0.5">
                        •••-••-{sensitiveDetails.nationalIdLast4}
                      </p>
                    </div>
                  </div>
                )}
              </section>
            </div>

            <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onScheduleForPatient(selectedPatient)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
                >
                  <CalendarPlus className="w-4 h-4" />
                  <span>Schedule Appointment</span>
                </button>
                <button
                  type="button"
                  onClick={() => void openEditModal(selectedPatient)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  Edit Record
                </button>
              </div>

              {isAdminView && (
                <div>
                  {confirmDeleteId === selectedPatient.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDeletePatient(selectedPatient.id)}
                        className="px-3 py-2 text-xs font-medium text-white bg-rose-600 hover:bg-rose-700 rounded-lg cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedPatient.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Patient Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white border border-slate-200 rounded-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-5">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900">
                  {editingPatient ? `Update Patient: ${editingPatient.fullName}` : 'Register New Patient'}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingPatient && !isAdminView
                    ? 'Staff clearance allows updating department, physician, status, allergies, conditions, and triage notes.'
                    : 'Use fictional sample data only. All fields are validated against hospital schema limits.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-2 text-slate-500 hover:text-slate-900 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              {formBannerError && (
                <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-800">
                  {formBannerError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Medical Record Number (MRN)
                  </label>
                  <input
                    type="text"
                    value={mrn}
                    onChange={(e) => setMrn(e.target.value.toUpperCase())}
                    disabled={Boolean(editingPatient && !isAdminView)}
                    placeholder="MRN-204819"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {fieldErrors.mrn && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.mrn}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    disabled={Boolean(editingPatient && !isAdminView)}
                    placeholder="Fictional patient name"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {fieldErrors.fullName && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.fullName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Date of Birth
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    disabled={Boolean(editingPatient && !isAdminView)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  {fieldErrors.dateOfBirth && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.dateOfBirth}</p>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Gender</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value as PatientGender)}
                      disabled={Boolean(editingPatient && !isAdminView)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 bg-white"
                    >
                      {GENDERS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Blood Type
                    </label>
                    <select
                      value={bloodType}
                      onChange={(e) => setBloodType(e.target.value as BloodType)}
                      disabled={Boolean(editingPatient && !isAdminView)}
                      className="w-full px-2.5 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100 bg-white"
                    >
                      {BLOOD_TYPES.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Assigned Department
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Primary Physician
                  </label>
                  <select
                    value={primaryDoctorId}
                    onChange={(e) => setPrimaryDoctorId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="">Select physician...</option>
                    {doctors.map((docItem) => (
                      <option key={docItem.id} value={docItem.id}>
                        {docItem.fullName} ({docItem.departmentName})
                      </option>
                    ))}
                  </select>
                  {fieldErrors.primaryDoctorId && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.primaryDoctorId}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Care Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as PatientStatus)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Allergies (comma-separated, max 10)
                  </label>
                  <input
                    type="text"
                    value={allergiesRaw}
                    onChange={(e) => setAllergiesRaw(e.target.value)}
                    placeholder="e.g. Penicillin, Latex"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.allergiesRaw && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.allergiesRaw}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Chronic Conditions (comma-separated, max 10)
                  </label>
                  <input
                    type="text"
                    value={chronicConditionsRaw}
                    onChange={(e) => setChronicConditionsRaw(e.target.value)}
                    placeholder="e.g. Hypertension, Type 2 Diabetes"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.chronicConditionsRaw && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.chronicConditionsRaw}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Clinical & Triage Notes
                  </label>
                  <textarea
                    rows={3}
                    value={triageNotes}
                    onChange={(e) => setTriageNotes(e.target.value)}
                    placeholder="Brief clinical summary or triage observations..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.triageNotes && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.triageNotes}</p>
                  )}
                </div>
              </div>

              {/* Admin-Only Sensitive PII Section */}
              {isAdminView && isActualAdmin && (
                <div className="pt-4 border-t border-slate-200 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <Lock className="w-3.5 h-3.5 text-teal-700" />
                    <span>Restricted Contact & Insurance Details (Admin Only)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                      <input
                        type="text"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 (555) 019-2834"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      {fieldErrors.phone && (
                        <p className="text-xs text-rose-600 mt-1">{fieldErrors.phone}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Email (Optional)
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="patient.fictional@example.org"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      {fieldErrors.email && (
                        <p className="text-xs text-rose-600 mt-1">{fieldErrors.email}</p>
                      )}
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Residential Address
                      </label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="123 Oakwood Ave, Suite 4"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      {fieldErrors.address && (
                        <p className="text-xs text-rose-600 mt-1">{fieldErrors.address}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Emergency Contact Name
                      </label>
                      <input
                        type="text"
                        value={emergencyContactName}
                        onChange={(e) => setEmergencyContactName(e.target.value)}
                        placeholder="Name (Relationship)"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      {fieldErrors.emergencyContactName && (
                        <p className="text-xs text-rose-600 mt-1">
                          {fieldErrors.emergencyContactName}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Emergency Contact Phone
                      </label>
                      <input
                        type="text"
                        value={emergencyContactPhone}
                        onChange={(e) => setEmergencyContactPhone(e.target.value)}
                        placeholder="+1 (555) 019-9900"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      {fieldErrors.emergencyContactPhone && (
                        <p className="text-xs text-rose-600 mt-1">
                          {fieldErrors.emergencyContactPhone}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Insurance Provider
                      </label>
                      <input
                        type="text"
                        value={insuranceProvider}
                        onChange={(e) => setInsuranceProvider(e.target.value)}
                        placeholder="Pacific Mutual Health"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                      {fieldErrors.insuranceProvider && (
                        <p className="text-xs text-rose-600 mt-1">{fieldErrors.insuranceProvider}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2">
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Policy Number
                        </label>
                        <input
                          type="text"
                          value={policyNumber}
                          onChange={(e) => setPolicyNumber(e.target.value.toUpperCase())}
                          placeholder="PMH-10293"
                          className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                        {fieldErrors.policyNumber && (
                          <p className="text-xs text-rose-600 mt-1">{fieldErrors.policyNumber}</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          ID Last 4
                        </label>
                        <input
                          type="text"
                          maxLength={4}
                          value={nationalIdLast4}
                          onChange={(e) => setNationalIdLast4(e.target.value)}
                          placeholder="4821"
                          className="w-full px-2.5 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                        />
                        {fieldErrors.nationalIdLast4 && (
                          <p className="text-xs text-rose-600 mt-1">{fieldErrors.nationalIdLast4}</p>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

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
                  {saving
                    ? 'Saving Record...'
                    : editingPatient
                      ? 'Save Changes'
                      : 'Register Patient'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
