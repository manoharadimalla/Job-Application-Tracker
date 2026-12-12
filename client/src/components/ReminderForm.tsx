import React, { useState } from 'react';
import { BellPlus } from 'lucide-react';
import { remindersApi } from '../services/api';
import type { Reminder, ReminderType } from '../types';

export function ReminderForm({
  applicationId,
  onCreated,
}: {
  applicationId: string;
  onCreated: (reminder: Reminder) => void;
}) {
  const [type, setType] = useState<ReminderType>('follow_up');
  const [remindAt, setRemindAt] = useState(() => {
    const d = new Date(Date.now() + 7 * 86400000);
    return d.toISOString().slice(0, 16);
  });
  const [message, setMessage] = useState('Follow up with recruiter');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !remindAt) {
      setError('Please provide a date/time and message.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const reminder = await remindersApi.create(applicationId, {
        type,
        remindAt: new Date(remindAt).toISOString(),
        message: message.trim(),
      });
      onCreated(reminder);
      setMessage('');
    } catch (err: any) {
      setError(err?.response?.data?.error || 'Failed to create reminder');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3 bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
      {error && <p className="text-xs text-rose-600">{error}</p>}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Type
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ReminderType)}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          >
            <option value="follow_up">Follow-up</option>
            <option value="interview">Interview</option>
            <option value="deadline">Deadline</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
            Remind At
          </label>
          <input
            type="datetime-local"
            value={remindAt}
            onChange={(e) => setRemindAt(e.target.value)}
            required
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
          Message
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g. Send thank-you note or check application status"
            required
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-50"
          >
            <BellPlus className="w-4 h-4" />
            {submitting ? 'Adding...' : 'Add'}
          </button>
        </div>
      </div>
    </form>
  );
}
