/*
 * Czasomierz - liczenie czasu pracy nad projektami (Node.js, bez zadnych zaleznosci).
 * Uruchomienie: Czasomierz.vbs (bez czarnego okna) albo: node server.js
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { exec } = require('child_process');

const KATALOG = __dirname;
const KAT_PUBLIC = path.join(KATALOG, 'public');
const KAT_DANE = path.join(KATALOG, 'dane');
const KAT_KOPIE = path.join(KAT_DANE, 'kopie');
const KAT_RAPORTY = path.join(KATALOG, 'raporty');
const PLIK_DANYCH = path.join(KAT_DANE, 'czas.json');
const PORT = Number(process.env.PORT) || 4322;

const TIK_MS = 30 * 1000;          // co tyle serwer daje znac, ze komputer pracuje
const LUKA_MS = 3 * 60 * 1000;     // dluzsza cisza = komputer byl uspiony albo wylaczony
const MIN_SESJA_MS = 10 * 1000;    // krotsze sesje (przypadkowe klikniecia) nie zostaja

// kolory nadawane nowym firmom po kolei (w aplikacji mozna wybrac dowolny inny)
const KOLORY = ['#b5532f', '#c08a2b', '#7a4e2d', '#7d3c55', '#4f6d7a', '#a0705a', '#6b7a4f', '#3f5a8a', '#d4a373', '#5c4033'];
// dawne, zielono-kolorowe barwy - firmy, ktore je dostaly automatycznie, przechodza na nowe
const STARE_KOLORY = ['#2f7d6d', '#c2410c', '#4f46e5', '#b45309', '#be185d', '#0369a1', '#4d7c0f', '#7c3aed', '#a16207', '#0f766e'];
const kolorOk = k => typeof k === 'string' && /^#[0-9a-f]{6}$/i.test(k);

for (const k of [KAT_DANE, KAT_KOPIE, KAT_RAPORTY]) fs.mkdirSync(k, { recursive: true });

/* ---------- baza (plik JSON) ---------- */

function pustaBaza() {
  return { firmy: [], projekty: [], wpisy: [] };
}

function wczytaj() {
  if (!fs.existsSync(PLIK_DANYCH)) return pustaBaza();
  try {
    const d = JSON.parse(fs.readFileSync(PLIK_DANYCH, 'utf8'));
    return { firmy: d.firmy || [], projekty: d.projekty || [], wpisy: d.wpisy || [] };
  } catch (e) {
    // uszkodzony plik odkladamy na bok i siegamy po najnowsza kopie - nigdy go nie nadpisujemy
    const odlozony = PLIK_DANYCH.replace(/\.json$/, '-uszkodzony-' + Date.now() + '.json');
    fs.renameSync(PLIK_DANYCH, odlozony);
    console.error('Plik danych byl uszkodzony, odlozony jako ' + odlozony);
    const kopie = fs.readdirSync(KAT_KOPIE).filter(n => n.endsWith('.json')).sort();
    for (let i = kopie.length - 1; i >= 0; i--) {
      try { return JSON.parse(fs.readFileSync(path.join(KAT_KOPIE, kopie[i]), 'utf8')); } catch (e2) { /* nastepna */ }
    }
    return pustaBaza();
  }
}

let baza = wczytaj();

for (const f of baza.firmy) {
  const i = STARE_KOLORY.indexOf(f.kolor);
  if (!f.kolorWlasny && i >= 0) f.kolor = KOLORY[i];
}
let ostatniaKopia = 0;

function zapisz(zmianaDanych) {
  const tmp = PLIK_DANYCH + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(baza, null, 2), 'utf8');
  fs.renameSync(tmp, PLIK_DANYCH);
  if (!zmianaDanych) return; // sam sygnal zycia - bez kopii i raportow
  if (Date.now() - ostatniaKopia > 60 * 60 * 1000) {
    ostatniaKopia = Date.now();
    try {
      fs.writeFileSync(path.join(KAT_KOPIE, 'czas-' + dzien(new Date()) + '.json'), JSON.stringify(baza, null, 2), 'utf8');
    } catch (e) { /* kopia jest opcjonalna */ }
  }
  zapiszRaporty();
}

