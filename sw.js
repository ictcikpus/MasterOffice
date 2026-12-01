// Versi ini wajib diganti setiap kali berkas aplikasi diperbarui saat deployment.
// Service Worker baru menyiapkan semua berkas dahulu, baru menunggu titik aman.
const RELEASE_TAG = '2026-12-01-autoupdate-file-hotfix-1';
const CACHE_PREFIX = 'masteroffice-shell-';
const CACHE_NAME = CACHE_PREFIX + RELEASE_TAG;

const APP_FILES = [
    'index.html',
    'css/styles.css',
    'assets/logo-sekolah.png',
    'js/firebase-config.js',
    'js/data_materi.js',
    'js/student_progress.js',
    'js/system_logs.js',
    'js/learning_progress.js',
    'js/main.js',
    'js/auth.js',
    'js/attendance.js',
    'js/leaderboard.js',
    'js/tasks.js',
    'js/task_grading.js',
    'js/quiz_game.js',
    'js/typing_game.js',
    'js/dashboard_ext.js',
    'js/certificate.js',
    'js/app_updates.js'
];

self.addEventListener('install', event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        // reload melewati cache HTTP lama sehingga paket update benar-benar terbaru.
        await Promise.all(APP_FILES.map(async path => {
            const url = new URL(path, self.registration.scope);
            const response = await fetch(new Request(url, { cache: 'reload' }));
            if (!response.ok) throw new Error('Gagal mengunduh berkas pembaruan: ' + path);
            await cache.put(url.href, response);
        }));
        // Jangan skipWaiting di sini: halaman lama mungkin sedang mengirim tugas.
    })());
});

self.addEventListener('activate', event => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        await Promise.all(keys
            .filter(name => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
            .map(name => caches.delete(name)));
        await self.clients.claim();
    })());
});

self.addEventListener('message', event => {
    if (event.data?.type === 'ACTIVATE_SAFE_UPDATE') {
        self.skipWaiting();
    }
});

self.addEventListener('fetch', event => {
    const request = event.request;
    const url = new URL(request.url);
    const scope = new URL(self.registration.scope);
    if (request.method !== 'GET' || url.origin !== scope.origin ||
        !url.pathname.startsWith(scope.pathname)) return;

    const isNavigation = request.mode === 'navigate';
    const isAppAsset = /\.(?:js|css|png|svg|webp|ico)$/.test(url.pathname);
    if (!isNavigation && !isAppAsset) return;

    event.respondWith((async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
            // Network-first mencegah halaman baru menerima JS lama dari cache.
            const response = await fetch(new Request(request, { cache: 'no-cache' }));
            if (response.ok && response.type === 'basic') {
                await cache.put(request, response.clone()).catch(() => {});
            }
            return response;
        } catch (error) {
            const cached = await cache.match(request, { ignoreSearch: true });
            if (cached) return cached;
            if (isNavigation) {
                const shell = await cache.match(new URL('index.html', scope).href);
                if (shell) return shell;
            }
            return Response.error();
        }
    })());
});
