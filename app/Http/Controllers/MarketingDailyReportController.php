<?php

namespace App\Http\Controllers;

use App\Services\ImageUploadService;


use App\Exports\GenericExport;
use Maatwebsite\Excel\Facades\Excel;
use Barryvdh\DomPDF\Facade\Pdf;
use App\Models\MarketingDailyReport;
use App\Models\MarketingWeeklyTarget;
use App\Models\Outlet;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Carbon\Carbon;
class MarketingDailyReportController extends Controller
{
    public function index()
    {
        MarketingDailyReport::ensureRekapanColumnsExist();
        $user = Auth::user();
        $userId = $user->id;
        $outlets = Outlet::with(['marketingArea', 'mappings'])->orderBy('name')->get();
        
        $reports = MarketingDailyReport::with('outlet')
            ->where('user_id', $userId)
            ->orderBy('visit_date', 'desc')
            ->orderBy('visit_time', 'desc')
            ->get();

        $today = Carbon::now()->toDateString();
        $target = MarketingWeeklyTarget::where('user_id', $userId)
            ->where('start_date', '<=', $today)
            ->where('end_date', '>=', $today)
            ->first();
            
        $allTargets = MarketingWeeklyTarget::where('user_id', $userId)
            ->orderBy('start_date', 'desc')
            ->get();

        if ($user->isAdminUser()) {
            $activeTargets = MarketingWeeklyTarget::where('start_date', '<=', $today)
                ->where('end_date', '>=', $today)
                ->get();
                
            if ($activeTargets->count() > 0) {
                $minStartDate = $activeTargets->min('start_date');
                $maxEndDate = $activeTargets->max('end_date');
                
                $realizedVisits = MarketingDailyReport::whereBetween('visit_date', [$minStartDate, $maxEndDate])
                    ->where('activity_type', 'Kunjungan')
                    ->count();
                $realizedTransactions = MarketingDailyReport::whereBetween('visit_date', [$minStartDate, $maxEndDate])->sum('actual_value');
                $target = new MarketingWeeklyTarget([
                    'target_visits' => $activeTargets->sum('target_visits'),
                    'target_new_outlets' => $activeTargets->sum('target_new_outlets'),
                    'target_transactions' => $activeTargets->sum('target_transactions')
                ]);
            } else {
                $realizedVisits = 0;
                $realizedTransactions = 0;
                $target = null;
            }
        } else {
            if ($target) {
                $realizedVisits = MarketingDailyReport::where('user_id', $userId)
                    ->whereBetween('visit_date', [$target->start_date, $target->end_date])
                    ->where('activity_type', 'Kunjungan')
                    ->count();
                    
                $realizedTransactions = MarketingDailyReport::where('user_id', $userId)
                    ->whereBetween('visit_date', [$target->start_date, $target->end_date])
                    ->sum('actual_value');
            } else {
                $realizedVisits = 0;
                $realizedTransactions = 0;
            }
        }

        // Calculate Spreadsheet Sales for current month
        $spreadsheetSalesTotal = 0;
        $spreadsheetSalesName = $user->spreadsheet_sales_name;
        $monthlyTarget = $user->monthly_target;
        
        $months = [
            1 => 'Januari', 2 => 'Februari', 3 => 'Maret', 4 => 'April', 
            5 => 'Mei', 6 => 'Juni', 7 => 'Juli', 8 => 'Agustus', 
            9 => 'September', 10 => 'Oktober', 11 => 'November', 12 => 'Desember'
        ];
        $monthNum = Carbon::now()->month;
        $monthNumStr = str_pad($monthNum, 2, '0', STR_PAD_LEFT);
        $monthFilter = $months[$monthNum];
        $shortMonth = substr($monthFilter, 0, 3);
        $shortMonthEng = date('M', mktime(0, 0, 0, $monthNum, 1));
        
        $query = \App\Models\SyncLogistikData::where(function($q) use ($monthFilter, $monthNumStr, $monthNum, $shortMonth, $shortMonthEng) {
            $q->where('sheet_name', 'like', "%{$monthFilter}%")
              ->orWhere('tanggal', 'like', "%{$monthFilter}%")
              ->orWhere('tanggal', 'like', "%-{$monthNumStr}-%")
              ->orWhere('tanggal', 'like', "%/{$monthNumStr}/%")
              ->orWhere('tanggal', 'like', "%-{$monthNum}-%")
              ->orWhere('tanggal', 'like', "%/{$monthNum}/%")
              ->orWhere('tanggal', 'like', "%-{$shortMonth}%")
              ->orWhere('tanggal', 'like', "% {$shortMonth}%")
              ->orWhere('tanggal', 'like', "%-{$shortMonthEng}%")
              ->orWhere('tanggal', 'like', "% {$shortMonthEng}%");
        });

        if ($user->isMarketingScopedUser()) {
            $logistikData = $user->applySalesScope(clone $query, 'nama_sales')->get();
            foreach ($logistikData as $row) {
                $spreadsheetSalesTotal += $this->parseNumericAmount($row->grand_total ?: $row->total);
            }
            if ($spreadsheetSalesTotal <= 0 && \Illuminate\Support\Facades\Schema::hasTable('logistic_reports')) {
                $lrMonthQuery = \App\Models\LogisticReport::whereYear('tanggal', Carbon::now()->year)
                    ->whereMonth('tanggal', $monthNum);
                $spreadsheetSalesTotal = (float) $user->applySalesScope($lrMonthQuery, 'nama_sales')->sum('total');
            }
            $spreadsheetSalesName = $user->getPrimarySalesLabel();
        } elseif ($user->isAdminUser() || $user->isAdminMarketing()) {
            $logistikData = (clone $query)->get();
            foreach ($logistikData as $row) {
                $spreadsheetSalesTotal += $this->parseNumericAmount($row->grand_total ?: $row->total);
            }
            if ($spreadsheetSalesTotal <= 0 && \Illuminate\Support\Facades\Schema::hasTable('logistic_reports')) {
                $spreadsheetSalesTotal = (float) \App\Models\LogisticReport::whereYear('tanggal', Carbon::now()->year)
                    ->whereMonth('tanggal', $monthNum)
                    ->sum('total');
            }
            $spreadsheetSalesName = 'Semua Data (Manajemen)';
            $monthlyTarget = \App\Models\User::sum('monthly_target');
        } elseif ($spreadsheetSalesName) {
            $logistikData = (clone $query)->where('nama_sales', $spreadsheetSalesName)->get();
                
            foreach ($logistikData as $row) {
                $spreadsheetSalesTotal += $this->parseNumericAmount($row->grand_total ?: $row->total);
            }
        }

        $isAdminMarketing = $user->isAdminUser() || $user->isAdminMarketing();
        $salesUsers = $isAdminMarketing ? \App\Models\User::where('is_active', true)
            ->whereHas('roles', function($q) {
                $q->whereIn('name', ['Sales', 'sales', 'Marketing', 'marketing', 'MARKETING']);
            })
            ->orderBy('name')
            ->get(['id', 'name']) : [];

        return Inertia::render('Marketing/Index', [
            'outlets' => $outlets,
            'reports' => $reports,
            'target' => $target,
            'allTargets' => $allTargets,
            'realization' => [
                'visits' => $realizedVisits,
                'transactions' => $realizedTransactions
            ],
            'spreadsheet' => [
                'sales_name' => $spreadsheetSalesName,
                'total_monthly' => $spreadsheetSalesTotal,
                'monthly_target' => $monthlyTarget
            ],
            'isAdminMarketing' => $isAdminMarketing,
            'sales_users' => $salesUsers
        ]);
    }

