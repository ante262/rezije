import { useMemo, useState } from 'react';
import { kljucOtpada, planiraniOdvozi, propusteniOdvoz, rasporediZa, serijaBrojila, sljedeciOdvoz, vrsteOtpada, type PlaniraniOdvoz } from '../domain/calc';
import { danas, danUTjednu, danUTjednuInstr, dodajMjesece, eur, imeDana, mjesec, nazivMjeseca, NAZIVI_DANA, prikazDatuma, radniDan, blagdan } from '../domain/dates';
import { ZADANO_DANA_OBAVIJESTI, type Ocitanje, type Podaci, type Raspored, type Rezija, type VrstaObavijesti } from '../domain/types';
import { noviId, useStanje } from '../state';
import { BrojUnos, Kartica, Modal, Oznaka, Polje } from './common';

export const opisOdvoza = (x: PlaniraniOdvoz) =>
  `${imeDana(x.datum)} ${prikazDatuma(x.datum)}${x.pomak ? ` (umjesto ${prikazDatuma(x.planirano)}: ${x.pomak})` : ''}`;

const odvoziMjeseca = (p: Podaci, rezijaId: string, m: string) =>
  p.ocitanja.filter((x) => x.rezijaId === rezijaId && (x.vrsta === 'odvoz' || x.vrsta === 'odvozi') && mjesec(x.datum) === m);

/** Upis jednog odvoza smeća. Broj odvoza u mjesecu plaća se idući mjesec. */
export function OdvozForma(props: { rezijaId: string; pocetno?: Ocitanje; zatvori: () => void }) {
  const { podaci, izmijeni, sada } = useStanje();
  const r = podaci.rezije.find((x) => x.id === props.rezijaId)!;
  const [o, setO] = useState<Partial<Ocitanje>>(() => props.pocetno ?? { datum: propusteniOdvoz(podaci, r.id, danas())?.datum ?? danas() });
  const vecUpisan = podaci.ocitanja.some((x) => x.rezijaId === r.id && x.vrsta === 'odvoz' && x.datum === o.datum && x.id !== o.id);
  const ok = !!o.datum && !vecUpisan;
  const m = o.datum ? mjesec(o.datum) : sada;

  const zapis = (): Ocitanje => ({ id: o.id ?? noviId('o'), rezijaId: r.id, datum: o.datum!, vrsta: 'odvoz', vrijednost: 1, napomena: o.napomena?.trim() || undefined });
  const pregled = useMemo(() => {
    if (!ok) return undefined;
    const z = zapis();
    const p2: Podaci = { ...podaci, ocitanja: [...podaci.ocitanja.filter((x) => x.id !== z.id), z] };
    const upisano = odvoziMjeseca(p2, r.id, m).reduce((a, x) => a + (x.vrsta === 'odvoz' ? 1 : x.vrijednost), 0);
    const e = serijaBrojila(p2, r, { sada, unaprijed: 1 }).find((x) => x.mjesec === m);
    return { upisano, e };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [o, podaci]);

  const spremi = async () => {
    if (!ok) return;
    const z = zapis();
    props.zatvori();
    await izmijeni((d) => ({ ...d, ocitanja: [...d.ocitanja.filter((x) => x.id !== z.id), z].sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0)) }));
  };
  const obrisi = async () => {
    if (!o.id || !confirm('Obrisati ovaj odvoz?')) return;
    props.zatvori();
    await izmijeni((d) => ({ ...d, ocitanja: d.ocitanja.filter((x) => x.id !== o.id) }));
  };

  const neradni = o.datum && !radniDan(o.datum) ? blagdan(o.datum) ?? 'vikend' : undefined;
  return (
    <Modal naslov={props.pocetno ? `${r.naziv}: odvoz` : `${r.naziv}: novi odvoz`} zatvori={props.zatvori}>
      <div className="forma">
        <Polje oznaka="Datum odvoza" pomoc={o.datum ? imeDana(o.datum) : undefined}>
          <input type="date" autoFocus value={o.datum ?? ''} onChange={(e) => setO({ ...o, datum: e.target.value })} />
        </Polje>
        <Polje oznaka="Napomena">
          <input value={o.napomena ?? ''} onChange={(e) => setO({ ...o, napomena: e.target.value })} />
        </Polje>
      </div>
      {vecUpisan && <p className="greska-tekst">Odvoz na ovaj datum je već upisan.</p>}
      {neradni && <p className="biljeska">Taj dan je neradni ({neradni}).</p>}
      {pregled && (
        <div className="izracun">
          <div>
            <span className="muted">{nazivMjeseca(m)}</span>
            <b>
              {pregled.upisano} {pregled.upisano === 1 ? 'odvoz' : pregled.upisano < 5 ? 'odvoza' : 'odvoza'} upisano
            </b>
            {pregled.e?.izvor === 'procjena' && <span className="muted">po rasporedu do kraja mjeseca ukupno {pregled.e.kolicina}</span>}
          </div>
          {pregled.e?.racun !== undefined && (
            <div>
              <span className="muted">Račun u {nazivMjeseca(dodajMjesece(m, 1))}</span>
              <b>{pregled.e.izvor === 'procjena' ? '~' : ''}{eur(pregled.e.zaPlatiti)}</b>
            </div>
          )}
        </div>
      )}
      <footer className="modal-podnozje">
        {props.pocetno && <button className="opasno" onClick={obrisi}>Obriši</button>}
        <span className="razmak" />
        <button onClick={props.zatvori}>Odustani</button>
        <button className="primarno" disabled={!ok} onClick={spremi}>Spremi</button>
      </footer>
    </Modal>
  );
}

