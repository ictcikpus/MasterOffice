// ==========================================
// MAIN APP LOGIC (FIXED DASHBOARD STATS)
// ==========================================

let currentMateriId = null;
let currentSlideIndex = 0;

// --- FUNGSI UPDATE STATISTIK DASHBOARD ---
function updateDashboardStats() {
    const name = localStorage.getItem("student_name");
    if (!name) return;

    const score = parseInt(localStorage.getItem("student_score")) || 0;
    const streak = parseInt(localStorage.getItem("login_streak")) || 0;
    
    // 🔥 BACA DATA MATERI YANG BARU
    let completedMateri = [];
    try {
        const saved = JSON.parse(localStorage.getItem('completed_materi') || '[]');
        if (Array.isArray(saved)) completedMateri = saved;
    } catch (error) { console.warn('Progres modul pada dashboard tidak dapat dibaca:', error); }
    // Jumlah modul di dashboard harus sama dengan perhitungan sertifikat.
    const validCompleted = [...new Set(completedMateri)].filter(id =>
        typeof materiData !== 'undefined' && materiData.some(m => m.id === id));
    
    const totalMateri = (typeof materiData !== 'undefined') ? materiData.length : 6;

    if(document.getElementById('dash-score')) document.getElementById('dash-score').innerText = score;
    if(document.getElementById('dash-streak')) document.getElementById('dash-streak').innerText = `🔥 ${streak}`;
    if(document.getElementById('dash-levels')) {
        document.getElementById('dash-levels').innerText = `${validCompleted.length}/${totalMateri}`;
    }

    const learning = window.LearningProgress?.getStatus();
    const timeEl = document.getElementById('dash-learning-time');
    const arenaEl = document.getElementById('dash-arena-progress');
    if (timeEl && learning) timeEl.textContent = `${Math.floor(learning.activeSeconds / 60)} / 120 menit`;
    if (arenaEl && learning) arenaEl.textContent = `${Object.values(learning.flags).filter(Boolean).length} / 3`;

    const certStatus = typeof window.getCertificateStatus === 'function' ? window.getCertificateStatus() : null;
    const taskEl = document.getElementById('dash-task-progress');
    const certEl = document.getElementById('dash-certificate-state');
    if (taskEl && certStatus) {
        taskEl.textContent = certStatus.remoteReady ? `${certStatus.tasksCompleted} / ${certStatus.tasksTotal}` : 'Belum diperiksa';
    }
    if (certEl && certStatus) {
        certEl.textContent = certStatus.eligible ? 'Siap dicetak' :
            certStatus.error ? 'Gangguan data' : certStatus.ready ? 'Dalam proses' : 'Belum diperiksa';
    }
}

// --- FUNGSI PILIHAN PERAN & PROFIL ---
function chooseRole(role) {
    const roleModal = document.getElementById('role-selection-modal');
    if(roleModal) roleModal.classList.add('hidden');

    if (role === 'siswa') {
        sessionStorage.setItem('is_student', 'true');
        if (localStorage.getItem('student_name') && localStorage.getItem('student_class')) {
            applyStudentUI();
        } else {
            document.getElementById('profile-modal').classList.remove('hidden');
        }
    } else if (role === 'guru') {
        document.getElementById('login-modal').classList.remove('hidden');
    }
}

function backToRoleSelection() {
    const loginModal = document.getElementById('login-modal');
    if(loginModal) loginModal.classList.add('hidden');
    const roleModal = document.getElementById('role-selection-modal');
    if(roleModal) roleModal.classList.remove('hidden');
}

function applyStudentUI() {
    const navSiswa = document.getElementById('nav-siswa');
    const bottomNavSiswa = document.getElementById('bottom-nav-siswa');
    if(navSiswa) navSiswa.classList.remove('hidden');
    if(bottomNavSiswa) bottomNavSiswa.classList.remove('hidden');
    
    const name = localStorage.getItem("student_name");
    const dashName = document.getElementById('dashboard-player-name');
    const mobName = document.getElementById('mobile-player-name');
    
    if(dashName) dashName.innerText = name;
    if(mobName) mobName.innerText = name.split(' ')[0];
    
    if (typeof checkDailyStreak === 'function') checkDailyStreak();
    // Daftar siswa untuk rekap guru; penulisan dilakukan di latar belakang.
    if (window.TaskGrading) window.TaskGrading.registerStudent();
    updateDashboardStats(); // Panggil update statistik
    renderMateri();
    navigate('home');
}

