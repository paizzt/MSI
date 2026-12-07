<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8">
    <title>Rekap Marketing - {{ ucfirst($type) }}</title>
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
    @endphp
    <style>
        @page {
            margin: 1.5cm 1.5cm 2.1cm 1.5cm;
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
            margin-bottom: 12px;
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
        .doc-meta {
            text-align: right;
            font-size: 8.5px;
            color: #475569;
            line-height: 1.5;
        }

        .filter-box {
            margin-bottom: 14px;
            padding: 7px 11px;
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            font-size: 9px;
        }
        .filter-box table {
            width: 100%;
            border-collapse: collapse;
        }
        .filter-box td {
            border: none;
            padding: 2px 0;
            color: #334155;
        }

        .section-heading {
            margin: 14px 0 8px 0;
            font-size: 11px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            border-bottom: 1.5px solid #cbd5e1;
            padding-bottom: 4px;
            page-break-after: avoid;
        }

        .kendala-card {
            border: 1px solid #94a3b8;
            background-color: #ffffff;
            padding: 8px 12px;
            margin-bottom: 9px;
            page-break-inside: auto;
        }
        .kendala-user {
            font-weight: bold;
            margin-bottom: 5px;
            font-size: 10px;
            text-transform: uppercase;
            color: #0f172a;
            page-break-after: avoid;
        }
        .kendala-list {
            margin: 0;
            padding-left: 18px;
            list-style-type: disc;
            text-align: justify;
        }
        .kendala-list li {
            margin-bottom: 3px;
            line-height: 1.35;
            font-size: 9.5px;
            page-break-inside: avoid;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
            table-layout: fixed;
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
        .text-right { text-align: right !important; }
        .text-center { text-align: center !important; }
        .page-break { page-break-after: always; }

        .signature-wrap {
            margin-top: 24px;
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
                <h1 class="doc-title">REKAPITULASI MARKETING{{ $type === 'kendala' ? '' : ' (' . strtoupper($type) . ')' }}</h1>
            </td>
            <td style="width: 32%;" class="doc-meta">
                <div><strong>Tanggal Cetak:</strong> {{ $printedDateTimeId }}</div>
            </td>
        </tr>
    </table>

    <div class="filter-box">
        <table>
            <tr>
                <td style="width: 110px;"><strong>Filter Sales</strong></td>
                <td>: {{ $filters['user'] }}</td>
            </tr>
            <tr>
                <td><strong>Periode</strong></td>
                <td>: {{ $filters['start_date'] ? date('d-m-Y', strtotime($filters['start_date'])) : 'Awal' }} s/d {{ $filters['end_date'] ? date('d-m-Y', strtotime($filters['end_date'])) : 'Akhir' }}</td>
            </tr>
        </table>
    </div>

    @if(($type === 'laporan' || $type === 'kendala') && isset($kendala_per_user) && count($kendala_per_user) > 0)
    <div style="margin-bottom: 14px;">
        <div class="section-heading">Kesimpulan dan Kendala Per Marketing</div>
        @foreach($kendala_per_user as $mkt)
            @if(count($mkt['kendal_list']) > 0)
                <div class="kendala-card">
                    <div class="kendala-user">{{ $mkt['name'] }}</div>
                    <ul class="kendala-list">
                        @foreach($mkt['kendal_list'] as $kendala)
                            <li>
                                <strong>{{ $kendala['outlet'] }}</strong> : {{ str_replace("\n", ' | ', $kendala['description']) }}
                            </li>
                        @endforeach
                    </ul>
                </div>
            @endif
        @endforeach
    </div>

    <div class="section-heading">Rekapan Laporan</div>
    @endif

    @if($type === 'laporan' || $type === 'kendala')
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 4%;">No</th>
                    <th style="width: 12%;">Nama Sales</th>
                    <th style="width: 11%;">Waktu &amp; Tanggal</th>
                    <th style="width: 11%;">Aktivitas</th>
                    <th style="width: 17%;">Outlet / PIC</th>
                    <th style="width: 17%;">Kendala</th>
                    <th style="width: 16%;">Hasil</th>
                    <th style="width: 12%;">Dokumentasi</th>
                </tr>
            </thead>
            <tbody>
                @forelse($reports as $index => $report)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td><strong>{{ $report->user ? $report->user->name : '-' }}</strong></td>
                    <td class="text-center">{{ !empty($report->visit_date) ? date('d-m-Y', strtotime($report->visit_date)) : '-' }}<br><span style="color: #64748b;">{{ $report->visit_time }}</span></td>
                    <td>{{ $report->activity_type }}</td>
                    <td>
                        {{ str_contains((string)$report->activity_type, 'Non-Kunjungan') ? '-' : ($report->outlet ? $report->outlet->name : $report->outlet_id) }}
                        @if($report->pic_name)
                            <br><small style="color: #475569;">PIC: {{ $report->pic_name }}</small>
                        @endif
                    </td>
                    <td>{{ $report->issue_type ? $report->issue_type . ($report->issue_description ? ': ' . $report->issue_description : '') : ($report->issue_description ?: '-') }}</td>
                    <td>{{ $report->visit_result ?: '-' }}</td>
                    <td class="text-center">
                        @if($report->photos)
                            @php
                                $photos = is_array($report->photos)
                                    ? $report->photos
                                    : (json_decode($report->photos, true) ?: (is_string($report->photos) && trim($report->photos) !== '' ? [trim($report->photos)] : []));
                            @endphp
                            @if(is_array($photos) && count($photos) > 0)
                                @php
                                    $base64 = $report->photo_base64 ?? \App\Helpers\PdfImageHelper::toPdfSrc($photos[0], 160);
                                @endphp
                                @if($base64)
                                    <img src="{{ $base64 }}" style="max-width: 58px; max-height: 40px; margin-bottom: 2px; border: 1px solid #cbd5e1; border-radius: 3px;">
                                @endif
                                @if(count($photos) > 1)
                                    <div style="font-size: 7.5px; color: #64748b;">+{{ count($photos) - 1 }} foto</div>
                                @endif
                            @endif
                        @endif

                        @if($report->signature)
                            <div style="font-size: 7.5px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 2px; margin-top: 3px;">[TTD PIC]</div>
                            @php
                                $sigBase64 = $report->signature_base64 ?? \App\Helpers\PdfImageHelper::toPdfSrc($report->signature, 160);
                            @endphp
                            @if($sigBase64)
                                <img src="{{ $sigBase64 }}" style="max-width: 58px; max-height: 36px; margin-top: 2px;">
                            @endif
                        @endif
                    </td>
                </tr>
                @empty
                <tr>
                    <td colspan="8" class="text-center" style="padding: 18px; color: #64748b;">Tidak ada data laporan.</td>
                </tr>
                @endforelse
            </tbody>
        </table>
    @else
        <table class="data-table">
            <thead>
                <tr>
                    <th style="width: 5%;">No</th>
                    <th style="width: 20%;">Nama Sales</th>
                    <th style="width: 15%;">Bulan Tahun</th>
                    <th style="width: 45%;">Outlet Target</th>
                    <th style="width: 15%;">Capaian</th>
                </tr>
            </thead>
            <tbody>
                @forelse($targets as $index => $target)
                @php
                    $outletList = $target->target_outlet_names;
                    $realized = $target->realized_visits ?? 0;
                    $targetCount = $target->target_visits ?? (is_array($outletList) ? count($outletList) : 0);
                    $percentage = $targetCount > 0 ? min(100, round(($realized / $targetCount) * 100)) : 0;
                    $targetMonthLabel = '-';
                    if ($target->start_date) {
                        $tc = \Carbon\Carbon::parse($target->start_date);
                        $targetMonthLabel = ($idMonths[$tc->month] ?? $tc->format('F')) . ' ' . $tc->year;
                    }
                @endphp
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td style="font-weight: bold;">{{ $target->user ? $target->user->name : '-' }}</td>
                    <td class="text-center">{{ $targetMonthLabel }}</td>
                    <td>
                        @if(is_array($outletList) && count($outletList) > 0)
                            <ol style="margin: 0; padding-left: 16px; line-height: 1.4;">
                                @foreach($outletList as $outletName)
                                    <li>{{ $outletName }}</li>
                                @endforeach
                            </ol>
                        @elseif($targetCount > 0)
                            <span>{{ $targetCount }} Outlet</span>
                        @else
                            <span style="color: #94a3b8;">-</span>
                        @endif
                    </td>
                    <td class="text-center">
                        <div style="font-weight: bold; font-size: 10px;">
                            {{ $realized }} / {{ $targetCount }}
                        </div>
                        <div style="font-size: 10px; font-weight: bold; color: {{ $percentage >= 100 ? '#15803d' : ($percentage >= 50 ? '#1d4ed8' : '#dc2626') }}; margin-top: 2px;">
                            {{ $percentage }}%
                        </div>
                    </td>
                </tr>
                @empty
                <tr>
                    <td colspan="5" class="text-center" style="padding: 18px; color: #64748b;">Tidak ada data target.</td>
                </tr>
                @endforelse
            </tbody>
        </table>
    @endif

    <div class="signature-wrap">
        <table class="signature-table">
            <tr>
                <td style="width: 65%;"></td>
                <td style="width: 35%;">
                    <div class="signature-box">
                        <p>Makassar, {{ $printedDateId }}</p>
                        <p>Mengetahui,</p>
                        <div class="signature-space"></div>
                        <p class="signature-name">Manager Marketing / Direktur</p>
                    </div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>