const REDNI = ['prvi', 'drugi', 'treći', 'četvrti', 'zadnji'];

export const opisRasporeda = (r: Raspored) =>
  r.nacin === 'mjesecno' && r.danUTjednu
    ? `${REDNI[Math.min(5, r.tjedanUMjesecu ?? 1) - 1]} ${NAZIVI_DANA[r.danUTjednu - 1]} u mjesecu`
    : `${danUTjednuInstr(r.prviOdvoz)}${r.svakihTjedana > 1 ? `, svaka ${r.svakihTjedana} tjedna` : ', svaki tjedan'}`;

const opisObavijesti = (r: Raspored) =>
  (r.obavijest ?? 'do-roka') === 'ne' ? 'bez obavijesti' : `obavijest ${r.obavijestDana ?? ZADANO_DANA_OBAVIJESTI} dana prije`;

function RasporedForma(props: { r: Rezija; pocetno: Partial<Raspored>; zatvori: () => void }) {
  const { podaci, izmijeni } = useStanje();
  const [u, setU] = useState(props.pocetno);
  const mjesecno = u.nacin === 'mjesecno';
  const ok = !!u.prviOdvoz && (mjesecno ? !!u.danUTjednu && !!u.tjedanUMjesecu : (u.svakihTjedana ?? 0) >= 1);
  const miješani = kljucOtpada(u.otpad) === '';
  const postojece = [...new Set(podaci.rasporedi.filter((x) => x.rezijaId === props.r.id && x.otpad).map((x) => x.otpad!))];
  const spremi = async () => {
    if (!ok) return;
    const z: Raspored = {
      id: u.id ?? noviId('ra'),
      rezijaId: props.r.id,
      prviOdvoz: u.prviOdvoz!,
      svakihTjedana: mjesecno ? 1 : u.svakihTjedana!,
      otpad: u.otpad?.trim() || undefined,
      nacin: mjesecno ? 'mjesecno' : undefined,
      tjedanUMjesecu: mjesecno ? u.tjedanUMjesecu : undefined,
      danUTjednu: mjesecno ? u.danUTjednu : undefined,
      obavijest: u.obavijest && u.obavijest !== 'do-roka' ? u.obavijest : undefined,
      obavijestDana: u.obavijestDana,
      napomena: u.napomena?.trim() || undefined,
    };
    props.zatvori();
    await izmijeni((d) => ({ ...d, rasporedi: [...d.rasporedi.filter((x) => x.id !== z.id), z] }));
  };
  const obrisi = async () => {
    props.zatvori();
    await izmijeni((d) => ({ ...d, rasporedi: d.rasporedi.filter((x) => x.id !== u.id) }));
  };
  const primjer = u.prviOdvoz && ok ? planiraniOdvozi({ ...podaci, rasporedi: [{ ...(u as Raspored), id: 'x', rezijaId: 'x', svakihTjedana: u.svakihTjedana ?? 1 }] }, 'x', u.prviOdvoz, `${dodajMjesece(mjesec(u.prviOdvoz), 3)}-28`, u.otpad).slice(0, 3) : [];
  return (
    <Modal naslov={u.id ? 'Raspored odvoza' : 'Novi raspored odvoza'} zatvori={props.zatvori}>
      <div className="forma">
        <Polje oznaka="Vrsta otpada" pomoc={miješani ? 'miješani otpad: broji se u račun' : 'ne naplaćuje se, samo obavijest'}>
          <input list="vrste-otpada" value={u.otpad ?? ''} placeholder="miješani" onChange={(e) => setU({ ...u, otpad: e.target.value })} />
          <datalist id="vrste-otpada">
            {[...new Set(['Plastika', 'Papir', ...postojece])].map((x) => <option key={x} value={x} />)}
          </datalist>
        </Polje>
        <Polje oznaka="Ponavljanje">
          <select value={mjesecno ? 'mjesecno' : 'tjedno'} onChange={(e) => setU({ ...u, nacin: e.target.value === 'mjesecno' ? 'mjesecno' : undefined, tjedanUMjesecu: u.tjedanUMjesecu ?? 3, danUTjednu: u.danUTjednu ?? (u.prviOdvoz ? danUTjednu(u.prviOdvoz) : 4) })}>
            <option value="tjedno">svakih N tjedana</option>
            <option value="mjesecno">jednom mjesečno (npr. treći četvrtak)</option>
          </select>
        </Polje>
        {mjesecno ? (
          <>
            <Polje oznaka="Koji po redu">
              <select value={u.tjedanUMjesecu ?? 3} onChange={(e) => setU({ ...u, tjedanUMjesecu: Number(e.target.value) })}>
                {REDNI.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}
              </select>
            </Polje>
            <Polje oznaka="Dan u tjednu">
              <select value={u.danUTjednu ?? 4} onChange={(e) => setU({ ...u, danUTjednu: Number(e.target.value) })}>
                {NAZIVI_DANA.map((x, i) => <option key={x} value={i + 1}>{x}</option>)}
              </select>
            </Polje>
            <Polje oznaka="Vrijedi od">
              <input type="date" value={u.prviOdvoz ?? ''} onChange={(e) => setU({ ...u, prviOdvoz: e.target.value })} />
            </Polje>
          </>
        ) : (
          <>
            <Polje oznaka="Prvi odvoz po ovom rasporedu" pomoc={u.prviOdvoz ? `${imeDana(u.prviOdvoz)} — odvoz je ${danUTjednuInstr(u.prviOdvoz)}` : 'određuje i dan u tjednu'}>
              <input type="date" value={u.prviOdvoz ?? ''} onChange={(e) => setU({ ...u, prviOdvoz: e.target.value })} />
            </Polje>
            <Polje oznaka="Svakih koliko tjedana">
              <BrojUnos vrijednost={u.svakihTjedana} promjena={(v) => setU({ ...u, svakihTjedana: v })} />
            </Polje>
          </>
        )}
        <Polje oznaka="Obavijest">
          <select value={u.obavijest ?? 'do-roka'} onChange={(e) => setU({ ...u, obavijest: e.target.value as VrstaObavijesti })}>
            <option value="do-roka">do dana odvoza (sljedeći dan nestaje)</option>
            <option value="trajna">dok ne upišem ili sakrijem (nakon odvoza crveno)</option>
            <option value="ne">bez obavijesti</option>
          </select>
        </Polje>
        {(u.obavijest ?? 'do-roka') !== 'ne' && (
          <Polje oznaka="Koliko dana prije" pomoc="plavo od tog dana, žuto na dan odvoza">
            <BrojUnos vrijednost={u.obavijestDana} placeholder={String(ZADANO_DANA_OBAVIJESTI)} promjena={(v) => setU({ ...u, obavijestDana: v })} />
          </Polje>
        )}
        <Polje oznaka="Napomena" siroko>
          <input value={u.napomena ?? ''} onChange={(e) => setU({ ...u, napomena: e.target.value })} />
        </Polje>
      </div>
      {primjer.length > 0 && <p className="biljeska">Sljedeći odvozi: {primjer.map((x) => opisOdvoza(x)).join(' · ')}</p>}
      <p className="biljeska">
        Ako je dan odvoza blagdan ili neradni dan, odvoz je sljedeći radni dan. Stari raspored iste vrste otpada vrijedi do početka novog.
      </p>
      <footer className="modal-podnozje">
        {u.id && <button className="opasno" onClick={obrisi}>Obriši</button>}
        <span className="razmak" />
        <button onClick={props.zatvori}>Odustani</button>
        <button className="primarno" disabled={!ok} onClick={spremi}>Spremi</button>
      </footer>
    </Modal>
  );
}

