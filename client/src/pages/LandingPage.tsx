import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BellRing,
  Briefcase,
  Kanban,
  MailCheck,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { user, loading } = useAuth();

  if (!loading && user) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
        <div className="flex items-center gap-2.5 font-bold text-xl">
          <span className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <Briefcase className="w-5 h-5" />
          </span>
          <span>JobTracker</span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 hover:text-indigo-600"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium shadow-sm"
          >
            Get Started
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 pt-12 pb-20">
        <div className="max-w-3xl mx-auto text-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold mb-5">
            <MailCheck className="w-3.5 h-3.5" /> Gmail API Auto-Sync + Kanban + Reminders
          </span>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
            Track every job application without losing a single follow-up.
          </h1>
          <p className="mt-5 text-lg text-slate-600 dark:text-slate-400">
            Organize your search on a drag-and-drop Kanban board, auto-update cards when
            recruiter emails arrive, schedule email reminders, and measure which resume
            version wins callbacks.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-md transition-colors"
            >
              Start Tracking Free <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Sign in to Dashboard
            </Link>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            {
              icon: Kanban,
              title: 'Drag-and-Drop Kanban',
              desc: 'Move cards smoothly from Wishlist to Offer with full status history timelines.',
            },
            {
              icon: MailCheck,
              title: 'Gmail Auto-Updates',
              desc: 'Read-only Gmail sync detects interviews, assessments, offers, and rejections.',
            },
            {
              icon: BellRing,
              title: 'Reliable Reminders',
              desc: 'Background BullMQ workers deliver follow-up, interview, and deadline emails on time.',
            },
            {
              icon: BarChart3,
              title: 'Resume Analytics',
              desc: 'Track response rates, funnel conversions, and top-performing resume versions.',
            },
          ].map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm"
            >
              <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-4">
                <Icon className="w-5 h-5" />
              </div>
              <h3 className="font-semibold text-base">{title}</h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-sm">Privacy-first Gmail integration</h4>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Requests read-only scope only, encrypts refresh tokens with AES-256-GCM,
                discards unrelated emails, and deletes all tokens immediately on disconnect.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
