import { useEffect, useMemo, useState } from 'react';
import {
  Search, Award, Clock, CheckCircle2, Sparkles, ExternalLink, FileText, RefreshCw
} from 'lucide-react';
import { employeeService } from '../../services/employeeService.ts';
import type { EmployeePerformanceSummary } from '../../types/index.ts';
import Badge from '../../components/common/Badge.tsx';
import ProgressBar from '../../components/common/ProgressBar.tsx';
import LoadingSpinner from '../../components/common/LoadingSpinner.tsx';
import ErrorState from '../../components/common/ErrorState.tsx';
import EmptyState from '../../components/common/EmptyState.tsx';
import Modal from '../../components/common/Modal.tsx';

export default function EmployeePerformancePage() {
  const [rows, setRows] = useState<EmployeePerformanceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [selected, setSelected] = useState<EmployeePerformanceSummary | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await employeeService.getPerformanceSummary();
      setRows(data);
    } catch {
      setError('Unable to load employee performance data. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const departments = useMemo(
    () => Array.from(new Set(rows.map((r) => r.departmentName).filter(Boolean) as string[])).sort(),
    [rows]
  );

  const filtered = useMemo(() => {
    return rows.filter((r) => {
      if (deptFilter && r.departmentName !== deptFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.name.toLowerCase().includes(q) ||
        r.employeeId.toLowerCase().includes(q) ||
        (r.departmentName ?? '').toLowerCase().includes(q)
      );
    });
  }, [rows, search, deptFilter]);

  const totals = useMemo(() => {
    const completed = rows.reduce((sum, r) => sum + r.completedTasks, 0);
    const hours = rows.reduce((sum, r) => sum + Number(r.totalHoursWorked || 0), 0);
    const extra = rows.reduce((sum, r) => sum + r.extraWorkCount, 0);
    return { completed, hours: hours.toFixed(1), extra };
  }, [rows]);

  if (loading) return <LoadingSpinner />;
  if (error) return <ErrorState message={error} onRetry={fetchData} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="page-title">Employee Performance &amp; Extra Work</h1>
          <p className="page-subtitle">Track task completion, logged hours, and extra work for every employee</p>
        </div>
        <button onClick={fetchData} className="btn-secondary flex items-center gap-2 self-start">
          <RefreshCw size={15} /> Refresh
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-500">Tasks Completed</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totals.completed}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 size={20} />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-500">Total Hours Logged</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totals.hours} hrs</p>
            </div>
            <div className="p-2.5 rounded-xl bg-blue-50 text-blue-600">
              <Clock size={20} />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-sm text-slate-500">Extra Work Entries</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totals.extra}</p>
            </div>
            <div className="p-2.5 rounded-xl bg-amber-50 text-amber-600">
              <Sparkles size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            placeholder="Search by employee name, ID, or department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="form-input pl-9"
          />
        </div>
        <select
          value={deptFilter}
          onChange={(e) => setDeptFilter(e.target.value)}
          className="form-select sm:w-56"
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>{d}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState message="No employee performance records found" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200">
                  <th className="table-header">Employee</th>
                  <th className="table-header hidden md:table-cell">Department</th>
                  <th className="table-header">Status</th>
                  <th className="table-header">Tasks (Done/Total)</th>
                  <th className="table-header min-w-[140px]">Completion</th>
                  <th className="table-header">Hours</th>
                  <th className="table-header">Extra Work</th>
                  <th className="table-header text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50 transition">
                    <td className="table-cell">
                      <div>
                        <p className="font-semibold text-slate-900 text-sm">{emp.name}</p>
                        <p className="text-xs font-mono text-slate-500">{emp.employeeId}</p>
                      </div>
                    </td>
                    <td className="table-cell hidden md:table-cell text-sm">{emp.departmentName ?? '—'}</td>
                    <td className="table-cell"><Badge value={emp.status} /></td>
                    <td className="table-cell text-sm font-medium">
                      {emp.completedTasks} / {emp.totalTasks}
                      {emp.overdueTasks > 0 && (
                        <span className="ml-2 text-xs text-red-600 font-semibold">
                          ({emp.overdueTasks} overdue)
                        </span>
                      )}
                    </td>
                    <td className="table-cell">
                      <div className="space-y-1">
                        <span className="text-xs font-bold text-slate-700">{emp.completionRate}%</span>
                        <ProgressBar value={emp.completionRate} />
                      </div>
                    </td>
                    <td className="table-cell text-sm font-mono">{Number(emp.totalHoursWorked || 0).toFixed(1)}h</td>
                    <td className="table-cell">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        emp.extraWorkCount > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-500'
                      }`}>
                        <Sparkles size={12} /> {emp.extraWorkCount}
                      </span>
                    </td>
                    <td className="table-cell text-right">
                      <button
                        onClick={() => setSelected(emp)}
                        className="px-3 py-1.5 rounded-lg bg-[#FFF4EC] hover:bg-[#EF7D35] text-[#EF7D35] hover:text-white text-xs font-bold transition"
                      >
                        View Work
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Employee Work & Extra Work Modal */}
      <Modal
        isOpen={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.name} (${selected.employeeId}) — Work & Extra Work` : ''}
        size="lg"
      >
        {selected && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Completed</p>
                <p className="text-lg font-bold text-emerald-600">{selected.completedTasks}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">In Progress</p>
                <p className="text-lg font-bold text-blue-600">{selected.inProgressTasks}</p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50">
                <p className="text-xs text-slate-500">Hours</p>
                <p className="text-lg font-bold text-slate-900">{Number(selected.totalHoursWorked || 0).toFixed(1)}h</p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50">
                <p className="text-xs text-amber-700">Extra Work</p>
                <p className="text-lg font-bold text-amber-700">{selected.extraWorkCount}</p>
              </div>
            </div>

            {selected.recentWork.length === 0 ? (
              <div className="text-center py-8 text-sm text-slate-500">
                <Award size={28} className="mx-auto text-slate-300 mb-2" />
                No daily work or extra work submitted yet.
              </div>
            ) : (
              <div className="space-y-3 max-h-[55vh] overflow-y-auto pr-1">
                {selected.recentWork.map((w) => (
                  <div
                    key={w.id}
                    className={`p-4 rounded-xl border ${
                      w.isExtraWork ? 'border-amber-200 bg-amber-50/40' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold text-slate-600">{w.workDate}</span>
                        {w.isExtraWork ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-200/70 text-amber-900">
                            <Sparkles size={11} /> Extra Work
                          </span>
                        ) : (
                          <span className="text-xs font-semibold text-primary-700">{w.taskTitle}</span>
                        )}
                      </div>
                      {w.hoursWorked != null && (
                        <span className="text-xs font-semibold text-slate-600">{w.hoursWorked} hrs</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-800">{w.description}</p>
                    {w.notes && <p className="text-xs text-slate-500 mt-1">Notes: {w.notes}</p>}
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs">
                      {w.reportFileName && (
                        <span className="inline-flex items-center gap-1 text-slate-600">
                          <FileText size={12} /> {w.reportFileName}
                        </span>
                      )}
                      {w.driveLink && (
                        <a
                          href={w.driveLink}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#EF7D35] font-semibold hover:underline"
                        >
                          <ExternalLink size={12} /> Open Link
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
