import type { CSSProperties, ReactNode } from 'react';
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type CollisionDetection, type DragEndEvent } from '@dnd-kit/core';
import { sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

/** Podaci uz svaki element koji se povlači: vrsta ('grupa' | 'rezija') i grupa kojoj pripada. */
export interface PodaciPovlacenja {
  vrsta: 'grupa' | 'rezija';
  grupa: string;
  /** prazna grupa: na nju se može spustiti režija */
  prazna?: boolean;
}

// spušta se samo na element iste vrste (režija u istoj grupi, grupa na grupu)
const istaVrsta =
  (unutarGrupe: boolean): CollisionDetection =>
  (args) => {
    const a = args.active.data.current as PodaciPovlacenja | undefined;
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((c) => {
        const d = c.data.current as PodaciPovlacenja | undefined;
        if (!a || !d) return false;
        if (unutarGrupe && a.vrsta === 'rezija') return d.vrsta === 'rezija' && d.grupa === a.grupa;
        return d.vrsta === a.vrsta || (a.vrsta === 'rezija' && !!d.prazna);
      }),
    });
  };

/** Okvir za povlačenje: na kraju javi što je spušteno na što. */
export function Povlacenje(props: { children: ReactNode; spusteno: (id: string, naId: string, d: PodaciPovlacenja) => void; unutarGrupe?: boolean }) {
  const senzori = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const kraj = (e: DragEndEvent) => {
    const d = e.active.data.current as PodaciPovlacenja | undefined;
    if (d && e.over && e.over.id !== e.active.id) props.spusteno(String(e.active.id), String(e.over.id), d);
  };
  return (
    <DndContext sensors={senzori} collisionDetection={istaVrsta(!!props.unutarGrupe)} onDragEnd={kraj}>
      {props.children}
    </DndContext>
  );
}

/** Element koji se povlači za ručku. */
export function usePovlacenje(id: string, podaci: PodaciPovlacenja) {
  const s = useSortable({ id, data: podaci });
  const stil: CSSProperties = {
    transform: CSS.Translate.toString(s.transform && { ...s.transform, x: 0 }),
    transition: s.transition,
    position: 'relative',
    zIndex: s.isDragging ? 5 : undefined,
  };
  const rucka = (
    <span
      ref={s.setActivatorNodeRef}
      className="rucka"
      aria-label="Povuci za premještanje"
      title="Povuci gore ili dolje"
      onClick={(e) => e.stopPropagation()}
      {...s.attributes}
      {...s.listeners}
    >
      ⠿
    </span>
  );
  return { ref: s.setNodeRef, stil, rucka, vuce: s.isDragging };
}
