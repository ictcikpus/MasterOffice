// ==========================================
// EXTENDED DASHBOARD (Sertifikat, Streak, Profil)
// ==========================================

let allTasksForCert = [];
let allSubmissionsForCert = {};
let certificateTasksLoaded = false;
let certificateSubmissionsLoaded = false;
let certificateLoadError = '';
let certificateFallbackRequest = 0;
let certificateFallbackStarted = false;
let certificateAwardBeingSaved = false;
let isTeacherDashboard = false;

document.addEventListener('DOMContentLoaded', () => {
    isTeacherDashboard = sessionStorage.getItem('is_teacher') === 'true';
    
    if (!isTeacherDashboard) {
        if (sessionStorage.getItem('is_student') === 'true') checkDailyStreak();
        loadAnnouncement();
    }
});

// Pakai data Firebase yang sudah dipantau tasks.js agar tidak mengunduh dua kali.
window.setCertificateSources = function(tasks, submissions, submissionsLoaded, state = {}) {
    allTasksForCert = tasks.map(task => ({ id: task.id }));
    allSubmissionsForCert = submissions || {};
    certificateTasksLoaded = state.tasksLoaded === undefined ? true : Boolean(state.tasksLoaded);
    certificateSubmissionsLoaded = Boolean(submissionsLoaded);
    certificateLoadError = state.error || '';
    const profileView = document.getElementById('view-profil');
    if (profileView && !profileView.classList.contains('hidden')) checkCertificateEligibility();
    if (typeof window.updateDashboardStats === 'function') window.updateDashboardStats();
};

function loadFallbackCertificateData() {
    certificateFallbackStarted = true;
    const request = ++certificateFallbackRequest;
    certificateLoadError = '';
    const timeout = setTimeout(() => {
        if (request !== certificateFallbackRequest || certificateSubmissionsLoaded) return;
        certificateLoadError = 'Data tugas belum diterima dari Firebase. Periksa koneksi atau izin akses.';
        checkCertificateEligibility();
        if (typeof window.updateDashboardStats === 'function') window.updateDashboardStats();
    }, 12000);
    Promise.all([db.ref('tasks').once('value'), db.ref('submissions').once('value')])
        .then(([taskSnapshot, subSnapshot]) => {
            if (request !== certificateFallbackRequest) return;
            clearTimeout(timeout);
            const tasks = [];
            taskSnapshot.forEach(child => tasks.push({ id: child.key }));
            window.setCertificateSources(tasks, subSnapshot.val() || {}, true, { tasksLoaded: true });
        })
        .catch(error => {
            if (request !== certificateFallbackRequest) return;
            clearTimeout(timeout);
            certificateLoadError = 'Gagal membaca data sertifikat dari Firebase. Periksa koneksi atau izin akses.';
            console.error('Gagal membaca persyaratan sertifikat:', error);
            checkCertificateEligibility();
            if (typeof window.updateDashboardStats === 'function') window.updateDashboardStats();
        });
}

window.ensureCertificateData = function() {
    if (typeof window.ensureSubmissionsListener === 'function') {
        window.ensureSubmissionsListener();
    } else if (!certificateFallbackStarted) {
        // Kompatibilitas jika tasks.js dari versi sebelumnya masih terpasang.
        loadFallbackCertificateData();
    }
};

window.retryCertificateData = function() {
    certificateLoadError = '';
    certificateSubmissionsLoaded = false;
    if (typeof window.ensureSubmissionsListener === 'function') {
        window.ensureSubmissionsListener(true);
        if (typeof window.retryMasterOfficeTaskData === 'function') window.retryMasterOfficeTaskData();
    } else {
        loadFallbackCertificateData();
    }
    checkCertificateEligibility();
    if (typeof window.updateDashboardStats === 'function') window.updateDashboardStats();
};

