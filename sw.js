/* Minha Escala 1.1 — offline de verdade.
   Guarda o app inteiro no aparelho na primeira visita com internet:
   escala, calendário, próximos dias e trocas/observações abrem e
   salvam sem internet. Entrar na conta e sincronizar com a nuvem
   esperam a internet voltar — e sincroniza sozinho. */
const CACHE = 'minha-escala-v3';
const ARQUIVOS = ['./', 'index.html', 'manifest.webmanifest',
  'icon-192.png', 'icon-512.png'];
/* Bibliotecas do Firebase com versão fixa (as mesmas do index.html):
   guardadas já na instalação, arquivo a arquivo, para a conta já
   conectada continuar reconhecida e sincronizar ao voltar a internet. */
const EXTRAS = [
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js'
];

self.addEventListener('install', e => {
  /* Cada arquivo é guardado separadamente: se um falhar (ícone, CDN),
     o resto continua funcionando — um erro não derruba o offline. */
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(
    ARQUIVOS.concat(EXTRAS).map(a => c.add(a).catch(() => {}))
  )).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  /* Apaga só os caches antigos deste app (nunca os dos outros apps
     no mesmo endereço). */
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k =>
      k.indexOf('minha-escala-') === 0 && k !== CACHE
    ).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  /* Firebase SDK (URLs com versão fixa): guardado primeiro, assim o
     app abre offline com a conta já conectada reconhecida. */
  if (url.hostname === 'www.gstatic.com' &&
      url.pathname.indexOf('/firebasejs/') === 0) {
    e.respondWith(caches.match(e.request).then(guardado =>
      guardado || fetch(e.request).then(r => {
        if (r && (r.ok || r.type === 'opaque')) {
          const c = r.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, c));
        }
        return r;
      })));
    return;
  }

  /* Firestore, Auth e qualquer outro domínio: direto na rede, sem
     cache. Sem internet, o app salva neste aparelho e sincroniza
     ao voltar. */
  if (url.origin !== self.location.origin) return;

  /* Abrir o app: rede primeiro (pega versão nova), sem rede usa o
     guardado — navegação com reserva no index.html. */
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => {
      if (r && r.ok) {
        const c = r.clone();
        caches.open(CACHE).then(cache => cache.put('index.html', c));
      }
      return r;
    }).catch(() => caches.match('index.html').then(r => r || caches.match('./'))));
    return;
  }

  /* Demais arquivos do app: guardado primeiro, atualiza em segundo plano. */
  e.respondWith(caches.match(e.request).then(guardado => {
    const rede = fetch(e.request).then(r => {
      if (r && (r.ok || r.type === 'opaque')) {
        const c = r.clone();
        caches.open(CACHE).then(cache => cache.put(e.request, c));
      }
      return r;
    }).catch(() => guardado);
    return guardado || rede;
  }));
});
