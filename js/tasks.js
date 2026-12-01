// ==========================================
// TASKS SYSTEM (TEXT FORMATTING FIX)
// ==========================================

const GAS_URL = "https://script.google.com/macros/s/AKfycbxu2pRUrXHIex2xABFFANCxvrhWHialnwst3e3VPHZBl9arG8WAWRmcj_U_eFAGWOEZCA/exec";
const FOLDER_ID = "1_K4XXQc4umLJPpKmnpwEUcIGX9ed7m6e"; 

let allTasks = [];
let allSubmissionsData = {}; 
let currentSelectedTaskId = null; 
let currentViewingTaskId = null; 
let currentEditTaskId = null;
let submissionsListenerStarted = false;
let submissionsLoaded = false;
let submissionsScope = '';
let submissionsRef = null;
let submissionsCallback = null;
let tasksLoaded = false;
let taskLoadError = '';
let submissionLoadError = '';
let submissionsTimeout = null;
let taskRetryTimeout = null;
const CERT_DATA_TIMEOUT_MS = 12000;
let taskRenderScheduled = false;
let submissionCountsByTask = Object.create(null);

const todayStrTasks = new Date().toISOString().split('T')[0];

// Fungsi membersihkan teks (Tetap dipertahankan untuk Preview Guru)
function cleanText(html) {
    if (!html) return "";
    let tempDiv = document.createElement("div");
    tempDiv.innerHTML = html;
    return tempDiv.textContent || tempDiv.innerText || "";
}

// 🔥 FUNGSI BARU: Merapikan teks Tugas Siswa (Rata Kiri, Jarak Pas)
function formatTaskDesc(html) {
    if (!html) return "Tidak ada instruksi.";
    let tempDiv = document.createElement("div");
    tempDiv.innerHTML = html;

    // Hapus script berbahaya
    tempDiv.querySelectorAll('script, style, iframe, object, embed').forEach(el => el.remove());
    
    // Paksa teks rata kiri dan beri jarak baris yang nyaman
    tempDiv.style.textAlign = 'left';
    tempDiv.style.lineHeight = '1.6';

    // Beri jarak antar paragraf
    tempDiv.querySelectorAll('p').forEach(p => {
        p.style.marginBottom = '12px';
    });

    // Beri jarak dan format daftar (poin-poin / angka)
    tempDiv.querySelectorAll('ul, ol').forEach(list => {
        list.style.paddingLeft = '20px';
        list.style.marginBottom = '12px';
        list.style.textAlign = 'left';
        if (list.tagName.toLowerCase() === 'ul') list.style.listStyleType = 'disc';
        if (list.tagName.toLowerCase() === 'ol') list.style.listStyleType = 'decimal';
    });

    tempDiv.querySelectorAll('li').forEach(li => {
        li.style.marginBottom = '4px';
    });

    return tempDiv.innerHTML;
}


// 1. INISIALISASI
document.addEventListener("DOMContentLoaded", () => {
    listenToFirebaseData();
    
    document.body.addEventListener('click', function(e) {
        if (e.target.closest('.btn-edit-guru')) window.editTugas(e.target.closest('.btn-edit-guru').dataset.id);
        if (e.target.closest('.btn-hapus-guru')) window.hapusTugas(e.target.closest('.btn-hapus-guru').dataset.id);
        if (e.target.closest('.btn-rekap-guru')) {
            const btn = e.target.closest('.btn-rekap-guru');
            window.openLihatPengumpulan(btn.dataset.id, btn.dataset.title);
        }
        if (e.target.closest('.btn-nilai-guru')) {
            const btn = e.target.closest('.btn-nilai-guru');
            if (typeof navigate === 'function') navigate('guru-penilaian');
            if (window.TaskGrading) window.TaskGrading.selectTask(btn.dataset.id);
        }
        if (e.target.closest('.btn-kumpul-siswa')) {
            const btn = e.target.closest('.btn-kumpul-siswa');
            window.openKumpulTugasModal(btn.dataset.id, btn.dataset.title, btn.dataset.link || '');
        }
    });
});

