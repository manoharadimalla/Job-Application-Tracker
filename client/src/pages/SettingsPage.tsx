import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Mail, RefreshCw, ShieldCheck, Unplug } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authApi, gmailApi } from '../services/api';
import type { EmailEvent } from '../types';
import { Layout } from '../components/Layout';
import { formatDateTime } from '../utils/constants';

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [searchParams] = useSearchParams();
  const [name, setName] = useState(user?.name || '');
  const [emailNotifications, setEmailNotifications] = useState(
    user?.emailNotifications ?? true
  );
  const [weeklySummary, setWeeklySummary] = useState(user?.weeklySummary ?? true);
  const [savingProfile, setSavingProfile] = useState(false);

  const [gmailConnected, setGmailConnected] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [events, setEvents] = useState<EmailEvent[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  const loadGmailState = async () => {
    try {
      const [status, evts] = await Promise.all([gmailApi.status(), gmailApi.events()]);
      setGmailConnected(status.connected);
      setLastSyncedAt(status.lastSyncedAt);
      setEvents(evts);
    } catch {
      // Ignore if unauthenticated
    }
  };

  useEffect(() => {
    if (user) {
      setName(user.name);
      setEmailNotifications(user.emailNotifications);
      setWeeklySummary(user.weeklySummary);
    }
    loadGmailState();
    const gmailParam = searchParams.get('gmail');
    if (gmailParam === 'connected') {
      setStatusMessage('Gmail connected successfully!');
    } else if (gmailParam === 'error' || gmailParam === 'invalid_state') {
      setStatusMessage('Could not complete Gmail authorization. Please try again.');
    }
  }, [user, searchParams]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await authApi.updateMe({ name, emailNotifications, weeklySummary });
      await refreshUser();
      setStatusMessage('Settings saved.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleConnectGmail = async () => {
    try {
      const url = await gmailApi.getConnectUrl();
      window.location.href = url;
    } catch (err: any) {
      setStatusMessage(
        err?.response?.data?.error || 'Google OAuth credentials are not configured.'
      );
    }
  };

  const handleManualSync = async () => {
    setSyncing(true);
    setStatusMessage('');
    try {
      const result = await gmailApi.sync();
      setStatusMessage(
        `Scanned ${result.scanned} emails • Matched ${result.matched} • Auto-updated ${result.updated} • Pending review ${result.pendingReview}`
      );
      await loadGmailState();
    } catch (err: any) {
      setStatusMessage(err?.response?.data?.error || 'Failed to sync Gmail.');
    } finally {
      setSyncing(false);
    }
  };

  const handleDisconnectGmail = async () => {
    await gmailApi.disconnect();
    setGmailConnected(false);
    setLastSyncedAt(null);
    setStatusMessage('Gmail disconnected and stored OAuth tokens deleted.');
  };

  return (
    <Layout>
      <div className="max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manage your profile, notification preferences, and Gmail auto-sync
          </p>
        </div>

        {statusMessage && (
          <div className="p-3.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 text-sm text-indigo-800 dark:text-indigo-200">
            {statusMessage}
          </div>
        )}

        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold">Profile & Notifications</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={user?.email || ''}
                disabled
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-sm text-slate-500"
              />
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Send reminder notifications by email
            </label>
            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={weeklySummary}
                onChange={(e) => setWeeklySummary(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              Send weekly job search summary email
            </label>
          </div>

          <button
            type="submit"
            disabled={savingProfile}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-50"
          >
            {savingProfile ? 'Saving...' : 'Save Preferences'}
          </button>
        </form>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <Mail className="w-4 h-4 text-indigo-500" />
                Gmail Integration
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {gmailConnected
                  ? `Connected • Last synced: ${lastSyncedAt ? formatDateTime(lastSyncedAt) : 'Never'}`
                  : 'Not connected — connect read-only Gmail access to auto-update applications'}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {!gmailConnected ? (
                <button
                  type="button"
                  onClick={handleConnectGmail}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
                >
                  <Mail className="w-4 h-4" /> Connect Gmail
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleManualSync}
                    disabled={syncing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium disabled:opacity-50"
                  >
                    <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                    {syncing ? 'Syncing...' : 'Sync Now'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDisconnectGmail}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 text-sm font-medium hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Unplug className="w-4 h-4" /> Disconnect
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-600 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>
              Privacy guarantees: we request <code>gmail.readonly</code> scope only, encrypt
              your refresh token with AES-256-GCM, only store short snippets for emails
              matching companies you applied to, and delete all tokens when you disconnect.
            </span>
          </div>

          {events.length > 0 && (
            <div className="pt-2">
              <h3 className="text-sm font-semibold mb-2">Recent Detected Emails</h3>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {events.slice(0, 10).map((ev) => (
                  <li key={ev.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <Link
                        to={`/applications/${ev.applicationId}`}
                        className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                      >
                        {ev.application?.company} — {ev.subject}
                      </Link>
                      <p className="text-xs text-slate-500 truncate">{ev.snippet}</p>
                    </div>
                    <span className="px-2 py-0.5 text-xs rounded-full bg-slate-100 dark:bg-slate-800 shrink-0">
                      {ev.classification} ({Math.round(ev.confidence * 100)}%)
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </Layout>
  );
}
