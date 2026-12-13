import { useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import type { Deliverable, DeliverableStatus, Project } from '../types/domain';
import { formatDate, formatHours, isPastDue } from '../utils/format';
import { PriorityText } from './StatusText';

interface DeliverablesViewProps {
  deliverables: Deliverable[];
  projects: Project[];
  loading: boolean;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  priorityFilter: string;
  onPriorityFilterChange: (priority: string) => void;
  projectFilter: string;
  onProjectFilterChange: (projectId: string) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onChangeStatus: (id: string, status: DeliverableStatus) => Promise<void>;
  onLogHours: (id: string, hours: number) => Promise<void>;
  onEditDeliverable: (deliverable: Deliverable) => void;
  onDeleteDeliverable: (id: string) => Promise<void>;
  onCreateDeliverable: () => void;
  onOpenProject: (projectId: string) => void;
}

const STATUS_TABS: Array<{ id: 'all' | DeliverableStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'backlog', label: 'Backlog' },
  { id: 'in_progress', label: 'In Progress' },
  { id: 'in_review', label: 'In Review' },
  { id: 'done', label: 'Done' },
];

export function DeliverablesView({
  deliverables,
  projects,
  loading,
  statusFilter,
  onStatusFilterChange,
  priorityFilter,
  onPriorityFilterChange,
  projectFilter,
  onProjectFilterChange,
  searchQuery,
  onSearchQueryChange,
  onChangeStatus,
  onLogHours,
  onEditDeliverable,
  onDeleteDeliverable,
  onCreateDeliverable,
  onOpenProject,
}: DeliverablesViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleLog = async (id: string, hours: number) => {
    setBusyId(id);
    try {
      await onLogHours(id, hours);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteDeliverable(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Deliverables</h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage tasks, track hours against estimates, and advance work through review.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter deliverables by status"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onStatusFilterChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => onProjectFilterChange(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="all">All Projects</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => onPriorityFilterChange(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
          >
            <option value="all">All Priorities</option>
            <option value="high">High Priority</option>
            <option value="medium">Medium Priority</option>
            <option value="low">Low Priority</option>
          </select>

          <div className="relative w-full sm:w-60">
            <Search
              className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Search deliverables..."
              aria-label="Search deliverables"
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Deliverable &amp; Project</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4 text-right">Logged / Est.</th>
                <th className="py-3 px-4">Log Time</th>
                <th className="py-3 px-4">Billing</th>
                <th className="py-3 px-4">Due Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading && deliverables.length === 0 ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="h-12 animate-pulse">
                    <td colSpan={8} className="px-4 py-3">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : deliverables.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center">
                    <p className="text-sm font-medium text-slate-900">No matching deliverables</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Add a deliverable to track progress and billable hours.
                    </p>
                    {projects.length > 0 && (
                      <button
                        type="button"
                        onClick={onCreateDeliverable}
                        className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                      >
                        Add Deliverable
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                deliverables.map((d) => {
                  const overdue = isPastDue(d.dueDate, d.status === 'done');
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-medium text-slate-900 truncate">{d.title}</p>
                        {d.project ? (
                          <button
                            type="button"
                            onClick={() => onOpenProject(d.project!.id)}
                            className="text-xs text-slate-500 hover:text-blue-700 truncate block"
                          >
                            {d.project.clientName} · {d.project.name}
                          </button>
                        ) : null}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Status for ${d.title}`}
                          value={d.status}
                          onChange={(e) =>
                            onChangeStatus(d.id, e.target.value as DeliverableStatus)
                          }
                          className="text-xs font-medium bg-white border border-slate-200 rounded px-2 py-1 text-slate-700 focus:outline-none focus:border-blue-600"
                        >
                          <option value="backlog">Backlog</option>
                          <option value="in_progress">In Progress</option>
                          <option value="in_review">In Review</option>
                          <option value="done">Done</option>
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <PriorityText priority={d.priority} />
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {formatHours(d.loggedHours)} / {formatHours(d.estimatedHours)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleLog(d.id, 0.5)}
                            className="px-2 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded disabled:opacity-50"
                          >
                            +0.5h
                          </button>
                          <button
                            type="button"
                            disabled={busyId === d.id}
                            onClick={() => handleLog(d.id, 1)}
                            className="px-2 py-1 text-xs font-mono bg-slate-100 hover:bg-slate-200 text-slate-700 rounded disabled:opacity-50"
                          >
                            +1h
                          </button>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs whitespace-nowrap">
                        {!d.billable ? (
                          <span className="text-slate-400">Non-billable</span>
                        ) : d.invoiced ? (
                          <span className="text-emerald-700 font-medium">Invoiced</span>
                        ) : (
                          <span className="text-amber-700 font-medium">Unbilled</span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 font-mono tabular-nums text-xs whitespace-nowrap ${
                          overdue ? 'text-red-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        {formatDate(d.dueDate)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {confirmDeleteId === d.id ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={busyId === d.id}
                              onClick={() => handleDelete(d.id)}
                              className="px-2 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-xs text-slate-600 hover:text-slate-900"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditDeliverable(d)}
                              aria-label={`Edit ${d.title}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            {!d.invoiced && (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(d.id)}
                                aria-label={`Delete ${d.title}`}
                                className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
