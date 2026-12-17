// ==UserScript==
// @name         Režije → Vinkovački vodovod eStanje
// @namespace    rezije
// @version      1.0
// @description  Na stranici eStanje upiše vodomjer i šifru, klikne "Prijava" i upiše novo stanje iz aplikacije Režije. "Pošalji" klikaš sam.
// @match        https://vvk.e-ocitanje.com/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // Aplikacija Režije otvara https://vvk.e-ocitanje.com/#rezije&vodomjer=…&sifra=…&stanje=…
  // ili, kad otvara Firefox na Androidu, https://vvk.e-ocitanje.com/?rezije&vodomjer=…
  const KLJUC = 'rezije.stanje';
  const TRAJE = 10 * 60 * 1000;

  const postavi = (el, v) => {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const vidljiv = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';

  const izHasha = new URLSearchParams(location.hash.slice(1));
  const p = izHasha.has('rezije') ? izHasha : new URLSearchParams(location.search);
  const vodomjerPolje = document.getElementById('vodomjer');
  const sifraPolje = document.getElementById('sifra_PM');

  if (p.has('rezije')) {
    const vodomjer = p.get('vodomjer') || '';
    const sifra = p.get('sifra') || '';
    const stanje = (p.get('stanje') || '').replace(/\D/g, '');
    history.replaceState(null, '', location.pathname);
    sessionStorage.removeItem(KLJUC);
    if (!vodomjerPolje || !sifraPolje) return;
    if (vodomjer) postavi(vodomjerPolje, vodomjer);
    if (sifra) postavi(sifraPolje, sifra);
    // preko prijave se prenosi samo stanje, u ovoj kartici preglednika
    if (stanje) sessionStorage.setItem(KLJUC, JSON.stringify({ stanje, do: Date.now() + TRAJE }));
    const gumb = document.querySelector('button[name="prijava"]');
    const captcha = document.querySelector('.g-recaptcha iframe, [name="g-recaptcha-response"]');
    if (vodomjer && sifra && gumb && !captcha) gumb.click();
    return;
  }

  // prijava nije prošla ili još traje: ne klikaj ponovno
  if (vodomjerPolje && sifraPolje) return;

  let z = null;
  try {
    z = JSON.parse(sessionStorage.getItem(KLJUC) || 'null');
  } catch {
    /* neispravan zapis */
  }
  if (!z) return;
  if (Date.now() > z.do) {
    sessionStorage.removeItem(KLJUC);
    return;
  }

  const novoStanje = (t) => /novo[\s_-]*stanje/i.test(t || '');
  const polja = [...document.querySelectorAll('input')].filter(
    (el) => ['text', 'number', 'tel'].includes(el.type) && !el.disabled && !el.readOnly && vidljiv(el),
  );
  const opis = (el) => [el.id, el.name, el.placeholder, el.getAttribute('aria-label'), ...[...(el.labels || [])].map((l) => l.textContent)].join(' ');
  let nadena = polja.filter((el) => novoStanje(opis(el)));
  // oznaka bez veze s poljem: isti redak forme ili tablice
  if (!nadena.length) nadena = polja.filter((el) => novoStanje(el.closest('.form-group, .row, tr')?.textContent));
  if (nadena.length !== 1) return;
  sessionStorage.removeItem(KLJUC);
  postavi(nadena[0], z.stanje);
  nadena[0].scrollIntoView({ block: 'center' });
})();
