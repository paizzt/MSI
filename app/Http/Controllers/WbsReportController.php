<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Inertia\Inertia;
use App\Models\WbsReport;
use App\Models\WbsMessage;
use App\Services\ImageUploadService;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Auth;

class WbsReportController extends Controller
{
    public function index()
    {
        $user = Auth::user();
        if ($user && !$user->isSuperAdminUser() && !$user->isAdminUser() && !\App\Models\FeatureToggle::userHasFeature($user, 'Laporan WBS')) {
            return redirect()->route('dashboard')->with('error', 'Akses ditolak: Fitur Laporan WBS dinonaktifkan untuk akun Anda.');
        }

        if (!\Illuminate\Support\Facades\Schema::hasTable('wbs_messages') || !\Illuminate\Support\Facades\Schema::hasColumn('wbs_reports', 'user_id')) {
            try {
                \Illuminate\Support\Facades\Artisan::call('migrate', ['--force' => true]);
            } catch (\Exception $e) {
                // Ignore error if it fails
            }
        }

        $reports = WbsReport::with(['messages' => function ($query) {
            $query->orderBy('created_at', 'asc');
        }])->orderBy('created_at', 'desc')->paginate(20);
        
        $reports->getCollection()->transform(function ($report) {
            if (!array_key_exists('is_anonymous', $report->getAttributes())) {
                $report->is_anonymous = true;
            }
            return $report;
        });

        return Inertia::render('Wbs/Index', [
            'reports' => $reports
        ]);
    }

    public function create()
    {
        return Inertia::render('Wbs/Create');
    }

    public function store(Request $request)
    {
        $request->validate([
            'description' => 'required|string',
            'file' => 'nullable|image|mimes:jpeg,png,jpg,gif,webp|max:10240', // 10MB max, images only
            'is_anonymous' => 'nullable|boolean'
        ]);

        $filePath = null;
        if ($request->hasFile('file')) {
            $file = $request->file('file');
            $ext = strtolower($file->getClientOriginalExtension());
            $isImage = in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp']);
            $filePath = $isImage
                ? ImageUploadService::uploadImage($file, 'wbs_reports')
                : $file->store('wbs_reports', 'public');
        }

        // Fallback schema for is_anonymous and reporter_name
        if (!\Illuminate\Support\Facades\Schema::hasColumn('wbs_reports', 'is_anonymous')) {
            \Illuminate\Support\Facades\Schema::table('wbs_reports', function (\Illuminate\Database\Schema\Blueprint $table) {
                $table->boolean('is_anonymous')->default(true)->after('status');
                $table->string('reporter_name')->nullable()->after('is_anonymous');
                $table->unsignedBigInteger('user_id')->nullable()->after('id');
            });
        } elseif (!\Illuminate\Support\Facades\Schema::hasColumn('wbs_reports', 'user_id')) {
            \Illuminate\Support\Facades\Schema::table('wbs_reports', function (\Illuminate\Database\Schema\Blueprint $table) {
                $table->unsignedBigInteger('user_id')->nullable()->after('id');
            });
        }

        $isAnonymous = $request->boolean('is_anonymous', true);
        
        WbsReport::create([
            'user_id' => $request->user() ? $request->user()->id : null,
            'description' => $request->description,
            'file_path' => $filePath,
            'is_anonymous' => $isAnonymous,
            'reporter_name' => $isAnonymous ? null : ($request->user() ? $request->user()->name : null)
        ]);

        return redirect()->back()->with('success', 'Laporan WBS berhasil dikirim.');
    }

    private function canManageWbs($user): bool
    {
        return $user && ($user->isAdminUser() || \App\Models\FeatureToggle::userHasFeature($user, 'Laporan WBS'));
    }

