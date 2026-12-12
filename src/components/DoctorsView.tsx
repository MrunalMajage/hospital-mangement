import React, { useMemo, useState } from 'react';
import { Edit3, Plus, Search, Trash2, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, extractReadableError, handleFirestoreError, OperationType } from '../lib/firebase';
import { validateDoctorForm, type FieldErrors } from '../lib/validation';
import type { AvatarVariant, Department, Doctor, DoctorAvailability } from '../types/hospital';
import { StatusText } from './StatusText';

interface DoctorsViewProps {
  doctors: Doctor[];
  departments: Department[];
}

const AVAILABILITY_OPTIONS: DoctorAvailability[] = [
  'On Duty',
  'In Surgery',
  'On Call',
  'Off Duty',
];

function DoctorAvatar({ doctor }: { doctor: Doctor }) {
  const [imgFailed, setImgFailed] = useState(false);

  const src =
    doctor.avatarVariant === 'senior'
      ? '/src/assets/images/doctor_portrait_senior_1797059992228.jpg'
      : doctor.avatarVariant === 'physician'
        ? '/src/assets/images/doctor_portrait_physician_1797059995247.jpg'
        : null;

  const initials = doctor.fullName
    .replace(/^Dr\.\s+/i, '')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  if (src && !imgFailed) {
    return (
      <img
        src={src}
        alt={doctor.fullName}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
      />
    );
  }

  return (
    <div className="w-12 h-12 rounded-lg bg-teal-50 border border-teal-200 text-teal-800 font-display font-semibold text-sm flex items-center justify-center shrink-0">
      {initials || 'MD'}
    </div>
  );
}

