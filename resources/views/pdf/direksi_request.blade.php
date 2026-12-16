<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Pengajuan Kebutuhan Anggaran - {{ $direksi->reference_number }}</title>
    <style>
        @page {
            margin: 1.2cm 1.2cm 1.5cm 1.2cm;
        }
        body {
            font-family: DejaVu Sans, Arial, Helvetica, sans-serif;
            font-size: 8.2px;
            color: #000000;
            background-color: #ffffff;
            margin: 0;
            padding: 0;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        .header-table {
            width: 100%;
            border-collapse: collapse;
        }
        .header-logo-cell {
            width: 21%;
            background-color: #ffffff;
            border: 0.75pt solid #94a3b8;
            border-bottom: none;
            padding: 6px 10px;
            text-align: center;
            vertical-align: middle;
        }
        .header-logo-img {
            max-height: 38px;
            max-width: 150px;
            background-color: #ffffff;
            display: inline-block;
        }
        .header-title-cell {
            background-color: #1f6e43;
            color: #ffffff;
            border-top: 0.75pt solid #94a3b8;
            border-bottom: none;
            border-left: 0.75pt solid #94a3b8;
            border-right: none;
            padding: 9px 12px;
            vertical-align: middle;
        }
        .header-status-cell {
            width: 19%;
            background-color: #1f6e43;
            border-top: 0.75pt solid #94a3b8;
            border-bottom: none;
            border-left: none;
            border-right: 0.75pt solid #94a3b8;
            padding: 9px 12px;
            text-align: right;
            vertical-align: middle;
        }
        .doc-title {
            font-size: 12px;
            font-weight: bold;
            color: #ffffff;
            margin: 0;
            letter-spacing: 0.25px;
        }
        .doc-subtitle {
            font-size: 7.4px;
            font-weight: normal;
            color: #ffffff;
            margin: 3px 0 0 0;
        }
        .meta-table td {
            border: 0.75pt solid #94a3b8;
            padding: 4.5px 8px;
            font-size: 8.2px;
        }
        .meta-label {
            background-color: #1f6e43;
            color: #ffffff;
            font-weight: bold;
            width: 16%;
        }
        .meta-val {
            background-color: #ffffff;
            color: #000000;
            font-weight: bold;
            width: 34%;
        }
        .section-bar {
            background-color: #1f6e43;
            color: #ffffff;
            border: 0.75pt solid #94a3b8;
            border-bottom: none;
            font-weight: bold;
            font-size: 8.2px;
            padding: 5px 8px;
            margin-top: 10px;
            letter-spacing: 0.2px;
        }
        .data-table th {
            background-color: #1f6e43;
            color: #ffffff;
            border: 0.75pt solid #94a3b8;
            padding: 4px 5px;
            font-size: 7.2px;
            font-weight: bold;
            text-transform: uppercase;
            text-align: center;
        }
        .data-table td {
            background-color: #ffffff;
            border: 0.75pt solid #94a3b8;
            padding: 3.8px 5px;
            font-size: 7.8px;
            color: #000000;
            vertical-align: top;
        }
        .data-table tr.row-off td {
            background-color: #ffffff;
            color: #475569;
        }
        .amt-off {
            text-decoration: line-through;
            color: #475569;
        }
        .amt-partial {
            display: block;
            color: #1f6e43;
            font-weight: bold;
        }
        .amt-strike {
            display: block;
            text-decoration: line-through;
            color: #475569;
            font-size: 6.8px;
            font-weight: normal;
        }
        .acc-on {
            display: inline-block;
            background-color: #1f6e43;
            color: #ffffff;
            border: none;
            font-weight: bold;
            font-size: 6.3px;
            padding: 1.5px 5px;
            border-radius: 2px;
        }
        .acc-partial {
            display: inline-block;
            background-color: #ffffff;
            color: #1f6e43;
            border: none;
            font-weight: bold;
            font-size: 6.3px;
            padding: 1.5px 4px;
        }
        .acc-off {
            display: inline-block;
            background-color: #ffffff;
            color: #475569;
            border: none;
            font-weight: bold;
            font-size: 6.3px;
            padding: 1.5px 4px;
        }
        .subcat-row td {
            background-color: #ffffff !important;
            color: #000000;
            font-weight: bold;
            font-size: 7.8px;
            padding: 4px 6px;
            text-align: left;
            border: 0.75pt solid #94a3b8;
        }
        .subtotal-row td {
            background-color: #1f6e43 !important;
            color: #ffffff;
            font-weight: bold;
            font-size: 8px;
            border: 0.75pt solid #94a3b8;
            padding: 4.5px 6px;
        }
        .subtotal-sub td {
            background-color: #ffffff !important;
            color: #000000;
            font-weight: bold;
            font-size: 7.5px;
            border: 0.75pt solid #94a3b8;
            padding: 3.5px 6px;
        }
        .recap-box {
            margin-top: 12px;
            page-break-inside: avoid;
        }
        .recap-header {
            background-color: #1f6e43;
            color: #ffffff;
            border: 0.75pt solid #94a3b8;
            border-bottom: none;
            font-weight: bold;
            font-size: 8.5px;
            padding: 5px 8px;
            letter-spacing: 0.2px;
        }
        .recap-table td {
            border: 0.75pt solid #94a3b8;
            padding: 5px 8px;
            font-size: 8.5px;
            color: #000000;
        }
        .recap-label {
            font-weight: bold;
            background-color: #ffffff;
            width: 72%;
        }
        .recap-val {
            text-align: right;
            font-weight: bold;
            background-color: #ffffff;
            width: 28%;
            white-space: nowrap;
        }
        .recap-grand td {
            background-color: #1f6e43;
            color: #ffffff;
            font-size: 9.2px;
            border: 0.75pt solid #94a3b8;
        }
        .sign-table {
            margin-top: 16px;
            page-break-inside: avoid;
        }
        .sign-table th {
            background-color: #1f6e43;
            color: #ffffff;
            border: 0.75pt solid #94a3b8;
            padding: 5px;
            font-size: 8px;
            text-align: center;
        }
        .sign-table td {
            background-color: #ffffff;
            border: 0.75pt solid #94a3b8;
            padding: 8px 6px;
            text-align: center;
            vertical-align: middle;
        }
        .text-right { text-align: right !important; white-space: nowrap; }
        .text-center { text-align: center !important; }
        .muted { color: #475569; font-style: italic; }
        .dir-note { color: #1f6e43; font-weight: bold; font-size: 7.2px; margin-top: 2px; }
        .status-badge {
            display: inline-block;
            padding: 3.5px 9px;
            font-size: 7.4px;
            font-weight: bold;
            background-color: #ffffff;
            color: #1f6e43;
            border: none;
            border-radius: 2px;
        }
        .footer {
            position: fixed;
            bottom: -1.1cm;
            left: 0;
            right: 0;
            border-top: 0.75pt solid #94a3b8;
            padding-top: 4px;
            font-size: 7.4px;
            color: #475569;
        }
        .page-num:after {
            content: "Halaman " counter(page);
        }
    </style>
</head>
<body>
    @php
        $m = $metrics ?? $direksi->computeMetrics();
        $sec = $m['sections'];
        $fmtRp = function ($n) {
            $rounded = round((float) $n, 2);
            $abs = abs($rounded);
            $decimals = ($abs - floor($abs)) > 0.0001 ? 2 : 0;
            return ($rounded < 0 ? '-Rp ' : 'Rp ') . number_format($abs, $decimals, ',', '.');
        };
        $fmtDate = fn ($d) => $d ? \Carbon\Carbon::parse($d)->locale('id')->translatedFormat('d M Y') : '-';
        $getState = fn ($secKey, $row) => \App\Models\DireksiRequest::itemApprovalState($secKey, $row, (string) $direksi->status);
        $getApproved = fn ($secKey, $row) => \App\Models\DireksiRequest::itemApprovedAmount($secKey, $row, (string) $direksi->status);
        $badgeClass = fn ($st) => $st === 'full' ? 'acc-on' : ($st === 'partial' ? 'acc-partial' : 'acc-off');
        $badgeText = fn ($st) => $st === 'full' ? 'APPROVE' : ($st === 'partial' ? 'SEBAGIAN' : 'BELUM');
        $partialItems = (int) ($m['partial_items'] ?? 0);
        $statusMap = [
            'approved' => 'APPROVE SEMUA',
            'partial' => 'APPROVE SEBAGIAN (' . $m['approved_items'] . '/' . $m['total_items'] . ')',
            'pending' => 'BELUM APPROVE',
        ];
        $statusLabel = $statusMap[$m['derived_status']] ?? 'BELUM APPROVE';
        $resolvedLogo = !empty($logoSrc) ? $logoSrc : '';
        $tradingCash = is_array($direksi->trading_cash_items) ? $direksi->trading_cash_items : [];
        $supplierDebts = is_array($direksi->supplier_debt_items) ? $direksi->supplier_debt_items : [];
        $expeditionDebts = is_array($direksi->expedition_debt_items) ? $direksi->expedition_debt_items : [];
        $operationalGroups = is_array($direksi->operational_groups) ? $direksi->operational_groups : [];
        $cnItems = is_array($direksi->cn_items) ? $direksi->cn_items : [];
        $pabrikanItems = is_array($direksi->pabrikan_items) ? $direksi->pabrikan_items : [];
        $activeSubtitleParts = [];
        if (!empty($tradingCash)) $activeSubtitleParts[] = 'TRADING CASH';
        if (!empty($supplierDebts)) $activeSubtitleParts[] = 'HUTANG PENYEDIA';
        if (!empty($expeditionDebts)) $activeSubtitleParts[] = 'EKSPEDISI';
        if (($sec['operational']['total'] ?? 0) > 0) $activeSubtitleParts[] = 'OPERASIONAL';
        if (!empty($cnItems)) $activeSubtitleParts[] = 'PENGAJUAN CN';
        if (!empty($pabrikanItems)) $activeSubtitleParts[] = 'PABRIKAN';
        $subtitleText = !empty($activeSubtitleParts)
            ? implode(' / ', $activeSubtitleParts)
            : 'TRADING CASH / HUTANG PENYEDIA / EKSPEDISI / OPERASIONAL / PENGAJUAN CN / PABRIKAN';
    @endphp

    <div class="footer">
        <table>
            <tr>
                <td>{{ $direksi->company_name }} | {{ $direksi->reference_number }}</td>
                <td class="text-right"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    <table class="header-table">
        <tr>
            @if(!empty($resolvedLogo))
                <td class="header-logo-cell">
                    <img src="{{ $resolvedLogo }}" class="header-logo-img" alt="Logo {{ $direksi->company_name }}" />
                </td>
                <td class="header-title-cell" style="width: 60%; border-left: none;">
                    <p class="doc-title">PENGAJUAN KEBUTUHAN ANGGARAN | {{ strtoupper($direksi->company_name) }}</p>
                    <p class="doc-subtitle">{{ $subtitleText }}</p>
                </td>
            @else
                <td class="header-title-cell" style="width: 81%;">
                    <p class="doc-title">PENGAJUAN KEBUTUHAN ANGGARAN | {{ strtoupper($direksi->company_name) }}</p>
                    <p class="doc-subtitle">{{ $subtitleText }}</p>
                </td>
            @endif
            <td class="header-status-cell">
                <span class="status-badge">{{ $statusLabel }}</span>
            </td>
        </tr>
    </table>

    <table class="meta-table">
        <tr>
            <td class="meta-label">NO. PENGAJUAN</td>
            <td class="meta-val">{{ $direksi->reference_number }}</td>
            <td class="meta-label">TANGGAL ANGGARAN</td>
            <td class="meta-val">{{ $fmtDate($direksi->budget_date) }}</td>
        </tr>
        <tr>
            <td class="meta-label">DIAJUKAN OLEH</td>
            <td class="meta-val">{{ $direksi->requester->name ?? '-' }}{{ $direksi->division?->name ? ' (' . $direksi->division->name . ')' : '' }}</td>
            <td class="meta-label">ITEM APPROVE</td>
            <td class="meta-val">{{ $m['approved_items'] }} dari {{ $m['total_items'] }} item{{ $partialItems > 0 ? ' (' . $partialItems . ' sebagian)' : '' }}</td>
        </tr>
        @if(!empty($direksi->notes))
            <tr>
                <td class="meta-label">CATATAN PENGAJU</td>
                <td colspan="3" style="background-color: #ffffff; color: #000000;">{!! nl2br(e($direksi->notes)) !!}</td>
            </tr>
        @endif
        @if(!empty($direksi->approval_notes))
            <tr>
                <td class="meta-label">KETERANGAN DIREKSI</td>
                <td colspan="3" style="background-color: #ffffff; color: #000000;">{!! nl2br(e($direksi->approval_notes)) !!}</td>
            </tr>
        @endif
    </table>

    {{-- 01 TRADING CASH --}}
    @if(!empty($tradingCash))
    <div class="section-bar">01 &nbsp; RENCANA PENGELUARAN PEMBAYARAN TRADING CASH ({{ $sec['trading_cash']['approved'] }}/{{ $sec['trading_cash']['total'] }} APPROVE)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 10%;">TGL PENGAJUAN</th>
                <th style="width: 17.5%;">NAMA OUTLET</th>
                <th style="width: 23.5%;">NAMA PRODUK</th>
                <th style="width: 6%;">QTY</th>
                <th style="width: 7%;">SATUAN</th>
                <th style="width: 12%;">PENYEDIA</th>
                <th style="width: 12%;">TOTAL (Rp)</th>
                <th style="width: 8%;">APPROVE</th>
            </tr>
        </thead>
        <tbody>
            @forelse($tradingCash as $row)
                @php
                    $st = $getState('trading_cash', $row);
                    $appAmt = $getApproved('trading_cash', $row);
                @endphp
                <tr class="{{ $st === 'none' ? 'row-off' : '' }}">
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td class="text-center">{{ $fmtDate($row['tanggal_pengajuan'] ?? null) }}</td>
                    <td>{{ ($row['nama_outlet'] ?? '') !== '' ? $row['nama_outlet'] : '-' }}</td>
                    <td>
                        {{ ($row['nama_produk'] ?? '') !== '' ? $row['nama_produk'] : '-' }}
                        @if(!empty($row['keterangan_direksi']))
                            <div class="dir-note">Ket. Direksi: {{ $row['keterangan_direksi'] }}</div>
                        @endif
                    </td>
                    <td class="text-center">{{ rtrim(rtrim(number_format((float) ($row['qty'] ?? 0), 2, ',', '.'), '0'), ',') }}</td>
                    <td class="text-center">{{ ($row['satuan'] ?? '') !== '' ? $row['satuan'] : '-' }}</td>
                    <td>{{ ($row['penyedia'] ?? '') !== '' ? $row['penyedia'] : '-' }}</td>
                    <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">
                        @if($st === 'partial')
                            <span class="amt-partial">{{ $fmtRp($appAmt) }}</span>
                            <span class="amt-strike">{{ $fmtRp($row['total_pengajuan'] ?? 0) }}</span>
                        @else
                            {{ $fmtRp($row['total_pengajuan'] ?? 0) }}
                        @endif
                    </td>
                    <td class="text-center">
                        <span class="{{ $badgeClass($st) }}">{{ $badgeText($st) }}</span>
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="9" class="text-center muted">Tidak ada item pada seksi Trading Cash.</td>
                </tr>
            @endforelse
            <tr class="subtotal-sub">
                <td colspan="7" class="text-right">TOTAL DIAJUKAN TRADING CASH</td>
                <td class="text-right">{{ $fmtRp($sec['trading_cash']['submitted_amount']) }}</td>
                <td></td>
            </tr>
            <tr class="subtotal-row">
                <td colspan="7" class="text-right">TOTAL APPROVE TRADING CASH</td>
                <td class="text-right">{{ $fmtRp($sec['trading_cash']['approved_amount']) }}</td>
                <td class="text-center">{{ $sec['trading_cash']['approved'] }}/{{ $sec['trading_cash']['total'] }}</td>
            </tr>
        </tbody>
    </table>
    @endif

    {{-- 02 HUTANG PENYEDIA --}}
    @if(!empty($supplierDebts))
    <div class="section-bar">02 &nbsp; PEMBAYARAN HUTANG PENYEDIA ({{ $sec['supplier_debt']['approved'] }}/{{ $sec['supplier_debt']['total'] }} APPROVE)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 33%;">NAMA PENYEDIA</th>
                <th style="width: 16%;">TOTAL HUTANG (Rp)</th>
                <th style="width: 16%;">RENCANA REALISASI (Rp)</th>
                <th style="width: 23%;">KETERANGAN</th>
                <th style="width: 8%;">APPROVE</th>
            </tr>
        </thead>
        <tbody>
            @forelse($supplierDebts as $row)
                @php
                    $st = $getState('supplier_debt', $row);
                    $appAmt = $getApproved('supplier_debt', $row);
                @endphp
                <tr class="{{ $st === 'none' ? 'row-off' : '' }}">
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td>{{ ($row['nama_penyedia'] ?? '') !== '' ? $row['nama_penyedia'] : '-' }}</td>
                    <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">{{ $fmtRp($row['total_hutang'] ?? 0) }}</td>
                    <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">
                        @if($st === 'partial')
                            <span class="amt-partial">{{ $fmtRp($appAmt) }}</span>
                            <span class="amt-strike">{{ $fmtRp($row['rencana_realisasi'] ?? 0) }}</span>
                        @else
                            {{ $fmtRp($row['rencana_realisasi'] ?? 0) }}
                        @endif
                    </td>
                    <td>
                        @if(($row['keterangan'] ?? '') !== '' || !empty($row['keterangan_direksi']))
                            @if(($row['keterangan'] ?? '') !== '')
                                <div>{{ $row['keterangan'] }}</div>
                            @endif
                            @if(!empty($row['keterangan_direksi']))
                                <div class="dir-note">Ket. Direksi: {{ $row['keterangan_direksi'] }}</div>
                            @endif
                        @else
                            -
                        @endif
                    </td>
                    <td class="text-center">
                        <span class="{{ $badgeClass($st) }}">{{ $badgeText($st) }}</span>
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="6" class="text-center muted">Tidak ada item pada seksi Pembayaran Hutang Penyedia.</td>
                </tr>
            @endforelse
            <tr class="subtotal-sub">
                <td colspan="2" class="text-right">TOTAL DIAJUKAN</td>
                <td class="text-right">{{ $fmtRp($sec['supplier_debt']['submitted_debt']) }}</td>
                <td class="text-right">{{ $fmtRp($sec['supplier_debt']['submitted_amount']) }}</td>
                <td colspan="2"></td>
            </tr>
            <tr class="subtotal-row">
                <td colspan="2" class="text-right">TOTAL APPROVE</td>
                <td class="text-right">{{ $fmtRp($sec['supplier_debt']['approved_debt']) }}</td>
                <td class="text-right">{{ $fmtRp($sec['supplier_debt']['approved_amount']) }}</td>
                <td></td>
                <td class="text-center">{{ $sec['supplier_debt']['approved'] }}/{{ $sec['supplier_debt']['total'] }}</td>
            </tr>
        </tbody>
    </table>
    @endif

    {{-- 03 HUTANG EKSPEDISI --}}
    @if(!empty($expeditionDebts))
    <div class="section-bar">03 &nbsp; PEMBAYARAN HUTANG EKSPEDISI ({{ $sec['expedition_debt']['approved'] }}/{{ $sec['expedition_debt']['total'] }} APPROVE)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 66%;">NAMA EKSPEDISI</th>
                <th style="width: 22%;">TOTAL HUTANG (Rp)</th>
                <th style="width: 8%;">APPROVE</th>
            </tr>
        </thead>
        <tbody>
            @forelse($expeditionDebts as $row)
                @php
                    $st = $getState('expedition_debt', $row);
                    $appAmt = $getApproved('expedition_debt', $row);
                @endphp
                <tr class="{{ $st === 'none' ? 'row-off' : '' }}">
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td>
                        {{ ($row['nama_ekspedisi'] ?? '') !== '' ? $row['nama_ekspedisi'] : '-' }}
                        @if(!empty($row['keterangan_direksi']))
                            <div class="dir-note">Ket. Direksi: {{ $row['keterangan_direksi'] }}</div>
                        @endif
                    </td>
                    <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">
                        @if($st === 'partial')
                            <span class="amt-partial">{{ $fmtRp($appAmt) }}</span>
                            <span class="amt-strike">{{ $fmtRp($row['total_hutang'] ?? 0) }}</span>
                        @else
                            {{ $fmtRp($row['total_hutang'] ?? 0) }}
                        @endif
                    </td>
                    <td class="text-center">
                        <span class="{{ $badgeClass($st) }}">{{ $badgeText($st) }}</span>
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="4" class="text-center muted">Tidak ada item pada seksi Pembayaran Hutang Ekspedisi.</td>
                </tr>
            @endforelse
            <tr class="subtotal-sub">
                <td colspan="2" class="text-right">TOTAL DIAJUKAN HUTANG EKSPEDISI</td>
                <td class="text-right">{{ $fmtRp($sec['expedition_debt']['submitted_amount']) }}</td>
                <td></td>
            </tr>
            <tr class="subtotal-row">
                <td colspan="2" class="text-right">TOTAL APPROVE HUTANG EKSPEDISI</td>
                <td class="text-right">{{ $fmtRp($sec['expedition_debt']['approved_amount']) }}</td>
                <td class="text-center">{{ $sec['expedition_debt']['approved'] }}/{{ $sec['expedition_debt']['total'] }}</td>
            </tr>
        </tbody>
    </table>
    @endif

    {{-- 04 KEBUTUHAN OPERASIONAL --}}
    @if(($sec['operational']['total'] ?? 0) > 0)
    <div class="section-bar">04 &nbsp; KEBUTUHAN OPERASIONAL ({{ $sec['operational']['approved'] }}/{{ $sec['operational']['total'] }} APPROVE)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 43%;">KETERANGAN</th>
                <th style="width: 17%;">NOMINAL (Rp)</th>
                <th style="width: 28%;">KETERANGAN TAMBAHAN</th>
                <th style="width: 8%;">APPROVE</th>
            </tr>
        </thead>
        <tbody>
            @forelse($operationalGroups as $group)
                <tr class="subcat-row">
                    <td colspan="5">{{ strtoupper($group['title'] ?? 'OPERASIONAL') }}</td>
                </tr>
                @foreach(($group['items'] ?? []) as $row)
                    @php
                        $st = $getState('operational', $row);
                        $appAmt = $getApproved('operational', $row);
                    @endphp
                    <tr class="{{ $st === 'none' ? 'row-off' : '' }}">
                        <td class="text-center">{{ $loop->iteration }}</td>
                        <td>{{ ($row['keterangan'] ?? '') !== '' ? $row['keterangan'] : '-' }}</td>
                        <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">
                            @if($st === 'partial')
                                <span class="amt-partial">{{ $fmtRp($appAmt) }}</span>
                                <span class="amt-strike">{{ $fmtRp($row['nominal'] ?? 0) }}</span>
                            @else
                                {{ $fmtRp($row['nominal'] ?? 0) }}
                            @endif
                        </td>
                        <td>
                            @if(($row['keterangan_tambahan'] ?? '') !== '' || !empty($row['keterangan_direksi']))
                                @if(($row['keterangan_tambahan'] ?? '') !== '')
                                    <div>{{ $row['keterangan_tambahan'] }}</div>
                                @endif
                                @if(!empty($row['keterangan_direksi']))
                                    <div class="dir-note">Ket. Direksi: {{ $row['keterangan_direksi'] }}</div>
                                @endif
                            @else
                                -
                            @endif
                        </td>
                        <td class="text-center">
                            <span class="{{ $badgeClass($st) }}">{{ $badgeText($st) }}</span>
                        </td>
                    </tr>
                @endforeach
            @empty
                <tr>
                    <td colspan="5" class="text-center muted">Tidak ada item pada seksi Kebutuhan Operasional.</td>
                </tr>
            @endforelse
            <tr class="subtotal-sub">
                <td colspan="2" class="text-right">TOTAL DIAJUKAN OPERASIONAL</td>
                <td class="text-right">{{ $fmtRp($sec['operational']['submitted_amount']) }}</td>
                <td colspan="2"></td>
            </tr>
            <tr class="subtotal-row">
                <td colspan="2" class="text-right">TOTAL APPROVE OPERASIONAL</td>
                <td class="text-right">{{ $fmtRp($sec['operational']['approved_amount']) }}</td>
                <td></td>
                <td class="text-center">{{ $sec['operational']['approved'] }}/{{ $sec['operational']['total'] }}</td>
            </tr>
        </tbody>
    </table>
    @endif

    {{-- 05 PENGAJUAN CN (RENCANA PENGELUARAN PELATIHAN PENGEMBANGAN) --}}
    @if(!empty($cnItems))
    <div class="section-bar">05 &nbsp; PENGAJUAN CN - RENCANA PENGELUARAN PELATIHAN PENGEMBANGAN ({{ $sec['cn']['approved'] }}/{{ $sec['cn']['total'] }} APPROVE)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 3.5%;">NO.</th>
                <th style="width: 18.5%;">KETERANGAN</th>
                <th style="width: 13%;">NILAI INV (Rp)</th>
                <th style="width: 9.5%;">TGL BAYAR</th>
                <th style="width: 13%;">NILAI CN (Rp)</th>
                <th style="width: 7%;">TF/CASH</th>
                <th style="width: 27.5%;">KETERANGAN DETAIL</th>
                <th style="width: 8%;">APPROVE</th>
            </tr>
        </thead>
        <tbody>
            @forelse($cnItems as $row)
                @php
                    $st = $getState('cn', $row);
                    $appAmt = $getApproved('cn', $row);
                @endphp
                <tr class="{{ $st === 'none' ? 'row-off' : '' }}">
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td>{{ ($row['nama_tujuan'] ?? '') !== '' ? $row['nama_tujuan'] : '-' }}</td>
                    <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">{{ $fmtRp($row['nilai_inv'] ?? 0) }}</td>
                    <td class="text-center">{{ $fmtDate($row['tanggal_bayar'] ?? null) }}</td>
                    <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">
                        @if($st === 'partial')
                            <span class="amt-partial">{{ $fmtRp($appAmt) }}</span>
                            <span class="amt-strike">{{ $fmtRp($row['nilai_cn'] ?? 0) }}</span>
                        @else
                            {{ $fmtRp($row['nilai_cn'] ?? 0) }}
                        @endif
                    </td>
                    <td class="text-center">{{ ($row['metode_bayar'] ?? 'TF') === 'CASH' ? 'CASH' : 'TF' }}</td>
                    <td>
                        @if(($row['keterangan'] ?? '') !== '' || !empty($row['keterangan_direksi']))
                            @if(($row['keterangan'] ?? '') !== '')
                                <div>{{ $row['keterangan'] }}</div>
                            @endif
                            @if(!empty($row['keterangan_direksi']))
                                <div class="dir-note">Ket. Direksi: {{ $row['keterangan_direksi'] }}</div>
                            @endif
                        @else
                            -
                        @endif
                    </td>
                    <td class="text-center">
                        <span class="{{ $badgeClass($st) }}">{{ $badgeText($st) }}</span>
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="8" class="text-center muted">Tidak ada item pada seksi Pengajuan CN.</td>
                </tr>
            @endforelse
            <tr class="subtotal-sub">
                <td colspan="2" class="text-right">TOTAL DIAJUKAN</td>
                <td class="text-right">{{ $fmtRp($sec['cn']['submitted_invoice']) }}</td>
                <td></td>
                <td class="text-right">{{ $fmtRp($sec['cn']['submitted_amount']) }}</td>
                <td colspan="3"></td>
            </tr>
            <tr class="subtotal-row">
                <td colspan="2" class="text-right">GRAND TOTAL APPROVE CN</td>
                <td class="text-right">{{ $fmtRp($sec['cn']['approved_invoice']) }}</td>
                <td></td>
                <td class="text-right">{{ $fmtRp($sec['cn']['approved_amount']) }}</td>
                <td colspan="2"></td>
                <td class="text-center">{{ $sec['cn']['approved'] }}/{{ $sec['cn']['total'] }}</td>
            </tr>
        </tbody>
    </table>
    @endif

    {{-- 06 RENCANA PENGELUARAN PEMBAYARAN PABRIKAN --}}
    @if(!empty($pabrikanItems))
    <div class="section-bar">06 &nbsp; RENCANA PENGELUARAN PEMBAYARAN PABRIKAN ({{ $sec['pabrikan']['approved'] }}/{{ $sec['pabrikan']['total'] }} APPROVE)</div>
    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">NO.</th>
                <th style="width: 30%;">PENYEDIA</th>
                <th style="width: 16.5%;">DP (Rp)</th>
                <th style="width: 16.5%;">PELUNASAN (Rp)</th>
                <th style="width: 25%;">KETERANGAN</th>
                <th style="width: 8%;">APPROVE</th>
            </tr>
        </thead>
        <tbody>
            @forelse($pabrikanItems as $row)
                @php
                    $st = $getState('pabrikan', $row);
                    $appAmt = $getApproved('pabrikan', $row);
                    $dpVal = max(0.0, round((float) ($row['dp'] ?? 0), 2));
                    $pelVal = max(0.0, round((float) ($row['pelunasan'] ?? 0), 2));
                    if ($pelVal <= 0.0001) {
                        $appDp = $appAmt;
                        $appPel = 0.0;
                    } else {
                        $appDp = min($dpVal, $appAmt);
                        $appPel = round(max(0.0, $appAmt - $appDp), 2);
                    }
                @endphp
                <tr class="{{ $st === 'none' ? 'row-off' : '' }}">
                    <td class="text-center">{{ $loop->iteration }}</td>
                    <td>{{ ($row['penyedia'] ?? '') !== '' ? $row['penyedia'] : '-' }}</td>
                    <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">
                        @if($st === 'partial' && abs($appDp - $dpVal) > 0.009)
                            <span class="amt-partial">{{ $fmtRp($appDp) }}</span>
                            <span class="amt-strike">{{ $fmtRp($dpVal) }}</span>
                        @else
                            {{ $fmtRp($dpVal) }}
                        @endif
                    </td>
                    <td class="text-right {{ $st === 'none' ? 'amt-off' : '' }}">
                        @if($st === 'partial' && abs($appPel - $pelVal) > 0.009)
                            <span class="amt-partial">{{ $fmtRp($appPel) }}</span>
                            <span class="amt-strike">{{ $fmtRp($pelVal) }}</span>
                        @else
                            {{ $fmtRp($pelVal) }}
                        @endif
                    </td>
                    <td>
                        @if(($row['keterangan'] ?? '') !== '' || !empty($row['keterangan_direksi']))
                            @if(($row['keterangan'] ?? '') !== '')
                                <div>{{ $row['keterangan'] }}</div>
                            @endif
                            @if(!empty($row['keterangan_direksi']))
                                <div class="dir-note">Ket. Direksi: {{ $row['keterangan_direksi'] }}</div>
                            @endif
                        @else
                            -
                        @endif
                    </td>
                    <td class="text-center">
                        <span class="{{ $badgeClass($st) }}">{{ $badgeText($st) }}</span>
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="6" class="text-center muted">Kosong.</td>
                </tr>
            @endforelse
            <tr class="subtotal-sub">
                <td colspan="2" class="text-right">TOTAL DIAJUKAN</td>
                <td class="text-right">{{ $fmtRp($sec['pabrikan']['submitted_dp']) }}</td>
                <td class="text-right">{{ $fmtRp($sec['pabrikan']['submitted_pelunasan']) }}</td>
                <td class="text-right">Total: {{ $fmtRp($sec['pabrikan']['submitted_amount']) }}</td>
                <td></td>
            </tr>
            <tr class="subtotal-row">
                <td colspan="2" class="text-right">TOTAL APPROVE PABRIKAN</td>
                <td class="text-right">{{ $fmtRp($sec['pabrikan']['approved_dp']) }}</td>
                <td class="text-right">{{ $fmtRp($sec['pabrikan']['approved_pelunasan']) }}</td>
                <td class="text-right">Total: {{ $fmtRp($sec['pabrikan']['approved_amount']) }}</td>
                <td class="text-center">{{ $sec['pabrikan']['approved'] }}/{{ $sec['pabrikan']['total'] }}</td>
            </tr>
        </tbody>
    </table>
    @endif

    {{-- REKAPITULASI KEBUTUHAN DAN SALDO --}}
    <div class="recap-box">
        <div class="recap-header">REKAPITULASI KEBUTUHAN DAN SALDO</div>
        <table class="recap-table">
            <tr>
                <td class="recap-label">SALDO SAAT INI</td>
                <td class="recap-val">{{ $fmtRp($m['current_balance']) }}</td>
            </tr>
            <tr>
                <td class="recap-label">TOTAL DIAJUKAN ({{ $m['total_items'] }} ITEM)</td>
                <td class="recap-val">{{ $fmtRp($m['submitted_grand_total']) }}</td>
            </tr>
            <tr class="recap-grand">
                <td class="recap-label">GRAND TOTAL APPROVE ({{ $m['approved_items'] }} / {{ $m['total_items'] }} ITEM)</td>
                <td class="recap-val">{{ $fmtRp($m['approved_grand_total']) }}</td>
            </tr>
            <tr>
                <td class="recap-label">UPDATE SALDO SETELAH PENGELUARAN (APPROVE)</td>
                <td class="recap-val" style="color: #000000;">
                    {{ $fmtRp($m['approved_remaining_balance']) }}{{ $m['approved_remaining_balance'] < 0 ? ' (DEFISIT)' : '' }}
                </td>
            </tr>
        </table>
    </div>

    <table class="sign-table">
        <tr>
            <th style="width: 34%;">Diajukan Oleh</th>
            <th style="width: 34%;">Disetujui Oleh (Direksi)</th>
            <th style="width: 32%;">Verifikasi Dokumen</th>
        </tr>
        <tr>
            <td style="height: 62px; vertical-align: bottom;">
                <div style="font-weight: bold;">{{ $direksi->requester->name ?? '-' }}</div>
                <div style="font-size: 7.5px; color: #475569;">{{ $direksi->division->name ?? '-' }}</div>
            </td>
            <td style="height: 62px; vertical-align: bottom;">
                @if($m['approved_items'] > 0)
                    <div style="font-size: 7.4px; font-weight: bold; color: #1f6e43; margin-bottom: 12px;">
                        {{ $m['derived_status'] === 'approved' ? 'APPROVE SEMUA' : 'APPROVE SEBAGIAN (' . $m['approved_items'] . '/' . $m['total_items'] . ')' }}
                        {{ $direksi->approved_at ? $direksi->approved_at->format('d/m/Y H:i') : '' }}
                    </div>
                    <div style="font-weight: bold;">{{ $direksi->approver->name ?? 'Direksi' }}</div>
                    <div style="font-size: 7.5px; color: #475569;">Direksi</div>
                @else
                    <div style="font-size: 7.5px; color: #475569;">Belum ada item di-approve</div>
                @endif
            </td>
            <td>
                <img src="data:image/svg+xml;base64,{!! $qrCode !!}" width="52" height="52" alt="QR" />
                <div style="font-size: 7px; color: #475569; margin-top: 2px;">{{ $direksi->reference_number }}</div>
            </td>
        </tr>
    </table>
</body>
</html>
