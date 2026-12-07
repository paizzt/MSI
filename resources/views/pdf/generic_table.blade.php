<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>{{ $title }}</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 11)));
        $colCount = is_countable($headings ?? []) ? count($headings) : 5;
        $tableFontSize = $colCount >= 11
            ? max(6.5, min(11, round($pdfSize * 0.64, 1)))
            : ($colCount >= 8
                ? max(7.5, min(12, round($pdfSize * 0.74, 1)))
                : max(8.5, min(13, round($pdfSize * 0.82, 1))));
        $thFontSize = max(6.5, round($tableFontSize - 0.5, 1));
        $cellPad = $colCount >= 11 ? '4px 4px' : ($colCount >= 8 ? '5px 5px' : '6px 7px');
        $idMonths = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $now = \Carbon\Carbon::now();
        $printedDateId = $now->day . ' ' . ($idMonths[$now->month] ?? $now->format('F')) . ' ' . $now->year;
        $printedDateTimeId = $printedDateId . ', ' . $now->format('H:i');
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
            font-size: 16px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            letter-spacing: 0.4px;
        }
        .doc-meta {
            text-align: right;
            font-size: 8.5px;
            color: #475569;
            line-height: 1.5;
        }

        .active-filters {
            margin-bottom: 12px;
            padding: 6px 10px;
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            font-size: 8.5px;
            color: #334155;
        }
        .filter-item {
            display: inline;
            color: #0f172a;
        }
        .filter-sep {
            color: #94a3b8;
            margin: 0 6px;
        }

        .summary-grid {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .summary-grid td.card-cell {
            border: none;
            padding: 0 5px;
            vertical-align: top;
        }
        .summary-grid td.card-cell:first-child {
            padding-left: 0;
        }
        .summary-grid td.card-cell:last-child {
            padding-right: 0;
        }
        .summary-box {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 8px 10px;
            text-align: center;
        }
        .summary-title {
            font-size: 8px;
            color: #475569;
            text-transform: uppercase;
            font-weight: bold;
            margin-bottom: 4px;
            letter-spacing: 0.3px;
        }
        .summary-value {
            font-size: 12px;
            color: #0f172a;
            font-weight: bold;
        }

        .sc-card {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 8px 10px;
        }
        .sc-title {
            font-size: 8.5px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            margin-bottom: 6px;
            border-bottom: 1px solid #e2e8f0;
            padding-bottom: 3px;
        }
        .sc-list {
            width: 100%;
            border-collapse: collapse;
        }
        .sc-list td {
            font-size: 8px;
            padding: 2px 0;
            border: none;
            border-bottom: 1px dotted #cbd5e1;
            color: #334155;
        }
        .sc-list tr:last-child td {
            border-bottom: none;
        }

        .breakdown-box {
            margin-bottom: 12px;
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 8px 10px;
        }
        .breakdown-title {
            font-size: 9px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            margin-bottom: 6px;
            border-bottom: 1px solid #cbd5e1;
            padding-bottom: 3px;
        }
        .breakdown-table {
            width: 100%;
            border-collapse: collapse;
        }
        .breakdown-table td {
            border: none;
            padding: 3px 6px 3px 0;
            font-size: 8.5px;
            vertical-align: top;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
            table-layout: auto;
        }
        .data-table thead {
            display: table-header-group;
        }
        .data-table tfoot {
            display: table-footer-group;
        }
        .data-table tr {
            page-break-inside: avoid;
            page-break-after: auto;
        }
        .data-table th {
            background-color: #1e40af;
            color: #ffffff;
            font-weight: bold;
            text-transform: uppercase;
            font-size: {{ $thFontSize }}px;
            text-align: center;
            padding: {{ $cellPad }};
            border: 1px solid #1e3a8a;
            vertical-align: middle;
            letter-spacing: 0.2px;
            word-wrap: break-word;
            overflow-wrap: break-word;
        }
        .data-table td {
            font-size: {{ $tableFontSize }}px;
            color: #1e293b;
            padding: {{ $cellPad }};
            border: 1px solid #cbd5e1;
            vertical-align: top;
            word-wrap: break-word;
            overflow-wrap: break-word;
            line-height: 1.35;
        }
        .data-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }

        .text-right { text-align: right !important; white-space: nowrap; }
        .text-center { text-align: center !important; }
        .nowrap { white-space: nowrap; }

        .signature-wrap {
            margin-top: 24px;
            page-break-inside: avoid;
            width: 100%;
        }
        .signature-table {
            width: 100%;
            border-collapse: collapse;
        }
        .signature-table td {
            border: none;
            padding: 0;
            vertical-align: top;
        }
        .signature-box {
            text-align: center;
            font-size: 9.5px;
            color: #1e293b;
            width: 220px;
            margin-left: auto;
        }
        .signature-box p {
            margin: 2px 0;
        }
        .signature-space {
            height: 52px;
        }
        .signature-name {
            font-weight: bold;
            text-decoration: underline;
            color: #0f172a;
        }

        .pdf-footer {
            position: fixed;
            bottom: -1.35cm;
            left: 0;
            right: 0;
            height: 22px;
            border-top: 1px solid #cbd5e1;
            padding-top: 5px;
            font-size: 8px;
            color: #64748b;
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
                <div><strong>Tanggal Cetak:</strong> {{ $printedDateTimeId }}</div>
                <div><strong>Total Data:</strong> {{ is_countable($rows ?? []) ? count($rows) : 0 }} baris</div>
            </td>
        </tr>
    </table>

    @if(isset($activeFilters) && count($activeFilters) > 0)
    <div class="active-filters">
        <strong style="margin-right: 4px; color: #0f172a;">Filter Aktif:</strong>
        @foreach($activeFilters as $key => $val)
            @if(!$loop->first)<span class="filter-sep">|</span>@endif
            <span class="filter-item">{{ $key }}: <strong>{{ $val }}</strong></span>
        @endforeach
    </div>
    @endif

    @if(isset($summary))
    <table class="summary-grid">
        <tr>
            @if(isset($summary['total_transaksi']))
            <td class="card-cell" style="width: 25%;">
                <div class="summary-box blue">
                    <div class="summary-title">Total Transaksi</div>
                    <div class="summary-value">{{ $summary['total_transaksi'] }}</div>
                </div>
            </td>
            @endif
            @if(isset($summary['total_pendapatan']))
            <td class="card-cell" style="width: 25%;">
                <div class="summary-box green">
                    <div class="summary-title">Total Pendapatan</div>
                    <div class="summary-value">Rp {{ number_format($summary['total_pendapatan'], 0, ',', '.') }}</div>
                </div>
            </td>
            @endif
            @if(isset($summary['pendapatan_bmhp']))
            <td class="card-cell" style="width: 25%;">
                <div class="summary-box indigo">
                    <div class="summary-title">Pendapatan BMHP</div>
                    <div class="summary-value">Rp {{ number_format($summary['pendapatan_bmhp'], 0, ',', '.') }}</div>
                </div>
            </td>
            @endif
            @if(isset($summary['pendapatan_alat']))
            <td class="card-cell" style="width: 25%;">
                <div class="summary-box orange">
                    <div class="summary-title">Pendapatan ALAT</div>
                    <div class="summary-value">Rp {{ number_format($summary['pendapatan_alat'], 0, ',', '.') }}</div>
                </div>
            </td>
            @endif
        </tr>
    </table>
    @endif

    @if(isset($summaryCards))
    <table class="summary-grid">
        <tr>
            <td class="card-cell" style="width: 25%;">
                <div class="sc-card" style="text-align: center;">
                    <div class="sc-title">{{ $summaryCards['total_title'] }}</div>
                    <div style="font-size: 13px; font-weight: bold; color: #1e3a8a; padding: 6px 0;">
                        Rp {{ number_format($summaryCards['total_amount'], 0, ',', '.') }}
                    </div>
                </div>
            </td>
            <td class="card-cell" style="width: 25%;">
                <div class="sc-card">
                    <div class="sc-title">{{ $summaryCards['year_title'] }}</div>
                    <table class="sc-list">
                        @forelse($summaryCards['year_data'] as $year => $amount)
                        <tr>
                            <td>{{ $year }}</td>
                            <td style="text-align: right; font-weight: bold; color: #0f172a; white-space: nowrap;">Rp {{ number_format($amount, 0, ',', '.') }}</td>
                        </tr>
                        @empty
                        <tr><td colspan="2" style="text-align: center; color: #64748b;">Tidak ada data</td></tr>
                        @endforelse
                    </table>
                </div>
            </td>
            <td class="card-cell" style="width: 25%;">
                <div class="sc-card">
                    <div class="sc-title">{{ $summaryCards['pt_title'] }}</div>
                    <table class="sc-list">
                        @forelse($summaryCards['pt_data'] as $pt => $amount)
                        <tr>
                            <td>{{ $pt }}</td>
                            <td style="text-align: right; font-weight: bold; color: #0f172a; white-space: nowrap;">Rp {{ number_format($amount, 0, ',', '.') }}</td>
                        </tr>
                        @empty
                        <tr><td colspan="2" style="text-align: center; color: #64748b;">Tidak ada data</td></tr>
                        @endforelse
                    </table>
                </div>
            </td>
            <td class="card-cell" style="width: 25%;">
                <div class="sc-card" style="text-align: center;">
                    <div class="sc-title">{{ $summaryCards['count_title'] }}</div>
                    <div style="font-size: 18px; font-weight: bold; color: #1e3a8a; margin: 2px 0;">{{ $summaryCards['count_value'] }}</div>
                    <div style="font-size: 8.5px; color: #475569;">{{ $summaryCards['count_label'] }}</div>
                </div>
            </td>
        </tr>
    </table>
    @else
        @if(isset($revenuePerPt) && ((is_array($revenuePerPt) && count($revenuePerPt) > 0) || ($revenuePerPt instanceof \Illuminate\Support\Collection && $revenuePerPt->isNotEmpty())))
        <div class="breakdown-box">
            <div class="breakdown-title">Ringkasan per PT</div>
            <table class="breakdown-table">
                @php $count = 0; @endphp
                @foreach($revenuePerPt as $ptName => $revenue)
                    @if($count % 3 == 0) <tr> @endif
                    <td style="width: 33.33%;">
                        <strong style="color: #0f172a;">{{ $ptName ?: 'Tanpa PT' }}</strong><br>
                        <span style="color: #15803d; font-weight: bold;">Rp {{ number_format($revenue, 0, ',', '.') }}</span>
                    </td>
                    @if($count % 3 == 2) </tr> @endif
                    @php $count++; @endphp
                @endforeach
                @if($count % 3 != 0) </tr> @endif
            </table>
        </div>
        @endif

        @if(isset($revenuePerYear) && count($revenuePerYear) > 0)
        <div class="breakdown-box">
            <div class="breakdown-title">Ringkasan per Tahun</div>
            <table class="breakdown-table">
                @php $count = 0; @endphp
                @foreach($revenuePerYear as $year => $revenue)
                    @if($count % 4 == 0) <tr> @endif
                    <td style="width: 25%;">
                        <strong style="color: #0f172a;">{{ $year }}</strong><br>
                        <span style="color: #1d4ed8; font-weight: bold;">Rp {{ number_format($revenue, 0, ',', '.') }}</span>
                    </td>
                    @if($count % 4 == 3) </tr> @endif
                    @php $count++; @endphp
                @endforeach
                @if($count % 4 != 0) </tr> @endif
            </table>
        </div>
        @endif
    @endif

    <table class="data-table">
        <thead>
            <tr>
                @foreach($headings as $heading)
                    <th>{{ $heading }}</th>
                @endforeach
            </tr>
        </thead>
        <tbody>
            @forelse($rows as $row)
                <tr>
                    @foreach($row as $index => $cell)
                        @php
                            $heading = trim((string)($headings[$index] ?? ''));
                            $headingLower = strtolower($heading);
                            $cellStr = trim((string)($cell ?? ''));
                            $isIndexCol = in_array($headingLower, ['no', 'no.'], true);
                            $isDateCol = str_contains($headingLower, 'tanggal') || str_contains($headingLower, 'tgl');
                            $isCurrencyOrNum = !$isIndexCol && (
                                str_starts_with($cellStr, 'Rp ') ||
                                str_starts_with($cellStr, 'Rp.') ||
                                in_array($headingLower, ['qty', 'stok', 'jumlah', 'hna', 'harga', 'harga satuan (rp)', 'subtotal', 'ppn', 'total', 'grand total', 'nominal', 'nominal (rp)', 'total biaya', 'biaya', 'piutang', 'hutang', 'tkdn'], true) ||
                                preg_match('/^(tahun|20\d{2})/', $headingLower)
                            );
                            $cellClass = $isIndexCol
                                ? 'text-center nowrap'
                                : ($isDateCol
                                    ? 'text-center nowrap'
                                    : ($isCurrencyOrNum ? 'text-right' : ''));
                        @endphp
                        <td class="{{ $cellClass }}">{{ $cell }}</td>
                    @endforeach
                </tr>
            @empty
                <tr>
                    <td colspan="{{ max(1, count($headings ?? [])) }}" class="text-center" style="padding: 18px; color: #64748b;">
                        Tidak ada data untuk ditampilkan.
                    </td>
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
                        <p class="signature-name">{{ auth()->user() ? auth()->user()->name : 'Admin / Manager' }}</p>
                    </div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>