    public function store(Request $request)
    {
        try {
            MarketingDailyReport::ensureRekapanColumnsExist();

            $request->validate([
                'activity_type' => 'required|string',
                'visit_date' => 'required|date',
                'visit_time' => 'required',
                'outlet_type' => 'nullable|string',
                'outlet_name' => 'nullable|string',
                'outlet_id' => 'nullable|exists:outlets,id',
                'pic_phone' => 'nullable|string',
                'pic_position' => 'nullable|string',
                'pic_name' => 'nullable|string',
                'outlet_status' => 'nullable|string',
                'visit_type' => 'nullable|string',
                'result_category' => 'nullable|in:potensi_penjualan,penagihan,kunjungan_rutin',
                'estimated_value' => 'nullable|numeric|min:0',
                'target_po_date' => 'nullable|date',
                'po_status' => 'nullable|in:prospek,penawaran,negosiasi,po_terbit,batal',
                'interested_products' => 'nullable|string|max:500',
                'billing_amount' => 'nullable|numeric|min:0',
                'promise_pay_date' => 'nullable|date',
                'payment_status' => 'nullable|in:menunggu,sebagian,lunas,lewat_janji',
                'follow_up_date' => 'nullable|date',
                'follow_up_plan' => 'nullable|string|max:1000',
                'follow_up_status' => 'nullable|in:terjadwal,selesai,jadwal_ulang',
                'issue_type' => 'nullable|string',
                'competitor_notes' => 'nullable|string',
                'visit_result' => 'nullable|string',
                'signature' => 'nullable',
                'photos' => 'required|file|mimes:jpeg,png,jpg,webp,heic,heif|max:15360',
            ], [
                'photos.required' => 'Foto dokumentasi wajib diisi sebelum mengirim laporan.',
                'photos.file' => 'Foto dokumentasi harus berupa file gambar yang valid.',
                'photos.mimes' => 'Format foto dokumentasi harus JPEG, PNG, JPG, WEBP, atau HEIC.',
                'photos.max' => 'Ukuran foto dokumentasi maksimal 15 MB.',
            ]);

            $photoUrl = null;
            if ($request->hasFile('photos')) {
                try {
                    $photoUrl = ImageUploadService::uploadImage($request->file('photos'), 'marketing_reports');
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::error('Marketing Photo Error: ' . $e->getMessage());
                    $photoUrl = null;
                }
            }

            if (empty($photoUrl)) {
                throw \Illuminate\Validation\ValidationException::withMessages([
                    'photos' => ['Foto dokumentasi wajib diunggah. Silakan pilih foto dan coba lagi.'],
                ]);
            }

            $signatureUrl = null;
            if ($request->hasFile('signature')) {
                $request->validate([
                    'signature' => 'file|mimes:jpeg,png,jpg,webp|max:5120',
                ]);
                try {
                    $signatureUrl = ImageUploadService::uploadImage($request->file('signature'), 'marketing_reports/signatures');
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::error('Signature Photo Error: ' . $e->getMessage());
                    $signatureUrl = null;
                }
            } elseif ($request->filled('signature') && is_string($request->signature) && str_starts_with($request->signature, 'data:image')) {
                try {
                    $signatureUrl = ImageUploadService::uploadBase64Image($request->signature, 'marketing_reports/signatures', 'sig_');
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::error('Signature Base64 Error: ' . $e->getMessage());
                    $signatureUrl = null;
                }
            }

            $outletId = null;
            $normalizedOutletType = $this->normalizeOutletType($request->outlet_type);
            $rawOutletName = trim((string) ($request->outlet_name ?? ''));

            if ($request->filled('outlet_id')) {
                $existingById = \App\Models\Outlet::find($request->outlet_id);
                if ($existingById) {
                    if ($rawOutletName === '' || mb_strtoupper(trim($existingById->name)) === mb_strtoupper($rawOutletName)) {
                        $outletId = $existingById->id;
                    }
                }
            }

            if (!$outletId && $rawOutletName !== '') {
                $mapping = \App\Models\OutletMapping::whereRaw('LOWER(TRIM(raw_name)) = ?', [mb_strtolower($rawOutletName)])
                    ->with('outlet')
                    ->first();

                if ($mapping && $mapping->outlet) {
                    $outletId = $mapping->outlet->id;
                } else {
                    $upperName = mb_strtoupper($rawOutletName);
                    $existingOutlet = \App\Models\Outlet::whereRaw('UPPER(TRIM(name)) = ?', [$upperName])->first();

                    if ($existingOutlet) {
                        $outletId = $existingOutlet->id;
                    } else {
                        $outlet = \App\Models\Outlet::create([
                            'name' => $upperName,
                            'type' => $normalizedOutletType ?: null,
                            'pic_name' => $request->filled('pic_name') ? trim((string) $request->pic_name) : null,
                            'pic_position' => $request->filled('pic_position') ? trim((string) $request->pic_position) : null,
                            'phone' => $request->filled('pic_phone') ? trim((string) $request->pic_phone) : null,
                        ]);
                        $outletId = $outlet->id;
                    }
                }
            }

            $resultCategory = $request->result_category;
            if (empty($resultCategory) && $request->activity_type === 'Kunjungan') {
                if (str_contains(strtolower((string) $request->visit_type), 'penagih') || (float) ($request->billing_amount ?? 0) > 0) {
                    $resultCategory = MarketingDailyReport::CATEGORY_PENAGIHAN;
                } elseif ((float) ($request->estimated_value ?? 0) > 0 || $request->filled('target_po_date')) {
                    $resultCategory = MarketingDailyReport::CATEGORY_POTENSI;
                } else {
                    $resultCategory = MarketingDailyReport::CATEGORY_RUTIN;
                }
            }

            $estimatedVal = $request->filled('estimated_value') ? (float) $request->estimated_value : null;
            $billingVal = $request->filled('billing_amount') ? (float) $request->billing_amount : null;

            MarketingDailyReport::create([
                'user_id' => Auth::id(),
                'activity_type' => $request->activity_type,
                'visit_date' => $request->visit_date,
                'visit_time' => $request->visit_time,
                'outlet_type' => $request->outlet_type,
                'outlet_id' => $outletId,
                'pic_phone' => $request->pic_phone,
                'pic_position' => $request->pic_position,
                'pic_name' => $request->pic_name,
                'outlet_status' => $request->outlet_status,
                'visit_type' => $request->visit_type,
                'result_category' => $request->activity_type === 'Kunjungan' ? $resultCategory : null,
                'estimated_value' => $resultCategory === MarketingDailyReport::CATEGORY_POTENSI ? $estimatedVal : null,
                'target_po_date' => $resultCategory === MarketingDailyReport::CATEGORY_POTENSI ? ($request->target_po_date ?: null) : null,
                'po_status' => $resultCategory === MarketingDailyReport::CATEGORY_POTENSI ? ($request->po_status ?: 'prospek') : null,
                'interested_products' => $resultCategory === MarketingDailyReport::CATEGORY_POTENSI ? ($request->interested_products ?: null) : null,
                'billing_amount' => $resultCategory === MarketingDailyReport::CATEGORY_PENAGIHAN ? $billingVal : null,
                'paid_amount' => ($resultCategory === MarketingDailyReport::CATEGORY_PENAGIHAN && $request->payment_status === 'lunas') ? $billingVal : null,
                'promise_pay_date' => $resultCategory === MarketingDailyReport::CATEGORY_PENAGIHAN ? ($request->promise_pay_date ?: null) : null,
                'payment_status' => $resultCategory === MarketingDailyReport::CATEGORY_PENAGIHAN ? ($request->payment_status ?: 'menunggu') : null,
                'follow_up_date' => $resultCategory === MarketingDailyReport::CATEGORY_RUTIN ? ($request->follow_up_date ?: null) : null,
                'follow_up_plan' => $resultCategory === MarketingDailyReport::CATEGORY_RUTIN ? ($request->follow_up_plan ?: null) : null,
                'follow_up_status' => $resultCategory === MarketingDailyReport::CATEGORY_RUTIN ? ($request->follow_up_status ?: 'terjadwal') : null,
                'issue_type' => $request->issue_type,
                'competitor_notes' => $request->competitor_notes,
                'visit_result' => $request->visit_result,
                'signature' => $signatureUrl,
                'photos' => $photoUrl ? json_encode([$photoUrl]) : null,
            ]);

            return redirect()->back()->with('success', 'Laporan aktivitas harian berhasil disimpan!');
        } catch (\Illuminate\Validation\ValidationException $e) {
            throw $e;
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('Marketing Store Error: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
            return redirect()->back()->with('error', 'Terjadi kesalahan sistem saat menyimpan laporan. Silakan coba lagi.');
        }
    }

    private function normalizeOutletType(?string $value): ?string
    {
        $raw = mb_strtoupper(trim((string) $value));
        if ($raw === '') {
            return null;
        }
        if (str_contains($raw, 'RUMAH SAKIT') || $raw === 'RS' || str_starts_with($raw, 'RS ')) {
            return 'RS';
        }
        if (str_contains($raw, 'DINKES') || str_contains($raw, 'DINAS KESEHATAN')) {
            return 'DINKES';
        }
        if (str_contains($raw, 'KLINIK')) {
            return 'KLINIK';
        }
        if (str_contains($raw, 'APOTEK')) {
            return 'APOTEK';
        }
        if (str_contains($raw, 'LAINNYA')) {
            return 'LAINNYA';
        }

        return $raw;
    }

    private function parseNumericAmount($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }
        if (is_int($value) || is_float($value)) {
            return (float) $value;
        }

        $str = preg_replace('/[^0-9.,-]/', '', trim((string) $value));
        if ($str === '' || $str === '-') {
            return 0.0;
        }

        $hasDot = str_contains($str, '.');
        $hasComma = str_contains($str, ',');

        if ($hasDot && $hasComma) {
            if (strrpos($str, ',') > strrpos($str, '.')) {
                $str = str_replace('.', '', $str);
                $str = str_replace(',', '.', $str);
            } else {
                $str = str_replace(',', '', $str);
            }
        } elseif ($hasComma) {
            if (substr_count($str, ',') > 1 || preg_match('/^-?[1-9]\d{0,2},\d{3}$/', $str)) {
                $str = str_replace(',', '', $str);
            } else {
                $str = str_replace(',', '.', $str);
            }
        } elseif ($hasDot) {
            if (substr_count($str, '.') > 1 || preg_match('/^-?[1-9]\d{0,2}\.\d{3}$/', $str)) {
                $str = str_replace('.', '', $str);
            }
        }

        return (float) $str;
    }