function listenToFirebaseData() {
    console.log("⏳ Menarik data Tugas...");
    const taskTimeout = setTimeout(() => {
        if (!tasksLoaded) {
            taskLoadError = 'Data daftar tugas belum diterima. Periksa koneksi dan coba lagi.';
            updateCertificateSources();
        }
    }, CERT_DATA_TIMEOUT_MS);
    function onTasksValue(snap) {
        clearTimeout(taskTimeout);
        clearTimeout(taskRetryTimeout);
        tasksLoaded = true;
        taskLoadError = '';
        allTasks = [];
        snap.forEach(child => {
            allTasks.push({ id: child.key, ...child.val() });
        });
        allTasks.reverse(); 
        
        console.log(`✅ Berhasil menarik ${allTasks.length} Tugas dari Firebase.`);
        if (window.TaskGrading) window.TaskGrading.onTasksChanged();
        
        try {
            const statTugas = document.getElementById('stat-tugas');
            if(statTugas) statTugas.innerText = allTasks.length;
        } catch (e) {}

        forceRender();
    }
    function onTasksError(error) {
        clearTimeout(taskTimeout);
        clearTimeout(taskRetryTimeout);
        taskLoadError = 'Gagal membaca daftar tugas dari Firebase. Periksa izin akses atau koneksi.';
        console.error('❌ Error Firebase Tasks:', error);
        forceRender();
    }
    db.ref('tasks').on('value', onTasksValue, onTasksError);
    window.retryMasterOfficeTaskData = function() {
        if (tasksLoaded && !taskLoadError) return Promise.resolve();
        taskLoadError = '';
        forceRender();
        clearTimeout(taskRetryTimeout);
        let settled = false;
        taskRetryTimeout = setTimeout(() => {
            if (settled) return;
            taskLoadError = 'Percobaan mengambil daftar tugas terlalu lama. Coba lagi.';
            forceRender();
        }, CERT_DATA_TIMEOUT_MS);
        return db.ref('tasks').once('value')
            .then(snap => { settled = true; onTasksValue(snap); })
            .catch(error => { settled = true; onTasksError(error); });
    };

}

function getSubmissionsScope() {
    if (typeof sessionStorage !== 'undefined' &&
        sessionStorage.getItem('is_student') === 'true' &&
        sessionStorage.getItem('is_teacher') !== 'true') {
        const studentName = localStorage.getItem('student_name');
        const studentClass = localStorage.getItem('student_class');
        if (!studentName || !studentClass) return '';
        return `submissions/${studentClass}/${studentName}`;
    }
    return 'submissions';
}

function handleSubmissionsSnapshot(snap, scope = submissionsScope) {
        if (scope !== submissionsScope) return;
        clearTimeout(submissionsTimeout);
        submissionLoadError = '';
        if (scope === 'submissions') {
            allSubmissionsData = snap.val() || {};
        } else {
            const studentName = localStorage.getItem('student_name');
            const studentClass = localStorage.getItem('student_class');
            allSubmissionsData = { [studentClass]: { [studentName]: snap.val() || {} } };
        }
        submissionsLoaded = true;
        submissionCountsByTask = Object.create(null);
        // Rekap keseluruhan hanya dibutuhkan guru; siswa membaca cabangnya sendiri.
        if (scope === 'submissions') Object.values(allSubmissionsData).forEach(classSubmissions => {
            Object.values(classSubmissions || {}).forEach(studentSubmissions => {
                Object.keys(studentSubmissions || {}).forEach(taskId => {
                    if (studentSubmissions[taskId]) {
                        submissionCountsByTask[taskId] = (submissionCountsByTask[taskId] || 0) + 1;
                    }
                });
            });
        });
        forceRender();
}

function handleSubmissionsError(error, scope = submissionsScope) {
    if (scope !== submissionsScope) return;
    clearTimeout(submissionsTimeout);
    submissionLoadError = 'Gagal membaca pengumpulan tugas dari Firebase. Periksa izin akses atau koneksi.';
    console.error('Gagal memuat pengumpulan tugas:', error);
    forceRender();
}

function watchSubmissionTimeout(force = false) {
    clearTimeout(submissionsTimeout);
    submissionsTimeout = setTimeout(() => {
        if (force || !submissionsLoaded) {
            submissionLoadError = 'Data pengumpulan belum diterima. Periksa koneksi lalu coba lagi.';
            forceRender();
        }
    }, CERT_DATA_TIMEOUT_MS);
}

