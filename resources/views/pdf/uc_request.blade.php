<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Form Pengajuan Biaya Upcountry (UC)</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 11)));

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
    @endphp
    <style>
        @page {
            margin: 1.6cm 1.7cm 2.2cm 1.7cm;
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

        table {
            width: 100%;
            border-collapse: collapse;
            table-layout: auto;
        }
        tr {
            page-break-inside: avoid;
            page-break-after: auto;
        }
        thead {
            display: table-header-group;
        }
        tfoot {
            display: table-footer-group;
        }
        th, td {
            word-wrap: break-word;
            overflow-wrap: break-word;
        }

        .kop-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
            border-bottom: 2.5px solid #1e3a8a;
        }
        .kop-table td {
            border: none;
            padding: 0 0 10px 0;
            vertical-align: middle;
        }
        .kop-title {
            color: #1e3a8a;
            font-size: 18px;
            font-family: 'Times New Roman', Times, serif;
            font-weight: bold;
            margin: 0;
            padding: 0;
            letter-spacing: 0.4px;
        }
        .kop-text {
            font-size: 10px;
            color: #334155;
            margin: 3px 0 0 0;
            line-height: 1.35;
        }

        .header {
            width: 100%;
            margin-bottom: 14px;
        }
        .header > tbody > tr > td,
        .header > tr > td {
            vertical-align: top;
            border: none;
            padding: 0;
        }
        .form-title {
            font-size: 14px;
            font-weight: bold;
            color: #0f172a;
            margin: 0;
            text-transform: uppercase;
        }
        .form-subtitle {
            font-size: 14px;
            font-weight: bold;
            color: #1d4ed8;
            margin: 2px 0 0 0;
        }

        .signature-wrapper {
            text-align: right;
            width: 100%;
        }
        .signature-table {
            font-size: 9px;
            text-align: center;
            width: 315px;
            margin-left: auto;
            border: 1px solid #334155;
        }
        .signature-table th {
            background-color: #f1f5f9;
            color: #0f172a;
            border: 1px solid #334155;
            padding: 4px 5px;
            font-weight: bold;
        }
        .signature-table td {
            border: 1px solid #334155;
            padding: 4px 5px;
        }
        .signature-name {
            font-weight: bold;
            text-decoration: underline;
            margin-top: 4px;
            color: #0f172a;
        }

        .date-right {
            text-align: right;
            font-weight: bold;
            font-size: 10px;
            color: #334155;
            margin: 0 0 10px 0;
        }
        .intro-text {
            margin-bottom: 12px;
            line-height: 1.45;
            text-align: justify;
        }

        .form-list {
            width: 100%;
            margin-bottom: 10px;
        }
        .form-list td {
            padding: 4.5px 0;
            vertical-align: top;
            border: none;
        }
        .box-outline {
            border: 1px solid #94a3b8;
            background-color: #ffffff;
            padding: 4.5px 9px;
            display: block;
            color: #0f172a;
        }
        .companion-row {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 4px;
        }
        .companion-row td {
            border: none;
            padding: 0;
            vertical-align: middle;
        }
        .checkbox-container {
            margin-bottom: 4px;
        }
        .checkbox {
            display: inline-block;
            width: 12px;
            height: 12px;
            border: 1px solid #1e293b;
            background-color: #ffffff;
            text-align: center;
            line-height: 11px;
            font-size: 9px;
            font-weight: bold;
            margin-right: 6px;
            vertical-align: middle;
        }

        .closing-text {
            margin-top: 16px;
            line-height: 1.45;
        }

        .lampiran-table {
            width: 100%;
            margin-top: 12px;
        }
        .lampiran-table th {
            background-color: #1e40af;
            color: #ffffff;
            border: 1px solid #1e3a8a;
            padding: 7px 8px;
            font-weight: bold;
            font-size: 9.5px;
            text-align: center;
            text-transform: uppercase;
        }
        .lampiran-table td {
            border: 1px solid #cbd5e1;
            padding: 6.5px 8px;
            vertical-align: middle;
        }
        .lampiran-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .total-row td {
            background-color: #f1f5f9 !important;
            border-top: 1.5px solid #1e3a8a;
            color: #0f172a;
            font-weight: bold;
        }
        .sub-summary-row td {
            background-color: #ffffff !important;
            color: #1e293b;
            font-weight: bold;
        }

        .text-right { text-align: right !important; white-space: nowrap; }
        .text-center { text-align: center !important; }

        .payment-info {
            margin-top: 14px;
            padding: 8px 11px;
            background-color: #ffffff;
            border: 1px solid #334155;
            color: #0f172a;
            font-size: 10px;
            page-break-inside: avoid;
        }
        .payment-info-label {
            color: #475569;
            font-weight: bold;
            margin-right: 4px;
        }

        .result-section-label {
            font-weight: bold;
            font-size: 11px;
            color: #1e3a8a;
            margin: 0 0 6px 0;
        }
        .realisasi-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 10px;
        }
        .realisasi-table td {
            padding: 7px 10px;
            border: 1px solid #cbd5e1;
            font-size: 10.5px;
            font-weight: bold;
        }
        .receipt-card {
            margin-bottom: 14px;
            text-align: center;
            border: 1px solid #cbd5e1;
            padding: 8px;
            background-color: #ffffff;
            page-break-inside: avoid;
        }

        .footer {
            position: fixed;
            bottom: -1.55cm;
            left: -1.7cm;
            right: -1.7cm;
            height: 28px;
            background-color: #1e3a8a;
            color: #ffffff;
            padding: 6px 1.7cm;
            font-size: 9.5px;
        }
        .footer table {
            width: 100%;
            border-collapse: collapse;
        }
        .footer td {
            border: none;
            padding: 0;
            color: #ffffff;
            font-size: 9.5px;
        }
        .page-num:after {
            content: "Halaman " counter(page);
        }

        .page-break {
            page-break-after: always;
        }
    </style>