    private function storeBase64Signature(string $dataUri): ?string
    {
        if (!preg_match('#^data:image/(\w+);base64,(.+)$#is', $dataUri, $matches)) {
            return null;
        }

        $ext = strtolower($matches[1]);
        $allowedExt = ['png' => 'png', 'jpeg' => 'jpg', 'jpg' => 'jpg', 'webp' => 'webp'];
        if (!isset($allowedExt[$ext])) {
            return null;
        }

        $decoded = base64_decode(preg_replace('/\s+/', '', $matches[2]), true);
        if ($decoded === false || $decoded === '') {
            return null;
        }

        $relativePath = 'marketing_reports/signatures/' . Str::uuid() . '.' . $allowedExt[$ext];
        Storage::disk('public')->put($relativePath, $decoded);

        return $relativePath;
    }

    public function getLastTarget($userId = null)
    {
        $user = Auth::user();
        
        // Ensure regular user can only fetch their own
        if (!$user->isAdminUser() && !$user->isAdminMarketing()) {
            $userId = $user->id;
        } else if (!$userId) {
            $userId = $user->id;
        }

        $lastTarget = MarketingWeeklyTarget::where('user_id', $userId)
            ->orderBy('start_date', 'desc')
            ->first();

        return response()->json($lastTarget);
    }