    public function download($id)
    {
        $report = WbsReport::findOrFail($id);
        $user = Auth::user();

        if (!$this->canManageWbs($user) && (!$user || (int) $report->user_id !== (int) $user->id)) {
            abort(403, 'Anda tidak memiliki izin untuk mengunduh lampiran laporan ini.');
        }

        if (!$report->file_path) {
            return back()->with('error', 'File tidak ditemukan.');
        }

        if (str_starts_with($report->file_path, 'http')) {
            $cdnUrl = str_replace('://i.ibb.co/', '://i.ibb.co.com/', $report->file_path);
            $proxyUrl = 'https://wsrv.nl/?url=' . urlencode($cdnUrl);

            foreach (array_unique([$cdnUrl, $proxyUrl]) as $targetUrl) {
                try {
                    $response = Http::withoutVerifying()
                        ->withHeaders(['User-Agent' => 'Mozilla/5.0'])
                        ->timeout(5)
                        ->get($targetUrl);
                    $body = $response->body();
                    $rawType = strtolower(trim(explode(';', (string) $response->header('Content-Type'))[0]));
                    $prefix = strtolower(substr(ltrim($body), 0, 15));
                    $isHtml = str_contains($rawType, 'text/html')
                        || str_starts_with($prefix, '<!doctype')
                        || str_starts_with($prefix, '<html');

                    if ($response->successful() && strlen($body) > 0 && !$isHtml) {
                        $safeType = in_array($rawType, ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'], true)
                            ? $rawType
                            : 'image/jpeg';
                        return response($body, 200, [
                            'Content-Type' => $safeType,
                            'X-Content-Type-Options' => 'nosniff',
                            'Content-Disposition' => 'inline; filename="Laporan-WBS-'.$id.'.jpg"',
                            'Cache-Control' => 'private, max-age=86400',
                        ]);
                    }
                } catch (\Throwable $e) {
                    continue;
                }
            }
            return redirect($proxyUrl);
        }

        // File lokal tersimpan di public storage
        $rawPath = ltrim((string) $report->file_path, '/');
        if (Storage::disk('public')->exists($rawPath)) {
            return request()->boolean('download')
                ? Storage::disk('public')->download($rawPath)
                : response()->file(Storage::disk('public')->path($rawPath), [
                    'Cache-Control' => 'private, max-age=86400',
                ]);
        }

        $fallbackPath = public_path('storage/' . $rawPath);
        if (file_exists($fallbackPath)) {
            return request()->boolean('download')
                ? response()->download($fallbackPath)
                : response()->file($fallbackPath, [
                    'Cache-Control' => 'private, max-age=86400',
                ]);
        }

        return back()->with('error', 'File tidak ditemukan.');
    }

    public function updateStatus(Request $request, $id)
    {
        if (!$this->canManageWbs(Auth::user())) {
            abort(403, 'Anda tidak memiliki izin untuk mengubah status laporan WBS.');
        }

        $request->validate([
            'status' => 'required|in:belum proses,di proses,selesai'
        ]);

        $report = WbsReport::findOrFail($id);

        // Fallback: Ensure status column exists if migration wasn't run
        if (!\Illuminate\Support\Facades\Schema::hasColumn('wbs_reports', 'status')) {
            \Illuminate\Support\Facades\Schema::table('wbs_reports', function (\Illuminate\Database\Schema\Blueprint $table) {
                $table->string('status')->default('belum proses')->after('file_path');
            });
        }

        $report->update([
            'status' => $request->status
        ]);

        return redirect()->back()->with('success', 'Status laporan berhasil diperbarui.');
    }

    public function myReports(Request $request)
    {
        if (!\Illuminate\Support\Facades\Schema::hasTable('wbs_messages') || !\Illuminate\Support\Facades\Schema::hasColumn('wbs_reports', 'user_id')) {
            try {
                \Illuminate\Support\Facades\Artisan::call('migrate', ['--force' => true]);
            } catch (\Exception $e) {
                // Ignore error if it fails
            }
            // Auto-fix user_id manually just in case migrate failed
            try {
                if (!\Illuminate\Support\Facades\Schema::hasColumn('wbs_reports', 'user_id')) {
                    \Illuminate\Support\Facades\Schema::table('wbs_reports', function ($table) {
                        $table->unsignedBigInteger('user_id')->nullable();
                    });
                }
            } catch (\Exception $e) {}
        }

        $userId = $request->user()->id;
        $reports = WbsReport::with(['messages' => function ($query) {
            $query->orderBy('created_at', 'asc');
        }])->where('user_id', $userId)
          ->orderBy('created_at', 'desc')
          ->get();
          
        return Inertia::render('Wbs/MyReports', [
            'reports' => $reports
        ]);
    }

    public function storeMessage(Request $request, $id)
    {
        $request->validate([
            'message' => 'required|string'
        ]);

        $report = WbsReport::findOrFail($id);
        
        $user = $request->user();
        $isAdmin = $user && ($user->isSuperAdminUser() || $user->isAdminUser() || \App\Models\FeatureToggle::userHasFeature($user, 'Laporan WBS'));

        // If not admin, verify ownership
        if (!$isAdmin && $report->user_id !== $user->id) {
            abort(403, 'Unauthorized action.');
        }

        WbsMessage::create([
            'wbs_report_id' => $report->id,
            'user_id' => $user->id,
            'message' => $request->message,
            'is_admin' => $isAdmin
        ]);

        return back()->with('success', 'Pesan terkirim.');
    }
}
