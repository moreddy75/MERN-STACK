import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { ApiError, api, type InvoicePayload } from '../api/client';
import type { Deliverable, InvoiceStatus, Project } from '../types/domain';
import { formatCurrency } from '../utils/format';

interface InvoiceFormModalProps {
  open: boolean;
  projects: Project[];
  defaultProjectId?: string;
  preselectedDeliverables?: Deliverable[];
  onClose: () => void;
  onSubmit: (payload: InvoicePayload) => Promise<void>;
}

interface DraftLineItem {
  description: string;
  quantity: string;
  unitPrice: string;
}

function defaultDueDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  return d.toISOString().slice(0, 10);
}

export function InvoiceFormModal({
  open,
  projects,
  defaultProjectId,
  preselectedDeliverables,
  onClose,
  onSubmit,
}: InvoiceFormModalProps) {
  const [projectId, setProjectId] = useState('');
  const [unbilledDeliverables, setUnbilledDeliverables] = useState<Deliverable[]>([]);
  const [selectedDeliverableIds, setSelectedDeliverableIds] = useState<string[]>([]);
  const [lineItems, setLineItems] = useState<DraftLineItem[]>([
    { description: '', quantity: '1', unitPrice: '0' },
  ]);
  const [status, setStatus] = useState<InvoiceStatus>('sent');
  const [dueDate, setDueDate] = useState(defaultDueDate());
  const [notes, setNotes] = useState('Net 14 payment terms.');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    const initialProjId = defaultProjectId || projects[0]?.id || '';
    setProjectId(initialProjId);
    setStatus('sent');
    setDueDate(defaultDueDate());
    setNotes('Net 14 payment terms.');

    const project = projects.find((p) => p.id === initialProjId);

    if (preselectedDeliverables && preselectedDeliverables.length > 0 && project) {
      const ids = preselectedDeliverables.map((d) => d.id);
      setUnbilledDeliverables(preselectedDeliverables);
      setSelectedDeliverableIds(ids);
      setLineItems(
        preselectedDeliverables.map((d) => ({
          description:
            project.billingType === 'hourly'
              ? `${d.title} (${d.loggedHours.toFixed(1)} hrs)`
              : d.title,
          quantity:
            project.billingType === 'hourly' ? String(Math.max(d.loggedHours, 1)) : '1',
          unitPrice:
            project.billingType === 'hourly'
              ? String(project.rateOrBudget)
              : String(
                  Math.round(
                    (project.rateOrBudget / Math.max(preselectedDeliverables.length, 1)) * 100,
                  ) / 100,
                ),
        })),
      );
    } else if (project) {
      setSelectedDeliverableIds([]);
      setLineItems([
        {
          description: `${project.name} — Consulting Services`,
          quantity: '1',
          unitPrice: String(project.rateOrBudget),
        },
      ]);
    }
  }, [open, defaultProjectId, projects, preselectedDeliverables]);

  useEffect(() => {
    if (!open || !projectId) return;
    let cancelled = false;
    api
      .getDeliverables({ projectId })
      .then((res) => {
        if (cancelled) return;
        const unbilled = res.deliverables.filter((d) => d.billable && !d.invoiced);
        setUnbilledDeliverables(unbilled);
      })
      .catch(() => {
        if (!cancelled) setUnbilledDeliverables([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, projectId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedProject = projects.find((p) => p.id === projectId);

  const toggleDeliverable = (deliv: Deliverable) => {
    const exists = selectedDeliverableIds.includes(deliv.id);
    if (exists) {
      setSelectedDeliverableIds((prev) => prev.filter((id) => id !== deliv.id));
      return;
    }
    setSelectedDeliverableIds((prev) => [...prev, deliv.id]);
    const rate = selectedProject?.billingType === 'hourly' ? selectedProject.rateOrBudget : 0;
    const qty = selectedProject?.billingType === 'hourly' ? Math.max(deliv.loggedHours, 1) : 1;

    setLineItems((prev) => {
      const cleaned = prev.filter((item) => item.description.trim() !== '');
      return [
        ...cleaned,
        {
          description:
            selectedProject?.billingType === 'hourly'
              ? `${deliv.title} (${deliv.loggedHours.toFixed(1)} hrs)`
              : deliv.title,
          quantity: String(qty),
          unitPrice: String(rate),
        },
      ];
    });
  };

  const updateLineItem = (index: number, field: keyof DraftLineItem, value: string) => {
    setLineItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item)),
    );
  };

  const addLineItem = () => {
    setLineItems((prev) => [
      ...prev,
      {
        description: '',
        quantity: '1',
        unitPrice: String(selectedProject?.rateOrBudget ?? 0),
      },
    ]);
  };

  const removeLineItem = (index: number) => {
    setLineItems((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== index) : prev));
  };

  const computedTotal = lineItems.reduce((sum, item) => {
    const q = Number(item.quantity);
    const p = Number(item.unitPrice);
    if (!Number.isFinite(q) || !Number.isFinite(p)) return sum;
    return sum + q * p;
  }, 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!projectId) {
      setErrorMessage('Please select a project.');
      return;
    }

    const parsedItems = lineItems.map((item) => ({
      description: item.description.trim(),
      quantity: Number(item.quantity),
      unitPrice: Number(item.unitPrice),
    }));

    if (
      parsedItems.some(
        (i) =>
          !i.description ||
          !Number.isFinite(i.quantity) ||
          i.quantity <= 0 ||
          !Number.isFinite(i.unitPrice) ||
          i.unitPrice < 0,
      )
    ) {
      setErrorMessage('Every line item needs a description, positive quantity, and valid price.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit({
        projectId,
        deliverableIds: selectedDeliverableIds,
        lineItems: parsedItems,
        status,
        dueDate,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage('Failed to create invoice.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between shrink-0">
          <h2 id="invoice-modal-title" className="text-base font-semibold text-slate-900">
            Create Client Invoice
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto">
          {errorMessage && (
            <div
              role="alert"
              className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              {errorMessage}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="inv-proj" className="block text-xs font-medium text-slate-700 mb-1">
                Client Project
              </label>
              <select
                id="inv-proj"
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setSelectedDeliverableIds([]);
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.clientName} — {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="inv-status" className="block text-xs font-medium text-slate-700 mb-1">
                Initial Status
              </label>
              <select
                id="inv-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                <option value="draft">Save as Draft</option>
                <option value="sent">Mark as Sent</option>
                <option value="paid">Mark as Paid</option>
              </select>
            </div>
          </div>

          {unbilledDeliverables.length > 0 && (
            <div className="border border-slate-200 rounded-lg p-3.5 bg-slate-50/70">
              <p className="text-xs font-medium text-slate-700 mb-2">
                Attach Unbilled Deliverables (marks them invoiced on save)
              </p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {unbilledDeliverables.map((d) => {
                  const checked = selectedDeliverableIds.includes(d.id);
                  return (
                    <label
                      key={d.id}
                      className="flex items-center justify-between gap-3 text-xs text-slate-700 py-1 cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleDeliverable(d)}
                          className="rounded border-slate-300 text-blue-700"
                        />
                        <span className="truncate">{d.title}</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 shrink-0">
                        {d.loggedHours.toFixed(1)}h
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Line Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-700">Line Items</span>
              <button
                type="button"
                onClick={addLineItem}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Line</span>
              </button>
            </div>

            <div className="space-y-2">
              {lineItems.map((item, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    required
                    value={item.description}
                    onChange={(e) => updateLineItem(idx, 'description', e.target.value)}
                    placeholder="Service or deliverable description"
                    aria-label={`Line item ${idx + 1} description`}
                    className="col-span-6 px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  <input
                    type="number"
                    step="0.1"
                    min="0.01"
                    required
                    value={item.quantity}
                    onChange={(e) => updateLineItem(idx, 'quantity', e.target.value)}
                    aria-label={`Line item ${idx + 1} quantity`}
                    className="col-span-2 px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={item.unitPrice}
                    onChange={(e) => updateLineItem(idx, 'unitPrice', e.target.value)}
                    aria-label={`Line item ${idx + 1} unit price`}
                    className="col-span-3 px-2.5 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  <div className="col-span-1 flex justify-end">
                    <button
                      type="button"
                      disabled={lineItems.length <= 1}
                      onClick={() => removeLineItem(idx)}
                      aria-label={`Remove line item ${idx + 1}`}
                      className="p-1.5 text-slate-400 hover:text-red-700 disabled:opacity-30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="inv-due" className="block text-xs font-medium text-slate-700 mb-1">
                Due Date
              </label>
              <input
                id="inv-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div>
              <label htmlFor="inv-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Payment Notes
              </label>
              <input
                id="inv-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-xs text-slate-500">Invoice Total</span>
              <p className="text-xl font-semibold font-mono tabular-nums text-slate-900">
                {formatCurrency(computedTotal)}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting || projects.length === 0}
                className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
              >
                {submitting ? 'Generating...' : 'Create Invoice'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
