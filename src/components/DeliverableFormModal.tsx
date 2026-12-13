import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { ApiError, type DeliverablePayload } from '../api/client';
import type {
  Deliverable,
  DeliverablePriority,
  DeliverableStatus,
  Project,
} from '../types/domain';
import { toDateInputValue } from '../utils/format';

interface DeliverableFormModalProps {
  open: boolean;
  projects: Project[];
  defaultProjectId?: string;
  initialDeliverable?: Deliverable | null;
  onClose: () => void;
  onSubmit: (payload: DeliverablePayload, existingId?: string) => Promise<void>;
}

export function DeliverableFormModal({
  open,
  projects,
  defaultProjectId,
  initialDeliverable,
  onClose,
  onSubmit,
}: DeliverableFormModalProps) {
  const [projectId, setProjectId] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<DeliverableStatus>('backlog');
  const [priority, setPriority] = useState<DeliverablePriority>('medium');
  const [estimatedHours, setEstimatedHours] = useState('4');
  const [loggedHours, setLoggedHours] = useState('0');
  const [billable, setBillable] = useState(true);
  const [dueDate, setDueDate] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) return;
    setErrorMessage(null);
    setFieldErrors({});
    if (initialDeliverable) {
      setProjectId(initialDeliverable.projectId);
      setTitle(initialDeliverable.title);
      setDescription(initialDeliverable.description ?? '');
      setStatus(initialDeliverable.status);
      setPriority(initialDeliverable.priority);
      setEstimatedHours(String(initialDeliverable.estimatedHours));
      setLoggedHours(String(initialDeliverable.loggedHours));
      setBillable(initialDeliverable.billable);
      setDueDate(toDateInputValue(initialDeliverable.dueDate));
    } else {
      setProjectId(defaultProjectId || projects[0]?.id || '');
      setTitle('');
      setDescription('');
      setStatus('backlog');
      setPriority('medium');
      setEstimatedHours('4');
      setLoggedHours('0');
      setBillable(true);
      setDueDate('');
    }
  }, [open, initialDeliverable, defaultProjectId, projects]);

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

    if (!projectId) {
      localErrors.projectId = 'Select a project';
    }
    if (title.trim().length < 2) {
      localErrors.title = 'Title must be at least 2 characters';
    }
    const est = Number(estimatedHours);
    const logged = Number(loggedHours);
    if (!Number.isFinite(est) || est < 0) {
      localErrors.estimatedHours = 'Estimated hours must be 0 or greater';
    }
    if (!Number.isFinite(logged) || logged < 0) {
      localErrors.loggedHours = 'Logged hours must be 0 or greater';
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
          projectId,
          title: title.trim(),
          description: description.trim(),
          status,
          priority,
          estimatedHours: est,
          loggedHours: logged,
          billable,
          dueDate: dueDate || null,
        },
        initialDeliverable?.id,
      );
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        if (err.details) setFieldErrors(err.details);
      } else {
        setErrorMessage('Failed to save deliverable. Please try again.');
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
      aria-labelledby="deliverable-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="deliverable-modal-title" className="text-base font-semibold text-slate-900">
            {initialDeliverable ? 'Edit Deliverable' : 'New Deliverable'}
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
            <label htmlFor="deliv-proj" className="block text-xs font-medium text-slate-700 mb-1">
              Project
            </label>
            <select
              id="deliv-proj"
              required
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              {projects.length === 0 && <option value="">No projects available</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.clientName} — {p.name}
                </option>
              ))}
            </select>
            {fieldErrors.projectId && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.projectId}</p>
            )}
          </div>

          <div>
            <label htmlFor="deliv-title" className="block text-xs font-medium text-slate-700 mb-1">
              Deliverable Title
            </label>
            <input
              id="deliv-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Carrier Onboarding Multi-Step Form"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
            {fieldErrors.title && (
              <p className="mt-1 text-xs text-red-700">{fieldErrors.title}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="deliv-status" className="block text-xs font-medium text-slate-700 mb-1">
                Status
              </label>
              <select
                id="deliv-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as DeliverableStatus)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                <option value="backlog">Backlog</option>
                <option value="in_progress">In Progress</option>
                <option value="in_review">In Review</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div>
              <label htmlFor="deliv-priority" className="block text-xs font-medium text-slate-700 mb-1">
                Priority
              </label>
              <select
                id="deliv-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as DeliverablePriority)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="deliv-est" className="block text-xs font-medium text-slate-700 mb-1">
                Estimated Hours
              </label>
              <input
                id="deliv-est"
                type="number"
                step="0.5"
                min="0"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              {fieldErrors.estimatedHours && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.estimatedHours}</p>
              )}
            </div>

            <div>
              <label htmlFor="deliv-logged" className="block text-xs font-medium text-slate-700 mb-1">
                Logged Hours
              </label>
              <input
                id="deliv-logged"
                type="number"
                step="0.5"
                min="0"
                value={loggedHours}
                onChange={(e) => setLoggedHours(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
              {fieldErrors.loggedHours && (
                <p className="mt-1 text-xs text-red-700">{fieldErrors.loggedHours}</p>
              )}
            </div>

            <div>
              <label htmlFor="deliv-due" className="block text-xs font-medium text-slate-700 mb-1">
                Due Date
              </label>
              <input
                id="deliv-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="deliv-desc" className="block text-xs font-medium text-slate-700 mb-1">
              Notes
            </label>
            <textarea
              id="deliv-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Acceptance criteria or implementation notes..."
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={billable}
              onChange={(e) => setBillable(e.target.checked)}
              className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
            />
            <span>Billable to client</span>
          </label>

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
              disabled={submitting || projects.length === 0}
              className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting
                ? 'Saving...'
                : initialDeliverable
                  ? 'Save Changes'
                  : 'Create Deliverable'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