function noweId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

/* ---------- licznik ---------- */

const teraz = () => new Date().toISOString();
const aktywny = () => baza.wpisy.find(w => !w.koniec);

// "odjeto" to minuty odjete recznie (np. telefon w trakcie) - od i do zostaja prawdziwe
const msCalosci = w => (w.koniec ? new Date(w.koniec) : new Date()) - new Date(w.start);
const msWpisu = w => Math.max(0, msCalosci(w) - (w.odjeto || 0) * 60000);

function ustawOdjete(w, minuty) {
  if (!Number.isInteger(minuty) || minuty < 0) throw new Error('Niepoprawna liczba minut.');
  if (minuty * 60000 > msCalosci(w)) throw new Error('Ta sesja trwa dopiero ' + Math.floor(msCalosci(w) / 60000) + ' min — tyle nie da się odjąć.');
  if (minuty) w.odjeto = minuty; else delete w.odjeto;
}

function zamknij(wpis, kiedy) {
  wpis.koniec = kiedy;
  delete wpis.sygnal;
  delete wpis.luka;
  if (wpis.odjeto) wpis.odjeto = Math.min(wpis.odjeto, Math.floor(msCalosci(wpis) / 60000));
  if (msWpisu(wpis) < MIN_SESJA_MS) {
    baza.wpisy = baza.wpisy.filter(w => w !== wpis);
  }
}

// Wycina z sesji projektu przedzial od-doK (ms). Trwajaca sesja: czesc sprzed przedzialu
// zostaje jako zamknieta, a licznik liczy dalej od teraz.
function wytnijCzas(projektId, od, doK, minuty) {
  const iso = ms => new Date(ms).toISOString();
  let wyciete = 0;
  const nowe = [], doUsuniecia = new Set();
  for (const w of baza.wpisy) {
    if (w.projektId !== projektId) continue;
    const s = new Date(w.start).getTime(), k = w.koniec ? new Date(w.koniec).getTime() : doK;
    const a = Math.max(s, od), b = Math.min(k, doK);
    if (b <= a) continue;
    wyciete += b - a;
    if (!w.koniec) {
      if (s < od) nowe.push({ id: noweId(), projektId, start: w.start, koniec: iso(od), odjeto: w.odjeto, notatka: w.notatka });
      w.start = iso(doK);
      w.sygnal = iso(doK);
      delete w.odjeto;
    } else if (s >= od && k <= doK) {
      doUsuniecia.add(w);
    } else if (s < od && k > doK) {
      nowe.push({ id: noweId(), projektId, start: iso(doK), koniec: w.koniec, notatka: w.notatka });
      w.koniec = iso(od);
    } else if (s < od) {
      w.koniec = iso(od);
    } else {
      w.start = iso(doK);
    }
  }
  if (!wyciete) throw new Error('W ostatnich ' + minuty + ' min ten projekt nie był liczony — nie ma czego odjąć.');
  baza.wpisy = baza.wpisy.filter(w => !doUsuniecia.has(w));
  for (const n of nowe) { if (!n.odjeto) delete n.odjeto; if (!n.notatka) delete n.notatka; baza.wpisy.push(n); }
  // przyciete sesje: odjete minuty nie wieksze niz sesja, okruchy krotsze niz 10 s znikaja
  for (const w of baza.wpisy.filter(w => w.projektId === projektId && w.koniec)) {
    if (!w.odjeto) continue;
    const m = Math.min(w.odjeto, Math.floor(msCalosci(w) / 60000));
    if (m) w.odjeto = m; else delete w.odjeto;
  }
  baza.wpisy = baza.wpisy.filter(w => w.projektId !== projektId || !w.koniec || msWpisu(w) >= MIN_SESJA_MS);
}

