import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../services/apiClient';
import { itService } from '../../services/itService';
import { AlertBanner, enterpriseInputClass, FormField } from '../common/FormControls';
import type { ItTicket, TicketCategory, TicketPriority } from '../../types/it';

const CATEGORIES: TicketCategory[] = [
  'Hardware',
  'Software',
  'Network',
  'Email',
  'Account Access',
  'Other',
];

export function EmployeeItSupportTab() {
  const { notifySuccess } = useAuth();
  const [tickets, setTickets] = useState<ItTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Hardware');
  const [priority, setPriority] = useState<TicketPriority>('medium');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await itService.listMyTickets();
      setTickets(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load IT tickets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const created = await itService.createTicket({
        title: title.trim(),
        category,
        description: description.trim(),
        priority,
      });
      if (attachment) {
        await itService.uploadAttachment(created.id, attachment);
      }
      notifySuccess(`Created ticket ${created.ticket_code}.`);
      setTitle('');
      setDescription('');
      setAttachment(null);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create ticket.');
    } finally {
      setCreating(false);
    }
  }

  async function handleAddComment(ticket: ItTicket) {
    const text = window.prompt(`Add comment to ${ticket.ticket_code}:`);
    if (!text || !text.trim()) return;
    setError(null);
    try {
      await itService.addComment(ticket.id, text.trim());
      notifySuccess('Comment added.');
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add comment.');
    }
  }

  async function handleConfirmResolution(ticket: ItTicket) {
    setError(null);
    try {
      await itService.confirmResolution(ticket.id);
      notifySuccess(`Ticket ${ticket.ticket_code} closed.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not confirm resolution.');
    }
  }

  async function handleReopen(ticket: ItTicket) {
    const reason = window.prompt(`Reason for reopening ${ticket.ticket_code}:`);
    if (!reason || !reason.trim()) return;
    setError(null);
    try {
      await itService.reopenTicket(ticket.id, reason.trim());
      notifySuccess(`Ticket ${ticket.ticket_code} reopened.`);
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reopen ticket.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">IT Support</h2>
        <p className="text-sm text-slate-600 mt-0.5">
          Raise hardware, software, network, or access tickets and track live IT resolution.
        </p>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs grid gap-4 sm:grid-cols-2"
      >
        <FormField id="it-title" label="Ticket Title" required>
          <input
            id="it-title"
            required
            minLength={3}
            placeholder="e.g. VPN client fails to authenticate"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={enterpriseInputClass}
          />
        </FormField>
        <div className="grid gap-3 grid-cols-2">
          <FormField id="it-cat" label="Category">
            <select
              id="it-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as TicketCategory)}
              className={enterpriseInputClass}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="it-prio" label="Priority">
            <select
              id="it-prio"
              value={priority}
              onChange={(e) => setPriority(e.target.value as TicketPriority)}
              className={enterpriseInputClass}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </FormField>
        </div>
        <div className="sm:col-span-2">
          <FormField id="it-desc" label="Issue Description" required>
            <textarea
              id="it-desc"
              required
              minLength={5}
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={enterpriseInputClass}
            />
          </FormField>
        </div>
        <FormField id="it-att" label="Attachment (optional)">
          <input
            id="it-att"
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.txt,.log,.doc,.docx"
            onChange={(e) => setAttachment(e.target.files?.[0] || null)}
            className="text-xs text-slate-600"
          />
        </FormField>
        <div className="flex items-end justify-end">
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-60 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            {creating ? 'Submitting...' : 'Submit Ticket'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-3.5 text-sm font-semibold text-slate-900">
          My IT Tickets ({tickets.length})
        </div>
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
          </div>
        ) : tickets.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No IT tickets raised yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {tickets.map((t) => (
              <div key={t.id} className="p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-data text-xs font-semibold text-violet-700">
                        {t.ticket_code}
                      </span>
                      <span className="text-sm font-semibold text-slate-900">{t.title}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                        {t.category}
                      </span>
                      <span className="rounded-full bg-violet-50 border border-violet-200 px-2.5 py-0.5 text-[11px] font-medium text-violet-800">
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{t.description}</p>
                    <div className="text-xs text-slate-500 mt-1">
                      Priority: <strong className="capitalize">{t.priority}</strong>
                      {t.assigned_to_name ? ` • Assigned to: ${t.assigned_to_name}` : ' • Unassigned'}
                      {t.resolution_notes ? ` • Resolution: ${t.resolution_notes}` : ''}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {t.attachment_file_name && (
                      <button
                        type="button"
                        onClick={() => void itService.downloadAttachment(t.id, t.attachment_file_name!)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                        Attachment
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleAddComment(t)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 cursor-pointer"
                    >
                      <MessageSquare className="h-3 w-3" />
                      Comment ({t.comments.length})
                    </button>
                    {t.status === 'Resolved' && (
                      <button
                        type="button"
                        onClick={() => void handleConfirmResolution(t)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        Confirm Resolution
                      </button>
                    )}
                    {(t.status === 'Resolved' || t.status === 'Closed') && (
                      <button
                        type="button"
                        onClick={() => void handleReopen(t)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Reopen
                      </button>
                    )}
                  </div>
                </div>
                {t.comments.length > 0 && (
                  <div className="rounded-xl bg-slate-50 p-3 space-y-1.5">
                    {t.comments.map((c) => (
                      <div key={c.id} className="text-xs text-slate-700">
                        <span className="font-semibold">{c.author_name}:</span> {c.comment}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
