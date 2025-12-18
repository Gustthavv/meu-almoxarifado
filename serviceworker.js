const CACHE_NAME = 'almox-v3';
const APP_PREFIX = '/meu-almoxarifado';

const FILES_TO_CACHE = [
  APP_PREFIX + '/',
  APP_PREFIX + '/index.html',
  APP_PREFIX + '/styles.css',
  APP_PREFIX + '/app.js',
  APP_PREFIX + '/export.js',
  APP_PREFIX + '/manifest.json',
  APP_PREFIX + '/icon.png',
  'https://unpkg.com/idb@7/build/umd.js'
];

// Instalação do Service Worker
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('📦 Cache aberto');
        return cache.addAll(FILES_TO_CACHE);
      })
      .then(() => {
        console.log('✅ Todos os recursos foram cacheados');
        return self.skipWaiting();
      })
      .catch(err => {
        console.error('❌ Erro ao cachear recursos:', err);
      })
  );
});

// Ativação e limpeza de caches antigos
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keyList => {
      return Promise.all(
        keyList.map(key => {
          if (key !== CACHE_NAME) {
            console.log('🗑️ Removendo cache antigo:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => {
      console.log('✅ Service Worker ativado');
      return self.clients.claim();
    })
  );
});

// Interceptar requisições
self.addEventListener('fetch', (event) => {
  // Ignorar requisições que não são GET
  if (event.request.method !== 'GET') {
    return;
  }
  
  // Ignorar requisições do chrome-extension
  if (event.request.url.includes('chrome-extension')) {
    return;
  }
  
  event.respondWith(
    caches.match(event.request)
      .then(cachedResponse => {
        // Retornar do cache se existir
        if (cachedResponse) {
          return cachedResponse;
        }
        
        // Buscar da rede
        return fetch(event.request)
          .then(response => {
            // Não cachear se não for uma resposta válida
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            
            // Clonar a resposta para cache
            const responseToCache = response.clone();
            
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(event.request, responseToCache);
              });
            
            return response;
          })
          .catch(() => {
            // Fallback para página offline
            if (event.request.mode === 'navigate') {
              return caches.match(APP_PREFIX + '/index.html');
            }
            
            // Fallback para outros recursos
            return new Response('Offline', {
              status: 503,
              statusText: 'Service Unavailable',
              headers: new Headers({
                'Content-Type': 'text/plain'
              })
            });
          });
      })
  );
});

// Mensagens do Service Worker
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});