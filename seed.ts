import { DeliverableModel } from './models/Deliverable.ts';
import { InvoiceModel } from './models/Invoice.ts';
import { ProjectModel } from './models/Project.ts';

function daysFromNow(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(17, 0, 0, 0);
  return date;
}

export async function seedInitialDataIfEmpty(): Promise<void> {
  const existingProjects = await ProjectModel.countDocuments();
  if (existingProjects > 0) {
    return;
  }

  const [northstar, meridian, harbor] = await ProjectModel.create([
    {
      name: 'Customer Portal Redesign',
      clientName: 'Northstar Logistics',
      clientEmail: 'ops@northstarlogistics.example',
      billingType: 'hourly',
      rateOrBudget: 135,
      status: 'active',
      dueDate: daysFromNow(14),
      description:
        'Full redesign of shipment tracking dashboard, dispatch queue, and carrier onboarding workflow.',
    },
    {
      name: 'Q4 Design System Audit',
      clientName: 'Meridian Health',
      clientEmail: 'product@meridianhealth.example',
      billingType: 'fixed',
      rateOrBudget: 6800,
      status: 'active',
      dueDate: daysFromNow(6),
      description:
        'Accessibility audit (WCAG AA), token consolidation, and React component library documentation.',
    },
    {
      name: 'Retail POS Checkout Migration',
      clientName: 'Harbor Goods Co.',
      clientEmail: 'finance@harborgoods.example',
      billingType: 'hourly',
      rateOrBudget: 120,
      status: 'completed',
      dueDate: daysFromNow(-12),
      description:
        'Migrated checkout terminal receipts and inventory reconciliation endpoints to Node.js API.',
    },
  ]);

  const deliverables = await DeliverableModel.create([
    {
      projectId: northstar._id,
      title: 'Shipment Filter & Map State Persistence',
      description: 'Persist route filters and carrier selections across browser refreshes.',
      status: 'done',
      priority: 'high',
      estimatedHours: 10,
      loggedHours: 9.5,
      billable: true,
      invoiced: true,
      dueDate: daysFromNow(-4),
    },
    {
      projectId: northstar._id,
      title: 'Carrier Onboarding Multi-Step Form',
      description: 'Validation, document checklist, and draft saving for new fleet partners.',
      status: 'in_progress',
      priority: 'high',
      estimatedHours: 14,
      loggedHours: 8,
      billable: true,
      invoiced: false,
      dueDate: daysFromNow(4),
    },
    {
      projectId: northstar._id,
      title: 'Dispatch Alert Threshold Settings',
      description: 'Configurable delay thresholds per shipping lane.',
      status: 'backlog',
      priority: 'medium',
      estimatedHours: 6,
      loggedHours: 0,
      billable: true,
      invoiced: false,
      dueDate: daysFromNow(11),
    },
    {
      projectId: meridian._id,
      title: 'Contrast & Keyboard Focus Audit Report',
      description: 'Audit 24 core patient-facing screens and document remediation patches.',
      status: 'done',
      priority: 'high',
      estimatedHours: 12,
      loggedHours: 11,
      billable: true,
      invoiced: false,
      dueDate: daysFromNow(-1),
    },
    {
      projectId: meridian._id,
      title: 'Form Input & Table Token Standardization',
      description: 'Unify spacing, border contrast, and tabular numeric styles.',
      status: 'in_review',
      priority: 'medium',
      estimatedHours: 8,
      loggedHours: 7.5,
      billable: true,
      invoiced: false,
      dueDate: daysFromNow(3),
    },
    {
      projectId: harbor._id,
      title: 'POS Receipt Webhook & Retry Queue',
      description: 'Idempotent receipt logging with exponential backoff.',
      status: 'done',
      priority: 'high',
      estimatedHours: 16,
      loggedHours: 15,
      billable: true,
      invoiced: true,
      dueDate: daysFromNow(-15),
    },
  ]);

  const northstarDone = deliverables[0];
  const harborDone = deliverables[5];

  await InvoiceModel.create([
    {
      invoiceNumber: 'INV-2026-001',
      projectId: harbor._id,
      deliverableIds: [harborDone._id],
      lineItems: [
        {
          description: 'POS Receipt Webhook & Retry Queue (15.0 hrs)',
          quantity: 15,
          unitPrice: 120,
          amount: 1800,
        },
      ],
      totalAmount: 1800,
      status: 'paid',
      issueDate: daysFromNow(-18),
      dueDate: daysFromNow(-4),
      paidAt: daysFromNow(-6),
      notes: 'Paid via ACH transfer. Thank you.',
    },
    {
      invoiceNumber: 'INV-2026-002',
      projectId: northstar._id,
      deliverableIds: [northstarDone._id],
      lineItems: [
        {
          description: 'Shipment Filter & Map State Persistence (9.5 hrs)',
          quantity: 9.5,
          unitPrice: 135,
          amount: 1282.5,
        },
      ],
      totalAmount: 1282.5,
      status: 'sent',
      issueDate: daysFromNow(-3),
      dueDate: daysFromNow(11),
      paidAt: null,
      notes: 'Net 14 terms.',
    },
  ]);
}
