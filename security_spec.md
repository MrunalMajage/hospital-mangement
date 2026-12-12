# Hospital Management Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **Identity & Privilege Separation**:
   - Unauthenticated users have zero read/write access to any collection.
   - Newly authenticated non-admin users can only register themselves in `/users/{uid}` with `role: "pending"` and `status: "pending"` and `assignedDepartmentId: "none"`. They cannot self-escalate to `"staff"` or `"admin"`.
   - Only active Administrators (`role == "admin" && status == "active"` or bootstrapped verified admin `majagemrunal1@gmail.com`) may modify user roles, statuses, or department scopes.
2. **PII Isolation (Split Collection)**:
   - `/patients/{patientId}` holds clinical summary fields (`mrn`, `fullName`, `dateOfBirth`, `gender`, `bloodType`, `allergies`, `chronicConditions`, `triageNotes`, `status`, `departmentId`, `primaryDoctorId`) needed by clinical staff.
   - `/patients/{patientId}/sensitive/details` holds sensitive PII (`phone`, `email`, `address`, `emergencyContactName`, `emergencyContactPhone`, `insuranceProvider`, `policyNumber`, `nationalIdLast4`) and is strictly restricted to active Administrators (`isAdmin()`). Staff accounts receive `PERMISSION_DENIED` on any read or write attempt to `sensitive/details`.
3. **Referential Integrity & Department Scoping**:
   - Every `Doctor` must reference an existing `Department` (`exists(/databases/$(database)/documents/departments/$(incoming().departmentId))`).
   - Every `Patient` must reference an existing `Department` and `Doctor`.
   - Every `Appointment` must reference an existing `Patient`, `Doctor`, and `Department`.
   - Department-scoped Staff (`assignedDepartmentId != "all"`) can only read/write patients and appointments matching their `assignedDepartmentId`.
4. **Terminal State Locking & Immutability**:
   - Once an `Appointment` reaches `"Completed"` or `"Cancelled"`, Staff can no longer modify it (Admin escape hatch allowed for corrections).
   - `createdAt` and `createdByUid` are immutable after creation and validated against `request.time` and `request.auth.uid`.
   - Only Administrators can create/update/delete `Departments` and `Doctors`, or delete `Patients` and `Appointments`.

## 2. The "Dirty Dozen" Adversarial Payloads

1. **Self-Role Escalation**: Non-admin user attempts to create `/users/{uid}` with `role: "admin", status: "active"`. -> `PERMISSION_DENIED`
2. **Role Tampering on Update**: Staff user attempts to update `/users/{uid}` changing `role` from `"staff"` to `"admin"`. -> `PERMISSION_DENIED`
3. **Unverified Email Spoof**: User with `email: "majagemrunal1@gmail.com"` and `email_verified: false` attempts to read `/patients/p1`. -> `PERMISSION_DENIED`
4. **Staff Reading Isolated PII**: Active Staff user attempts `get` on `/patients/p1/sensitive/details`. -> `PERMISSION_DENIED`
5. **Staff Modifying Department**: Active Staff user attempts `create` or `update` on `/departments/dept-cardiology`. -> `PERMISSION_DENIED`
6. **Staff Deleting Patient**: Active Staff user attempts `delete` on `/patients/p1`. -> `PERMISSION_DENIED`
7. **Shadow Ghost Field Injection**: Admin or Staff attempts to create a patient with an extra undeclared field `isVip: true`. -> `PERMISSION_DENIED`
8. **Path ID Poisoning**: User attempts to write `/patients/invalid$id!with*badchars` or >128 char ID. -> `PERMISSION_DENIED`
9. **Orphaned Appointment Creation**: Staff creates an appointment referencing a non-existent `patientId: "ghost-patient"`. -> `PERMISSION_DENIED`
10. **Terminal Appointment Mutation by Staff**: Staff attempts to update an appointment whose existing `status` is `"Completed"` back to `"Scheduled"`. -> `PERMISSION_DENIED`
11. **Timestamp Forgery**: Staff attempts to create a patient with `createdAt` set to a past client timestamp instead of `request.time`. -> `PERMISSION_DENIED`
12. **Unbounded Array / Resource Exhaustion**: Staff attempts to create a patient with 15 allergies (`allergies.size() > 10`) or a 2000-char `triageNotes`. -> `PERMISSION_DENIED`
