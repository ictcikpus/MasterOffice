// ==========================================
// EXTENDED DASHBOARD (Sertifikat, Streak, Profil)
// ==========================================

let allTasksForCert = [];
let allSubmissionsForCert = {};
let certificateSubmissionsLoaded = false;
let isTeacherDashboard = false;

document.addEventListener('DOMContentLoaded', () => {
    isTeacherDashboard = sessionStorage.getItem('is_teacher') === 'true';
    
    if (!isTeacherDashboard) {
        if (sessionStorage.getItem('is_student') === 'true') checkDailyStreak();
        loadAnnouncement();
    }
});

// Pakai data Firebase yang sudah dipantau tasks.js agar tidak mengunduh dua kali.
window.setCertificateSources = function(tasks, submissions, submissionsLoaded) {
    allTasksForCert = tasks.map(task => ({ id: task.id }));
    allSubmissionsForCert = submissions;
    certificateSubmissionsLoaded = submissionsLoaded;
    const profileView = document.getElementById('view-profil');
    if (profileView && !profileView.classList.contains('hidden')) checkCertificateEligibility();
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
    if (typeof window.ensureSubmissionsListener === 'function') window.ensureSubmissionsListener();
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

// --- 4. LOGIKA SERTIFIKAT (3 SYARAT) ---
function checkCertificateEligibility() {
    const certContainer = document.getElementById('certificate-container');
    if (!certContainer) return;

    if (!certificateSubmissionsLoaded) {
        certContainer.innerHTML = '<div class="bg-slate-50 border border-slate-200 rounded-2xl p-6 text-center text-sm text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i> Memuat data persyaratan sertifikat...</div>';
        return;
    }

    const name = localStorage.getItem("student_name");
    const cls = localStorage.getItem("student_class");
    const score = parseInt(localStorage.getItem("student_score")) || 0;

    // Syarat 1: Semua Tugas Selesai
    let allTasksDone = true;
    let missingTasksCount = 0;
    
    if (allTasksForCert.length > 0) {
        const mySubs = allSubmissionsForCert[cls]?.[name] || {};
        allTasksForCert.forEach(t => {
            if (!mySubs[t.id]) {
                allTasksDone = false;
                missingTasksCount++;
            }
        });
    } else {
        allTasksDone = false; 
    }

    // Syarat baru: 2 hari belajar aktif (minimal 5 menit per hari),
    // total 60 menit aktif, dan telah mencoba ketiga arena latihan.
    const learning = window.LearningProgress?.getStatus() || {
        activeDays: 0, activeSeconds: 0,
        flags: { shortcut: false, quiz: false, typing: false },
        daysComplete: false, timeComplete: false, activitiesComplete: false
    };

    // 🔥 FIX LOGIKA: Total Materi Dinamis mengikuti data_materi.js
    const totalMateri = materiData.length; 
    const completedMateri = JSON.parse(localStorage.getItem("completed_materi")) || [];
    
    // Pastikan array hanya berisi ID materi yang valid
    const validCompleted = completedMateri.filter(id => materiData.some(m => m.id === id));
    
    const materiDone = validCompleted.length >= totalMateri;
    const sisaMateri = totalMateri - validCompleted.length;

    // Render UI
    if (allTasksDone && learning.daysComplete && learning.timeComplete && learning.activitiesComplete && materiDone) {
        const safeName = String(name).replace(/[&<>"']/g, char => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        }[char]));
        certContainer.innerHTML = `
            <div class="bg-gradient-to-r from-amber-100 to-amber-200 border border-amber-300 rounded-2xl p-6 text-center shadow-md">
                <i class="fa-solid fa-award text-5xl text-amber-500 mb-3 animate-bounce"></i>
                <h3 class="text-xl font-bold text-amber-800 mb-2">Luar Biasa, ${safeName}!</h3>
                <p class="text-sm text-amber-700 mb-4">Seluruh materi, tugas, arena latihan, dan persyaratan waktu belajar sudah terpenuhi. Sertifikat Anda siap dicetak!</p>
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
        if (!materiDone) reasons.push(`Baca ${sisaMateri} modul materi lagi (${validCompleted.length}/${totalMateri})`);
        if (!allTasksDone) reasons.push(`Selesaikan ${missingTasksCount} tugas yang belum dikumpulkan`);
        if (!learning.daysComplete) reasons.push(`Belajar pada 2 hari berbeda, masing-masing minimal 5 menit (${learning.activeDays}/2 hari)`);
        if (!learning.timeComplete) reasons.push(`Capai 60 menit waktu belajar aktif (${Math.floor(learning.activeSeconds / 60)}/60 menit)`);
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
