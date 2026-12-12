import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { FunnelStage } from '../types';

const STAGE_COLORS: Record<string, string> = {
  WISHLIST: '#94a3b8',
  APPLIED: '#3b82f6',
  ONLINE_ASSESSMENT: '#f59e0b',
  INTERVIEW: '#6366f1',
  OFFER: '#10b981',
  REJECTED: '#f43f5e',
};

export function FunnelChart({ data }: { data: FunnelStage[] }) {
  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
        Application Funnel (Stages Reached)
      </h3>
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
        Number of applications reaching each stage and conversion from Applied
      </p>
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
            <XAxis type="number" allowDecimals={false} />
            <YAxis dataKey="label" type="category" width={130} tick={{ fontSize: 12 }} />
            <Tooltip
              formatter={(value: number, _name, props) => [
                `${value} (${props?.payload?.conversionFromApplied ?? 0}% of applied)`,
                'Reached',
              ]}
            />
            <Bar dataKey="reachedCount" radius={[0, 6, 6, 0]}>
              {data.map((entry) => (
                <Cell
                  key={entry.status}
                  fill={STAGE_COLORS[entry.status] || '#6366f1'}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