window.ensureSubmissionsListener = function(retry = false) {
    const scope = getSubmissionsScope();
    if (!scope) return;
    if (scope !== submissionsScope) {
        if (submissionsRef && submissionsCallback && typeof submissionsRef.off === 'function') {
            submissionsRef.off('value', submissionsCallback);
        }
        clearTimeout(submissionsTimeout);
        submissionsScope = scope;
        submissionsRef = null;
        submissionsCallback = null;
        submissionsListenerStarted = false;
        submissionsLoaded = false;
        submissionLoadError = '';
        allSubmissionsData = {};
        submissionCountsByTask = Object.create(null);
        forceRender();
    }
    if (submissionsLoaded && !submissionLoadError) return;
    if (submissionsListenerStarted) {
        if (!retry) return;
        submissionLoadError = '';
        forceRender();
        watchSubmissionTimeout(true);
        db.ref(scope).once('value')
            .then(snap => handleSubmissionsSnapshot(snap, scope))
            .catch(error => handleSubmissionsError(error, scope));
        return;
    }
    submissionsListenerStarted = true;
    submissionLoadError = '';
    forceRender();
    watchSubmissionTimeout();
    try {
        submissionsRef = db.ref(scope);
        submissionsCallback = snap => handleSubmissionsSnapshot(snap, scope);
        submissionsRef.on('value', submissionsCallback, error => {
            if (scope !== submissionsScope) return;
            submissionsListenerStarted = false;
            handleSubmissionsError(error, scope);
        });
    } catch (error) {
        submissionsListenerStarted = false;
        handleSubmissionsError(error, scope);
    }
};

function updateCertificateSources() {
    if (typeof window.setCertificateSources === 'function') {
        window.setCertificateSources(allTasks, allSubmissionsData, submissionsLoaded, {
            tasksLoaded,
            error: taskLoadError || submissionLoadError
        });
    }
}

function forceRender() {
    updateCertificateSources();
    if (taskRenderScheduled) return;
    taskRenderScheduled = true;
    requestAnimationFrame(() => {
        taskRenderScheduled = false;
        const teacherView = document.getElementById('view-guru-tugas');
        const studentView = document.getElementById('view-tugas');
        if (teacherView && !teacherView.classList.contains('hidden')) window.renderGuruTugasList();
        if (studentView && !studentView.classList.contains('hidden')) renderSiswaTugas();
    });
}

// ==========================================
// 2. FUNGSI GURU (TAMPILAN KARTU)
// ==========================================
window.renderGuruTugasList = function() {
    const container = document.getElementById('guru-tugas-list');
    if(!container) return;
    
    if (allTasks.length === 0) {
        container.innerHTML = `<div class="col-span-full p-8 text-center bg-rose-50 text-rose-600 border border-rose-200 rounded-lg">
            <i class="fa-solid fa-triangle-exclamation text-3xl mb-3 block"></i>
            <span class="font-bold text-lg">Daftar Tugas Kosong!</span>
        </div>`;
        return;
    }

    let cardsHTML = [];

    allTasks.forEach((t, index) => {
        try {
            const taskId = t.id || "unknown";
            const title = cleanText(t.title || "Tanpa Judul");
            const deadline = cleanText(t.deadline || "-");
            let desc = cleanText(t.desc || "");
            if(desc.length > 100) desc = desc.substring(0, 100) + "...";

            const submittedCount = submissionCountsByTask[taskId] || 0;

            let cardHTML = `
                <div class="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between relative">
                    <div>
                        <div class="flex justify-between items-start mb-2">
                            <h3 class="font-bold text-lg text-slate-800 leading-tight pr-2">${title}</h3>
                            <span class="bg-rose-100 text-rose-600 text-[10px] font-bold px-2 py-1 rounded whitespace-nowrap"><i class="fa-regular fa-clock"></i> ${deadline}</span>
                        </div>
                        <p class="text-sm text-slate-500 mt-2">${desc}</p>
                    </div>
                    <div class="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                        <div class="text-sm font-bold text-emerald-600">
                            <i class="fa-solid fa-users mr-1"></i> ${submissionsLoaded ? `${submittedCount} Kumpul` : 'Memuat pengumpulan...'}
                        </div>
                        <div class="flex flex-wrap gap-2">
                            <button data-id="${taskId}" class="btn-edit-guru bg-amber-100 text-amber-600 hover:bg-amber-500 hover:text-white p-2 rounded-lg transition" title="Edit"><i class="fa-solid fa-pen"></i></button>
                            <button data-id="${taskId}" class="btn-hapus-guru bg-rose-100 text-rose-600 hover:bg-rose-600 hover:text-white p-2 rounded-lg transition" title="Hapus"><i class="fa-solid fa-trash"></i></button>
                            <button data-id="${taskId}" data-title="${title}" class="btn-rekap-guru bg-sky-100 text-sky-600 hover:bg-sky-600 hover:text-white px-3 py-2 rounded-lg text-xs font-bold transition">Rekap <i class="fa-solid fa-arrow-right ml-1"></i></button>
                            <button data-id="${taskId}" class="btn-nilai-guru bg-violet-100 text-violet-700 hover:bg-violet-600 hover:text-white px-3 py-2 rounded-lg text-xs font-bold transition"><i class="fa-solid fa-clipboard-check mr-1"></i>Nilai</button>
                        </div>
                    </div>
                </div>
            `;

            cardsHTML.push(cardHTML); 
            
        } catch (err) {
            console.error(`❌ Gagal render tugas guru ke-${index + 1}:`, err);
        }
    });

    container.innerHTML = cardsHTML.join('');
};

