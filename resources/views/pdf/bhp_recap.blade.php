<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap Pengajuan BHP</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 11)));
        $tableFontSize = max(7.5, min(12, round($pdfSize * 0.80, 1)));
        $thFontSize = max(7, round($tableFontSize - 0.5, 1));

        $idMonths = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $monthNum = ($month && $month != 'Semua') ? (int) $month : 0;
        $monthName = $monthNum > 0 ? ($idMonths[$monthNum] ?? 'Semua Bulan') : 'Semua Bulan';
        $yearName = ($year ?? 'Semua') != 'Semua' ? $year : 'Semua Tahun';

        $now = \Carbon\Carbon::now();
        $printedDateId = $now->day . ' ' . ($idMonths[$now->month] ?? $now->format('F')) . ' ' . $now->year;
        $printedDateTimeId = $printedDateId . ', ' . $now->format('H:i');

        $totalReq = count($requests);
        $cntApproved = 0; $cntPending = 0; $cntRejected = 0;
        foreach ($requests as $r) {
            $st = strtolower((string) ($r->status ?? ''));
            if (str_contains($st, 'setuju')) $cntApproved++;
            elseif (str_contains($st, 'tolak')) $cntRejected++;
            else $cntPending++;
        }
    @endphp
    <style>
        @page {
            margin: 1.6cm 1.5cm 2.1cm 1.5cm;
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
            line-height: 1.4;
        }

        .doc-header {
            width: 100%;
            border-bottom: 2.5px solid #1e3a8a;
            padding-bottom: 10px;
            margin-bottom: 14px;
        }
        .doc-header td {
            border: none;
            padding: 0;
            vertical-align: bottom;
        }
        .doc-brand {
            font-size: 9px;
            font-weight: bold;
            color: #2563eb;
            text-transform: uppercase;
            letter-spacing: 1px;
            margin-bottom: 3px;
        }
        .doc-title {
            margin: 0;
            font-size: 15px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .doc-subtitle {
            margin: 3px 0 0 0;
            font-size: 9px;
            color: #475569;
        }
        .doc-meta {
            text-align: right;
            font-size: 8.5px;
            color: #475569;
            line-height: 1.5;
        }

        .kpi-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .kpi-table td.kpi-cell {
            border: none;
            padding: 0 5px;
            width: 25%;
        }
        .kpi-table td.kpi-cell:first-child { padding-left: 0; }
        .kpi-table td.kpi-cell:last-child { padding-right: 0; }
        .kpi-card {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 7px 10px;
            text-align: center;
        }
        .kpi-label {
            font-size: 7.5px;
            font-weight: bold;
            text-transform: uppercase;
            color: #64748b;
            margin-bottom: 3px;
        }
        .kpi-val {
            font-size: 13px;
            font-weight: bold;
            color: #0f172a;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 4px;
            table-layout: auto;
        }
        .data-table thead { display: table-header-group; }
        .data-table tfoot { display: table-footer-group; }
        .data-table tr { page-break-inside: avoid; page-break-after: auto; }
        .data-table th {
            background-color: #1e40af;
            color: #ffffff;
            font-weight: bold;
            text-transform: uppercase;
            font-size: {{ $thFontSize }}px;
            padding: 6px 6px;
            border: 1px solid #1e3a8a;
            text-align: center;
            vertical-align: middle;
        }
        .data-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 6px;
            text-align: left;
            font-size: {{ $tableFontSize }}px;
            vertical-align: top;
            word-wrap: break-word;
            overflow-wrap: break-word;
            line-height: 1.35;
        }
        .data-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .text-center { text-align: center !important; }
        .nowrap { white-space: nowrap; }
        .status-disetujui { color: #15803d; font-weight: bold; }
        .status-ditolak { color: #dc2626; font-weight: bold; }
        .status-menunggu { color: #b45309; font-weight: bold; }

        .signature-wrap {
            margin-top: 26px;
            page-break-inside: avoid;
            width: 100%;
        }
        .signature-table { width: 100%; border-collapse: collapse; }
        .signature-table td { border: none; padding: 0; }
        .signature-box {
            text-align: center;
            width: 230px;
            margin-left: auto;
            font-size: 9.5px;
            color: #1e293b;
        }
        .signature-box p { margin: 2px 0; }
        .signature-space { height: 52px; }
        .signature-name { font-weight: bold; text-decoration: underline; color: #0f172a; }

        .pdf-footer {
            position: fixed;
            bottom: -1.35cm;
            left: 0;
            right: 0;
            height: 22px;
            border-top: 1px solid #cbd5e1;
            padding-top: 5px;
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
                <td style="text-align: left; font-style: italic;">Dokumen ini dihasilkan secara otomatis oleh Sistem Sanzaya</td>
                <td style="text-align: right; font-weight: bold;"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    <table class="doc-header">
        <tr>
            <td style="width: 68%;">
                <div class="doc-brand">Sanzaya Group</div>
                <h2 class="doc-title">Rekapitulasi Pengajuan BHP (Bahan Medis Habis Pakai)</h2>
                <p class="doc-subtitle">
                    Periode: <strong>{{ $monthName }} {{ $yearName }}</strong> &nbsp;|&nbsp;
                    Filter Status: <strong>{{ $status ?? 'Semua' }}</strong>
                </p>
            </td>
            <td style="width: 32%;" class="doc-meta">
                <div><strong>Tanggal Cetak:</strong> {{ $printedDateTimeId }}</div>
                <div><strong>Total Pengajuan:</strong> {{ $totalReq }} data</div>
            </td>
        </tr>
    </table>

    <table class="kpi-table">
        <tr>
            <td class="kpi-cell">
                <div class="kpi-card">
                    <div class="kpi-label">Total Pengajuan</div>
                    <div class="kpi-val">{{ $totalReq }}</div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card green">
                    <div class="kpi-label">Disetujui</div>
                    <div class="kpi-val status-disetujui">{{ $cntApproved }}</div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card amber">
                    <div class="kpi-label">Menunggu</div>
                    <div class="kpi-val status-menunggu">{{ $cntPending }}</div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card red">
                    <div class="kpi-label">Ditolak</div>
                    <div class="kpi-val status-ditolak">{{ $cntRejected }}</div>
                </div>
            </td>
        </tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">No</th>
                <th style="width: 13%;">Nomor Pengajuan</th>
                <th style="width: 10%;">Tgl Pengajuan</th>
                <th style="width: 13%;">Pemohon</th>
                <th style="width: 11%;">Divisi</th>
                <th style="width: 16%;">Nama Barang</th>
                <th style="width: 15%;">Spesifikasi</th>
                <th style="width: 10%;">Tgl Target</th>
                <th style="width: 8%;">Status</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($requests as $index => $item)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td class="nowrap"><strong>{{ $item->request_number }}</strong></td>
                    <td class="text-center nowrap">{{ !empty($item->request_date) ? date('d-m-Y', strtotime($item->request_date)) : '-' }}</td>
                    <td>{{ $item->user->name ?? 'Unknown' }}</td>
                    <td>{{ $item->division_name }}</td>
                    <td><strong>{{ $item->product_name }}</strong></td>
                    <td>{{ $item->specifications }}</td>
                    <td class="text-center nowrap">{{ !empty($item->target_date) ? date('d-m-Y', strtotime($item->target_date)) : '-' }}</td>
                    <td class="text-center status-{{ strtolower((string) $item->status) }}">{{ $item->status }}</td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" class="text-center" style="padding: 18px; color: #64748b;">Tidak ada data pengajuan BHP pada periode ini.</td>
                </tr>
            @endforelse
        </tbody>
    </table>

    <div class="signature-wrap">
        <table class="signature-table">
            <tr>
                <td style="width: 65%;"></td>
                <td style="width: 35%;">
                    <div class="signature-box">
                        <p>Makassar, {{ $printedDateId }}</p>
                        <p>Mengetahui,</p>
                        <div class="signature-space"></div>
                        <p class="signature-name">Admin Logistik / Manager</p>
                    </div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>
