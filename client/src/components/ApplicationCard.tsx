import { useDraggable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, ExternalLink, GripVertical, MapPin, Mail, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { Application } from '../types';
import { formatShortDate } from '../utils/constants';

export function ApplicationCard({
  application,
  isOverlay = false,
}: {
  application: Application;
  isOverlay?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: application.id,
    data: { application },
  });

  const style = transform
    ? {
        transform: CSS.Translate.toString(transform),
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-sm hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-700 transition-all ${
        isDragging ? 'opacity-40' : ''
      } ${isOverlay ? 'shadow-xl ring-2 ring-indigo-500 rotate-1' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <Link
          to={`/applications/${application.id}`}
          className="min-w-0 flex-1 block"
        >
          <h4 className="font-semibold text-sm text-slate-900 dark:text-slate-100 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
            {application.company}
          </h4>
          <p className="text-xs text-slate-600 dark:text-slate-400 truncate mt-0.5">
            {application.roleTitle}
          </p>
        </Link>

        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label={`Drag ${application.company}`}
          className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
        >
          <GripVertical className="w-4 h-4" />
        </button>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        {application.location && (
          <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
            <MapPin className="w-3 h-3 shrink-0" />
            {application.location}
          </span>
        )}
        {application.dateApplied && (
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3 h-3 shrink-0" />
            {formatShortDate(application.dateApplied)}
          </span>
        )}
      </div>

      {application.tags && application.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {application.tags.slice(0, 3).map((tag) => (
            <span
              key={tag}
              className="px-1.5 py-0.5 text-[10px] font-medium rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center gap-2.5">
          {application.resumeVersion && (
            <span className="truncate max-w-[110px]" title={application.resumeVersion.name}>
              {application.resumeVersion.versionLabel || application.resumeVersion.name}
            </span>
          )}
          {(application._count?.emailEvents ?? 0) > 0 && (
            <span className="inline-flex items-center gap-0.5 text-indigo-500">
              <Mail className="w-3 h-3" /> {application._count?.emailEvents}
            </span>
          )}
          {(application._count?.reminders ?? 0) > 0 && (
            <span className="inline-flex items-center gap-0.5 text-amber-500">
              <Clock className="w-3 h-3" /> {application._count?.reminders}
            </span>
          )}
        </div>

        {application.jobUrl && (
          <a
            href={application.jobUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="hover:text-indigo-600 dark:hover:text-indigo-400"
            title="Open job posting"
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>
    </div>
  );
}
