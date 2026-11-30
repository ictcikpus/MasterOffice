// ==========================================
// ARENA LATIHAN (SHORTCUT & KUIS MATERI)
// ==========================================

// 1. GAME SHORTCUT (DIPERBANYAK)
var shortcutData = [
    { question: "Copy (Salin)", answer: ["Ctrl", "C"] }, 
    { question: "Paste (Tempel)", answer: ["Ctrl", "V"] },
    { question: "Cut (Potong)", answer: ["Ctrl", "X"] }, 
    { question: "Undo (Batal)", answer: ["Ctrl", "Z"] },
    { question: "Redo (Ulangi)", answer: ["Ctrl", "Y"] }, 
    { question: "Save (Simpan)", answer: ["Ctrl", "S"] },
    { question: "Print (Cetak)", answer: ["Ctrl", "P"] },
    { question: "Find (Cari)", answer: ["Ctrl", "F"] },
    { question: "Bold (Tebal)", answer: ["Ctrl", "B"] },
    { question: "Select All (Pilih Semua)", answer: ["Ctrl", "A"] }
];
var currentShortcutIndex = 0; 
var shortcutScore = 0; 
var userKeysPressed = [];

function startShortcutGame() {
    document.body.classList.add('hide-nav');
    
    const arenaMenu = document.getElementById('arena-menu');
    const quizContainer = document.getElementById('quiz-game-container');
    const typingContainer = document.getElementById('typing-game-container');
    const shortcutContainer = document.getElementById('shortcut-game-container');
    
    if(arenaMenu) arenaMenu.classList.add('hidden');
    if(quizContainer) quizContainer.classList.add('hidden');
    if(typingContainer) typingContainer.classList.add('hidden');
    if(shortcutContainer) shortcutContainer.classList.remove('hidden');
    
    currentShortcutIndex = 0; shortcutScore = 0;
    
    const scoreEl = document.getElementById('shortcut-score');
    if(scoreEl) scoreEl.innerText = shortcutScore;
    
    // Render Virtual Keyboard
    const kbContainer = document.getElementById('shortcut-keyboard');
    if(kbContainer) {
        kbContainer.innerHTML = `
            <div class="flex justify-center gap-1 mb-1"><kbd class="key" data-key="Q">Q</kbd><kbd class="key" data-key="W">W</kbd><kbd class="key" data-key="E">E</kbd><kbd class="key" data-key="R">R</kbd><kbd class="key" data-key="T">T</kbd><kbd class="key" data-key="Y">Y</kbd><kbd class="key" data-key="U">U</kbd><kbd class="key" data-key="I">I</kbd><kbd class="key" data-key="O">O</kbd><kbd class="key" data-key="P">P</kbd></div>
            <div class="flex justify-center gap-1 mb-1"><kbd class="key" data-key="A">A</kbd><kbd class="key" data-key="S">S</kbd><kbd class="key" data-key="D">D</kbd><kbd class="key" data-key="F">F</kbd><kbd class="key" data-key="G">G</kbd><kbd class="key" data-key="H">H</kbd><kbd class="key" data-key="J">J</kbd><kbd class="key" data-key="K">K</kbd><kbd class="key" data-key="L">L</kbd></div>
            <div class="flex justify-center gap-1 mb-1"><kbd class="key" data-key="Z">Z</kbd><kbd class="key" data-key="X">X</kbd><kbd class="key" data-key="C">C</kbd><kbd class="key" data-key="V">V</kbd><kbd class="key" data-key="B">B</kbd><kbd class="key" data-key="N">N</kbd><kbd class="key" data-key="M">M</kbd></div>
            <div class="flex justify-center gap-1"><kbd class="key w-16" data-key="Ctrl">Ctrl</kbd><kbd class="key w-12" data-key="Alt">Alt</kbd><kbd class="key w-32" data-key="Space">Space</kbd><kbd class="key w-14" data-key="Shift">Shift</kbd><kbd class="key w-16" data-key="Enter">Enter</kbd></div>
        `;
        
        document.querySelectorAll('#shortcut-keyboard .key').forEach(key => {
            key.addEventListener('click', (e) => {
                var keyValue = e.target.getAttribute('data-key');
                if (!keyValue || currentShortcutIndex >= shortcutData.length) return;
                
                e.target.classList.add('pressed');
                setTimeout(() => e.target.classList.remove('pressed'), 150);
                userKeysPressed.push(keyValue);
                
                var correctAnswer = shortcutData[currentShortcutIndex].answer;
                var isMatch = true;
                for (var i = 0; i < userKeysPressed.length; i++) {
                    if (userKeysPressed[i] !== correctAnswer[i]) { isMatch = false; break; }
                }
                
                const feedbackEl = document.getElementById('shortcut-feedback');
                if (!isMatch) {
                    if(feedbackEl) feedbackEl.innerHTML = '<span class="text-rose-500 animate-shake inline-block"><i class="fa-solid fa-xmark"></i> Salah!</span>';
                    setTimeout(() => { userKeysPressed = []; if(feedbackEl) feedbackEl.innerHTML = ""; }, 1000);
                } else if (userKeysPressed.length === correctAnswer.length) {
                    if (window.LearningProgress) window.LearningProgress.markActivity('shortcut');
                    shortcutScore += 10;
                    const scoreEl2 = document.getElementById('shortcut-score');
                    if(scoreEl2) scoreEl2.innerText = shortcutScore;
                    if(feedbackEl) feedbackEl.innerHTML = '<span class="text-emerald-500 animate-pop inline-block"><i class="fa-solid fa-check"></i> Benar! +10</span>';
                    currentShortcutIndex++;
                    setTimeout(loadShortcutQuestion, 1000);
                } else {
                    if(feedbackEl) feedbackEl.innerHTML = '<span class="text-amber-500">Lanjutkan...</span>';
                }
            });
        });
    }

    loadShortcutQuestion();
}

