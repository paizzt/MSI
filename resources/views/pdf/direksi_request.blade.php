<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Pengajuan Anggaran Direksi - {{ $requestData['company_name'] }}</title>
    <style>
        @page {
            margin: 12mm 12mm 14mm 12mm;
        }
        * {
            box-sizing: border-box;
        }
        body {
            font-family: DejaVu Sans, Arial, Helvetica, sans-serif;
            font-size: 8.5pt;
            color: #0f172a;
            background-color: #ffffff;
            margin: 0;
            padding: 0;
            line-height: 1.35;
        }
        table {
            width: 100%;
            border-collapse: collapse;
            background-color: #ffffff;
        }
        .header-wrap {
            width: 100%;
            border: 0.75pt solid #94a3b8;
            margin-bottom: 10px;
            background-color: #ffffff;
        }
        .header-top td {
            padding: 8px 10px;
            vertical-align: middle;
            background-color: #ffffff;
            border-bottom: 0.75pt solid #94a3b8;
        }
        .logo-cell {
            width: 140px;
            text-align: center;
            background-color: #ffffff;
            border-right: 0.75pt solid #94a3b8;
        }
        .logo-cell img {
            max-width: 120px;
            max-height: 46px;
        }
        .company-name {
            font-size: 12pt;
            font-weight: bold;
            color: #0f172a;
            margin: 0 0 2px 0;
        }
        .company-address {
            font-size: 7.5pt;
            color: #334155;
            margin: 0;
        }
        .title-bar {
            background-color: #1d4ed8;
            color: #ffffff;
            padding: 7px 10px;
            font-size: 10.5pt;
            font-weight: bold;
            letter-spacing: 0.3px;
            text-transform: uppercase;
        }
        .meta-table {
            margin-bottom: 12px;
        }
        .meta-table td {
            border: 0.75pt solid #94a3b8;
            padding: 5px 8px;
            background-color: #ffffff;
            vertical-align: top;
        }
        .meta-label {
            font-weight: bold;
            color: #334155;
            width: 15%;
            white-space: nowrap;
        }
        .meta-val {
            width: 35%;
            color: #0f172a;
        }
        .section-block {
            margin-bottom: 11px;
        }
        .section-title {
            background-color: #1d4ed8;
            color: #ffffff;
            font-size: 9pt;
            font-weight: bold;
            padding: 5px 8px;
            border: 0.75pt solid #94a3b8;
            border-bottom: none;
            text-transform: uppercase;
        }
        .data-table th {
            background-color: #1d4ed8;
            color: #ffffff;
            font-weight: bold;
            font-size: 8pt;
            padding: 5px 6px;
            border: 0.75pt solid #94a3b8;
            text-align: left;
        }
        .data-table th.num,
        .data-table td.num {
            text-align: right;
            white-space: nowrap;
        }
        .data-table th.center,
        .data-table td.center {
            text-align: center;
        }
        .data-table td {
            border: 0.75pt solid #94a3b8;
            padding: 4.5px 6px;
            background-color: #ffffff;
            color: #0f172a;
            vertical-align: top;
            word-wrap: break-word;
        }
        .group-row td {
            background-color: #ffffff;
            font-weight: bold;
            color: #0f172a;
            padding: 5px 6px;
            border: 0.75pt solid #94a3b8;
            text-transform: uppercase;
        }
        .total-row td {
            background-color: #1d4ed8;
            color: #ffffff;
            font-weight: bold;
            padding: 5.5px 6px;
            border: 0.75pt solid #94a3b8;
        }
        .strike {
            text-decoration: line-through;
            color: #334155;
            font-size: 7.5pt;
        }
        .approved-val {
            font-weight: bold;
            color: #0f172a;
        }
        .status-mono {
            font-weight: bold;
            color: #0f172a;
            font-size: 7.5pt;
            text-transform: uppercase;
        }
        .item-note {
            font-size: 7.5pt;
            color: #334155;
            margin-top: 2px;
        }
        .note-box {
            border: 0.75pt solid #94a3b8;
            background-color: #ffffff;
            margin-bottom: 10px;
        }
        .note-box-title {
            background-color: #1d4ed8;
            color: #ffffff;
            font-weight: bold;
            font-size: 8.5pt;
            padding: 5px 8px;
            border-bottom: 0.75pt solid #94a3b8;
        }
        .note-box-body {
            padding: 7px 8px;
            color: #0f172a;
            background-color: #ffffff;
            white-space: pre-line;
        }
        .rekap-table {
            margin-top: 6px;
            margin-bottom: 12px;
            page-break-inside: avoid;
        }
        .sign-table {
            margin-top: 14px;
            page-break-inside: avoid;
        }
        .sign-table td {
            width: 50%;
            border: 0.75pt solid #94a3b8;
            padding: 8px 10px;
            text-align: center;
            background-color: #ffffff;
            vertical-align: top;
        }
        .sign-space {
            height: 46px;
        }
        .footer-meta {
            margin-top: 8px;
            font-size: 7.5pt;
            color: #334155;
            text-align: right;
        }
    </style>