// ==========================================
// 3. FUNGSI SISWA (TAMPILAN DENGAN TEKS RAPI)
// ==========================================
function renderSiswaTugas() {
    const container = document.getElementById('siswa-tugas-list');
    if(!container) return;

    if (!tasksLoaded) {
        container.innerHTML = taskLoadError
            ? `<div class="rounded-xl bg-rose-50 border border-rose-200 p-6 text-center text-sm text-rose-700">
                <p class="mb-3">${taskLoadError}</p>
                <button onclick="window.retryMasterOfficeTaskData()" class="rounded-lg bg-rose-600 text-white px-4 py-2 font-bold">Coba Lagi</button>
               </div>`
            : '<div class="rounded-xl bg-white p-6 text-center text-sm text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memuat daftar tugas...</div>';
        return;
    }
    
    const studentName = localStorage.getItem("student_name");
    const studentClass = localStorage.getItem("student_class");

    if (!studentName || !studentClass) {
        container.innerHTML = '<p class="rounded-xl bg-amber-50 p-5 text-center text-amber-700">Lengkapi profil siswa untuk melihat tugas.</p>';
        return;
    }

    if (allTasks.length === 0) {
        container.innerHTML = `<div class="text-center p-8 bg-white rounded-2xl border border-slate-200"><i class="fa-solid fa-folder-open text-4xl text-slate-300 mb-3"></i><p class="text-slate-500 font-bold">Belum ada tugas dari Guru.</p></div>`;
        return;
    }

    const mySubmissions = allSubmissionsData[studentClass]?.[studentName] || {};
    let cardsHTML = [];
    if (taskLoadError) {
        cardsHTML.push(`<div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p class="mb-2">Daftar tugas terakhir tetap ditampilkan. ${taskLoadError}</p>
            <button onclick="window.retryMasterOfficeTaskData()" class="font-bold underline">Perbarui Daftar Tugas</button>
        </div>`);
    }
    // Deskripsi tugas tidak perlu menunggu seluruh riwayat pengumpulan.
    if (submissionLoadError) {
        cardsHTML.push(`<div class="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p class="mb-2">${submissionLoadError} Daftar tugas tetap bisa dibaca. Status yang pernah dimuat mungkin sudah berubah.</p>
            <button onclick="window.ensureSubmissionsListener(true)" class="font-bold underline">Coba Lagi Periksa Pengumpulan</button>
        </div>`);
    } else if (!submissionsLoaded) {
        cardsHTML.push('<p class="rounded-xl bg-sky-50 border border-sky-100 p-3 text-xs text-sky-700"><i class="fa-solid fa-spinner fa-spin mr-2"></i>Memeriksa status pengumpulan Anda di latar belakang. Daftar tugas sudah dapat dibaca.</p>');
    }

    allTasks.forEach((t, index) => {
        try {
            const taskId = t.id || "unknown";
            const title = cleanText(t.title || "Tanpa Judul");
            const deadline = cleanText(t.deadline || "-");
            
            // 🔥 MENGGUNAKAN FUNGSI FORMAT BARU
            const desc = formatTaskDesc(t.desc);
            
            const isSubmitted = mySubmissions[taskId];
            const reviewBadge = window.TaskGrading ? window.TaskGrading.renderStudentReview(taskId, isSubmitted) : '';
            let statusHtml = "";

            if (isSubmitted && typeof isSubmitted === 'object') {
                const submittedLink = isSubmitted.link || "";
                statusHtml = `
                    <div class="flex flex-wrap items-center justify-end gap-2">
                        <span class="bg-emerald-100 text-emerald-700 px-3 py-1 rounded-lg text-xs font-bold"><i class="fa-solid fa-check-circle mr-1"></i> Sudah Dikumpulkan</span>
                        <button data-id="${taskId}" data-title="${title}" data-link="${submittedLink}" class="btn-kumpul-siswa bg-amber-100 text-amber-700 hover:bg-amber-500 hover:text-white px-4 py-2 rounded-lg text-xs font-bold shadow-sm transition">
                            <i class="fa-solid fa-pen mr-1"></i> Edit Tugas
                        </button>
                    </div>
                `;
            } else {
                statusHtml = `
                    <div class="flex flex-wrap items-center justify-end gap-2">
                        ${!submissionsLoaded ? '<span class="text-xs text-amber-700">Status pengumpulan belum terverifikasi</span>' : ''}
                        <button data-id="${taskId}" data-title="${title}" class="btn-kumpul-siswa bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow-md transition">
                            <i class="fa-solid fa-paper-plane mr-1"></i> ${submissionsLoaded ? 'Kumpulkan Tugas' : 'Buka Pengumpulan'}
                        </button>
                    </div>
                `;
            }

            // 🔥 PENYESUAIAN KELAS CSS PADA DIV DESC
            let cardHTML = `
                <div class="bg-white rounded-2xl border border-slate-200 p-5 md:p-6 shadow-sm mb-4 overflow-hidden">
                    <div class="flex flex-col md:flex-row justify-between items-start md:items-center mb-4 gap-2 border-b border-slate-100 pb-3">
                        <h3 class="font-bold text-xl text-slate-800 pr-2">${title}</h3>
                        <span class="bg-rose-100 text-rose-600 text-xs font-bold px-3 py-1.5 rounded-lg whitespace-nowrap"><i class="fa-regular fa-clock mr-1"></i> Tenggat: ${deadline}</span>
                    </div>
                    
                    <!-- Teks deskripsi diubah menjadi text-left dan ukuran nyaman -->
                    <div class="text-slate-700 text-sm md:text-base leading-relaxed text-left mb-5 overflow-hidden">${desc}</div>
                    
                    ${reviewBadge}
                    <div class="flex justify-end">${statusHtml}</div>
                </div>
            `;
            
            cardsHTML.push(cardHTML);

        } catch (err) {
            console.error(`❌ Gagal render tugas siswa ke-${index + 1}:`, err);
        }
    });

    container.innerHTML = cardsHTML.join('');
}

