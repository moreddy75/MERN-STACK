import { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import type { Invoice, InvoiceStatus } from '../types/domain';
import { formatCurrency, formatDate } from '../utils/format';
import { InvoiceStatusText } from './StatusText';

interface InvoicePreviewModalProps {
  invoice: Invoice | null;
  onClose: () => void;
  onUpdateStatus: (id: string, status: InvoiceStatus) => Promise<void>;
}

export function InvoicePreviewModal({
  invoice,
  onClose,
  onUpdateStatus,
}: InvoicePreviewModalProps) {
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!invoice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [invoice, onClose]);

  if (!invoice) return null;

  const handleTransition = async (status: InvoiceStatus) => {
    setUpdating(true);
    try {
      await onUpdateStatus(invoice.id, status);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-preview-title"
    >
      <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between no-print">
          <div className="flex items-center gap-3">
            <h2 id="invoice-preview-title" className="text-base font-semibold font-mono text-slate-900">
              {invoice.invoiceNumber}
            </h2>
            <InvoiceStatusText status={invoice.status} />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div>
              <p className="text-lg font-bold text-slate-900">Northwind Advisory</p>
              <p className="text-xs text-slate-500 mt-0.5">Elena Park · Principal Consultant</p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs text-slate-500">Bill To</p>
              <p className="text-sm font-semibold text-slate-900">
                {invoice.project?.clientName ?? 'Client'}
              </p>
              <p className="text-xs text-slate-600">{invoice.project?.name ?? ''}</p>
              {invoice.project?.clientEmail && (
                <p className="text-xs text-slate-500">{invoice.project.clientEmail}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 py-3 border-y border-slate-200 text-xs">
            <div>
              <span className="text-slate-500 block">Issue Date</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {formatDate(invoice.issueDate)}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Due Date</span>
              <span className="font-mono tabular-nums font-medium text-slate-900">
                {formatDate(invoice.dueDate)}
              </span>
            </div>
            <div className="text-right">
              <span className="text-slate-500 block">Total Due</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900">
                {formatCurrency(invoice.totalAmount)}
              </span>
            </div>
          </div>

          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2">Description</th>
                <th className="py-2 text-right">Qty</th>
                <th className="py-2 text-right">Unit Price</th>
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoice.lineItems.map((item, idx) => (
                <tr key={idx}>
                  <td className="py-2.5 text-slate-800">{item.description}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-xs text-slate-600">
                    {item.quantity}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-xs text-slate-600">
                    {formatCurrency(item.unitPrice)}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatCurrency(item.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pt-4 border-t border-slate-200">
            <div className="text-xs text-slate-500 max-w-sm">
              {invoice.notes && <p>{invoice.notes}</p>}
              {invoice.paidAt && (
                <p className="mt-1 text-emerald-700 font-medium">
                  Paid on {formatDate(invoice.paidAt)}
                </p>
              )}
            </div>
            <div className="text-right">
              <span className="text-xs text-slate-500">Total Amount</span>
              <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {formatCurrency(invoice.totalAmount)}
              </p>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-2">
            {invoice.status !== 'sent' && invoice.status !== 'paid' && (
              <button
                type="button"
                disabled={updating}
                onClick={() => handleTransition('sent')}
                className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 disabled:opacity-50"
              >
                Mark as Sent
              </button>
            )}
            {invoice.status !== 'paid' && (
              <button
                type="button"
                disabled={updating}
                onClick={() => handleTransition('paid')}
                className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-50"
              >
                Record Payment
              </button>
            )}
            {invoice.status === 'sent' && (
              <button
                type="button"
                disabled={updating}
                onClick={() => handleTransition('overdue')}
                className="px-3 py-1.5 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-50"
              >
                Mark Overdue
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
