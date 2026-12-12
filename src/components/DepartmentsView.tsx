import React, { useState } from 'react';
import { Edit3, Plus, Trash2, X } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useAuth } from '../context/AuthContext';
import { db, extractReadableError, handleFirestoreError, OperationType } from '../lib/firebase';
import { validateDepartmentForm, type FieldErrors } from '../lib/validation';
import type { Department, DepartmentStatus } from '../types/hospital';
import { StatusText } from './StatusText';

interface DepartmentsViewProps {
  departments: Department[];
}

const DEPT_STATUSES: DepartmentStatus[] = ['Operational', 'At Capacity', 'Maintenance'];

export function DepartmentsView({ departments }: DepartmentsViewProps) {
  const { effectiveRole } = useAuth();
  const isAdminView = effectiveRole === 'admin';

  const [modalOpen, setModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [floor, setFloor] = useState('');
  const [headDoctorName, setHeadDoctorName] = useState('');
  const [bedCapacity, setBedCapacity] = useState('24');
  const [occupiedBeds, setOccupiedBeds] = useState('12');
  const [status, setStatus] = useState<DepartmentStatus>('Operational');
  const [description, setDescription] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors<string>>({});

  const openCreateModal = () => {
    setEditingDept(null);
    setName('');
    setCode('');
    setFloor('');
    setHeadDoctorName('');
    setBedCapacity('24');
    setOccupiedBeds('0');
    setStatus('Operational');
    setDescription('');
    setFieldErrors({});
    setBannerError(null);
    setModalOpen(true);
  };

  const openEditModal = (dept: Department) => {
    setEditingDept(dept);
    setName(dept.name);
    setCode(dept.code);
    setFloor(dept.floor);
    setHeadDoctorName(dept.headDoctorName);
    setBedCapacity(String(dept.bedCapacity));
    setOccupiedBeds(String(dept.occupiedBeds));
    setStatus(dept.status);
    setDescription(dept.description);
    setFieldErrors({});
    setBannerError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const capNum = Number(bedCapacity);
    const occNum = Number(occupiedBeds);
    const errors = validateDepartmentForm({
      name,
      code,
      floor,
      headDoctorName,
      bedCapacity: capNum,
      occupiedBeds: occNum,
      description,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setBannerError('Please correct the highlighted department fields.');
      return;
    }

    setSaving(true);
    setBannerError(null);
    try {
      const payload = {
        name: name.trim(),
        code: code.trim().toUpperCase(),
        floor: floor.trim(),
        headDoctorName: headDoctorName.trim(),
        bedCapacity: capNum,
        occupiedBeds: occNum,
        status,
        description: description.trim(),
        updatedAt: serverTimestamp(),
      };

      if (!editingDept) {
        const newId = `dept-${Date.now()}`;
        await setDoc(doc(db, 'departments', newId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'departments', editingDept.id), payload);
      }
      setModalOpen(false);
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          editingDept ? OperationType.UPDATE : OperationType.CREATE,
          editingDept ? `departments/${editingDept.id}` : 'departments'
        );
      } catch (wrapped) {
        setBannerError(extractReadableError(wrapped));
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (deptId: string) => {
    try {
      await deleteDoc(doc(db, 'departments', deptId));
      setConfirmDeleteId(null);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `departments/${deptId}`);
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
            Departments & Bed Capacity
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {isAdminView
              ? 'Create hospital departments, assign department heads, and balance inpatient bed capacity.'
              : 'Read-only overview of hospital departments, floor locations, and bed availability.'}
          </p>
        </div>

        {isAdminView && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Department</span>
          </button>
        )}
      </div>

      {departments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-xs text-slate-500">
          No hospital departments configured yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {departments.map((dept) => {
            const pct = Math.min(100, Math.round((dept.occupiedBeds / dept.bedCapacity) * 100));
            return (
              <article
                key={dept.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-xs text-teal-700 font-medium">
                        {dept.code} · {dept.floor}
                      </p>
                      <h2 className="font-display text-lg font-semibold text-slate-900 mt-0.5">
                        {dept.name}
                      </h2>
                    </div>
                    <StatusText status={dept.status} />
                  </div>

                  <p className="text-xs text-slate-600 mt-2 leading-relaxed">{dept.description}</p>

                  <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500">
                        Department Head: <strong className="text-slate-900">{dept.headDoctorName}</strong>
                      </span>
                      <span className="font-mono text-slate-700 tabular-nums">
                        {dept.occupiedBeds} / {dept.bedCapacity} beds ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 90
                            ? 'bg-rose-600'
                            : pct >= 75
                              ? 'bg-amber-500'
                              : 'bg-teal-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {isAdminView && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(dept)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit Department</span>
                    </button>

                    {confirmDeleteId === dept.id ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void handleDelete(dept.id)}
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
                        onClick={() => setConfirmDeleteId(dept.id)}
                        aria-label={`Delete ${dept.name}`}
                        className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
          })}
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
                {editingDept ? `Edit ${editingDept.name}` : 'Create Department'}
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department Name
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Cardiology & Vascular Care"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.name && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Code</label>
                  <input
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="CARD-01"
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.code && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.code}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Floor / Wing
                  </label>
                  <input
                    type="text"
                    value={floor}
                    onChange={(e) => setFloor(e.target.value)}
                    placeholder="3rd Floor, East Wing"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.floor && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.floor}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Department Head
                  </label>
                  <input
                    type="text"
                    value={headDoctorName}
                    onChange={(e) => setHeadDoctorName(e.target.value)}
                    placeholder="Dr. Arthur Baines"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.headDoctorName && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.headDoctorName}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Bed Capacity
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={bedCapacity}
                    onChange={(e) => setBedCapacity(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.bedCapacity && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.bedCapacity}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Occupied Beds
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    value={occupiedBeds}
                    onChange={(e) => setOccupiedBeds(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                  {fieldErrors.occupiedBeds && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.occupiedBeds}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Operational Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as DepartmentStatus)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {DEPT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Clinical Scope Description
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe clinical services and capabilities..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
                {fieldErrors.description && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.description}</p>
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
                  {saving ? 'Saving...' : editingDept ? 'Save Changes' : 'Create Department'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
