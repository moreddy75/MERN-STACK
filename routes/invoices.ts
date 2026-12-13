import { Router } from 'express';
import { DeliverableModel } from '../models/Deliverable.ts';
import { InvoiceModel } from '../models/Invoice.ts';
import { ProjectModel } from '../models/Project.ts';
import { assertValidObjectId, asyncHandler, HttpError } from '../middleware/errorHandler.ts';
import {
  createInvoiceSchema,
  escapeRegExp,
  updateInvoiceStatusSchema,
} from '../validators/schemas.ts';

export const invoicesRouter = Router();

function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

async function generateNextInvoiceNumber(): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const latest = await InvoiceModel.findOne({
    invoiceNumber: { $regex: `^${escapeRegExp(prefix)}` },
  })
    .sort({ invoiceNumber: -1 })
    .lean();

  let seq = 1;
  if (latest?.invoiceNumber) {
    const parts = latest.invoiceNumber.split('-');
    const lastSeq = Number.parseInt(parts[parts.length - 1] ?? '0', 10);
    if (Number.isFinite(lastSeq) && lastSeq >= 1) {
      seq = lastSeq + 1;
    }
  }

  return `${prefix}${String(seq).padStart(3, '0')}`;
}

interface PopulatedInvoiceProject {
  _id: unknown;
  name: string;
  clientName: string;
  clientEmail?: string;
}

function isPopulatedInvoiceProject(value: unknown): value is PopulatedInvoiceProject {
  return typeof value === 'object' && value !== null && 'name' in value && '_id' in value;
}

function serializeInvoice(doc: Record<string, unknown>) {
  const rawProject = doc.projectId;
  const populated = isPopulatedInvoiceProject(rawProject) ? rawProject : null;

  return {
    id: String(doc._id ?? doc.id),
    invoiceNumber: doc.invoiceNumber,
    projectId: populated ? String(populated._id) : String(rawProject),
    project: populated
      ? {
          id: String(populated._id),
          name: populated.name,
          clientName: populated.clientName,
          clientEmail: populated.clientEmail ?? '',
        }
      : undefined,
    deliverableIds: Array.isArray(doc.deliverableIds)
      ? doc.deliverableIds.map((d) => String(d))
      : [],
    lineItems: doc.lineItems,
    totalAmount: doc.totalAmount,
    status: doc.status,
    issueDate: doc.issueDate,
    dueDate: doc.dueDate,
    paidAt: doc.paidAt ?? null,
    notes: doc.notes ?? '',
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

invoicesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const filter: Record<string, unknown> = {};
    if (projectId) {
      assertValidObjectId(projectId, 'project');
      filter.projectId = projectId;
    }
    if (status && ['draft', 'sent', 'paid', 'overdue'].includes(status)) {
      filter.status = status;
    }
    if (search) {
      const pattern = new RegExp(escapeRegExp(search), 'i');
      filter.$or = [{ invoiceNumber: pattern }, { notes: pattern }];
    }

    const invoices = await InvoiceModel.find(filter)
      .populate('projectId', 'name clientName clientEmail')
      .sort({ issueDate: -1, createdAt: -1 })
      .lean();

    res.json({
      invoices: invoices.map((inv) => serializeInvoice(inv as unknown as Record<string, unknown>)),
    });
  }),
);

invoicesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = createInvoiceSchema.parse(req.body);

    const project = await ProjectModel.findById(parsed.projectId);
    if (!project) {
      throw new HttpError(404, 'Referenced project not found');
    }

    if (parsed.deliverableIds.length > 0) {
      const matched = await DeliverableModel.find({
        _id: { $in: parsed.deliverableIds },
        projectId: project._id,
      }).lean();

      if (matched.length !== parsed.deliverableIds.length) {
        throw new HttpError(
          400,
          'All selected deliverables must belong to the target project',
        );
      }
      const alreadyInvoiced = matched.find((d) => d.invoiced);
      if (alreadyInvoiced) {
        throw new HttpError(
          409,
          `Deliverable "${alreadyInvoiced.title}" is already attached to another invoice`,
        );
      }
    }

    const computedLineItems = parsed.lineItems.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount: roundCurrency(item.quantity * item.unitPrice),
    }));

    const totalAmount = roundCurrency(
      computedLineItems.reduce((sum, item) => sum + item.amount, 0),
    );

    const invoiceNumber = await generateNextInvoiceNumber();
    const issueDate = parsed.issueDate ?? new Date();
    const paidAt = parsed.status === 'paid' ? new Date() : null;

    const created = await InvoiceModel.create({
      invoiceNumber,
      projectId: project._id,
      deliverableIds: parsed.deliverableIds,
      lineItems: computedLineItems,
      totalAmount,
      status: parsed.status,
      issueDate,
      dueDate: parsed.dueDate,
      paidAt,
      notes: parsed.notes,
    });

    if (parsed.deliverableIds.length > 0) {
      await DeliverableModel.updateMany(
        { _id: { $in: parsed.deliverableIds } },
        { $set: { invoiced: true } },
      );
    }

    const populated = await InvoiceModel.findById(created._id)
      .populate('projectId', 'name clientName clientEmail')
      .lean();

    res.status(201).json({
      invoice: serializeInvoice(populated as unknown as Record<string, unknown>),
    });
  }),
);

invoicesRouter.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    assertValidObjectId(id, 'invoice');

    const parsed = updateInvoiceStatusSchema.parse(req.body);
    const invoice = await InvoiceModel.findById(id);
    if (!invoice) {
      throw new HttpError(404, 'Invoice not found');
    }

    invoice.status = parsed.status;
    if (typeof parsed.notes === 'string') {
      invoice.notes = parsed.notes;
    }
    invoice.paidAt = parsed.status === 'paid' ? invoice.paidAt ?? new Date() : null;

    await invoice.save();

    const populated = await InvoiceModel.findById(invoice._id)
      .populate('projectId', 'name clientName clientEmail')
      .lean();

    res.json({
      invoice: serializeInvoice(populated as unknown as Record<string, unknown>),
    });
  }),
);

invoicesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    assertValidObjectId(id, 'invoice');

    const invoice = await InvoiceModel.findById(id);
    if (!invoice) {
      throw new HttpError(404, 'Invoice not found');
    }

    if (invoice.status !== 'draft') {
      throw new HttpError(
        409,
        'Only draft invoices can be deleted. Issued or paid invoices are locked for audit history.',
      );
    }

    if (invoice.deliverableIds.length > 0) {
      await DeliverableModel.updateMany(
        { _id: { $in: invoice.deliverableIds } },
        { $set: { invoiced: false } },
      );
    }

    await InvoiceModel.deleteOne({ _id: invoice._id });
    res.json({ deleted: true, id });
  }),
);
