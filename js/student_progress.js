// Penyimpanan progres per siswa (per perangkat/browser).
// Kunci lama dipertahankan untuk kompatibilitas dengan modul yang sudah ada.
(function () {
    'use strict';

    const PREFIX = 'masteroffice_student_v1:';
    const PROGRESS_KEYS = [
        'student_score', 'completed_materi', 'login_streak',
        'last_login_date', 'last_attendance_date',
        'learning_active_seconds', 'learning_active_days', 'learning_activity_flags',
        'certificate_award_v1'
    ];
    const DEFAULTS = {
        student_score: '0',
        completed_materi: '[]',
        login_streak: '0',
        last_login_date: '',
        last_attendance_date: '',
        learning_active_seconds: '0',
        learning_active_days: '{}',
        learning_activity_flags: '{}',
        certificate_award_v1: ''
    };

    const identityKey = (name, className) => PREFIX + encodeURIComponent(
        `${className.trim().toLocaleLowerCase('id-ID')}|${name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('id-ID')}`
    );

    function readRecord(name, className) {
        const raw = localStorage.getItem(identityKey(name, className));
        if (!raw) return null;
        const record = JSON.parse(raw);
        if (!record || typeof record !== 'object' || !record.progress) {
            throw new Error('Data progres tersimpan tidak valid. Periksa cadangan sebelum mengganti siswa.');
        }
        return record;
    }

    function createPlayerId() {
        if (window.crypto && typeof window.crypto.randomUUID === 'function') {
            return 'player_' + window.crypto.randomUUID();
        }
        return 'player_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
    }

    function saveCurrent() {
        const name = localStorage.getItem('student_name');
        const className = localStorage.getItem('student_class');
        if (!name || !className) return;

        const old = readRecord(name, className);
        const progress = {};
        PROGRESS_KEYS.forEach(key => {
            progress[key] = localStorage.getItem(key) ?? DEFAULTS[key];
        });
        const playerId = old?.playerId || localStorage.getItem('office_player_id') || createPlayerId();
        const record = {
            name, className, playerId, progress,
            updatedAt: new Date().toISOString()
        };
        // Simpan satu snapshot utuh: tidak menghapus data siswa lain.
        localStorage.setItem(identityKey(name, className), JSON.stringify(record));
        localStorage.setItem('office_player_id', playerId);
        if (typeof window.updateDashboardStats === 'function') window.updateDashboardStats();
    }

    function switchTo(name, className) {
        name = String(name).trim().replace(/\s+/g, ' ');
        className = String(className).trim();
        if (!name || !className) throw new Error('Nama dan kelas wajib diisi.');

        const previousName = localStorage.getItem('student_name');
        const previousClass = localStorage.getItem('student_class');
        if (window.LearningProgress) window.LearningProgress.flush();
        if (previousName && previousClass) saveCurrent(); // Migrasi data versi lama terlebih dahulu.

        const record = readRecord(name, className) || {
            name, className, playerId: createPlayerId(), progress: { ...DEFAULTS }
        };
        // Siapkan snapshot akun tujuan sebelum mengganti profil yang aktif.
        localStorage.setItem(identityKey(name, className), JSON.stringify(record));
        PROGRESS_KEYS.forEach(key => {
            localStorage.setItem(key, record.progress[key] ?? DEFAULTS[key]);
        });
        localStorage.setItem('office_player_id', record.playerId);
        localStorage.setItem('student_name', name);
        localStorage.setItem('student_class', className);
        saveCurrent();
        if (window.LearningProgress) window.LearningProgress.onProfileChanged();
    }

    function listProfiles() {
        const profiles = [];
        for (let i = 0; i < localStorage.length; i++) {
            const key = localStorage.key(i);
            if (!key || !key.startsWith(PREFIX)) continue;
            try {
                const record = JSON.parse(localStorage.getItem(key));
                if (record?.name && record?.className && record?.progress) {
                    profiles.push({ name: record.name, className: record.className });
                }
            } catch (err) {
                console.warn('Satu profil siswa gagal dibaca:', err);
            }
        }
        return profiles.sort((a, b) => a.name.localeCompare(b.name, 'id'));
    }

    function initialize() {
        // Migrasi tanpa mereset progres versi sebelumnya.
        try { saveCurrent(); } catch (err) { console.error('Pencadangan progres gagal:', err); }
        window.addEventListener('pagehide', () => {
            try { saveCurrent(); } catch (err) { console.error('Penyimpanan progres gagal:', err); }
        });
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'hidden') {
                try { saveCurrent(); } catch (err) { console.error('Penyimpanan progres gagal:', err); }
            }
        });
    }

    window.StudentProgress = { initialize, saveCurrent, switchTo, listProfiles };
    initialize();
})();