function saveProfile() {
    const name = document.getElementById('setup-name').value.trim();
    const cls = document.getElementById('setup-class').value;
    if (!name || !cls) return alert("Harap isi nama dan pilih kelas!");
    
    try {
        window.StudentProgress.switchTo(name, cls);
    } catch (err) {
        alert('Progres siswa belum dapat disimpan. Data sebelumnya tetap dipertahankan. ' + err.message);
        return;
    }
    
    document.getElementById('profile-modal').classList.add('hidden');
    applyStudentUI();
    if (typeof initStudentAttendance === 'function') initStudentAttendance();
    if (typeof renderSiswaTugas === 'function') renderSiswaTugas();
}

function openStudentSwitcher() {
    const profileBox = document.getElementById('saved-student-profiles');
    profileBox.replaceChildren();
    const profiles = window.StudentProgress.listProfiles();
    if (profiles.length) {
        profileBox.classList.remove('hidden');
        const title = document.createElement('p');
        title.className = 'text-xs font-semibold text-slate-600 mb-2';
        title.textContent = 'Pilih profil yang pernah digunakan di perangkat ini:';
        profileBox.appendChild(title);
        const list = document.createElement('div');
        list.className = 'max-h-36 overflow-y-auto space-y-1';
        profiles.forEach(profile => {
            const button = document.createElement('button');
            button.className = 'block w-full rounded-lg p-2 text-left text-sm bg-slate-50 hover:bg-emerald-50';
            button.textContent = `${profile.name} — ${profile.className}`;
            button.addEventListener('click', () => {
                document.getElementById('setup-name').value = profile.name;
                document.getElementById('setup-class').value = profile.className;
                saveProfile();
            });
            list.appendChild(button);
        });
        profileBox.appendChild(list);
    } else {
        profileBox.classList.add('hidden');
    }
    document.getElementById('setup-name').value = '';
    document.getElementById('setup-class').value = '';
    document.getElementById('profile-modal').classList.remove('hidden');
}

// --- FUNGSI NAVIGASI ---
function navigate(viewId) {
    if (typeof stopCamera === 'function') stopCamera();
    if (window.SystemLog && viewId !== 'guru-log') window.SystemLog.close();
    if (window.TaskGrading && viewId !== 'guru-penilaian') window.TaskGrading.closeTeacher();
    if (window.TaskGrading && viewId !== 'tugas') window.TaskGrading.closeStudent();
    document.body.classList.remove('hide-nav'); 

    document.querySelectorAll('.view').forEach(el => el.classList.add('hidden'));
    const targetView = document.getElementById('view-' + viewId);
    if (targetView) targetView.classList.remove('hidden');

    document.querySelectorAll('.nav-item').forEach(el => {
        el.classList.remove('text-emerald-600', 'bg-emerald-50', 'text-amber-600', 'bg-amber-50');
        el.classList.add('text-slate-500');
    });

    const activeNav = document.querySelector(`.nav-item[onclick="navigate('${viewId}')"]`);
    if (activeNav) {
        activeNav.classList.remove('text-slate-500');
        const isTeacher = sessionStorage.getItem('is_teacher') === 'true';
        if (isTeacher) activeNav.classList.add('text-amber-600', 'bg-amber-50');
        else activeNav.classList.add('text-emerald-600', 'bg-emerald-50');
    }
    
    // 🔥 JIKA KEMBALI KE HOME, UPDATE STATISTIK
    if (viewId === 'home') {
        updateDashboardStats();
        // Sinkronkan tugas sertifikat saat siswa membuka dashboard, tanpa menahan navigasi.
        if (sessionStorage.getItem('is_student') === 'true' &&
            sessionStorage.getItem('is_teacher') !== 'true' &&
            typeof window.ensureCertificateData === 'function') window.ensureCertificateData();
    }

    if (viewId === 'profil' && typeof renderProfile === 'function') renderProfile();
    if (viewId === 'guru-tugas' && typeof window.initTeacherTasks === 'function') window.initTeacherTasks();
    if (viewId === 'tugas') {
        // Tampilkan daftar segera: status kiriman siswa diperiksa di belakang layar.
        if (typeof renderSiswaTugas === 'function') renderSiswaTugas();
        if (typeof window.ensureSubmissionsListener === 'function') window.ensureSubmissionsListener();
        if (window.TaskGrading) window.TaskGrading.openStudent();
    }
    if (viewId === 'guru-absen' && typeof window.loadTeacherAttendance === 'function') window.loadTeacherAttendance();
    if (viewId === 'guru-log' && window.SystemLog) window.SystemLog.open();
    if (viewId === 'guru-penilaian' && window.TaskGrading) window.TaskGrading.openTeacher();

    window.scrollTo(0, 0);
}

