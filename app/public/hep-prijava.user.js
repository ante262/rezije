// ==UserScript==
// @name         Režije → HEP dostava očitanja
// @namespace    rezije
// @version      1.2
// @description  Na HEP Moja mreža popuni OMM i stanja tarifa koje pošalje aplikacija Režije. "Dostavi" i "Pošalji" klikaš sam.
// @match        https://mojamreza.hep.hr/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // Aplikacija Režije otvara https://mojamreza.hep.hr/DostavaOcitanja#rezije&omm=…&t1=…&t2=…
  // ili, kad otvara Firefox na Androidu, https://mojamreza.hep.hr/?rezije&omm=…
  const izHasha = new URLSearchParams(location.hash.slice(1));
  const p = izHasha.has('rezije') ? izHasha : new URLSearchParams(location.search);
  if (!p.has('rezije')) return;
  const broj = (k) => (p.get(k) || '').replace(/\D/g, '');
  const omm = broj('omm');
  const t1 = broj('t1');
  const t2 = broj('t2');
  history.replaceState(null, '', location.pathname);

  const postavi = (el, v) => {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const vidljiv = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

  const traka = document.createElement('div');
  traka.style.cssText =
    'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;padding:12px 14px;border-radius:10px;' +
    'background:#1f6feb;color:#fff;font:15px/1.35 system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.3)';
  const poruka = (t) => {
    traka.textContent = 'Režije: ' + t;
    if (!traka.isConnected) document.body.appendChild(traka);
  };
  traka.addEventListener('click', () => traka.remove());

  const ommPolje = document.getElementById('Provjera_OmmVM_Omm');
  if (ommPolje && omm) {
    postavi(ommPolje, omm);
    ommPolje.scrollIntoView({ block: 'center' });
    poruka(
      t1
        ? `OMM je upisan. Klikni "Dostavi", a zatim upisujem tarifa 1 = ${t1}${t2 ? `, tarifa 2 = ${t2}` : ''}.`
        : 'OMM je upisan, ali aplikacija nije poslala stanja brojila (nema očitanja za ovaj mjesec). Upiši očitanje u aplikaciji pa ponovno otvori HEP.',
    );
  }
  if (!t1) return;

  // tarife se pojave tek nakon klika na "Dostavi"; tarifa 2 samo za dvotarifna brojila
  const kraj = Date.now() + 10 * 60 * 1000;
  let upisano1 = false;
  let upisano2 = false;
  let doT2 = 0;
  const timer = setInterval(() => {
    const a = document.getElementById('DostavaVM_Tarifa1');
    const b = document.getElementById('DostavaVM_Tarifa2');
    if (!upisano1 && vidljiv(a)) {
      postavi(a, t1);
      upisano1 = true;
      doT2 = Date.now() + 3000;
      a.scrollIntoView({ block: 'center' });
    }
    if (upisano1 && !upisano2 && t2 && vidljiv(b)) {
      postavi(b, t2);
      upisano2 = true;
    }
    if (upisano1 && (upisano2 || !t2 || Date.now() > doT2)) {
      clearInterval(timer);
      poruka(`Upisano: tarifa 1 = ${t1}${upisano2 ? `, tarifa 2 = ${t2}` : ''}. Provjeri datum i klikni "Pošalji".`);
    } else if (Date.now() > kraj) clearInterval(timer);
  }, 250);
})();