/** Pločice i kartice na stranici smeća. */
export function OdvoziPlocice(props: { r: Rezija; dodaj: () => void }) {
  const { podaci, sada, serije } = useStanje();
  const { r } = props;
  const sljedeci = sljedeciOdvoz(podaci, r.id, danas());
  const e = serije.get(r.id)?.find((x) => x.mjesec === sada);
  const doSada = e?.doSada ?? (e?.izvor === 'ocitanje' ? e.kolicina : 0);
  return (
    <>
      <button className="plocica klik istaknuta" onClick={props.dodaj}>
        <span className="plocica-naslov">Dodaj odvoz</span>
        <span className="plocica-broj">+</span>
        <span className="plocica-opis">{nazivMjeseca(sada)}: upisano {doSada}</span>
      </button>
      <div className="plocica">
        <span className="plocica-naslov">Sljedeći odvoz</span>
        <span className="plocica-broj">{sljedeci ? <>{imeDana(sljedeci.datum)} <small>{prikazDatuma(sljedeci.datum)}</small></> : '–'}</span>
        <span className="plocica-opis">
          {sljedeci?.pomak ? <Oznaka vrsta="upozorenje">pomaknut: {sljedeci.pomak}</Oznaka> : sljedeci ? 'po rasporedu' : 'upiši raspored odvoza'}
        </span>
      </div>
      {e && e.racun !== undefined && (
        <div className="plocica">
          <span className="plocica-naslov">{nazivMjeseca(sada)} · {e.izvor === 'procjena' ? 'procjena' : 'upisano'}</span>
          <span className="plocica-broj">{eur(e.zaPlatiti)}</span>
          <span className="plocica-opis">
            {e.kolicina} odvoza{e.izvor === 'procjena' ? ` (do sada ${doSada})` : ''} · plaća se {nazivMjeseca(dodajMjesece(sada, 1))}
          </span>
        </div>
      )}
    </>
  );
}

