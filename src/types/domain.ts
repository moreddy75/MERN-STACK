export type BillingType = 'hourly' | 'fixed';
export type ProjectStatus = 'active' | 'on_hold' | 'completed';
export type DeliverableStatus = 'backlog' | 'in_progress' | 'in_review' | 'done';
export type DeliverablePriority = 'low' | 'medium' | 'high';
export type InvoiceStatus = 'draft' | 'sent' | 'paid' | 'overdue';

export interface ProjectMetrics {
  totalDeliverables: number;
  doneDeliverables: number;
  loggedHours: number;
  unbilledHours: number;
  invoicedAmount: number;
  paidAmount: number;
}

export interface Project {
  id: string;
  name: string;
  clientName: string;
  clientEmail: string;
  billingType: BillingType;
  rateOrBudget: number;
  status: ProjectStatus;
  dueDate: string | null;
  description: string;
  createdAt: string;
  updatedAt: string;
  metrics?: ProjectMetrics;
}

export interface Deliverable {
  id: string;
  projectId: string;
  project?: {
    id: string;
    name: string;
    clientName: string;
    billingType: BillingType;
    rateOrBudget: number;
  };
  title: string;
  description: string;
  status: DeliverableStatus;
  priority: DeliverablePriority;
  estimatedHours: number;
  loggedHours: number;
  billable: boolean;
  invoiced: boolean;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoiceLineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  projectId: string;
  project?: {
    id: string;
    name: string;
    clientName: string;
    clientEmail?: string;
  };
  deliverableIds: string[];
  lineItems: InvoiceLineItem[];
  totalAmount: number;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  paidAt: string | null;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface SummaryResponse {
  databaseMode: 'external' | 'memory';
  metrics: {
    activeProjectsCount: number;
    totalProjectsCount: number;
    openDeliverablesCount: number;
    completedDeliverablesCount: number;
    overdueDeliverablesCount: number;
    totalLoggedHours: number;
    unbilledHours: number;
    unbilledAmount: number;
    totalCollectedRevenue: number;
    outstandingRevenue: number;
    draftRevenue: number;
  };
  attentionDeliverables: Array<{
    id: string;
    title: string;
    status: DeliverableStatus;
    priority: DeliverablePriority;
    dueDate: string;
    loggedHours: number;
    estimatedHours: number;
    projectName: string;
    clientName: string;
    projectId: string;
  }>;
  openInvoices: Array<{
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    status: InvoiceStatus;
    dueDate: string;
    projectName: string;
    clientName: string;
  }>;
}
