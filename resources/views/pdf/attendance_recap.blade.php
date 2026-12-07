<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Rekap Absensi</title>
    @php
        $allowedFonts = ['sans-serif', 'serif', 'Arial, Helvetica, sans-serif', "'Times New Roman', Times, serif", 'monospace', 'Arial, sans-serif', 'Helvetica, sans-serif'];
        $pdfFont = in_array(request('font'), $allowedFonts, true) ? request('font') : 'Helvetica, Arial, sans-serif';
        $pdfSize = max(8, min(24, (int) request('size', 11)));
        $tableFontSize = max(7.5, min(12, round($pdfSize * 0.78, 1)));
        $thFontSize = max(7, round($tableFontSize - 0.5, 1));

        $idDays = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
        $idMonths = [1 => 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        $filterMonthNum = (int) ($filters['month'] ?? 0);
        $periodMonthLabel = $idMonths[$filterMonthNum] ?? ($filters['month'] ?? 'Semua Bulan');
        $periodYearLabel = $filters['year'] ?? date('Y');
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

        .kpi-table {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        .kpi-table td.kpi-cell {
            border: none;
            padding: 0 4px;
            width: 16.66%;
            vertical-align: top;
        }
        .kpi-table td.kpi-cell:first-child { padding-left: 0; }
        .kpi-table td.kpi-cell:last-child { padding-right: 0; }
        .kpi-card {
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            padding: 7px 6px;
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
            font-size: 12px;
            font-weight: bold;
            color: #0f172a;
        }
        .kpi-unit {
            font-size: 7.5px;
            color: #64748b;
            font-weight: normal;
        }

        .satpam-strip {
            margin-bottom: 12px;
            padding: 6px 10px;
            background-color: #ffffff;
            border: 1px solid #94a3b8;
            font-size: 8.5px;
            color: #0f172a;
        }

        .section-heading {
            font-size: 10px;
            font-weight: bold;
            color: #1e3a8a;
            text-transform: uppercase;
            letter-spacing: 0.3px;
            margin: 14px 0 6px 0;
            padding-bottom: 3px;
            border-bottom: 1.5px solid #cbd5e1;
            page-break-after: avoid;
        }

        table.data-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 4px;
            table-layout: fixed;
        }
        .data-table thead { display: table-header-group; }
        .data-table tfoot { display: table-footer-group; }
        .data-table tr { page-break-inside: avoid; }
        .data-table th {
            background-color: #1e40af;
            color: #ffffff;
            font-weight: bold;
            text-transform: uppercase;
            font-size: {{ $thFontSize }}px;
            padding: 6px 6px;
            border: 1px solid #1e3a8a;
            text-align: left;
            vertical-align: middle;
        }
        .data-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 6px;
            text-align: left;
            word-wrap: break-word;
            overflow-wrap: break-word;
            font-size: {{ $tableFontSize }}px;
            vertical-align: top;
            line-height: 1.35;
        }
        .data-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }

        .text-center { text-align: center !important; }
        .text-right { text-align: right !important; }
        .status-hadir { color: #15803d; font-weight: bold; }
        .status-sakit { color: #c2410c; font-weight: bold; }
        .status-izin { color: #1d4ed8; font-weight: bold; }
        .status-alpa { color: #dc2626; font-weight: bold; }
        .status-terlambat { color: #be123c; font-weight: bold; }
        .status-lembur { color: #6d28d9; font-weight: bold; }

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
        }
        .signature-box {
            text-align: center;
            width: 210px;
            margin-left: auto;
            font-size: 9.5px;
            color: #1e293b;
        }
        .signature-box p { margin: 2px 0; }
        .signature-space { height: 50px; }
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
                <h2 class="doc-title">Laporan Rekapitulasi Absensi</h2>
                <p class="doc-subtitle">Periode: <strong>{{ $periodMonthLabel }} {{ $periodYearLabel }}</strong></p>
            </td>
            <td style="width: 32%;" class="doc-meta">
                <div><strong>Tanggal Cetak:</strong> {{ $printedDateTimeId }}</div>
                <div><strong>Total Catatan:</strong> {{ is_countable($recapList ?? []) ? count($recapList) : 0 }} entri</div>
            </td>
        </tr>
    </table>

    <table class="kpi-table">
        <tr>
            <td class="kpi-cell">
                <div class="kpi-card hadir">
                    <div class="kpi-label">Hadir</div>
                    <div class="kpi-val status-hadir">{{ $summary['hadir'] ?? 0 }} <span class="kpi-unit">hari</span></div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card sakit">
                    <div class="kpi-label">Sakit</div>
                    <div class="kpi-val status-sakit">{{ $summary['sakit'] ?? 0 }} <span class="kpi-unit">hari</span></div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card izin">
                    <div class="kpi-label">Izin</div>
                    <div class="kpi-val status-izin">{{ $summary['izin'] ?? 0 }} <span class="kpi-unit">hari</span></div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card alpa">
                    <div class="kpi-label">Alpa</div>
                    <div class="kpi-val status-alpa">{{ $summary['alpa'] ?? 0 }} <span class="kpi-unit">hari</span></div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card terlambat">
                    <div class="kpi-label">Terlambat</div>
                    <div class="kpi-val status-terlambat">{{ $summary['terlambat'] ?? 0 }} <span class="kpi-unit">hari</span></div>
                </div>
            </td>
            <td class="kpi-cell">
                <div class="kpi-card lembur">
                    <div class="kpi-label">Lembur</div>
                    <div class="kpi-val status-lembur">{{ $summary['lembur'] ?? 0 }} <span class="kpi-unit">hari</span></div>
                </div>
            </td>
        </tr>
    </table>

    @if(!empty($summary['shift_siang']) || !empty($summary['shift_malam']))
    <div class="satpam-strip">
        <strong>Ringkasan Shift Satpam:</strong>
        Shift Siang: <strong style="color: #b45309;">{{ $summary['shift_siang'] ?? 0 }}</strong> &nbsp;|&nbsp;
        Shift Malam: <strong style="color: #4338ca;">{{ $summary['shift_malam'] ?? 0 }}</strong>
    </div>
    @endif

    @if(isset($userSummaries) && count($userSummaries) > 0)
    <div class="section-heading">Ringkasan Kehadiran per Karyawan</div>
    <table class="data-table">
        <thead>
            <tr>
                <th class="text-center" style="width: 5%;">No</th>
                <th style="width: 31%;">Nama Karyawan</th>
                <th class="text-center" style="width: 10%;">Hadir</th>
                <th class="text-center" style="width: 10%;">Sakit</th>
                <th class="text-center" style="width: 10%;">Izin</th>
                <th class="text-center" style="width: 10%;">Alpa</th>
                <th class="text-center" style="width: 12%;">Terlambat</th>
                <th class="text-center" style="width: 12%;">Lembur</th>
            </tr>
        </thead>
        <tbody>
            @foreach($userSummaries as $uIdx => $u)
            <tr>
                <td class="text-center">{{ $uIdx + 1 }}</td>
                <td>
                    <strong>{{ $u['name'] }}</strong>
                    @if(!empty($u['is_satpam']))
                        <small style="color: #4f46e5; font-weight: bold;">(Satpam)</small>
                        <br><small style="color: #64748b;">Siang: {{ $u['shift_siang'] ?? 0 }} | Malam: {{ $u['shift_malam'] ?? 0 }}</small>
                    @endif
                </td>
                <td class="text-center status-hadir">{{ $u['hadir'] }}</td>
                <td class="text-center status-sakit">{{ $u['sakit'] }}</td>
                <td class="text-center status-izin">{{ $u['izin'] }}</td>
                <td class="text-center status-alpa">{{ !empty($u['is_satpam']) ? '-' : $u['alpa'] }}</td>
                <td class="text-center status-terlambat">{{ !empty($u['is_satpam']) ? '-' : ($u['terlambat'] ?? 0) }}</td>
                <td class="text-center status-lembur">{{ !empty($u['is_satpam']) ? '-' : ($u['lembur'] ?? 0) }}</td>
            </tr>
            @endforeach
        </tbody>
    </table>
    @endif

    <div class="section-heading">Rincian Kehadiran Harian</div>
    <table class="data-table">
        <thead>
            <tr>
                <th class="text-center" style="width: 5%;">No</th>
                <th style="width: 18%;">Karyawan</th>
                <th style="width: 15%;">Tanggal</th>
                <th style="width: 13%;">Tipe Absen</th>
                <th class="text-center" style="width: 17%;">Jam Masuk</th>
                <th class="text-center" style="width: 17%;">Jam Keluar</th>
                <th class="text-center" style="width: 15%;">Status</th>
            </tr>
        </thead>
        <tbody>
            @forelse($recapList as $index => $item)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td>
                        <strong>{{ $item['user_name'] }}</strong>
                        @if(!empty($item['is_satpam']))
                            <br><small style="color: #475569; font-weight: bold;">Satpam</small>
                        @endif
                    </td>
                    <td>
                        @php
                            $rawDate = trim((string) ($item['date'] ?? ''));
                            $dayLabel = '';
                            $dateLabel = $rawDate;

                            try {
                                if (str_contains($rawDate, ' s/d ')) {
                                    [$sRaw, $eRaw] = explode(' s/d ', $rawDate, 2);
                                    $sC = \Carbon\Carbon::parse(substr(trim($sRaw), 0, 10));
                                    $eC = \Carbon\Carbon::parse(substr(trim($eRaw), 0, 10));
                                    if ($sC->isSameDay($eC)) {
                                        $dayLabel = $idDays[$sC->dayOfWeek];
                                        $dateLabel = $sC->day . ' ' . $idMonths[$sC->month];
                                    } else {
                                        $dayLabel = $sC->dayOfWeek === $eC->dayOfWeek
                                            ? $idDays[$sC->dayOfWeek]
                                            : $idDays[$sC->dayOfWeek] . ' - ' . $idDays[$eC->dayOfWeek];
                                        $dateLabel = ($sC->month === $eC->month && $sC->year === $eC->year)
                                            ? ($sC->day . ' - ' . $eC->day . ' ' . $idMonths[$sC->month])
                                            : ($sC->day . ' ' . $idMonths[$sC->month] . ' - ' . $eC->day . ' ' . $idMonths[$eC->month]);
                                    }
                                } elseif (preg_match('/^\d{4}-\d{2}-\d{2}/', $rawDate)) {
                                    $c = \Carbon\Carbon::parse(substr($rawDate, 0, 10));
                                    $dayLabel = $idDays[$c->dayOfWeek];
                                    $dateLabel = $c->day . ' ' . $idMonths[$c->month];
                                }
                            } catch (\Throwable $e) {
                                $dayLabel = '';
                                $dateLabel = $rawDate;
                            }
                        @endphp
                        @if($dayLabel !== '')
                            <strong>{{ $dayLabel }}</strong><br>
                            <span>{{ $dateLabel }}</span>
                        @else
                            {{ $dateLabel }}
                        @endif
                    </td>
                    <td>
                        {{ $item['type'] }}
                        @if(!empty($item['shift']))
                            <br><small style="color: #475569; font-weight: bold;">{{ $item['shift'] }}</small>
                        @endif
                    </td>
                    <td class="text-center">
                        {{ $item['check_in'] ?? '-' }}
                        @if(!empty($item['is_late']))
                            <br><small class="status-terlambat">(Terlambat)</small>
                        @endif
                        @if(!empty($item['check_in_notes']))
                            <br><small style="color: #1d4ed8;">Masuk: {{ $item['check_in_notes'] }}</small>
                        @endif
                    </td>
                    <td class="text-center">
                        {{ $item['check_out'] ?? '-' }}
                        @if(!empty($item['is_lembur']))
                            <br><small style="color: #1d4ed8; font-weight: bold;">(Lembur{{ !empty($item['is_saturday']) ? ' Sabtu' : '' }})</small>
                            @if(!empty($item['check_out_notes']) || !empty($item['notes']))
                                <br><small style="color: #1e40af;">Alasan: {{ $item['check_out_notes'] ?? $item['notes'] }}</small>
                            @endif
                        @elseif(!empty($item['check_out_notes']))
                            <br><small style="color: #047857;">Pulang: {{ $item['check_out_notes'] }}</small>
                        @endif
                    </td>
                    <td class="text-center">
                        @php
                            $stLower = strtolower((string) ($item['status'] ?? ''));
                            $stClass = match(true) {
                                str_contains($stLower, 'hadir') => 'status-hadir',
                                str_contains($stLower, 'sakit') => 'status-sakit',
                                str_contains($stLower, 'izin') => 'status-izin',
                                str_contains($stLower, 'alpa') => 'status-alpa',
                                default => '',
                            };
                        @endphp
                        <span class="{{ $stClass }}">{{ $item['status'] }}</span>
                        @if(!empty($item['is_lembur']) && $item['status'] === 'Hadir')
                            <br><small style="color: #1d4ed8; font-weight: bold;">Lembur</small>
                        @endif
                        @if(!empty($item['notes']) && empty($item['check_in_notes']) && empty($item['check_out_notes']) && empty($item['is_lembur']))
                            <br><small style="color: #64748b; font-style: italic;">"{{ $item['notes'] }}"</small>
                        @endif
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="7" class="text-center" style="padding: 16px; color: #64748b;">Tidak ada data absensi untuk periode ini.</td>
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
                        <p class="signature-name">HR / Manager</p>
                    </div>
                </td>
            </tr>
        </table>
    </div>
</body>
</html>
