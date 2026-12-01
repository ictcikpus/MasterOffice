// Waktu belajar aktif dan partisipasi arena, tersimpan per profil siswa.
// Tidak mengubah skor, streak, progres modul, ataupun data tugas yang sudah ada.
(function () {
    'use strict';

    const TARGET_SECONDS = 120 * 60;
    const MIN_SECONDS_PER_DAY = 5 * 60;
    const IDLE_LIMIT_MS = 60 * 1000;
    const SAVE_INTERVAL_MS = 15 * 1000;
    const ACTIVITY_NAMES = ['shortcut', 'quiz', 'typing'];

    let activeIdentity = '';
    let lastTick = Date.now();
    let lastInteraction = 0;
    let remainingMs = 0;

    function identity() {
        const name = localStorage.getItem('student_name') || '';
        const className = localStorage.getItem('student_class') || '';
        return name && className ? `${className.toLowerCase()}|${name.toLowerCase()}` : '';
    }

    function isStudentSession() {
        return Boolean(identity()) && sessionStorage.getItem('is_student') === 'true' &&
            sessionStorage.getItem('is_teacher') !== 'true';
    }

    function readObject(key) {
        try {
            const parsed = JSON.parse(localStorage.getItem(key) || '{}');
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        } catch (error) {
            console.warn(`Data ${key} tidak dapat dibaca:`, error);
            return {};
        }
    }

    function currentDateKey() {
        // Format tanggal stabil, mengikuti waktu sekolah di Indonesia (WIB).
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
        }).formatToParts(new Date());
        const get = type => parts.find(part => part.type === type)?.value || '00';
        return `${get('year')}-${get('month')}-${get('day')}`;
    }

    function persist() {
        if (window.StudentProgress) window.StudentProgress.saveCurrent();
    }

    function getStatus() {
        const days = readObject('learning_active_days');
        const flags = readObject('learning_activity_flags');
        const activeSeconds = Math.max(0, Number(localStorage.getItem('learning_active_seconds')) || 0);
        const activeDays = Object.values(days).filter(value => Number(value) >= MIN_SECONDS_PER_DAY).length;
        return {
            activeSeconds,
            activeDays,
            flags: {
                shortcut: flags.shortcut === true,
                quiz: flags.quiz === true,
                typing: flags.typing === true
            },
            targetSeconds: TARGET_SECONDS,
            requiredDays: 0,
            minSecondsPerDay: MIN_SECONDS_PER_DAY,
            timeComplete: activeSeconds >= TARGET_SECONDS,
            daysComplete: true, // Riwayat hari tetap dicatat, bukan syarat sertifikat baru.
            activitiesComplete: ACTIVITY_NAMES.every(name => flags[name] === true)
        };
    }

    function renderStatus() {
        const status = getStatus();
        const timeValue = document.getElementById('learning-time-value');
        const timeBar = document.getElementById('learning-time-bar');
        const dayValue = document.getElementById('learning-days-value');
        if (timeValue) {
            const minutes = Math.floor(status.activeSeconds / 60);
            const seconds = Math.floor(status.activeSeconds % 60);
            timeValue.textContent = `${minutes} menit ${String(seconds).padStart(2, '0')} detik / 120 menit`;
        }
        if (timeBar) timeBar.style.width = `${Math.min(100, (status.activeSeconds / TARGET_SECONDS) * 100)}%`;
        if (dayValue) dayValue.textContent = `Riwayat: ${status.activeDays} hari belajar aktif (tersimpan)`;
        ACTIVITY_NAMES.forEach(name => {
            const element = document.getElementById(`learning-activity-${name}`);
            if (!element) return;
            const done = status.flags[name];
            element.textContent = done ? '✓ Sudah dicoba' : '○ Belum dicoba';
            element.className = done ? 'text-xs font-semibold text-emerald-700' : 'text-xs text-slate-500';
        });
    }

    function refreshProfile() {
        const profile = document.getElementById('view-profil');
        if (!profile || profile.classList.contains('hidden')) return;
        renderStatus();
        if (typeof window.checkCertificateEligibility === 'function') window.checkCertificateEligibility();
    }

    function onProfileChanged() {
        activeIdentity = identity();
        lastTick = Date.now();
        lastInteraction = 0;
        remainingMs = 0;
        renderStatus();
    }

    function flush(now = Date.now()) {
        if (identity() !== activeIdentity) {
            onProfileChanged();
            return;
        }

        const visible = document.visibilityState !== 'hidden';
        const focused = typeof document.hasFocus !== 'function' || document.hasFocus();
        const elapsed = isStudentSession() && visible && focused && lastInteraction > 0
            ? Math.max(0, Math.min(now, lastInteraction + IDLE_LIMIT_MS) - lastTick)
            : 0;
        lastTick = now;
        if (elapsed <= 0) return;

        const millis = remainingMs + elapsed;
        const additionalSeconds = Math.floor(millis / 1000);
        remainingMs = millis % 1000;
        if (additionalSeconds <= 0) return;

        const seconds = Math.max(0, Number(localStorage.getItem('learning_active_seconds')) || 0);
        const days = readObject('learning_active_days');
        const today = currentDateKey();
        days[today] = (Number(days[today]) || 0) + additionalSeconds;

        localStorage.setItem('learning_active_seconds', String(seconds + additionalSeconds));
        localStorage.setItem('learning_active_days', JSON.stringify(days));
        persist();
        refreshProfile();
    }

    function recordInteraction() {
        const now = Date.now();
        flush(now); // Jangan menghitung jeda panjang sebelum interaksi baru.
        if (isStudentSession() && document.visibilityState !== 'hidden') {
            lastInteraction = now;
        }
    }

    function markActivity(name) {
        if (!ACTIVITY_NAMES.includes(name) || !isStudentSession()) return;
        flush();
        const flags = readObject('learning_activity_flags');
        if (flags[name] === true) return;
        flags[name] = true;
        localStorage.setItem('learning_activity_flags', JSON.stringify(flags));
        persist();
        if (window.SystemLog) window.SystemLog.record('aktivitas_arena', `Mencoba ${name}`);
        refreshProfile();
    }

    activeIdentity = identity();
    ['pointerdown', 'keydown', 'touchstart', 'scroll'].forEach(eventName => {
        document.addEventListener(eventName, recordInteraction, { passive: true, capture: true });
    });
    document.addEventListener('visibilitychange', () => {
        flush();
        if (document.visibilityState === 'hidden') lastInteraction = 0;
    });
    window.addEventListener('blur', () => { flush(); lastInteraction = 0; });
    window.addEventListener('pagehide', () => { flush(); persist(); });
    window.addEventListener('focus', () => { lastTick = Date.now(); });
    setInterval(() => flush(), SAVE_INTERVAL_MS);

    window.LearningProgress = { getStatus, renderStatus, markActivity, flush, onProfileChanged };
})();
