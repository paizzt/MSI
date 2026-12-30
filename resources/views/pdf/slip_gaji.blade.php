<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Slip Gaji - {{ $payroll->user?->name ?? 'Karyawan' }} - {{ $payroll->period_formatted }}</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(20, (int) request('size', 11)));
        $cellFontSize = max(8.5, min(12, round($pdfSize * 0.90, 1)));

        $jamLembur = (int) ($payroll->jumlah_jam_lembur ?: (($payroll->jumlah_lembur_weekday_pertama ?? 0) + ($payroll->jumlah_jam_lembur_weekday_berikutnya ?? 0) + ($payroll->jumlah_jam_lembur_sabtu ?? 0)));
        $tarifLembur = (float) ($payroll->tarif_lembur_per_jam ?: ($payroll->tarif_lembur_weekday_berikutnya ?? 20000));

        $jknPct = (float) ($payroll->tunjangan_jkn_persen ?? 5.0);
        $jkkPct = (float) ($payroll->tunjangan_jkk_persen ?? 0.24);
        $jkmPct = (float) ($payroll->tunjangan_jkm_persen ?? 0.30);
        $jhtPct = (float) ($payroll->tunjangan_jht_persen ?? 5.70);

        $jknVal = (float) ($payroll->tunjangan_jkn ?? 0);
        $jkkVal = (float) ($payroll->tunjangan_jkk ?? 0);
        $jkmVal = (float) ($payroll->tunjangan_jkm ?? 0);
        $jhtVal = (float) ($payroll->tunjangan_jht ?? 0);

        // Fallback untuk data lama sebelum kolom tunjangan_jkn..jht terisi
        $hasDetailedTunjangan = ($jknVal + $jkkVal + $jkmVal + $jhtVal) > 0;
        if (!$hasDetailedTunjangan && (float) $payroll->total_bpjs_perusahaan > 0) {
            $jknVal = (float) $payroll->bpjs_kesehatan_perusahaan;
            $jknPct = (float) ($payroll->bpjs_kesehatan_perusahaan_persen ?: 4.0);
            $jhtVal = (float) $payroll->bpjs_ketenagakerjaan_perusahaan;
            $jhtPct = (float) ($payroll->bpjs_ketenagakerjaan_perusahaan_persen ?: 4.24);
        }

        $jmlTerlambat = (int) ($payroll->jumlah_terlambat ?? 0);
        $tarifTerlambat = (float) ($payroll->tarif_potongan_terlambat ?: 20000);
        $potKeterlambatan = (float) ($payroll->potongan_keterlambatan ?? 0);
        $potAbsen = (float) ($payroll->potongan_absen ?? 0);
        if ($potKeterlambatan <= 0 && $jmlTerlambat > 0 && $potAbsen > 0) {
            $potKeterlambatan = $potAbsen;
            $potAbsen = 0;
        }
        $potPinjaman = (float) ($payroll->potongan_pinjaman ?? 0);

        $bpjsKesPct = $payroll->tanpa_potongan_bpjs ? 1.0 : (float) ($payroll->bpjs_kesehatan_persen ?: 1.0);
        $bpjsTkPct = $payroll->tanpa_potongan_bpjs ? 2.0 : (float) ($payroll->bpjs_ketenagakerjaan_persen ?: 2.0);

        $fmtPct = function ($val) {
            $s = number_format((float) $val, 2, ',', '.');
            $s = rtrim($s, '0');
            $s = rtrim($s, ',');
            return $s . '%';
        };
        $fmtRp = function ($val) {
            $n = (float) $val;
            return $n > 0 ? 'Rp ' . number_format($n, 0, ',', '.') : '-';
        };

        $statusKerja = $payroll->user?->employment_status
            ?: ($payroll->user?->position?->name ?? 'Karyawan');
        $employeeName = strtoupper($payroll->user?->name ?? 'Karyawan');
        $hrName = strtoupper($hrUser?->name ?? 'HRD & KEUANGAN');

        $rowNo = 1;
    @endphp
    <style>
        @page {
            margin: 1.4cm 1.5cm 1.8cm 1.5cm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: {!! $pdfFont !!};
            font-size: {{ $pdfSize }}px;
            color: #0f172a;
            margin: 0;
            padding: 0;
            background: #ffffff;
            line-height: 1.35;
        }

        .top-header {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        .top-header td {
            border: none;
            vertical-align: middle;
            padding: 0;
        }
        .logo-img {
            max-height: 58px;
            max-width: 185px;
        }
        .company-fallback {
            font-size: 16px;
            font-weight: bold;
            color: #1f4e21;
            text-transform: uppercase;
            letter-spacing: 0.4px;
        }
        .company-sub {
            font-size: 8.5px;
            color: #475569;
            margin-top: 2px;
        }
        .meta-table {
            width: 100%;
            border-collapse: collapse;
        }
        .meta-table td {
            border: none;
            padding: 2px 4px;
            font-size: {{ max(9, round($cellFontSize, 1)) }}px;
            color: #0f172a;
        }
        .meta-label {
            font-weight: bold;
            color: #1e293b;
            width: 44%;
            white-space: nowrap;
        }
        .meta-val {
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
        }

        .slip-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #cbd5e1;
        }
        .slip-table th,
        .slip-table td {
            padding: 5.5px 8px;
            font-size: {{ $cellFontSize }}px;
            border-bottom: 1px solid #e2e8f0;
            vertical-align: middle;
        }
        .section-bar td {
            background-color: #1f4e21;
            color: #ffffff;
            font-weight: bold;
            text-align: center;
            text-transform: uppercase;
            letter-spacing: 0.6px;
            font-size: {{ max(9.5, round($cellFontSize + 0.5, 1)) }}px;
            padding: 6px 8px;
            border: 1px solid #1f4e21;
        }
        .col-head th {
            background-color: #f1f5f9;
            color: #0f172a;
            font-weight: bold;
            text-transform: uppercase;
            font-size: {{ max(8.5, round($cellFontSize - 0.5, 1)) }}px;
            border-bottom: 1.5px solid #94a3b8;
            padding: 6px 8px;
        }
        .col-no {
            width: 7%;
            text-align: center;
        }
        .col-jenis {
            width: 43%;
            text-align: left;
        }
        .col-satuan {
            width: 12%;
            text-align: center;
        }
        .col-jumlah {
            width: 17%;
            text-align: right;
            white-space: nowrap;
        }
        .col-nominal {
            width: 21%;
            text-align: right;
            white-space: nowrap;
        }
        .row-muted {
            color: #334155;
        }
        .subtotal-bar td {
            background-color: #a9d08e;
            color: #0f172a;
            font-weight: bold;
            border-top: 1px solid #70ad47;
            border-bottom: 1px solid #70ad47;
            padding: 6px 8px;
        }
        .summary-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
            border: 1px solid #cbd5e1;
        }
        .summary-table td {
            padding: 5.5px 10px;
            font-size: {{ $cellFontSize }}px;
            border-bottom: 1px solid #e2e8f0;
        }
        .summary-table tr:last-child td {
            border-bottom: none;
        }
        .summary-label {
            font-weight: bold;
            color: #0f172a;
            width: 72%;
        }
        .summary-val {
            font-weight: bold;
            text-align: right;
            white-space: nowrap;
            width: 28%;
            color: #0f172a;
        }
        .summary-thp td {
            background-color: #e2efda;
            border-top: 1.5px solid #1f4e21;
            font-size: {{ max(10, round($cellFontSize + 1, 1)) }}px;
            padding: 7px 10px;
        }
        .terbilang-line {
            margin-top: 6px;
            font-size: {{ max(8.5, round($cellFontSize - 0.5, 1)) }}px;
            color: #334155;
            font-style: italic;
        }
        .notes-box {
            margin-top: 8px;
            padding: 6px 10px;
            border: 1px solid #cbd5e1;
            background-color: #f8fafc;
            font-size: {{ max(8.5, round($cellFontSize - 0.5, 1)) }}px;
            color: #334155;
        }

        .signatures-wrap {
            margin-top: 22px;
            page-break-inside: avoid;
        }
        .signatures {
            width: 100%;
            border-collapse: collapse;
        }
        .signatures td {
            border: none;
            width: 50%;
            text-align: center;
            vertical-align: top;
            padding: 0 12px;
        }
        .sig-role {
            font-weight: bold;
            font-size: {{ max(9.5, round($cellFontSize, 1)) }}px;
            color: #0f172a;
            margin-bottom: 8px;
            text-transform: uppercase;
        }
        .sig-qr-box {
            height: 92px;
            line-height: 92px;
            margin-bottom: 6px;
        }
        .sig-qr-img {
            width: 86px;
            height: 86px;
            vertical-align: middle;
        }
        .sig-name {
            font-weight: bold;
            font-size: {{ max(9.5, round($cellFontSize, 1)) }}px;
            color: #0f172a;
            text-transform: uppercase;
        }

        .pdf-footer {
            position: fixed;
            bottom: -1.1cm;
            left: 0;
            right: 0;
            height: 20px;
            border-top: 1px solid #cbd5e1;
            padding-top: 4px;
        }
        .pdf-footer-table {
            width: 100%;
            border-collapse: collapse;
        }
        .pdf-footer-table td {
            border: none;
            padding: 0;
            font-size: 8px;
            color: #64748b;
        }
        .page-num:after {
            content: "Halaman " counter(page);
        }
    </style>
