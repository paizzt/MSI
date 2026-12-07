<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Pemenuhan Kebutuhan Barang</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 11)));
        $tableFontSize = max(7.5, min(12, round($pdfSize * 0.78, 1)));
        $thFontSize = max(7, round($tableFontSize - 0.5, 1));

        $idMonths = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $now = \Carbon\Carbon::now();
        $printedDateId = $now->day . ' ' . ($idMonths[$now->month] ?? $now->format('F')) . ' ' . $now->year;
        $printedDateTimeId = $printedDateId . ', ' . $now->format('H:i');

        $sumQty = 0; $sumSent = 0; $sumNotSent = 0; $sumTotal = 0;
        foreach ($items as $it) {
            $sumQty += (float) ($it->quantity ?? 0);
            $sumSent += (float) ($it->sent ?? 0);
            $sumNotSent += (float) ($it->not_sent ?? 0);
            $sumTotal += (float) ($it->total ?? 0);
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
            font-size: 16px;
            font-weight: bold;
            color: #0f172a;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .doc-subtitle {
            margin: 3px 0 0 0;
            font-size: 9.5px;
            color: #475569;
        }
        .doc-meta {
            text-align: right;
            font-size: 8.5px;
            color: #475569;
            line-height: 1.5;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 6px;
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
            padding: 6px 5px;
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
        .data-table tfoot td {
            background-color: #f1f5f9;
            font-weight: bold;
            color: #0f172a;
            border-top: 2px solid #1e3a8a;
            padding: 6px 6px;
        }
        .text-center { text-align: center !important; }
        .text-right { text-align: right !important; white-space: nowrap; }
        .nowrap { white-space: nowrap; }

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
                <h2 class="doc-title">Laporan Pemenuhan Kebutuhan Barang</h2>
                <p class="doc-subtitle">Outlet: <strong>{{ $outlet_name ?? 'Semua Outlet' }}</strong></p>
            </td>
            <td style="width: 32%;" class="doc-meta">
                <div><strong>Tanggal Cetak:</strong> {{ $printedDateTimeId }}</div>
                <div><strong>Jumlah Item:</strong> {{ count($items) }} barang</div>
            </td>
        </tr>
    </table>

    <table class="data-table">
        <thead>
            <tr>
                <th style="width: 4%;">No</th>
                @if(!$outlet_name)
                <th style="width: 13%;">Outlet</th>
                @endif
                <th style="width: 9%;">Bulan Tahun</th>
                <th style="width: 18%;">Nama Barang</th>
                <th style="width: 7%;">Satuan</th>
                <th style="width: 6%;">Qty</th>
                <th style="width: 14%;">Keterangan</th>
                <th style="width: 10%;">Harga</th>
                <th style="width: 6%;">Terkirim</th>
                <th style="width: 5%;">Belum</th>
                <th style="width: 11%;">Total</th>
            </tr>
        </thead>
        <tbody>
            @forelse($items as $index => $item)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    @if(!$outlet_name)
                    <td>{{ $item->outlet_name }}</td>
                    @endif
                    <td class="text-center nowrap">{{ $item->month_year }}</td>
                    <td><strong>{{ $item->item_name }}</strong></td>
                    <td class="text-center">{{ $item->unit }}</td>
                    <td class="text-center">{{ number_format((float)$item->quantity, 0, ',', '.') }}</td>
                    <td>{{ $item->description }}</td>
                    <td class="text-right">Rp {{ number_format((float)$item->price, 0, ',', '.') }}</td>
                    <td class="text-center" style="color: #15803d; font-weight: bold;">{{ number_format((float)$item->sent, 0, ',', '.') }}</td>
                    <td class="text-center" style="color: #dc2626; font-weight: bold;">{{ number_format((float)$item->not_sent, 0, ',', '.') }}</td>
                    <td class="text-right"><strong>Rp {{ number_format((float)$item->total, 0, ',', '.') }}</strong></td>
                </tr>
            @empty
                <tr>
                    <td colspan="{{ $outlet_name ? 10 : 11 }}" class="text-center" style="padding: 18px; color: #64748b;">Tidak ada data kebutuhan barang.</td>
                </tr>
            @endforelse
        </tbody>
        @if(count($items) > 0)
        <tfoot>
            <tr>
                <td colspan="{{ $outlet_name ? 4 : 5 }}" class="text-right">TOTAL KESELURUHAN</td>
                <td class="text-center">{{ number_format($sumQty, 0, ',', '.') }}</td>
                <td colspan="2"></td>
                <td class="text-center">{{ number_format($sumSent, 0, ',', '.') }}</td>
                <td class="text-center">{{ number_format($sumNotSent, 0, ',', '.') }}</td>
                <td class="text-right">Rp {{ number_format($sumTotal, 0, ',', '.') }}</td>
            </tr>
        </tfoot>
        @endif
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
