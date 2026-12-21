<?php

namespace App\Http\Controllers;

use App\Exports\GenericExport;
use App\Models\Company;
use App\Models\FeatureToggle;
use App\Models\FinanceCashFlow;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class FinanceCashFlowController extends Controller
{
    private const MONTHS_INDO = [
        1 => 'Januari',
        2 => 'Februari',
        3 => 'Maret',
        4 => 'April',
        5 => 'Mei',
        6 => 'Juni',
        7 => 'Juli',
        8 => 'Agustus',
        9 => 'September',
        10 => 'Oktober',
        11 => 'November',
        12 => 'Desember',
    ];

    public static function ensureSchemaReady(): void
    {
        try {
            if (!Schema::hasTable('finance_cash_flows')) {
                Schema::create('finance_cash_flows', function (Blueprint $table) {
                    $table->id();
                    $table->string('type', 20)->index();
                    $table->date('transaction_date')->index();
                    $table->unsignedBigInteger('company_id')->nullable()->index();
                    $table->string('category', 120)->index();
                    $table->text('description')->nullable();
                    $table->string('payment_method', 30)->default('Transfer');
                    $table->decimal('amount', 20, 2)->default(0);
                    $table->string('attachment_path', 500)->nullable();
                    $table->string('attachment_name', 255)->nullable();
                    $table->unsignedBigInteger('created_by')->nullable()->index();
                    $table->timestamps();

                    $table->index(['type', 'transaction_date']);
                    $table->index(['type', 'company_id']);
                });
            }
            FeatureToggle::ensureAllFeaturesExist();
        } catch (\Throwable $e) {
            // Best-effort schema guard for shared hosting
        }
    }

    private function featureNameFor(string $type): string
    {
        return $type === FinanceCashFlow::TYPE_INCOME ? 'Pemasukan' : 'Pengeluaran';
    }

    private function authorizeFlow(string $type): void
    {
        $user = Auth::user();
        $feature = $this->featureNameFor($type);
        if (!$user || (!FeatureToggle::userHasFeature($user, $feature) && !$user->isSuperAdminUser())) {
            abort(403, "Anda tidak memiliki akses ke menu {$feature}.");
        }
    }

    private function parseAmount($value): float
    {
        if ($value === null || $value === '') {
            return 0.0;
        }
        if (is_int($value) || is_float($value)) {
            return max(0.0, round((float) $value, 2));
        }

        $str = trim((string) $value);
        if (preg_match('/^\d+(\.\d{1,2})?$/', $str)) {
            return max(0.0, round((float) $str, 2));
        }

        $clean = preg_replace('/[^0-9,]/', '', $str);
        if ($clean === '' || $clean === null) {
            return 0.0;
        }

        $parts = explode(',', $clean, 2);
        $normalized = ($parts[0] !== '' ? $parts[0] : '0')
            . (isset($parts[1]) ? '.' . substr(str_replace(',', '', $parts[1]), 0, 2) : '');

        return max(0.0, round((float) $normalized, 2));
    }

    private function applyFilters($query, Request $request, string $type, ?array $allowedCompanyIds)
    {
        $query->where('type', $type);

        if ($allowedCompanyIds !== null) {
            $query->where(function ($q) use ($allowedCompanyIds) {
                $q->whereIn('company_id', $allowedCompanyIds)
                    ->orWhereNull('company_id');
            });
        }

        if ($request->filled('company_id')) {
            $query->where('company_id', (int) $request->input('company_id'));
        }

        if ($request->filled('category')) {
            $query->where('category', trim((string) $request->input('category')));
        }

        if ($request->filled('payment_method')) {
            $query->where('payment_method', trim((string) $request->input('payment_method')));
        }

        if ($request->filled('bulan') && is_numeric($request->input('bulan'))) {
            $query->whereMonth('transaction_date', (int) $request->input('bulan'));
        }

        if ($request->filled('tahun') && is_numeric($request->input('tahun'))) {
            $query->whereYear('transaction_date', (int) $request->input('tahun'));
        }

        $search = trim((string) $request->input('search', ''));
        if ($search !== '') {
            $query->where(function ($q) use ($search) {
                $q->where('category', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhere('payment_method', 'like', "%{$search}%")
                    ->orWhere('transaction_date', 'like', "%{$search}%")
                    ->orWhereHas('company', fn ($cq) => $cq->where('name', 'like', "%{$search}%"))
                    ->orWhereHas('creator', fn ($uq) => $uq->where('name', 'like', "%{$search}%"));
            });
        }

        return $query;
    }

    private function renderIndex(Request $request, string $type)
    {
        self::ensureSchemaReady();
        $this->authorizeFlow($type);

        $user = Auth::user();
        $allowedCompanyIds = $user?->getAllowedCompanyIds();

        $query = $this->applyFilters(FinanceCashFlow::query(), $request, $type, $allowedCompanyIds);
        $items = $query->with(['company:id,name', 'creator:id,name'])
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->get()
            ->map(function (FinanceCashFlow $row) {
                $ext = $row->attachment_path
                    ? strtolower(pathinfo($row->attachment_path, PATHINFO_EXTENSION))
                    : '';

                return [
                    'id' => $row->id,
                    'type' => $row->type,
                    'transaction_date' => $row->transaction_date ? $row->transaction_date->format('Y-m-d') : null,
                    'company_id' => $row->company_id,
                    'company' => $row->company ? ['id' => $row->company->id, 'name' => $row->company->name] : null,
                    'category' => $row->category,
                    'description' => $row->description,
                    'payment_method' => $row->payment_method,
                    'amount' => round((float) $row->amount, 2),
                    'has_attachment' => !empty($row->attachment_path),
                    'attachment_name' => $row->attachment_name,
                    'attachment_is_image' => in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif'], true),
                    'attachment_url' => !empty($row->attachment_path)
                        ? route('finance.cash-flows.attachment', $row->id)
                        : null,
                    'creator' => $row->creator ? ['id' => $row->creator->id, 'name' => $row->creator->name] : null,
                    'created_at' => $row->created_at?->toIso8601String(),
                ];
            })
            ->values();

        // Month-to-date total for current month (respecting company scope)
        $now = Carbon::now();
        $monthQuery = FinanceCashFlow::query()
            ->where('type', $type)
            ->whereYear('transaction_date', $now->year)
            ->whereMonth('transaction_date', $now->month);
        if ($allowedCompanyIds !== null) {
            $monthQuery->where(function ($q) use ($allowedCompanyIds) {
                $q->whereIn('company_id', $allowedCompanyIds)
                    ->orWhereNull('company_id');
            });
        }
        $thisMonthAmount = round((float) $monthQuery->sum('amount'), 2);
        $thisMonthCount = (int) $monthQuery->count();

        $totalAmount = round((float) $items->sum('amount'), 2);
        $transferAmount = round((float) $items->where('payment_method', FinanceCashFlow::METHOD_TRANSFER)->sum('amount'), 2);
        $cashAmount = round((float) $items->where('payment_method', FinanceCashFlow::METHOD_CASH)->sum('amount'), 2);

        $companiesQuery = Company::orderBy('name');
        if ($allowedCompanyIds !== null) {
            $companiesQuery->whereIn('id', $allowedCompanyIds);
        }
        $companies = $companiesQuery->get(['id', 'name']);

        $dbCategoriesQuery = FinanceCashFlow::query()
            ->where('type', $type)
            ->select('category')
            ->distinct()
            ->whereNotNull('category')
            ->where('category', '!=', '');
        if ($allowedCompanyIds !== null) {
            $dbCategoriesQuery->where(function ($q) use ($allowedCompanyIds) {
                $q->whereIn('company_id', $allowedCompanyIds)
                    ->orWhereNull('company_id');
            });
        }
        $categoryOptions = collect(FinanceCashFlow::defaultCategoriesFor($type))
            ->concat($dbCategoriesQuery->pluck('category'))
            ->map(fn ($c) => trim((string) $c))
            ->filter()
            ->unique(fn ($c) => strtolower($c))
            ->values();

        $dbYearsQuery = FinanceCashFlow::query()
            ->where('type', $type)
            ->selectRaw('YEAR(transaction_date) as y')
            ->distinct()
            ->whereNotNull('transaction_date');
        if ($allowedCompanyIds !== null) {
            $dbYearsQuery->where(function ($q) use ($allowedCompanyIds) {
                $q->whereIn('company_id', $allowedCompanyIds)
                    ->orWhereNull('company_id');
            });
        }
        $currentYear = (int) date('Y');
        $availableYears = collect(range($currentYear, $currentYear - 4))
            ->concat($dbYearsQuery->pluck('y')->map(fn ($y) => (int) $y)->filter(fn ($y) => $y > 2000))
            ->unique()
            ->sortDesc()
            ->values();

        return Inertia::render('Finance/CashFlowIndex', [
            'flowType' => $type,
            'items' => $items,
            'companies' => $companies,
            'categoryOptions' => $categoryOptions,
            'availableYears' => $availableYears,
            'summary' => [
                'total_amount' => $totalAmount,
                'total_count' => $items->count(),
                'this_month_amount' => $thisMonthAmount,
                'this_month_count' => $thisMonthCount,
                'this_month_label' => (self::MONTHS_INDO[$now->month] ?? '') . ' ' . $now->year,
                'transfer_amount' => $transferAmount,
                'cash_amount' => $cashAmount,
            ],
            'filters' => [
                'search' => (string) $request->input('search', ''),
                'company_id' => (string) $request->input('company_id', ''),
                'category' => (string) $request->input('category', ''),
                'payment_method' => (string) $request->input('payment_method', ''),
                'bulan' => (string) $request->input('bulan', ''),
                'tahun' => (string) $request->input('tahun', ''),
            ],
        ]);
    }

    private function storeForType(Request $request, string $type)
    {
        self::ensureSchemaReady();
        $this->authorizeFlow($type);

        $validated = $request->validate([
            'transaction_date' => 'required|date',
            'company_id' => 'required|integer|exists:companies,id',
            'category' => 'required|string|max:120',
            'description' => 'nullable|string|max:2000',
            'payment_method' => 'required|in:Transfer,Tunai',
            'amount' => 'required',
            'attachment' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:5120',
        ]);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null && !in_array((int) $validated['company_id'], $allowedCompanyIds, true)) {
            throw ValidationException::withMessages([
                'company_id' => 'Anda tidak memiliki akses untuk perusahaan yang dipilih.',
            ]);
        }

        $amount = $this->parseAmount($validated['amount']);
        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'amount' => 'Nominal harus lebih besar dari Rp 0.',
            ]);
        }

        $attachmentPath = null;
        $attachmentName = null;
        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $attachmentPath = $file->store('finance_cash_flows', 'public');
            $attachmentName = $file->getClientOriginalName();
        }

        FinanceCashFlow::create([
            'type' => $type,
            'transaction_date' => $validated['transaction_date'],
            'company_id' => (int) $validated['company_id'],
            'category' => trim($validated['category']),
            'description' => isset($validated['description']) && trim((string) $validated['description']) !== ''
                ? trim((string) $validated['description'])
                : null,
            'payment_method' => $validated['payment_method'],
            'amount' => $amount,
            'attachment_path' => $attachmentPath,
            'attachment_name' => $attachmentName,
            'created_by' => Auth::id(),
        ]);

        $label = $this->featureNameFor($type);
        return redirect()->back()->with('success', "Data {$label} berhasil dicatat.");
    }

    private function updateForType(Request $request, string $type, $id)
    {
        self::ensureSchemaReady();
        $this->authorizeFlow($type);

        $item = FinanceCashFlow::where('type', $type)->findOrFail($id);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null && $item->company_id && !in_array((int) $item->company_id, $allowedCompanyIds, true)) {
            abort(403, 'Anda tidak memiliki akses untuk mengubah data perusahaan ini.');
        }

        $validated = $request->validate([
            'transaction_date' => 'required|date',
            'company_id' => 'required|integer|exists:companies,id',
            'category' => 'required|string|max:120',
            'description' => 'nullable|string|max:2000',
            'payment_method' => 'required|in:Transfer,Tunai',
            'amount' => 'required',
            'attachment' => 'nullable|file|mimes:jpg,jpeg,png,webp,pdf|max:5120',
            'remove_attachment' => 'nullable|boolean',
        ]);

        if ($allowedCompanyIds !== null && !in_array((int) $validated['company_id'], $allowedCompanyIds, true)) {
            throw ValidationException::withMessages([
                'company_id' => 'Anda tidak memiliki akses untuk perusahaan yang dipilih.',
            ]);
        }

        $amount = $this->parseAmount($validated['amount']);
        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'amount' => 'Nominal harus lebih besar dari Rp 0.',
            ]);
        }

        $attachmentPath = $item->attachment_path;
        $attachmentName = $item->attachment_name;

        if ($request->boolean('remove_attachment') && !$request->hasFile('attachment')) {
            if ($attachmentPath && Storage::disk('public')->exists($attachmentPath)) {
                Storage::disk('public')->delete($attachmentPath);
            }
            $attachmentPath = null;
            $attachmentName = null;
        }

        if ($request->hasFile('attachment')) {
            if ($attachmentPath && Storage::disk('public')->exists($attachmentPath)) {
                Storage::disk('public')->delete($attachmentPath);
            }
            $file = $request->file('attachment');
            $attachmentPath = $file->store('finance_cash_flows', 'public');
            $attachmentName = $file->getClientOriginalName();
        }

        $item->update([
            'transaction_date' => $validated['transaction_date'],
            'company_id' => (int) $validated['company_id'],
            'category' => trim($validated['category']),
            'description' => isset($validated['description']) && trim((string) $validated['description']) !== ''
                ? trim((string) $validated['description'])
                : null,
            'payment_method' => $validated['payment_method'],
            'amount' => $amount,
            'attachment_path' => $attachmentPath,
            'attachment_name' => $attachmentName,
        ]);

        $label = $this->featureNameFor($type);
        return redirect()->back()->with('success', "Data {$label} berhasil diperbarui.");
    }

    private function destroyForType(string $type, $id)
    {
        self::ensureSchemaReady();
        $this->authorizeFlow($type);

        $item = FinanceCashFlow::where('type', $type)->findOrFail($id);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null && $item->company_id && !in_array((int) $item->company_id, $allowedCompanyIds, true)) {
            abort(403, 'Anda tidak memiliki akses untuk menghapus data perusahaan ini.');
        }

        if ($item->attachment_path && Storage::disk('public')->exists($item->attachment_path)) {
            Storage::disk('public')->delete($item->attachment_path);
        }

        $item->delete();

        $label = $this->featureNameFor($type);
        return redirect()->back()->with('success', "Data {$label} berhasil dihapus.");
    }

    private function buildExportData(Request $request, string $type): array
    {
        self::ensureSchemaReady();
        $this->authorizeFlow($type);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        $items = $this->applyFilters(FinanceCashFlow::query(), $request, $type, $allowedCompanyIds)
            ->with(['company:id,name', 'creator:id,name'])
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->get();

        $headings = ['No', 'Tanggal', 'Perusahaan / PT', 'Kategori', 'Keterangan', 'Metode', 'Nominal (Rp)', 'Bukti'];
        $totalAmount = 0.0;

        $pdfRows = $items->values()->map(function (FinanceCashFlow $row, $idx) use (&$totalAmount) {
            $val = round((float) $row->amount, 2);
            $totalAmount += $val;
            $hasFrac = abs($val - round($val)) > 0.0001;
            $formattedRp = 'Rp ' . number_format($val, $hasFrac ? 2 : 0, ',', '.');

            return [
                $idx + 1,
                $row->transaction_date ? $row->transaction_date->format('d/m/Y') : '-',
                $row->company ? $row->company->name : '-',
                $row->category ?: '-',
                $row->description ?: '-',
                $row->payment_method ?: '-',
                $formattedRp,
                $row->attachment_path ? 'Ada' : '-',
            ];
        });

        $excelRows = $items->values()->map(function (FinanceCashFlow $row, $idx) {
            return [
                $idx + 1,
                $row->transaction_date ? $row->transaction_date->format('Y-m-d') : '-',
                $row->company ? $row->company->name : '-',
                $row->category ?: '-',
                $row->description ?: '-',
                $row->payment_method ?: '-',
                round((float) $row->amount, 2),
                $row->attachment_path ? 'Ada' : '-',
            ];
        });

        if ($items->isNotEmpty()) {
            $hasTotalFrac = abs($totalAmount - round($totalAmount)) > 0.0001;
            $pdfRows->push([
                '',
                '',
                '',
                '',
                '',
                'TOTAL',
                'Rp ' . number_format($totalAmount, $hasTotalFrac ? 2 : 0, ',', '.'),
                '',
            ]);
            $excelRows->push([
                '',
                '',
                '',
                '',
                '',
                'TOTAL',
                round($totalAmount, 2),
                '',
            ]);
        }

        $title = $type === FinanceCashFlow::TYPE_INCOME
            ? 'Data Pemasukan Finance'
            : 'Data Pengeluaran Finance';
        $baseFilename = $type === FinanceCashFlow::TYPE_INCOME
            ? 'Data_Pemasukan'
            : 'Data_Pengeluaran';

        return [$title, $baseFilename, $headings, $pdfRows, $excelRows];
    }

    private function exportPdfForType(Request $request, string $type)
    {
        [$title, $baseFilename, $headings, $pdfRows] = $this->buildExportData($request, $type);

        $paper = $request->query('paper') === 'f4'
            ? [0, 0, 609.4488, 935.433]
            : $request->query('paper', 'a4');
        $orientation = $request->query('orientation', 'landscape');

        $pdf = Pdf::loadView('pdf.generic_table', [
            'title' => $title,
            'headings' => $headings,
            'rows' => $pdfRows,
        ])->setPaper($paper, $orientation);

        return $request->has('preview')
            ? $pdf->stream($baseFilename . '.pdf')
            : $pdf->download($baseFilename . '.pdf');
    }

    private function exportExcelForType(Request $request, string $type)
    {
        [, $baseFilename, $headings, , $excelRows] = $this->buildExportData($request, $type);

        return $request->has('preview')
            ? response(\App\Helpers\ExcelPreviewHelper::render(new GenericExport($excelRows, $headings)))
                ->header('Content-Type', 'text/html')
            : Excel::download(new GenericExport($excelRows, $headings), $baseFilename . '.xlsx');
    }

    // --- Public Route Actions ---

    public function incomesIndex(Request $request)
    {
        return $this->renderIndex($request, FinanceCashFlow::TYPE_INCOME);
    }

    public function expensesIndex(Request $request)
    {
        return $this->renderIndex($request, FinanceCashFlow::TYPE_EXPENSE);
    }

    public function storeIncome(Request $request)
    {
        return $this->storeForType($request, FinanceCashFlow::TYPE_INCOME);
    }

    public function storeExpense(Request $request)
    {
        return $this->storeForType($request, FinanceCashFlow::TYPE_EXPENSE);
    }

    public function updateIncome(Request $request, $id)
    {
        return $this->updateForType($request, FinanceCashFlow::TYPE_INCOME, $id);
    }

    public function updateExpense(Request $request, $id)
    {
        return $this->updateForType($request, FinanceCashFlow::TYPE_EXPENSE, $id);
    }

    public function destroyIncome($id)
    {
        return $this->destroyForType(FinanceCashFlow::TYPE_INCOME, $id);
    }

    public function destroyExpense($id)
    {
        return $this->destroyForType(FinanceCashFlow::TYPE_EXPENSE, $id);
    }

    public function exportIncomePdf(Request $request)
    {
        return $this->exportPdfForType($request, FinanceCashFlow::TYPE_INCOME);
    }

    public function exportExpensePdf(Request $request)
    {
        return $this->exportPdfForType($request, FinanceCashFlow::TYPE_EXPENSE);
    }

    public function exportIncomeExcel(Request $request)
    {
        return $this->exportExcelForType($request, FinanceCashFlow::TYPE_INCOME);
    }

    public function exportExpenseExcel(Request $request)
    {
        return $this->exportExcelForType($request, FinanceCashFlow::TYPE_EXPENSE);
    }

    public function attachment(Request $request, $id)
    {
        self::ensureSchemaReady();

        $item = FinanceCashFlow::findOrFail($id);
        $this->authorizeFlow($item->type);

        $allowedCompanyIds = Auth::user()?->getAllowedCompanyIds();
        if ($allowedCompanyIds !== null && $item->company_id && !in_array((int) $item->company_id, $allowedCompanyIds, true)) {
            abort(403, 'Anda tidak memiliki akses untuk melihat lampiran ini.');
        }

        $rawPath = (string) ($item->attachment_path ?? '');
        if ($rawPath === '') {
            abort(404, 'Lampiran tidak tersedia.');
        }

        $isDownload = $request->boolean('download');
        $downloadName = $item->attachment_name ?: basename($rawPath);

        if (Storage::disk('public')->exists($rawPath)) {
            if ($isDownload) {
                return Storage::disk('public')->download($rawPath, $downloadName);
            }
            return response()->file(Storage::disk('public')->path($rawPath));
        }

        $fallbackPath = public_path('storage/' . $rawPath);
        if (file_exists($fallbackPath)) {
            return $isDownload
                ? response()->download($fallbackPath, $downloadName)
                : response()->file($fallbackPath);
        }

        abort(404, 'File lampiran tidak ditemukan di server.');
    }
}
