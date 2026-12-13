import type {
  BillingType,
  Deliverable,
  DeliverablePriority,
  DeliverableStatus,
  Invoice,
  InvoiceStatus,
  Project,
  ProjectStatus,
  SummaryResponse,
} from '../types/domain';

export class ApiError extends Error {
  status: number;
  details?: Record<string, string>;

  constructor(status: number, message: string, details?: Record<string, string>) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  const contentType = response.headers.get('content-type') ?? '';
  const body = contentType.includes('application/json') ? await response.json() : null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      body?.error || `Request failed with status ${response.status}`,
      body?.details,
    );
  }

  return body as T;
}

export interface ProjectPayload {
  name: string;
  clientName: string;
  clientEmail?: string;
  billingType: BillingType;
  rateOrBudget: number;
  status: ProjectStatus;
  dueDate?: string | null;
  description?: string;
}

export interface DeliverablePayload {
  projectId: string;
  title: string;
  description?: string;
  status: DeliverableStatus;
  priority: DeliverablePriority;
  estimatedHours: number;
  loggedHours: number;
  billable: boolean;
  dueDate?: string | null;
}

export interface InvoicePayload {
  projectId: string;
  deliverableIds?: string[];
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
  }>;
  status: InvoiceStatus;
  dueDate: string;
  notes?: string;
}

export const api = {
  getSummary: () => request<SummaryResponse>('/api/summary'),

  getProjects: (params?: { status?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return request<{ projects: Project[] }>(`/api/projects${qs ? `?${qs}` : ''}`);
  },

  getProjectDetail: (id: string) =>
    request<{ project: Project; deliverables: Deliverable[]; invoices: Invoice[] }>(
      `/api/projects/${id}`,
    ),

  createProject: (payload: ProjectPayload) =>
    request<{ project: Project }>('/api/projects', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProject: (id: string, payload: Partial<ProjectPayload>) =>
    request<{ project: Project }>(`/api/projects/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteProject: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/projects/${id}`, {
      method: 'DELETE',
    }),

  getDeliverables: (params?: {
    projectId?: string;
    status?: string;
    priority?: string;
    search?: string;
    sort?: string;
  }) => {
    const query = new URLSearchParams();
    if (params?.projectId && params.projectId !== 'all') query.set('projectId', params.projectId);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.priority && params.priority !== 'all') query.set('priority', params.priority);
    if (params?.search) query.set('search', params.search);
    if (params?.sort) query.set('sort', params.sort);
    const qs = query.toString();
    return request<{ deliverables: Deliverable[] }>(`/api/deliverables${qs ? `?${qs}` : ''}`);
  },

  createDeliverable: (payload: DeliverablePayload) =>
    request<{ deliverable: Deliverable }>('/api/deliverables', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateDeliverable: (
    id: string,
    payload: Partial<DeliverablePayload> & { addHours?: number },
  ) =>
    request<{ deliverable: Deliverable }>(`/api/deliverables/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteDeliverable: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/deliverables/${id}`, {
      method: 'DELETE',
    }),

  getInvoices: (params?: { projectId?: string; status?: string; search?: string }) => {
    const query = new URLSearchParams();
    if (params?.projectId && params.projectId !== 'all') query.set('projectId', params.projectId);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString();
    return request<{ invoices: Invoice[] }>(`/api/invoices${qs ? `?${qs}` : ''}`);
  },

  createInvoice: (payload: InvoicePayload) =>
    request<{ invoice: Invoice }>('/api/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateInvoiceStatus: (id: string, status: InvoiceStatus, notes?: string) =>
    request<{ invoice: Invoice }>(`/api/invoices/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(notes !== undefined ? { notes } : {}) }),
    }),

  deleteInvoice: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/api/invoices/${id}`, {
      method: 'DELETE',
    }),
};
