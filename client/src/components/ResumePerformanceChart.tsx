import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { ResumePerformancePoint } from '../types';

export function ResumePerformanceChart({ data }: { data: ResumePerformancePoint[] }) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        Resume Version Callback Rate
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        Compare callback rates (% reaching OA, Interview, or Offer) across uploaded resumes
      </p>
      <div className="h-72">
        {data.length === 0 ? (
          <div className="h-full flex items-center justify-center text-sm text-slate-400">
            Upload resume versions and link them to applications to compare performance.
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
              <XAxis dataKey="versionLabel" tick={{ fontSize: 12 }} />
              <YAxis unit="%" domain={[0, 100]} />
              <Tooltip
                formatter={(value: number, _name, props) => [
                  `${value}% (${props?.payload?.callbacks ?? 0}/${props?.payload?.totalApplications ?? 0} apps)`,
                  'Callback Rate',
                ]}
              />
              <Bar dataKey="callbackRate" fill="#10b981" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}
