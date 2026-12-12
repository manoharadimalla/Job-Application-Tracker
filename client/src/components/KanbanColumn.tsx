import { useDroppable } from '@dnd-kit/core';
import type { Application, ApplicationStatus } from '../types';
import { ApplicationCard } from './ApplicationCard';

export function KanbanColumn({
  status,
  label,
  accentClass,
  badgeClass,
  applications,
}: {
  status: ApplicationStatus;
  label: string;
  accentClass: string;
  badgeClass: string;
  applications: Application[];
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });

  return (
    <section
      ref={setNodeRef}
      data-testid={`kanban-column-${status}`}
      className={`flex flex-col min-w-[260px] w-full bg-slate-100/75 dark:bg-slate-900/50 border border-slate-200/80 dark:border-slate-800 border-t-4 ${accentClass} rounded-xl transition-colors ${
        isOver ? 'ring-2 ring-indigo-500 bg-indigo-50/40 dark:bg-indigo-950/20' : ''
      }`}
    >
      <header className="px-3.5 py-3 flex items-center justify-between border-b border-slate-200/70 dark:border-slate-800">
        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">{label}</h3>
        <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${badgeClass}`}>
          {applications.length}
        </span>
      </header>

      <div className="p-2.5 space-y-2.5 flex-1 min-h-[240px] max-h-[68vh] overflow-y-auto kanban-scroll">
        {applications.length === 0 ? (
          <div className="h-24 flex items-center justify-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-400">
            Drop card here
          </div>
        ) : (
          applications.map((app) => <ApplicationCard key={app.id} application={app} />)
        )}
      </div>
    </section>
  );
}