    public function storeTarget(Request $request)
    {
        $request->validate([
            'user_id' => 'required|exists:users,id',
            'start_date' => 'required|date',
            'end_date' => 'required|date|after_or_equal:start_date',
            'target_outlets' => 'nullable|array',
        ]);

        $authUser = Auth::user();
        $targetUserId = ($authUser->isAdminUser() || $authUser->isAdminMarketing())
            ? (int) $request->user_id
            : (int) $authUser->id;

        $outlets = [];
        if ($request->has('target_outlets') && is_array($request->target_outlets)) {
            foreach ($request->target_outlets as $item) {
                if (!is_numeric($item)) {
                    $outletName = $item;
                    $mapping = \App\Models\OutletMapping::where('raw_name', $outletName)->with('outlet')->first();
                    if ($mapping && $mapping->outlet) {
                        $outletName = $mapping->outlet->name;
                    }
                    $outlet = \App\Models\Outlet::firstOrCreate(['name' => mb_strtoupper($outletName)]);
                    $outlets[] = (string) $outlet->id;
                } else {
                    $outlets[] = (string) $item;
                }
            }
        }

        $parsedStart = Carbon::parse($request->start_date);
        $weekNumber = $parsedStart->weekOfYear;
        $targetYear = $parsedStart->year;
        $targetVisits = count($outlets);

        $existingTarget = MarketingWeeklyTarget::where('user_id', $targetUserId)
            ->where('week_number', $weekNumber)
            ->whereYear('start_date', $targetYear)
            ->first();

        if ($existingTarget) {
            $existingTarget->update([
                'start_date' => $request->start_date,
                'end_date' => $request->end_date,
                'target_visits' => $targetVisits,
                'target_outlets' => $outlets,
            ]);
        } else {
            MarketingWeeklyTarget::create([
                'user_id' => $targetUserId,
                'week_number' => $weekNumber,
                'start_date' => $request->start_date,
                'end_date' => $request->end_date,
                'target_visits' => $targetVisits,
                'target_outlets' => $outlets,
            ]);
        }

        return redirect()->back()->with('success', 'Target mingguan berhasil ditetapkan!');
    }

