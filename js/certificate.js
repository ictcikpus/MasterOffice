// Sertifikat A4 portrait: satu halaman saat dicetak atau disimpan sebagai PDF.
window.generateCertificate = function (name, className, score, date, isPreview = false) {
    const certWindow = window.open('', '_blank');
    if (!certWindow) {
        alert('Izinkan pop-up untuk membuka sertifikat, lalu coba kembali.');
        return;
    }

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

    const certHTML = `<!doctype html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Sertifikat Master Office - ${escapeHTML(studentName)}</title>
    <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@600;700;800&family=Poppins:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        @page { size: A4 portrait; margin: 0; }
        * { box-sizing: border-box; }
        html { margin: 0; padding: 0; }
        body {
            margin: 0;
            min-height: 100vh;
            padding: 24px 12px;
            display: flex;
            flex-direction: column;
            align-items: center;
            gap: 16px;
            background: #e2e8f0;
            font-family: Poppins, Arial, sans-serif;
            color: #162a42;
        }
        .toolbar {
            width: min(100%, 210mm);
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            background: #fff;
            border-radius: 10px;
            padding: 12px 16px;
            box-shadow: 0 2px 12px #0f172a15;
            font-size: 12px;
        }
        .toolbar button {
            flex-shrink: 0;
            background: #0f3d67;
            color: #fff;
            border: 0;
            border-radius: 7px;
            padding: 10px 17px;
            font: 600 12px Poppins, Arial, sans-serif;
            cursor: pointer;
        }
        .certificate-page {
            width: 210mm;
            height: 296mm; /* Sisakan toleransi 1 mm untuk pembulatan mesin cetak. */
            flex-shrink: 0;
            padding: 9mm;
            background: #fff;
            position: relative;
            overflow: hidden;
            box-shadow: 0 14px 44px #0f172a30;
            print-color-adjust: exact;
            -webkit-print-color-adjust: exact;
        }
        .certificate-page::before {
            content: '';
            position: absolute;
            inset: 0;
            background:
                radial-gradient(ellipse at 50% 48%, #f8efd61a 0, transparent 65%),
                linear-gradient(135deg, #d8ab4e 0, transparent 22%, transparent 78%, #d8ab4e 100%);
            opacity: .2;
            pointer-events: none;
        }
        .certificate-inner {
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
        .ornament { position: absolute; width: 18mm; height: 18mm; pointer-events: none; }
        .ornament.tl { top: 4mm; left: 4mm; border-top: 2px solid #bd9145; border-left: 2px solid #bd9145; }
        .ornament.tr { top: 4mm; right: 4mm; border-top: 2px solid #bd9145; border-right: 2px solid #bd9145; }
        .ornament.bl { bottom: 4mm; left: 4mm; border-bottom: 2px solid #bd9145; border-left: 2px solid #bd9145; }
        .ornament.br { bottom: 4mm; right: 4mm; border-bottom: 2px solid #bd9145; border-right: 2px solid #bd9145; }
        .school-logo {
            display: block;
            height: 26mm;
            width: 26mm;
            object-fit: contain;
            margin: 0 auto 3mm;
        }
        .school-name { font-size: 10px; font-weight: 700; letter-spacing: 2.4px; color: #1e4265; }
        .rule { height: 2px; width: 32mm; background: #bb9244; margin: 4mm auto; }
        .cert-title {
            font: 800 43px/1.15 'Playfair Display', Georgia, serif;
            letter-spacing: 4px;
            margin: 0;
            color: #162d48;
        }
        .cert-subtitle {
            font-size: 11px;
            letter-spacing: 2.5px;
            text-transform: uppercase;
            color: #a67a2f;
            font-weight: 700;
            margin-top: 3mm;
        }
        .cert-content {
            min-height: 0;
            align-self: center;
            width: 100%;
            padding: 6mm 0;
        }
        .given-to { color: #64748b; font-size: 12px; letter-spacing: .4px; margin: 0 0 5mm; }
        .student-name {
            max-width: 100%;
            font: 700 ${nameFontSize}px/1.22 'Playfair Display', Georgia, serif;
            color: #172f49;
            overflow-wrap: anywhere;
            margin: 0 auto 3mm;
            padding: 0 0 3mm;
            border-bottom: 2px solid #c7a15b;
        }
        .student-class { color: #3b526b; font-size: 14px; font-weight: 600; margin: 0 0 7mm; }
        .description {
            max-width: 147mm;
            margin: 0 auto;
            color: #546579;
            font-size: 11.5px;
            line-height: 1.85;
        }
        .score-box {
            display: inline-block;
            margin-top: 8mm;
            padding: 3mm 11mm;
            background: #fff6df;
            border: 1px solid #c5a264;
            border-radius: 40px;
        }
        .score-label { display: block; text-transform: uppercase; font-size: 9px; letter-spacing: 1.4px; font-weight: 700; color: #a4772c; }
        .score-value { font: 700 23px/1.35 'Playfair Display', Georgia, serif; color: #17334f; }
        .certificate-footer {
            width: 100%;
            display: grid;
            grid-template-columns: 1fr 1.5fr;
            align-items: end;
            gap: 7mm;
            border-top: 1px solid #e2e8f0;
            padding-top: 5mm;
        }
        .qr-section { text-align: left; align-self: end; }
        .qr-section img { display: block; width: 24mm; height: 24mm; border: 1px solid #ddd; padding: 1mm; background: #fff; }
        .qr-caption { font-size: 9px; line-height: 1.4; color: #64748b; margin: 2mm 0 0; }
        .signature { text-align: center; }
        .signature-date { color: #475569; font-size: 11px; margin: 0 0 1mm; }
        .signature-role { font-size: 11px; margin: 0; color: #475569; }
        .signature-space { height: 16mm; }
        .signature-name { font: 700 15px 'Playfair Display', Georgia, serif; text-decoration: underline; text-underline-offset: 4px; margin: 0; }
        .nip { font-size: 9px; margin: 2mm 0 0; color: #64748b; }
        @media screen and (max-width: 820px) {
            body { align-items: flex-start; overflow-x: auto; }
            .toolbar { min-width: 210mm; }
        }
        @media print {
            html, body {
                width: 210mm;
                height: 297mm;
                min-height: 0;
                margin: 0;
                padding: 0;
                display: block;
                background: #fff;
                overflow: hidden;
            }
            .toolbar { display: none !important; }
            .certificate-page {
                width: 210mm;
                height: 296mm;
                margin: 0;
                padding: 9mm;
                box-shadow: none;
                break-before: avoid;
                break-after: avoid;
                break-inside: avoid;
            }
        }
    </style>
</head>
<body>
    <div class="toolbar">
        <span>Format A4 (potret) — 1 halaman. Untuk PDF, pilih <strong>Simpan sebagai PDF</strong>.</span>
        <button type="button" onclick="window.print()">Cetak / Simpan PDF</button>
    </div>
    <div class="certificate-page">
        <div class="certificate-inner">
            <span class="ornament tl"></span><span class="ornament tr"></span>
            <span class="ornament bl"></span><span class="ornament br"></span>
            <header>
                <img class="school-logo" src="${escapeHTML(logoUrl)}" alt="Logo sekolah">
                <div class="school-name">SMKN 1 CIKARANG PUSAT</div>
                <div class="rule"></div>
                <h1 class="cert-title">SERTIFIKAT</h1>
                <div class="cert-subtitle">Kelulusan Modul Master Office</div>
            </header>
            <main class="cert-content">
                <p class="given-to">Diberikan dengan bangga kepada</p>
                <div class="student-name">${escapeHTML(studentName)}</div>
                <p class="student-class">Kelas ${escapeHTML(studentClass)}</p>
                <p class="description">Sebagai penghargaan atas dedikasi dan keberhasilan dalam menyelesaikan modul pembelajaran Microsoft Office &amp; Google Workspace serta tugas praktik yang ditetapkan.</p>
                <div class="score-box">
                    <span class="score-label">Total Poin Pembelajaran</span>
                    <span class="score-value">${escapeHTML(finalScore)} Poin</span>
                </div>
            </main>
            <footer class="certificate-footer">
                <div class="qr-section">
                    <img src="${escapeHTML(qrUrl)}" alt="QR informasi sertifikat">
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
    <script>
        window.addEventListener('load', function () {
            if (!${JSON.stringify(!isPreview)}) return;
            var images = Array.from(document.images).map(function (img) {
                return img.complete ? Promise.resolve() : new Promise(function (resolve) {
                    img.addEventListener('load', resolve, { once: true });
                    img.addEventListener('error', resolve, { once: true });
                });
            });
            var ready = Promise.all([document.fonts ? document.fonts.ready : Promise.resolve()].concat(images));
            Promise.race([ready, new Promise(function (resolve) { setTimeout(resolve, 4500); })])
                .then(function () { setTimeout(function () { window.print(); }, 180); });
        });
    <\/script>
</body>
</html>`;

    certWindow.document.open();
    certWindow.document.write(certHTML);
    certWindow.document.close();
};

window.previewCertificate = function () {
    window.generateCertificate(
        'Nama Siswa (Contoh)', 'X TEI 1', 1500,
        new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }),
        true
    );
};
