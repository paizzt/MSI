<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use App\Models\Attendance;
use App\Models\MarketingDailyReport;
use App\Models\UcRequest;
use App\Models\BhpRequest;
use App\Models\SyncPesananData;
use App\Models\SyncPiutangData;
use App\Models\SyncLogistikData;
use Carbon\Carbon;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

class DashboardController extends Controller
{
    /**
     * Check whether a Marketing user has already checked in today and has access to Rekapan Marketing.
     */
    public static function shouldOpenMarketingRekapan($user): bool
    {
        if (!$user || $user->isSuperAdminUser()) {
            return false;
        }
        if (!method_exists($user, 'hasMarketingRole') || !$user->hasMarketingRole()) {
            return false;
        }
        if (!Route::has('marketing.rekapan.index')) {
            return false;
        }
        if (!\App\Models\FeatureToggle::userHasFeature($user, 'Rekapan Marketing')) {
            return false;
        }

        return Attendance::where('user_id', $user->id)
            ->whereDate('date', Carbon::today())
            ->whereNotNull('check_in_time')
            ->exists();
    }

    /**
     * Resolve the default landing route for a user.
     * - Marketing users who already checked in today go straight to Rekapan Marketing.
     * - Otherwise, when the Dashboard toggle is disabled, send the user straight to Absensi first
     *   (falling back to other enabled menus only if Absensi is also disabled).
     */
    public static function resolveHomeRoute($user, bool $checkMarketingAttendance = true): string
    {
        if ($checkMarketingAttendance && self::shouldOpenMarketingRekapan($user)) {
            return 'marketing.rekapan.index';
        }

        if (!$user || $user->isSuperAdminUser() || \App\Models\FeatureToggle::userHasFeature($user, 'Dashboard')) {
            return 'dashboard';
        }

        $candidates = [
            ['feature' => 'Ambil Absensi', 'route' => 'absensi.index'],
            ['feature' => 'Izin / Sakit', 'route' => 'absensi.pengajuan'],
            ['feature' => 'Rekap Absensi', 'route' => 'absensi.rekap'],
            ['feature' => 'Form Marketing', 'route' => 'marketing.index'],
            ['feature' => 'Rekapan Marketing', 'route' => 'marketing.rekapan.index'],
            ['feature' => 'Laporan Logistik', 'route' => 'logistic-reports.index'],
            ['feature' => 'Dashboard Laporan', 'route' => 'reports.index'],
            ['feature' => 'Pengajuan Direksi', 'route' => 'direksi.pengajuan'],
            ['feature' => 'Riwayat Pengajuan Direksi', 'route' => 'direksi.riwayat'],
            ['feature' => 'Purchase Direksi', 'route' => 'direksi.purchase'],
            ['feature' => 'Marketing Support Direksi', 'route' => 'direksi.marketing-support'],
        ];

        foreach ($candidates as $candidate) {
            if (
                Route::has($candidate['route'])
                && \App\Models\FeatureToggle::userHasFeature($user, $candidate['feature'])
            ) {
                return $candidate['route'];
            }
        }

        return 'profile.edit';
    }

    public function index()
    {
        $user = Auth::user();
        if ($user && !$user->isSuperAdminUser() && !\App\Models\FeatureToggle::userHasFeature($user, 'Dashboard')) {
            $targetRoute = self::resolveHomeRoute($user);
            if ($targetRoute !== 'dashboard') {
                $redirect = redirect()->route($targetRoute);
                if (session()->has('error')) {
                    $redirect->with('error', session('error'));
                }
                if (session()->has('success')) {
                    $redirect->with('success', session('success'));
                }
                return $redirect;
            }
        }

        $today = Carbon::today();
        
        $isAdmin = $user->isAdminUser();

        // Base Queries
        $attendanceQuery = Attendance::whereDate('date', $today);
        $marketingQuery = MarketingDailyReport::whereDate('visit_date', $today);
        $ucQuery = UcRequest::whereIn('status', ['Menunggu', 'Pending']);
        $bhpQuery = BhpRequest::whereIn('status', ['Menunggu', 'Pending']);
        
        if (!$isAdmin) {
            $marketingQuery->where('user_id', $user->id);
            $ucQuery->where('user_id', $user->id);
            $bhpQuery->where('user_id', $user->id);
            $attendanceQuery->where('user_id', $user->id);
        }

        $scopeTag = $isAdmin ? 'admin' : 'user';
        $cacheKey = "dashboard_stats_{$scopeTag}_{$user->id}_" . $today->format('Y_m_d');
        
        $stats = \Illuminate\Support\Facades\Cache::remember($cacheKey, 600, function () use ($attendanceQuery, $marketingQuery, $ucQuery, $bhpQuery, $isAdmin) {
            $attendanceList = $attendanceQuery->with('user:id,name')->get();
            $marketingList = $marketingQuery->with('user:id,name')->get();
            $ucList = $ucQuery->with(['user:id,name', 'items'])->get();
            $bhpList = $bhpQuery->with('user:id,name')->get();

            $data = [
                'attendance_today' => $attendanceList->count(),
                'marketing_visits_today' => $marketingList->count(),
                'uc_pending' => $ucList->count(),
                'bhp_pending' => $bhpList->count(),
                'attendance_list' => $attendanceList,
                'marketing_list' => $marketingList,
                'uc_list' => $ucList,
                'bhp_list' => $bhpList,
            ];

            if ($isAdmin) {
                $data['total_surat_pesanan'] = SyncPesananData::count();
                $data['total_piutang'] = SyncPiutangData::count();
                $data['total_logistik'] = SyncLogistikData::count();
                $data['total_hutang'] = \App\Models\SyncHutangData::count();
            } else {
                $data['total_surat_pesanan'] = 0;
                $data['total_piutang'] = 0;
                $data['total_logistik'] = 0;
                $data['total_hutang'] = 0;
            }
            
            return $data;
        });

        return Inertia::render('Dashboard', [
            'stats' => $stats,
            'isAdmin' => $isAdmin
        ]);
    }
}