    public function exportPdf()
    {
        $user = Auth::user();
        $items = \App\Models\MarketingDailyReport::where('user_id', $user->id)->orderBy('id', 'desc')->get();
        if ($items->isEmpty()) {
            $headings = [];
            $rows = collect([]);
        } else {
            $allowed = ['visit_date', 'visit_type', 'activity_type', 'visit_result'];
            $headings = array_map(function($h) { return ucwords(str_replace('_', ' ', $h)); }, $allowed);
            array_unshift($headings, 'No');
            
            $rows = $items->map(function($item, $key) use ($allowed) {
                $row = [$key + 1];
                foreach ($allowed as $col) {
                    $val = $item->$col;
                    $row[] = is_array($val) ? json_encode($val) : $val;
                }
                return $row;
            });
        }
        
        $pdf = Pdf::loadView('pdf.generic_table', ['title' => 'Laporan Marketing', 'headings' => $headings, 'rows' => $rows])->setPaper(request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'), request()->query('orientation', 'landscape'));
        return request()->has('preview') ? $pdf->stream(str_replace(' ', '_', 'Laporan Marketing') . '.pdf') : $pdf->download(str_replace(' ', '_', 'Laporan Marketing') . '.pdf');
    }

    public function exportTargetPdf()
    {
        $user = Auth::user();
        $items = \App\Models\MarketingWeeklyTarget::where('user_id', $user->id)->orderBy('id', 'desc')->get();
        if ($items->isEmpty()) {
            $headings = [];
            $rows = collect([]);
        } else {
            $hidden = ['id', 'created_at', 'updated_at', 'deleted_at', 'user_id', 'target_outlets'];
            $headings = ['No', 'Tahun', 'Minggu', 'Mulai', 'Selesai', 'Target Kunjungan', 'Target Transaksi'];
            
            $rows = $items->map(function($item, $key) {
                return [
                    $key + 1,
                    $item->year,
                    $item->week_number,
                    $item->start_date,
                    $item->end_date,
                    $item->target_visits,
                    $item->target_transactions
                ];
            });
        }
        
        $pdf = Pdf::loadView('pdf.generic_table', ['title' => 'Target Mingguan Marketing', 'headings' => $headings, 'rows' => $rows])->setPaper(request()->query('paper') === 'f4' ? [0, 0, 609.4488, 935.433] : request()->query('paper', 'a4'), request()->query('orientation', 'landscape'));
        return request()->has('preview') ? $pdf->stream(str_replace(' ', '_', 'Target Mingguan Marketing') . '.pdf') : $pdf->download(str_replace(' ', '_', 'Target Mingguan Marketing') . '.pdf');
    }

    public function exportExcel()
    {
        $user = Auth::user();
        $items = \App\Models\MarketingDailyReport::where('user_id', $user->id)->orderBy('id', 'desc')->get();
        if ($items->isEmpty()) {
            $headings = [];
            $rows = collect([]);
        } else {
            $hidden = ['id', 'created_at', 'updated_at', 'deleted_at', 'password', 'remember_token'];
            $headings = array_diff(array_keys($items->first()->getAttributes()), $hidden);
            $headings = array_map(function($h) { return ucwords(str_replace('_', ' ', $h)); }, $headings);
            array_unshift($headings, 'No');
            
            $rows = $items->map(function($item, $key) use ($hidden) {
                $row = [$key + 1];
                foreach ($item->getAttributes() as $col => $val) {
                    if (!in_array($col, $hidden)) {
                        $row[] = is_array($val) ? json_encode($val) : $val;
                    }
                }
                return $row;
            });
        }
        
        return request()->has('preview') ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($rows, $headings)))->header('Content-Type', 'text/html') : Excel::download(new GenericExport($rows, $headings), str_replace(' ', '_', 'Laporan Marketing') . '.xlsx');
    }
}