// --- 1. SISTEM STREAK HARIAN ---
function checkDailyStreak() {
    const studentName = localStorage.getItem("student_name");
    if (!studentName) return;

    const today = new Date().toDateString();
    const lastLogin = localStorage.getItem('last_login_date');
    let streak = parseInt(localStorage.getItem('login_streak')) || 0;

    if (lastLogin !== today) {
        if (lastLogin) {
            const lastDate = new Date(lastLogin);
            const currentDate = new Date(today);
            const diffTime = Math.abs(currentDate - lastDate);
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 

            if (diffDays === 1) streak++;
            else if (diffDays > 1) streak = 1;
        } else {
            streak = 1;
        }

        localStorage.setItem('last_login_date', today);
        localStorage.setItem('login_streak', streak);

        if (streak > 1) {
            let currentScore = parseInt(localStorage.getItem("student_score")) || 0;
            let bonus = streak * 10;
            let newScore = currentScore + bonus;
            localStorage.setItem("student_score", newScore);
            
            if (typeof window.syncScoreToDatabase === 'function') {
                const cls = localStorage.getItem("student_class");
                window.syncScoreToDatabase(studentName, cls, newScore);
            }

            setTimeout(() => { alert(`🔥 LUAR BIASA! Kamu sudah belajar ${streak} hari berturut-turut.\nBonus: +${bonus} Poin!`); }, 1000);
        }
        if (window.StudentProgress) window.StudentProgress.saveCurrent();
    }
}

// --- 2. PENGUMUMAN GURU ---
function kirimPengumuman() {
    const text = document.getElementById('input-pengumuman').value.trim();
    if (!text) return alert("Ketik pesan pengumuman terlebih dahulu!");

    db.ref('announcements').set({
        message: text,
        timestamp: firebase.database.ServerValue.TIMESTAMP
    }).then(() => {
        alert("✅ Pengumuman berhasil dikirim ke siswa!");
        document.getElementById('input-pengumuman').value = '';
    });
}

function loadAnnouncement() {
    db.ref('announcements').on('value', (snapshot) => {
        const data = snapshot.val();
        const banner = document.getElementById('announcement-banner');
        const textEl = document.getElementById('announcement-text');

        if (data && data.message && banner && textEl) {
            textEl.innerText = data.message;
            banner.classList.remove('hidden');
        } else if (banner) {
            banner.classList.add('hidden');
        }
    });
}

// --- 3. RENDER PROFIL & BADGES ---
function renderProfile() {
    window.ensureCertificateData();
    if (window.LearningProgress) {
        window.LearningProgress.flush();
        window.LearningProgress.renderStatus();
    }
    const name = localStorage.getItem("student_name") || "Siswa";
    const cls = localStorage.getItem("student_class") || "Kelas Umum";
    const score = parseInt(localStorage.getItem("student_score")) || 0;
    const streak = parseInt(localStorage.getItem('login_streak')) || 0;

    if(document.getElementById('profile-name')) {
        document.getElementById('profile-name').innerText = name;
        document.getElementById('profile-class').innerText = cls;
        document.getElementById('profile-score').innerText = score;
        document.getElementById('profile-streak').innerText = streak;
    }

    // Render Lencana
    const badgesContainer = document.getElementById('badges-container');
    if (badgesContainer) {
        const badges = [
            { id: 'pemula', name: 'Pemula', icon: 'fa-seedling', color: 'emerald', unlocked: score >= 100 },
            { id: 'rajin', name: 'Rajin Belajar', icon: 'fa-fire', color: 'orange', unlocked: streak >= 3 },
            { id: 'jago_ketik', name: 'Jago Ketik', icon: 'fa-keyboard', color: 'purple', unlocked: false }, 
            { id: 'master', name: 'Master Office', icon: 'fa-crown', color: 'amber', unlocked: score >= 1000 }
        ];

        badgesContainer.innerHTML = '';
        badges.forEach(b => {
            const isUnlocked = b.unlocked;
            const bgClass = isUnlocked ? `bg-${b.color}-100 text-${b.color}-600` : 'bg-slate-100 text-slate-400 grayscale opacity-50';
            
            badgesContainer.innerHTML += `
                <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col items-center text-center">
                    <div class="w-16 h-16 rounded-full flex items-center justify-center text-3xl mb-3 ${bgClass}">
                        <i class="fa-solid ${b.icon}"></i>
                    </div>
                    <h4 class="font-bold text-sm text-slate-800">${b.name}</h4>
                    <p class="text-[10px] text-slate-500 mt-1">${isUnlocked ? 'Diraih!' : 'Terkunci'}</p>
                </div>
            `;
        });
    }

    checkCertificateEligibility();
}

