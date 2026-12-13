import { Router } from 'express';
import mongoose from 'mongoose';
import { DeliverableModel } from '../models/Deliverable.ts';
import { InvoiceModel } from '../models/Invoice.ts';
import { ProjectModel } from '../models/Project.ts';
import { assertValidObjectId, asyncHandler, HttpError } from '../middleware/errorHandler.ts';
import {
  createProjectSchema,
  escapeRegExp,
  updateProjectSchema,
} from '../validators/schemas.ts';

export const projectsRouter = Router();

projectsRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const statusParam = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const searchParam = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    const filter: Record<string, unknown> = {};
    if (statusParam && ['active', 'on_hold', 'completed'].includes(statusParam)) {
      filter.status = statusParam;
    }
    if (searchParam) {
      const pattern = new RegExp(escapeRegExp(searchParam), 'i');
      filter.$or = [{ name: pattern }, { clientName: pattern }];
    }

    const projects = await ProjectModel.find(filter).sort({ updatedAt: -1 }).lean();
    const projectIds = projects.map((p) => p._id);

    const [deliverableStats, invoiceStats] = await Promise.all([
      DeliverableModel.aggregate<{
        _id: mongoose.Types.ObjectId;
        totalDeliverables: number;
        doneDeliverables: number;
        loggedHours: number;
        unbilledHours: number;
      }>([
        { $match: { projectId: { $in: projectIds } } },
        {
          $group: {
            _id: '$projectId',
            totalDeliverables: { $sum: 1 },
            doneDeliverables: {
              $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] },
            },
            loggedHours: { $sum: '$loggedHours' },
            unbilledHours: {
              $sum: {
                $cond: [
                  { $and: [{ $eq: ['$billable', true] }, { $eq: ['$invoiced', false] }] },
                  '$loggedHours',
                  0,
                ],
              },
            },
          },
        },
      ]),
      InvoiceModel.aggregate<{
        _id: mongoose.Types.ObjectId;
        invoicedAmount: number;
        paidAmount: number;
      }>([
        { $match: { projectId: { $in: projectIds } } },
        {
          $group: {
            _id: '$projectId',
            invoicedAmount: { $sum: '$totalAmount' },
            paidAmount: {
              $sum: { $cond: [{ $eq: ['$status', 'paid'] }, '$totalAmount', 0] },
            },
          },
        },
      ]),
    ]);

    const delivMap = new Map(deliverableStats.map((d) => [String(d._id), d]));
    const invMap = new Map(invoiceStats.map((i) => [String(i._id), i]));

    const enriched = projects.map((p) => {
      const id = String(p._id);
      const d = delivMap.get(id);
      const i = invMap.get(id);
      return {
        id,
        name: p.name,
        clientName: p.clientName,
        clientEmail: p.clientEmail ?? '',
        billingType: p.billingType,
        rateOrBudget: p.rateOrBudget,
        status: p.status,
        dueDate: p.dueDate ?? null,
        description: p.description ?? '',
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
        metrics: {
          totalDeliverables: d?.totalDeliverables ?? 0,
          doneDeliverables: d?.doneDeliverables ?? 0,
          loggedHours: Number((d?.loggedHours ?? 0).toFixed(2)),
          unbilledHours: Number((d?.unbilledHours ?? 0).toFixed(2)),
          invoicedAmount: Number((i?.invoicedAmount ?? 0).toFixed(2)),
          paidAmount: Number((i?.paidAmount ?? 0).toFixed(2)),
        },
      };
    });

    res.json({ projects: enriched });
  }),
);

projectsRouter.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    assertValidObjectId(id, 'project');

    const project = await ProjectModel.findById(id);
    if (!project) {
      throw new HttpError(404, 'Project not found');
    }

    const [deliverables, invoices] = await Promise.all([
      DeliverableModel.find({ projectId: project._id }).sort({ createdAt: -1 }),
      InvoiceModel.find({ projectId: project._id }).sort({ issueDate: -1 }),
    ]);

    res.json({
      project: project.toJSON(),
      deliverables: deliverables.map((d) => d.toJSON()),
      invoices: invoices.map((inv) => inv.toJSON()),
    });
  }),
);

projectsRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = createProjectSchema.parse(req.body);
    const created = await ProjectModel.create(parsed);
    res.status(201).json({ project: created.toJSON() });
  }),
);

projectsRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    assertValidObjectId(id, 'project');

    const parsed = updateProjectSchema.parse(req.body);
    const updated = await ProjectModel.findByIdAndUpdate(id, parsed, {
      returnDocument: 'after',
      runValidators: true,
    });

    if (!updated) {
      throw new HttpError(404, 'Project not found');
    }

    res.json({ project: updated.toJSON() });
  }),
);

projectsRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    assertValidObjectId(id, 'project');

    const project = await ProjectModel.findById(id);
    if (!project) {
      throw new HttpError(404, 'Project not found');
    }

    const issuedInvoiceCount = await InvoiceModel.countDocuments({
      projectId: project._id,
      status: { $in: ['sent', 'paid', 'overdue'] },
    });

    if (issuedInvoiceCount > 0) {
      throw new HttpError(
        409,
        'Cannot delete a project with issued or paid invoices. Mark it completed instead.',
      );
    }

    await Promise.all([
      DeliverableModel.deleteMany({ projectId: project._id }),
      InvoiceModel.deleteMany({ projectId: project._id, status: 'draft' }),
      ProjectModel.deleteOne({ _id: project._id }),
    ]);

    res.json({ deleted: true, id });
  }),
);
