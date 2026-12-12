import { useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { Application, ApplicationStatus } from '../types';
import { KANBAN_COLUMNS } from '../utils/constants';
import { KanbanColumn } from './KanbanColumn';
import { ApplicationCard } from './ApplicationCard';

export function KanbanBoard({
  applications,
  onMoveStatus,
}: {
  applications: Application[];
  onMoveStatus: (id: string, nextStatus: ApplicationStatus) => Promise<void>;
}) {
  const [activeApp, setActiveApp] = useState<Application | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    })
  );

  const handleDragStart = (event: DragStartEvent) => {
    const app = applications.find((a) => a.id === event.active.id) || null;
    setActiveApp(app);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    setActiveApp(null);
    const { active, over } = event;
    if (!over) return;

    const appId = String(active.id);
    const targetStatus = String(over.id) as ApplicationStatus;
    const currentApp = applications.find((a) => a.id === appId);

    if (!currentApp || currentApp.status === targetStatus) return;
    if (!KANBAN_COLUMNS.some((c) => c.status === targetStatus)) return;

    await onMoveStatus(appId, targetStatus);
  };

  return (
    <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 overflow-x-auto pb-2">
        {KANBAN_COLUMNS.map((col) => (
          <KanbanColumn
            key={col.status}
            status={col.status}
            label={col.label}
            accentClass={col.accentClass}
            badgeClass={col.badgeClass}
            applications={applications.filter((a) => a.status === col.status)}
          />
        ))}
      </div>

      <DragOverlay>
        {activeApp ? <ApplicationCard application={activeApp} isOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
