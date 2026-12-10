<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Form Pengajuan Pembayaran - {{ $paymentRequest->reference_number }}</title>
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

        $catUpper = strtoupper(trim($paymentRequest->category ?? ''));
        $pdfTitle = 'FORM PENGAJUAN PEMBAYARAN';
        if (str_contains($catUpper, 'SUPPORT')) {
            $pdfTitle = 'LAPORAN BIAYA SUPPORT';
        } elseif (str_contains($catUpper, 'ENTERTAIN')) {
            $pdfTitle = 'LAPORAN BIAYA ENTERTAIN';
        } elseif (str_contains($catUpper, 'PURCHASING')) {
            $pdfTitle = 'LAPORAN BIAYA PURCHASING';
        }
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
            border-collapse: collapse;
            width: 100%;
        }
        tr {
            page-break-inside: avoid;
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

        .header {
            width: 100%;
            border-bottom: 2.5px solid #1e3a8a;
            margin-bottom: 14px;
        }
        .header > tbody > tr > td,
        .header > tr > td {
            vertical-align: top;
            border: none;
            padding: 0 0 12px 0;
        }
        .company-name {
            color: #1e3a8a;
            font-size: 15px;
            font-weight: bold;
            margin: 0;
            padding: 0;
            text-transform: uppercase;
            letter-spacing: 0.3px;
        }
        .company-sub {
            color: #64748b;
            font-size: 9.5px;
            font-style: italic;
            margin: 2px 0 0 0;
            padding: 0;
        }
        .form-title {
            font-size: 13.5px;
            font-weight: bold;
            color: #0f172a;
            margin: 14px 0 2px 0;
            text-transform: uppercase;
        }
        .form-subtitle {
            font-size: 12px;
            font-weight: bold;
            color: #1d4ed8;
            margin: 0;
        }

        .signature-table {
            font-size: 9px;
            text-align: center;
            width: 245px;
            margin-left: auto;
            border: 1px solid #334155;
        }
        .signature-table th {
            background-color: #f1f5f9;
            color: #0f172a;
            border: 1px solid #334155;
            padding: 4px 6px;
            font-weight: bold;
        }
        .signature-table td {
            border: 1px solid #334155;
            padding: 5px 6px;
            vertical-align: bottom;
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
            margin-bottom: 10px;
        }
        .intro-text {
            margin-bottom: 10px;
            line-height: 1.45;
            text-align: justify;
        }

        .form-list {
            width: 100%;
            margin-bottom: 14px;
        }
        .form-list td {
            padding: 4.5px 0;
            vertical-align: top;
            border: none;
        }
        .box-outline {
            border: 1px solid #94a3b8;
            background-color: #ffffff;
            padding: 4px 8px;
            display: block;
            font-weight: bold;
            color: #0f172a;
        }

        .lampiran-table {
            width: 100%;
            margin-top: 8px;
            margin-bottom: 12px;
        }
        .lampiran-table th {
            background-color: #1e40af;
            color: #ffffff;
            border: 1px solid #1e3a8a;
            padding: 7px 7px;
            font-weight: bold;
            font-size: 9.5px;
            text-align: center;
            text-transform: uppercase;
        }
        .lampiran-table td {
            border: 1px solid #cbd5e1;
            padding: 6px 8px;
            vertical-align: top;
        }
        .lampiran-table tbody tr:nth-child(even) {
            background-color: #f8fafc;
        }
        .summary-row td {
            background-color: #ffffff !important;
            border-color: #cbd5e1;
            padding: 5px 8px;
        }
        .grand-total-row td {
            background-color: #f1f5f9 !important;
            border-top: 2px solid #1e3a8a;
            color: #0f172a;
            font-weight: bold;
            padding: 7px 8px;
        }

        .bordered-table th {
            background-color: #1e40af;
            color: #ffffff;
            border: 1px solid #1e3a8a;
            padding: 6px 7px;
            font-size: 9.5px;
        }
        .bordered-table td {
            border: 1px solid #cbd5e1;
            padding: 5px 7px;
            font-size: 9.5px;
        }

        .text-right { text-align: right !important; white-space: nowrap; }
        .text-center { text-align: center !important; }
        .bold { font-weight: bold; }

        .payment-info {
            margin-top: 12px;
            padding: 8px 11px;
            background-color: #ffffff;
            border: 1px solid #334155;
            color: #0f172a;
            font-size: 10px;
            page-break-inside: avoid;
        }

        .photo-card {
            margin-bottom: 18px;
            text-align: center;
            border: 1px solid #cbd5e1;
            padding: 10px;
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
    <div class="footer">
        <table>
            <tr>
                <td style="text-align: left; font-style: italic; font-weight: bold;">Make a Different</td>
                <td style="text-align: right; font-weight: bold;"><span class="page-num"></span></td>
            </tr>
        </table>
    </div>

    <!-- PAGE 1: FORM PENGAJUAN -->
    <table class="header">
        <tr>
            <td style="width: 52%; padding-right: 12px;">
                <p class="company-name">{{ !empty($paymentRequest->company_name) ? $paymentRequest->company_name : 'PT. SANZAYA MEDIKA PRATAMA' }}</p>
                <p class="company-sub">Karena Anda Kami Ada</p>

                <p class="form-title">{{ $pdfTitle }}</p>
                <p class="form-subtitle">{{ $paymentRequest->reference_number }}</p>
            </td>
            <td style="width: 48%; text-align: right;">
                <table class="signature-table">
                    <tr>
                        <th style="width: 50%;">Dibuat Oleh</th>
                        <th style="width: 50%;">Disetujui Oleh</th>
                    </tr>
                    <tr>
                        <td style="padding: 8px 6px;">
                            <img src="data:image/svg+xml;base64, {!! $qrCode !!}" width="46" height="46" />
                            <div class="signature-name">{{ $paymentRequest->requester->name ?? 'Pemohon' }}</div>
                        </td>
                        <td style="padding: 8px 6px;">
                            @if(in_array($paymentRequest->workflow_status, ['approved', 'paid']))
                                <img src="data:image/svg+xml;base64, {!! $qrCode !!}" width="46" height="46" />
                                <div class="signature-name">Finance</div>
                            @else
                                <div style="height: 46px;"></div>
                                <div class="signature-name" style="color: #94a3b8; text-decoration: none;">(Menunggu)</div>
                            @endif
                        </td>
                    </tr>
                    <tr>
                        <td style="font-size: 8.5px; color: #475569;">Pemohon</td>
                        <td style="font-size: 8.5px; color: #475569;">Finance</td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>

    <div class="date-right">
        <div>Makassar, {{ $formatIdDate($paymentRequest->submission_date ?? $paymentRequest->created_at) }}</div>
        @if($paymentRequest->payment_deadline)
            <div style="font-size: 9.5px; color: #dc2626; font-weight: bold; margin-top: 2px;">
                Batas Akhir Pembayaran: {{ $formatIdDate($paymentRequest->payment_deadline) }}
            </div>
        @endif
    </div>

    <div class="intro-text">
        Dengan ini kami mengajukan permohonan pembayaran untuk keperluan operasional/kegiatan perusahaan sebagai berikut:
    </div>

    <table class="form-list">
        <tr>
            <td style="width: 4%;">1.</td>
            <td style="width: 28%;">Nama Divisi / Pengaju</td>
            <td style="width: 3%;">:</td>
            <td style="width: 65%;"><strong>{{ $paymentRequest->division->name ?? '-' }}</strong> / {{ $paymentRequest->requester->name ?? '-' }}</td>
        </tr>
        <tr>
            <td>2.</td>
            <td>Penerima Dana</td>
            <td>:</td>
            <td><div class="box-outline">{{ $paymentRequest->recipient_name }}</div></td>
        </tr>
        <tr>
            <td>3.</td>
            <td>Kategori / Tujuan</td>
            <td>:</td>
            <td>{{ $paymentRequest->category }} / {{ $paymentRequest->purpose }}</td>
        </tr>
        @if($paymentRequest->project_or_outlet && $paymentRequest->project_or_outlet !== '-')
        <tr>
            <td>-</td>
            <td>{{ str_contains($catUpper, 'PURCHASING') ? 'Nama RS / DINKES' : 'Nama Outlet' }}</td>
            <td>:</td>
            <td>{{ $paymentRequest->project_or_outlet }}</td>
        </tr>
        @endif
        @if($paymentRequest->invoice_reference)
        <tr>
            <td>-</td>
            <td>No. Pesanan / Klikkan</td>
            <td>:</td>
            <td>{{ $paymentRequest->invoice_reference }}</td>
        </tr>
        @endif
        @if($paymentRequest->letter_number)
        <tr>
            <td>-</td>
            <td>Nomor Surat</td>
            <td>:</td>
            <td>{{ $paymentRequest->letter_number }}</td>
        </tr>
        @endif
        @if($paymentRequest->notes)
        <tr>
            <td>-</td>
            <td>Keterangan</td>
            <td>:</td>
            <td style="white-space: pre-wrap;">{{ $paymentRequest->notes }}</td>
        </tr>
        @endif
        @if($paymentRequest->payment_deadline)
        <tr>
            <td>-</td>
            <td>Batas Akhir Pembayaran</td>
            <td>:</td>
            <td><strong style="color: #dc2626;">{{ $formatIdDate($paymentRequest->payment_deadline) }}</strong></td>
        </tr>
        @endif
        @if($paymentRequest->transaction_date)
        <tr>
            <td>-</td>
            <td>Tanggal Transaksi</td>
            <td>:</td>
            <td>{{ $formatIdDate($paymentRequest->transaction_date) }}</td>
        </tr>
        @endif
        <tr>
            <td>4.</td>
            <td>Bank / Dompet Digital</td>
            <td>:</td>
            <td>{{ $paymentRequest->bank_or_wallet ?? '-' }}</td>
        </tr>
        <tr>
            <td>5.</td>
            <td>Nomor Rekening / Akun</td>
            <td>:</td>
            <td><div class="box-outline">{{ $paymentRequest->account_number ?? '-' }}</div></td>
        </tr>
    </table>

    <table class="lampiran-table">
        <thead>
            <tr>
                <th style="width: 6%;">NO</th>
                <th style="width: 41%;">KETERANGAN ITEM</th>
                <th style="width: 17%;">QTY / UNIT</th>
                <th style="width: 17%;">HARGA (Rp)</th>
                <th style="width: 19%;">TOTAL (Rp)</th>
            </tr>
        </thead>
        <tbody>
            @if($paymentRequest->items && $paymentRequest->items->count() > 0)
                @foreach($paymentRequest->items as $index => $item)
                <tr>
                    <td class="text-center">{{ $index + 1 }}</td>
                    <td>{{ $item->description }}</td>
                    <td class="text-center">{{ $item->quantity }} {{ $item->unit }}</td>
                    <td class="text-right">{{ number_format($item->unit_price, 0, ',', '.') }}</td>
                    <td class="text-right">{{ number_format($item->amount, 0, ',', '.') }}</td>
                </tr>
                @endforeach
            @else
                <tr>
                    <td colspan="5" class="text-center" style="color: #64748b; padding: 12px;">Tidak ada rincian item.</td>
                </tr>
            @endif

            <tr class="summary-row">
                <td colspan="4" class="text-right"><strong>SUBTOTAL</strong></td>
                <td class="text-right"><strong>{{ number_format($paymentRequest->subtotal, 0, ',', '.') }}</strong></td>
            </tr>
            <tr class="summary-row">
                <td colspan="4" class="text-right"><strong>DISKON</strong></td>
                <td class="text-right"><strong>{{ number_format($paymentRequest->discount, 0, ',', '.') }}</strong></td>
            </tr>
            <tr class="summary-row">
                <td colspan="4" class="text-right"><strong>BIAYA LAINNYA</strong></td>
                <td class="text-right"><strong>{{ number_format($paymentRequest->other_cost, 0, ',', '.') }}</strong></td>
            </tr>
            <tr class="summary-row">
                <td colspan="4" class="text-right"><strong>PPN ({{ $paymentRequest->vat_status }})</strong></td>
                <td class="text-right"><strong>{{ number_format($paymentRequest->vat_amount, 0, ',', '.') }}</strong></td>
            </tr>
            <tr class="grand-total-row">
                <td colspan="4" class="text-right">GRAND TOTAL</td>
                <td class="text-right">Rp {{ number_format($paymentRequest->grand_total, 0, ',', '.') }}</td>
            </tr>
        </tbody>
    </table>

    <div class="payment-info">
        <div>
            <span style="color: #475569; font-weight: bold;">Rekening Tujuan:</span>
            <strong>Rek {{ $paymentRequest->bank_or_wallet ?? '...' }} A/N {{ $paymentRequest->account_name ?: $paymentRequest->recipient_name }} ({{ $paymentRequest->account_number ?? '...' }})</strong>
        </div>
        @if($paymentRequest->payment_deadline)
            <div style="margin-top: 3px; font-size: 9.5px; color: #b91c1c; font-weight: bold;">
                Batas Akhir Pembayaran: {{ $formatIdDate($paymentRequest->payment_deadline) }}
            </div>
        @endif
    </div>

    @php
        $attachments = $paymentRequest->attachments ?? collect();
        $photoAttachments = $attachments->filter(function($a) {
            $ext = strtolower(pathinfo($a->original_name ?: $a->file_path, PATHINFO_EXTENSION));
            return $a->attachment_type === 'Lampiran Foto' || in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp']);
        });
        $docAttachments = $attachments->filter(function($a) {
            $ext = strtolower(pathinfo($a->original_name ?: $a->file_path, PATHINFO_EXTENSION));
            return $a->attachment_type !== 'Lampiran Foto' && !in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp']);
        });
    @endphp

    @if($docAttachments->count() > 0)
        <div style="margin-top: 18px; page-break-inside: avoid;">
            <p style="font-weight: bold; font-size: 11px; color: #1e3a8a; margin: 0 0 6px 0;">Daftar Dokumen / Berkas Terlampir ({{ $docAttachments->count() }} File):</p>
            <table class="bordered-table">
                <thead>
                    <tr>
                        <th style="width: 7%; text-align: center;">No</th>
                        <th style="width: 57%;">Nama Dokumen</th>
                        <th style="width: 18%; text-align: center;">Tipe</th>
                        <th style="width: 18%; text-align: right;">Ukuran</th>
                    </tr>
                </thead>
                <tbody>
                    @foreach($docAttachments as $doc)
                        <tr>
                            <td class="text-center">{{ $loop->iteration }}</td>
                            <td>{{ $doc->original_name }}</td>
                            <td class="text-center">{{ strtoupper(pathinfo($doc->original_name ?: $doc->file_path, PATHINFO_EXTENSION) ?: 'BERKAS') }}</td>
                            <td class="text-right">{{ $doc->file_size ? number_format($doc->file_size / 1024, 0, ',', '.') . ' KB' : '-' }}</td>
                        </tr>
                    @endforeach
                </tbody>
            </table>
        </div>
    @endif

    @if($photoAttachments->count() > 0)
        <div class="page-break"></div>
        <div style="margin-top: 4px;">
            <p style="font-weight: bold; font-size: 12px; color: #1e3a8a; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 5px; margin: 0 0 14px 0;">
                Lampiran Foto / Bukti Pendukung ({{ $photoAttachments->count() }} Foto)
            </p>
            @foreach($photoAttachments as $attachment)
                @php
                    $imgSrc = $attachment->base64_src ?? null;
                    if (!$imgSrc && !empty($attachment->file_path)) {
                        $filePath = $attachment->file_path;
                        $candidatePaths = [
                            public_path('storage/' . $filePath),
                            storage_path('app/public/' . $filePath),
                            public_path($filePath),
                            storage_path($filePath),
                        ];
                        foreach ($candidatePaths as $p) {
                            if (file_exists($p) && is_file($p)) {
                                $data = @file_get_contents($p);
                                if ($data) {
                                    $info = @getimagesizefromstring($data);
                                    $mime = $info['mime'] ?? (mime_content_type($p) ?: 'image/jpeg');
                                    if (str_contains($mime, ';')) {
                                        $mime = explode(';', $mime)[0];
                                    }
                                    $imgSrc = 'data:' . trim($mime) . ';base64,' . base64_encode($data);
                                    break;
                                }
                            }
                        }
                        if (!$imgSrc) {
                            if (str_starts_with($filePath, 'http://') || str_starts_with($filePath, 'https://')) {
                                $imgSrc = str_contains($filePath, 'i.ibb.co')
                                    ? 'https://wsrv.nl/?url=' . urlencode($filePath)
                                    : $filePath;
                            }
                        }
                    }
                @endphp
                @if($imgSrc)
                    <div class="photo-card">
                        <div style="font-size: 10px; color: #334155; margin-bottom: 6px; font-weight: bold;">
                            Lampiran {{ $loop->iteration }}{{ !empty($attachment->original_name) ? ': ' . $attachment->original_name : '' }}
                        </div>
                        <img src="{{ $imgSrc }}" style="max-width: 92%; max-height: 330px; border: 1px solid #cbd5e1; padding: 3px; background: #ffffff; border-radius: 3px;" />
                    </div>
                    @if(!$loop->last && $loop->iteration % 2 == 0)
                        <div class="page-break"></div>
                    @endif
                @endif
            @endforeach
        </div>
    @endif
</body>
</html>