export function DoctorsView({ doctors, departments }: DoctorsViewProps) {
  const { effectiveRole } = useAuth();
  const isAdminView = effectiveRole === 'admin';

  const [searchTerm, setSearchTerm] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'All' | DoctorAvailability>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [fullName, setFullName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [licenseNumber, setLicenseNumber] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState<DoctorAvailability>('On Duty');
  const [consultationRoom, setConsultationRoom] = useState('');
  const [shiftHours, setShiftHours] = useState('');
  const [avatarVariant, setAvatarVariant] = useState<AvatarVariant>('initials');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<string>>({});

  const filteredDoctors = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return doctors.filter((docItem) => {
      if (availabilityFilter !== 'All' && docItem.availabilityStatus !== availabilityFilter) {
        return false;
      }
      if (!q) return true;
      return (
        docItem.fullName.toLowerCase().includes(q) ||
        docItem.specialty.toLowerCase().includes(q) ||
        docItem.departmentName.toLowerCase().includes(q) ||
        docItem.licenseNumber.toLowerCase().includes(q)
      );
    });
  }, [doctors, searchTerm, availabilityFilter]);

  const openCreateModal = () => {
    setEditingDoctor(null);
    setFullName('');
    setSpecialty('');
    setDepartmentId(departments[0]?.id ?? '');
    setLicenseNumber('');
    setAvailabilityStatus('On Duty');
    setConsultationRoom('');
    setShiftHours('08:00 - 16:30');
    setAvatarVariant('initials');
    setFieldErrors({});
    setBannerError(null);
    setModalOpen(true);
  };

  const openEditModal = (docItem: Doctor) => {
    setEditingDoctor(docItem);
    setFullName(docItem.fullName);
    setSpecialty(docItem.specialty);
    setDepartmentId(docItem.departmentId);
    setLicenseNumber(docItem.licenseNumber);
    setAvailabilityStatus(docItem.availabilityStatus);
    setConsultationRoom(docItem.consultationRoom);
    setShiftHours(docItem.shiftHours);
    setAvatarVariant(docItem.avatarVariant);
    setFieldErrors({});
    setBannerError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateDoctorForm({
      fullName,
      specialty,
      departmentId,
      licenseNumber,
      consultationRoom,
      shiftHours,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBannerError('Please correct the highlighted fields.');
      return;
    }

    const dept = departments.find((d) => d.id === departmentId);
    if (!dept) {
      setBannerError('Selected department was not found.');
      return;
    }

    setSaving(true);
    setBannerError(null);

    try {
      const payload = {
        fullName: fullName.trim(),
        specialty: specialty.trim(),
        departmentId: dept.id,
        departmentName: dept.name,
        licenseNumber: licenseNumber.trim().toUpperCase(),
        availabilityStatus,
        consultationRoom: consultationRoom.trim(),
        shiftHours: shiftHours.trim(),
        avatarVariant,
        updatedAt: serverTimestamp(),
      };

      if (!editingDoctor) {
        const newId = `doc-${Date.now()}`;
        await setDoc(doc(db, 'doctors', newId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'doctors', editingDoctor.id), payload);
      }
      setModalOpen(false);
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          editingDoctor ? OperationType.UPDATE : OperationType.CREATE,
          editingDoctor ? `doctors/${editingDoctor.id}` : 'doctors'
        );
      } catch (wrapped) {
        setBannerError(extractReadableError(wrapped));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (doctorId: string) => {
    try {
      await deleteDoc(doc(db, 'doctors', doctorId));
      setConfirmDeleteId(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `doctors/${doctorId}`);
      } catch (wrapped) {
        setBannerError(extractReadableError(wrapped));
      }
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            Attending Physicians
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isAdminView
              ? 'Manage physician credentials, department assignments, consultation rooms, and duty status.'
              : 'Read-only directory of attending physicians, consultation suites, and current duty status.'}
          </p>
        </div>

        {isAdminView && (
          <button
            type="button"
            onClick={openCreateModal}
            disabled={departments.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Physician</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search physicians by name, specialty, or license..."
            aria-label="Search physicians"
            className="w-full pl-10 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
          {(['All', ...AVAILABILITY_OPTIONS] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setAvailabilityFilter(tab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                availabilityFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {/* Physicians Grid */}
      {filteredDoctors.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No physicians match the current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredDoctors.map((docItem) => (
            <article
              key={docItem.id}
              className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <DoctorAvatar doctor={docItem} />
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-semibold text-slate-900 truncate">
                        {docItem.fullName}
                      </h2>
                      <p className="text-xs text-slate-600 truncate">{docItem.specialty}</p>
                    </div>
                  </div>
                  <StatusText status={docItem.availabilityStatus} />
                </div>

                <dl className="mt-4 pt-4 border-t border-slate-100 grid grid-cols-2 gap-y-2.5 gap-x-3 text-xs">
                  <div>
                    <dt className="text-slate-500">Department</dt>
                    <dd className="font-medium text-slate-900 truncate mt-0.5">
                      {docItem.departmentName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">License</dt>
                    <dd className="font-mono text-slate-800 mt-0.5">{docItem.licenseNumber}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Room</dt>
                    <dd className="text-slate-800 mt-0.5">{docItem.consultationRoom}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Shift Hours</dt>
                    <dd className="font-mono text-slate-800 tabular-nums mt-0.5">
                      {docItem.shiftHours}
                    </dd>
                  </div>
                </dl>
              </div>

              {isAdminView && (
                <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openEditModal(docItem)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit Physician</span>
                  </button>

                  {confirmDeleteId === docItem.id ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleDelete(docItem.id)}
                        className="px-2.5 py-1 text-xs font-medium text-white bg-rose-600 rounded cursor-pointer"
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
                      onClick={() => setConfirmDeleteId(docItem.id)}
                      aria-label={`Remove ${docItem.fullName}`}
                      className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Admin Add/Edit Modal */}
      {modalOpen && isAdminView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setModalOpen(false)}
            aria-hidden="true"
          />
          <div className="relative bg-white border border-slate-200 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-6 z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 mb-5">
              <h2 className="font-display text-lg font-bold text-slate-900">
                {editingDoctor ? `Edit ${editingDoctor.fullName}` : 'Add Attending Physician'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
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
                <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Dr. Jordan Ellis"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {fieldErrors.fullName && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.fullName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Specialty
                  </label>
                  <input
                    type="text"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="Internal Medicine"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.specialty && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.specialty}</p>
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
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Medical License
                  </label>
                  <input
                    type="text"
                    value={licenseNumber}
                    onChange={(e) => setLicenseNumber(e.target.value.toUpperCase())}
                    placeholder="MD-84920-CA"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.licenseNumber && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.licenseNumber}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Duty Status
                  </label>
                  <select
                    value={availabilityStatus}
                    onChange={(e) => setAvailabilityStatus(e.target.value as DoctorAvailability)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {AVAILABILITY_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Consultation Room
                  </label>
                  <input
                    type="text"
                    value={consultationRoom}
                    onChange={(e) => setConsultationRoom(e.target.value)}
                    placeholder="Suite 304"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.consultationRoom && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.consultationRoom}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Shift Hours
                  </label>
                  <input
                    type="text"
                    value={shiftHours}
                    onChange={(e) => setShiftHours(e.target.value)}
                    placeholder="08:00 - 16:30"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.shiftHours && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.shiftHours}</p>
                  )}
                </div>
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
                  {saving ? 'Saving...' : editingDoctor ? 'Save Changes' : 'Add Physician'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
