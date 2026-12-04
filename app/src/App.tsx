import { Fragment, useEffect, useState } from 'react';
import { bojaGrupe } from './ui/common';
import { poredaneRezije } from './domain/calc';
import { odjava, prijavljeniRacun } from './storage/onedrive';
import type { Podaci } from './domain/types';
import type { Izvor } from './storage/izvor';
import { zapamtiIzvor } from './storage/izvor';
import { StanjeProvider, useStanje } from './state';
import { Pocetak } from './ui/Pocetak';
import { Pregled } from './ui/Pregled';
import { RezijaStranica } from './ui/Rezija';
import { ObrociStranica, PovijestStranica, RezijeStranica } from './ui/Popisi';
import { PostavkeStranica } from './ui/Postavke';

export type Ruta =
  | { stranica: 'pregled' }
  | { stranica: 'rezije' }
  | { stranica: 'rezija'; id: string }
  | { stranica: 'obroci' }
  | { stranica: 'povijest' }
  | { stranica: 'postavke' };

function izHasha(): Ruta {
  const [s, id] = location.hash.replace(/^#\/?/, '').split('/');
  if (s === 'rezija' && id) return { stranica: 'rezija', id: decodeURIComponent(id) };
  if (s === 'rezije' || s === 'obroci' || s === 'povijest' || s === 'postavke') return { stranica: s };
  return { stranica: 'pregled' };
}
const uHash = (r: Ruta) => (r.stranica === 'rezija' ? `#/rezija/${encodeURIComponent(r.id)}` : r.stranica === 'pregled' ? '#/' : `#/${r.stranica}`);

const NAV: { ruta: Ruta; naziv: string; ikona: string }[] = [
  { ruta: { stranica: 'pregled' }, naziv: 'Pregled', ikona: '◧' },
  { ruta: { stranica: 'rezije' }, naziv: 'Režije', ikona: '☰' },
  { ruta: { stranica: 'obroci' }, naziv: 'Obroci', ikona: '◔' },
  { ruta: { stranica: 'povijest' }, naziv: 'Plaćanja', ikona: '≡' },
  { ruta: { stranica: 'postavke' }, naziv: 'Postavke', ikona: '⚙' },
];

function StatusSpremanja() {
  const { status, preuzmiKopiju, ponovnoUcitaj } = useStanje();
  if (status.vrsta === 'spremanje')
    return (
      <span className="status">
        <span className="vrtuljak" aria-hidden /> Spremanje…
      </span>
    );
  if (status.vrsta === 'nespremljeno')
    return (
      <span className="status upozorenje">
        Izmjene nisu spremljene · <button className="tekst-gumb" onClick={preuzmiKopiju}>Preuzmi datoteku</button>
      </span>
    );
  if (status.vrsta === 'greska')
    return (
      <span className="status greska" title={status.poruka}>
        ⚠ {status.poruka} <button className="tekst-gumb" onClick={ponovnoUcitaj}>Učitaj ponovno</button>
      </span>
    );
  return null;
}

/** Prijavljeni Microsoft račun; klik otvara odjavu. */
function Profil() {
  const { izvor, pricekajSpremanje } = useStanje();
  const [racun, setRacun] = useState<string | null>(null);
  const [otvoren, setOtvoren] = useState(false);
  useEffect(() => {
    if (izvor.vrsta === 'onedrive') prijavljeniRacun().then((a) => setRacun(a?.username ?? null));
  }, [izvor]);
  if (!racun) return null;
  const odjaviSe = async () => {
    await pricekajSpremanje();
    await odjava();
    window.location.reload();
  };
  return (
    <div className="profil">
      <button className="profil-gumb" onClick={() => setOtvoren(!otvoren)} aria-expanded={otvoren} title={racun}>
        <span className="avatar" aria-hidden>{racun[0].toUpperCase()}</span>
        <span className="profil-mail">{racun}</span>
      </button>
      {otvoren && (
        <div className="profil-izbornik">
          <span className="muted mali">{racun}</span>
          <button onClick={odjaviSe}>Odjava</button>
        </div>
      )}
    </div>
  );
}

function Ljuska() {
  const { podaci } = useStanje();
  const [ruta, setRuta] = useState<Ruta>(izHasha);
  useEffect(() => {
    const h = () => setRuta(izHasha());
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);
  const idi = (r: Ruta) => {
    location.hash = uHash(r);
    window.scrollTo(0, 0);
  };
  const aktivno = (r: Ruta) => r.stranica === ruta.stranica || (r.stranica === 'rezije' && ruta.stranica === 'rezija' && !podaci.rezije.find((x) => x.id === ruta.id && (x.vrsta === 'obrok' || x.vrsta === 'kredit'))) || (r.stranica === 'obroci' && ruta.stranica === 'rezija' && !!podaci.rezije.find((x) => x.id === ruta.id && (x.vrsta === 'obrok' || x.vrsta === 'kredit')));
  // podizbornik: aktivne režije pod "Režije", obroci i krediti pod "Obroci"
  const aktivne = poredaneRezije(podaci.rezije.filter((r) => r.aktivna));
  const jeObrok = (r: { vrsta: string }) => r.vrsta === 'obrok' || r.vrsta === 'kredit';
  const podstavke: Partial<Record<Ruta['stranica'], typeof aktivne>> = {
    rezije: aktivne.filter((r) => !jeObrok(r)),
    obroci: aktivne.filter(jeObrok),
  };

  return (
    <div className="ljuska">
      <nav className="bocna">
        <div className="logo">Režije</div>
        <div className="nav-popis">
          {NAV.map((n) => (
            <Fragment key={n.naziv}>
              <a href={uHash(n.ruta)} className={aktivno(n.ruta) && ruta.stranica !== 'rezija' ? 'aktivno' : aktivno(n.ruta) ? 'roditelj' : ''}>
                <span aria-hidden className="nav-ikona">{n.ikona}</span>
                {n.naziv}
              </a>
              {(podstavke[n.ruta.stranica]?.length ?? 0) > 0 && (
                <div className="nav-pod">
                  {podstavke[n.ruta.stranica]!.map((r) => (
                    <a
                      key={r.id}
                      href={uHash({ stranica: 'rezija', id: r.id })}
                      className={ruta.stranica === 'rezija' && ruta.id === r.id ? 'aktivno' : ''}
                      aria-current={ruta.stranica === 'rezija' && ruta.id === r.id ? 'page' : undefined}
                    >
                      <span aria-hidden className="tocka" style={{ background: bojaGrupe(podaci, r.grupa) }} />
                      {r.naziv}
                    </a>
                  ))}
                </div>
              )}
            </Fragment>
          ))}
        </div>
        <StatusSpremanja />
        <Profil />
      </nav>
      <main>
        <div className="mob-status">
          <StatusSpremanja />
          <Profil />
        </div>
        {ruta.stranica === 'pregled' && <Pregled idi={idi} />}
        {ruta.stranica === 'rezije' && <RezijeStranica idi={idi} />}
        {ruta.stranica === 'rezija' && <RezijaStranica key={ruta.id} id={ruta.id} idi={idi} />}
        {ruta.stranica === 'obroci' && <ObrociStranica idi={idi} />}
        {ruta.stranica === 'povijest' && <PovijestStranica />}
        {ruta.stranica === 'postavke' && <PostavkeStranica />}
      </main>
      <nav className="donja">
        {NAV.map((n) => (
          <a key={n.naziv} href={uHash(n.ruta)} className={aktivno(n.ruta) ? 'aktivno' : ''}>
            <span aria-hidden className="nav-ikona">{n.ikona}</span>
            <span>{n.naziv}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

export default function App() {
  const [otvoreno, setOtvoreno] = useState<{ izvor: Izvor; podaci: Podaci } | null>(null);
  if (!otvoreno) return <Pocetak otvoreno={(izvor, podaci) => setOtvoreno({ izvor, podaci })} />;
  return (
    <StanjeProvider
      izvor={otvoreno.izvor}
      pocetni={otvoreno.podaci}
      zatvori={() => {
        zapamtiIzvor(null);
        setOtvoreno(null);
      }}
    >
      <Ljuska />
    </StanjeProvider>
  );
}