</head>
<body>
    @php
        $resolvedCompanyName = trim((string)($companyName ?? $uc->entity ?? 'PT. SANZAYA MEDIKA PRATAMA'));
        $logoSrc = !empty($logoBase64)
            ? $logoBase64
            : (!empty($logoPath) && str_starts_with($logoPath, 'data:image')
                ? $logoPath
                : (!empty($logoPath) ? \App\Helpers\PdfImageHelper::toPdfSrc($logoPath, 400) : ''));

        $cleanAddr = trim((string)($companyAddress ?? ''));
        if (!empty($cleanAddr) && !str_starts_with(strtolower($cleanAddr), 'alamat')) {
            $cleanAddr = 'Alamat: ' . $cleanAddr;
        }
    @endphp
    <div class="footer">
        <table>
            <tr>
                <td style="text-align: left; font-style: italic; font-weight: bold;">Make a Different</td>
                <td style="text-align: right; font-weight: bold;"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    <!-- PAGE 1: FORM PENGAJUAN -->
    <table class="kop-table">
        <tr>
            @if(!empty($logoSrc))
                <td style="width: 30%;">
                    <img src="{{ $logoSrc }}" style="max-height: 58px; max-width: 155px;" />
                </td>
                <td style="width: 70%; text-align: center;">
                    <div class="kop-title">{{ strtoupper($resolvedCompanyName) }}</div>
                    @if(!empty($cleanAddr))
                        <div class="kop-text">{!! nl2br(e($cleanAddr)) !!}</div>
                    @endif
                </td>
            @else
                <td style="width: 100%; text-align: center;">
                    <div class="kop-title">{{ strtoupper($resolvedCompanyName) }}</div>
                    @if(!empty($cleanAddr))
                        <div class="kop-text">{!! nl2br(e($cleanAddr)) !!}</div>
                    @endif
                </td>
            @endif
        </tr>
    </table>

    <table class="header">
        <tr>
            <td style="width: 100%; vertical-align: middle;">
                <p class="form-title">FORM PENGAJUAN BIAYA</p>
                <p class="form-subtitle">UPCOUNTRY (UC)</p>
            </td>
        </tr>
    </table>

    <div class="date-right">
        Makassar, {{ $formatIdDate($uc->created_at) }}
    </div>

    <div class="intro-text">
        Sehubungan dengan kebutuhan operasional guna memaksimalkan upaya pengembangan performa penjualan perusahaan, dengan ini kami mengajukan untuk melakukan perjalanan sebagai berikut:
    </div>

    <table class="form-list">
        <tr>
            <td style="width: 4%;">1.</td>
            <td style="width: 26%;">Nama</td>
            <td style="width: 3%;">:</td>
            <td style="width: 67%;"><strong>{{ $uc->user->name ?? 'Staff Pegawai' }}</strong></td>
        </tr>
        <tr>
            <td>2.</td>
            <td>Jabatan</td>
            <td>:</td>
            <td>{{ $uc->department ?? '-' }}</td>
        </tr>
        <tr>
            <td>3.</td>
            <td>Tujuan</td>
            <td>:</td>
            <td><strong>{{ $uc->destination_city }}</strong></td>
        </tr>
        <tr>
            <td>4.</td>
            <td>Keterangan</td>
            <td>:</td>
            <td style="white-space: pre-wrap;">{{ $uc->description ?? $uc->keterangan ?? '-' }}</td>
        </tr>
        <tr>
            <td>5.</td>
            <td>Waktu (hari)</td>
            <td>:</td>
            <td><div class="box-outline">{{ $uc->estimated_days }} Hari</div></td>
        </tr>
        <tr>
            <td>6.</td>
            <td>Tanggal Berangkat</td>
            <td>:</td>
            <td><div class="box-outline">{{ $uc->departure_date ? $formatIdDate($uc->departure_date) : '-' }}</div></td>
        </tr>
        <tr>
            <td>7.</td>
            <td>Tanggal Pulang</td>
            <td>:</td>
            <td><div class="box-outline">{{ $uc->return_date ? $formatIdDate($uc->return_date) : '-' }}</div></td>
        </tr>
        <tr>
            <td>8.</td>
            <td>Nama &amp; Jabatan<br>Pendamping</td>
            <td>:<br>&nbsp;</td>
            <td>
                @php
                    $companions = is_array($uc->companions) ? $uc->companions : (json_decode((string)$uc->companions, true) ?? []);
                    $rawComp1 = $companions[0] ?? null;
                    $rawComp2 = $companions[1] ?? null;
                    $comp1 = is_array($rawComp1) ? ($rawComp1['name'] ?? '-') : ($rawComp1 ?? '-');
                    $pos1 = is_array($rawComp1) && !empty($rawComp1['position']) ? '('.$rawComp1['position'].')' : '';
                    $comp2 = is_array($rawComp2) ? ($rawComp2['name'] ?? '-') : ($rawComp2 ?? '-');
                    $pos2 = is_array($rawComp2) && !empty($rawComp2['position']) ? '('.$rawComp2['position'].')' : '';
                @endphp
                <table class="companion-row">
                    <tr>
                        <td style="width: 18px;">1.</td>
                        <td><div class="box-outline">{{ !empty($comp1) ? $comp1 : '-' }} {{ $pos1 }}</div></td>
                    </tr>
                </table>
                <table class="companion-row" style="margin-bottom: 0;">
                    <tr>
                        <td style="width: 18px;">2.</td>
                        <td><div class="box-outline">{{ !empty($comp2) ? $comp2 : '-' }} {{ $pos2 }}</div></td>
                    </tr>
                </table>
            </td>
        </tr>
        <tr>
            <td>9.</td>
            <td>Jenis Transportasi</td>
            <td>:</td>
            <td>
                @php
                    $trans = strtolower($uc->transport_type ?? $uc->transportation_type ?? '');
                @endphp
                <div class="checkbox-container">
                    <span class="checkbox">{!! $trans == 'darat' ? 'x' : '&nbsp;' !!}</span> Darat
                </div>
                <div class="checkbox-container">
                    <span class="checkbox">{!! $trans == 'laut' ? 'x' : '&nbsp;' !!}</span> Laut
                </div>
                <div class="checkbox-container" style="margin-bottom: 0;">
                    <span class="checkbox">{!! $trans == 'udara' ? 'x' : '&nbsp;' !!}</span> Udara
                </div>
            </td>
        </tr>
        <tr>
            <td>10.</td>
            <td>No. Polisi</td>
            <td>:</td>
            <td><div class="box-outline">{{ $uc->vehicle_number ?: 'Sesuai Lampiran' }}</div></td>
        </tr>
    </table>

    <div class="closing-text">
        Demikian surat tugas ini kami buat. Atas perhatiannya kami ucapkan terima kasih.
    </div>

    <div class="page-break"></div>

    <!-- PAGE 2: LAMPIRAN -->
    <table class="kop-table">
        <tr>
            @if(!empty($logoSrc))
                <td style="width: 30%;">
                    <img src="{{ $logoSrc }}" style="max-height: 58px; max-width: 155px;" />
                </td>
                <td style="width: 70%; text-align: center;">
                    <div class="kop-title">{{ strtoupper($resolvedCompanyName) }}</div>
                    @if(!empty($cleanAddr))
                        <div class="kop-text">{!! nl2br(e($cleanAddr)) !!}</div>
                    @endif
                </td>
            @else
                <td style="width: 100%; text-align: center;">
                    <div class="kop-title">{{ strtoupper($resolvedCompanyName) }}</div>
                    @if(!empty($cleanAddr))
                        <div class="kop-text">{!! nl2br(e($cleanAddr)) !!}</div>
                    @endif
                </td>
            @endif
        </tr>
    </table>

    <table class="header">
        <tr>
            <td style="width: 44%; vertical-align: middle; padding-right: 10px;">
                <p class="form-title">LAMPIRAN PENGAJUAN</p>
                <p class="form-subtitle">UPCOUNTRY (UC)</p>
            </td>
            <td style="width: 56%; text-align: right;">
                <div class="signature-wrapper">
                    <table class="signature-table">
                        <tr>
                            <th style="width: 33.33%;">Dibuat Oleh</th>
                            <th style="width: 33.33%;">Diperiksa Oleh</th>
                            <th style="width: 33.33%;">Disetujui Oleh</th>
                        </tr>
                        @php
                            $employeeName = $uc->user->name ?? 'Staff Pegawai';
                            $creatorName = $uc->creator_name ?? ($uc->creator->name ?? ($uc->user->name ?? 'Staff'));
                            $isApproved = in_array(strtolower($uc->status ?? ''), ['disetujui', 'acc', 'selesai', 'dicairkan']);
                            $approverName = $uc->approver->name ?? null;
                            if (empty($approverName) && $isApproved) {
                                $approverName = 'Finance';
                            }

                            $creatorDivision = $uc->creator_division ?? null;
                            if (empty($creatorDivision) || $creatorDivision === 'Manager') {
                                $cUser = $uc->creator_user ?? ($uc->creator ?? ($uc->created_by ? \App\Models\User::with('division')->find($uc->created_by) : $uc->user));
                                if ($cUser && $cUser->division && !empty($cUser->division->name)) {
                                    $creatorDivision = $cUser->division->name;
                                } elseif ($cUser && !empty($cUser->division_name)) {
                                    $creatorDivision = $cUser->division_name;
                                } else {
                                    $creatorDivision = 'Manager';
                                }
                            }
                        @endphp
                        <tr>
                            <td style="padding: 8px 5px; height: 48px; vertical-align: bottom;">
                                <div class="signature-name">{{ $employeeName }}</div>
                            </td>
                            <td style="padding: 8px 5px; height: 48px; vertical-align: bottom;">
                                <div class="signature-name">{{ $creatorName }}</div>
                            </td>
                            <td style="padding: 8px 5px; height: 48px; vertical-align: bottom;">
                                @if(!empty($approverName))
                                    <div class="signature-name">{{ $approverName }}</div>
                                @else
                                    <div class="signature-name" style="text-decoration: none; color: #94a3b8;">(.........................)</div>
                                @endif
                            </td>
                        </tr>
                        <tr>
                            <td style="font-size: 8.5px; color: #475569;">Staff</td>
                            <td style="font-size: 8.5px; color: #475569;">{{ $creatorDivision }}</td>
                            <td style="font-size: 8.5px; color: #475569;">Finance</td>
                        </tr>
                    </table>
                </div>
            </td>
        </tr>
    </table>

    @php
        $totalCost = 0;
        foreach ($uc->items as $item) {
            $totalCost += $item->total_cost;
        }
        $panjarCost = $totalCost / 2;
        $itemCounter = 1;
    @endphp

    <table class="lampiran-table">
        <thead>
            <tr>
                <th style="width: 6%;">NO</th>
                <th style="width: 40%;">ITEM</th>
                <th style="width: 30%;">KETERANGAN</th>
                <th style="width: 24%;">BIAYA (Rp)</th>
            </tr>
        </thead>
        <tbody>
            @foreach($uc->items as $item)
            <tr>
                <td class="text-center">{{ $itemCounter++ }}</td>
                <td>{{ str_starts_with(strtoupper($item->item_name), 'BIAYA ') ? strtoupper($item->item_name) : 'BIAYA ' . strtoupper($item->item_name) }}</td>
                <td class="text-center">{{ $item->quantity }} x Rp {{ number_format($item->estimated_cost, 0, ',', '.') }}</td>
                <td class="text-right">Rp {{ number_format($item->total_cost, 0, ',', '.') }}</td>
            </tr>
            @endforeach
            <tr class="total-row">
                <td colspan="3">TOTAL ESTIMASI BIAYA PERJALANAN</td>
                <td class="text-right">Rp {{ number_format($totalCost, 0, ',', '.') }}</td>
            </tr>
            @if(empty($uc->payment_option) || $uc->payment_option === 'PANJAR BIAYA 50%')
            <tr class="sub-summary-row">
                <td colspan="3">PANJAR BIAYA 50%</td>
                <td class="text-right">Rp {{ number_format($panjarCost, 0, ',', '.') }}</td>
            </tr>
            <tr class="sub-summary-row">
                <td colspan="3">SISA BIAYA KLAIM PERJALANAN</td>
                <td class="text-right">Rp {{ number_format($panjarCost, 0, ',', '.') }}</td>
            </tr>
            @else
            <tr class="sub-summary-row">
                <td colspan="3">BAYAR FULL</td>
                <td class="text-right">Rp {{ number_format($totalCost, 0, ',', '.') }}</td>
            </tr>
            @endif
        </tbody>
    </table>

    <div class="payment-info">
        @php
            $rekNumber = !empty($uc->user->bank_account_number) ? $uc->user->bank_account_number : '.......';
            $bankName = !empty($uc->user->bank_name) ? '(' . $uc->user->bank_name . ')' : '(.........................)';
            $empName = $uc->user->name ?? 'Staff Pegawai';
        @endphp
        <span class="payment-info-label">Rekening Tujuan:</span>
        <strong>Rek {{ $rekNumber }} A/N {{ $empName }} {{ $bankName }}</strong>
    </div>

    @php
        $showResult = empty($withoutResult)
            && !request('without_result')
            && !request('no_result')
            && request('type') !== 'uc_only'
            && !empty($uc->result_report);
    @endphp

    @if($showResult)
    <div class="page-break"></div>

    <!-- PAGE 3: RESULT PERJALANAN -->
    <table class="kop-table">
        <tr>
            @if(!empty($logoSrc))
                <td style="width: 30%;">
                    <img src="{{ $logoSrc }}" style="max-height: 58px; max-width: 155px;" />
                </td>
                <td style="width: 70%; text-align: center;">
                    <div class="kop-title">{{ strtoupper($resolvedCompanyName) }}</div>
                    @if(!empty($cleanAddr))
                        <div class="kop-text">{!! nl2br(e($cleanAddr)) !!}</div>
                    @endif
                </td>
            @else
                <td style="width: 100%; text-align: center;">
                    <div class="kop-title">{{ strtoupper($resolvedCompanyName) }}</div>
                    @if(!empty($cleanAddr))
                        <div class="kop-text">{!! nl2br(e($cleanAddr)) !!}</div>
                    @endif
                </td>
            @endif
        </tr>
    </table>

    <table class="header">
        <tr>
            <td style="width: 48%; vertical-align: middle; padding-right: 10px;">
                <div class="form-title">LAPORAN HASIL PERJALANAN</div>
                <div class="form-subtitle">UPCOUNTRY (UC)</div>
            </td>
            <td style="width: 52%; text-align: right;">
                <div class="signature-wrapper">
                    <table class="signature-table" style="width: 245px;">
                        <tr>
                            <th style="width: 50%;">Dilaporkan Oleh</th>
                            <th style="width: 50%;">Diterima Oleh</th>
                        </tr>
                        <tr>
                            <td style="padding: 8px 5px; height: 48px; vertical-align: bottom;">
                                <div class="signature-name">{{ $uc->user->name ?? 'Staff Pegawai' }}</div>
                            </td>
                            <td style="padding: 8px 5px; height: 48px; vertical-align: bottom;">
                                <div class="signature-name">{{ $uc->approver->name ?? 'Manajer' }}</div>
                            </td>
                        </tr>
                        <tr>
                            <td style="font-size: 8.5px; color: #475569;">Staff</td>
                            <td style="font-size: 8.5px; color: #475569;">Manager</td>
                        </tr>
                    </table>
                </div>
            </td>
        </tr>
    </table>

    <div style="margin-top: 16px;">
        <p class="result-section-label">A. Keterangan / Hasil Perjalanan:</p>
        <div class="box-outline" style="min-height: 90px; line-height: 1.5; padding: 8px 11px;">
            {!! nl2br(e($uc->result_report)) !!}
        </div>
    </div>

    <div style="margin-top: 18px; page-break-inside: avoid;">
        <p class="result-section-label">B. Rekapitulasi Realisasi Biaya &amp; Nota:</p>
        <table class="realisasi-table">
            <tr style="background-color: #f8fafc;">
                <td style="width: 48%; color: #334155;">Total Nota</td>
                <td style="width: 52%; text-align: right; color: #0f172a;">
                    Rp {{ number_format((float)($uc->total_nota ?? 0), 0, ',', '.') }}
                </td>
            </tr>
            <tr>
                <td style="color: #334155;">Dibayarkan</td>
                <td style="text-align: right; color: #0f172a;">
                    Rp {{ number_format((float)($uc->dibayarkan ?? 0), 0, ',', '.') }}
                </td>
            </tr>
            <tr style="background-color: #f8fafc;">
                <td style="color: #334155;">Reimburse Sisa Dana</td>
                <td style="text-align: right; color: {{ (float)($uc->reimburse_sisa_dana ?? 0) > 0 ? '#15803d' : '#0f172a' }};">
                    Rp {{ number_format((float)($uc->reimburse_sisa_dana ?? 0), 0, ',', '.') }}
                </td>
            </tr>
            <tr>
                <td style="color: #334155;">Pengembalian Dana</td>
                <td style="text-align: right; color: {{ (float)($uc->pengembalian_dana ?? 0) > 0 ? '#1d4ed8' : '#0f172a' }};">
                    Rp {{ number_format((float)($uc->pengembalian_dana ?? 0), 0, ',', '.') }}
                </td>
            </tr>
        </table>
    </div>

    @php
        $receipts = is_array($uc->result_receipts) ? $uc->result_receipts : (json_decode((string)$uc->result_receipts, true) ?? []);
    @endphp

    @if(count($receipts) > 0)
    <div style="margin-top: 18px;">
        <p class="result-section-label">C. Lampiran Nota / Bukti Result:</p>
        @foreach($receipts as $receipt)
            @php $receiptSrc = \App\Helpers\PdfImageHelper::toPdfSrc($receipt, 700); @endphp
            @if($receiptSrc)
                <div class="receipt-card">
                    <img src="{{ $receiptSrc }}" style="max-width: 92%; max-height: 360px; border: 1px solid #cbd5e1; padding: 3px; background: #ffffff;" />
                </div>
            @endif
        @endforeach
    </div>
    @endif
    @endif
</body>
</html>
