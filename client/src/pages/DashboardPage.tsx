import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Plus, Search, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { analyticsApi, applicationsApi, notificationsApi } from '../services/api';
import type {
  ActivityFeedItem,
  AnalyticsSummary,
  Application,
  ApplicationStatus,
} from '../types';
import { Layout } from '../components/Layout';
import { KanbanBoard } from '../components/KanbanBoard';
import { ApplicationForm } from '../components/ApplicationForm';
import { DashboardSkeleton } from '../components/Skeleton';
import { formatDateTime } from '../utils/constants';

export function DashboardPage() {
  const [applications, setApplications] = useState<Application[]>([]);
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [activity, setActivity] = useState<ActivityFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tagFilter, setTagFilter] = useState('');
  const [sort, setSort] = useState('updated');
  const [showModal, setShowModal] = useState(false);
  const [showActivity, setShowActivity] = useState(false);
  const [toastError, setToastError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [apps, sum, feed] = await Promise.all([
        applicationsApi.list({ search, tag: tagFilter, sort }),
        analyticsApi.summary(),
        notificationsApi.activityFeed(),
      ]);
      setApplications(apps);
      setSummary(sum);
      setActivity(feed);
    } catch {
      setToastError('Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [search, tagFilter, sort]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Keyboard shortcut 'N' to open New Application modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setShowModal(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    applications.forEach((a) => a.tags?.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [applications]);

  // Optimistic drag & drop status update with rollback on failure
  const handleMoveStatus = async (id: string, nextStatus: ApplicationStatus) => {
    const previous = applications;
    setToastError('');
    setApplications((prev) =>
      prev.map((a) => (a.id === id ? { ...a, status: nextStatus } : a))
    );

    try {
      const updated = await applicationsApi.updateStatus(id, nextStatus);
      setApplications((prev) => prev.map((a) => (a.id === id ? updated : a)));
      analyticsApi.summary().then(setSummary).catch(() => {});
      notificationsApi.activityFeed().then(setActivity).catch(() => {});
    } catch {
      setApplications(previous);
      setToastError('Failed to update status — rolled back card position.');
    }
  };

  return (
    <Layout onQuickAdd={() => setShowModal(true)}>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Application Board</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Drag cards across stages or press{' '}
              <kbd className="px-1.5 py-0.5 text-xs rounded bg-slate-200 dark:bg-slate-800">
                N
              </kbd>{' '}
              to add an application
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowActivity((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Activity className="w-4 h-4 text-indigo-500" />
              Activity Feed
            </button>
          </div>
        </div>

        {toastError && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300">
            {toastError}
          </div>
        )}

        {loading ? (
          <DashboardSkeleton />
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Total Applications
                </p>
                <p className="mt-1 text-2xl font-bold">{summary?.totalApplications ?? 0}</p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Response Rate
                </p>
                <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                  {summary?.responseRate ?? 0}%
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Interviews
                </p>
                <p className="mt-1 text-2xl font-bold">{summary?.interviewCount ?? 0}</p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Offers
                </p>
                <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {summary?.offerCount ?? 0}
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search company, role, location, or notes..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <select
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                aria-label="Filter by tag"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="">All tags</option>
                {allTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>

              <select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort applications"
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="updated">Recently Updated</option>
                <option value="newest">Newest Added</option>
                <option value="oldest">Oldest Added</option>
                <option value="company">Company (A-Z)</option>
              </select>
            </div>

            {showActivity && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <h3 className="text-sm font-semibold mb-3">Recent Activity Feed</h3>
                {activity.length === 0 ? (
                  <p className="text-sm text-slate-500">No activity recorded yet.</p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
                    {activity.map((item) => (
                      <li key={item.id} className="py-2.5 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <Link
                            to={`/applications/${item.applicationId}`}
                            className="text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                          >
                            {item.company} — {item.roleTitle}
                          </Link>
                          <p className="text-xs text-slate-700 dark:text-slate-300">{item.title}</p>
                          <p className="text-[11px] text-slate-400">{item.meta}</p>
                        </div>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatDateTime(item.timestamp)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {applications.length === 0 && !search && !tagFilter ? (
              <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-12 text-center">
                <Sparkles className="w-10 h-10 text-indigo-500 mx-auto mb-3" />
                <h3 className="text-lg font-semibold">Your board is empty</h3>
                <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1">
                  Add your first job or internship application manually, or paste a posting
                  link to autofill the company and role.
                </p>
                <button
                  type="button"
                  onClick={() => setShowModal(true)}
                  className="mt-5 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium"
                >
                  <Plus className="w-4 h-4" /> Add First Application
                </button>
              </div>
            ) : (
              <KanbanBoard applications={applications} onMoveStatus={handleMoveStatus} />
            )}
          </>
        )}
      </div>

      <ApplicationForm
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        onSaved={() => loadData()}
      />
    </Layout>
  );
}
