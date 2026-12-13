import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { ApiError, type ProjectPayload } from '../api/client';
import type { BillingType, Project, ProjectStatus } from '../types/domain';
import { toDateInputValue } from '../utils/format';

interface ProjectFormModalProps {
  open: boolean;
  initialProject?: Project | null;
  onClose: () => void;
  onSubmit: (payload: ProjectPayload, existingId?: string) => Promise<void>;
}

export function ProjectFormModal({
  open,
  initialProject,
  onClose,
  onSubmit,
}: ProjectFormModalProps) {
  const [name, setName] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [billingType, setBillingType] = useState<BillingType>('hourly');
  const [rateOrBudget, setRateOrBudget] = useState('125');
  const [status, setStatus] = useState<ProjectStatus>('active');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (initialProject) {
      setName(initialProject.name);
      setClientName(initialProject.clientName);
      setClientEmail(initialProject.clientEmail ?? '');
      setBillingType(initialProject.billingType);
      setRateOrBudget(String(initialProject.rateOrBudget));
      setStatus(initialProject.status);
      setDueDate(toDateInputValue(initialProject.dueDate));
      setDescription(initialProject.description ?? '');
    } else {
      setName('');
      setClientName('');
      setClientEmail('');
      setBillingType('hourly');
      setRateOrBudget('125');
      setStatus('active');
      setDueDate('');
      setDescription('');
    }
  }, [open, initialProject]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    const localErrors: Record<string, string> = {};

    if (name.trim().length < 2) {
      localErrors.name = 'Project name must be at least 2 characters';
    }
    if (clientName.trim().length < 2) {
      localErrors.clientName = 'Client name must be at least 2 characters';
    }
    const numericRate = Number(rateOrBudget);
    if (!Number.isFinite(numericRate) || numericRate < 0) {
      localErrors.rateOrBudget = 'Enter a valid non-negative number';
    }

    if (Object.keys(localErrors).length > 0) {
      setFieldErrors(localErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await onSubmit(
        {
          name: name.trim(),
          clientName: clientName.trim(),
          clientEmail: clientEmail.trim(),
          billingType,
          rateOrBudget: numericRate,
          status,
          dueDate: dueDate || null,
          description: description.trim(),
        },
        initialProject?.id,
      );
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setErrorMessage('Failed to save project. Please try again.');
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
      aria-labelledby="project-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="project-modal-title" className="text-base font-semibold text-slate-900">
            {initialProject ? 'Edit Project' : 'New Client Project'}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMessage && (
            <div
              role="alert"
              className="p-3 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg"
            >
              {errorMessage}
            </div>
          )}

          <div>
            <label htmlFor="proj-name" className="block text-xs font-medium text-slate-700 mb-1">
              Project Name
            </label>
            <input
              id="proj-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Customer Portal Redesign"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="proj-client" className="block text-xs font-medium text-slate-700 mb-1">
                Client Name
              </label>
              <input
                id="proj-client"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g., Northstar Logistics"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              {fieldErrors.clientName && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.clientName}</p>
              )}
            </div>

            <div>
              <label htmlFor="proj-email" className="block text-xs font-medium text-slate-700 mb-1">
                Client Email (optional)
              </label>
              <input
                id="proj-email"
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="billing@client.com"
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              {fieldErrors.clientEmail && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.clientEmail}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="proj-billing" className="block text-xs font-medium text-slate-700 mb-1">
                Billing Type
              </label>
              <select
                id="proj-billing"
                value={billingType}
                onChange={(e) => setBillingType(e.target.value as BillingType)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                <option value="hourly">Hourly</option>
                <option value="fixed">Fixed Fee</option>
              </select>
            </div>

            <div>
              <label htmlFor="proj-rate" className="block text-xs font-medium text-slate-700 mb-1">
                {billingType === 'hourly' ? 'Hourly Rate ($)' : 'Total Budget ($)'}
              </label>
              <input
                id="proj-rate"
                type="number"
                step="0.01"
                min="0"
                required
                value={rateOrBudget}
                onChange={(e) => setRateOrBudget(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              {fieldErrors.rateOrBudget && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.rateOrBudget}</p>
              )}
            </div>

            <div>
              <label htmlFor="proj-status" className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                id="proj-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                <option value="active">Active</option>
                <option value="on_hold">On Hold</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="proj-due" className="block text-xs font-medium text-slate-700 mb-1">
              Target Completion Date
            </label>
            <input
              id="proj-due"
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label htmlFor="proj-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Scope Summary
            </label>
            <textarea
              id="proj-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Key deliverables, milestones, or engagement terms..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Saving...' : initialProject ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
