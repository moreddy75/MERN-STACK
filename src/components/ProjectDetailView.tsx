import { useState } from 'react';
import { ArrowLeft, Pencil, Plus, Receipt, Trash2 } from 'lucide-react';
import type {
  Deliverable,
  DeliverableStatus,
  Invoice,
  Project,
} from '../types/domain';
import { formatCurrency, formatDate, formatHours, isPastDue } from '../utils/format';
import {
  InvoiceStatusText,
  PriorityText,
  ProjectStatusText,
} from './StatusText';

interface ProjectDetailViewProps {
  project: Project;
  deliverables: Deliverable[];
  invoices: Invoice[];
  loading: boolean;
  onBack: () => void;
  onEditProject: (project: Project) => void;
  onAddDeliverable: (projectId: string) => void;
  onEditDeliverable: (deliverable: Deliverable) => void;
  onChangeDeliverableStatus: (id: string, status: DeliverableStatus) => Promise<void>;
  onLogHours: (id: string, hours: number) => Promise<void>;
  onDeleteDeliverable: (id: string) => Promise<void>;
  onGenerateInvoice: (project: Project, unbilledDeliverables: Deliverable[]) => void;
  onInspectInvoice: (invoice: Invoice) => void;
}

export function ProjectDetailView({
  project,
  deliverables,
  invoices,
  loading,
  onBack,
  onEditProject,
  onAddDeliverable,
  onEditDeliverable,
  onChangeDeliverableStatus,
  onLogHours,
  onDeleteDeliverable,
  onGenerateInvoice,
  onInspectInvoice,
}: ProjectDetailViewProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const totalHours = deliverables.reduce((sum, d) => sum + d.loggedHours, 0);
  const unbilledDeliverables = deliverables.filter((d) => d.billable && !d.invoiced);
  const unbilledHours = unbilledDeliverables.reduce((sum, d) => sum + d.loggedHours, 0);
  const invoicedTotal = invoices.reduce((sum, inv) => sum + inv.totalAmount, 0);
  const doneCount = deliverables.filter((d) => d.status === 'done').length;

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
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Projects</span>
          </button>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {project.name}
            </h1>
            <ProjectStatusText status={project.status} />
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">{project.clientName}</span>
            {project.clientEmail && (
              <>
                <span aria-hidden="true">·</span>
                <span>{project.clientEmail}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatCurrency(project.rateOrBudget)}
              {project.billingType === 'hourly' ? '/hr' : ' fixed'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Target {formatDate(project.dueDate)}</span>
          </div>
          {project.description && (
            <p className="text-sm text-slate-600 max-w-2xl pt-1">{project.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onEditProject(project)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap"
          >
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit Project</span>
          </button>
          <button
            type="button"
            onClick={() => onGenerateInvoice(project, unbilledDeliverables)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 whitespace-nowrap"
          >
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Generate Invoice</span>
          </button>
        </div>
      </div>

      {/* Project Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Deliverables Done</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {doneCount}/{deliverables.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Total Logged Time</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatHours(totalHours)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Unbilled Hours</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatHours(unbilledHours)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <p className="text-xs text-slate-500">Total Invoiced</p>
          <p className="mt-1.5 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {formatCurrency(invoicedTotal)}
          </p>
        </div>
      </div>

      {/* Deliverables Table */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Deliverables &amp; Time</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Update status, log hours inline, or attach completed work to an invoice.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onAddDeliverable(project.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add Deliverable</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Deliverable</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Priority</th>
                <th className="py-3 px-4 text-right">Logged / Est.</th>
                <th className="py-3 px-4">Quick Log</th>
                <th className="py-3 px-4">Billing</th>
                <th className="py-3 px-4">Due</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {loading && deliverables.length === 0 ? (
                <tr className="h-12 animate-pulse">
                  <td colSpan={8} className="px-4 py-3">
                    <div className="h-4 bg-slate-100 rounded w-full" />
                  </td>
                </tr>
              ) : deliverables.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 px-6 text-center">
                    <p className="text-sm font-medium text-slate-900">No deliverables yet</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Break this project into trackable deliverables to log hours and invoice accurately.
                    </p>
                  </td>
                </tr>
              ) : (
                deliverables.map((d) => {
                  const overdue = isPastDue(d.dueDate, d.status === 'done');
                  return (
                    <tr key={d.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-4 max-w-xs">
                        <p className="font-medium text-slate-900">{d.title}</p>
                        {d.description && (
                          <p className="text-xs text-slate-500 truncate">{d.description}</p>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`Status for ${d.title}`}
                          value={d.status}
                          onChange={(e) =>
                            onChangeDeliverableStatus(d.id, e.target.value as DeliverableStatus)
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
      </section>

      {/* Project Invoices */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">Project Invoices</h2>
        </div>
        {invoices.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-600">No invoices generated for this project yet.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {invoices.map((inv) => (
              <button
                key={inv.id}
                type="button"
                onClick={() => onInspectInvoice(inv)}
                className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
              >
                <div>
                  <span className="font-mono text-sm font-medium text-slate-900">
                    {inv.invoiceNumber}
                  </span>
                  <span className="text-xs text-slate-500 ml-3 font-mono tabular-nums">
                    Issued {formatDate(inv.issueDate)} · Due {formatDate(inv.dueDate)}
                  </span>
                </div>
                <div className="flex items-center gap-4">
                  <InvoiceStatusText status={inv.status} />
                  <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {formatCurrency(inv.totalAmount)}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
