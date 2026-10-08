// Czasomierz dziala tylko z wlasnym serwerem. Gdy serwer nie odpowiada (np. zaraz po
// wlaczeniu komputera), zamiast pustej strony bledu pokazujemy krotka podpowiedz.
const STRONA_OFFLINE = `<!doctype html><html lang="pl"><meta charset="utf-8"><title>Czasomierz</title>
<meta http-equiv="refresh" content="5">
<body style="font:15px/1.5 'Segoe UI',sans-serif;padding:32px;color:#2e241d;background:#f3ede4">
<h2 style="margin-top:0">Czasomierz jeszcze nie wystartował</h2>
<p>Uruchom <b>Czasomierz.vbs</b> z folderu aplikacji (albo skrót „Czasomierz” na pulpicie).
Ta strona sama się odświeży, gdy tylko będzie gotowy.</p></body></html>`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(STRONA_OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});
