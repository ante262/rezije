import { useState } from 'react';
import { linkPrijave, nazivBrojaMjesta, podsjetnici, prijavaZa, sljedeciOdvoz } from '../domain/calc';
import { broj, danas, imeDana, prikazDatuma } from '../domain/dates';
import type { Ocitanje, Rezija } from '../domain/types';
import { useStanje } from '../state';
import { OcitanjeForma } from './Brojilo';
import { hepUFirefoxu, jeAndroid, vanjskiLink } from './common';

/** Gumb koji kopira broj (bez točaka) za lijepljenje na stranicu distributera. */
function Kopiraj(props: { oznaka: string; v: number | string }) {
  const [ok, setOk] = useState(false);
  const kopiraj = async () => {
    try {
      await navigator.clipboard.writeText(String(props.v));
      setOk(true);
      setTimeout(() => setOk(false), 1500);
    } catch {
      /* preglednik ne dopušta kopiranje */
    }
  };
  return (
    <button type="button" className="malo kopiraj" title="Kopiraj broj" onClick={kopiraj}>
      {ok ? 'kopirano ✓' : <>{props.oznaka} <b>{typeof props.v === 'number' ? broj(props.v) : props.v}</b></>}
    </button>
  );
}

/** Link na stranicu za prijavu i očitanje spremno za kopiranje. */
export function PrijavaOcitanja(props: { r: Rezija; o?: Partial<Ocitanje> }) {
  const { r, o } = props;
  const link = linkPrijave(r, o, { firefox: jeAndroid() && hepUFirefoxu() });
  const imaVrijednost = o?.vrijednost !== undefined;
  const mjesto = r.brojMjesta?.trim();
  const sifra = r.sifraPrijave?.trim();
  if (!link && !imaVrijednost && !mjesto && !sifra) return null;
  return (
    <span className="prijava-ocitanja">
      {mjesto && <Kopiraj oznaka={nazivBrojaMjesta(r)} v={mjesto} />}
      {sifra && r.vrsta !== 'struja' && <Kopiraj oznaka="Šifra" v={sifra} />}
      {imaVrijednost && <Kopiraj oznaka={r.vrsta === 'struja' ? 'VT' : 'stanje'} v={o!.vrijednost!} />}
      {r.vrsta === 'struja' && o?.nt !== undefined && <Kopiraj oznaka="NT" v={o.nt} />}
      {link && (
        <a className="gumb malo" {...vanjskiLink(link)}>
          Otvori {prijavaZa(r)} ↗
        </a>
      )}
    </span>
  );
}

const rokTekst = (od: string, doD: string) => `${Number(od.slice(8))}.–${prikazDatuma(doD)}`;

/** Crvene oznake: očitanje u roku nije uneseno ili nije prijavljeno distributeru. */
export function Podsjetnici(props: { rezijaId?: string; odvoz?: boolean }) {
  const { podaci, izmijeni } = useStanje();
  const [unos, setUnos] = useState<string | null>(null);
  const lista = podsjetnici(podaci, danas()).filter((x) => !props.rezijaId || x.rezija.id === props.rezijaId);
  const smece = props.odvoz ? podaci.rezije.filter((r) => r.aktivna && r.vrsta === 'smece') : [];
  const odvozi = smece.map((r) => ({ r, s: sljedeciOdvoz(podaci, r.id, danas()) })).filter((x) => x.s);
  if (!lista.length && !odvozi.length) return null;

  const oznaciPrijavljeno = (id: string) =>
    izmijeni((d) => ({ ...d, ocitanja: d.ocitanja.map((o) => (o.id === id ? { ...o, prijavljeno: true } : o)) }));

  return (
    <div className="podsjetnici">
      {lista.map((x) => (
        <div key={x.rezija.id} className="podsjetnik hitno" role="alert">
          <span className="zastavica" aria-hidden>⚑</span>
          <span className="rasteg">
            {x.vrsta === 'unesi' ? (
              <>
                <b>{x.rezija.naziv}: unesi očitanje</b>
                <span className="muted mali blok">
                  {x.kasni ? `rok je bio ${rokTekst(x.od, x.do)}` : `rok ${rokTekst(x.od, x.do)}`} · zatim prijavi ({prijavaZa(x.rezija)})
                </span>
              </>
            ) : (
              <>
                <b>
                  {x.rezija.naziv}: prijavi očitanje ({prijavaZa(x.rezija)})
                </b>
                <span className="muted mali blok">
                  uneseno {prikazDatuma(x.ocitanje!.datum)} · {x.kasni ? `rok je bio ${rokTekst(x.od, x.do)}` : `rok ${rokTekst(x.od, x.do)}`}
                </span>
                <PrijavaOcitanja r={x.rezija} o={x.ocitanje} />
              </>
            )}
          </span>
          {x.vrsta === 'unesi' ? (
            <button className="malo primarno" onClick={() => setUnos(x.rezija.id)}>Unesi</button>
          ) : (
            <button className="malo" onClick={() => oznaciPrijavljeno(x.ocitanje!.id)}>Prijavljeno ✓</button>
          )}
        </div>
      ))}
      {odvozi.map(({ r, s }) => (
        <div key={r.id} className="podsjetnik">
          <span className="zastavica info" aria-hidden>●</span>
          <span className="rasteg">
            <b>{r.naziv}: sljedeći odvoz {s!.datum === danas() ? 'danas' : `${imeDana(s!.datum)} ${prikazDatuma(s!.datum)}`}</b>
            {s!.pomak && <span className="muted mali blok">pomaknut s {prikazDatuma(s!.planirano)} ({s!.pomak})</span>}
          </span>
        </div>
      ))}
      {unos && <OcitanjeForma rezijaId={unos} zatvori={() => setUnos(null)} />}
    </div>
  );
}
