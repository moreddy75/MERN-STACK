import { ArrowRight } from 'lucide-react';
import type { SummaryResponse } from '../types/domain';
import { formatCurrency, formatDate, formatHours, isPastDue } from '../utils/format';
import { DeliverableStatusText, InvoiceStatusText, PriorityText } from './StatusText';

interface OverviewViewProps {
  summary: SummaryResponse | null;
  loading: boolean;
  onOpenProject: (projectId: string) => void;
  onNavigateTab: (tab: 'projects' | 'deliverables' | 'invoices') => void;
  onCreateProject: () => void;
}

export function OverviewView({
  summary,
  loading,
  onOpenProject,
  onNavigateTab,
  onCreateProject,
}: OverviewViewProps) {
  if (loading && !summary) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 h-28 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-lg h-64 animate-pulse" />
          <div className="bg-white border border-slate-200 rounded-lg h-64 animate-pulse" />
        </div>
      </div>
    );
  }

  if (!summary) {
    return null;
  }

  const { metrics, attentionDeliverables, openInvoices } = summary;

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Studio Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live project capacity, unbilled deliverables, and invoice collection across your studio.
          </p>
        </div>
        {metrics.totalProjectsCount === 0 && (
          <button
            type="button"
            onClick={onCreateProject}
            className="px-4 py-2 text-sm font-medium text-white bg-blue-700 rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
          >
            Create First Project
          </button>
        )}
      </div>

      {/* 4-column metric strip: single-elevation flat cells with hairline border */}
      <section aria-label="Studio financial and delivery metrics">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Collected Revenue</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatCurrency(metrics.totalCollectedRevenue)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              {formatCurrency(metrics.outstandingRevenue)} awaiting payment
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Unbilled Work</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {formatCurrency(metrics.unbilledAmount)}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              {formatHours(metrics.unbilledHours)} billable uninvoiced
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Active Projects</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {metrics.activeProjectsCount}
            </p>
            <p className="mt-1.5 text-xs text-slate-500 font-mono tabular-nums">
              {metrics.totalProjectsCount} total engagements
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <p className="text-xs font-medium text-slate-500">Open Deliverables</p>
            <p className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {metrics.openDeliverablesCount}
            </p>
            <p
              className={`mt-1.5 text-xs font-mono tabular-nums ${
                metrics.overdueDeliverablesCount > 0 ? 'text-red-700 font-medium' : 'text-slate-500'
              }`}
            >
              {metrics.overdueDeliverablesCount} overdue · {metrics.completedDeliverablesCount} done
            </p>
          </div>
        </div>
      </section>

      {/* Two balanced operational queues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Upcoming &amp; Overdue Deliverables</h2>
              <p className="text-xs text-slate-500 mt-0.5">Items due within 7 days or past due</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('deliverables')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              <span>View all</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {attentionDeliverables.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-900">No urgent deliverables</p>
              <p className="text-xs text-slate-500 mt-1">
                Nothing is overdue or due in the next 7 days.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {attentionDeliverables.map((item) => {
                const overdue = isPastDue(item.dueDate, false);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenProject(item.projectId)}
                    className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">{item.title}</p>
                      <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                        <span className="truncate">{item.clientName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{item.projectName}</span>
                        <span aria-hidden="true">·</span>
                        <PriorityText priority={item.priority} />
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <DeliverableStatusText status={item.status} />
                      <p
                        className={`mt-1 text-xs font-mono tabular-nums ${
                          overdue ? 'text-red-700 font-medium' : 'text-slate-500'
                        }`}
                      >
                        {overdue ? 'Overdue · ' : ''}
                        {formatDate(item.dueDate)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Open Invoices</h2>
              <p className="text-xs text-slate-500 mt-0.5">Drafts and sent invoices awaiting settlement</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('invoices')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              <span>View ledger</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {openInvoices.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-900">All invoices settled</p>
              <p className="text-xs text-slate-500 mt-1">
                No draft or unpaid invoices are currently open.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {openInvoices.map((inv) => (
                <button
                  key={inv.id}
                  type="button"
                  onClick={() => onNavigateTab('invoices')}
                  className="w-full text-left px-5 py-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-mono font-medium text-slate-900">
                        {inv.invoiceNumber}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-700 truncate">{inv.clientName}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500 truncate">
                      {inv.projectName} · Due {formatDate(inv.dueDate)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono font-semibold tabular-nums text-slate-900">
                      {formatCurrency(inv.totalAmount)}
                    </p>
                    <div className="mt-1">
                      <InvoiceStatusText status={inv.status} />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
