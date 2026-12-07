<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>{{ $title }}</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 11)));
        $tableFontSize = max(7.5, min(11.5, round($pdfSize * 0.78, 1)));
        $compactFontSize = max(6, min(8.5, round($pdfSize * 0.58, 1)));

        $idMonths = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $now = \Carbon\Carbon::now();
        $printedDateId = $now->day . ' ' . ($idMonths[$now->month] ?? $now->format('F')) . ' ' . $now->year;
        $printedDateTimeId = $printedDateId . ', ' . $now->format('H:i:s');
    @endphp
    <style>
        @page {
            margin: 1.5cm 1.5cm 2.1cm 1.5cm;
        }
        * {
            box-sizing: border-box;
        }
        html {
            background-color: #ffffff;
        }
        body {
            background-color: #ffffff;
            color: #1e293b;
            font-family: {!! $pdfFont !!};
            font-size: {{ $pdfSize }}px;
            margin: 0;
            padding: 0;
            line-height: 1.4;
        }

        .doc-header {
            width: 100%;
            border-collapse: collapse;
            border-bottom: 2.5px solid #1e3a8a;
            margin-bottom: 14px;
        }
        .doc-header td {
            border: none;
            padding: 0 0 8px 0;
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
        .doc-meta {
            text-align: right;
            font-size: 8.5px;
            color: #475569;
        }

        .section-title {
            margin: 16px 0 8px 0;
            font-size: 11px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            border-bottom: 1.5px solid #cbd5e1;
            padding-bottom: 4px;
            page-break-after: avoid;
        }
        .sub-heading {
            margin: 10px 0 5px 0;
            font-size: 10px;
            font-weight: bold;
            color: #1e3a8a;
            page-break-after: avoid;
        }
        .preview-note {
            font-size: 8.5px;
            color: #475569;
            font-style: italic;
            margin: -3px 0 7px 0;
        }

        table.layout-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 12px;
        }
        table.layout-grid > tbody > tr > td,
        table.layout-grid > tr > td {
            border: none;
            padding: 0 4px;
            vertical-align: top;
        }
        table.layout-grid > tbody > tr > td:first-child,
        table.layout-grid > tr > td:first-child { padding-left: 0; }
        table.layout-grid > tbody > tr > td:last-child,
        table.layout-grid > tr > td:last-child { padding-right: 0; }

        .kpi-card {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 8px 9px;
        }
        .kpi-label {
            font-size: 7.5px;
            margin: 0 0 3px 0;
            font-weight: bold;
            text-transform: uppercase;
            color: #475569;
        }
        .kpi-val {
            font-size: 11px;
            font-weight: bold;
            margin: 0;
            color: #0f172a;
        }

        .chart-card {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 8px 10px;
            text-align: center;
            margin-bottom: 10px;
            page-break-inside: avoid;
        }
        .chart-card-title {
            margin: 0 0 6px 0;
            font-size: 10px;
            font-weight: bold;
            color: #1e3a8a;
            text-align: left;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
            table-layout: auto;
            page-break-inside: auto;
        }
        .data-table tr {
            page-break-inside: avoid;
            page-break-after: auto;
        }
        .data-table thead { display: table-header-group; }
        .data-table tfoot { display: table-footer-group; }
        .data-table th {
            background-color: #1e40af;
            color: #ffffff;
            font-weight: bold;
            text-transform: uppercase;
            font-size: {{ max(7, round($tableFontSize - 0.5, 1)) }}px;
            border: 1px solid #1e3a8a;
            padding: 6px 6px;
            text-align: left;
            vertical-align: middle;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }
        .data-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 6px;
            text-align: left;
            font-size: {{ $tableFontSize }}px;
            color: #1e293b;
            vertical-align: top;
            word-wrap: break-word;
            overflow-wrap: break-word;
            line-height: 1.35;
        }
        .data-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }

        table.compact-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 16px;
            table-layout: fixed;
            page-break-inside: auto;
        }
        .compact-table tr { page-break-inside: avoid; }
        .compact-table thead { display: table-header-group; }
        .compact-table th {
            background-color: #1e40af;
            color: #ffffff;
            font-weight: bold;
            text-transform: uppercase;
            font-size: {{ max(5.5, round($compactFontSize - 0.3, 1)) }}px;
            border: 1px solid #1e3a8a;
            padding: 4px 3px;
            text-align: center;
            vertical-align: middle;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }
        .compact-table td {
            border: 1px solid #cbd5e1;
            padding: 4px 3px;
            font-size: {{ $compactFontSize }}px;
            color: #1e293b;
            vertical-align: top;
            word-wrap: break-word;
            overflow-wrap: break-word;
            line-height: 1.25;
        }
        .compact-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }

        table.mini-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 6px;
        }
        .mini-table th,
        .mini-table td {
            border: 1px solid #cbd5e1;
            padding: 4px 6px;
            font-size: 8.5px;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }
        .mini-table th {
            background-color: #f1f5f9;
            color: #1e293b;
            text-align: left;
            font-weight: bold;
        }

        .text-right { text-align: right !important; }
        .text-center { text-align: center !important; }
        .nowrap { white-space: nowrap; }
        .page-break { page-break-before: always; }

        .signature-wrap {
            margin-top: 24px;
            page-break-inside: avoid;
            width: 100%;
        }
        .signature-table { width: 100%; border-collapse: collapse; }
        .signature-table td { border: none; padding: 0; }
        .signature-box {
            text-align: center;
            width: 240px;
            margin-left: auto;
            font-size: 9.5px;
            color: #1e293b;
        }
        .signature-box p { margin: 2px 0; }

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
                <h2 class="doc-title">{{ $title }}</h2>
            </td>
            <td style="width: 32%;" class="doc-meta">
                <div><strong>Dicetak pada:</strong> {{ $printedDateTimeId }}</div>
            </td>
        </tr>
    </table>

    <!-- RINGKASAN -->
    @if(isset($summary))
    <div style="margin-bottom: 16px;">
        <h3 class="section-title" style="margin-top: 4px;">Dashboard Eksekutif</h3>

        @php
            $kpiCards = [];
            if (in_array('logistik', $datasets ?? [])) {
                if (isset($summary['pt_penjualan']) && count($summary['pt_penjualan']) > 1) {
                    foreach ($summary['pt_penjualan'] as $ptName => $ptTotal) {
                        $kpiCards[] = ['label' => $ptName, 'value' => 'Rp ' . number_format($ptTotal, 0, ',', '.'), 'border' => '#16a34a', 'labelColor' => '#15803d', 'valColor' => '#166534'];
                    }
                    $kpiCards[] = ['label' => 'TOTAL GABUNGAN', 'value' => 'Rp ' . number_format($summary['total_penjualan'], 0, ',', '.'), 'border' => '#0284c7', 'labelColor' => '#0284c7', 'valColor' => '#0369a1'];
                } else {
                    $singleLabel = !empty($summary['pt_penjualan']) ? 'Total Penjualan (' . key($summary['pt_penjualan']) . ')' : 'Total Penjualan';
                    $kpiCards[] = ['label' => $singleLabel, 'value' => 'Rp ' . number_format($summary['total_penjualan'], 0, ',', '.'), 'border' => '#0284c7', 'labelColor' => '#0284c7', 'valColor' => '#0369a1'];
                }
                if (isset($summary['target_bulanan']) && $summary['target_bulanan'] > 0) {
                    $kpiCards[] = ['label' => 'Target Bulanan', 'value' => 'Rp ' . number_format($summary['target_bulanan'], 0, ',', '.'), 'border' => '#4f46e5', 'labelColor' => '#4f46e5', 'valColor' => '#3730a3'];
                    $kpiCards[] = ['label' => 'Capaian Target', 'value' => number_format(($summary['total_penjualan'] / $summary['target_bulanan']) * 100, 1, ',', '.') . '%', 'border' => '#db2777', 'labelColor' => '#db2777', 'valColor' => '#9d174d'];
                }
            }
            if (in_array('piutang', $datasets ?? [])) {
                $kpiCards[] = ['label' => 'Total Piutang', 'value' => 'Rp ' . number_format($summary['total_piutang'], 0, ',', '.'), 'border' => '#d97706', 'labelColor' => '#d97706', 'valColor' => '#b45309'];
            }
            if (in_array('hutang', $datasets ?? [])) {
                $kpiCards[] = ['label' => 'Total Hutang', 'value' => 'Rp ' . number_format($summary['total_hutang'], 0, ',', '.'), 'border' => '#dc2626', 'labelColor' => '#dc2626', 'valColor' => '#991b1b'];
            }
            if (in_array('pesanan', $datasets ?? [])) {
                $kpiCards[] = ['label' => 'Pesanan Terkirim', 'value' => number_format($summary['pesanan_terkirim'], 0, ',', '.'), 'border' => '#059669', 'labelColor' => '#059669', 'valColor' => '#047857'];
                $kpiCards[] = ['label' => 'Belum Terkirim', 'value' => number_format($summary['pesanan_belum'], 0, ',', '.'), 'border' => '#475569', 'labelColor' => '#475569', 'valColor' => '#334155'];
            }
            $kpiRows = array_chunk($kpiCards, 4);
        @endphp

        @foreach($kpiRows as $kpiRow)
        @php $colWidth = round(100 / max(1, count($kpiRow)), 2); @endphp
        <table class="layout-grid" style="margin-bottom: 8px;">
            <tr>
                @foreach($kpiRow as $card)
                <td style="width: {{ $colWidth }}%;">
                    <div class="kpi-card">
                        <p class="kpi-label" style="color: {{ $card['labelColor'] }};">{{ $card['label'] }}</p>
                        <p class="kpi-val" style="color: {{ $card['valColor'] }};">{{ $card['value'] }}</p>
                    </div>
                </td>
                @endforeach
            </tr>
        </table>
        @endforeach

        @if(in_array('logistik', $datasets ?? []) && isset($summary['pt_penjualan']) && count($summary['pt_penjualan']) > 1)
        <div style="margin-bottom: 12px;">
            <div class="sub-heading">Total Penjualan per PT / Perusahaan</div>
            <table class="data-table" style="margin-bottom: 6px;">
                <thead>
                    <tr>
                        <th class="text-center" style="width: 6%;">No</th>
                        <th style="width: 49%;">Nama PT / Perusahaan</th>
                        <th class="text-right" style="width: 30%;">Total Penjualan (Rp)</th>
                        <th class="text-center" style="width: 15%;">Kontribusi</th>
                    </tr>
                </thead>
                <tbody>
                    @php $noPt = 1; @endphp
                    @foreach($summary['pt_penjualan'] as $ptName => $ptTotal)
                    @php
                        $kontribusi = $summary['total_penjualan'] > 0 ? ($ptTotal / $summary['total_penjualan']) * 100 : 0;
                    @endphp
                    <tr>
                        <td class="text-center">{{ $noPt++ }}</td>
                        <td><strong>{{ $ptName }}</strong></td>
                        <td class="text-right nowrap" style="font-weight: bold; color: #0284c7;">
                            Rp {{ number_format($ptTotal, 0, ',', '.') }}
                        </td>
                        <td class="text-center">
                            {{ number_format($kontribusi, 1, ',', '.') }}%
                        </td>
                    </tr>
                    @endforeach
                    <tr style="background-color: #f1f5f9; font-weight: bold;">
                        <td colspan="2" style="text-transform: uppercase; color: #0f172a; border-top: 1.5px solid #1e3a8a;">Total Gabungan Penjualan</td>
                        <td class="text-right nowrap" style="color: #0f172a; border-top: 1.5px solid #1e3a8a;">Rp {{ number_format($summary['total_penjualan'], 0, ',', '.') }}</td>
                        <td class="text-center" style="color: #0f172a; border-top: 1.5px solid #1e3a8a;">100%</td>
                    </tr>
                </tbody>
            </table>
        </div>
        @endif

        <!-- Charts Grid -->
        @if(in_array('logistik', $datasets ?? []) && !empty($charts['penjualan_bulan']))
        <div class="chart-card">
            <div class="chart-card-title">Penjualan Per Bulan</div>
            <img src="{{ $charts['penjualan_bulan'] }}" style="width: 100%; height: auto; max-height: 230px;" />
        </div>
        @endif

        @if(in_array('logistik', $datasets ?? []) && (!empty($charts['top_sales']) || !empty($charts['brand'])))
        <table class="layout-grid">
            <tr>
                @if(!empty($charts['top_sales']))
                <td style="width: {{ !empty($charts['brand']) ? '50%' : '100%' }};">
                    <div class="chart-card" style="margin-bottom: 0;">
                        <div class="chart-card-title">Top 10 Penjualan per Sales</div>
                        <img src="{{ $charts['top_sales'] }}" style="width: 100%; height: auto;" />
                    </div>
                </td>
                @endif

                @if(!empty($charts['brand']))
                <td style="width: {{ !empty($charts['top_sales']) ? '50%' : '100%' }};">
                    <div class="chart-card" style="margin-bottom: 0;">
                        <div class="chart-card-title">Penjualan per Brand</div>
                        <img src="{{ $charts['brand'] }}" style="width: 100%; height: auto;" />
                    </div>
                </td>
                @endif
            </tr>
        </table>
        @endif

        @if((in_array('logistik', $datasets ?? []) && !empty($charts['outlets'])) || ((in_array('piutang', $datasets ?? []) || in_array('hutang', $datasets ?? [])) && !empty($charts['piutang_hutang'])) || (in_array('pesanan', $datasets ?? []) && !empty($charts['pesanan'])))
        <table class="layout-grid">
            <tr>
                @if(in_array('logistik', $datasets ?? []) && !empty($charts['outlets']))
                <td style="width: 45%;">
                    <div class="chart-card" style="margin-bottom: 0;">
                        <div class="chart-card-title">Top 5 Outlet (Juta)</div>
                        <img src="{{ $charts['outlets'] }}" style="width: 100%; height: auto;" />
                    </div>
                </td>
                @endif

                @if((in_array('piutang', $datasets ?? []) || in_array('hutang', $datasets ?? [])) && !empty($charts['piutang_hutang']))
                <td style="width: 30%;">
                    <div class="chart-card" style="margin-bottom: 0;">
                        <div class="chart-card-title">Piutang vs Hutang (Juta)</div>
                        <img src="{{ $charts['piutang_hutang'] }}" style="width: 100%; height: auto;" />
                    </div>
                </td>
                @endif

                @if(in_array('pesanan', $datasets ?? []) && !empty($charts['pesanan']))
                <td style="width: 25%;">
                    <div class="chart-card" style="margin-bottom: 0;">
                        <div class="chart-card-title">Status Pesanan</div>
                        <img src="{{ $charts['pesanan'] }}" style="width: 100%; height: auto;" />
                    </div>
                </td>
                @endif
            </tr>
        </table>
        @endif

        @if(!empty($summary['sales_penjualan']))
        <div class="sub-heading">Ringkasan Penjualan per Sales</div>
        <table class="layout-grid">
            <tr>
                @php
                    $sales = $summary['sales_penjualan'];
                    $salesCount = count($sales);
                    $chunkSize = max(1, (int) ceil($salesCount / 2));
                @endphp
                @foreach(array_chunk($sales, $chunkSize, true) as $chunk)
                <td style="width: 50%;">
                    <table class="mini-table">
                        @foreach($chunk as $nama => $total)
                        <tr>
                            <th style="width: 55%;">{{ $nama }}</th>
                            <td class="text-right nowrap" style="font-weight: bold;">Rp {{ number_format($total, 0, ',', '.') }}</td>
                        </tr>
                        @endforeach
                    </table>
                </td>
                @endforeach
            </tr>
        </table>
        @endif

        @if(in_array('logistik', $datasets ?? []) && isset($summary['outlet_penjualan']) && count($summary['outlet_penjualan']) > 0)
        <div class="sub-heading">Ringkasan Penjualan per Outlet</div>
        <table class="layout-grid">
            <tr>
                @php
                    $isFiltered = request()->query('sales_filter') || request()->query('pt_filter') || request()->query('outlet_filter');
                    $limit = $isFiltered ? count($summary['outlet_penjualan']) : 16;
                    $outlets = array_slice($summary['outlet_penjualan'], 0, $limit, true);
                    $chunkSize = max(1, (int) ceil(count($outlets) / 2));
                @endphp
                @foreach(array_chunk($outlets, $chunkSize, true) as $chunk)
                <td style="width: 50%;">
                    <table class="mini-table">
                        @foreach($chunk as $nama => $total)
                        <tr>
                            <th style="background-color: #f1f5f9; width: 60%;">{{ $nama }}</th>
                            <td class="text-right nowrap" style="font-weight: bold; width: 40%;">Rp {{ number_format($total, 0, ',', '.') }}</td>
                        </tr>
                        @endforeach
                    </table>
                </td>
                @endforeach
            </tr>
        </table>
        @endif
    </div>
    @endif

    @if(in_array('logistik', $datasets ?? []))
    <!-- LOGISTIK -->
    <h3 class="section-title">1. Data Logistik</h3>
    @if($isPreview ?? false)
    <p class="preview-note">
        * Pratinjau menampilkan {{ count($logistik) }} baris data pertama dari {{ $totalLogistikCount ?? count($logistik) }} data. Unduh PDF untuk mengunduh seluruh data lengkap.
    </p>
    @endif
    <table class="data-table">
        <thead>
            <tr>
                <th class="text-center" style="width: 12%;">Tanggal</th>
                <th style="width: 20%;">Nama Sales</th>
                <th style="width: 24%;">Outlet / Pelanggan</th>
                <th style="width: 26%;">Produk</th>
                <th class="text-right" style="width: 18%;">Total (Rp)</th>
            </tr>
        </thead>
        <tbody>
            @forelse($logistik as $row)
                @php
                    $rowPt = trim((string)($row->nama_pt ?: $row->sheet_name));
                    $salesDisplay = $row->nama_sales ?: ($rowPt ? 'KANTOR ' . $rowPt : '-');
                    $pelangganDisplay = $row->pelanggan ?: ($rowPt ? 'Non-Outlet (' . $rowPt . ')' : '-');
                    $produkDisplay = $row->nama_produk ?: ($row->no_faktur ? 'Faktur ' . $row->no_faktur : ($rowPt ?: '-'));
                @endphp
                <tr>
                    <td class="text-center nowrap">{{ $row->tanggal }}</td>
                    <td>{{ $salesDisplay }}</td>
                    <td>{{ $pelangganDisplay }}</td>
                    <td>{{ $produkDisplay }}</td>
                    <td class="text-right nowrap">{{ $row->total ? 'Rp ' . number_format(\App\Http\Controllers\ReportController::parseCurrency($row->total), 2, ',', '.') : '-' }}</td>
                </tr>
            @empty
                <tr><td colspan="5" class="text-center" style="padding: 14px; color: #64748b;">Tidak ada data logistik untuk periode ini</td></tr>
            @endforelse
        </tbody>
    </table>
    @endif

    @if(in_array('pesanan', $datasets ?? []))
    <!-- SURAT PESANAN -->
    <h3 class="section-title">2. Data Surat Pesanan</h3>
    @if($isPreview ?? false)
    <p class="preview-note">
        * Pratinjau menampilkan {{ count($pesanan) }} baris data pertama dari {{ $totalPesananCount ?? count($pesanan) }} data. Unduh PDF untuk mengunduh seluruh data lengkap.
    </p>
    @endif
    <table class="compact-table">
        <thead>
            <tr>
                <th style="width: 6%;">Tanggal</th>
                <th style="width: 7%;">No. Klikkan</th>
                <th style="width: 11%;">Pelanggan</th>
                <th style="width: 13%;">Nama Produk</th>
                <th style="width: 5%;">Jml</th>
                <th style="width: 5%;">Sat</th>
                <th style="width: 7%;">Harga</th>
                <th style="width: 8%;">Total</th>
                <th style="width: 5%;">Kirim</th>
                <th style="width: 5%;">Belum</th>
                <th style="width: 7%;">Nom. Kirim</th>
                <th style="width: 7%;">Nom. Blm</th>
                <th style="width: 4%;">% Ok</th>
                <th style="width: 4%;">% Blm</th>
                <th style="width: 6%;">Ket</th>
            </tr>
        </thead>
        <tbody>
            @forelse($pesanan as $row)
                <tr>
                    <td class="text-center">{{ $row->tanggal }}</td>
                    <td>{{ $row->nomor_klikkan }}</td>
                    <td>{{ $row->nama_outlet }}</td>
                    <td>{{ $row->nama_produk }}</td>
                    <td class="text-right">{{ $row->jumlah }}</td>
                    <td class="text-center">{{ $row->satuan }}</td>
                    <td class="text-right">{{ $row->harga_faktur }}</td>
                    <td class="text-right">{{ $row->total_faktur }}</td>
                    <td class="text-center">{{ $row->terkirim }}</td>
                    <td class="text-center">{{ $row->belum_terkirim }}</td>
                    <td class="text-right">{{ $row->nominal_sdh_kirim }}</td>
                    <td class="text-right">{{ $row->nominal_blm_kirim }}</td>
                    <td class="text-center" style="color: #15803d; font-weight: bold;">{{ $row->persen_terpenuhi }}</td>
                    <td class="text-center" style="color: #dc2626; font-weight: bold;">{{ $row->persen_belum_terpenuhi }}</td>
                    <td>{{ $row->keterangan }}</td>
                </tr>
            @empty
                <tr><td colspan="15" class="text-center" style="padding: 14px; color: #64748b;">Tidak ada data surat pesanan untuk periode ini</td></tr>
            @endforelse
        </tbody>
    </table>
    @endif

    @if(in_array('piutang', $datasets ?? []))
    <!-- DATA PIUTANG -->
    <div class="page-break"></div>
    <h3 class="section-title">3. Data Piutang</h3>
    <table class="compact-table">
        <thead>
            <tr>
                <th style="width: 19%;">Outlet</th>
                <th style="width: 9%;">Tahun 1</th>
                <th style="width: 9%;">Tahun 2</th>
                <th style="width: 9%;">Tahun 3</th>
                <th style="width: 9%;">Tot Sanzaya</th>
                <th style="width: 9%;">Ruma 1</th>
                <th style="width: 9%;">Ruma 2</th>
                <th style="width: 9%;">Ruma 3</th>
                <th style="width: 9%;">Tot Ruma</th>
                <th style="width: 9%;">Gabungan</th>
            </tr>
        </thead>
        <tbody>
            @forelse($piutang as $row)
                <tr>
                    <td>{{ $row->nama_outlet }}</td>
                    <td class="text-right">{{ $row->tahun_1 }}</td>
                    <td class="text-right">{{ $row->tahun_2 }}</td>
                    <td class="text-right">{{ $row->tahun_3 }}</td>
                    <td class="text-right" style="font-weight: bold;">{{ $row->total_sanzaya }}</td>
                    <td class="text-right">{{ $row->ruma_1 }}</td>
                    <td class="text-right">{{ $row->ruma_2 }}</td>
                    <td class="text-right">{{ $row->ruma_3 }}</td>
                    <td class="text-right" style="font-weight: bold;">{{ $row->total_ruma }}</td>
                    <td class="text-right" style="font-weight: bold; color: #1e3a8a;">{{ $row->total_gabungan }}</td>
                </tr>
            @empty
                <tr><td colspan="10" class="text-center" style="padding: 14px; color: #64748b;">Tidak ada data piutang untuk periode ini</td></tr>
            @endforelse
        </tbody>
    </table>
    @endif

    @if(in_array('hutang', $datasets ?? []))
    <!-- DATA HUTANG -->
    <div class="page-break"></div>
    <h3 class="section-title">4. Data Hutang</h3>
    <table class="data-table">
        <thead>
            <tr>
                <th class="text-center" style="width: 8%;">No</th>
                <th style="width: 62%;">Nama Penyedia</th>
                <th class="text-right" style="width: 30%;">Nominal (Rp)</th>
            </tr>
        </thead>
        <tbody>
            @forelse($hutang as $row)
                <tr>
                    <td class="text-center">{{ $row->no }}</td>
                    <td>{{ $row->nama_penyedia }}</td>
                    <td class="text-right nowrap">{{ $row->nominal }}</td>
                </tr>
            @empty
                <tr><td colspan="3" class="text-center" style="padding: 14px; color: #64748b;">Tidak ada data hutang untuk periode ini</td></tr>
            @endforelse
        </tbody>
    </table>
    @endif

    <div class="signature-wrap">
        <table class="signature-table">
            <tr>
                <td style="width: 62%;"></td>
                <td style="width: 38%;">
                    <div class="signature-box">
                        <p>Makassar, {{ $printedDateId }}</p>
                        <p>Mengetahui,</p>
                        <div style="margin: 8px 0;">
                            <img src="data:image/svg+xml;base64,{{ base64_encode(QrCode::format('svg')->size(70)->generate('Ditandatangani secara digital oleh: ' . (auth()->user()?->name ?? 'Admin') . ' pada ' . $printedDateTimeId)) }}" alt="QR Code" width="68" height="68">
                        </div>
                        <p style="text-decoration: underline; font-weight: bold; margin-bottom: 2px; color: #0f172a;">{{ auth()->user()?->name ?? '..........................................' }}</p>
                        <p style="margin-top: 0; font-size: 9px; color: #475569;">{{ auth()->user()?->division?->name ?? 'Admin' }}</p>
                    </div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>
