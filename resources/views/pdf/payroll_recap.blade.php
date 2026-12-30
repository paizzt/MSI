<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekapitulasi Gaji - {{ $monthName }} {{ $year }}</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 11)));
        $tableFontSize = max(6.5, min(9.5, round($pdfSize * 0.66, 1)));
        $thFontSize = max(6.5, min(9, round($tableFontSize - 0.3, 1)));

        $idMonths = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $now = \Carbon\Carbon::now();
        $printedDateId = $now->day . ' ' . ($idMonths[$now->month] ?? $now->format('F')) . ' ' . $now->year;
        $printedDateTimeId = $printedDateId . ', ' . $now->format('H:i');

        $totGajiPokok = 0; $totOperasional = 0; $totTunjangan = 0; $totThr = 0; $totLembur = 0;
        $totPenerimaan = 0; $totBpjsKes = 0; $totBpjsTk = 0; $totPajak = 0; $totPiutang = 0;
        $totAbsen = 0; $totLain = 0; $totPotongan = 0; $totBpjsPerusahaan = 0; $totThp = 0;
        foreach ($payrolls as $p) {
            $totGajiPokok += $p->gaji_pokok;
            $totOperasional += $p->operasional;
            $totTunjangan += $p->tunjangan_jabatan;
            $totThr += $p->thr;
            $totLembur += $p->lembur;
            $totPenerimaan += $p->total_penerimaan;
            $totBpjsKes += $p->bpjs_kesehatan;
            $totBpjsTk += $p->bpjs_ketenagakerjaan;
            $totPajak += $p->pajak;
            $totPiutang += ($p->piutang ?? 0) + ($p->potongan_pinjaman ?? 0);
            $totAbsen += ($p->potongan_keterlambatan ?? 0) + ($p->potongan_absen ?? 0);
            $totLain += $p->potongan_lainnya;
            $totPotongan += $p->total_potongan;
            $totBpjsPerusahaan += $p->total_bpjs_perusahaan;
            $totThp += $p->total_diterima;
        }
    @endphp
    <style>
        @page {
            margin: 1.4cm 1.3cm 2.0cm 1.3cm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: {!! $pdfFont !!};
            font-size: {{ $pdfSize }}px;
            color: #1e293b;
            margin: 0;
            padding: 0;
            line-height: 1.35;
        }

        .header-table {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2.5px solid #1f6e43;
            margin-bottom: 12px;
        }
        .header-table td {
            border: none;
            padding: 0 0 8px 0;
            vertical-align: middle;
        }
        .logo-img {
            max-height: 44px;
            max-width: 120px;
            margin-right: 10px;
        }
        .company-name {
            font-size: 14px;
            font-weight: bold;
            color: #1f6e43;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .company-addr {
            font-size: 8.5px;
            color: #475569;
            margin-top: 2px;
        }
        .doc-title {
            text-align: right;
        }
        .doc-title h2 {
            font-size: 14px;
            margin: 0;
            color: #0f172a;
            text-transform: uppercase;
        }
        .doc-title .period {
            font-size: 9.5px;
            color: #1f6e43;
            font-weight: bold;
            margin-top: 2px;
        }
        .doc-title .printed {
            font-size: 8px;
            color: #64748b;
            margin-top: 2px;
        }

        .kpi-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
        }
        .kpi-table td.kpi-cell {
            border: none;
            padding: 0 4px;
            width: 25%;
        }
        .kpi-table td.kpi-cell:first-child { padding-left: 0; }
        .kpi-table td.kpi-cell:last-child { padding-right: 0; }
        .kpi-card {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 6px 8px;
            text-align: center;
        }
        .kpi-label {
            font-size: 7.5px;
            text-transform: uppercase;
            font-weight: bold;
            color: #64748b;
            margin-bottom: 2px;
        }
        .kpi-val {
            font-size: 11px;
            font-weight: bold;
            color: #0f172a;
        }

        .table-data {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .table-data thead { display: table-header-group; }
        .table-data tfoot { display: table-footer-group; }
        .table-data tr { page-break-inside: avoid; }
        .table-data th {
            background-color: #1f6e43;
            color: #ffffff;
            font-size: {{ $thFontSize }}px;
            font-weight: bold;
            text-align: center;
            padding: 5px 3px;
            border: 1px solid #14532d;
            vertical-align: middle;
        }
        .table-data td {
            padding: 4px 3px;
            border: 1px solid #cbd5e1;
            font-size: {{ $tableFontSize }}px;
            vertical-align: middle;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }
        .table-data tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .text-right {
            text-align: right !important;
            white-space: nowrap;
        }
        .text-center {
            text-align: center !important;
        }
        .total-row td {
            background-color: #e2e8f0;
            font-weight: bold;
            border-top: 2px solid #475569;
            padding: 5px 3px;
        }

        .signature-wrap {
            margin-top: 20px;
            page-break-inside: avoid;
            width: 100%;
        }
        .signature-table { width: 100%; border-collapse: collapse; }
        .signature-table td { border: none; padding: 0; text-align: center; font-size: 9px; vertical-align: top; }
        .signature-space { height: 46px; }
        .signature-name { font-weight: bold; text-decoration: underline; color: #0f172a; }

        .pdf-footer {
            position: fixed;
            bottom: -1.3cm;
            left: 0;
            right: 0;
            height: 22px;
            border-top: 1px solid #cbd5e1;
            padding-top: 4px;
        }
        .pdf-footer-table { width: 100%; border-collapse: collapse; }
        .pdf-footer-table td { border: none; padding: 0; font-size: 8px; color: #64748b; }
        .page-num:after { content: "Halaman " counter(page); }
    </style>
</head>
<body>
    <div class="pdf-footer">
        <table class="pdf-footer-table">
            <tr>
                <td style="text-align: left; font-style: italic;">Dokumen ini dihasilkan secara otomatis oleh Sistem MSI</td>
                <td style="text-align: right; font-weight: bold;"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    <table class="header-table">
        <tr>
            <td style="width: 60%;">
                <table style="border-collapse: collapse; width: 100%;">
                    <tr>
                        @if(!empty($logoBase64))
                        <td style="width: 55px; padding: 0 10px 0 0; vertical-align: middle;">
                            <img src="{{ $logoBase64 }}" class="logo-img" alt="Logo">
                        </td>
                        @endif
                        <td style="padding: 0; vertical-align: middle;">
                            <div class="company-name">{{ $company->name ?? 'PT MEDICAL SOLUTION INDONESIA' }}</div>
                            <div class="company-addr">{{ $company->address ?? 'Makassar, Indonesia' }}</div>
                        </td>
                    </tr>
                </table>
            </td>
            <td style="width: 40%;" class="doc-title">
                <h2>REKAPITULASI GAJI KARYAWAN</h2>
                <div class="period">Periode: {{ $monthName }} {{ $year }}</div>
                <div class="printed">Dicetak: {{ $printedDateTimeId }}</div>
            </td>
        </tr>
    </table>

    <table class="kpi-table">
        <tr>
            <td class="kpi-cell">
                <div class="kpi-card">
                    <div class="kpi-label">Jumlah Karyawan</div>
                    <div class="kpi-val">{{ count($payrolls) }} Orang</div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card blue">
                    <div class="kpi-label">Total Penerimaan</div>
                    <div class="kpi-val" style="color: #1f6e43;">Rp {{ number_format($totPenerimaan, 0, ',', '.') }}</div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card red">
                    <div class="kpi-label">Total Potongan</div>
                    <div class="kpi-val" style="color: #dc2626;">Rp {{ number_format($totPotongan, 0, ',', '.') }}</div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card green">
                    <div class="kpi-label">Total Gaji Bersih (THP)</div>
                    <div class="kpi-val" style="color: #15803d;">Rp {{ number_format($totThp, 0, ',', '.') }}</div>
                </div>
            </td>
        </tr>
    </table>

    <table class="table-data">
        <thead>
            <tr>
                <th rowspan="2" style="width: 2.5%;">No</th>
                <th rowspan="2" style="width: 12.5%;">Nama Karyawan</th>
                <th rowspan="2" style="width: 8%;">Divisi / Jabatan</th>
                <th colspan="5">Penerimaan</th>
                <th rowspan="2" style="width: 6.5%;">Total Penerimaan</th>
                <th colspan="6">Potongan</th>
                <th rowspan="2" style="width: 6.5%;">Total Potongan</th>
                <th rowspan="2" style="width: 6%;">BPJS Perusahaan</th>
                <th rowspan="2" style="width: 7.5%;">Total Diterima (THP)</th>
            </tr>
            <tr>
                <th>Gaji Pokok</th>
                <th>Operasional</th>
                <th>T. Jabatan</th>
                <th>THR</th>
                <th>Lembur</th>
                <th>BPJS Kes</th>
                <th>BPJS TK</th>
                <th>Pajak</th>
                <th>Pinj./Piutang</th>
                <th>Telat/Absen</th>
                <th>Lainnya</th>
            </tr>
        </thead>
        <tbody>
            @forelse($payrolls as $index => $p)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td>
                        <strong>{{ $p->user->name ?? '-' }}</strong><br>
                        <span style="color: #64748b; font-size: {{ max(6, $tableFontSize - 0.8) }}px;">{{ $p->user->employee_id ?? $p->user->nik ?? '-' }}</span>
                    </td>
                    <td>
                        {{ $p->user->division->name ?? '-' }}<br>
                        <span style="color: #64748b; font-size: {{ max(6, $tableFontSize - 0.8) }}px;">{{ $p->user->position->name ?? '-' }}</span>
                    </td>
                    <td class="text-right">{{ number_format($p->gaji_pokok, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($p->operasional, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($p->tunjangan_jabatan, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($p->thr, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($p->lembur, 0, ',', '.') }}</td>
                    <td class="text-right" style="font-weight: bold; background-color: #f1f5f9;">{{ number_format($p->total_penerimaan, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($p->bpjs_kesehatan, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($p->bpjs_ketenagakerjaan, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($p->pajak, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format(($p->piutang ?? 0) + ($p->potongan_pinjaman ?? 0), 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format(($p->potongan_keterlambatan ?? 0) + ($p->potongan_absen ?? 0), 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($p->potongan_lainnya, 0, ',', '.') }}</td>
                    <td class="text-right" style="font-weight: bold; color: #b91c1c;">{{ number_format($p->total_potongan, 0, ',', '.') }}</td>
                    <td class="text-right" style="color: #1f6e43;">{{ number_format($p->total_bpjs_perusahaan, 0, ',', '.') }}</td>
                    <td class="text-right" style="font-weight: bold; color: #15803d;">{{ number_format($p->total_diterima, 0, ',', '.') }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="18" class="text-center" style="padding: 18px; color: #64748b;">Tidak ada data gaji untuk periode ini.</td>
                </tr>
            @endforelse
        </tbody>
        <tfoot>
            <tr class="total-row">
                <td colspan="3" class="text-center">TOTAL KESELURUHAN ({{ count($payrolls) }} KARYAWAN)</td>
                <td class="text-right">{{ number_format($totGajiPokok, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totOperasional, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totTunjangan, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totThr, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totLembur, 0, ',', '.') }}</td>
                <td class="text-right" style="background-color: #cbd5e1;">{{ number_format($totPenerimaan, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totBpjsKes, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totBpjsTk, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totPajak, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totPiutang, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totAbsen, 0, ',', '.') }}</td>
                <td class="text-right">{{ number_format($totLain, 0, ',', '.') }}</td>
                <td class="text-right" style="color: #dc2626;">{{ number_format($totPotongan, 0, ',', '.') }}</td>
                <td class="text-right" style="color: #1f6e43;">{{ number_format($totBpjsPerusahaan, 0, ',', '.') }}</td>
                <td class="text-right" style="color: #15803d;">{{ number_format($totThp, 0, ',', '.') }}</td>
            </tr>
        </tfoot>
    </table>

    <div class="signature-wrap">
        <table class="signature-table">
            <tr>
                <td style="width: 72%;"></td>
                <td style="width: 28%;">
                    <div>Makassar, {{ $printedDateId }}</div>
                    <div>Mengetahui &amp; Menyetujui,</div>
                    <div class="signature-space"></div>
                    <div class="signature-name">HRD &amp; Keuangan</div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>
