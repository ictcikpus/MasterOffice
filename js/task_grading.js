// Pemeriksaan tugas guru: data dibaca hanya untuk kelas yang dipilih.
// Nilai dan komentar disimpan terpisah dari pengumpulan asli dan progres siswa.
(function () {
    'use strict';

    const PAGE_SIZE = 25;
    const TIMEOUT_MS = 12000;
    const DIRECTORY_PATH = 'student_directory_v1';
    const REVIEWS_PATH = 'task_reviews_v1';
    const state = {
        className: '', submissions: {}, directory: {}, attendance: {}, reviews: {},
        submissionsReady: false, reviewsReady: false, directoryReady: false, attendanceReady: false,
        loading: false, errors: [], page: 1, request: 0, current: null,
        studentIdentity: '', studentReviews: {}, studentRef: null, studentCallback: null,
        registeredIdentity: ''
    };

    const el = id => document.getElementById(id);
    const clean = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
    const isTeacher = () => sessionStorage.getItem('is_teacher') === 'true';
    const encodeName = name => encodeURIComponent(String(name).trim()).replace(/\./g, '%2E');
    const tasks = () => typeof window.getMasterOfficeTasks === 'function' ? window.getMasterOfficeTasks() : [];
    const studentIdentity = () => `${localStorage.getItem('student_class') || ''}|${localStorage.getItem('student_name') || ''}`;

    function safeLink(link) {
        try {
            const url = new URL(String(link || ''));
            return url.protocol === 'https:' || url.protocol === 'http:' ? clean(url.href) : '';
        } catch (_) { return ''; }
    }

    function formatTime(timestamp) {
        const value = Number(timestamp);
        if (!Number.isFinite(value) || value <= 0) return 'Tanggal tidak tersedia';
        return new Date(value).toLocaleString('id-ID', {
            timeZone: 'Asia/Jakarta', day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        }) + ' WIB';
    }

    function registerStudent() {
        if (sessionStorage.getItem('is_student') !== 'true' || isTeacher() || typeof db === 'undefined') return;
        const name = (localStorage.getItem('student_name') || '').trim();
        const className = (localStorage.getItem('student_class') || '').trim();
        if (!name || !className) return;
        const identity = `${className}|${name}`;
        if (state.registeredIdentity === identity) return;
        state.registeredIdentity = identity;
        // Satu penulisan ringan per sesi. Jika gagal, pengumpulan & belajar tetap normal.
        db.ref(`${DIRECTORY_PATH}/${className}/${encodeName(name)}`).update({
            name, className, lastSeen: firebase.database.ServerValue.TIMESTAMP
        }).catch(error => {
            state.registeredIdentity = '';
            console.warn('Daftar siswa belum tersinkron:', error);
        });
    }

    function getReview(name, taskId) {
        return state.reviews[encodeName(name)]?.[taskId] || null;
    }

    function reviewStatus(submission, review) {
        if (!submission || !submission.link) return 'belum';
        if (!review || !['dinilai', 'revisi'].includes(review.status)) return 'menunggu';
        if (Number(submission.timestamp || 0) > Number(review.submissionTimestamp || 0)) return 'ulang';
        return review.status;
    }

    const statuses = {
        belum: ['Belum mengumpulkan', 'bg-slate-100 text-slate-600'],
        menunggu: ['Menunggu penilaian', 'bg-amber-100 text-amber-700'],
        ulang: ['Periksa ulang', 'bg-orange-100 text-orange-700'],
        revisi: ['Perlu revisi', 'bg-rose-100 text-rose-700'],
        dinilai: ['Sudah dinilai', 'bg-emerald-100 text-emerald-700']
    };

    function badge(status) {
        const [label, color] = statuses[status] || statuses.menunggu;
        return `<span class="inline-flex px-2.5 py-1 rounded-full text-xs font-semibold ${color}">${label}</span>`;
    }

    function getNames() {
        const names = new Map();
        const add = value => {
            const name = String(value || '').trim();
            if (name && !names.has(name.toLocaleLowerCase('id-ID'))) {
                names.set(name.toLocaleLowerCase('id-ID'), name);
            }
        };
        Object.keys(state.submissions || {}).forEach(add);
        Object.values(state.directory || {}).forEach(entry => add(entry?.name));
        Object.keys(state.attendance || {}).forEach(add);
        return [...names.values()].sort((a, b) => a.localeCompare(b, 'id-ID'));
    }

    function rows() {
        const all = [];
        getNames().forEach(name => tasks().forEach(task => {
            const submission = state.submissions[name]?.[task.id] || null;
            const review = getReview(name, task.id);
            all.push({ name, task, submission, review, status: reviewStatus(submission, review) });
        }));
        return all;
    }

    function filteredRows() {
        const keyword = (el('grading-search')?.value || '').trim().toLocaleLowerCase('id-ID');
        const taskFilter = el('grading-task')?.value || 'all';
        const statusFilter = el('grading-status')?.value || 'all';
        return rows().filter(row =>
            (!keyword || row.name.toLocaleLowerCase('id-ID').includes(keyword)) &&
            (taskFilter === 'all' || row.task.id === taskFilter) &&
            (statusFilter === 'all' || row.status === statusFilter)
        );
    }

    function updateTaskOptions() {
        const select = el('grading-task');
        if (!select) return;
        const selected = select.value || 'all';
        select.innerHTML = '<option value="all">Semua tugas</option>' + tasks().map(task =>
            `<option value="${clean(task.id)}">${clean(task.title || 'Tanpa judul')}</option>`
        ).join('');
        select.value = tasks().some(task => task.id === selected) ? selected : 'all';
    }

    function render() {
        const body = el('grading-list');
        const info = el('grading-status-text');
        if (!body) return;

        if (!state.className) {
            body.innerHTML = '<tr><td colspan="7" class="p-10 text-center text-slate-500">Pilih kelas untuk menampilkan tugas dan daftar siswa.</td></tr>';
            if (info) info.textContent = 'Pilih kelas terlebih dahulu.';
            return;
        }
        if (state.loading) {
            body.innerHTML = '<tr><td colspan="7" class="p-10 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memuat data kelas…</td></tr>';
            if (info) info.textContent = 'Memeriksa pengumpulan dan nilai di latar belakang…';
            return;
        }
        if (!state.submissionsReady) {
            body.innerHTML = '<tr><td colspan="7" class="p-8 text-center text-rose-700">Data pengumpulan belum berhasil dimuat. Tekan Muat Ulang.</td></tr>';
            if (info) info.textContent = state.errors.join(' · ');
            return;
        }

        const allRows = rows();
        const checked = allRows.filter(row => row.status === 'dinilai').length;
        const submitted = allRows.filter(row => row.status !== 'belum').length;
        const pending = allRows.filter(row => ['menunggu', 'ulang', 'revisi'].includes(row.status)).length;
        const metrics = el('grading-metrics');
        if (metrics) metrics.innerHTML = [
            ['Siswa', getNames().length, 'text-sky-700'],
            ['Terkumpul', submitted, 'text-emerald-700'],
            ['Sudah dinilai', checked, 'text-violet-700'],
            ['Perlu diperiksa', pending, 'text-amber-700']
        ].map(([label, value, color]) => `<div class="rounded-xl bg-slate-50 border border-slate-100 p-3"><p class="text-xs text-slate-500">${label}</p><strong class="text-xl ${color}">${value}</strong></div>`).join('');

        const filtered = filteredRows();
        const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
        state.page = Math.min(pages, Math.max(1, state.page));
        const start = (state.page - 1) * PAGE_SIZE;
        const currentRows = filtered.slice(start, start + PAGE_SIZE);
        if (info) info.textContent = `${getNames().length} siswa · ${filtered.length} baris cocok · Halaman ${state.page}/${pages}` +
            (!state.reviewsReady && !state.errors.includes('Gagal memuat nilai') ? ' · Menunggu data nilai…' : '') +
            (!state.directoryReady && !state.errors.includes('Gagal memuat daftar siswa') ? ' · Melengkapi daftar siswa…' : '') +
            (state.errors.length ? ` · ${state.errors.join('; ')}` : '');

        body.innerHTML = currentRows.map(row => {
            const url = safeLink(row.submission?.link);
            const grade = row.review && row.review.score !== null && row.review.score !== undefined
                ? `${Number(row.review.score)}` : '—';
            return `<tr class="hover:bg-slate-50 text-sm">
                <td class="p-3 border-b border-slate-100 font-semibold text-slate-800">${clean(row.name)}</td>
                <td class="p-3 border-b border-slate-100 text-slate-700">${clean(row.task.title || 'Tanpa judul')}</td>
                <td class="p-3 border-b border-slate-100 text-xs text-slate-500 whitespace-nowrap">${row.submission ? clean(formatTime(row.submission.timestamp)) : '—'}</td>
                <td class="p-3 border-b border-slate-100">${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer" class="text-sky-700 font-semibold underline">Buka file</a>` : '—'}</td>
                <td class="p-3 border-b border-slate-100">${badge(row.status)}</td>
                <td class="p-3 border-b border-slate-100 font-bold">${clean(grade)}</td>
                <td class="p-3 border-b border-slate-100"><button type="button" data-grade-student="${clean(row.name)}" data-grade-task="${clean(row.task.id)}" ${!url || !state.reviewsReady ? 'disabled' : ''} class="px-3 py-2 text-xs font-semibold rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 disabled:opacity-40">${row.review ? 'Ubah nilai' : 'Periksa'}</button></td>
            </tr>`;
        }).join('') || '<tr><td colspan="7" class="p-8 text-center text-slate-500">Belum ada siswa atau tugas yang cocok. Tambahkan nama siswa jika belum muncul.</td></tr>';

        if (el('grading-page-prev')) el('grading-page-prev').disabled = state.page <= 1;
        if (el('grading-page-next')) el('grading-page-next').disabled = state.page >= pages;
    }

    function readWithTimeout(path) {
        return new Promise((resolve, reject) => {
            let settled = false;
            const timer = setTimeout(() => {
                if (!settled) { settled = true; reject(new Error('Waktu memuat melebihi 12 detik')); }
            }, TIMEOUT_MS);
            try {
                db.ref(path).once('value').then(snapshot => {
                    if (!settled) { settled = true; clearTimeout(timer); resolve(snapshot.val() || {}); }
                }, error => {
                    if (!settled) { settled = true; clearTimeout(timer); reject(error); }
                });
            } catch (error) {
                if (!settled) { settled = true; clearTimeout(timer); reject(error); }
            }
        });
    }

    async function loadClass() {
        if (!isTeacher()) return;
        const className = el('grading-class')?.value || '';
        state.className = className;
        const ticket = ++state.request;
        state.page = 1;
        state.submissions = {}; state.directory = {}; state.attendance = {}; state.reviews = {};
        state.submissionsReady = false; state.directoryReady = false; state.attendanceReady = false; state.reviewsReady = false;
        state.errors = [];
        state.loading = !!className;
        render();
        if (!className) return;

        const attendanceDate = typeof todayStrAttendance !== 'undefined'
            ? todayStrAttendance : new Date().toISOString().split('T')[0];
        const queries = [
            ['submissions', `submissions/${className}`],
            ['directory', `${DIRECTORY_PATH}/${className}`],
            ['reviews', `${REVIEWS_PATH}/${className}`],
            ['attendance', `attendance/${attendanceDate}/${className}`]
        ];
        // Masing-masing cabang disajikan begitu tersedia; daftar pengumpulan
        // tidak harus menunggu daftar siswa / nilai yang sedang lambat.
        await Promise.all(queries.map(async ([name, path]) => {
            try {
                const value = await readWithTimeout(path);
                if (ticket !== state.request || className !== state.className) return;
                state[name] = value && typeof value === 'object' ? value : {};
                state[name + 'Ready'] = true;
            } catch (error) {
                if (ticket !== state.request || className !== state.className) return;
                const label = name === 'submissions' ? 'pengumpulan' : name === 'reviews' ? 'nilai' :
                    name === 'directory' ? 'daftar siswa' : 'absensi hari ini';
                state.errors.push(`Gagal memuat ${label}`);
                console.warn('Pemeriksaan tugas:', label, error);
            }
            if (name === 'submissions') state.loading = false;
            render();
        }));
    }

    function openTeacher() {
        if (!isTeacher()) return;
        updateTaskOptions();
        if (state.className && el('grading-class')?.value !== state.className) {
            if (el('grading-class')) el('grading-class').value = state.className;
        }
        if (state.className && state.submissionsReady && state.reviewsReady) render();
        else if (state.className && !state.loading) loadClass();
        else render();
    }

    function closeTeacher() {
        // Jangan memulai query baru saat guru berpindah menu; hasil yang sudah ada boleh dicache.
    }

    function filterChanged() { state.page = 1; render(); }
    function changePage(delta) { state.page += delta; render(); }

    function selectTask(taskId) {
        updateTaskOptions();
        const select = el('grading-task');
        if (select && tasks().some(task => task.id === taskId)) select.value = taskId;
        filterChanged();
    }

    async function addStudent() {
        if (!isTeacher() || !state.className) return;
        if (!state.submissionsReady || !state.directoryReady) return alert('Tunggu data kelas selesai dimuat, lalu coba lagi.');
        const input = el('grading-new-student');
        const name = (input?.value || '').trim().replace(/\s+/g, ' ');
        if (!name) return alert('Masukkan nama siswa terlebih dahulu.');
        if (/[.#$\[\]/]/.test(name)) return alert('Nama tidak boleh berisi . # $ [ ] atau /.');
        const button = el('grading-add-student');
        if (button) button.disabled = true;
        try {
            await db.ref(`${DIRECTORY_PATH}/${state.className}/${encodeName(name)}`).update({
                name, className: state.className, addedBy: 'Guru', lastSeen: firebase.database.ServerValue.TIMESTAMP
            });
            state.directory[encodeName(name)] = { name, className: state.className };
            if (input) input.value = '';
            filterChanged();
        } catch (error) {
            alert('Nama belum berhasil disimpan di Firebase. Periksa koneksi atau izin akses.');
            console.error('Gagal menambah nama siswa:', error);
        } finally { if (button) button.disabled = false; }
    }

    function openReview(name, taskId) {
        if (!isTeacher() || !state.submissionsReady || !state.reviewsReady) return;
        const task = tasks().find(item => item.id === taskId);
        const submission = state.submissions[name]?.[taskId];
        if (!task || !submission?.link || !safeLink(submission.link)) return;
        state.current = { name, taskId, submission };
        const review = getReview(name, taskId);
        el('grading-modal-title').textContent = `Penilaian: ${name}`;
        el('grading-modal-task').textContent = `${state.className} · ${task.title || 'Tugas'}`;
        const fileLink = el('grading-modal-file');
        if (fileLink) fileLink.href = safeLink(submission.link);
        el('grading-score').value = review?.score ?? '';
        el('grading-decision').value = review?.status === 'revisi' ? 'revisi' : 'dinilai';
        el('grading-feedback').value = review?.feedback || '';
        el('grading-save').disabled = false;
        el('grading-save').textContent = 'Simpan Penilaian';
        el('grading-modal').classList.remove('hidden');
    }

    function closeReview() {
        state.current = null;
        const modal = el('grading-modal');
        if (modal) modal.classList.add('hidden');
    }

    async function saveReview() {
        if (!isTeacher() || !state.current || !state.className) return;
        const { name, taskId, submission } = state.current;
        const decision = el('grading-decision').value;
        const rawScore = String(el('grading-score').value).trim();
        const feedback = String(el('grading-feedback').value || '').trim().slice(0, 1500);
        if (!['dinilai', 'revisi'].includes(decision)) return alert('Status penilaian tidak valid.');
        if (decision === 'dinilai' && rawScore === '') return alert('Isi nilai 0–100 untuk tugas yang dinilai.');
        if (rawScore !== '' && (!/^\d+$/.test(rawScore) || Number(rawScore) > 100)) return alert('Nilai harus bilangan bulat 0–100.');
        if (decision === 'revisi' && !feedback) return alert('Tuliskan catatan perbaikan untuk siswa.');
        const button = el('grading-save');
        button.disabled = true;
        button.textContent = 'Menyimpan…';
        const record = {
            status: decision, score: rawScore === '' ? null : Number(rawScore),
            feedback, submissionTimestamp: Number(submission.timestamp) || 0,
            gradedAt: firebase.database.ServerValue.TIMESTAMP
        };
        try {
            await db.ref(`${REVIEWS_PATH}/${state.className}/${encodeName(name)}/${taskId}`).set(record);
            if (!state.reviews[encodeName(name)]) state.reviews[encodeName(name)] = {};
            state.reviews[encodeName(name)][taskId] = { ...record, gradedAt: Date.now() };
            if (window.SystemLog) window.SystemLog.record('tugas_dinilai', `Tugas ${taskId} · ${name}`);
            closeReview();
            render();
        } catch (error) {
            console.error('Gagal menyimpan penilaian:', error);
            alert('Penilaian belum tersimpan. Data tugas sebelumnya tetap aman. Coba kembali.');
        } finally {
            button.disabled = false;
            button.textContent = 'Simpan Penilaian';
        }
    }

    function exportCsv() {
        if (!isTeacher() || !state.submissionsReady || !state.className) return alert('Pilih kelas dan tunggu data dimuat.');
        if (!state.reviewsReady) return alert('Data nilai belum selesai dimuat. Coba muat ulang sebelum mengunduh rekap.');
        // Cegah formula spreadsheet disisipkan melalui nama siswa atau judul tugas.
        const csvField = value => {
            let v = String(value ?? '');
            if (/^[\s]*[=+\-@]/.test(v)) v = "'" + v;
            return `"${v.replace(/"/g, '""')}"`;
        };
        const headers = ['Kelas', 'Nama Siswa', 'Tugas', 'Tanggal Kumpul', 'Status', 'Nilai', 'Catatan', 'Link'];
        const content = [headers, ...filteredRows().map(row => [
            state.className, row.name, row.task.title, row.submission ? formatTime(row.submission.timestamp) : '',
            statuses[row.status][0], row.review?.score ?? '', row.review?.feedback || '', row.submission?.link || ''
        ])].map(row => row.map(csvField).join(',')).join('\r\n');
        const url = URL.createObjectURL(new Blob(['\uFEFF' + content], { type: 'text/csv;charset=utf-8' }));
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `Rekap-Penilaian-${state.className.replace(/[^a-zA-Z0-9-]/g, '-')}.csv`;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 500);
    }

    function renderStudentReview(taskId, submission) {
        if (!submission?.link || state.studentIdentity !== studentIdentity()) return '';
        const item = state.studentReviews?.[taskId];
        if (!item) return '';
        const status = reviewStatus(submission, item);
        const grade = item.score !== null && item.score !== undefined ? `<strong>Nilai: ${clean(item.score)}/100</strong>` : '';
        const feedback = item.feedback ? `<p class="text-sm mt-1 break-words">Catatan Guru: ${clean(item.feedback)}</p>` : '';
        return `<div class="rounded-lg border border-sky-100 bg-sky-50 px-4 py-3 mb-4 text-slate-700">
            <div class="flex items-center flex-wrap gap-2">${badge(status)} ${grade}</div>${feedback}
        </div>`;
    }

    function openStudent() {
        if (sessionStorage.getItem('is_student') !== 'true' || isTeacher()) return;
        const name = localStorage.getItem('student_name');
        const className = localStorage.getItem('student_class');
        if (!name || !className) return;
        const identity = studentIdentity();
        if (state.studentRef && state.studentIdentity === identity) return;
        closeStudent();
        state.studentIdentity = identity;
        state.studentRef = db.ref(`${REVIEWS_PATH}/${className}/${encodeName(name)}`);
        state.studentCallback = snapshot => {
            if (identity !== state.studentIdentity) return;
            state.studentReviews = snapshot.val() || {};
            if (typeof renderSiswaTugas === 'function') renderSiswaTugas();
        };
        state.studentRef.on('value', state.studentCallback, error => {
            console.warn('Nilai guru belum dapat ditampilkan:', error);
        });
    }

    function closeStudent() {
        if (state.studentRef && state.studentCallback) state.studentRef.off('value', state.studentCallback);
        state.studentRef = null;
        state.studentCallback = null;
        state.studentIdentity = '';
        state.studentReviews = {};
    }

    document.addEventListener('click', event => {
        const button = event.target.closest('[data-grade-student][data-grade-task]');
        if (button && !button.disabled) openReview(button.dataset.gradeStudent, button.dataset.gradeTask);
    });

    window.TaskGrading = {
        registerStudent, openTeacher, closeTeacher, loadClass, render, filterChanged, selectTask,
        changePage, addStudent, openReview, closeReview, saveReview, exportCsv,
        openStudent, closeStudent, renderStudentReview,
        onTasksChanged() { updateTaskOptions(); if (state.className && !state.loading) render(); }
    };
})();
