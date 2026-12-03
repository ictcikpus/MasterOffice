// Sertifikat A4: preview dalam halaman yang sama, tanpa popup atau cetak otomatis.
(function () {
'use strict';
let current = null;

function saveProgress() {
    try { window.LearningProgress?.flush(); window.StudentProgress?.saveCurrent(); }
    catch (error) { console.warn('Penyimpanan progres sertifikat:', error); }
}

function closeCertificate() {
    if (!current) return;
    const state = current;
    current = null;
    if (state.url) URL.revokeObjectURL(state.url);
    if (state.observer) state.observer.disconnect();
    window.removeEventListener('resize', state.resize);
    document.removeEventListener('keydown', state.keydown);
    state.modal.remove();
    state.style.remove();
    document.body.classList.remove('mo-cert-open');
    if (state.previousFocus?.isConnected) state.previousFocus.focus({preventScroll:true});
}

window.generateCertificate = function (name, className, score, date, isPreview = false) {
    closeCertificate();
    saveProgress();
    const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[char]));
    const studentName = String(name ?? '').trim() || 'Nama Siswa';
    const studentClass = String(className ?? '').trim() || '-';
    const finalScore = Number.isFinite(Number(score)) ? Math.max(0, Number(score)) : 0;
    const today = date || new Date().toLocaleDateString('id-ID', {
        day: 'numeric', month: 'long', year: 'numeric'
    });
    const nameFontSize = studentName.length > 43 ? 24 : studentName.length > 28 ? 31 : 42;

    // QR berisi informasi sertifikat, bukan klaim verifikasi di server.
    const information = `Master Office | Nama: ${studentName} | Kelas: ${studentClass} | Skor: ${finalScore} | Tanggal: ${today}`;
    const qrUrl = 'https://api.qrserver.com/v1/create-qr-code/?size=170x170&data=' + encodeURIComponent(information);
    const logoUrl = new URL('assets/logo-sekolah.png', document.baseURI).href;

    const style = document.createElement('style');
    style.textContent = `
        body.mo-cert-open { overflow: hidden !important; }
        #mo-certificate-modal, #mo-certificate-modal * { box-sizing: border-box; }
        #mo-certificate-modal {
            position: fixed; inset: 0; z-index: 10000; display: flex; flex-direction: column;
            background: #e2e8f0; color: #162a42; font: 14px/1.5 Poppins, Arial, sans-serif;
            padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
        }
        #mo-certificate-modal .mo-cert-toolbar { flex: 0 0 auto; padding: 12px; background: #fff; border-bottom: 1px solid #cbd5e1; }
        #mo-certificate-modal .mo-cert-toolbar h2 { font-size: 17px; font-weight: 700; margin: 0 0 6px; }
        #mo-certificate-modal .mo-cert-actions { display: flex; flex-wrap: wrap; gap: 8px; }
        #mo-certificate-modal button, #mo-certificate-modal .mo-cert-link { background: #0f3d67; color: white; border: 0; border-radius: 8px; padding: 10px 13px; font: 600 13px/1.4 Poppins, Arial, sans-serif; text-decoration: none; cursor: pointer; }
        #mo-certificate-modal button:disabled { opacity: .55; cursor: wait; }
        #mo-certificate-modal .mo-cert-close { background: #e2e8f0; color: #162a42; margin-left: auto; }
        #mo-certificate-modal .mo-cert-hint { margin: 8px 0 0; font-size: 12px; color: #475569; overflow-wrap: anywhere; }
        #mo-certificate-modal [hidden] { display: none !important; }
        #mo-certificate-modal .mo-cert-scroll { flex: 1 1 auto; min-height: 0; overflow: auto; padding: 12px; -webkit-overflow-scrolling: touch; }
        #mo-certificate-modal .mo-cert-fit { position: relative; margin: 0 auto; overflow: hidden; box-shadow: 0 8px 28px #0f172a30; }
        #mo-certificate-modal .mo-cert-scale { position: absolute; top: 0; left: 0; transform-origin: top left; }
        .mo-cert-sheet, .mo-cert-sheet * { box-sizing: border-box; }
        .mo-cert-sheet { font: 14px/1.5 Poppins, Arial, sans-serif; color: #162a42; text-align: center; -webkit-text-size-adjust: 100%; }

.mo-cert-sheet {
            width: 210mm;
            height: 296mm; /* Sisakan toleransi 1 mm untuk pembulatan mesin cetak. */
            flex-shrink: 0;
            padding: 9mm;
            background: #fff;
            position: relative;
            overflow: hidden;
            box-shadow: none;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
        }

.mo-cert-sheet::before {
            content: '';
            position: absolute;
            inset: 0;
            background:
                radial-gradient(ellipse at 50% 48%, #f8efd61a 0, transparent 65%),
                linear-gradient(135deg, #d8ab4e 0, transparent 22%, transparent 78%, #d8ab4e 100%);
            opacity: .2;
            pointer-events: none;
        }

.mo-cert-sheet .certificate-inner {
            position: relative;
            width: 100%;
            height: 100%;
            border: 2.5px solid #183653;
            outline: 1px solid #bb9244;
            outline-offset: -8px;
            padding: 12mm 11mm 10mm;
            display: grid;
            grid-template-rows: auto minmax(0, 1fr) auto;
            text-align: center;
        }

.mo-cert-sheet .ornament { position: absolute; width: 18mm; height: 18mm; pointer-events: none; }

.mo-cert-sheet .ornament.tl { top: 4mm; left: 4mm; border-top: 2px solid #bd9145; border-left: 2px solid #bd9145; }

.mo-cert-sheet .ornament.tr { top: 4mm; right: 4mm; border-top: 2px solid #bd9145; border-right: 2px solid #bd9145; }

.mo-cert-sheet .ornament.bl { bottom: 4mm; left: 4mm; border-bottom: 2px solid #bd9145; border-left: 2px solid #bd9145; }

.mo-cert-sheet .ornament.br { bottom: 4mm; right: 4mm; border-bottom: 2px solid #bd9145; border-right: 2px solid #bd9145; }

.mo-cert-sheet .school-logo {
            display: block;
            height: 26mm;
            width: 26mm;
            object-fit: contain;
            margin: 0 auto 3mm;
        }

.mo-cert-sheet .school-name { font-size: 10px; font-weight: 700; letter-spacing: 2.4px; color: #1e4265; }

.mo-cert-sheet .rule { height: 2px; width: 32mm; background: #bb9244; margin: 4mm auto; }

.mo-cert-sheet .cert-title {
            font: 800 43px/1.15 'Playfair Display', Georgia, serif;
            letter-spacing: 4px;
            margin: 0;
            color: #162d48;
        }

.mo-cert-sheet .cert-subtitle {
            font-size: 11px;
            letter-spacing: 2.5px;
            text-transform: uppercase;
            color: #a67a2f;
            font-weight: 700;
            margin-top: 3mm;
        }

.mo-cert-sheet .cert-content {
            min-height: 0;
            align-self: center;
            width: 100%;
            padding: 6mm 0;
        }

.mo-cert-sheet .given-to { color: #64748b; font-size: 12px; letter-spacing: .4px; margin: 0 0 5mm; }

.mo-cert-sheet .student-name {
            max-width: 100%;
            font: 700 var(--mo-name-font, 42px)/1.22 'Playfair Display', Georgia, serif;
            color: #172f49;
            overflow-wrap: anywhere;
            margin: 0 auto 3mm;
            padding: 0 0 3mm;
            border-bottom: 2px solid #c7a15b;
        }

.mo-cert-sheet .student-class { color: #3b526b; font-size: 14px; font-weight: 600; margin: 0 0 7mm; }

.mo-cert-sheet .description {
            max-width: 147mm;
            margin: 0 auto;
            color: #546579;
            font-size: 11.5px;
            line-height: 1.85;
        }

.mo-cert-sheet .score-box {
            display: inline-block;
            margin-top: 8mm;
            padding: 3mm 11mm;
            background: #fff6df;
            border: 1px solid #c5a264;
            border-radius: 40px;
        }

.mo-cert-sheet .score-label { display: block; text-transform: uppercase; font-size: 9px; letter-spacing: 1.4px; font-weight: 700; color: #a4772c; }

.mo-cert-sheet .score-value { font: 700 23px/1.35 'Playfair Display', Georgia, serif; color: #17334f; }

.mo-cert-sheet .certificate-footer {
            width: 100%;
            display: grid;
            grid-template-columns: 1fr 1.5fr;
            align-items: end;
            gap: 7mm;
            border-top: 1px solid #e2e8f0;
            padding-top: 5mm;
        }

.mo-cert-sheet .qr-section { text-align: left; align-self: end; }

.mo-cert-sheet .qr-section img { display: block; width: 24mm; height: 24mm; border: 1px solid #ddd; padding: 1mm; background: #fff; }

.mo-cert-sheet .qr-caption { font-size: 9px; line-height: 1.4; color: #64748b; margin: 2mm 0 0; }

.mo-cert-sheet .signature { text-align: center; }

.mo-cert-sheet .signature-date { color: #475569; font-size: 11px; margin: 0 0 1mm; }

.mo-cert-sheet .signature-role { font-size: 11px; margin: 0; color: #475569; }

.mo-cert-sheet .signature-space { height: 16mm; }

.mo-cert-sheet .signature-name { font: 700 15px 'Playfair Display', Georgia, serif; text-decoration: underline; text-underline-offset: 4px; margin: 0; }

.mo-cert-sheet .nip { font-size: 9px; margin: 2mm 0 0; color: #64748b; }

        .mo-cert-sheet .cert-title { font-weight: 800; }
        .mo-cert-sheet .qr-section img { object-fit: contain; }
        .mo-cert-sheet .qr-section img[hidden] { display:none; }
        @media print {
            @page { size: A4 portrait; margin: 0; }
            html, body.mo-cert-open { width: 210mm !important; height: auto !important; min-height: 0 !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; background: white !important; display: block !important; }
            body.mo-cert-open > :not(#mo-certificate-modal) { display: none !important; }
            body.mo-cert-open #mo-certificate-modal { position: static !important; display: block !important; width: 210mm !important; height: 296mm !important; padding: 0 !important; margin: 0 !important; background: white !important; overflow: visible !important; }
            #mo-certificate-modal .mo-cert-toolbar { display: none !important; }
            #mo-certificate-modal .mo-cert-scroll, #mo-certificate-modal .mo-cert-fit, #mo-certificate-modal .mo-cert-scale { position: static !important; display: block !important; width: 210mm !important; height: 296mm !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; transform: none !important; box-shadow: none !important; }
            #mo-certificate-modal .mo-cert-sheet { width: 210mm !important; height: 296mm !important; margin: 0 !important; break-inside: avoid; page-break-inside: avoid; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
    `;
    document.head.appendChild(style);
    const modal = document.createElement('div');
    modal.id = 'mo-certificate-modal';
    modal.setAttribute('role','dialog');
    modal.setAttribute('aria-modal','true');
    modal.setAttribute('aria-label','Sertifikat Master Office');
    modal.innerHTML = `
        <div class="mo-cert-toolbar">
            <h2>${isPreview ? 'Preview Sertifikat Guru' : 'Sertifikat Master Office'}</h2>
            <div class="mo-cert-actions">
                <button type="button" data-action="print">Cetak / Simpan PDF</button>
                <button type="button" data-action="pdf">Siapkan file PDF</button>
                <a class="mo-cert-link" data-action="open" hidden target="_blank" rel="noopener">Buka PDF</a>
                <a class="mo-cert-link" data-action="download" hidden>Unduh PDF</a>
                <button type="button" data-action="share" hidden>Bagikan PDF</button>
                <button type="button" data-action="close" class="mo-cert-close">Tutup</button>
            </div>
            <p class="mo-cert-hint" role="status" aria-live="polite">A4 potret, satu halaman. Di iPhone gunakan Safari; setelah mencetak, gunakan Bagikan untuk menyimpan PDF ke File.</p>
        </div>
        <div class="mo-cert-scroll"><div class="mo-cert-fit"><div class="mo-cert-scale">
<div class="mo-cert-sheet" style="--mo-name-font:${nameFontSize}px">
        <div class="certificate-inner">
            <span class="ornament tl"></span><span class="ornament tr"></span>
            <span class="ornament bl"></span><span class="ornament br"></span>
            <div class="mo-cert-heading">
                <img class="school-logo" src="${escapeHTML(logoUrl)}" alt="Logo sekolah">
                <div class="school-name">SMKN 1 CIKARANG PUSAT</div>
                <div class="rule"></div>
                <h1 class="cert-title">SERTIFIKAT</h1>
                <div class="cert-subtitle">Kelulusan Modul Master Office</div>
            </div>
            <div class="cert-content">
                <p class="given-to">Diberikan dengan bangga kepada</p>
                <div class="student-name">${escapeHTML(studentName)}</div>
                <p class="student-class">Kelas ${escapeHTML(studentClass)}</p>
                <p class="description">Sebagai penghargaan atas dedikasi dan keberhasilan dalam menyelesaikan modul pembelajaran Microsoft Office &amp; Google Workspace serta tugas praktik yang ditetapkan.</p>
                <div class="score-box">
                    <span class="score-label">Total Poin Pembelajaran</span>
                    <span class="score-value">${escapeHTML(finalScore)} Poin</span>
                </div>
            </div>
            <footer class="certificate-footer">
                <div class="qr-section">
                    <img crossorigin="anonymous" src="${escapeHTML(qrUrl)}" alt="QR informasi sertifikat">
                    <p class="qr-caption">Pindai untuk melihat informasi sertifikat</p>
                </div>
                <div class="signature">
                    <p class="signature-date">Bekasi, ${escapeHTML(today)}</p>
                    <p class="signature-role">Guru Pengajar,</p>
                    <div class="signature-space"></div>
                    <p class="signature-name">Otib Subagja, S.Kom.</p>
                    <p class="nip">NIP. 199302102025211112</p>
                </div>
            </footer>
        </div>
    </div>

        </div></div></div>`;
    const previousFocus = document.activeElement;
    document.body.appendChild(modal);
    document.body.classList.add('mo-cert-open');
    const sheet = modal.querySelector('.mo-cert-sheet');
    const scroll = modal.querySelector('.mo-cert-scroll');
    const fit = modal.querySelector('.mo-cert-fit');
    const scale = modal.querySelector('.mo-cert-scale');
    const hint = modal.querySelector('.mo-cert-hint');
    const pdfButton = modal.querySelector('[data-action="pdf"]');
    const openLink = modal.querySelector('[data-action="open"]');
    const downloadLink = modal.querySelector('[data-action="download"]');
    const shareButton = modal.querySelector('[data-action="share"]');
    const state = { modal, style, previousFocus, url:null, observer:null };
    current = state;
    state.resize = function () {
        const width = sheet.offsetWidth, height = sheet.offsetHeight;
        if (!width || !height) return;
        const factor = Math.min(1, Math.max(1, scroll.clientWidth - 24) / width);
        fit.style.width = (width * factor) + 'px';
        fit.style.height = (height * factor) + 'px';
        scale.style.transform = 'scale(' + factor + ')';
    };
    state.keydown = e => { if (e.key === 'Escape') closeCertificate(); };
    state.resize();
    window.addEventListener('resize', state.resize);
    if (typeof ResizeObserver === 'function') {
        state.observer = new ResizeObserver(state.resize);
        state.observer.observe(scroll);
    }
    document.addEventListener('keydown', state.keydown);
    modal.querySelector('[data-action="close"]').addEventListener('click', closeCertificate);
    // Cetak hanya dari tap langsung, bukan dari callback load/timeout.
    modal.querySelector('[data-action="print"]').addEventListener('click', () => {
        saveProgress();
        try { window.print(); }
        catch (error) { hint.textContent = 'Cetak tidak tersedia. Coba Siapkan file PDF atau buka aplikasi melalui Safari.'; }
    });
    // Aset QR mungkin gagal saat jaringan lambat. Preview tetap muncul; tampilkan status jujur.
    const qr = sheet.querySelector('.qr-section img');
    const qrFailed = () => {
        qr.hidden = true;
        sheet.querySelector('.qr-caption').textContent = 'QR informasi belum tersedia (koneksi jaringan).';
    };
    qr.addEventListener('error', qrFailed);
    if (qr.complete && !qr.naturalWidth) qrFailed();
    function waitForImages() {
        const imgs = Array.from(sheet.querySelectorAll('img'));
        return Promise.race([Promise.all(imgs.map(img => img.complete ? Promise.resolve() : new Promise(resolve => {
            img.addEventListener('load', resolve, {once:true}); img.addEventListener('error', resolve, {once:true});
        }))), new Promise(resolve => setTimeout(resolve, 4500))]);
    }
    pdfButton.addEventListener('click', async () => {
        if (current !== state || pdfButton.disabled) return;
        if (typeof window.html2pdf !== 'function') {
            hint.textContent = 'Pustaka PDF belum tersedia. Gunakan Cetak / Simpan PDF melalui Safari.';
            return;
        }
        saveProgress();
        pdfButton.disabled = true;
        hint.textContent = 'Menyiapkan PDF satu halaman…';
        try {
            await waitForImages();
            if (current !== state) return;
            if (!qr.complete || !qr.naturalWidth) qrFailed();
            const worker = window.html2pdf().set({
                margin: 0, image: {type:'jpeg', quality:0.96},
                html2canvas: {scale:1.5, useCORS:true, backgroundColor:'#ffffff', imageTimeout:5000},
                jsPDF: {unit:'mm', format:'a4', orientation:'portrait'},
                pagebreak: {mode: []}
            }).from(sheet).toPdf();
            const pdf = await worker.get('pdf');
            if (!pdf || pdf.internal.getNumberOfPages() !== 1) throw new Error('Hasil PDF bukan satu halaman');
            const blob = pdf.output('blob');
            if (current !== state) return;
            if (state.url) URL.revokeObjectURL(state.url);
            state.url = URL.createObjectURL(blob);
            openLink.href = state.url;
            downloadLink.href = state.url;
            downloadLink.download = 'Sertifikat-Master-Office-' + studentName.replace(/[^a-zA-Z0-9 _-]/g,'_').slice(0,100) + '.pdf';
            openLink.hidden = false;
            downloadLink.hidden = false;
            // iOS: native Share Sheet, dipanggil hanya dari tap pengguna.
            try {
                state.pdfFile = new File([blob], downloadLink.download, {type:'application/pdf'});
                shareButton.hidden = !(typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare({files:[state.pdfFile]}));
            } catch (_) { shareButton.hidden = true; }
            hint.textContent = 'PDF siap. Ketuk Buka PDF lalu Bagikan → Simpan ke File, atau pilih Unduh PDF.';
        } catch (error) {
            console.warn('PDF sertifikat tidak dapat dibuat:', error);
            if (current === state) hint.textContent = 'PDF otomatis tidak tersedia. Gunakan Cetak / Simpan PDF pada Safari.';
        } finally { if (current === state) pdfButton.disabled = false; }
    });
    shareButton.addEventListener('click', () => {
        if (current !== state || !state.pdfFile) return;
        saveProgress();
        navigator.share({files:[state.pdfFile], title:'Sertifikat Master Office'}).catch(error => {
            if (error.name !== 'AbortError' && current === state) hint.textContent = 'Bagikan tidak tersedia. Gunakan Buka PDF atau Unduh PDF.';
        });
    });
    openLink.addEventListener('click', saveProgress);
    downloadLink.addEventListener('click', saveProgress);
    modal.querySelector('[data-action="close"]').focus({preventScroll:true});
};

window.previewCertificate = function () {
    window.generateCertificate('Nama Siswa (Contoh)', 'X TEI 1', 1500, undefined, true);
};
})();
