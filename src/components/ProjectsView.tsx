import { useState } from 'react';
import { Pencil, Search, Trash2 } from 'lucide-react';
import type { Project, ProjectStatus } from '../types/domain';
import { formatCurrency, formatDate, formatHours } from '../utils/format';
import { ProjectStatusText } from './StatusText';

interface ProjectsViewProps {
  projects: Project[];
  loading: boolean;
  statusFilter: string;
  onStatusFilterChange: (status: string) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onSelectProject: (projectId: string) => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => Promise<void>;
  onCreateProject: () => void;
}

const STATUS_TABS: Array<{ id: 'all' | ProjectStatus; label: string }> = [
  { id: 'all', label: 'All Projects' },
  { id: 'active', label: 'Active' },
  { id: 'on_hold', label: 'On Hold' },
  { id: 'completed', label: 'Completed' },
];

export function ProjectsView({
  projects,
  loading,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchQueryChange,
  onSelectProject,
  onEditProject,
  onDeleteProject,
  onCreateProject,
}: ProjectsViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleConfirmDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await onDeleteProject(id);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Projects</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track client engagements, hourly rates, logged time, and invoice collection.
          </p>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter projects by status"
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

        <div className="relative w-full md:w-72">
          <Search
            className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search projects or clients..."
            aria-label="Search projects or clients"
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
          />
        </div>
      </div>

      {/* Projects Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Project &amp; Client</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Billing</th>
                <th className="py-3 px-4 text-right">Deliverables</th>
                <th className="py-3 px-4 text-right">Logged / Unbilled</th>
                <th className="py-3 px-4 text-right">Billed</th>
                <th className="py-3 px-4">Target Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading && projects.length === 0 ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="h-12 animate-pulse">
                    <td colSpan={8} className="px-4 py-3">
                      <div className="h-4 bg-slate-100 rounded w-full" />
                    </td>
                  </tr>
                ))
              ) : projects.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center">
                    <p className="text-sm font-medium text-slate-900">No matching projects</p>
                    <p className="mt-1 text-xs text-slate-500">
                      {searchQuery || statusFilter !== 'all'
                        ? 'Try adjusting your search or status filter.'
                        : 'Create your first client project to track deliverables and invoices.'}
                    </p>
                    {!searchQuery && statusFilter === 'all' && (
                      <button
                        type="button"
                        onClick={onCreateProject}
                        className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
                      >
                        Create First Project
                      </button>
                    )}
                  </td>
                </tr>
              ) : (
                projects.map((project) => {
                  const metrics = project.metrics ?? {
                    totalDeliverables: 0,
                    doneDeliverables: 0,
                    loggedHours: 0,
                    unbilledHours: 0,
                    invoicedAmount: 0,
                    paidAmount: 0,
                  };
                  const isConfirming = confirmDeleteId === project.id;

                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-slate-50/90 transition-colors group"
                    >
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => onSelectProject(project.id)}
                          className="text-left focus-visible:outline-2 focus-visible:outline-blue-600 rounded"
                        >
                          <p className="font-medium text-slate-900 group-hover:text-blue-700 transition-colors">
                            {project.name}
                          </p>
                          <p className="text-xs text-slate-500">{project.clientName}</p>
                        </button>
                      </td>
                      <td className="py-3 px-4">
                        <ProjectStatusText status={project.status} />
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {formatCurrency(project.rateOrBudget)}
                        {project.billingType === 'hourly' ? '/hr' : ' fixed'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        {metrics.doneDeliverables}/{metrics.totalDeliverables} done
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-700 whitespace-nowrap">
                        <span>{formatHours(metrics.loggedHours)}</span>
                        {metrics.unbilledHours > 0 && (
                          <span className="text-amber-700">
                            {' '}
                            ({formatHours(metrics.unbilledHours)} unbilled)
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-900 whitespace-nowrap">
                        {formatCurrency(metrics.invoicedAmount)}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {formatDate(project.dueDate)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={deletingId === project.id}
                              onClick={() => handleConfirmDelete(project.id)}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 rounded hover:bg-red-700 disabled:opacity-50"
                            >
                              {deletingId === project.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onEditProject(project)}
                              aria-label={`Edit ${project.name}`}
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(project.id)}
                              aria-label={`Delete ${project.name}`}
                              className="p-1.5 text-slate-500 hover:text-red-700 rounded hover:bg-red-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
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
