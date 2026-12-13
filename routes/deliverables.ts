import { Router } from 'express';
import { DeliverableModel } from '../models/Deliverable.ts';
import { ProjectModel } from '../models/Project.ts';
import { assertValidObjectId, asyncHandler, HttpError } from '../middleware/errorHandler.ts';
import {
  createDeliverableSchema,
  escapeRegExp,
  updateDeliverableSchema,
} from '../validators/schemas.ts';

export const deliverablesRouter = Router();

interface PopulatedProject {
  _id: unknown;
  name: string;
  clientName: string;
  billingType: string;
  rateOrBudget: number;
}

function isPopulatedProject(value: unknown): value is PopulatedProject {
  return typeof value === 'object' && value !== null && 'name' in value && '_id' in value;
}

function serializeDeliverable(doc: Record<string, unknown>) {
  const rawProject = doc.projectId;
  const populated = isPopulatedProject(rawProject) ? rawProject : null;

  return {
    id: String(doc._id ?? doc.id),
    projectId: populated ? String(populated._id) : String(rawProject),
    project: populated
      ? {
          id: String(populated._id),
          name: populated.name,
          clientName: populated.clientName,
          billingType: populated.billingType,
          rateOrBudget: populated.rateOrBudget,
        }
      : undefined,
    title: doc.title,
    description: doc.description ?? '',
    status: doc.status,
    priority: doc.priority,
    estimatedHours: doc.estimatedHours,
    loggedHours: doc.loggedHours,
    billable: doc.billable,
    invoiced: doc.invoiced,
    dueDate: doc.dueDate ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

deliverablesRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const projectId = typeof req.query.projectId === 'string' ? req.query.projectId.trim() : '';
    const status = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const priority = typeof req.query.priority === 'string' ? req.query.priority.trim() : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const sortParam = typeof req.query.sort === 'string' ? req.query.sort.trim() : 'updatedAt';

    const filter: Record<string, unknown> = {};

    if (projectId) {
      assertValidObjectId(projectId, 'project');
      filter.projectId = projectId;
    }
    if (status && ['backlog', 'in_progress', 'in_review', 'done'].includes(status)) {
      filter.status = status;
    }
    if (priority && ['low', 'medium', 'high'].includes(priority)) {
      filter.priority = priority;
    }
    if (search) {
      const pattern = new RegExp(escapeRegExp(search), 'i');
      filter.$or = [{ title: pattern }, { description: pattern }];
    }

    let sortObj: Record<string, 1 | -1> = { updatedAt: -1 };
    if (sortParam === 'dueDate') {
      sortObj = { dueDate: 1, createdAt: -1 };
    } else if (sortParam === 'loggedHours') {
      sortObj = { loggedHours: -1 };
    }

    const items = await DeliverableModel.find(filter)
      .populate('projectId', 'name clientName billingType rateOrBudget')
      .sort(sortObj)
      .lean();

    res.json({
      deliverables: items.map((d) => serializeDeliverable(d as unknown as Record<string, unknown>)),
    });
  }),
);

deliverablesRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const parsed = createDeliverableSchema.parse(req.body);

    const projectExists = await ProjectModel.exists({ _id: parsed.projectId });
    if (!projectExists) {
      throw new HttpError(404, 'Referenced project not found');
    }

    const created = await DeliverableModel.create(parsed);
    const populated = await DeliverableModel.findById(created._id)
      .populate('projectId', 'name clientName billingType rateOrBudget')
      .lean();

    res.status(201).json({
      deliverable: serializeDeliverable(populated as unknown as Record<string, unknown>),
    });
  }),
);

deliverablesRouter.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    assertValidObjectId(id, 'deliverable');

    const parsed = updateDeliverableSchema.parse(req.body);
    const { addHours, ...fields } = parsed;

    if (fields.projectId) {
      const projectExists = await ProjectModel.exists({ _id: fields.projectId });
      if (!projectExists) {
        throw new HttpError(404, 'Referenced project not found');
      }
    }

    const updateOps: Record<string, unknown> = {};
    if (Object.keys(fields).length > 0) {
      updateOps.$set = fields;
    }
    if (typeof addHours === 'number') {
      updateOps.$inc = { loggedHours: addHours };
    }

    if (Object.keys(updateOps).length === 0) {
      throw new HttpError(400, 'No valid update fields provided');
    }

    const updated = await DeliverableModel.findByIdAndUpdate(id, updateOps, {
      returnDocument: 'after',
      runValidators: true,
    })
      .populate('projectId', 'name clientName billingType rateOrBudget')
      .lean();

    if (!updated) {
      throw new HttpError(404, 'Deliverable not found');
    }

    res.json({
      deliverable: serializeDeliverable(updated as unknown as Record<string, unknown>),
    });
  }),
);

deliverablesRouter.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    assertValidObjectId(id, 'deliverable');

    const existing = await DeliverableModel.findById(id);
    if (!existing) {
      throw new HttpError(404, 'Deliverable not found');
    }

    if (existing.invoiced) {
      throw new HttpError(
        409,
        'Cannot delete a deliverable that is already linked to an invoice.',
      );
    }

    await DeliverableModel.deleteOne({ _id: existing._id });
    res.json({ deleted: true, id });
  }),
);
