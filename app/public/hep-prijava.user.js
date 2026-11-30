// ==UserScript==
// @name         Režije → HEP dostava očitanja
// @namespace    rezije
// @version      1.3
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

  const ommPolje = document.getElementById('Provjera_OmmVM_Omm');
  if (ommPolje && omm) {
    postavi(ommPolje, omm);
    ommPolje.scrollIntoView({ block: 'center' });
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
    } else if (Date.now() > kraj) clearInterval(timer);
  }, 250);
})();
