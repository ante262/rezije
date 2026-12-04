import { useState } from 'react';
import { kljucOtpada, linkPrijave, nazivBrojaMjesta, obavijesti, ocekivano, podsjetnici, prijavaZa, sakrijObavijest, type Obavijest } from '../domain/calc';
import { broj, danas, eur, imeDana, nazivMjeseca, prikazDatuma, razlikaDana } from '../domain/dates';
import type { Ocitanje, Placanje, Rezija } from '../domain/types';
import { noviId, useStanje } from '../state';
import { OcitanjeForma } from './Brojilo';
import { PlacanjeForma } from './Placanja';
import { dvotarifno } from '../domain/predlosci';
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
      {imaVrijednost && <Kopiraj oznaka={dvotarifno(r) ? 'VT' : 'stanje'} v={o!.vrijednost!} />}
      {dvotarifno(r) && o?.nt !== undefined && <Kopiraj oznaka="NT" v={o.nt} />}
      {link && (
        <a className="gumb malo" {...vanjskiLink(link)}>
          Otvori {prijavaZa(r)} ↗
        </a>
      )}
    </span>
  );
}

const rokTekst = (od: string, doD: string) => `${Number(od.slice(8))}.–${prikazDatuma(doD)}`;

/**
 * Podsjetnici: očitanje (unos i prijava distributeru) te obavijesti o odvozu i plaćanju
 * (plavo = uskoro, žuto = danas, crveno = rok je prošao).
 */
export function Podsjetnici(props: { rezijaId?: string }) {
  const { podaci, izmijeni, sada, serije } = useStanje();
  const [unos, setUnos] = useState<string | null>(null);
  const [placanje, setPlacanje] = useState<Partial<Placanje> | null>(null);
  const d = danas();
  const zaRezija = <T extends { rezija: Rezija }>(x: T) => !props.rezijaId || x.rezija.id === props.rezijaId;
  const lista = podsjetnici(podaci, d).filter(zaRezija);
  const obav = obavijesti(podaci, d).filter(zaRezija);
  if (!lista.length && !obav.length) return null;

  const oznaciPrijavljeno = (id: string) =>
    izmijeni((p) => ({ ...p, ocitanja: p.ocitanja.map((o) => (o.id === id ? { ...o, prijavljeno: true } : o)) }));
  const sakrij = (kljuc: string) =>
    izmijeni((p) => ({ ...p, postavke: { ...p.postavke, skriveneObavijesti: sakrijObavijest(p.postavke.skriveneObavijesti, kljuc, d) } }));
  const odvezeno = (o: Obavijest) =>
    kljucOtpada(o.otpad) === ''
      ? izmijeni((p) => ({
          ...p,
          ocitanja: [...p.ocitanja, { id: noviId('o'), rezijaId: o.rezija.id, datum: o.rok, vrsta: 'odvoz' as const, vrijednost: 1 }].sort((a, b) =>
            a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0,
          ),
        }))
      : sakrij(o.kljuc);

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
      {obav.map((o) => {
        const za = razlikaDana(d, o.rok);
        const kada = za === 1 ? 'sutra' : `${imeDana(o.rok)} ${prikazDatuma(o.rok)}`;
        const iznos = o.vrsta === 'placanje' ? ocekivano(podaci, o.rezija, o.mjesec!, sada, serije)?.iznos : undefined;
        const naziv = o.otpad ? `${o.rezija.naziv} · ${o.otpad}` : o.rezija.naziv;
        return (
          <div key={o.kljuc} className={`podsjetnik ${o.boja === 'crvena' ? 'hitno' : o.boja === 'zuta' ? 'danas' : ''}`} role={o.boja === 'plava' ? undefined : 'alert'}>
            <span className={`zastavica ${o.boja === 'plava' ? 'info' : o.boja === 'zuta' ? 'zuta' : ''}`} aria-hidden>
              {o.boja === 'crvena' ? '⚑' : '●'}
            </span>
            <span className="rasteg">
              {o.vrsta === 'odvoz' ? (
                <>
                  <b>
                    {naziv}: {o.boja === 'zuta' ? 'odvoz je danas' : o.boja === 'crvena' ? `odvoz je bio ${imeDana(o.rok)} ${prikazDatuma(o.rok)}` : `odvoz ${kada}`}
                  </b>
                  <span className="muted mali blok">
                    {o.boja === 'plava' && `za ${za} ${za === 1 ? 'dan' : 'dana'}`}
                    {o.boja === 'crvena' && 'nije upisan'}
                    {o.odvoz?.pomak && `${o.boja === 'zuta' ? '' : ' · '}pomaknut s ${prikazDatuma(o.odvoz.planirano)} (${o.odvoz.pomak})`}
                  </span>
                </>
              ) : (
                <>
                  <b>
                    {o.rezija.naziv}: {o.boja === 'zuta' ? 'danas je rok plaćanja' : o.boja === 'crvena' ? 'plaćanje kasni' : `plaćanje do ${prikazDatuma(o.rok)}`}
                  </b>
                  <span className="muted mali blok">
                    {o.boja === 'plava' && `za ${za} ${za === 1 ? 'dan' : 'dana'}`}
                    {o.boja === 'crvena' && `rok je bio ${prikazDatuma(o.rok)} (${-za} ${-za === 1 ? 'dan' : 'dana'})`}
                    {o.boja === 'zuta' && nazivMjeseca(o.mjesec!)}
                    {iznos !== undefined && ` · ~${eur(iznos)}`}
                  </span>
                </>
              )}
            </span>
            {o.vrsta === 'placanje' && (
              <button className={`malo ${o.boja === 'plava' ? '' : 'primarno'}`} onClick={() => setPlacanje({ rezijaId: o.rezija.id, datum: d })}>
                Plati
              </button>
            )}
            {o.vrsta === 'odvoz' && o.boja !== 'plava' && (
              <button className="malo" onClick={() => odvezeno(o)}>
                Odvezeno ✓
              </button>
            )}
            <button className="ikona" title="Sakrij do sljedećeg roka" aria-label="Sakrij obavijest" onClick={() => sakrij(o.kljuc)}>
              ×
            </button>
          </div>
        );
      })}
      {unos && <OcitanjeForma rezijaId={unos} zatvori={() => setUnos(null)} />}
      {placanje && <PlacanjeForma pocetno={placanje} zatvori={() => setPlacanje(null)} />}
    </div>
  );
}