// Dopisuje przedzial od-doK do projektu, laczac go z sesjami projektu, ktore na niego zachodza
// (zeby ten sam czas nie liczyl sie dwa razy). Trwajaca sesja zaczyna sie wtedy wczesniej.
function dopiszCzas(projektId, od, doK) {
  const iso = ms => new Date(ms).toISOString();
  const czasy = w => [new Date(w.start).getTime(), w.koniec ? new Date(w.koniec).getTime() : doK];
  const zachodzace = baza.wpisy.filter(w => {
    if (w.projektId !== projektId) return false;
    const [s, k] = czasy(w);
    return s <= doK && k >= od;
  });
  let start = od, koniec = doK, odjeto = 0, bylo = 0;
  for (const w of zachodzace) {
    const [s, k] = czasy(w);
    start = Math.min(start, s);
    koniec = Math.max(koniec, k);
    odjeto += w.odjeto || 0;
    bylo += Math.min(k, doK) - Math.max(s, od);
  }
  if (bylo >= doK - od - 1000) throw new Error('Ten czas jest już policzony dla tego projektu.');
  // notatki laczonych sesji nie gina - zostaja razem w jednej
  const notatka = [...new Set(zachodzace.map(w => w.notatka).filter(Boolean))].join('\n');
  const aktywna = zachodzace.find(w => !w.koniec);
  baza.wpisy = baza.wpisy.filter(w => !zachodzace.includes(w) || w === aktywna);
  if (aktywna) {
    aktywna.start = iso(start);
    if (odjeto) aktywna.odjeto = odjeto; else delete aktywna.odjeto;
    if (notatka) aktywna.notatka = notatka;
  } else {
    const w = { id: noweId(), projektId, start: iso(start), koniec: iso(koniec) };
    if (odjeto) w.odjeto = odjeto;
    if (notatka) w.notatka = notatka;
    baza.wpisy.push(w);
  }
}

function rozpocznij(projektId, kiedy) {
  const w = aktywny();
  if (w) zamknij(w, kiedy);
  const p = baza.projekty.find(p => p.id === projektId);
  if (p) p.zakonczony = false;
  baza.wpisy.push({ id: noweId(), projektId, start: kiedy, koniec: null, sygnal: kiedy });
}

// Serwer co pol minuty zostawia slad. Jesli miedzy sladami minelo duzo czasu, komputer spal
// albo byl wylaczony - zapisujemy luke i aplikacja zapyta, co z nia zrobic.
function sprawdzLuke(odKiedy) {
  const w = aktywny();
  if (!w || w.luka) return;
  if (Date.now() - new Date(odKiedy).getTime() > LUKA_MS) {
    w.luka = { od: odKiedy, do: teraz() };
  }
}

{
  const w = aktywny();
  if (w) {
    sprawdzLuke(w.sygnal || w.start);
    w.sygnal = teraz();
    zapisz(false);
  }
}

let ostatniTik = teraz();
setInterval(() => {
  sprawdzLuke(ostatniTik);
  ostatniTik = teraz();
  const w = aktywny();
  if (w) {
    w.sygnal = ostatniTik;
    zapisz(false);
  }
}, TIK_MS);

/* ---------- raporty CSV (Excel) ---------- */

const dwa = n => String(n).padStart(2, '0');
const dzien = d => d.getFullYear() + '-' + dwa(d.getMonth() + 1) + '-' + dwa(d.getDate());
const godzina = d => dwa(d.getHours()) + ':' + dwa(d.getMinutes());
const hmm = ms => { const m = Math.round(ms / 60000); return Math.floor(m / 60) + ':' + dwa(m % 60); };
const dziesietnie = ms => (ms / 3600000).toFixed(2).replace('.', ',');
const DNI = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];

