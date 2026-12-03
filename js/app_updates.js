// Menerima pembaruan otomatis tanpa menghilangkan progres atau memutus aktivitas siswa.
(function () {
    'use strict';

    if (!('serviceWorker' in navigator) ||
        !['https:', 'http:'].includes(location.protocol)) return;

    const CHECK_INTERVAL_MS = 60 * 1000;
    const QUIET_PERIOD_MS = 15 * 1000;
    const RETRY_SAFE_MS = 5000;
    const SAFE_VIEWS = new Set(['view-home', 'view-guru-dashboard']);
    const MODAL_IDS = [
        'role-selection-modal', 'profile-modal', 'login-modal',
        'modal-buat-tugas', 'modal-lihat-pengumpulan', 'modal-kumpul-tugas',
        'grading-modal', 'mo-certificate-modal'
    ];

    let lastInteractionAt = Date.now();
    let waitingWorker = null;
    let updateInstalled = false;
    let shouldReload = false;
    let reloadStarted = false;
    let safeTimer = null;
    const hadControllerOnLoad = Boolean(navigator.serviceWorker.controller);

    function isSafeToReload() {
        if (Date.now() - lastInteractionAt < QUIET_PERIOD_MS) return false;
        if (MODAL_IDS.some(id => {
            const element = document.getElementById(id);
            return element && !element.classList.contains('hidden');
        })) return false;

        const view = document.querySelector('.view:not(.hidden)');
        if (view && !SAFE_VIEWS.has(view.id)) return false;

        const focus = document.activeElement;
        if (focus?.matches?.('input, textarea, select, [contenteditable="true"]')) return false;
        return true;
    }

    function saveBeforeReload() {
        try {
            window.LearningProgress?.flush();
            window.StudentProgress?.saveCurrent();
        } catch (error) {
            console.warn('Pembaruan ditunda karena progres belum dapat disimpan:', error);
            return false;
        }
        return true;
    }

    function scheduleSafeUpdate() {
        if (safeTimer !== null) return;
        safeTimer = setTimeout(() => {
            safeTimer = null;
            applyWhenSafe();
        }, RETRY_SAFE_MS);
    }

    function applyWhenSafe() {
        if (reloadStarted) return;
        if (!isSafeToReload()) {
            scheduleSafeUpdate();
            return;
        }

        if (shouldReload) {
            if (!saveBeforeReload()) {
                scheduleSafeUpdate();
                return;
            }
            reloadStarted = true;
            location.reload();
            return;
        }

        if (waitingWorker && updateInstalled) {
            if (!saveBeforeReload()) {
                scheduleSafeUpdate();
                return;
            }
            const worker = waitingWorker;
            waitingWorker = null;
            worker.postMessage({ type: 'ACTIVATE_SAFE_UPDATE' });
        }
    }

    function observeRegistration(registration) {
        const captureWaiting = () => {
            if (registration.waiting) {
                waitingWorker = registration.waiting;
                updateInstalled = true;
                applyWhenSafe();
            }
        };

        registration.addEventListener('updatefound', () => {
            const worker = registration.installing;
            if (!worker) return;
            worker.addEventListener('statechange', () => {
                if (worker.state === 'installed') captureWaiting();
            });
        });

        navigator.serviceWorker.addEventListener('controllerchange', () => {
            // Instalasi pertama bukan pembaruan dan tidak perlu reload.
            if (!hadControllerOnLoad && !updateInstalled) return;
            shouldReload = true;
            waitingWorker = null;
            applyWhenSafe();
        });

        captureWaiting();
        const check = () => {
            if (navigator.onLine === false) return;
            registration.update().catch(() => {
                // Tetap gunakan versi berjalan saat jaringan sedang terputus.
            });
            captureWaiting();
        };
        check();
        setInterval(check, CHECK_INTERVAL_MS);
        window.addEventListener('focus', check);
        window.addEventListener('online', check);
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden) check();
        });
    }

    ['pointerdown', 'keydown', 'input', 'touchstart'].forEach(type => {
        document.addEventListener(type, () => {
            lastInteractionAt = Date.now();
        }, { capture: true, passive: true });
    });

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
            .then(observeRegistration)
            .catch(error => console.warn('Pembaruan otomatis belum tersedia:', error));
    });
})();
