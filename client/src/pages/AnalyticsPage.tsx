import { useEffect, useState } from 'react';
import { analyticsApi } from '../services/api';
import type {
  AnalyticsSummary,
  FunnelStage,
  ResumePerformancePoint,
  WeeklyActivityPoint,
} from '../types';
import { Layout } from '../components/Layout';
import { FunnelChart } from '../components/FunnelChart';
import { WeeklyActivityChart } from '../components/WeeklyActivityChart';
import { ResumePerformanceChart } from '../components/ResumePerformanceChart';
import { Skeleton } from '../components/Skeleton';

export function AnalyticsPage() {
  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);
  const [funnel, setFunnel] = useState<FunnelStage[]>([]);
  const [weekly, setWeekly] = useState<WeeklyActivityPoint[]>([]);
  const [resumePerf, setResumePerf] = useState<ResumePerformancePoint[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      analyticsApi.summary(),
      analyticsApi.funnel(),
      analyticsApi.weekly(),
      analyticsApi.resumePerformance(),
    ])
      .then(([s, f, w, r]) => {
        setSummary(s);
        setFunnel(f);
        setWeekly(w);
        setResumePerf(r);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Measure response rates, funnel conversion, weekly pace, and resume version
            performance
          </p>
        </div>

        {loading ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-72 rounded-xl" />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Applied</p>
                <p className="mt-1 text-2xl font-bold">{summary?.appliedCount ?? 0}</p>
                <p className="text-xs text-slate-400 mt-1">
                  {summary?.totalApplications ?? 0} total incl. wishlist
                </p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Response Rate</p>
                <p className="mt-1 text-2xl font-bold text-indigo-600 dark:text-indigo-400">
                  {summary?.responseRate ?? 0}%
                </p>
                <p className="text-xs text-slate-400 mt-1">Recruiter replies & moves</p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Avg. Time to First Reply</p>
                <p className="mt-1 text-2xl font-bold">
                  {summary?.avgDaysToFirstReply !== null &&
                  summary?.avgDaysToFirstReply !== undefined
                    ? `${summary.avgDaysToFirstReply}d`
                    : '—'}
                </p>
                <p className="text-xs text-slate-400 mt-1">Days from applied date</p>
              </div>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
                <p className="text-xs font-medium text-slate-500">Offer Rate</p>
                <p className="mt-1 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                  {summary?.offerRate ?? 0}%
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  {summary?.offerCount ?? 0} offers received
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <FunnelChart data={funnel} />
              <WeeklyActivityChart data={weekly} />
            </div>

            <ResumePerformanceChart data={resumePerf} />
          </>
        )}
      </div>
    </Layout>
  );
}