</head>
<body>
    <div class="pdf-footer">
        <table class="pdf-footer-table">
            <tr>
                <td style="text-align: left; font-style: italic;">Slip Gaji Resmi &bull; {{ $company->name ?? 'PT MEDICAL SOLUTION INDONESIA' }} &bull; Bersifat Rahasia</td>
                <td style="text-align: right; font-weight: bold;"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    <!-- Header: Logo Kiri & Identitas Kanan -->
    <table class="top-header">
        <tr>
            <td style="width: 54%;">
                @if(!empty($logoBase64))
                    <img src="{{ $logoBase64 }}" class="logo-img" alt="Logo Perusahaan">
                @else
                    <div class="company-fallback">{{ $company->name ?? 'PT MEDICAL SOLUTION INDONESIA' }}</div>
                @endif
                <div class="company-sub">
                    {{ $company->name ?? 'PT MEDICAL SOLUTION INDONESIA' }}
                    @if(!empty($company->address)) &bull; {{ $company->address }} @endif
                </div>
            </td>
            <td style="width: 46%;">
                <table class="meta-table">
                    <tr>
                        <td class="meta-label">NAMA KARYAWAN</td>
                        <td class="meta-val">{{ $employeeName }}</td>
                    </tr>
                    <tr>
                        <td class="meta-label">PERIODE</td>
                        <td class="meta-val">{{ strtoupper($payroll->period_formatted) }}</td>
                    </tr>
                    <tr>
                        <td class="meta-label">STATUS</td>
                        <td class="meta-val">{{ strtoupper($statusKerja) }}</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <!-- Tabel Slip Gaji -->
    <table class="slip-table">
        <!-- PENERIMAAN -->
        <tr class="section-bar">
            <td colspan="5">PENERIMAAN</td>
        </tr>
        <tr class="col-head">
            <th class="col-no">NO</th>
            <th class="col-jenis">JENIS</th>
            <th class="col-satuan">SATUAN</th>
            <th class="col-jumlah">JUMLAH</th>
            <th class="col-nominal">NOMINAL</th>
        </tr>
        <tbody>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">GAJI POKOK</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtRp($payroll->gaji_pokok) }}</td>
                <td class="col-nominal">{{ $fmtRp($payroll->gaji_pokok) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">OPERASIONAL</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtRp($payroll->operasional) }}</td>
                <td class="col-nominal">{{ $fmtRp($payroll->operasional) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">JAM LEMBUR</td>
                <td class="col-satuan">{{ $jamLembur > 0 ? $jamLembur . ' Jam' : '-' }}</td>
                <td class="col-jumlah">{{ $jamLembur > 0 ? $jamLembur : '-' }}</td>
                <td class="col-nominal">{{ $fmtRp($payroll->lembur) }}</td>
            </tr>
            @if((float) $payroll->tunjangan_jabatan > 0)
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">TUNJANGAN JABATAN</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtRp($payroll->tunjangan_jabatan) }}</td>
                <td class="col-nominal">{{ $fmtRp($payroll->tunjangan_jabatan) }}</td>
            </tr>
            @endif
            @if((float) $payroll->thr > 0)
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">THR</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtRp($payroll->thr) }}</td>
                <td class="col-nominal">{{ $fmtRp($payroll->thr) }}</td>
            </tr>
            @endif
            <tr class="row-muted">
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">TUNJANGAN JKN</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtPct($jknPct) }}</td>
                <td class="col-nominal">{{ $fmtRp($jknVal) }}</td>
            </tr>
            <tr class="row-muted">
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">TUNJANGAN JKK</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtPct($jkkPct) }}</td>
                <td class="col-nominal">{{ $fmtRp($jkkVal) }}</td>
            </tr>
            <tr class="row-muted">
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">TUNJANGAN JKM</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtPct($jkmPct) }}</td>
                <td class="col-nominal">{{ $fmtRp($jkmVal) }}</td>
            </tr>
            <tr class="row-muted">
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">TUNJANGAN JHT</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtPct($jhtPct) }}</td>
                <td class="col-nominal">{{ $fmtRp($jhtVal) }}</td>
            </tr>
            <tr class="subtotal-bar">
                <td colspan="4" style="text-align: right;">TOTAL PENERIMAAN</td>
                <td class="col-nominal">Rp {{ number_format($payroll->total_penerimaan, 0, ',', '.') }}</td>
            </tr>
        </tbody>

        <!-- POTONGAN -->
        <tr class="section-bar">
            <td colspan="5">POTONGAN</td>
        </tr>
        <tbody>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">KETERLAMBATAN</td>
                <td class="col-satuan">{{ $jmlTerlambat > 0 ? $jmlTerlambat . ' Kali' : '-' }}</td>
                <td class="col-jumlah">{{ $jmlTerlambat > 0 ? 'Rp ' . number_format($tarifTerlambat, 0, ',', '.') : '-' }}</td>
                <td class="col-nominal">{{ $fmtRp($potKeterlambatan) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">IURAN BPJS KESEHATAN</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtPct($bpjsKesPct) }}</td>
                <td class="col-nominal">{{ $fmtRp($payroll->bpjs_kesehatan) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">IURAN BPJS KETENAGAKERJAAN</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">{{ $fmtPct($bpjsTkPct) }}</td>
                <td class="col-nominal">{{ $fmtRp($payroll->bpjs_ketenagakerjaan) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">POTONGAN PINJAMAN</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">-</td>
                <td class="col-nominal">{{ $fmtRp($potPinjaman) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">PAJAK</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">-</td>
                <td class="col-nominal">{{ $fmtRp($payroll->pajak) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">POTONGAN ABSEN</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">-</td>
                <td class="col-nominal">{{ $fmtRp($potAbsen) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">PIUTANG</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">-</td>
                <td class="col-nominal">{{ $fmtRp($payroll->piutang) }}</td>
            </tr>
            <tr>
                <td class="col-no">{{ $rowNo++ }}</td>
                <td class="col-jenis">POTONGAN LAINNYA</td>
                <td class="col-satuan"></td>
                <td class="col-jumlah">-</td>
                <td class="col-nominal">{{ $fmtRp($payroll->potongan_lainnya) }}</td>
            </tr>
            <tr class="subtotal-bar">
                <td colspan="4" style="text-align: right;">TOTAL DITERIMA</td>
                <td class="col-nominal">Rp {{ number_format($payroll->total_diterima, 0, ',', '.') }}</td>
            </tr>
        </tbody>
    </table>

    <!-- Ringkasan Akhir -->
    <table class="summary-table">
        <tr>
            <td class="summary-label">TOTAL POTONGAN</td>
            <td class="summary-val" style="color: #b91c1c;">Rp {{ number_format($payroll->total_potongan, 0, ',', '.') }}</td>
        </tr>
        <tr>
            <td class="summary-label">TOTAL BPJS YANG DIBAYARKAN PERUSAHAAN</td>
            <td class="summary-val" style="color: #1f6e43;">Rp {{ number_format($payroll->total_bpjs_perusahaan, 0, ',', '.') }}</td>
        </tr>
        <tr class="summary-thp">
            <td class="summary-label" style="color: #1f4e21;">TOTAL DITERIMA KARYAWAN</td>
            <td class="summary-val" style="color: #1f4e21;">Rp {{ number_format($payroll->total_diterima, 0, ',', '.') }}</td>
        </tr>
    </table>

    <div class="terbilang-line">
        Terbilang: <strong>{{ $terbilang }}</strong>
    </div>

    @if(!empty($payroll->notes))
    <div class="notes-box">
        <strong>Catatan:</strong> {{ $payroll->notes }}
    </div>
    @endif

    <!-- Tanda Tangan QR -->
    <div class="signatures-wrap">
        <table class="signatures">
            <tr>
                <td>
                    <div class="sig-role">KARYAWAN</div>
                    <div class="sig-qr-box">
                        @if(!empty($employeeQrBase64))
                            <img src="data:image/svg+xml;base64,{{ $employeeQrBase64 }}" class="sig-qr-img" alt="QR Karyawan">
                        @endif
                    </div>
                    <div class="sig-name">{{ $employeeName }}</div>
                </td>
                <td>
                    <div class="sig-role">HR</div>
                    <div class="sig-qr-box">
                        @if(!empty($hrQrBase64))
                            <img src="data:image/svg+xml;base64,{{ $hrQrBase64 }}" class="sig-qr-img" alt="QR HR">
                        @endif
                    </div>
                    <div class="sig-name">{{ $hrName }}</div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>
