<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Slip Gaji - {{ $payroll->user?->name ?? 'Karyawan' }} - {{ $payroll->period_formatted }}</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 11)));
        $cellFontSize = max(8.5, min(12.5, round($pdfSize * 0.92, 1)));

        $idMonths = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $payDateObj = $payroll->payment_date ? \Carbon\Carbon::parse($payroll->payment_date) : \Carbon\Carbon::now();
        $payDateId = $payDateObj->day . ' ' . ($idMonths[$payDateObj->month] ?? $payDateObj->format('F')) . ' ' . $payDateObj->year;
        $now = \Carbon\Carbon::now();
        $printedDateId = $now->day . ' ' . ($idMonths[$now->month] ?? $now->format('F')) . ' ' . $now->year;
    @endphp
    <style>
        @page {
            margin: 1.6cm 1.6cm 2.0cm 1.6cm;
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
            background: #ffffff;
            line-height: 1.4;
        }

        .header-table {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2.5px solid #1e3a8a;
            margin-bottom: 14px;
        }
        .header-table td {
            border: none;
            padding: 0 0 10px 0;
            vertical-align: middle;
        }
        .logo-img {
            max-height: 52px;
            max-width: 145px;
            margin-bottom: 4px;
        }
        .company-name {
            font-size: 14px;
            font-weight: bold;
            color: #1e3a8a;
            margin-bottom: 2px;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .company-address {
            font-size: 8.5px;
            color: #475569;
            line-height: 1.35;
        }
        .doc-title {
            text-align: right;
        }
        .doc-title h2 {
            font-size: 15px;
            margin: 0;
            color: #0f172a;
            letter-spacing: 0.6px;
        }
        .doc-title .period {
            font-size: 10.5px;
            color: #1d4ed8;
            font-weight: bold;
            margin-top: 3px;
        }
        .doc-title .ref-no {
            font-size: 8.5px;
            color: #64748b;
            margin-top: 2px;
        }

        .employee-box {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 9px 12px;
            margin-bottom: 14px;
        }
        .employee-info {
            width: 100%;
            border-collapse: collapse;
        }
        .employee-info td {
            font-size: {{ max(8.5, round($cellFontSize - 0.5, 1)) }}px;
            padding: 2.5px 4px;
            border: none;
            vertical-align: top;
        }
        .employee-info .label {
            color: #64748b;
            width: 17%;
        }
        .employee-info .colon {
            width: 2%;
            color: #94a3b8;
            text-align: center;
        }
        .employee-info .value {
            font-weight: bold;
            color: #0f172a;
            width: 31%;
        }

        .two-col-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .two-col-table > tbody > tr > td,
        .two-col-table > tr > td {
            border: none;
            width: 50%;
            vertical-align: top;
        }
        .col-left { padding: 0 7px 0 0; }
        .col-right { padding: 0 0 0 7px; }

        .salary-table {
            width: 100%;
            border-collapse: collapse;
            border: 1px solid #cbd5e1;
        }
        .salary-table th {
            background-color: #1e40af;
            color: #ffffff;
            font-size: 9px;
            font-weight: bold;
            text-align: left;
            padding: 6px 8px;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            border: 1px solid #1e3a8a;
        }
        .salary-table td {
            padding: 5.5px 8px;
            font-size: {{ $cellFontSize }}px;
            border-bottom: 1px solid #e2e8f0;
            color: #1e293b;
        }
        .salary-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .salary-table .subtotal-row td {
            background-color: #f1f5f9;
            font-weight: bold;
            border-top: 1.5px solid #1e3a8a;
            border-bottom: 1px solid #cbd5e1;
            color: #0f172a;
            padding: 6.5px 8px;
        }
        .text-right {
            text-align: right !important;
            white-space: nowrap;
        }

        .bpjs-company-box {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 8px 12px;
            margin-bottom: 12px;
            font-size: 9px;
            color: #0f172a;
            page-break-inside: avoid;
        }
        .bpjs-company-box table {
            width: 100%;
            border-collapse: collapse;
        }
        .bpjs-company-box td {
            border: none;
            padding: 0;
        }

        .thp-box {
            background-color: #ffffff;
            border: 2px solid #1e3a8a;
            padding: 11px 14px;
            margin-bottom: 14px;
            page-break-inside: avoid;
        }
        .thp-box table {
            width: 100%;
            border-collapse: collapse;
        }
        .thp-box td {
            border: none;
            padding: 0;
        }
        .thp-label {
            font-size: 10.5px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .thp-value {
            font-size: 17px;
            font-weight: bold;
            color: #0f172a;
            text-align: right;
            white-space: nowrap;
        }
        .terbilang-text {
            font-size: 9.5px;
            font-style: italic;
            color: #475569;
            margin-top: 4px;
        }

        .notes-box {
            margin-bottom: 14px;
            font-size: 9.5px;
            color: #334155;
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 7px 10px;
            page-break-inside: avoid;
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
            text-align: center;
            font-size: 9.5px;
            vertical-align: top;
            width: 50%;
            padding: 0 12px;
        }
        .sign-space {
            height: 54px;
        }
        .sign-name {
            font-weight: bold;
            text-decoration: underline;
            color: #0f172a;
        }
        .sign-title {
            color: #64748b;
            font-size: 9px;
            margin-top: 2px;
        }

        .pdf-footer {
            position: fixed;
            bottom: -1.3cm;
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
                <td style="text-align: left; font-style: italic;">Dokumen ini dihasilkan secara otomatis oleh Sistem Sanzaya &bull; Bersifat Rahasia</td>
                <td style="text-align: right; font-weight: bold;"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    <!-- Header -->
    <table class="header-table">
        <tr>
            <td style="width: 60%;">
                @if(!empty($logoBase64))
                    <img src="{{ $logoBase64 }}" class="logo-img" alt="Logo"><br>
                @endif
                <div class="company-name">{{ $company->name ?? 'SANZAYA GROUP' }}</div>
                <div class="company-address">
                    {{ $company->address ?? 'Makassar, Indonesia' }}
                    @if(!empty($company->phone)) &bull; Telp: {{ $company->phone }} @endif
                </div>
            </td>
            <td style="width: 40%;" class="doc-title">
                <h2>SLIP GAJI KARYAWAN</h2>
                <div class="period">Periode: {{ $payroll->period_formatted }}</div>
                <div class="ref-no">
                    No. Ref: PAY/{{ $payroll->period_year }}/{{ str_pad($payroll->period_month, 2, '0', STR_PAD_LEFT) }}/{{ str_pad($payroll->id, 4, '0', STR_PAD_LEFT) }}
                </div>
            </td>
        </tr>
    </table>

    <!-- Employee Info -->
    <div class="employee-box">
        <table class="employee-info">
            <tr>
                <td class="label">Nama Karyawan</td>
                <td class="colon">:</td>
                <td class="value">{{ $payroll->user->name ?? '-' }}</td>

                <td class="label">Jabatan</td>
                <td class="colon">:</td>
                <td class="value">{{ $payroll->user->position->name ?? '-' }}</td>
            </tr>
            <tr>
                <td class="label">NIK / ID Karyawan</td>
                <td class="colon">:</td>
                <td class="value">{{ $payroll->user->employee_id ?? $payroll->user->nik ?? '-' }}</td>

                <td class="label">Divisi</td>
                <td class="colon">:</td>
                <td class="value">{{ $payroll->user->division->name ?? '-' }}</td>
            </tr>
            <tr>
                <td class="label">Perusahaan</td>
                <td class="colon">:</td>
                <td class="value">{{ $payroll->company->name ?? $payroll->user->company->name ?? 'Sanzaya Group' }}</td>

                <td class="label">Tgl Pembayaran</td>
                <td class="colon">:</td>
                <td class="value">{{ $payDateId }}</td>
            </tr>
            @if(!empty($payroll->user->employment_status))
            <tr>
                <td class="label">Status Kerja</td>
                <td class="colon">:</td>
                <td class="value">{{ $payroll->user->employment_status }}</td>

                <td class="label">Status Slip</td>
                <td class="colon">:</td>
                <td class="value" style="color: #15803d;">
                    {{ $payroll->status === 'paid' ? 'Dibayarkan' : ($payroll->status === 'published' ? 'Publik' : ucfirst((string) $payroll->status)) }}
                </td>
            </tr>
            @endif
        </table>
    </div>

    <!-- Penerimaan & Potongan in 2 Columns -->
    <table class="two-col-table">
        <tr>
            <!-- Column 1: Penerimaan -->
            <td class="col-left">
                <table class="salary-table">
                    <thead>
                        <tr>
                            <th>PENERIMAAN</th>
                            <th class="text-right">JUMLAH (RP)</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Gaji Pokok</td>
                            <td class="text-right">{{ number_format($payroll->gaji_pokok, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Tunjangan Operasional</td>
                            <td class="text-right">{{ number_format($payroll->operasional, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Tunjangan Jabatan</td>
                            <td class="text-right">{{ number_format($payroll->tunjangan_jabatan, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Tunjangan Hari Raya (THR)</td>
                            <td class="text-right">{{ number_format($payroll->thr, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Uang Lembur</td>
                            <td class="text-right">{{ number_format($payroll->lembur, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td style="color: transparent;">&nbsp;</td>
                            <td class="text-right">&nbsp;</td>
                        </tr>
                        <tr class="subtotal-row">
                            <td>TOTAL PENERIMAAN</td>
                            <td class="text-right">{{ number_format($payroll->total_penerimaan, 0, ',', '.') }}</td>
                        </tr>
                    </tbody>
                </table>
            </td>

            <!-- Column 2: Potongan -->
            <td class="col-right">
                <table class="salary-table">
                    <thead>
                        <tr>
                            <th style="background-color: #991b1b; border-color: #7f1d1d;">POTONGAN</th>
                            <th class="text-right" style="background-color: #991b1b; border-color: #7f1d1d;">JUMLAH (RP)</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Iuran BPJS Kesehatan ({{ $payroll->bpjs_kesehatan_persen }}%)</td>
                            <td class="text-right">{{ number_format($payroll->bpjs_kesehatan, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Iuran BPJS Ketenagakerjaan ({{ $payroll->bpjs_ketenagakerjaan_persen }}%)</td>
                            <td class="text-right">{{ number_format($payroll->bpjs_ketenagakerjaan, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Pajak (PPh 21)</td>
                            <td class="text-right">{{ number_format($payroll->pajak, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Potongan Piutang / Pinjaman</td>
                            <td class="text-right">{{ number_format($payroll->piutang, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Potongan Terlambat / Ops ({{ $payroll->jumlah_terlambat ?? 0 }}x)</td>
                            <td class="text-right">{{ number_format($payroll->potongan_absen, 0, ',', '.') }}</td>
                        </tr>
                        <tr>
                            <td>Potongan Lainnya</td>
                            <td class="text-right">{{ number_format($payroll->potongan_lainnya, 0, ',', '.') }}</td>
                        </tr>
                        <tr class="subtotal-row">
                            <td style="background-color: #f1f5f9; border-top-color: #991b1b; color: #991b1b;">TOTAL POTONGAN</td>
                            <td class="text-right" style="background-color: #f1f5f9; border-top-color: #991b1b; color: #991b1b;">{{ number_format($payroll->total_potongan, 0, ',', '.') }}</td>
                        </tr>
                    </tbody>
                </table>
            </td>
        </tr>
    </table>

    <!-- BPJS Perusahaan Note -->
    <div class="bpjs-company-box">
        <table>
            <tr>
                <td style="width: 72%;">
                    <strong>Total BPJS yang Dibayarkan Perusahaan:</strong><br>
                    <span style="color: #475569; font-size: 8.5px;">
                        &bull; BPJS Kesehatan Perusahaan ({{ $payroll->bpjs_kesehatan_perusahaan_persen }}%): Rp {{ number_format($payroll->bpjs_kesehatan_perusahaan, 0, ',', '.') }} &nbsp;|&nbsp;
                        &bull; BPJS TK Perusahaan ({{ $payroll->bpjs_ketenagakerjaan_perusahaan_persen }}%): Rp {{ number_format($payroll->bpjs_ketenagakerjaan_perusahaan, 0, ',', '.') }}
                    </span>
                </td>
                <td style="width: 28%; text-align: right; vertical-align: middle;">
                    <span style="font-weight: bold; font-size: 11px; color: #1e40af; white-space: nowrap;">
                        Rp {{ number_format($payroll->total_bpjs_perusahaan, 0, ',', '.') }}
                    </span>
                </td>
            </tr>
        </table>
    </div>

    <!-- Take Home Pay Box -->
    <div class="thp-box">
        <table>
            <tr>
                <td style="width: 60%; vertical-align: middle;">
                    <div class="thp-label">TOTAL GAJI DITERIMA (TAKE HOME PAY)</div>
                    <div class="terbilang-text">Terbilang: <strong>{{ $terbilang }}</strong></div>
                </td>
                <td style="width: 40%; vertical-align: middle;" class="thp-value">
                    Rp {{ number_format($payroll->total_diterima, 0, ',', '.') }}
                </td>
            </tr>
        </table>
    </div>

    @if(!empty($payroll->notes))
    <div class="notes-box">
        <strong>Catatan:</strong> {{ $payroll->notes }}
    </div>
    @endif

    <!-- Signatures -->
    <div class="signatures-wrap">
        <table class="signatures">
            <tr>
                <td>
                    <div>&nbsp;</div>
                    <div>Penerima,</div>
                    <div class="sign-space"></div>
                    <div class="sign-name">{{ $payroll->user->name ?? 'Karyawan' }}</div>
                    <div class="sign-title">Karyawan</div>
                </td>
                <td>
                    <div>Makassar, {{ $printedDateId }}</div>
                    <div>Mengetahui &amp; Menyetujui,</div>
                    <div class="sign-space"></div>
                    <div class="sign-name">{{ $payroll->company->name ?? 'Management Sanzaya' }}</div>
                    <div class="sign-title">Bagian HRD &amp; Keuangan</div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>