// --- FUNGSI MATERI & PELACAKAN SERTIFIKAT ---
function renderMateri() {
    const container = document.getElementById('materi-container');
    if(!container) return;
    container.innerHTML = '';
    if (typeof materiData === 'undefined') return;

    const completedMateri = JSON.parse(localStorage.getItem("completed_materi")) || [];
    const validCompleted = completedMateri.filter(id => materiData.some(m => m.id === id));
    const progressPercent = Math.round((validCompleted.length / materiData.length) * 100);
    
    const progText = document.getElementById('materi-progress-text');
    if (progText) progText.innerText = `${progressPercent}% Selesai (${validCompleted.length}/${materiData.length})`;

    materiData.forEach(m => {
        const isDone = validCompleted.includes(m.id);
        const checkIcon = isDone ? `<span class="text-emerald-500 text-sm ml-2"><i class="fa-solid fa-circle-check"></i></span>` : '';

        container.innerHTML += `
            <div onclick="openMateriDetail('${m.id}')" class="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm hover:shadow-md cursor-pointer transition-all">
                <div class="h-2 w-full bg-${m.color}-500"></div>
                <div class="p-5 flex items-center gap-4">
                    <div class="w-12 h-12 rounded-xl bg-${m.color}-50 text-${m.color}-600 flex items-center justify-center text-2xl"><i class="fa-solid ${m.icon}"></i></div>
                    <div class="flex-1">
                        <div class="flex justify-between items-center">
                            <h3 class="font-bold text-lg text-slate-800">${m.title}</h3>
                            ${checkIcon}
                        </div>
                        <p class="text-xs text-slate-500 mt-1">${m.desc}</p>
                    </div>
                </div>
            </div>`;
    });
}

function openMateriDetail(id) {
    const materi = materiData.find(m => m.id === id);
    if(!materi) return;
    currentMateriId = id;
    currentSlideIndex = 0;
    loadSlide();
    navigate('materi-detail');
}

function loadSlide() {
    const materi = materiData.find(m => m.id === currentMateriId);
    if(!materi) return;
    const slide = materi.slides[currentSlideIndex];
    
    document.getElementById('slide-current').innerText = currentSlideIndex + 1;
    document.getElementById('slide-total').innerText = materi.slides.length;
    
    let html = `
        <h2 class="text-sm font-bold text-${materi.color}-500 uppercase tracking-widest mb-1">${materi.title}</h2>
        <h1 class="text-2xl font-bold text-slate-800 mb-6 border-b border-slate-100 pb-2">${slide.title}</h1>
        <div class="animate-fade-in text-slate-700 leading-relaxed mb-8">${slide.content}</div>
    `;

    if (slide.quiz) {
        html += `
            <div class="bg-slate-50 border border-slate-200 p-5 rounded-2xl mt-4">
                <h4 class="font-bold text-slate-800 mb-3"><i class="fa-solid fa-circle-question text-sky-500 mr-2"></i> Uji Pemahaman</h4>
                <p class="text-sm font-medium mb-3">${slide.quiz.question}</p>
                <div class="space-y-2" id="quiz-options">
        `;
        slide.quiz.options.forEach((opt, idx) => {
            html += `<button onclick="checkSlideQuiz(${idx}, ${slide.quiz.correct})" class="w-full text-left p-3 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition text-sm">${String.fromCharCode(65 + idx)}. ${opt}</button>`;
        });
        html += `</div><div id="quiz-feedback" class="mt-3 text-sm font-bold hidden"></div></div>`;
    }

    document.getElementById('slide-content').innerHTML = html;

    document.getElementById('btn-prev-slide').disabled = (currentSlideIndex === 0);
    const btnNext = document.getElementById('btn-next-slide');
    if (currentSlideIndex === materi.slides.length - 1) {
        btnNext.innerHTML = 'Selesai <i class="fa-solid fa-check ml-1"></i>';
        btnNext.classList.replace('bg-emerald-600', 'bg-amber-500');
        btnNext.classList.replace('hover:bg-emerald-700', 'hover:bg-amber-600');
    } else {
        btnNext.innerHTML = 'Lanjut <i class="fa-solid fa-chevron-right ml-1"></i>';
        btnNext.classList.replace('bg-amber-500', 'bg-emerald-600');
        btnNext.classList.replace('hover:bg-amber-600', 'hover:bg-emerald-700');
    }

    // 🔥 SIMPAN PROGRES SAAT MENCAPAI SLIDE TERAKHIR
    if (currentSlideIndex === materi.slides.length - 1) {
        let completedMateri = JSON.parse(localStorage.getItem("completed_materi")) || [];
        if (!completedMateri.includes(currentMateriId)) {
            completedMateri.push(currentMateriId);
            localStorage.setItem("completed_materi", JSON.stringify(completedMateri));
            window.StudentProgress.saveCurrent();
            if (window.SystemLog) window.SystemLog.record('modul_selesai', `Modul ${currentMateriId}`);
            updateDashboardStats(); // Langsung update statistik di belakang layar
        }
    }
}

