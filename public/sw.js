// Service Worker mínimo para instalação PWA em tela cheia sem cachear sessões autenticadas do Supabase.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Rede direta — evita dados/autenticação defasados no Supabase
});
