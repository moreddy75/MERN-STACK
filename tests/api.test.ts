import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { after, before, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApiApp } from '../server/app.ts';

let mongod: MongoMemoryServer;
let baseUrl: string;
let server: ReturnType<ReturnType<typeof createApiApp>['listen']>;

async function apiFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<{ status: number; body: T }> {
  const res = await fetch(`${baseUrl}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers ?? {}) },
    ...options,
  });
  const body = (await res.json()) as T;
  return { status: res.status, body };
}

before(async () => {
  mongod = await MongoMemoryServer.create({ instance: { dbName: 'clearledger_test' } });
  await mongoose.connect(mongod.getUri());
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await mongoose.disconnect();
  await mongod.stop();
});

describe('ClearLedger MERN API & MongoDB Integration', () => {
  let projectId: string;
  let deliverableId: string;
  let secondDeliverableId: string;
  let invoiceId: string;

  it('GET /api/health reports connected MongoDB', async () => {
    const { status, body } = await apiFetch<{ status: string }>('/api/health');
    assert.equal(status, 200);
    assert.equal(body.status, 'connected');
  });

  it('validates invalid project payloads and bad ObjectIds', async () => {
    const badCreate = await apiFetch<{ error: string; details?: Record<string, string> }>(
      '/api/projects',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'A',
          clientName: 'Client',
          billingType: 'hourly',
          rateOrBudget: -50,
        }),
      },
    );
    assert.equal(badCreate.status, 400);
    assert.equal(badCreate.body.error, 'Validation failed');
    assert.ok(badCreate.body.details?.name);
    assert.ok(badCreate.body.details?.rateOrBudget);

    const badId = await apiFetch<{ error: string }>('/api/projects/not-an-object-id');
    assert.equal(badId.status, 400);

    const missingId = await apiFetch<{ error: string }>(
      '/api/projects/507f1f77bcf86cd799439011',
    );
    assert.equal(missingId.status, 404);
  });

  it('creates, updates, and lists projects with aggregated metrics', async () => {
    const created = await apiFetch<{ project: { id: string; name: string; rateOrBudget: number } }>(
      '/api/projects',
      {
        method: 'POST',
        body: JSON.stringify({
          name: 'API Platform Migration',
          clientName: 'Vanguard Logistics',
          clientEmail: 'billing@vanguard.example',
          billingType: 'hourly',
          rateOrBudget: 150,
          status: 'active',
          description: 'Core Express and MongoDB service migration.',
        }),
      },
    );
    assert.equal(created.status, 201);
    assert.equal(created.body.project.name, 'API Platform Migration');
    projectId = created.body.project.id;

    const updated = await apiFetch<{ project: { rateOrBudget: number } }>(
      `/api/projects/${projectId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ rateOrBudget: 160 }),
      },
    );
    assert.equal(updated.status, 200);
    assert.equal(updated.body.project.rateOrBudget, 160);
  });

  it('creates deliverables, logs hours atomically, and updates project rollups', async () => {
    const d1 = await apiFetch<{ deliverable: { id: string; loggedHours: number } }>(
      '/api/deliverables',
      {
        method: 'POST',
        body: JSON.stringify({
          projectId,
          title: 'Schema Indexing & Aggregation',
          status: 'in_progress',
          priority: 'high',
          estimatedHours: 8,
          loggedHours: 2,
          billable: true,
        }),
      },
    );
    assert.equal(d1.status, 201);
    deliverableId = d1.body.deliverable.id;

    const d2 = await apiFetch<{ deliverable: { id: string } }>('/api/deliverables', {
      method: 'POST',
      body: JSON.stringify({
        projectId,
        title: 'API Integration Test Suite',
        status: 'done',
        priority: 'medium',
        estimatedHours: 4,
        loggedHours: 3.5,
        billable: true,
      }),
    });
    assert.equal(d2.status, 201);
    secondDeliverableId = d2.body.deliverable.id;

    const logged = await apiFetch<{ deliverable: { loggedHours: number; status: string } }>(
      `/api/deliverables/${deliverableId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ addHours: 2.5, status: 'done' }),
      },
    );
    assert.equal(logged.status, 200);
    assert.equal(logged.body.deliverable.loggedHours, 4.5);
    assert.equal(logged.body.deliverable.status, 'done');

    const list = await apiFetch<{
      projects: Array<{ id: string; metrics: { loggedHours: number; doneDeliverables: number } }>;
    }>('/api/projects');
    const proj = list.body.projects.find((p) => p.id === projectId);
    assert.ok(proj);
    assert.equal(proj.metrics.loggedHours, 8);
    assert.equal(proj.metrics.doneDeliverables, 2);
  });

  it('creates an invoice, calculates server-side totals, and enforces integrity locks', async () => {
    const due = new Date(Date.now() + 14 * 86400 * 1000).toISOString();
    const inv = await apiFetch<{
      invoice: { id: string; invoiceNumber: string; totalAmount: number; status: string };
    }>('/api/invoices', {
      method: 'POST',
      body: JSON.stringify({
        projectId,
        deliverableIds: [deliverableId],
        lineItems: [
          {
            description: 'Schema Indexing & Aggregation (4.5 hrs)',
            quantity: 4.5,
            unitPrice: 160,
          },
        ],
        status: 'sent',
        dueDate: due,
        notes: 'Net 14',
      }),
    });
    assert.equal(inv.status, 201);
    assert.equal(inv.body.invoice.totalAmount, 720);
    assert.match(inv.body.invoice.invoiceNumber, /^INV-\d{4}-\d{3}$/);
    invoiceId = inv.body.invoice.id;

    // Duplicate invoicing of same deliverable should be rejected with 409
    const duplicate = await apiFetch<{ error: string }>('/api/invoices', {
      method: 'POST',
      body: JSON.stringify({
        projectId,
        deliverableIds: [deliverableId],
        lineItems: [{ description: 'Duplicate', quantity: 1, unitPrice: 100 }],
        status: 'draft',
        dueDate: due,
      }),
    });
    assert.equal(duplicate.status, 409);

    // Deleting an invoiced deliverable should be rejected with 409
    const deleteDeliv = await apiFetch<{ error: string }>(`/api/deliverables/${deliverableId}`, {
      method: 'DELETE',
    });
    assert.equal(deleteDeliv.status, 409);

    // Deleting a project with a sent invoice should be rejected with 409
    const deleteProj = await apiFetch<{ error: string }>(`/api/projects/${projectId}`, {
      method: 'DELETE',
    });
    assert.equal(deleteProj.status, 409);

    // Transitioning invoice to paid updates paidAt & summary collected revenue
    const paid = await apiFetch<{ invoice: { status: string; paidAt: string | null } }>(
      `/api/invoices/${invoiceId}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status: 'paid' }),
      },
    );
    assert.equal(paid.status, 200);
    assert.equal(paid.body.invoice.status, 'paid');
    assert.ok(paid.body.invoice.paidAt);

    const summary = await apiFetch<{
      metrics: { totalCollectedRevenue: number; unbilledHours: number };
    }>('/api/summary');
    assert.equal(summary.status, 200);
    assert.equal(summary.body.metrics.totalCollectedRevenue, 720);
    assert.equal(summary.body.metrics.unbilledHours, 3.5);
  });

  it('allows deleting a draft invoice and unlocks its linked deliverable', async () => {
    const due = new Date(Date.now() + 14 * 86400 * 1000).toISOString();
    const draft = await apiFetch<{ invoice: { id: string } }>('/api/invoices', {
      method: 'POST',
      body: JSON.stringify({
        projectId,
        deliverableIds: [secondDeliverableId],
        lineItems: [{ description: 'API Integration Test Suite', quantity: 3.5, unitPrice: 160 }],
        status: 'draft',
        dueDate: due,
      }),
    });
    assert.equal(draft.status, 201);

    const del = await apiFetch<{ deleted: boolean }>(`/api/invoices/${draft.body.invoice.id}`, {
      method: 'DELETE',
    });
    assert.equal(del.status, 200);
    assert.equal(del.body.deleted, true);

    const delivAfter = await apiFetch<{ deliverables: Array<{ id: string; invoiced: boolean }> }>(
      `/api/deliverables?projectId=${projectId}`,
    );
    const unlocked = delivAfter.body.deliverables.find((d) => d.id === secondDeliverableId);
    assert.ok(unlocked);
    assert.equal(unlocked.invoiced, false);
  });
});