function pole(t) {
  t = String(t == null ? '' : t);
  return /[;"\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
}

function csv(wiersze) {
  return '﻿' + wiersze.map(r => r.map(pole).join(';')).join('\r\n') + '\r\n';
}

function opisWpisu(w) {
  const p = baza.projekty.find(p => p.id === w.projektId) || { nazwa: '?' };
  const f = baza.firmy.find(f => f.id === p.firmaId) || { nazwa: '?' };
  const start = new Date(w.start);
  const koniec = w.koniec ? new Date(w.koniec) : new Date();
  return { firma: f.nazwa, projekt: p.nazwa, start, koniec, ms: msWpisu(w), odjeto: w.odjeto || 0, notatka: w.notatka || '', trwa: !w.koniec };
}

function zapiszRaporty() {
  const opisy = baza.wpisy.map(opisWpisu).sort((a, b) => a.start - b.start);

  const sesje = [['Data', 'Dzień', 'Firma', 'Projekt', 'Od', 'Do', 'Czas', 'Godziny', 'Odjęte (min)', 'Notatka']];
  for (const o of opisy) {
    sesje.push([dzien(o.start), DNI[o.start.getDay()], o.firma, o.projekt, godzina(o.start),
      o.trwa ? '(trwa)' : godzina(o.koniec), hmm(o.ms), dziesietnie(o.ms), o.odjeto || '', o.notatka]);
  }

  const sumy = new Map();
  for (const o of opisy) {
    const klucz = [dzien(o.start).slice(0, 7), o.firma, o.projekt].join('\u0000');
    sumy.set(klucz, (sumy.get(klucz) || 0) + o.ms);
  }
  const podsumowanie = [['Miesiąc', 'Firma', 'Projekt', 'Czas', 'Godziny']];
  for (const [klucz, ms] of [...sumy].sort((a, b) => a[0].localeCompare(b[0], 'pl'))) {
    podsumowanie.push([...klucz.split('\u0000'), hmm(ms), dziesietnie(ms)]);
  }

  for (const [nazwa, wiersze] of [['czas-pracy-sesje.csv', sesje], ['czas-pracy-podsumowanie.csv', podsumowanie]]) {
    try {
      fs.writeFileSync(path.join(KAT_RAPORTY, nazwa), csv(wiersze), 'utf8');
    } catch (e) {
      // najczesciej plik jest otwarty w Excelu - zapisze sie przy nastepnej zmianie
      console.error('Nie udalo sie zapisac ' + nazwa + ': ' + e.code);
    }
  }
}

/* ---------- ikony (rysowane w kodzie, zeby nie trzymac binariow) ---------- */

const CRC = new Int32Array(256).map((_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function crc32(buf) {
  let c = -1;
  for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function png(rozmiar, rgba) {
  const fragment = (typ, dane) => {
    const dl = Buffer.alloc(4); dl.writeUInt32BE(dane.length);
    const td = Buffer.concat([Buffer.from(typ), dane]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
    return Buffer.concat([dl, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(rozmiar, 0); ihdr.writeUInt32BE(rozmiar, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const surowe = Buffer.alloc((rozmiar * 4 + 1) * rozmiar);
  for (let y = 0; y < rozmiar; y++) rgba.copy(surowe, y * (rozmiar * 4 + 1) + 1, y * rozmiar * 4, (y + 1) * rozmiar * 4);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    fragment('IHDR', ihdr), fragment('IDAT', zlib.deflateSync(surowe)), fragment('IEND', Buffer.alloc(0))
  ]);
}

function odcinek(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// stoper: brazowy zaokraglony kwadrat, biala tarcza, ciemne wskazowki
function ikona(rozmiar) {
  const TLO = [124, 84, 56], BIEL = [251, 246, 238], WSK = [61, 41, 27];
  const kolor = (x, y) => {
    const r = 0.22, qx = Math.max(Math.abs(x - 0.5) - (0.5 - r), 0), qy = Math.max(Math.abs(y - 0.5) - (0.5 - r), 0);
    if (Math.hypot(qx, qy) > r) return null;
    const cx = 0.5, cy = 0.55;
    if (odcinek(x, y, cx, cy, cx, cy - 0.22) < 0.04 || odcinek(x, y, cx, cy, cx + 0.13, cy + 0.06) < 0.04 || Math.hypot(x - cx, y - cy) < 0.05) {
      return Math.hypot(x - cx, y - cy) < 0.31 ? WSK : BIEL;
    }
    if (Math.hypot(x - cx, y - cy) < 0.31) return BIEL;
    if (Math.abs(x - cx) < 0.06 && y > 0.13 && y < 0.25) return BIEL;
    if (odcinek(x, y, 0.74, 0.27, 0.79, 0.22) < 0.035) return BIEL;
    return TLO;
  };
  const N = 4, rgba = Buffer.alloc(rozmiar * rozmiar * 4);
  for (let y = 0; y < rozmiar; y++) {
    for (let x = 0; x < rozmiar; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < N; sy++) {
        for (let sx = 0; sx < N; sx++) {
          const k = kolor((x + (sx + 0.5) / N) / rozmiar, (y + (sy + 0.5) / N) / rozmiar);
          if (k) { r += k[0]; g += k[1]; b += k[2]; a++; }
        }
      }
      const i = (y * rozmiar + x) * 4;
      if (a) { rgba[i] = r / a; rgba[i + 1] = g / a; rgba[i + 2] = b / a; rgba[i + 3] = (255 * a) / (N * N); }
    }
  }
  return png(rozmiar, rgba);
}

const IKONY = { 32: ikona(32), 192: ikona(192), 512: ikona(512) };

// plik .ico dla skrotu na pulpicie (wewnatrz zwykle PNG - Windows to rozumie)
function zapiszIco() {
  const obrazy = [ikona(256), IKONY[32]];
  const naglowek = Buffer.alloc(6 + 16 * obrazy.length);
  naglowek.writeUInt16LE(1, 2); naglowek.writeUInt16LE(obrazy.length, 4);
  let przesuniecie = naglowek.length;
  obrazy.forEach((obraz, i) => {
    const o = 6 + 16 * i, bok = i === 0 ? 0 : 32;
    naglowek[o] = bok; naglowek[o + 1] = bok;
    naglowek.writeUInt16LE(1, o + 4); naglowek.writeUInt16LE(32, o + 6);
    naglowek.writeUInt32LE(obraz.length, o + 8); naglowek.writeUInt32LE(przesuniecie, o + 12);
    przesuniecie += obraz.length;
  });
  try { fs.writeFileSync(path.join(KATALOG, 'ikona.ico'), Buffer.concat([naglowek, ...obrazy])); } catch (e) { /* niewazne */ }
}
zapiszIco();

/* ---------- API ---------- */

function znajdz(lista, id, co) {
  const el = lista.find(e => e.id === id);
  if (!el) throw new Error('Nie znaleziono: ' + co);
  return el;
}

function tekst(t, co) {
  t = String(t || '').trim().replace(/\s+/g, ' ');
  if (!t) throw new Error('Wpisz ' + co + '.');
  return t.slice(0, 120);
}

function dataIso(t, co) {
  const d = new Date(t);
  if (isNaN(d)) throw new Error('Niepoprawna ' + co + '.');
  return d.toISOString();
}

function firmaPoNazwie(nazwa, kolor) {
  nazwa = tekst(nazwa, 'nazwę firmy');
  let f = baza.firmy.find(f => f.nazwa.toLowerCase() === nazwa.toLowerCase());
  if (!f) {
    f = { id: noweId(), nazwa, kolor: KOLORY[baza.firmy.length % KOLORY.length] };
    if (kolorOk(kolor)) { f.kolor = kolor; f.kolorWlasny = true; }
    baza.firmy.push(f);
  }
  return f;
}

const AKCJE = {
  'POST /api/start': d => rozpocznij(znajdz(baza.projekty, d.projektId, 'projekt').id, teraz()),

  'POST /api/stop': () => {
    const w = aktywny();
    if (w) zamknij(w, teraz());
  },

  'POST /api/projekt': d => {
    const firma = d.firmaId ? znajdz(baza.firmy, d.firmaId, 'firma') : firmaPoNazwie(d.nowaFirma, d.kolor);
    const nazwa = tekst(d.nazwa, 'nazwę projektu');
    let p = baza.projekty.find(p => p.firmaId === firma.id && p.nazwa.toLowerCase() === nazwa.toLowerCase());
    if (!p) {
      p = { id: noweId(), firmaId: firma.id, nazwa, zakonczony: false, utworzony: teraz() };
      baza.projekty.push(p);
    }
    if (d.wybrany) p.wybrany = true;
    if (d.zacznij) rozpocznij(p.id, teraz());
  },

  'POST /api/projekt/zmien': d => {
    const p = znajdz(baza.projekty, d.id, 'projekt');
    if (d.nazwa !== undefined) p.nazwa = tekst(d.nazwa, 'nazwę projektu');
    // "Wybrane": zadania, nad ktorymi pracuje sie teraz (z roznych firm)
    if (d.wybrany !== undefined) { if (d.wybrany) p.wybrany = true; else delete p.wybrany; }
    if (d.zakonczony !== undefined) {
      p.zakonczony = !!d.zakonczony;
      const w = aktywny();
      if (p.zakonczony && w && w.projektId === p.id) zamknij(w, teraz());
    }
  },

  'POST /api/projekt/usun': d => {
    const p = znajdz(baza.projekty, d.id, 'projekt');
    baza.projekty = baza.projekty.filter(x => x !== p);
    baza.wpisy = baza.wpisy.filter(w => w.projektId !== p.id);
  },

  'POST /api/firma/zmien': d => {
    const f = znajdz(baza.firmy, d.id, 'firma');
    if (d.nazwa !== undefined) f.nazwa = tekst(d.nazwa, 'nazwę firmy');
    if (d.kolor !== undefined) {
      if (!kolorOk(d.kolor)) throw new Error('Niepoprawny kolor.');
      f.kolor = d.kolor;
      f.kolorWlasny = true;
    }
  },

  'POST /api/wpis': d => {
    znajdz(baza.projekty, d.projektId, 'projekt');
    const start = dataIso(d.start, 'godzina rozpoczęcia'), koniec = dataIso(d.koniec, 'godzina zakończenia');
    if (koniec <= start) throw new Error('Koniec musi być później niż początek.');
    baza.wpisy.push({ id: noweId(), projektId: d.projektId, start, koniec });
  },

  'POST /api/wpis/zmien': d => {
    const w = znajdz(baza.wpisy, d.id, 'wpis');
    const start = dataIso(d.start, 'godzina rozpoczęcia');
    const koniec = w.koniec ? dataIso(d.koniec, 'godzina zakończenia') : null;
    if (koniec ? koniec <= start : start > teraz()) throw new Error('Koniec musi być później niż początek.');
    // najpierw sprawdzamy wszystko na probe, zeby blad nie zostawil sesji zmienionej w polowie
    const proba = { start, koniec };
    ustawOdjete(proba, d.odjeto !== undefined ? Number(d.odjeto) : w.odjeto || 0);
    const projektId = d.projektId ? znajdz(baza.projekty, d.projektId, 'projekt').id : w.projektId;
    w.start = start;
    if (koniec) w.koniec = koniec;
    w.projektId = projektId;
    if (proba.odjeto) w.odjeto = proba.odjeto; else delete w.odjeto;
  },

  // notatka do sesji: co zostalo zrobione / nad czym byla praca
  'POST /api/wpis/notatka': d => {
    const w = znajdz(baza.wpisy, d.id, 'wpis');
    const t = String(d.notatka || '').replace(/\r\n/g, '\n').trim().slice(0, 2000);
    if (t) w.notatka = t; else delete w.notatka;
  },

  // przycisk "-5 min": odejmuje (a przy cofaniu oddaje) minuty z danej sesji
  'POST /api/wpis/odejmij': d => {
    const w = znajdz(baza.wpisy, d.id, 'wpis');
    ustawOdjete(w, (w.odjeto || 0) + Number(d.minuty));
  },

  // zegar z "odejmij / dopisz": dotyczy zawsze ostatnich X minut, liczac od teraz
  'POST /api/czas': d => {
    const projektId = znajdz(baza.projekty, d.projektId, 'projekt').id;
    const minuty = Number(d.minuty);
    if (!Number.isInteger(minuty) || minuty < 1 || minuty > 24 * 60) throw new Error('Wpisz liczbę minut (od 1 do 1440).');
    const doK = Date.now(), od = doK - minuty * 60000;
    if (d.kierunek === 'odejmij') wytnijCzas(projektId, od, doK, minuty);
    else if (d.kierunek === 'dopisz') dopiszCzas(projektId, od, doK);
    else throw new Error('Nieznana operacja.');
  },

  'POST /api/wpis/usun': d => {
    baza.wpisy = baza.wpisy.filter(w => w.id !== d.id);
  },

  // co zrobic z czasem, kiedy komputer spal, a licznik byl wlaczony
  'POST /api/luka': d => {
    const w = aktywny();
    if (!w || !w.luka) return;
    const { od, do: powrot } = w.luka;
    if (d.decyzja === 'pracowalam') delete w.luka;
    else if (d.decyzja === 'zakoncz') zamknij(w, od);
    else if (d.decyzja === 'odlicz') { zamknij(w, od); rozpocznij(w.projektId, powrot); }
  },

  'POST /api/otworz-raporty': () => {
    exec('explorer "' + KAT_RAPORTY + '"');
    return 'bez-zmian';
  }
};

/* ---------- serwer HTTP ---------- */

const TYPY = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.css': 'text/css' };

function odpowiedz(res, kod, typ, tresc) {
  res.writeHead(kod, { 'Content-Type': typ, 'Cache-Control': 'no-store' });
  res.end(tresc);
}

const json = (res, kod, obiekt) => odpowiedz(res, kod, 'application/json; charset=utf-8', JSON.stringify(obiekt));
const stan = () => ({ ...baza, paleta: KOLORY, teraz: teraz() });

// tylko sama aplikacja moze cos zmieniac - obca strona otwarta w przegladarce nie
// (sprawdzamy adres, pod ktorym wolano serwer, i strone, z ktorej przyszlo polecenie)
const SWOJE = ['localhost:' + PORT, '127.0.0.1:' + PORT];
const zaufane = req => SWOJE.includes(req.headers.host) &&
  (!req.headers.origin || SWOJE.some(a => req.headers.origin === 'http://' + a));

const serwer = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (!zaufane(req)) return odpowiedz(res, 403, 'text/plain; charset=utf-8', 'Brak dostepu');

  if (req.method === 'GET' && url.pathname === '/api/stan') return json(res, 200, stan());

  const ikonaPng = url.pathname.match(/^\/ikona-(32|192|512)\.png$/);
  if (ikonaPng) return odpowiedz(res, 200, 'image/png', IKONY[ikonaPng[1]]);

  const akcja = AKCJE[req.method + ' ' + url.pathname];
  if (akcja) {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 1e6) req.destroy(); });
    req.on('end', () => {
      try {
        const wynik = akcja(body ? JSON.parse(body) : {});
        if (wynik !== 'bez-zmian') zapisz(true);
        json(res, 200, stan());
      } catch (e) {
        json(res, 400, { blad: e.message });
      }
    });
    return;
  }

  if (req.method === 'GET') {
    const nazwa = url.pathname === '/' ? 'index.html' : path.basename(url.pathname);
    const plik = path.join(KAT_PUBLIC, nazwa);
    if (fs.existsSync(plik)) return odpowiedz(res, 200, TYPY[path.extname(plik)] || 'application/octet-stream', fs.readFileSync(plik));
  }
  odpowiedz(res, 404, 'text/plain; charset=utf-8', 'Nie ma takiej strony');
});

serwer.on('error', e => {
  if (e.code === 'EADDRINUSE') {
    console.log('Czasomierz juz dziala na http://localhost:' + PORT);
    process.exit(0);
  }
  throw e;
});

serwer.listen(PORT, '127.0.0.1', () => {
  console.log('Czasomierz dziala: http://localhost:' + PORT);
  zapiszRaporty();
});
