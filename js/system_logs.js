// Riwayat kegiatan penting: hanya 100 entri terbaru di Firebase.
// Dipisahkan dari data siswa agar pembatasan log tidak menyentuh progres lama.
(function () {
    'use strict';

    const PATH = 'system_logs_v1';
    const MAX_ENTRIES = 100;
    const LABELS = {
        guru_masuk: 'Login guru',
        modul_selesai: 'Modul selesai',
        aktivitas_arena: 'Arena latihan',
        tugas_dikumpulkan: 'Tugas dikumpulkan',
        absensi_tercatat: 'Absensi siswa',
        tugas_dibuat: 'Tugas dibuat',
        tugas_diperbarui: 'Tugas diperbarui',
        tugas_dihapus: 'Tugas dihapus',
        tugas_dinilai: 'Tugas dinilai',
        sertifikat_diraih: 'Sertifikat diperoleh'
    };

    let entries = [];
    let subscription = null;
    let onValue = null;
    let requestError = '';

    function database() {
        return typeof db !== 'undefined' && db && typeof db.ref === 'function' ? db : null;
    }

    function safe(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[char]));
    }

    function normalize(value) {
        const list = Array.isArray(value) ? value : (value && typeof value === 'object' ? Object.values(value) : []);
        return list.filter(item => item && typeof item === 'object' && Number.isFinite(Number(item.at)))
            .sort((a, b) => Number(a.at) - Number(b.at));
    }

    // Transaksi atomik: saat banyak siswa mencatat kegiatan bersamaan, penambahan
    // dan pemangkasan dijalankan sebagai satu operasi, bukan read lalu delete.
    function record(type, detail = '') {
        const connection = database();
        if (!connection || !Object.prototype.hasOwnProperty.call(LABELS, type)) return Promise.resolve(false);

        const isTeacher = sessionStorage.getItem('is_teacher') === 'true';
        const event = {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 11)}`,
            type,
            detail: String(detail).slice(0, 140),
            actor: isTeacher ? 'Guru' : (localStorage.getItem('student_name') || 'Siswa').slice(0, 90),
            className: isTeacher ? '' : (localStorage.getItem('student_class') || '').slice(0, 50),
            at: Date.now()
        };

        try {
            return connection.ref(PATH).transaction(current => {
                const updated = normalize(current);
                if (!updated.some(item => item.id === event.id)) updated.push(event);
                return updated.slice(-MAX_ENTRIES);
            }, undefined, false).then(result => Boolean(result && result.committed)).catch(error => {
                // Log tidak boleh mengganggu proses belajar, pengumpulan tugas, atau absensi.
                console.warn('Log sistem belum tersimpan:', error);
                return false;
            });
        } catch (error) {
            console.warn('Log sistem belum tersimpan:', error);
            return Promise.resolve(false);
        }
    }

    function render() {
        const list = document.getElementById('system-log-list');
        const status = document.getElementById('system-log-status');
        if (!list) return;

        const type = document.getElementById('system-log-filter')?.value || 'all';
        const search = (document.getElementById('system-log-search')?.value || '').toLowerCase().trim();
        const matches = entries.slice(-MAX_ENTRIES).reverse().filter(item => {
            if (type !== 'all' && item.type !== type) return false;
            return !search || [item.actor, item.className, item.detail, LABELS[item.type] || item.type]
                .some(value => String(value || '').toLowerCase().includes(search));
        });

        if (status) status.textContent = requestError || `${entries.length} dari maksimal ${MAX_ENTRIES} log tersimpan · ${matches.length} ditampilkan`;

        if (!matches.length) {
            list.innerHTML = `<div class="text-center text-sm text-slate-500 p-8">${
                requestError ? 'Gagal mengambil log. Periksa koneksi atau izin Firebase, lalu coba lagi.' :
                entries.length ? 'Tidak ada log yang cocok dengan filter.' : 'Belum ada aktivitas yang tercatat.'
            }</div>`;
            return;
        }

        list.innerHTML = matches.map(item => {
            const date = new Date(Number(item.at)).toLocaleString('id-ID', {
                timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
            const category = LABELS[item.type] || 'Aktivitas';
            return `<article class="flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-4 p-4 border-b border-slate-100 last:border-0">
                <div class="text-xs text-slate-500 sm:w-36 shrink-0">${safe(date)} WIB</div>
                <div class="min-w-0 flex-1">
                    <div class="font-semibold text-slate-800 text-sm">${safe(category)}</div>
                    <div class="text-xs text-slate-600 mt-1 break-words">${safe(item.actor)}${item.className ? ` · ${safe(item.className)}` : ''}${item.detail ? ` — ${safe(item.detail)}` : ''}</div>
                </div>
            </article>`;
        }).join('');
    }

    function open() {
        const view = document.getElementById('view-guru-log');
        if (sessionStorage.getItem('is_teacher') !== 'true' || !view || view.classList.contains('hidden')) return;
        if (subscription) { render(); return; }
        const connection = database();
        if (!connection) {
            requestError = 'Koneksi database belum tersedia.';
            render();
            return;
        }
        requestError = '';
        const status = document.getElementById('system-log-status');
        if (status) status.textContent = 'Memuat log sistem…';
        subscription = connection.ref(PATH);
        onValue = snapshot => {
            entries = normalize(snapshot.val()).slice(-MAX_ENTRIES);
            requestError = '';
            render();
        };
        subscription.on('value', onValue, error => {
            requestError = `Gagal memuat log: ${error?.message || 'akses Firebase ditolak'}`;
            render();
        });
    }

    function close() {
        if (subscription && onValue) subscription.off('value', onValue);
        subscription = null;
        onValue = null;
    }

    function refresh() {
        close();
        open();
    }

    window.SystemLog = { record, open, close, refresh, render };
})();
