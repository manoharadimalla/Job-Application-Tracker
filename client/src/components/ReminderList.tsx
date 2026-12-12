import { Clock, Trash2 } from 'lucide-react';
import type { Reminder } from '../types';
import { formatDateTime } from '../utils/constants';

export function ReminderList({
  reminders,
  onDelete,
}: {
  reminders: Reminder[];
  onDelete: (id: string) => Promise<void>;
}) {
  if (reminders.length === 0) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        No reminders scheduled for this application.
      </p>
    );
  }

  return (
    <ul className="space-y-2">
      {reminders.map((r) => (
        <li
          key={r.id}
          className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                {r.message}
              </span>
              <span
                className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded-full ${
                  r.status === 'sent'
                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                    : r.status === 'failed'
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                }`}
              >
                {r.status}
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {r.type.replace(/_/g, ' ')} • {formatDateTime(r.remindAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDelete(r.id)}
            aria-label="Delete reminder"
            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </li>
      ))}
    </ul>
  );
}
