import { Mail, User } from 'lucide-react';
import type { StatusHistoryItem } from '../types';
import { formatDateTime, STATUS_LABEL_MAP } from '../utils/constants';

export function StatusTimeline({ history }: { history: StatusHistoryItem[] }) {
  if (history.length === 0) {
    return (
      <p className="text-sm text-slate-500 dark:text-slate-400">
        No status changes recorded yet.
      </p>
    );
  }

  return (
    <ol className="relative border-l border-slate-200 dark:border-slate-800 ml-3 space-y-5">
      {history.map((item) => (
        <li key={item.id} className="ml-5">
          <span
            className={`absolute -left-2.5 flex items-center justify-center w-5 h-5 rounded-full ring-4 ring-white dark:ring-slate-900 ${
              item.source === 'email'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            {item.source === 'email' ? (
              <Mail className="w-3 h-3" />
            ) : (
              <User className="w-3 h-3" />
            )}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {item.fromStatus
                ? `${STATUS_LABEL_MAP[item.fromStatus]} → ${STATUS_LABEL_MAP[item.toStatus]}`
                : `Started at ${STATUS_LABEL_MAP[item.toStatus]}`}
            </span>
            <span
              className={`px-2 py-0.5 text-[11px] font-medium rounded-full ${
                item.source === 'email'
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
              }`}
            >
              {item.source === 'email' ? 'Gmail auto-sync' : 'Manual'}
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">{formatDateTime(item.changedAt)}</p>
          {item.emailEvent && (
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/60 px-2.5 py-1.5 rounded-md">
              Triggered by: {item.emailEvent.subject}
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}
