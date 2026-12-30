import { useEffect, useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import Modal from '../common/Modal.tsx';
import { employeeService } from '../../services/employeeService.ts';
import { departmentService } from '../../services/departmentService.ts';
import type { Department, Employee, EmploymentType, UpdateEmployeeRequest, UserStatus } from '../../types/index.ts';
import { toast } from '../common/Toast.tsx';

interface Props {
  isOpen: boolean;
  employee: Employee | null;
  onClose: () => void;
  onSaved: () => void;
}

const FALLBACK_DEPARTMENTS: Department[] = [
  { id: 1, name: 'Search Engine Optimisation (SEO)' },
  { id: 2, name: 'Video Editing' },
  { id: 3, name: 'Social Media' },
  { id: 4, name: 'Graphic Design' },
  { id: 5, name: 'Digital Marketing' },
  { id: 6, name: 'Human Resource (HR)' },
  { id: 7, name: 'Meta Ads' },
  { id: 8, name: 'Business Development' },
  { id: 9, name: 'Team Leader' },
  { id: 10, name: 'Developer' },
];

export default function EditEmployeeModal({ isOpen, employee, onClose, onSaved }: Props) {
  const [departments, setDepartments] = useState<Department[]>(FALLBACK_DEPARTMENTS);
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState<UpdateEmployeeRequest>({});

  useEffect(() => {
    if (!isOpen) return;
    departmentService.getAll()
      .then((list) => {
        if (list && list.length > 0) setDepartments(list);
      })
      .catch(() => setDepartments(FALLBACK_DEPARTMENTS));
  }, [isOpen]);

  useEffect(() => {
    if (!employee) return;
    setForm({
      employeeId: employee.employeeId,
      name: employee.name,
      email: employee.email,
      phone: employee.phone ?? '',
      dateOfBirth: employee.dateOfBirth ?? '',
      departmentId: employee.departmentId,
      jobTitle: employee.jobTitle ?? '',
      joiningDate: employee.joiningDate ?? '',
      employmentType: employee.employmentType ?? 'FULL_TIME',
      status: employee.status,
      newPassword: '',
    });
    setShowPassword(false);
  }, [employee]);

  if (!employee) return null;

  const setField = <K extends keyof UpdateEmployeeRequest>(key: K, value: UpdateEmployeeRequest[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId?.trim()) {
      toast('error', 'Employee ID is required');
      return;
    }
    if (!form.name?.trim()) {
      toast('error', 'Name is required');
      return;
    }
    const trimmedPassword = form.newPassword?.trim() || '';
    if (trimmedPassword && trimmedPassword.length < 8) {
      toast('error', 'New password must be at least 8 characters');
      return;
    }
    setSaving(true);
    try {
      await employeeService.updateEmployee(employee.id, {
        ...form,
        employeeId: form.employeeId.trim().toUpperCase(),
        dateOfBirth: form.dateOfBirth || undefined,
        joiningDate: form.joiningDate || undefined,
        newPassword: trimmedPassword || undefined,
      });
      toast('success', 'Employee updated successfully');
      onSaved();
      onClose();
    } catch (err: any) {
      toast('error', err?.message || 'Failed to update employee');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Edit Employee — ${employee.name}`} size="lg">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="form-label">Employee ID *</label>
            <input
              value={form.employeeId ?? ''}
              onChange={(e) => setField('employeeId', e.target.value.toUpperCase())}
              className="form-input font-mono uppercase"
              required
            />
          </div>
          <div>
            <label className="form-label">Full Name *</label>
            <input
              value={form.name ?? ''}
              onChange={(e) => setField('name', e.target.value)}
              className="form-input"
              required
            />
          </div>
          <div>
            <label className="form-label">Email *</label>
            <input
              type="email"
              value={form.email ?? ''}
              onChange={(e) => setField('email', e.target.value)}
              className="form-input"
              required
            />
          </div>
          <div>
            <label className="form-label">Phone</label>
            <input
              value={form.phone ?? ''}
              onChange={(e) => setField('phone', e.target.value)}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Date of Birth</label>
            <input
              type="date"
              value={form.dateOfBirth ?? ''}
              onChange={(e) => setField('dateOfBirth', e.target.value)}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Department</label>
            <select
              value={form.departmentId ?? ''}
              onChange={(e) => setField('departmentId', e.target.value ? Number(e.target.value) : undefined)}
              className="form-select"
            >
              <option value="">Select Department</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Job Title</label>
            <input
              value={form.jobTitle ?? ''}
              onChange={(e) => setField('jobTitle', e.target.value)}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Joining Date</label>
            <input
              type="date"
              value={form.joiningDate ?? ''}
              onChange={(e) => setField('joiningDate', e.target.value)}
              className="form-input"
            />
          </div>
          <div>
            <label className="form-label">Employment Type</label>
            <select
              value={form.employmentType ?? 'FULL_TIME'}
              onChange={(e) => setField('employmentType', e.target.value as EmploymentType)}
              className="form-select"
            >
              <option value="FULL_TIME">Full Time</option>
              <option value="PART_TIME">Part Time</option>
              <option value="CONTRACT">Contract</option>
              <option value="INTERN">Intern</option>
              <option value="FREELANCE">Freelance</option>
            </select>
          </div>
          <div>
            <label className="form-label">Status</label>
            <select
              value={form.status ?? 'ACTIVE'}
              onChange={(e) => setField('status', e.target.value as UserStatus)}
              className="form-select"
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="TERMINATED">Terminated</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="form-label">New Password (Optional — leave blank to keep current)</label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={form.newPassword ?? ''}
                onChange={(e) => setField('newPassword', e.target.value)}
                placeholder="Min. 8 characters"
                className="form-input pr-10"
                autoComplete="new-password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>
        </div>
        <div className="flex gap-2 justify-end pt-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={saving} className="btn-primary flex items-center gap-2">
            {saving && <Loader2 size={15} className="animate-spin" />}
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
