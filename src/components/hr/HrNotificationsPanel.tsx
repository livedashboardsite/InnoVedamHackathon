import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck, CheckCircle2, ExternalLink, Loader2 } from 'lucide-react';
import { hrService } from '../../services/hrService';
import { ApiError } from '../../services/apiClient';
import { AlertBanner } from '../common/FormControls';
import type { HrNotification } from '../../types/hr';

interface HrNotificationsPanelProps {
  onOpenRelated?: (category: string) => void;
}

export function HrNotificationsPanel({ onOpenRelated }: HrNotificationsPanelProps) {
  const [items, setItems] = useState<HrNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await hrService.listNotifications();
      setItems(list);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleMarkRead(id: string) {
    try {
      await hrService.markNotificationRead(id);
      setItems((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to update notification.');
    }
  }

  async function handleMarkAllRead() {
    try {
      await hrService.markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to mark all as read.');
    }
  }

  const unreadCount = items.filter((i) => !i.is_read).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Notifications</h2>
          <p className="text-sm text-slate-600 mt-0.5">
            Real-time workflow alerts for onboarding, documents, tasks, leave, attendance, and IT tickets.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-violet-50 border border-violet-200 px-3 py-1 text-xs font-semibold text-violet-800">
            {unreadCount} Unread
          </span>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void handleMarkAllRead()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <CheckCheck className="h-3.5 w-3.5 text-violet-700" />
              Mark all read
            </button>
          )}
        </div>
      </div>

      {error && <AlertBanner variant="error" message={error} />}

      <div className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-violet-700" />
          </div>
        ) : items.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No notifications yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((n) => (
              <div
                key={n.id}
                className={`px-5 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
                  n.is_read ? 'bg-white' : 'bg-violet-50/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <Bell className={`h-4 w-4 mt-0.5 shrink-0 ${n.is_read ? 'text-slate-400' : 'text-violet-700'}`} />
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{n.title}</div>
                    <div className="text-xs text-slate-600 mt-0.5">{n.message}</div>
                    <div className="text-[11px] text-slate-400 mt-1 font-mono-data">
                      {new Date(n.created_at).toLocaleString()} &bull; {n.category}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-center">
                  {onOpenRelated && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!n.is_read) void handleMarkRead(n.id);
                        onOpenRelated(n.category);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800 hover:bg-violet-100 cursor-pointer"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Open
                    </button>
                  )}
                  {!n.is_read && (
                    <button
                      type="button"
                      onClick={() => void handleMarkRead(n.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
