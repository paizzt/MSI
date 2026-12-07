<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Form Pengajuan BHP</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 12)));

        $idMonths = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $formatIdDate = function ($val) use ($idMonths) {
            if (empty($val)) return '-';
            try {
                $c = \Carbon\Carbon::parse($val);
                return $c->day . ' ' . ($idMonths[$c->month] ?? $c->format('F')) . ' ' . $c->year;
            } catch (\Throwable $e) {
                return (string) $val;
            }
        };
        $now = \Carbon\Carbon::now();
        $printedDateId = $now->day . ' ' . ($idMonths[$now->month] ?? $now->format('F')) . ' ' . $now->year;
        $stLower = strtolower((string) ($bhp->status ?? 'menunggu'));
        $stColor = str_contains($stLower, 'setuju') ? '#15803d' : (str_contains($stLower, 'tolak') ? '#b91c1c' : '#b45309');
    @endphp
    <style>
        @page {
            margin: 1.8cm 1.8cm 2.2cm 1.8cm;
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
            line-height: 1.45;
        }

        .doc-header {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2.5px solid #1e3a8a;
            margin-bottom: 18px;
        }
        .doc-header td {
            border: none;
            padding: 0 0 10px 0;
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
            font-size: 16px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
        }
        .doc-subtitle {
            margin: 3px 0 0 0;
            font-size: 9.5px;
            color: #475569;
        }
        .status-text {
            font-size: 10px;
            font-weight: bold;
            text-transform: uppercase;
            color: {{ $stColor }};
        }
        .status-label {
            font-size: 8.5px;
            color: #475569;
            display: block;
            margin-bottom: 1px;
        }

        table.detail-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 8px;
            margin-bottom: 22px;
        }
        .detail-table tr {
            page-break-inside: avoid;
        }
        .detail-table td {
            border: 1px solid #cbd5e1;
            padding: 9px 11px;
            vertical-align: top;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }
        .detail-table td.field-label {
            width: 32%;
            background-color: #f8fafc;
            font-weight: bold;
            color: #334155;
        }
        .detail-table td.field-value {
            width: 68%;
            color: #0f172a;
        }

        .approval-section {
            margin-top: 28px;
            page-break-inside: avoid;
        }
        .approval-date {
            text-align: right;
            font-size: 10px;
            color: #334155;
            margin-bottom: 14px;
        }
        table.approval-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #cbd5e1;
        }
        .approval-table th {
            width: 33.33%;
            background-color: #1e40af;
            color: #ffffff;
            font-size: 9.5px;
            font-weight: bold;
            text-transform: uppercase;
            padding: 7px 6px;
            border: 1px solid #1e3a8a;
            text-align: center;
        }
        .approval-table td {
            width: 33.33%;
            border: 1px solid #cbd5e1;
            padding: 12px 8px;
            text-align: center;
            vertical-align: bottom;
        }
        .sign-box-space {
            height: 76px;
        }
        .sign-name {
            font-weight: bold;
            text-decoration: underline;
            color: #0f172a;
            margin-top: 6px;
        }
        .sign-role {
            font-size: 9px;
            color: #64748b;
            margin-top: 2px;
        }

        .pdf-footer {
            position: fixed;
            bottom: -1.4cm;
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
            <td style="width: 72%;">
                <div class="doc-brand">Sanzaya Group</div>
                <div class="doc-title">FORM PENGAJUAN BARANG HABIS PAKAI (BHP)</div>
                @if(!empty($bhp->request_number))
                    <div class="doc-subtitle">Nomor Pengajuan: <strong>{{ $bhp->request_number }}</strong></div>
                @endif
            </td>
            <td style="width: 28%; text-align: right;">
                <span class="status-label">Status Pengajuan</span>
                <span class="status-text">{{ $bhp->status ?? 'Menunggu' }}</span>
            </td>
        </tr>
    </table>

    <table class="detail-table">
        <tr>
            <td class="field-label">Nama Pemohon</td>
            <td class="field-value"><strong>{{ $bhp->user->name ?? '-' }}</strong></td>
        </tr>
        <tr>
            <td class="field-label">Divisi / Departemen</td>
            <td class="field-value">{{ $bhp->division_name ?? $bhp->department ?? '-' }}</td>
        </tr>
        <tr>
            <td class="field-label">Tanggal Pengajuan</td>
            <td class="field-value">{{ $formatIdDate($bhp->request_date) }}</td>
        </tr>
        <tr>
            <td class="field-label">Target Dibutuhkan</td>
            <td class="field-value">{{ $formatIdDate($bhp->target_date) }}</td>
        </tr>
        <tr>
            <td class="field-label">Nama Barang</td>
            <td class="field-value"><strong>{{ $bhp->product_name }}</strong></td>
        </tr>
        <tr>
            <td class="field-label">Spesifikasi &amp; Jumlah</td>
            <td class="field-value" style="white-space: pre-wrap;">{{ $bhp->specifications }}</td>
        </tr>
    </table>

    <div class="approval-section">
        <div class="approval-date">Makassar, {{ $printedDateId }}</div>
        <table class="approval-table">
            <thead>
                <tr>
                    <th>Dibuat Oleh</th>
                    <th>Diperiksa Oleh</th>
                    <th>Disetujui Oleh</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>
                        <div class="sign-box-space"></div>
                        <div class="sign-name">{{ $bhp->user->name ?? 'Pemohon' }}</div>
                        <div class="sign-role">Pemohon</div>
                    </td>
                    <td>
                        <div class="sign-box-space"></div>
                        <div class="sign-name">Manager</div>
                        <div class="sign-role">Pemeriksa</div>
                    </td>
                    <td>
                        @if($bhp->status == 'Disetujui')
                            <div style="margin-bottom: 4px;">
                                <img src="data:image/svg+xml;base64, {!! $qrCode !!}" width="72" height="72" />
                            </div>
                            <div class="sign-name">{{ $bhp->approver->name ?? 'Finance' }}</div>
                            <div class="sign-role">{{ $formatIdDate($bhp->updated_at) }}</div>
                        @else
                            <div class="sign-box-space" style="padding-top: 28px; color: #94a3b8; font-weight: bold;">(Menunggu Persetujuan)</div>
                            <div class="sign-name">Finance</div>
                            <div class="sign-role">Penyetuju</div>
                        @endif
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</body>
</html>