function loadShortcutQuestion() {
    if (currentShortcutIndex >= shortcutData.length) {
        const qEl = document.getElementById('shortcut-question');
        const fEl = document.getElementById('shortcut-feedback');
        if(qEl) qEl.innerText = "Selesai! 🎉";
        if(fEl) fEl.innerHTML = `<span class="text-emerald-600">Skor Game: ${shortcutScore}</span>`;
        addGlobalScore(shortcutScore); 
        return;
    }
    var currentQ = shortcutData[currentShortcutIndex];
    
    const qEl = document.getElementById('shortcut-question');
    const countEl = document.getElementById('shortcut-q-count');
    const fEl = document.getElementById('shortcut-feedback');
    
    if(qEl) qEl.innerText = currentQ.question;
    if(countEl) countEl.innerText = (currentShortcutIndex + 1) + "/" + shortcutData.length;
    if(fEl) fEl.innerHTML = "";
    
    userKeysPressed = [];
    document.querySelectorAll('#shortcut-keyboard .key').forEach(k => k.classList.remove('pressed'));
}


// 2. KUIS MATERI INTERAKTIF (DIPERBANYAK & LEBIH KOMPLEKS)
const quizData = [
    // WORD
    { type: "multiple", question: "Apa ekstensi file Microsoft Word yang bisa diedit?", options: [".pdf", ".docx", ".exe", ".jpg"], correct: 1 },
    { type: "typing", question: "Ketikkan shortcut untuk menyimpan dokumen Word/Excel.", answer: "ctrl+s" },
    { type: "multiple", question: "Fitur untuk membuat surat massal di Word adalah...", options: ["Mail Merge", "Envelopes", "Watermark", "Macro"], correct: 0 },
    { type: "multiple", question: "Apa nama bagian Word yang berisi menu Home, Insert, Design?", options: ["Status Bar", "Ribbon", "Document Area", "Scrollbar"], correct: 1 },
    
    // EXCEL
    { type: "typing", question: "Ketikkan rumus Excel untuk menjumlahkan A1 sampai A5", answer: "=sum(a1:a5)" },
    { type: "multiple", question: "Fitur untuk mengunci baris di Excel agar tidak ter-scroll disebut...", options: ["Freeze Panes", "Lock Cell", "Protect Sheet", "Merge"], correct: 0 },
    { type: "multiple", question: "Fungsi Excel untuk mencari nilai rata-rata adalah...", options: ["SUM", "MAX", "MIN", "AVERAGE"], correct: 3 },
    { type: "typing", question: "Ketikkan rumus Excel untuk mencari nilai tertinggi dari A1 sampai A10", answer: "=max(a1:a10)" },
    { type: "multiple", question: "Setiap penulisan rumus di Excel WAJIB diawali dengan karakter...", options: ["+", "-", "=", "@"], correct: 2 },
    { type: "multiple", question: "Fungsi IF digunakan untuk...", options: ["Menghitung rata-rata", "Mengambil keputusan (True/False)", "Membuat grafik", "Menghapus data"], correct: 1 },

    // PPT
    { type: "multiple", question: "Efek perpindahan antar slide di PowerPoint disebut...", options: ["Animation", "Transition", "Motion Path", "Slide Master"], correct: 1 },
    { type: "multiple", question: "Tombol keyboard untuk memulai presentasi (Slide Show) dari awal adalah...", options: ["F1", "F5", "F12", "Esc"], correct: 1 },
    { type: "multiple", question: "Fitur untuk menambahkan logo di semua slide secara serentak adalah...", options: ["Slide Layout", "Slide Master", "Design Ideas", "Format Background"], correct: 1 },

    // GOOGLE WORKSPACE
    { type: "multiple", question: "Aplikasi Google yang digunakan untuk membuat spreadsheet adalah...", options: ["Google Docs", "Google Slides", "Google Sheets", "Google Drive"], correct: 2 },
    { type: "multiple", question: "Fitur di Google Docs untuk merevisi tanpa menghapus teks asli adalah...", options: ["Editing", "Suggestion", "Viewing", "Sharing"], correct: 1 },
    { type: "multiple", question: "Keunggulan utama Google Docs dibanding Ms Word adalah...", options: ["Bisa kolaborasi real-time", "Tidak butuh internet", "Lebih mahal", "Hanya bisa di PC"], correct: 0 },
    { type: "multiple", question: "Tombol untuk membagikan dokumen Google adalah...", options: ["Publish", "Share", "Send", "Export"], correct: 1 },
    { type: "multiple", question: "Aplikasi video conference yang terintegrasi dengan Google Slides adalah...", options: ["Zoom", "Teams", "Meet", "Skype"], correct: 2 }
];
let currentQuizIndex = 0; let quizScore = 0;

