<?php

use App\Http\Controllers\ProfileController;
use App\Http\Controllers\AttendanceController;
use App\Http\Controllers\AttendanceRecapController;
use App\Http\Controllers\AttendanceRequestController;
use App\Http\Controllers\MarketingDailyReportController;
use App\Http\Controllers\ProductController;
use App\Http\Controllers\UcRequestController;
use App\Http\Controllers\BhpRequestController;
use App\Http\Controllers\SpreadsheetSyncController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\UserController;
use App\Http\Controllers\OutletController;
use App\Http\Controllers\ReportController;
use App\Http\Controllers\ProviderController;
use App\Http\Controllers\BhpRecapController;
use App\Http\Controllers\CompanyController;
use App\Http\Controllers\PayrollController;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    if (auth()->check()) {
        $homeRoute = \App\Http\Controllers\DashboardController::resolveHomeRoute(auth()->user(), true);
        return redirect()->route($homeRoute);
    }
    return redirect()->route('login');
});

// Maintenance & developer utility routes (Superadmin only)
Route::middleware(['auth', 'verified'])->group(function () {
    $ensureSuperAdmin = function () {
        if (!auth()->user()?->isSuperAdminUser()) {
            abort(403, 'Hanya Superadmin yang diizinkan mengakses endpoint pemeliharaan ini.');
        }
    };

    Route::get('/linkstorage', function () use ($ensureSuperAdmin) {
        $ensureSuperAdmin();
        Artisan::call('storage:link');
        return 'Storage Link Berhasil Dibuat!';
    });

    Route::get('/run-migrations', function () use ($ensureSuperAdmin) {
        $ensureSuperAdmin();
        try {
            Artisan::call('migrate', ['--force' => true]);
            return 'Migrasi Database Berhasil Dijalankan: <br><pre>' . e(Artisan::output()) . '</pre>';
        } catch (\Exception $e) {
            return 'Error: ' . e($e->getMessage());
        }
    });

    Route::get('/seed-features', function () use ($ensureSuperAdmin) {
        $ensureSuperAdmin();
        try {
            \App\Models\FeatureToggle::deduplicateFeatures();
            \App\Models\FeatureToggle::ensureAllFeaturesExist();
            return 'Data Fitur Berhasil Ditambahkan & Duplikasi Dibersihkan!';
        } catch (\Exception $e) {
            return 'Error: ' . e($e->getMessage());
        }
    });

    Route::get('/import-providers', function () use ($ensureSuperAdmin) {
        $ensureSuperAdmin();
        try {
            $providers = [
                ['name' => 'PT Indowell Medtech Indonesia', 'business_type' => 'Distributor', 'address' => 'RUKO Apartment city Home, Jalan Raya Boulevard Block M56, RT.006/RW.019, Kelapa Gading', 'phone' => '+622121698396'],
                ['name' => 'PT SNA Medika', 'business_type' => 'Non distributor'],
                ['name' => 'PT. STANDARD BIOSENSOR HEALTHCARE', 'business_type' => 'Non distributor'],
                ['name' => 'PT. YUWELL MEDICA INDONESIA', 'business_type' => 'Distributor'],
                ['name' => 'PT. GOLDEN GLOBE MEDICA', 'business_type' => 'Distributor']
            ];

            foreach ($providers as $data) {
                \App\Models\Provider::updateOrCreate(['name' => $data['name']], $data);
            }
            return 'Data 5 Penyedia berhasil ditambahkan ke database hosting!';
        } catch (\Exception $e) {
            return 'Error: ' . e($e->getMessage());
        }
    });

    Route::get('/fix-db-columns', function () use ($ensureSuperAdmin) {
        $ensureSuperAdmin();
        try {
            if (\Illuminate\Support\Facades\Schema::hasTable('sync_logistik_data')) {
                \Illuminate\Support\Facades\Schema::table('sync_logistik_data', function (\Illuminate\Database\Schema\Blueprint $table) {
                    if (!\Illuminate\Support\Facades\Schema::hasColumn('sync_logistik_data', 'pelanggan')) {
                        $table->string('pelanggan')->nullable();
                    }
                    if (!\Illuminate\Support\Facades\Schema::hasColumn('sync_logistik_data', 'nama_pt')) {
                        $table->string('nama_pt')->nullable();
                    }
                    if (!\Illuminate\Support\Facades\Schema::hasColumn('sync_logistik_data', 'jenis_pelanggan')) {
                        $table->string('jenis_pelanggan')->nullable();
                    }
                    if (!\Illuminate\Support\Facades\Schema::hasColumn('sync_logistik_data', 'no_faktur')) {
                        $table->string('no_faktur')->nullable();
                    }
                });
            }
            return 'Pengecekan dan perbaikan kolom database selesai.';
        } catch (\Exception $e) {
            return 'Terjadi kesalahan: ' . e($e->getMessage());
        }
    });

    Route::get('/developer/run-build', function () use ($ensureSuperAdmin) {
        $ensureSuperAdmin();
        try {
            $output = shell_exec('cd ' . escapeshellarg(base_path()) . ' && npm run build 2>&1');
            return '<pre>Berhasil menjalankan build:' . "\n\n" . e((string) $output) . '</pre>';
        } catch (\Exception $e) {
            return '<pre>Gagal menjalankan build: ' . e($e->getMessage()) . '</pre>';
        }
    });

    Route::get('/debug-logs', function () use ($ensureSuperAdmin) {
        $ensureSuperAdmin();
        $path = storage_path('logs/laravel.log');
        if (!file_exists($path)) {
            return 'No logs found.';
        }

        $lines = file($path);
        $lastLines = array_slice($lines, -1000);
        return '<pre>' . e(implode('', $lastLines)) . '</pre>';
    });
});