// ==========================================
// 4. FUNGSI LAINNYA (Modal, Edit, Hapus, Kumpul)
// ==========================================
window.initTeacherTasks = function() {
    const view = document.getElementById('view-guru-tugas');
    if (view && !view.classList.contains('hidden')) {
        window.ensureSubmissionsListener();
        forceRender();
    }
};

// Penilaian mengambil daftar tugas yang sudah ditarik, tanpa query Firebase kedua.
window.getMasterOfficeTasks = function() { return allTasks.slice(); };

window.openBuatTugasModal = function() {
    currentEditTaskId = null;
    document.getElementById('modal-tugas-title').innerText = "Buat Tugas Baru";
    document.getElementById('tugas-title').value = '';
    document.getElementById('tugas-desc').value = '';
    document.getElementById('tugas-deadline').value = '';
    document.getElementById('modal-buat-tugas').classList.remove('hidden'); 
};

window.closeBuatTugasModal = function() { document.getElementById('modal-buat-tugas').classList.add('hidden'); };

window.editTugas = function(id) {
    const task = allTasks.find(t => t.id === id);
    if(!task) return;
    currentEditTaskId = id;
    document.getElementById('modal-tugas-title').innerText = "Edit Tugas";
    document.getElementById('tugas-title').value = task.title || "";
    document.getElementById('tugas-desc').value = task.desc || "";
    document.getElementById('tugas-deadline').value = task.deadline || "";
    document.getElementById('modal-buat-tugas').classList.remove('hidden');
};