function startMateriQuiz() {
    document.body.classList.add('hide-nav');
    const arenaMenu = document.getElementById('arena-menu');
    const shortcutContainer = document.getElementById('shortcut-game-container');
    const typingContainer = document.getElementById('typing-game-container');
    const quizContainer = document.getElementById('quiz-game-container');
    
    if(arenaMenu) arenaMenu.classList.add('hidden');
    if(shortcutContainer) shortcutContainer.classList.add('hidden');
    if(typingContainer) typingContainer.classList.add('hidden');
    if(quizContainer) quizContainer.classList.remove('hidden');
    
    currentQuizIndex = 0; quizScore = 0;
    const scoreEl = document.getElementById('quiz-score');
    if(scoreEl) scoreEl.innerText = quizScore;
    loadQuizQuestion();
}

function loadQuizQuestion() {
    if (currentQuizIndex >= quizData.length) {
        const contentEl = document.getElementById('quiz-content');
        if(contentEl) {
            contentEl.innerHTML = `
                <div class="text-center py-10">
                    <i class="fa-solid fa-trophy text-6xl text-amber-500 mb-4 animate-bounce"></i>
                    <h3 class="text-2xl font-bold text-slate-800 mb-2">Kuis Selesai!</h3>
                    <p class="text-slate-600 mb-6">Skor yang Anda dapatkan: <b class="text-emerald-600 text-xl">${quizScore}</b> / ${quizData.length * 20}</p>
                </div>
            `;
        }
        const qCount = document.getElementById('quiz-q-count');
        if(qCount) qCount.innerText = `${quizData.length}/${quizData.length}`;
        addGlobalScore(quizScore); 
        return;
    }

    const q = quizData[currentQuizIndex];
    const qCount = document.getElementById('quiz-q-count');
    if(qCount) qCount.innerText = `${currentQuizIndex + 1}/${quizData.length}`;
    
    let html = `<p class="text-sm font-bold text-sky-500 mb-2 uppercase">Soal ${currentQuizIndex + 1}</p>
                <h3 class="text-lg font-bold text-slate-800 mb-6">${q.question}</h3>`;

    if (q.type === "multiple") {
        html += `<div class="space-y-3" id="quiz-options">`;
        q.options.forEach((opt, idx) => {
            html += `<button onclick="checkQuizMultiple(${idx}, ${q.correct})" class="w-full text-left p-3 border border-slate-200 rounded-xl hover:bg-slate-50 transition font-medium text-slate-700">${opt}</button>`;
        });
        html += `</div>`;
    } else if (q.type === "typing") {
        html += `
            <div class="flex flex-col gap-3">
                <input type="text" id="quiz-input" class="w-full p-3 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono text-lg" placeholder="Ketik jawaban..." onkeypress="if(event.key==='Enter') checkQuizTyping()">
                <button onclick="checkQuizTyping()" class="bg-sky-600 hover:bg-sky-700 text-white py-3 rounded-xl font-bold transition">Kirim Jawaban</button>
            </div>
        `;
    }

    html += `<div id="quiz-feedback" class="mt-4 text-sm font-bold hidden"></div>`;
    const contentEl = document.getElementById('quiz-content');
    if(contentEl) contentEl.innerHTML = html;
}

