import { z } from 'zod';

const optionalDateInput = z
  .union([z.string(), z.date(), z.null()])
  .transform((val, ctx) => {
    if (val === null || val === '') return null;
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid date format',
      });
      return z.NEVER;
    }
    return parsed;
  })
  .optional();

const requiredDateInput = z.union([z.string(), z.date()]).transform((val, ctx) => {
  const parsed = val instanceof Date ? val : new Date(val);
  if (Number.isNaN(parsed.getTime())) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Valid date is required',
    });
    return z.NEVER;
  }
  return parsed;
});

const objectIdString = z
  .string()
  .trim()
  .regex(/^[a-fA-F0-9]{24}$/, 'Must be a valid 24-character identifier');

const projectFields = {
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(120),
  clientName: z.string().trim().min(2, 'Client name must be at least 2 characters').max(100),
  clientEmail: z
    .string()
    .trim()
    .max(160)
    .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: 'Client email must be a valid email address',
    }),
  billingType: z.enum(['hourly', 'fixed']),
  rateOrBudget: z.number().finite().min(0, 'Rate or budget cannot be negative').max(10000000),
  status: z.enum(['active', 'on_hold', 'completed']),
  dueDate: optionalDateInput,
  description: z.string().trim().max(1000),
};

export const createProjectSchema = z
  .object({
    ...projectFields,
    clientEmail: projectFields.clientEmail.optional().default(''),
    billingType: projectFields.billingType.default('hourly'),
    status: projectFields.status.default('active'),
    description: projectFields.description.optional().default(''),
  })
  .strict();

export const updateProjectSchema = z.object(projectFields).partial().strict();

const deliverableFields = {
  projectId: objectIdString,
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(160),
  description: z.string().trim().max(1000),
  status: z.enum(['backlog', 'in_progress', 'in_review', 'done']),
  priority: z.enum(['low', 'medium', 'high']),
  estimatedHours: z.number().finite().min(0).max(5000),
  loggedHours: z.number().finite().min(0).max(5000),
  billable: z.boolean(),
  dueDate: optionalDateInput,
};

export const createDeliverableSchema = z
  .object({
    ...deliverableFields,
    description: deliverableFields.description.optional().default(''),
    status: deliverableFields.status.default('backlog'),
    priority: deliverableFields.priority.default('medium'),
    estimatedHours: deliverableFields.estimatedHours.default(0),
    loggedHours: deliverableFields.loggedHours.default(0),
    billable: deliverableFields.billable.default(true),
  })
  .strict();

export const updateDeliverableSchema = z
  .object({
    ...deliverableFields,
    invoiced: z.boolean(),
    addHours: z.number().finite().min(0.1).max(200),
  })
  .partial()
  .strict()
  .refine(
    (data) => !(typeof data.addHours === 'number' && typeof data.loggedHours === 'number'),
    {
      message: 'Cannot specify both loggedHours and addHours in the same update',
    },
  );

export const invoiceLineItemSchema = z
  .object({
    description: z.string().trim().min(1, 'Line item description is required').max(240),
    quantity: z.number().finite().min(0.01, 'Quantity must be positive').max(100000),
    unitPrice: z.number().finite().min(0, 'Unit price cannot be negative').max(10000000),
  })
  .strict();

export const createInvoiceSchema = z
  .object({
    projectId: objectIdString,
    deliverableIds: z.array(objectIdString).optional().default([]),
    lineItems: z.array(invoiceLineItemSchema).min(1, 'Add at least one line item').max(50),
    status: z.enum(['draft', 'sent', 'paid', 'overdue']).default('draft'),
    issueDate: optionalDateInput,
    dueDate: requiredDateInput,
    notes: z.string().trim().max(1000).optional().default(''),
  })
  .strict();

export const updateInvoiceStatusSchema = z
  .object({
    status: z.enum(['draft', 'sent', 'paid', 'overdue']),
    notes: z.string().trim().max(1000).optional(),
  })
  .strict();

export function escapeRegExp(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
