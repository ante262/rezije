import { createContext, useContext, useState, type CSSProperties, type ReactNode } from 'react';
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type Modifier,
} from '@dnd-kit/core';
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

// režija se ne može izvući izvan popisa svoje grupe (obroci)
const uSvojojGrupi: Modifier = ({ transform, active, activeNodeRect }) => {
  const d = active?.data.current as PodaciPovlacenja | undefined;
  if (!d || d.vrsta !== 'rezija' || !activeNodeRect) return transform;
  const el = document.querySelector(`[data-popis-grupe="${window.CSS.escape(d.grupa)}"]`);
  if (!el) return transform;
  const r = el.getBoundingClientRect();
  return { ...transform, y: Math.min(Math.max(transform.y, r.top - activeNodeRect.top), r.bottom - activeNodeRect.bottom) };
};

/** Gdje će se spustiti režija povučena u drugu grupu. */
interface Umetanje {
  naId: string;
  ispod: boolean;
}
const UmetanjeKontekst = createContext<Umetanje | null>(null);

/** Okvir za povlačenje: na kraju javi što je spušteno na što. */
export function Povlacenje(props: { children: ReactNode; spusteno: (id: string, naId: string, d: PodaciPovlacenja, ispod?: boolean) => void; unutarGrupe?: boolean }) {
  const [umetanje, setUmetanje] = useState<Umetanje | null>(null);
  // kopija povučenog elementa koja prati pokazivač (i preko drugih grupa)
  const [kopija, setKopija] = useState<{ html: string; sirina: number; redak: boolean } | null>(null);
  const pocetak = (e: DragStartEvent) => {
    const el = document.querySelector(`[data-povlaci="${window.CSS.escape(String(e.active.id))}"]`);
    if (el) setKopija({ html: el.outerHTML, sirina: el.getBoundingClientRect().width, redak: el.tagName === 'TR' });
  };
  const senzori = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  // u drugoj grupi: iznad ili ispod ciljnog retka, prema tome je li povučeni redak u gornjoj ili donjoj polovici
  const uDrugoj = (e: DragOverEvent): Umetanje | null => {
    const a = e.active.data.current as PodaciPovlacenja | undefined;
    const d = e.over?.data.current as PodaciPovlacenja | undefined;
    if (!a || !d || !e.over || a.vrsta !== 'rezija' || d.grupa === a.grupa) return null;
    const r = e.active.rect.current.translated;
    const sredina = r ? r.top + r.height / 2 : 0;
    return { naId: String(e.over.id), ispod: sredina > e.over.rect.top + e.over.rect.height / 2 };
  };
  const preko = (e: DragOverEvent) => {
    const u = uDrugoj(e);
    setUmetanje((s) => (s?.naId === u?.naId && s?.ispod === u?.ispod ? s : u));
  };
  const kraj = (e: DragEndEvent) => {
    const u = uDrugoj(e);
    setUmetanje(null);
    setKopija(null);
    const d = e.active.data.current as PodaciPovlacenja | undefined;
    if (d && e.over && e.over.id !== e.active.id) props.spusteno(String(e.active.id), String(e.over.id), d, u?.ispod);
  };
  return (
    <DndContext
      sensors={senzori}
      collisionDetection={istaVrsta(!!props.unutarGrupe)}
      modifiers={props.unutarGrupe ? [uSvojojGrupi] : undefined}
      onDragStart={pocetak}
      onDragOver={preko}
      onDragMove={preko}
      onDragEnd={kraj}
      onDragCancel={() => {
        setUmetanje(null);
        setKopija(null);
      }}
    >
      <UmetanjeKontekst.Provider value={umetanje}>{props.children}</UmetanjeKontekst.Provider>
      <DragOverlay dropAnimation={null}>
        {kopija &&
          (kopija.redak ? (
            <table className="tablica povlaci-kopija" style={{ width: kopija.sirina }}>
              <tbody dangerouslySetInnerHTML={{ __html: kopija.html }} />
            </table>
          ) : (
            <div className="povlaci-kopija" style={{ width: kopija.sirina }} dangerouslySetInnerHTML={{ __html: kopija.html }} />
          ))}
      </DragOverlay>
    </DndContext>
  );
}

/** Element koji se povlači za ručku. */
export function usePovlacenje(id: string, podaci: PodaciPovlacenja) {
  const s = useSortable({ id, data: podaci });
  const u = useContext(UmetanjeKontekst);
  const stil: CSSProperties = {
    transform: CSS.Translate.toString(s.transform && { ...s.transform, x: 0 }),
    transition: s.transition,
    position: 'relative',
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
  /** klasa koja označi mjesto umetanja: crta iznad/ispod retka ili istaknuta prazna grupa */
  const umetni = u?.naId === id ? (podaci.vrsta === 'grupa' ? ' umetni-u' : u.ispod ? ' umetni-ispod' : ' umetni-iznad') : '';
  const ref = (el: HTMLElement | null) => {
    s.setNodeRef(el);
    el?.setAttribute('data-povlaci', id);
  };
  return { ref, stil, rucka, vuce: s.isDragging, umetni };
}