function checkQuizMultiple(selected, correct) {
    if (window.LearningProgress) window.LearningProgress.markActivity('quiz');
    const buttons = document.getElementById('quiz-options').querySelectorAll('button');
    buttons.forEach(btn => btn.disabled = true);
    const feedback = document.getElementById('quiz-feedback');

    if (selected === correct) {
        buttons[selected].classList.add('bg-emerald-100', 'border-emerald-500', 'text-emerald-800');
        feedback.innerHTML = '<span class="text-emerald-600"><i class="fa-solid fa-check-circle"></i> Benar! +20 Poin</span>';
        quizScore += 20;
        if(typeof confetti === 'function') confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
    } else {
        buttons[selected].classList.add('bg-rose-100', 'border-rose-500', 'text-rose-800');
        buttons[correct].classList.add('bg-emerald-100', 'border-emerald-500', 'text-emerald-800');
        feedback.innerHTML = '<span class="text-rose-600"><i class="fa-solid fa-times-circle"></i> Salah.</span>';
    }
    
    const scoreEl = document.getElementById('quiz-score');
    if(scoreEl) scoreEl.innerText = quizScore;
    feedback.classList.remove('hidden');
    
    currentQuizIndex++;
    setTimeout(loadQuizQuestion, 1500);
}

function checkQuizTyping() {
    const input = document.getElementById('quiz-input').value.trim().toLowerCase();
    if (input && window.LearningProgress) window.LearningProgress.markActivity('quiz');
    const correct = quizData[currentQuizIndex].answer.toLowerCase();
    const feedback = document.getElementById('quiz-feedback');
    
    document.getElementById('quiz-input').disabled = true;
    const btn = document.querySelector('button[onclick="checkQuizTyping()"]');
    if(btn) btn.disabled = true;

    // Hapus spasi agar rumus seperti "=sum(a1:a5)" dan "=sum(a1 : a5)" dianggap sama
    const cleanInput = input.replace(/\s+/g, '');
    const cleanCorrect = correct.replace(/\s+/g, '');

    if (cleanInput === cleanCorrect) {
        feedback.innerHTML = '<span class="text-emerald-600"><i class="fa-solid fa-check-circle"></i> Benar! +20 Poin</span>';
        quizScore += 20;
        if(typeof confetti === 'function') confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } });
    } else {
        feedback.innerHTML = `<span class="text-rose-600"><i class="fa-solid fa-times-circle"></i> Salah. Jawaban yang benar: <b>${quizData[currentQuizIndex].answer}</b></span>`;
    }
    
    const scoreEl = document.getElementById('quiz-score');
    if(scoreEl) scoreEl.innerText = quizScore;
    feedback.classList.remove('hidden');
    
    currentQuizIndex++;
    setTimeout(loadQuizQuestion, 2500); 
}

// 3. FUNGSI GLOBAL ARENA
function closeGame() {
    document.body.classList.remove('hide-nav');
    const arenaMenu = document.getElementById('arena-menu');
    const shortcutContainer = document.getElementById('shortcut-game-container');
    const quizContainer = document.getElementById('quiz-game-container');
    const typingContainer = document.getElementById('typing-game-container');
    
    if(arenaMenu) arenaMenu.classList.remove('hidden');
    if(shortcutContainer) shortcutContainer.classList.add('hidden');
    if(quizContainer) quizContainer.classList.add('hidden');
    if(typingContainer) typingContainer.classList.add('hidden');
}

function addGlobalScore(points) {
    if(points <= 0) return;
    
    let currentScore = parseInt(localStorage.getItem("student_score")) || 0;
    let newScore = currentScore + points;
    localStorage.setItem("student_score", newScore);
    if (window.StudentProgress) window.StudentProgress.saveCurrent();
    
    const dashScore = document.getElementById('dash-score');
    if(dashScore) dashScore.innerText = newScore;
    
    const name = localStorage.getItem("student_name");
    const cls = localStorage.getItem("student_class");
    if (typeof window.syncScoreToDatabase === 'function' && name) {
        window.syncScoreToDatabase(name, cls, newScore);
    }
    
    if(typeof confetti === 'function') confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
    alert(`🎉 Selamat! Anda mendapatkan tambahan ${points} poin.`);
}