</head>
<body>
@php
    $rp = function ($n) {
        $val = (float) ($n ?? 0);
        $prefix = $val < 0 ? '-Rp ' : 'Rp ';
        return $prefix . number_format(abs($val), 0, ',', '.');
    };
    $statusLabel = function ($s) {
        return match ($s) {
            'approved' => 'Disetujui',
            'partial' => 'Sebagian',
            default => 'Belum',
        };
    };
    $fmtDate = function ($d) {
        if (empty($d)) return '-';
        try {
            return \Carbon\Carbon::parse($d)->format('d/m/Y');
        } catch (\Throwable $e) {
            return $d;
        }
    };
    $saldoAfterApproved = (float) $requestData['current_balance'] - (float) $requestData['total_approved'];
    $saldoAfterReq = (float) $requestData['remaining_balance'];
@endphp

    {{-- HEADER KORPORAT: LATAR & LOGO PUTIH SOLID, BAR JUDUL BIRU SOLID #1d4ed8 --}}
    <table class="header-wrap">
        <tr class="header-top">
            <td class="logo-cell">
                @if(!empty($logoBase64))
                    <img src="{{ $logoBase64 }}" alt="{{ $requestData['company_name'] }}">
                @else
                    <strong>{{ $requestData['company_name'] }}</strong>
                @endif
            </td>
            <td>
                <div class="company-name">{{ $requestData['company_name'] }}</div>
                @if(!empty($companyAddress))
                    <div class="company-address">{{ $companyAddress }}</div>
                @endif
            </td>
        </tr>
        <tr>
            <td colspan="2" class="title-bar">
                PENGAJUAN ANGGARAN KEPADA DIREKSI
            </td>
        </tr>
    </table>

    {{-- INFORMASI DOKUMEN --}}
    <table class="meta-table">
        <tr>
            <td class="meta-label">Perusahaan / PT</td>
            <td class="meta-val"><strong>{{ $requestData['company_name'] }}</strong></td>
            <td class="meta-label">Tanggal Anggaran</td>
            <td class="meta-val">{{ $fmtDate($requestData['request_date']) }}</td>
        </tr>
        <tr>
            <td class="meta-label">Pengaju</td>
            <td class="meta-val">{{ $requestData['creator_name'] }}</td>
            <td class="meta-label">Status Persetujuan</td>
            <td class="meta-val"><span class="status-mono">{{ $statusLabel($requestData['status']) }}</span></td>
        </tr>
        <tr>
            <td class="meta-label">Saldo Saat Ini</td>
            <td class="meta-val"><strong>{{ $rp($requestData['current_balance']) }}</strong></td>
            <td class="meta-label">Total Disetujui</td>
            <td class="meta-val"><strong>{{ $rp($requestData['total_approved']) }}</strong></td>
        </tr>
    </table>

    {{-- SEKSI 01: TRADING CASH --}}
    @if(count($sections['01']) > 0)
    <div class="section-block">
        <div class="section-title">01 Trading Cash</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th class="center" style="width: 4%;">No</th>
                    <th style="width: 9%;">Tgl</th>
                    <th style="width: 16%;">Nama Outlet</th>
                    <th style="width: 17%;">Nama Produk</th>
                    <th class="center" style="width: 7%;">Qty</th>
                    <th style="width: 13%;">Penyedia</th>
                    <th class="num" style="width: 12%;">Pengajuan</th>
                    <th class="num" style="width: 11%;">Disetujui</th>
                    <th style="width: 11%;">Status &amp; Ket. Direksi</th>
                </tr>
            </thead>
            <tbody>
                @foreach($sections['01'] as $i => $row)
                @php
                    $isDiff = ($row['approval_status'] === 'partial') || ($row['approval_status'] === 'approved' && abs($row['approved_amount'] - $row['requested_amount']) > 0.001);
                @endphp
                <tr>
                    <td class="center">{{ $i + 1 }}</td>
                    <td>{{ $fmtDate($row['item_date']) }}</td>
                    <td>{{ $row['outlet_name'] ?: '-' }}</td>
                    <td>{{ $row['product_name'] ?: '-' }}</td>
                    <td class="center">{{ $row['qty'] !== null ? rtrim(rtrim(number_format($row['qty'], 2, ',', '.'), '0'), ',') : '-' }} {{ $row['unit'] }}</td>
                    <td>{{ $row['provider_name'] ?: '-' }}</td>
                    <td class="num">
                        @if($isDiff)
                            <span class="strike">{{ $rp($row['requested_amount']) }}</span>
                        @else
                            {{ $rp($row['requested_amount']) }}
                        @endif
                    </td>
                    <td class="num">
                        @if($row['approval_status'] === 'pending')
                            -
                        @else
                            <span class="approved-val">{{ $rp($row['approved_amount']) }}</span>
                        @endif
                    </td>
                    <td>
                        <div class="status-mono">{{ $statusLabel($row['approval_status']) }}</div>
                        @if(!empty($row['direksi_note']))
                            <div class="item-note">{{ $row['direksi_note'] }}</div>
                        @endif
                    </td>
                </tr>
                @endforeach
                <tr class="total-row">
                    <td colspan="6">SUBTOTAL 01 TRADING CASH</td>
                    <td class="num">{{ $rp($requestData['total_trading_cash']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['01']) }}</td>
                    <td></td>
                </tr>
            </tbody>
        </table>
    </div>
    @endif

    {{-- SEKSI 02: PEMBAYARAN HUTANG PENYEDIA --}}
    @if(count($sections['02']) > 0)
    <div class="section-block">
        <div class="section-title">02 Pembayaran Hutang Penyedia</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th class="center" style="width: 4%;">No</th>
                    <th style="width: 24%;">Nama Penyedia</th>
                    <th class="num" style="width: 15%;">Total Hutang</th>
                    <th class="num" style="width: 15%;">Rencana Realisasi</th>
                    <th style="width: 16%;">Keterangan</th>
                    <th class="num" style="width: 13%;">Disetujui</th>
                    <th style="width: 13%;">Status &amp; Ket. Direksi</th>
                </tr>
            </thead>
            <tbody>
                @foreach($sections['02'] as $i => $row)
                @php
                    $isDiff = ($row['approval_status'] === 'partial') || ($row['approval_status'] === 'approved' && abs($row['approved_amount'] - $row['requested_amount']) > 0.001);
                @endphp
                <tr>
                    <td class="center">{{ $i + 1 }}</td>
                    <td>{{ $row['provider_name'] ?: '-' }}</td>
                    <td class="num">{{ $rp($row['total_debt']) }}</td>
                    <td class="num">
                        @if($isDiff)
                            <span class="strike">{{ $rp($row['requested_amount']) }}</span>
                        @else
                            {{ $rp($row['requested_amount']) }}
                        @endif
                    </td>
                    <td>{{ $row['description'] ?: '-' }}</td>
                    <td class="num">
                        @if($row['approval_status'] === 'pending')
                            -
                        @else
                            <span class="approved-val">{{ $rp($row['approved_amount']) }}</span>
                        @endif
                    </td>
                    <td>
                        <div class="status-mono">{{ $statusLabel($row['approval_status']) }}</div>
                        @if(!empty($row['direksi_note']))
                            <div class="item-note">{{ $row['direksi_note'] }}</div>
                        @endif
                    </td>
                </tr>
                @endforeach
                <tr class="total-row">
                    <td colspan="3">SUBTOTAL 02 PEMBAYARAN HUTANG PENYEDIA</td>
                    <td class="num">{{ $rp($requestData['total_hutang_penyedia']) }}</td>
                    <td></td>
                    <td class="num">{{ $rp($sectionApprovedTotals['02']) }}</td>
                    <td></td>
                </tr>
            </tbody>
        </table>
    </div>
    @endif

    {{-- SEKSI 03: PEMBAYARAN HUTANG EKSPEDISI --}}
    @if(count($sections['03']) > 0)
    <div class="section-block">
        <div class="section-title">03 Pembayaran Hutang Ekspedisi</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th class="center" style="width: 5%;">No</th>
                    <th style="width: 45%;">Nama Ekspedisi</th>
                    <th class="num" style="width: 17%;">Total Hutang</th>
                    <th class="num" style="width: 16%;">Disetujui</th>
                    <th style="width: 17%;">Status &amp; Ket. Direksi</th>
                </tr>
            </thead>
            <tbody>
                @foreach($sections['03'] as $i => $row)
                @php
                    $isDiff = ($row['approval_status'] === 'partial') || ($row['approval_status'] === 'approved' && abs($row['approved_amount'] - $row['requested_amount']) > 0.001);
                @endphp
                <tr>
                    <td class="center">{{ $i + 1 }}</td>
                    <td>{{ $row['provider_name'] ?: '-' }}</td>
                    <td class="num">
                        @if($isDiff)
                            <span class="strike">{{ $rp($row['requested_amount']) }}</span>
                        @else
                            {{ $rp($row['requested_amount']) }}
                        @endif
                    </td>
                    <td class="num">
                        @if($row['approval_status'] === 'pending')
                            -
                        @else
                            <span class="approved-val">{{ $rp($row['approved_amount']) }}</span>
                        @endif
                    </td>
                    <td>
                        <div class="status-mono">{{ $statusLabel($row['approval_status']) }}</div>
                        @if(!empty($row['direksi_note']))
                            <div class="item-note">{{ $row['direksi_note'] }}</div>
                        @endif
                    </td>
                </tr>
                @endforeach
                <tr class="total-row">
                    <td colspan="2">SUBTOTAL 03 PEMBAYARAN HUTANG EKSPEDISI</td>
                    <td class="num">{{ $rp($requestData['total_hutang_ekspedisi']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['03']) }}</td>
                    <td></td>
                </tr>
            </tbody>
        </table>
    </div>
    @endif

    {{-- SEKSI 04: KEBUTUHAN OPERASIONAL --}}
    @if(count($sections['04']) > 0)
    <div class="section-block">
        <div class="section-title">04 Kebutuhan Operasional</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th class="center" style="width: 5%;">No</th>
                    <th style="width: 45%;">Uraian Kebutuhan Operasional</th>
                    <th class="num" style="width: 17%;">Nominal</th>
                    <th class="num" style="width: 16%;">Disetujui</th>
                    <th style="width: 17%;">Status &amp; Ket. Direksi</th>
                </tr>
            </thead>
            <tbody>
                @foreach($operasionalByGroup as $groupName => $groupItems)
                    <tr class="group-row">
                        <td colspan="5">{{ $groupName }}</td>
                    </tr>
                    @foreach($groupItems as $idx => $row)
                    @php
                        $isDiff = ($row['approval_status'] === 'partial') || ($row['approval_status'] === 'approved' && abs($row['approved_amount'] - $row['requested_amount']) > 0.001);
                    @endphp
                    <tr>
                        <td class="center">{{ $idx + 1 }}</td>
                        <td>{{ $row['description'] ?: '-' }}</td>
                        <td class="num">
                            @if($isDiff)
                                <span class="strike">{{ $rp($row['requested_amount']) }}</span>
                            @else
                                {{ $rp($row['requested_amount']) }}
                            @endif
                        </td>
                        <td class="num">
                            @if($row['approval_status'] === 'pending')
                                -
                            @else
                                <span class="approved-val">{{ $rp($row['approved_amount']) }}</span>
                            @endif
                        </td>
                        <td>
                            <div class="status-mono">{{ $statusLabel($row['approval_status']) }}</div>
                            @if(!empty($row['direksi_note']))
                                <div class="item-note">{{ $row['direksi_note'] }}</div>
                            @endif
                        </td>
                    </tr>
                    @endforeach
                @endforeach
                <tr class="total-row">
                    <td colspan="2">SUBTOTAL 04 KEBUTUHAN OPERASIONAL</td>
                    <td class="num">{{ $rp($requestData['total_operasional']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['04']) }}</td>
                    <td></td>
                </tr>
            </tbody>
        </table>
    </div>
    @endif

    {{-- SEKSI 05: PENGAJUAN CN --}}
    @if(count($sections['05']) > 0)
    <div class="section-block">
        <div class="section-title">05 Pengajuan CN (Rencana Pengeluaran Pelatihan Pengembangan)</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th class="center" style="width: 4%;">No</th>
                    <th style="width: 19%;">Outlet / Tujuan CN</th>
                    <th class="num" style="width: 12%;">Nilai INV</th>
                    <th style="width: 9%;">Tgl Bayar</th>
                    <th class="num" style="width: 12%;">Nilai CN</th>
                    <th class="center" style="width: 7%;">Metode</th>
                    <th style="width: 14%;">Keterangan</th>
                    <th class="num" style="width: 11%;">Disetujui</th>
                    <th style="width: 12%;">Status &amp; Ket. Direksi</th>
                </tr>
            </thead>
            <tbody>
                @foreach($sections['05'] as $i => $row)
                @php
                    $isDiff = ($row['approval_status'] === 'partial') || ($row['approval_status'] === 'approved' && abs($row['approved_amount'] - $row['requested_amount']) > 0.001);
                @endphp
                <tr>
                    <td class="center">{{ $i + 1 }}</td>
                    <td>{{ $row['outlet_name'] ?: '-' }}</td>
                    <td class="num">{{ $rp($row['invoice_value']) }}</td>
                    <td>{{ $fmtDate($row['item_date']) }}</td>
                    <td class="num">
                        @if($isDiff)
                            <span class="strike">{{ $rp($row['requested_amount']) }}</span>
                        @else
                            {{ $rp($row['requested_amount']) }}
                        @endif
                    </td>
                    <td class="center">{{ $row['payment_method'] ?: 'TF' }}</td>
                    <td>{{ $row['description'] ?: '-' }}</td>
                    <td class="num">
                        @if($row['approval_status'] === 'pending')
                            -
                        @else
                            <span class="approved-val">{{ $rp($row['approved_amount']) }}</span>
                        @endif
                    </td>
                    <td>
                        <div class="status-mono">{{ $statusLabel($row['approval_status']) }}</div>
                        @if(!empty($row['direksi_note']))
                            <div class="item-note">{{ $row['direksi_note'] }}</div>
                        @endif
                    </td>
                </tr>
                @endforeach
                <tr class="total-row">
                    <td colspan="4">SUBTOTAL 05 PENGAJUAN CN</td>
                    <td class="num">{{ $rp($requestData['total_cn']) }}</td>
                    <td colspan="2"></td>
                    <td class="num">{{ $rp($sectionApprovedTotals['05']) }}</td>
                    <td></td>
                </tr>
            </tbody>
        </table>
    </div>
    @endif

    {{-- SEKSI 06: PENGELUARAN PABRIKAN --}}
    @if(count($sections['06']) > 0)
    <div class="section-block">
        <div class="section-title">06 Pengeluaran Pabrikan</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th class="center" style="width: 4%;">No</th>
                    <th style="width: 21%;">Penyedia</th>
                    <th class="num" style="width: 12%;">DP</th>
                    <th class="num" style="width: 12%;">Pelunasan</th>
                    <th class="num" style="width: 13%;">Total</th>
                    <th style="width: 14%;">Keterangan</th>
                    <th class="num" style="width: 12%;">Disetujui</th>
                    <th style="width: 12%;">Status &amp; Ket. Direksi</th>
                </tr>
            </thead>
            <tbody>
                @foreach($sections['06'] as $i => $row)
                @php
                    $isDiff = ($row['approval_status'] === 'partial') || ($row['approval_status'] === 'approved' && abs($row['approved_amount'] - $row['requested_amount']) > 0.001);
                @endphp
                <tr>
                    <td class="center">{{ $i + 1 }}</td>
                    <td>{{ $row['provider_name'] ?: '-' }}</td>
                    <td class="num">{{ $rp($row['dp_amount']) }}</td>
                    <td class="num">{{ $rp($row['settlement_amount']) }}</td>
                    <td class="num">
                        @if($isDiff)
                            <span class="strike">{{ $rp($row['requested_amount']) }}</span>
                        @else
                            {{ $rp($row['requested_amount']) }}
                        @endif
                    </td>
                    <td>{{ $row['description'] ?: '-' }}</td>
                    <td class="num">
                        @if($row['approval_status'] === 'pending')
                            -
                        @else
                            <span class="approved-val">{{ $rp($row['approved_amount']) }}</span>
                        @endif
                    </td>
                    <td>
                        <div class="status-mono">{{ $statusLabel($row['approval_status']) }}</div>
                        @if(!empty($row['direksi_note']))
                            <div class="item-note">{{ $row['direksi_note'] }}</div>
                        @endif
                    </td>
                </tr>
                @endforeach
                <tr class="total-row">
                    <td colspan="4">SUBTOTAL 06 PENGELUARAN PABRIKAN</td>
                    <td class="num">{{ $rp($requestData['total_pabrikan']) }}</td>
                    <td></td>
                    <td class="num">{{ $rp($sectionApprovedTotals['06']) }}</td>
                    <td></td>
                </tr>
            </tbody>
        </table>
    </div>
    @endif

    {{-- REKAPITULASI ANGGARAN --}}
    <div class="rekap-table">
        <div class="section-title">Rekapitulasi Kebutuhan Anggaran</div>
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 52%;">Seksi Anggaran</th>
                    <th class="num" style="width: 24%;">Total Pengajuan</th>
                    <th class="num" style="width: 24%;">Total Disetujui</th>
                </tr>
            </thead>
            <tbody>
                <tr>
                    <td>01 Trading Cash</td>
                    <td class="num">{{ $rp($requestData['total_trading_cash']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['01']) }}</td>
                </tr>
                <tr>
                    <td>02 Pembayaran Hutang Penyedia</td>
                    <td class="num">{{ $rp($requestData['total_hutang_penyedia']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['02']) }}</td>
                </tr>
                <tr>
                    <td>03 Pembayaran Hutang Ekspedisi</td>
                    <td class="num">{{ $rp($requestData['total_hutang_ekspedisi']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['03']) }}</td>
                </tr>
                <tr>
                    <td>04 Kebutuhan Operasional</td>
                    <td class="num">{{ $rp($requestData['total_operasional']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['04']) }}</td>
                </tr>
                <tr>
                    <td>05 Pengajuan CN</td>
                    <td class="num">{{ $rp($requestData['total_cn']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['05']) }}</td>
                </tr>
                <tr>
                    <td>06 Pengeluaran Pabrikan</td>
                    <td class="num">{{ $rp($requestData['total_pabrikan']) }}</td>
                    <td class="num">{{ $rp($sectionApprovedTotals['06']) }}</td>
                </tr>
                <tr class="total-row">
                    <td>GRAND TOTAL KEBUTUHAN ANGGARAN</td>
                    <td class="num">{{ $rp($requestData['grand_total']) }}</td>
                    <td class="num">{{ $rp($requestData['total_approved']) }}</td>
                </tr>
                <tr>
                    <td><strong>Saldo Saat Ini</strong></td>
                    <td class="num" colspan="2"><strong>{{ $rp($requestData['current_balance']) }}</strong></td>
                </tr>
                <tr>
                    <td><strong>Update Saldo Setelah Pengajuan ({{ $saldoAfterReq >= 0 ? 'Cukup' : 'Defisit' }})</strong></td>
                    <td class="num" colspan="2"><strong>{{ $rp($saldoAfterReq) }}</strong></td>
                </tr>
                <tr>
                    <td><strong>Update Saldo Setelah Persetujuan Direksi ({{ $saldoAfterApproved >= 0 ? 'Cukup' : 'Defisit' }})</strong></td>
                    <td class="num" colspan="2"><strong>{{ $rp($saldoAfterApproved) }}</strong></td>
                </tr>
            </tbody>
        </table>
    </div>

    {{-- CATATAN PENGAJU & KETERANGAN DIREKSI LEVEL DOKUMEN --}}
    @if(!empty($requestData['requester_notes']))
    <div class="note-box">
        <div class="note-box-title">Catatan Pengaju</div>
        <div class="note-box-body">{{ $requestData['requester_notes'] }}</div>
    </div>
    @endif

    @if(!empty($requestData['direksi_notes']))
    <div class="note-box">
        <div class="note-box-title">Keterangan Direksi</div>
        <div class="note-box-body">{{ $requestData['direksi_notes'] }}</div>
    </div>
    @endif

    {{-- TANDA TANGAN --}}
    <table class="sign-table">
        <tr>
            <td>
                <strong>Diajukan Oleh</strong>
                <div class="sign-space"></div>
                <div><strong>{{ $requestData['creator_name'] }}</strong></div>
            </td>
            <td>
                <strong>Mengetahui / Direksi</strong>
                <div class="sign-space"></div>
                <div><strong>{{ $requestData['reviewer_name'] ?: 'Direksi' }}</strong></div>
            </td>
        </tr>
    </table>

    <div class="footer-meta">Dicetak pada {{ $printedAt }}</div>
</body>
</html>