window.hapusTugas = function(id) {
    if(confirm("⚠️ Yakin ingin menghapus tugas ini?")) {
        db.ref('tasks/' + id).remove().then(() => {
            if (window.SystemLog) window.SystemLog.record('tugas_dihapus', `ID tugas: ${id}`);
            alert("✅ Tugas dihapus.");
        });
    }
};

window.simpanTugas = function() {
    const title = document.getElementById('tugas-title').value.trim();
    const desc = document.getElementById('tugas-desc').value.trim();
    const deadline = document.getElementById('tugas-deadline').value;
    if (!title || !desc || !deadline) return alert("⚠️ Harap isi semua kolom!");

    const btn = document.getElementById('btn-simpan-tugas');
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';

    const taskData = { title, desc, deadline, timestamp: firebase.database.ServerValue.TIMESTAMP };

    if (currentEditTaskId) {
        db.ref('tasks/' + currentEditTaskId).update(taskData).then(() => {
            if (window.SystemLog) window.SystemLog.record('tugas_diperbarui', title);
            alert("✅ Tugas diperbarui!");
            window.closeBuatTugasModal();
            btn.disabled = false; btn.innerHTML = originalText;
        });
    } else {
        db.ref('tasks').push(taskData).then(() => { 
            if (window.SystemLog) window.SystemLog.record('tugas_dibuat', title);
            alert("✅ Tugas dibuat!");
            window.closeBuatTugasModal();
            if (typeof navigate === 'function') navigate('guru-tugas');
            btn.disabled = false; btn.innerHTML = originalText;
        });
    }
};

window.openLihatPengumpulan = function(taskId, title) {
    currentViewingTaskId = taskId;
    document.getElementById('lihat-pengumpulan-title').innerText = title;
    document.getElementById('filter-kelas-modal').value = 'all';
    document.getElementById('modal-lihat-pengumpulan').classList.remove('hidden');
    window.renderModalPengumpulan();
};

window.renderModalPengumpulan = function() {
    const filterKelas = document.getElementById('filter-kelas-modal').value;
    const tbody = document.getElementById('daftar-pengumpulan');
    const rows = [];
    for (const cls in allSubmissionsData) {
        if (filterKelas !== 'all' && filterKelas !== cls) continue;
        for (const name in allSubmissionsData[cls]) {
            if (allSubmissionsData[cls][name] && allSubmissionsData[cls][name][currentViewingTaskId]) {
                const sub = allSubmissionsData[cls][name][currentViewingTaskId];
                rows.push(`
                    <tr class="hover:bg-slate-50 transition-colors">
                        <td class="p-3 font-medium text-slate-700">${name}</td>
                        <td class="p-3 text-sky-600 font-bold">${cls}</td>
                        <td class="p-3 text-center">
                            <a href="${sub.link}" target="_blank" class="inline-block bg-emerald-100 text-emerald-700 hover:bg-emerald-600 hover:text-white px-3 py-1 rounded text-xs font-bold transition">Buka</a>
                        </td>
                    </tr>
                `);
            }
        }
    }
    tbody.innerHTML = rows.join('') || `<tr><td colspan="3" class="p-6 text-center text-slate-500">Belum ada siswa yang mengumpulkan.</td></tr>`;
};

