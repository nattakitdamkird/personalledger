// ตัวช่วยให้แอปเปิดได้เร็วและเปิดได้แม้ไม่มีอินเทอร์เน็ต
// ถ้าแก้ไฟล์แอปแล้วอยากให้มือถือโหลดใหม่แน่ๆ ให้เปลี่ยนเลขเวอร์ชันด้านล่าง
const CACHE = 'ledger-v2';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return; // คำขอไป Google Sheet (POST) ไม่ผ่าน cache
  const url = new URL(req.url);

  // หน้าแอป: ลองโหลดใหม่ก่อน ถ้าไม่มีเน็ตใช้ฉบับในเครื่อง
  if (req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('/index.html'))) {
    event.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // ไฟล์อื่นในแอปและฟอนต์: ใช้ฉบับในเครื่องก่อน แล้วอัปเดตเบื้องหลัง
  if (url.origin === location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) {
    event.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req)
          .then(res => {
            if (res && (res.ok || res.type === 'opaque')) {
              const copy = res.clone();
              caches.open(CACHE).then(c => c.put(req, copy));
            }
            return res;
          })
          .catch(() => hit);
        return hit || net;
      })
    );
  }
});
