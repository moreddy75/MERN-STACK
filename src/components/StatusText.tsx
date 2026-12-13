import { AlertCircle, CheckCircle2, Clock, FileText, PauseCircle } from 'lucide-react';
import type {
  DeliverablePriority,
  DeliverableStatus,
  InvoiceStatus,
  ProjectStatus,
} from '../types/domain';
import {
  DELIVERABLE_STATUS_LABELS,
  INVOICE_STATUS_LABELS,
  PRIORITY_LABELS,
  PROJECT_STATUS_LABELS,
} from '../utils/format';

export function ProjectStatusText({ status }: { status: ProjectStatus }) {
  const label = PROJECT_STATUS_LABELS[status];
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === 'on_hold') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <PauseCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function DeliverableStatusText({ status }: { status: DeliverableStatus }) {
  const label = DELIVERABLE_STATUS_LABELS[status];
  if (status === 'done') {
    return <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">{label}</span>;
  }
  if (status === 'in_review') {
    return <span className="text-xs font-medium text-amber-700 whitespace-nowrap">{label}</span>;
  }
  if (status === 'in_progress') {
    return <span className="text-xs font-medium text-blue-700 whitespace-nowrap">{label}</span>;
  }
  return <span className="text-xs font-medium text-slate-500 whitespace-nowrap">{label}</span>;
}

export function PriorityText({ priority }: { priority: DeliverablePriority }) {
  const label = PRIORITY_LABELS[priority];
  if (priority === 'high') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 whitespace-nowrap">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (priority === 'medium') {
    return <span className="text-xs font-medium text-amber-700 whitespace-nowrap">{label}</span>;
  }
  return <span className="text-xs font-medium text-slate-500 whitespace-nowrap">{label}</span>;
}

export function InvoiceStatusText({ status }: { status: InvoiceStatus }) {
  const label = INVOICE_STATUS_LABELS[status];
  if (status === 'paid') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 whitespace-nowrap">
        <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === 'sent') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      <FileText className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