export function OdvoziKartice(props: { r: Rezija }) {
  const { podaci, sada } = useStanje();
  const { r } = props;
  const [uredi, setUredi] = useState<Ocitanje | null>(null);
  const [raspored, setRaspored] = useState<Partial<Raspored> | null>(null);
  const rasporedi = rasporediZa(podaci, r.id);
  const vrste = vrsteOtpada(podaci, r.id);
  const trenutni = rasporedi.filter((x) => x.prviOdvoz <= danas()).pop();
  const odvozi = podaci.ocitanja
    .filter((x) => x.rezijaId === r.id && x.vrsta === 'odvoz' && mjesec(x.datum) >= dodajMjesece(sada, -1))
    .sort((a, b) => (a.datum < b.datum ? 1 : -1));
  const planirani = planiraniOdvozi(podaci, r.id, danas(), `${dodajMjesece(sada, 1)}-31`).filter((x) => x.datum > danas()).slice(0, 4);
  return (
    <div className="dva-stupca">
      <Kartica naslov="Odvozi" akcije={<span className="muted mali">ovaj i prošli mjesec</span>}>
        {!odvozi.length && <p className="muted">Još nema upisanih odvoza. Svaki odvoz upiši gumbom "Dodaj odvoz".</p>}
        {odvozi.map((x) => (
          <div key={x.id} className="red-stavka klik" onClick={() => setUredi(x)}>
            <span>{prikazDatuma(x.datum)}</span>
            <span className="rasteg muted">{imeDana(x.datum)}{x.napomena ? ` · ${x.napomena}` : ''}</span>
            <span className="muted mali">{nazivMjeseca(mjesec(x.datum))}</span>
          </div>
        ))}
        {planirani.length > 0 && (
          <>
            <p className="oznaka" style={{ marginTop: 12 }}>Sljedeći po rasporedu</p>
            {planirani.map((x) => (
              <div key={x.datum} className="red-stavka">
                <span className="muted">{prikazDatuma(x.datum)}</span>
                <span className="rasteg muted">{imeDana(x.datum)}</span>
                {x.pomak && <Oznaka vrsta="upozorenje">{x.pomak}</Oznaka>}
              </div>
            ))}
          </>
        )}
      </Kartica>
      <Kartica
        naslov="Raspored odvoza"
        akcije={
          <>
            <button onClick={() => setRaspored({ otpad: 'Plastika', nacin: 'mjesecno', tjedanUMjesecu: 3, danUTjednu: 4, prviOdvoz: danas(), svakihTjedana: 1 })}>+ Plastika / papir</button>
            <button onClick={() => setRaspored({ prviOdvoz: sljedeciOdvoz(podaci, r.id, danas())?.planirano ?? danas(), svakihTjedana: trenutni?.svakihTjedana ?? 1 })}>
              {rasporedi.length ? 'Promijeni dan' : '+ Raspored'}
            </button>
          </>
        }
      >
        {!vrste.length && <p className="muted">Upiši dan odvoza (npr. srijedom) da aplikacija pokaže sljedeći odvoz i procijeni broj odvoza u mjesecu.</p>}
        {vrste.map((otpad) => {
          const rs = rasporediZa(podaci, r.id, otpad);
          const vazeci = rs.filter((x) => x.prviOdvoz <= danas()).pop();
          const sljedeci = sljedeciOdvoz(podaci, r.id, danas(), otpad);
          return (
            <div key={otpad || 'mijesani'} className="grupa-rasporeda">
              <p className="oznaka">
                {otpad || 'Miješani otpad'} <span className="muted mali">{otpad ? '· ne naplaćuje se' : '· broji se u račun'}</span>
                {sljedeci && <span className="muted mali"> · sljedeći {opisOdvoza(sljedeci)}</span>}
              </p>
              {[...rs].reverse().map((x) => (
                <div key={x.id} className="red-stavka klik" onClick={() => setRaspored(x)}>
                  <span>{opisRasporeda(x)}</span>
                  <span className="rasteg muted">od {prikazDatuma(x.prviOdvoz)} · {opisObavijesti(x)}{x.napomena ? ` · ${x.napomena}` : ''}</span>
                  {x === vazeci ? <Oznaka vrsta="placeno">vrijedi</Oznaka> : x.prviOdvoz > danas() ? <Oznaka vrsta="neutralno">od {prikazDatuma(x.prviOdvoz)}</Oznaka> : null}
                </div>
              ))}
            </div>
          );
        })}
        <p className="biljeska">Kad je dan odvoza blagdan ili vikend, odvoz se pomiče na sljedeći radni dan (hrvatski blagdani, uključujući Uskrs i Tijelovo).</p>
      </Kartica>
      {uredi && <OdvozForma rezijaId={r.id} pocetno={uredi} zatvori={() => setUredi(null)} />}
      {raspored && <RasporedForma r={r} pocetno={raspored} zatvori={() => setRaspored(null)} />}
    </div>
  );
}