function checkSlideQuiz(selected, correct) {
    const feedback = document.getElementById('quiz-feedback');
    const buttons = document.getElementById('quiz-options').querySelectorAll('button');
    buttons.forEach(btn => btn.disabled = true);

    if (selected === correct) {
        buttons[selected].classList.add('bg-emerald-100', 'border-emerald-500', 'text-emerald-800');
        feedback.innerHTML = '<span class="text-emerald-600"><i class="fa-solid fa-check-circle"></i> Jawaban Benar!</span>';
        if(typeof confetti === 'function') confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
    } else {
        buttons[selected].classList.add('bg-rose-100', 'border-rose-500', 'text-rose-800');
        buttons[correct].classList.add('bg-emerald-100', 'border-emerald-500', 'text-emerald-800');
        feedback.innerHTML = '<span class="text-rose-600"><i class="fa-solid fa-times-circle"></i> Jawaban Kurang Tepat.</span>';
    }
    feedback.classList.remove('hidden');
}

function changeSlide(direction) {
    const materi = materiData.find(m => m.id === currentMateriId);
    if(!materi) return;
    const newIndex = currentSlideIndex + direction;
    
    if (newIndex >= materi.slides.length) {
        // Pastikan tersimpan jika siswa menekan tombol Selesai
        let completedMateri = JSON.parse(localStorage.getItem("completed_materi")) || [];
        if (!completedMateri.includes(currentMateriId)) {
            completedMateri.push(currentMateriId);
            localStorage.setItem("completed_materi", JSON.stringify(completedMateri));
            window.StudentProgress.saveCurrent();
            if (window.SystemLog) window.SystemLog.record('modul_selesai', `Modul ${currentMateriId}`);
        }
        updateDashboardStats();
        
        alert("🎉 Hebat! Anda telah menyelesaikan modul ini. Cek syarat sertifikat di menu Profil!");
        renderMateri(); 
        navigate('materi');
        return;
    }
    if (newIndex >= 0 && newIndex < materi.slides.length) {
        currentSlideIndex = newIndex;
        loadSlide();
    }
}

// --- FUNGSI LOGOUT & FULLSCREEN ---
function logoutApp() {
    if(confirm("Yakin ingin keluar dari aplikasi?")) {
        sessionStorage.removeItem('is_teacher');
        sessionStorage.removeItem('is_student');
        location.reload(); 
    }
}

function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(err => alert(`Gagal: ${err.message}`));
    else { if (document.exitFullscreen) document.exitFullscreen(); }
}

// --- INISIALISASI SAAT HALAMAN DIMUAT ---
document.addEventListener('DOMContentLoaded', function() {
    var isTeacher = sessionStorage.getItem('is_teacher') === 'true';
    var isStudent = sessionStorage.getItem('is_student') === 'true';

    if (isTeacher) {
        document.getElementById('role-selection-modal').classList.add('hidden');
        document.getElementById('nav-guru').classList.remove('hidden');
        document.getElementById('bottom-nav-guru').classList.remove('hidden');
        document.getElementById('mobile-player-name').innerText = "Guru";
        
        if (typeof window.initTeacherAttendance === 'function') window.initTeacherAttendance();
        if (typeof window.initTeacherTasks === 'function') window.initTeacherTasks();
        
        navigate('guru-dashboard');

    } else if (isStudent) {
        document.getElementById('role-selection-modal').classList.add('hidden');
        var name = localStorage.getItem("student_name");
        
        if (!name) {
            document.getElementById('profile-modal').classList.remove('hidden');
        } else {
            applyStudentUI();
        }

    } else {
        document.getElementById('role-selection-modal').classList.remove('hidden');
        document.getElementById('nav-guru').classList.add('hidden');
        document.getElementById('bottom-nav-guru').classList.add('hidden');
        document.getElementById('nav-siswa').classList.add('hidden');
        document.getElementById('bottom-nav-siswa').classList.add('hidden');
    }
});