window.openKumpulTugasModal = function(taskId, title, existingLink = '') {
    const studentName = localStorage.getItem("student_name");
    const studentClass = localStorage.getItem("student_class");
    
    db.ref(`attendance/${todayStrTasks}/${studentClass}/${studentName}`).once('value').then(async snap => {
        if (!snap.exists()) {
            alert("⚠️ ANDA BELUM ABSEN HARI INI!\n\nSilakan isi kehadiran di menu 'Absensi'.");
            if(typeof navigate === 'function') navigate('absen');
            return;
        }
        let currentLink = existingLink;
        if (!submissionsLoaded) {
            // Pastikan tugas lama tidak tertimpa saat status pengumpulan sedang lambat.
            const currentSubmission = await db.ref(`submissions/${studentClass}/${studentName}/${taskId}`).once('value');
            currentLink = currentSubmission.val()?.link || '';
        }
        currentSelectedTaskId = taskId;
        document.getElementById('kumpul-tugas-title').innerText = "Tugas: " + title;
        document.getElementById('link-tugas').value = currentLink;
        document.getElementById('file-tugas').value = "";
        
        const btnSubmit = document.getElementById('btn-submit-tugas');
        if (currentLink) btnSubmit.innerHTML = 'Perbarui Tugas';
        else btnSubmit.innerHTML = 'Kirim';

        document.getElementById('modal-kumpul-tugas').classList.remove('hidden');
    }).catch(error => {
        console.error('Tidak dapat memeriksa tugas siswa:', error);
        alert('Data pengumpulan belum dapat diperiksa. Periksa koneksi lalu coba lagi.');
    });
};

window.closeKumpulTugasModal = function() { document.getElementById('modal-kumpul-tugas').classList.add('hidden'); };

window.prosesKumpulTugas = async function() {
    const linkInput = document.getElementById('link-tugas').value.trim();
    const fileInput = document.getElementById('file-tugas');
    const file = fileInput.files[0];

    if (!linkInput && !file) return alert("Masukkan Link ATAU Upload File.");
    if (linkInput && !linkInput.includes('http')) return alert("Format link salah.");

    const btn = document.getElementById('btn-submit-tugas');
    btn.disabled = true; 
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memproses...';
    
    if (linkInput) {
        saveSubmissionToFirebase(linkInput);
    } else if (file) {
        if (file.size > 5 * 1024 * 1024) { 
            alert("❌ Ukuran file maksimal 5MB."); 
            btn.disabled = false; btn.innerHTML = 'Kirim'; return; 
        }
        uploadFileToDrive(file);
    }
};

function uploadFileToDrive(file) {
    const btn = document.getElementById('btn-submit-tugas');
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengunggah...';
    const reader = new FileReader();
    reader.onload = async function(e) {
        const base64Data = e.target.result.split(',')[1]; 
        const studentName = localStorage.getItem("student_name");
        const filename = `${studentName}_${Date.now()}_${file.name}`;
        try {
            const response = await fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ file: base64Data, filename: filename, mimeType: file.type, folderId: FOLDER_ID }) });
            const result = await response.json();
            if (result.status === 'success' && result.url) {
                saveSubmissionToFirebase(result.url);
            } else {
                throw new Error(result.message || "Gagal.");
            }
        } catch (error) {
            alert(`❌ Gagal: ${error.message}`); 
            btn.disabled = false; btn.innerHTML = 'Kirim';
        }
    };
    reader.readAsDataURL(file);
}

function saveSubmissionToFirebase(submissionUrl) {
    const studentName = localStorage.getItem("student_name");
    const studentClass = localStorage.getItem("student_class");
    db.ref(`submissions/${studentClass}/${studentName}/${currentSelectedTaskId}`).set({ 
        link: submissionUrl, 
        timestamp: firebase.database.ServerValue.TIMESTAMP 
    }).then(() => {
        if (window.SystemLog) window.SystemLog.record('tugas_dikumpulkan', `ID tugas: ${currentSelectedTaskId}`);
        alert("✅ Tugas berhasil disimpan!"); 
        window.closeKumpulTugasModal();
        document.getElementById('btn-submit-tugas').disabled = false; 
        document.getElementById('btn-submit-tugas').innerHTML = 'Kirim';
    }).catch(error => {
        console.error('Gagal menyimpan pengumpulan tugas:', error);
        alert('Gagal menyimpan tugas. Periksa koneksi dan coba kembali. Data yang sudah ada tidak dihapus.');
        document.getElementById('btn-submit-tugas').disabled = false;
        document.getElementById('btn-submit-tugas').innerHTML = 'Kirim';
    });
}
