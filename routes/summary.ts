import { Router } from 'express';
import { getDatabaseMode } from '../db.ts';
import { DeliverableModel } from '../models/Deliverable.ts';
import { InvoiceModel } from '../models/Invoice.ts';
import { ProjectModel } from '../models/Project.ts';
import { asyncHandler } from '../middleware/errorHandler.ts';

export const summaryRouter = Router();

summaryRouter.get(
  '/',
  asyncHandler(async (_req, res) => {
    const now = new Date();
    const soonThreshold = new Date();
    soonThreshold.setDate(soonThreshold.getDate() + 7);

    const [projects, deliverables, invoices] = await Promise.all([
      ProjectModel.find().lean(),
      DeliverableModel.find()
        .populate('projectId', 'name clientName billingType rateOrBudget')
        .sort({ dueDate: 1 })
        .lean(),
      InvoiceModel.find()
        .populate('projectId', 'name clientName')
        .sort({ dueDate: 1 })
        .lean(),
    ]);

    const activeProjectsCount = projects.filter((p) => p.status === 'active').length;
    const totalProjectsCount = projects.length;

    const openDeliverables = deliverables.filter((d) => d.status !== 'done');
    const completedDeliverablesCount = deliverables.length - openDeliverables.length;
    const overdueDeliverablesCount = openDeliverables.filter(
      (d) => d.dueDate && new Date(d.dueDate).getTime() < now.getTime(),
    ).length;

    let totalLoggedHours = 0;
    let unbilledHours = 0;
    let unbilledAmount = 0;

    const projectMap = new Map(projects.map((p) => [String(p._id), p]));

    for (const d of deliverables) {
      totalLoggedHours += d.loggedHours ?? 0;
      if (d.billable && !d.invoiced) {
        unbilledHours += d.loggedHours ?? 0;
        const rawProj = d.projectId as { _id?: unknown } | unknown;
        const projId =
          typeof rawProj === 'object' && rawProj !== null && '_id' in rawProj
            ? String((rawProj as { _id: unknown })._id)
            : String(rawProj);
        const proj = projectMap.get(projId);
        if (proj && proj.billingType === 'hourly') {
          unbilledAmount += (d.loggedHours ?? 0) * proj.rateOrBudget;
        }
      }
    }

    let totalCollectedRevenue = 0;
    let outstandingRevenue = 0;
    let draftRevenue = 0;

    for (const inv of invoices) {
      if (inv.status === 'paid') {
        totalCollectedRevenue += inv.totalAmount;
      } else if (inv.status === 'sent' || inv.status === 'overdue') {
        outstandingRevenue += inv.totalAmount;
      } else if (inv.status === 'draft') {
        draftRevenue += inv.totalAmount;
      }
    }

    const attentionDeliverables = openDeliverables
      .filter((d) => d.dueDate && new Date(d.dueDate).getTime() <= soonThreshold.getTime())
      .slice(0, 6)
      .map((d) => {
        const proj = d.projectId as unknown as {
          _id: unknown;
          name: string;
          clientName: string;
        };
        return {
          id: String(d._id),
          title: d.title,
          status: d.status,
          priority: d.priority,
          dueDate: d.dueDate,
          loggedHours: d.loggedHours,
          estimatedHours: d.estimatedHours,
          projectName: proj?.name ?? 'Unknown Project',
          clientName: proj?.clientName ?? '',
          projectId: String(proj?._id ?? d.projectId),
        };
      });

    const openInvoices = invoices
      .filter((inv) => inv.status !== 'paid')
      .slice(0, 6)
      .map((inv) => {
        const proj = inv.projectId as unknown as {
          _id: unknown;
          name: string;
          clientName: string;
        };
        return {
          id: String(inv._id),
          invoiceNumber: inv.invoiceNumber,
          totalAmount: inv.totalAmount,
          status: inv.status,
          dueDate: inv.dueDate,
          projectName: proj?.name ?? 'Unknown Project',
          clientName: proj?.clientName ?? '',
        };
      });

    res.json({
      databaseMode: getDatabaseMode(),
      metrics: {
        activeProjectsCount,
        totalProjectsCount,
        openDeliverablesCount: openDeliverables.length,
        completedDeliverablesCount,
        overdueDeliverablesCount,
        totalLoggedHours: Number(totalLoggedHours.toFixed(2)),
        unbilledHours: Number(unbilledHours.toFixed(2)),
        unbilledAmount: Math.round(unbilledAmount * 100) / 100,
        totalCollectedRevenue: Math.round(totalCollectedRevenue * 100) / 100,
        outstandingRevenue: Math.round(outstandingRevenue * 100) / 100,
        draftRevenue: Math.round(draftRevenue * 100) / 100,
      },
      attentionDeliverables,
      openInvoices,
    });
  }),
);