// Public Share Routes
Route::get('/shared/kebutuhan-barang', [\App\Http\Controllers\ItemRequirementController::class, 'publicIndex'])->name('item-requirements.public');
Route::get('/shared/stok-gudang', [\App\Http\Controllers\WarehouseStockController::class, 'publicIndex'])->name('warehouse-stocks.public');

// Public Signature Verification
Route::get('/verify-signature/{id}/{hash}', [\App\Http\Controllers\UserController::class, 'verifySignature'])->name('verify.signature');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('/users/{user}/download-barcode', [\App\Http\Controllers\UserController::class, 'downloadBarcode'])->name('users.download-barcode');

    // Added Export Routes
    Route::middleware(['can.pdf'])->group(function () {
        Route::get('/warehouse-stocks-export-pdf', [\App\Http\Controllers\WarehouseStockController::class, 'exportPdf'])->name('warehouse-stocks.export.pdf');
        Route::get('/warehouse-stock-ins-export-pdf', [\App\Http\Controllers\WarehouseStockInController::class, 'exportPdf'])->name('warehouse-stock-ins.export.pdf');
        Route::get('/logistic-reports-export-pdf', [\App\Http\Controllers\LogisticReportController::class, 'exportPdf'])->name('logistic-reports.export.pdf');
        Route::get('/purchase-orders-export-pdf', [\App\Http\Controllers\PurchaseOrderController::class, 'exportPdf'])->name('purchase-orders.export.pdf');
        Route::get('/receivables-export-pdf', [\App\Http\Controllers\ReceivableController::class, 'exportPdf'])->name('receivables.export.pdf');
        Route::get('/payables-export-pdf', [\App\Http\Controllers\PayableController::class, 'exportPdf'])->name('payables.export.pdf');
        Route::get('/finance/pemasukan-export-pdf', [\App\Http\Controllers\FinanceCashFlowController::class, 'exportIncomePdf'])->name('finance.incomes.export.pdf');
        Route::get('/finance/pengeluaran-export-pdf', [\App\Http\Controllers\FinanceCashFlowController::class, 'exportExpensePdf'])->name('finance.expenses.export.pdf');
        Route::get('/company-export-pdf', [\App\Http\Controllers\CompanyController::class, 'exportPdf'])->name('company.export.pdf');
        Route::get('/outlets-export-pdf', [\App\Http\Controllers\OutletController::class, 'exportPdf'])->name('outlets.export.pdf');
        Route::get('/vehicles-export-pdf', [\App\Http\Controllers\VehicleController::class, 'exportPdf'])->name('vehicles.export.pdf');
        Route::get('/providers-export-pdf', [\App\Http\Controllers\ProviderController::class, 'exportPdf'])->name('providers.export.pdf');
        Route::get('/provider-products-export-pdf/{provider}', [\App\Http\Controllers\ProviderProductController::class, 'exportPdf'])->name('provider-products.export.pdf');
        Route::get('/products-export-pdf', [\App\Http\Controllers\ProductController::class, 'exportPdf'])->name('products.export.pdf');
        Route::get('/users-export-pdf', [\App\Http\Controllers\UserController::class, 'exportPdf'])->name('users.export.pdf');
        Route::get('/uc-export-pdf', [\App\Http\Controllers\UcRequestController::class, 'exportPdf'])->name('requests.uc.export.pdf');
        Route::get('/uc-approval-export-pdf', [\App\Http\Controllers\UcApprovalController::class, 'exportPdf'])->name('requests.uc.approval.export.pdf');
    });

    Route::get('/warehouse-stocks-export-excel', [\App\Http\Controllers\WarehouseStockController::class, 'exportExcel'])->name('warehouse-stocks.export.excel');
    Route::get('/warehouse-stock-ins-export-excel', [\App\Http\Controllers\WarehouseStockInController::class, 'exportExcel'])->name('warehouse-stock-ins.export.excel');
    Route::get('/logistic-reports-export-excel', [\App\Http\Controllers\LogisticReportController::class, 'exportExcel'])->name('logistic-reports.export.excel');
    Route::get('/purchase-orders-export-excel', [\App\Http\Controllers\PurchaseOrderController::class, 'exportExcel'])->name('purchase-orders.export.excel');
    Route::get('/receivables-export-excel', [\App\Http\Controllers\ReceivableController::class, 'exportExcel'])->name('receivables.export.excel');
    Route::get('/payables-export-excel', [\App\Http\Controllers\PayableController::class, 'exportExcel'])->name('payables.export.excel');
    Route::get('/finance/pemasukan-export-excel', [\App\Http\Controllers\FinanceCashFlowController::class, 'exportIncomeExcel'])->name('finance.incomes.export.excel');
    Route::get('/finance/pengeluaran-export-excel', [\App\Http\Controllers\FinanceCashFlowController::class, 'exportExpenseExcel'])->name('finance.expenses.export.excel');
    Route::get('/company-export-excel', [\App\Http\Controllers\CompanyController::class, 'exportExcel'])->name('company.export.excel');
    Route::get('/outlets-export-excel', [\App\Http\Controllers\OutletController::class, 'exportExcel'])->name('outlets.export.excel');
    Route::get('/vehicles-export-excel', [\App\Http\Controllers\VehicleController::class, 'exportExcel'])->name('vehicles.export.excel');
    Route::get('/providers-export-excel', [\App\Http\Controllers\ProviderController::class, 'exportExcel'])->name('providers.export.excel');
    Route::get('/provider-products-export-excel/{provider}', [\App\Http\Controllers\ProviderProductController::class, 'exportExcel'])->name('provider-products.export.excel');
    Route::get('/products-export-excel', [\App\Http\Controllers\ProductController::class, 'exportExcel'])->name('products.export.excel');
    Route::get('/users-export-excel', [\App\Http\Controllers\UserController::class, 'exportExcel'])->name('users.export.excel');
    Route::get('/uc-export-excel', [\App\Http\Controllers\UcRequestController::class, 'exportExcel'])->name('requests.uc.export.excel');
    Route::get('/uc-approval-export-excel', [\App\Http\Controllers\UcApprovalController::class, 'exportExcel'])->name('requests.uc.approval.export.excel');


    Route::get('/dashboard', [\App\Http\Controllers\DashboardController::class, 'index'])->name('dashboard');

    // Pengajuan Izin/Sakit (Wajib di atas wildcard /absensi/{id} agar POST /absensi/pengajuan tidak tertimpa)
    Route::get('/absensi/pengajuan', [AttendanceRequestController::class, 'index'])->name('absensi.pengajuan');
    Route::post('/absensi/pengajuan', [AttendanceRequestController::class, 'store'])->name('absensi.pengajuan.store');
    Route::match(['put', 'patch', 'post'], '/absensi/pengajuan/{id}/dates', [AttendanceRequestController::class, 'updateDates'])->name('absensi.pengajuan.update-dates');
    Route::put('/absensi/pengajuan/{id}/status', [AttendanceRequestController::class, 'updateStatus'])->name('absensi.pengajuan.status');
    Route::get('/absensi/pengajuan/{id}/attachment', [AttendanceRequestController::class, 'attachment'])->name('absensi.pengajuan.attachment');
    Route::delete('/absensi/pengajuan/{id}', [AttendanceRequestController::class, 'destroy'])->name('absensi.pengajuan.destroy');

    // Modul Absensi (Otorisasi ditangani di controller via FeatureToggle)
    Route::get('/absensi', [AttendanceController::class, 'index'])->name('absensi.index');
    Route::get('/absensi/rekap', [AttendanceRecapController::class, 'index'])->name('absensi.rekap');
    Route::get('/absensi/rekap/export-pdf', [AttendanceRecapController::class, 'exportPdf'])->name('absensi.rekap.export-pdf')->middleware('can.pdf');
    Route::post('/absensi', [AttendanceController::class, 'store'])->name('absensi.store');
    Route::post('/absensi/settings', [AttendanceController::class, 'updateSettings'])->name('absensi.settings');
    Route::match(['patch', 'post'], '/absensi/{id}/overtime-status', [AttendanceController::class, 'updateOvertimeStatus'])->name('absensi.overtime-status');
    Route::match(['put', 'post'], '/absensi/{id}', [AttendanceController::class, 'update'])->name('absensi.update')->where('id', '^(?!pengajuan$|settings$|rekap$).*');
    Route::post('/absensi/{id}/update', [AttendanceController::class, 'update'])->name('absensi.update.post')->where('id', '^(?!pengajuan$|settings$|rekap$).*');
    Route::delete('/absensi/{id}', [AttendanceController::class, 'destroy'])->name('absensi.destroy')->where('id', '^(?!pengajuan$|settings$|rekap$).*');

    // Rekap Marketing (Authorization handled in controller to support feature toggles)
    Route::get('/marketing/recap-all', [\App\Http\Controllers\MarketingRecapController::class, 'index'])->name('marketing.recap.index');
    Route::get('/marketing/recap-all/pdf', [\App\Http\Controllers\MarketingRecapController::class, 'exportPdf'])->name('marketing.recap.pdf')->middleware('can.pdf');
    Route::get('/marketing/recap-all/excel', [\App\Http\Controllers\MarketingRecapController::class, 'exportExcel'])->name('marketing.recap.excel');

    // Rekapan Marketing (Dashboard Individu & Tim, Rencana Kunjungan, Monitoring PO, Janji Bayar, Follow Up & Evaluasi Manajemen)
    Route::get('/marketing/rekapan', [\App\Http\Controllers\MarketingRekapanController::class, 'index'])->name('marketing.rekapan.index');
    Route::post('/marketing/rekapan/plans', [\App\Http\Controllers\MarketingRekapanController::class, 'storePlan'])->name('marketing.rekapan.plans.store');
    Route::patch('/marketing/rekapan/plans/{plan}/toggle', [\App\Http\Controllers\MarketingRekapanController::class, 'togglePlan'])->name('marketing.rekapan.plans.toggle');
    Route::delete('/marketing/rekapan/plans/{plan}', [\App\Http\Controllers\MarketingRekapanController::class, 'destroyPlan'])->name('marketing.rekapan.plans.destroy');
    Route::post('/marketing/rekapan/notes', [\App\Http\Controllers\MarketingRekapanController::class, 'storeNote'])->name('marketing.rekapan.notes.store');
    Route::patch('/marketing/rekapan/notes/{note}/toggle', [\App\Http\Controllers\MarketingRekapanController::class, 'toggleNote'])->name('marketing.rekapan.notes.toggle');
    Route::delete('/marketing/rekapan/notes/{note}', [\App\Http\Controllers\MarketingRekapanController::class, 'destroyNote'])->name('marketing.rekapan.notes.destroy');
    Route::put('/marketing/rekapan/{report}/monitoring', [\App\Http\Controllers\MarketingRekapanController::class, 'updateMonitoring'])->name('marketing.rekapan.update');
    Route::put('/marketing/rekapan/{report}/evaluation', [\App\Http\Controllers\MarketingRekapanController::class, 'updateEvaluation'])->name('marketing.rekapan.evaluation');
    Route::get('/marketing/rekapan/export-pdf', [\App\Http\Controllers\MarketingRekapanController::class, 'exportPdf'])->name('marketing.rekapan.export.pdf')->middleware('can.pdf');
    Route::get('/marketing/rekapan/export-excel', [\App\Http\Controllers\MarketingRekapanController::class, 'exportExcel'])->name('marketing.rekapan.export.excel');

    // Modul Marketing
    Route::middleware(['can:view marketing'])->group(function() {
        Route::get('/marketing', [MarketingDailyReportController::class, 'index'])->name('marketing.index');
        Route::post('/marketing/report', [MarketingDailyReportController::class, 'store'])->name('marketing.report.store');
        Route::post('/marketing/target', [MarketingDailyReportController::class, 'storeTarget'])->name('marketing.target.store');
        Route::get('/marketing/target/last/{user_id?}', [MarketingDailyReportController::class, 'getLastTarget'])->name('marketing.target.last');
        Route::get('/marketing-export-pdf', [MarketingDailyReportController::class, 'exportPdf'])->name('marketing.export.pdf')->middleware('can.pdf');
        Route::get('/marketing-export-excel', [MarketingDailyReportController::class, 'exportExcel'])->name('marketing.export.excel');
        Route::get('/marketing-export-target-pdf', [MarketingDailyReportController::class, 'exportTargetPdf'])->name('marketing.export_target.pdf')->middleware('can.pdf');
        
        // Fitur Pencarian Produk
        Route::get('/marketing/products', [\App\Http\Controllers\MarketingProductController::class, 'index'])->name('marketing.products.index');
    });

    Route::middleware(['can:view uc requests'])->group(function() {
        Route::get('/requests/uc', [UcRequestController::class, 'index'])->name('requests.uc.index');
        Route::get('/requests/uc-history', [UcRequestController::class, 'history'])->name('requests.uc.history');
        Route::post('/requests/uc', [UcRequestController::class, 'store'])->name('requests.uc.store');
        Route::post('/requests/uc/{id}/cancel', [UcRequestController::class, 'cancel'])->name('requests.uc.cancel');
        Route::post('/requests/uc/{id}/result', [UcRequestController::class, 'storeResult'])->name('requests.uc.storeResult');
        Route::get('/requests/uc/{id}/pdf', [UcRequestController::class, 'generatePdf'])->name('requests.uc.pdf')->middleware('can.pdf');
        Route::resource('uc-requests', UcRequestController::class)->only(['index', 'store', 'edit', 'update', 'destroy']);
    });

    Route::middleware(['can:approve uc requests'])->group(function() {
        // Persetujuan UC
        Route::get('/requests/uc-approval', [\App\Http\Controllers\UcApprovalController::class, 'index'])->name('requests.uc.approval.index');
        Route::post('/requests/uc-approval-preference', [\App\Http\Controllers\UcApprovalController::class, 'savePreference'])->name('requests.uc.approval.preference');
        Route::post('/requests/uc-approval/{id}', [\App\Http\Controllers\UcApprovalController::class, 'update'])->name('requests.uc.approval.update');
    });

    Route::middleware(['can:view bhp requests'])->group(function() {
        Route::get('/requests/bhp', [BhpRequestController::class, 'index'])->name('requests.bhp.index');
        Route::post('/requests/bhp', [BhpRequestController::class, 'store'])->name('requests.bhp.store');
        Route::get('/requests/bhp/{id}/pdf', [BhpRequestController::class, 'generatePdf'])->name('requests.bhp.pdf')->middleware('can.pdf');
        Route::resource('bhp-requests', BhpRequestController::class)->only(['index', 'store']);
    });

    Route::middleware(['can:approve bhp requests'])->group(function() {
        // Rekap BHP
        Route::get('/requests/bhp-recap', [BhpRecapController::class, 'index'])->name('requests.bhp.recap.index');
        Route::put('/requests/bhp-recap/{id}/status', [BhpRecapController::class, 'updateStatus'])->name('requests.bhp.recap.status');
        Route::get('/requests/bhp-recap/export', [BhpRecapController::class, 'exportPdf'])->name('requests.bhp.recap.export')->middleware('can.pdf');
    });

    Route::middleware(['can:manage spreadsheet sync'])->group(function() {
        // Spreadsheet Sync Config
        Route::get('/spreadsheet', [SpreadsheetSyncController::class, 'index'])->name('spreadsheet.index');
        Route::post('/spreadsheet', [SpreadsheetSyncController::class, 'store'])->name('spreadsheet.store');
        Route::post('/spreadsheet/sync', [SpreadsheetSyncController::class, 'sync'])->name('spreadsheet.sync');
    });

    Route::middleware(['can:view laporan finansial'])->group(function() {
        // Reports (Spreadsheet Data Dashboard)
        Route::get('/reports', [ReportController::class, 'index'])->name('reports.index');
        Route::get('/reports/pdf', [ReportController::class, 'exportPdf'])->name('reports.pdf')->middleware('can.pdf');
        Route::post('/reports/target', [ReportController::class, 'updateTarget'])->name('reports.target.update');
    });

    // Notifications (Open to all auth)
    Route::get('/settings/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::post('/settings/notifications/vapid', [NotificationController::class, 'generateVapid'])->name('notifications.vapid');
    Route::post('/settings/notifications/store', [NotificationController::class, 'storeSettings'])->name('notifications.store');
    Route::get('/settings/vapid-public-key', [NotificationController::class, 'getVapidPublicKey'])->name('notifications.vapidPublicKey');
    Route::post('/settings/push-subscription', [NotificationController::class, 'subscribe'])->name('push.subscribe');

    // DB Notifications
    Route::post('/notifications/mark-read/{id}', [NotificationController::class, 'markRead'])->name('notifications.markRead');
    Route::post('/notifications/mark-all-read', [NotificationController::class, 'markAllRead'])->name('notifications.markAllRead');
    
    Route::middleware(['can:view users'])->group(function() {
        // Kelola Pengguna
        Route::post('/users/{user}/toggle-pdf', [UserController::class, 'togglePdf'])->name('users.toggle-pdf');
        Route::post('/users/{user}/toggle-status', [UserController::class, 'toggleStatus'])->name('users.toggle-status');
        Route::resource('users', UserController::class)->only(['index', 'store', 'update', 'destroy']);
    });

    // Slip Gaji Karyawan (Self-Service untuk semua pengguna yang login)
    Route::get('/slip-gaji', [PayrollController::class, 'mySlip'])->name('salaries.my-slip');
    Route::get('/salaries/my-slip', [PayrollController::class, 'mySlip']);
    Route::get('/salaries/{payroll}/slip-pdf', [PayrollController::class, 'slipPdf'])->name('salaries.slip.pdf');

    // Manajemen Gaji
    Route::get('/salaries', [PayrollController::class, 'index'])->name('salaries.index');
    Route::post('/salaries', [PayrollController::class, 'store'])->name('salaries.store');
    Route::post('/salaries/generate', [PayrollController::class, 'generate'])->name('salaries.generate');
    Route::post('/salaries/settings', [PayrollController::class, 'updateSettings'])->name('salaries.settings.update');
    Route::get('/salaries/user-summary', [PayrollController::class, 'userSummary'])->name('salaries.user-summary');
    Route::post('/salaries/{payroll}/toggle-bpjs', [PayrollController::class, 'toggleTanpaBpjs'])->name('salaries.toggle-bpjs');
    Route::post('/salaries/{payroll}', [PayrollController::class, 'update'])->name('salaries.update');
    Route::put('/salaries/{payroll}', [PayrollController::class, 'update']);
    Route::delete('/salaries/{payroll}', [PayrollController::class, 'destroy'])->name('salaries.destroy');
    Route::get('/salaries-export-pdf', [PayrollController::class, 'exportPdf'])->name('salaries.export.pdf');
    Route::get('/salaries-export-excel', [PayrollController::class, 'exportExcel'])->name('salaries.export.excel');

    Route::get('/company/{id}/logo', [CompanyController::class, 'logo'])->name('company.logo');

    Route::middleware(['can:manage company'])->group(function() {
        // Data Perusahaan
        Route::get('/company', [CompanyController::class, 'index'])->name('company.index');
        Route::post('/company', [CompanyController::class, 'store'])->name('company.store');
        Route::post('/company/{id}', [CompanyController::class, 'update'])->name('company.update');
        Route::delete('/company/{id}', [CompanyController::class, 'destroy'])->name('company.destroy');
        
        // Target Perusahaan
        Route::post('/company-targets', [\App\Http\Controllers\CompanyTargetController::class, 'store'])->name('company-targets.store');
        Route::post('/company-targets/{id}', [\App\Http\Controllers\CompanyTargetController::class, 'update'])->name('company-targets.update');
        Route::delete('/company-targets/{id}', [\App\Http\Controllers\CompanyTargetController::class, 'destroy'])->name('company-targets.destroy');
    });
    
    Route::middleware(['can:manage master data'])->group(function() {
        // Data Outlet
        Route::post('outlets/bulk-delete', [OutletController::class, 'bulkDestroy'])->name('outlets.bulkDestroy');

        // Item Requirements
        Route::post('item-requirements/toggle-share', [\App\Http\Controllers\ItemRequirementController::class, 'toggleShare'])->name('item-requirements.toggleShare');
        Route::get('item-requirements/export/pdf', [\App\Http\Controllers\ItemRequirementController::class, 'exportPdf'])->name('item-requirements.export.pdf')->middleware('can.pdf');
        Route::get('item-requirements/export/excel', [\App\Http\Controllers\ItemRequirementController::class, 'exportExcel'])->name('item-requirements.export.excel');

        // Warehouse Stocks & Stock Ins (Barang Masuk)
        Route::post('warehouse-stocks/toggle-share', [\App\Http\Controllers\WarehouseStockController::class, 'toggleShare'])->name('warehouse-stocks.toggleShare');
        Route::resource('warehouse-stocks', \App\Http\Controllers\WarehouseStockController::class)->except(['show', 'create', 'edit']);
        Route::resource('warehouse-stock-ins', \App\Http\Controllers\WarehouseStockInController::class)->only(['index', 'store', 'update', 'destroy']);

        // Pemetaan Outlet
        Route::get('/mappings', [\App\Http\Controllers\MappingController::class, 'index'])->name('mappings.index');
        Route::get('/outlet-mappings', fn() => redirect()->route('mappings.index'))->name('outlet-mappings.index');
        
        Route::post('/outlet-mappings', [\App\Http\Controllers\MappingController::class, 'storeOutlet'])->name('outlet-mappings.store');
        Route::delete('/outlet-mappings/{id}', [\App\Http\Controllers\MappingController::class, 'destroyOutlet'])->name('outlet-mappings.destroy');

        Route::post('/provider-mappings', [\App\Http\Controllers\MappingController::class, 'storeProvider'])->name('provider-mappings.store');
        Route::delete('/provider-mappings/{id}', [\App\Http\Controllers\MappingController::class, 'destroyProvider'])->name('provider-mappings.destroy');

        // Master Data
        Route::resource('outlets', OutletController::class)->except(['show', 'create', 'edit']);
        Route::resource('item-requirements', \App\Http\Controllers\ItemRequirementController::class)->except(['show', 'create', 'edit']);
        Route::resource('vehicles', \App\Http\Controllers\VehicleController::class)->except(['show']);
        Route::resource('providers', ProviderController::class)->except(['create', 'edit']);
        Route::resource('provider-products', \App\Http\Controllers\ProviderProductController::class)->except(['index', 'create', 'edit', 'show']);
        Route::resource('products', ProductController::class)->except(['show', 'create', 'edit']);
    });

    Route::middleware(['can:view purchase orders'])->group(function() {
        // Modul Logistik & Keuangan
        Route::resource('logistic-reports', \App\Http\Controllers\LogisticReportController::class)->only(['index', 'store', 'update', 'destroy']);
        Route::resource('purchase-orders', \App\Http\Controllers\PurchaseOrderController::class)->only(['index', 'store', 'destroy']);
    });

    // Vehicle Photos & Usages (Open to all authenticated users)
    Route::get('vehicles/{vehicle}/photo', [\App\Http\Controllers\VehicleController::class, 'photo'])->name('vehicles.photo');
    Route::get('vehicle-usages/{id}/photo/{type}/{index?}', [\App\Http\Controllers\VehicleUsageController::class, 'photo'])->name('vehicle-usages.photo');
    Route::get('vehicle-usages', [\App\Http\Controllers\VehicleUsageController::class, 'index'])->name('vehicle-usages.index');
    Route::post('vehicle-usages', [\App\Http\Controllers\VehicleUsageController::class, 'store'])->name('vehicle-usages.store');
    Route::put('vehicle-usages/{id}', [\App\Http\Controllers\VehicleUsageController::class, 'update'])->name('vehicle-usages.update');
    Route::delete('vehicle-usages/{id}', [\App\Http\Controllers\VehicleUsageController::class, 'destroy'])->name('vehicle-usages.destroy');

    Route::middleware(['can:view receivables'])->group(function() {
        Route::post('receivables/daily-report', [\App\Http\Controllers\ReceivableController::class, 'storeDailyReport'])->name('receivables.dailyReport.store');
        Route::resource('receivables', \App\Http\Controllers\ReceivableController::class)->only(['index', 'store', 'destroy']);
    });

    Route::middleware(['can:view payables'])->group(function() {
        Route::resource('payables', \App\Http\Controllers\PayableController::class)->only(['index', 'store', 'update', 'destroy']);
    });

    // Finance Pemasukan & Pengeluaran (akses dikontrol via FeatureToggle di controller)
    Route::get('/finance/pemasukan', [\App\Http\Controllers\FinanceCashFlowController::class, 'incomesIndex'])->name('finance.incomes.index');
    Route::post('/finance/pemasukan', [\App\Http\Controllers\FinanceCashFlowController::class, 'storeIncome'])->name('finance.incomes.store');
    Route::match(['put', 'patch', 'post'], '/finance/pemasukan/{id}', [\App\Http\Controllers\FinanceCashFlowController::class, 'updateIncome'])->name('finance.incomes.update');
    Route::delete('/finance/pemasukan/{id}', [\App\Http\Controllers\FinanceCashFlowController::class, 'destroyIncome'])->name('finance.incomes.destroy');

    Route::get('/finance/pengeluaran', [\App\Http\Controllers\FinanceCashFlowController::class, 'expensesIndex'])->name('finance.expenses.index');
    Route::post('/finance/pengeluaran', [\App\Http\Controllers\FinanceCashFlowController::class, 'storeExpense'])->name('finance.expenses.store');
    Route::match(['put', 'patch', 'post'], '/finance/pengeluaran/{id}', [\App\Http\Controllers\FinanceCashFlowController::class, 'updateExpense'])->name('finance.expenses.update');
    Route::delete('/finance/pengeluaran/{id}', [\App\Http\Controllers\FinanceCashFlowController::class, 'destroyExpense'])->name('finance.expenses.destroy');

    Route::get('/finance/cash-flows/{id}/attachment', [\App\Http\Controllers\FinanceCashFlowController::class, 'attachment'])->name('finance.cash-flows.attachment');

    // SOP Read-Only Access for all authenticated users
    Route::get('/sops', [\App\Http\Controllers\SopController::class, 'index'])->name('sops.index');
    Route::get('/sops/{sop_division}', [\App\Http\Controllers\SopController::class, 'show'])->name('sops.show');

    Route::middleware(['can:manage master data'])->group(function() { // Or create manage sops permission
        // SOP Management (Write Operations)
        Route::post('/sops/divisions', [\App\Http\Controllers\SopController::class, 'storeDivision'])->name('sops.divisions.store');
        Route::delete('/sops/divisions/{sop_division}', [\App\Http\Controllers\SopController::class, 'destroyDivision'])->name('sops.divisions.destroy');
        Route::post('/sops/{sop_division}/jobs', [\App\Http\Controllers\SopController::class, 'store'])->name('sops.store');
        Route::put('/sops/jobs/{sop}', [\App\Http\Controllers\SopController::class, 'update'])->name('sops.update');
        Route::delete('/sops/jobs/{sop}', [\App\Http\Controllers\SopController::class, 'destroy'])->name('sops.destroy');
    });

    // Payment Requests
    Route::middleware(['can:payment-request.view-own'])->group(function() {
        Route::post('payment-requests/{payment_request}/submit', [\App\Http\Controllers\PaymentRequestController::class, 'submit'])->name('payment-requests.submit');
        Route::delete('payment-requests/attachments/{id}', [\App\Http\Controllers\PaymentRequestController::class, 'deleteAttachment'])->name('payment-requests.attachments.destroy');
        Route::resource('payment-requests', \App\Http\Controllers\PaymentRequestController::class);
    });

    // Payment Request PDF & File Download (Can be downloaded by authenticated users)
    Route::get('payment-requests/{payment_request}/pdf', [\App\Http\Controllers\PaymentRequestController::class, 'downloadPdf'])->name('payment-requests.pdf')->middleware('can.pdf');
    Route::get('payment-requests/attachments/{id}/download', [\App\Http\Controllers\PaymentRequestController::class, 'downloadAttachment'])->name('payment-requests.attachments.download');

    // Payment Approvals
    Route::middleware(['can:payment-request.review'])->group(function() {
        Route::get('payment-approvals', [\App\Http\Controllers\PaymentRequestController::class, 'approvals'])->name('payment-approvals.index');
        Route::get('payment-approvals/{payment_request}', [\App\Http\Controllers\PaymentRequestController::class, 'showApproval'])->name('payment-approvals.show');
        Route::get('payment-approvals/{payment_request}/edit', [\App\Http\Controllers\PaymentRequestController::class, 'editApproval'])->name('payment-approvals.edit');
        Route::post('payment-requests/{payment_request}/approve', [\App\Http\Controllers\PaymentRequestController::class, 'approve'])->name('payment-requests.approve');
        Route::post('payment-requests/{payment_request}/reject', [\App\Http\Controllers\PaymentRequestController::class, 'reject'])->name('payment-requests.reject');
        Route::post('payment-requests/{payment_request}/revise', [\App\Http\Controllers\PaymentRequestController::class, 'revise'])->name('payment-requests.revise');
    });

    // Direksi (Sub-menu Pengajuan Direksi, Purchase, Marketing Support & Riwayat Pengajuan, dikontrol lewat Feature Toggle)
    Route::get('direksi', [\App\Http\Controllers\DireksiRequestController::class, 'redirectEntry'])->name('direksi.index');
    Route::get('direksi/pengajuan', [\App\Http\Controllers\DireksiRequestController::class, 'pengajuan'])->name('direksi.pengajuan');
    Route::get('direksi/create', [\App\Http\Controllers\DireksiRequestController::class, 'create'])->name('direksi.create');
    Route::post('direksi', [\App\Http\Controllers\DireksiRequestController::class, 'store'])->name('direksi.store');
    Route::get('direksi/purchase', [\App\Http\Controllers\DireksiRequestController::class, 'purchase'])->name('direksi.purchase.index');
    Route::post('direksi/purchase', [\App\Http\Controllers\DireksiRequestController::class, 'storePurchase'])->name('direksi.purchase.store');
    Route::put('direksi/purchase/{draftItem}', [\App\Http\Controllers\DireksiRequestController::class, 'updatePurchase'])->name('direksi.purchase.update');
    Route::delete('direksi/purchase/{draftItem}', [\App\Http\Controllers\DireksiRequestController::class, 'destroyPurchase'])->name('direksi.purchase.destroy');
    Route::get('direksi/marketing-support', [\App\Http\Controllers\DireksiRequestController::class, 'marketingSupport'])->name('direksi.marketing-support.index');
    Route::post('direksi/marketing-support', [\App\Http\Controllers\DireksiRequestController::class, 'storeMarketingSupport'])->name('direksi.marketing-support.store');
    Route::put('direksi/marketing-support/{draftItem}', [\App\Http\Controllers\DireksiRequestController::class, 'updateMarketingSupport'])->name('direksi.marketing-support.update');
    Route::delete('direksi/marketing-support/{draftItem}', [\App\Http\Controllers\DireksiRequestController::class, 'destroyMarketingSupport'])->name('direksi.marketing-support.destroy');
    Route::get('direksi/riwayat', [\App\Http\Controllers\DireksiRequestController::class, 'riwayat'])->name('direksi.riwayat');
    Route::get('direksi/riwayat/{direksi}', [\App\Http\Controllers\DireksiRequestController::class, 'showRiwayat'])->name('direksi.riwayat.show');
    Route::post('direksi/riwayat/{direksi}/toggle-item', [\App\Http\Controllers\DireksiRequestController::class, 'toggleItem'])->name('direksi.riwayat.toggle-item');
    Route::post('direksi/riwayat/{direksi}/toggle-all', [\App\Http\Controllers\DireksiRequestController::class, 'toggleAll'])->name('direksi.riwayat.toggle-all');
    Route::post('direksi/riwayat/{direksi}/notes', [\App\Http\Controllers\DireksiRequestController::class, 'updateNotes'])->name('direksi.riwayat.notes');
    Route::post('direksi/riwayat/{direksi}/item-note', [\App\Http\Controllers\DireksiRequestController::class, 'updateItemNote'])->name('direksi.riwayat.item-note');
    Route::get('direksi/pembanding', [\App\Http\Controllers\DireksiRequestController::class, 'pembanding'])->name('direksi.pembanding.index');
    Route::post('direksi/pembanding', [\App\Http\Controllers\DireksiRequestController::class, 'storePembanding'])->name('direksi.pembanding.store');
    Route::put('direksi/pembanding/{comparison}', [\App\Http\Controllers\DireksiRequestController::class, 'updatePembanding'])->name('direksi.pembanding.update');
    Route::delete('direksi/pembanding/{comparison}', [\App\Http\Controllers\DireksiRequestController::class, 'destroyPembanding'])->name('direksi.pembanding.destroy');
    Route::get('direksi/{direksi}', [\App\Http\Controllers\DireksiRequestController::class, 'show'])->name('direksi.show');
    Route::get('direksi/{direksi}/edit', [\App\Http\Controllers\DireksiRequestController::class, 'edit'])->name('direksi.edit');
    Route::put('direksi/{direksi}', [\App\Http\Controllers\DireksiRequestController::class, 'update'])->name('direksi.update');
    Route::delete('direksi/{direksi}', [\App\Http\Controllers\DireksiRequestController::class, 'destroy'])->name('direksi.destroy');
    Route::get('direksi/{direksi}/pdf', [\App\Http\Controllers\DireksiRequestController::class, 'downloadPdf'])->name('direksi.pdf')->middleware('can.pdf');
});

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    // System Activity Logs
    Route::middleware(['can:view activity log'])->group(function() {
        Route::get('/activity-logs', [\App\Http\Controllers\ActivityLogController::class, 'index'])->name('system.activity-logs');
        Route::post('/activity-logs/{id}/restore', [\App\Http\Controllers\ActivityLogController::class, 'restore'])->name('system.activity-logs.restore');
    });
    
    // WBS Internal
    Route::get('/wbs-reports', [\App\Http\Controllers\WbsReportController::class, 'index'])->name('wbs-reports.index');
    Route::get('/wbs-reports/{id}/download', [\App\Http\Controllers\WbsReportController::class, 'download'])->name('wbs-reports.download');
    Route::post('/wbs-reports/{id}/status', [\App\Http\Controllers\WbsReportController::class, 'updateStatus'])->name('wbs-reports.status');
    Route::get('/lapor-wbs', [\App\Http\Controllers\WbsReportController::class, 'create'])->name('wbs.create');
    Route::get('/wbs-reports/my-reports', [\App\Http\Controllers\WbsReportController::class, 'myReports'])->name('wbs-reports.my-reports');
    Route::post('/wbs-reports/{id}/messages', [\App\Http\Controllers\WbsReportController::class, 'storeMessage'])->name('wbs-reports.messages.store');
});

require __DIR__.'/auth.php';

// WBS Public Route (rate-limited to prevent spam)
Route::post('/wbs-reports', [\App\Http\Controllers\WbsReportController::class, 'store'])
    ->middleware('throttle:15,1')
    ->name('wbs-reports.store');

// Automated post-deploy migration endpoint (protected by single-use SHA-256 token uploaded by GitHub Actions)
Route::post('/deploy/auto-migrate', \App\Http\Controllers\DeployMigrateController::class)
    ->withoutMiddleware([
        \Illuminate\Cookie\Middleware\EncryptCookies::class,
        \Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse::class,
        \Illuminate\Session\Middleware\StartSession::class,
        \Illuminate\View\Middleware\ShareErrorsFromSession::class,
        \Illuminate\Foundation\Http\Middleware\ValidateCsrfToken::class,
        \App\Http\Middleware\HandleInertiaRequests::class,
        \Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets::class,
    ])
    ->middleware('throttle:10,1')
    ->name('deploy.auto-migrate');