// --- 4. STATUS KELULUSAN BERSAMA (DASHBOARD + PROFIL + SERTIFIKAT) ---
window.getCertificateStatus = function() {
    const name = localStorage.getItem("student_name");
    const cls = localStorage.getItem("student_class");
    const mySubs = allSubmissionsForCert[cls]?.[name] || {};
    const tasksTotal = allTasksForCert.length;
    const tasksCompleted = allTasksForCert.filter(task => Boolean(mySubs[task.id])).length;
    const allTasksDone = tasksTotal > 0 && tasksCompleted === tasksTotal;
    const learning = window.LearningProgress?.getStatus() || {
        activeDays: 0, activeSeconds: 0,
        flags: { shortcut: false, quiz: false, typing: false },
        daysComplete: false, timeComplete: false, activitiesComplete: false
    };
    const materi = typeof materiData !== 'undefined' ? materiData : [];
    let completedMateri = [];
    try {
        const parsed = JSON.parse(localStorage.getItem('completed_materi') || '[]');
        if (Array.isArray(parsed)) completedMateri = parsed;
    } catch (error) { console.warn('Progres modul tidak dapat dibaca:', error); }
    const validCompleted = [...new Set(completedMateri)].filter(id => materi.some(item => item.id === id));
    const materiDone = materi.length > 0 && validCompleted.length >= materi.length;
    const ready = certificateTasksLoaded && certificateSubmissionsLoaded && !certificateLoadError;
    const legacyEligible = ready && allTasksDone && materiDone &&
        (parseInt(localStorage.getItem('login_streak')) || 0) >= 3;
    const newEligible = ready && allTasksDone && materiDone &&
        learning.activeSeconds >= 120 * 60 && learning.activitiesComplete;

    // Rekam hak sertifikat satu kali agar tidak terkunci oleh perubahan aturan/tugas berikutnya.
    let award = null;
    try {
        const raw = localStorage.getItem('certificate_award_v1');
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed?.name === name && parsed?.className === cls) award = parsed;
        }
    } catch (error) { console.warn('Riwayat sertifikat belum dapat dibaca:', error); }
    if (!award && (legacyEligible || newEligible) && !certificateAwardBeingSaved) {
        award = {
            name, className: cls,
            awardedAt: new Date().toISOString(),
            rule: legacyEligible ? 'legacy-streak-3' : 'active-120-minutes'
        };
        localStorage.setItem('certificate_award_v1', JSON.stringify(award));
        if (window.SystemLog) window.SystemLog.record('sertifikat_diraih', 'Persyaratan sertifikat terpenuhi');
        certificateAwardBeingSaved = true;
        try {
            if (window.StudentProgress) window.StudentProgress.saveCurrent();
        } finally {
            certificateAwardBeingSaved = false;
        }
    }
    return {
        ready: ready || Boolean(award),
        remoteReady: ready,
        error: certificateLoadError,
        eligible: Boolean(award) || legacyEligible || newEligible,
        award, legacyEligible,
        name, cls, allTasksDone, tasksTotal, tasksCompleted,
        materiDone, materiTotal: materi.length, materiCompleted: validCompleted.length,
        learning
    };
};

function checkCertificateEligibility() {
    const certContainer = document.getElementById('certificate-container');
    if (!certContainer) return;
    const status = window.getCertificateStatus();

    if (!status.ready) {
        if (status.error) {
            certContainer.innerHTML = `
                <div class="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
                    <i class="fa-solid fa-triangle-exclamation text-rose-500 text-3xl mb-3"></i>
                    <h3 class="font-bold text-rose-700 mb-2">Data Sertifikat Belum Dapat Dimuat</h3>
                    <p class="text-sm text-rose-600 mb-4">${status.error}</p>
                    <button onclick="window.retryCertificateData()" class="rounded-lg bg-rose-600 text-white px-5 py-2 font-semibold text-sm hover:bg-rose-700">Coba Lagi</button>
                    <p class="text-xs text-slate-500 mt-3">Progres lokal tetap tersimpan. Sertifikat tidak dibuka sampai data tugas terverifikasi.</p>
                </div>`;
        } else {
            certContainer.innerHTML = '<div class="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center text-sm text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i> Memuat data persyaratan sertifikat...</div>';
        }
        return;
    }

    const { name, cls, learning, allTasksDone, tasksTotal, tasksCompleted, materiDone, materiTotal, materiCompleted } = status;
    const score = parseInt(localStorage.getItem('student_score')) || 0;

    if (status.eligible) {
        const completionMessage = status.award?.rule === 'legacy-streak-3' || status.legacyEligible
            ? 'Hak sertifikat dari ketentuan 3 hari sebelumnya tetap berlaku. Sertifikat Anda siap dicetak!'
            : 'Seluruh materi, tugas, arena latihan, dan 120 menit belajar aktif sudah terpenuhi. Sertifikat Anda siap dicetak!';
        const safeName = String(name).replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[char]));
        certContainer.innerHTML = `
            <div class="bg-gradient-to-r from-amber-100 to-amber-200 border border-amber-300 rounded-2xl p-6 text-center shadow-md">
                <i class="fa-solid fa-award text-5xl text-amber-500 mb-3 animate-bounce"></i>
                <h3 class="text-xl font-bold text-amber-800 mb-2">Luar Biasa, ${safeName}!</h3>
                <p class="text-sm text-amber-700 mb-4">${completionMessage}</p>
                <button id="student-certificate-print" class="bg-amber-500 hover:bg-amber-600 text-white px-6 py-3 rounded-xl font-bold shadow-lg transition-all transform hover:scale-105">
                    <i class="fa-solid fa-print mr-2"></i> Cetak Sertifikat
                </button>
            </div>
        `;
        certContainer.querySelector('#student-certificate-print').addEventListener('click', () => {
            window.generateCertificate(name, cls, score);
        });
    } else {
        let reasons = [];
        if (!materiDone) reasons.push(`Baca ${materiTotal - materiCompleted} modul materi lagi (${materiCompleted}/${materiTotal})`);
        if (!allTasksDone) reasons.push(tasksTotal === 0 ? 'Menunggu tugas praktik dari guru' : `Selesaikan ${tasksTotal - tasksCompleted} tugas yang belum dikumpulkan`);
        if (!learning.timeComplete) reasons.push(`Capai 120 menit waktu belajar aktif (${Math.floor(learning.activeSeconds / 60)}/120 menit)`);
        if (!learning.flags.shortcut) reasons.push('Coba dan jawab minimal satu tantangan Shortcut Keyboard dengan benar');
        if (!learning.flags.quiz) reasons.push('Jawab minimal satu soal Kuis Interaktif');
        if (!learning.flags.typing) reasons.push('Coba Latihan Mengetik minimal 10 karakter');
        
        certContainer.innerHTML = `
            <div class="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center opacity-70">
                <i class="fa-solid fa-lock text-4xl text-slate-400 mb-3"></i>
                <h3 class="text-lg font-bold text-slate-700 mb-2">Sertifikat Terkunci</h3>
                <p class="text-sm text-slate-500 mb-3">Selesaikan syarat berikut untuk membuka sertifikat:</p>
                <ul class="text-xs text-left inline-block text-slate-600 bg-white p-4 rounded-lg border border-slate-200">
                    ${reasons.map(r => `<li><i class="fa-solid fa-circle-xmark text-rose-400 mr-2"></i>${r}</li>`).join('')}
                </ul>
            </div>
        `;
    }
}
