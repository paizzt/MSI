import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router, Link } from '@inertiajs/react';
import { Users, CreditCard, Building, FileText, ClipboardList, Package, PackagePlus, Archive, X, LayoutDashboard, Camera, Briefcase, Search, FileSignature, CheckCircle, FileSpreadsheet, Box, Map, Truck, ShieldCheck, FileClock, Bell, User, Landmark, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useState, useEffect } from 'react';
import Modal from '@/Components/Modal';

const StatCard = ({ title, value, icon: Icon, onClick }) => {
    return (
        <div
            role={onClick ? 'button' : undefined}
            tabIndex={onClick ? 0 : undefined}
            onClick={onClick}
            onKeyDown={onClick ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onClick();
                }
            } : undefined}
            className={`group bg-white rounded-2xl p-4 sm:p-5 shadow-sm border border-slate-200 flex items-center gap-4 transition-colors ${onClick ? 'cursor-pointer hover:border-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600' : ''}`}
        >
            <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-slate-100 text-slate-700 border border-slate-200 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-colors shrink-0">
                <Icon className="w-6 h-6" />
            </div>

            <div className="overflow-hidden flex flex-col justify-center">
                {title && <p className="text-sm font-semibold text-gray-500 truncate">{title}</p>}
                <h3 className={`font-black text-gray-900 truncate tabular-nums ${typeof value === 'string' && value.length > 8 ? 'text-xl' : 'text-2xl'}`}>{value}</h3>
            </div>
        </div>
    );
};

export default function Dashboard({ auth, stats, isAdmin }) {
    const [activeModal, setActiveModal] = useState(null);

    // Auto-refresh stats every 60 seconds
    useEffect(() => {
        const interval = setInterval(() => {
            router.reload({ only: ['stats'], preserveScroll: true, preserveState: true });
        }, 60000);
        return () => clearInterval(interval);
    }, []);

    const hasStrictFeature = (featureName) => {
        if (!Array.isArray(auth?.active_feature_names)) return false;
        const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const target = norm(featureName);
        return auth.active_feature_names.some((f) => norm(f) === target);
    };

    const getWidgetConfig = (key) => {
        const configs = {
            'attendance': { title: 'Absen (Hari Ini)', value: stats.attendance_today, icon: Users, color: 'blue', action: () => setActiveModal('attendance') },
            'marketing': { title: 'Kunjungan Sales', value: stats.marketing_visits_today, icon: Building, color: 'blue', action: () => setActiveModal('marketing') },
            'uc': { title: 'Pengajuan UC (Pending)', value: stats.uc_pending, icon: CreditCard, color: 'emerald', action: () => setActiveModal('uc') },
            'bhp': { title: 'Pengajuan BHP (Pending)', value: stats.bhp_pending, icon: ClipboardList, color: 'orange', action: () => setActiveModal('bhp') },

            'Dashboard': { title: '', value: 'Dashboard', icon: LayoutDashboard, color: 'slate', action: () => router.visit(route('dashboard')) },
            'Ambil Absensi': { title: '', value: 'Ambil Absen', icon: Camera, color: 'blue', action: () => router.visit(route('absensi.index')) },
            'Izin/Sakit': { title: '', value: 'Izin/Sakit', icon: FileText, color: 'red', action: () => router.visit(route('absensi.pengajuan')) },
            'Form Marketing': { title: '', value: 'Form Sales', icon: Briefcase, color: 'blue', action: () => router.visit(route('marketing.index')) },
            'Rekap Marketing': { title: 'Rekap Sales (Hari Ini)', value: stats.marketing_visits_today || 0, icon: FileSpreadsheet, color: 'slate', action: () => router.visit(route('marketing.recap.index')) },
            'Rekapan': { title: '', value: 'Rekapan Marketing', icon: ClipboardList, color: 'emerald', action: () => router.visit(route('marketing.rekapan.index')) },
            'Rekapan Marketing': { title: '', value: 'Rekapan Marketing', icon: ClipboardList, color: 'emerald', action: () => router.visit(route('marketing.rekapan.index')) },
            'Cari Produk': { title: '', value: 'Cari Produk', icon: Search, color: 'slate', action: () => router.visit(route('marketing.products.index')) },
            'Form UC': { title: '', value: 'Form UC', icon: CreditCard, color: 'emerald', action: () => router.visit(route('requests.uc.index')) },
            'Riwayat UC': { title: '', value: 'Riwayat UC', icon: FileClock, color: 'emerald', action: () => router.visit(route('requests.uc.history')) },
            'Persetujuan UC': { title: '', value: 'Persetujuan UC', icon: CheckCircle, color: 'emerald', action: () => router.visit(route('requests.uc.approval.index')) },
            'Input BHP': { title: '', value: 'Input BHP', icon: ClipboardList, color: 'amber', action: () => router.visit(route('requests.bhp.index')) },
            'Rekap BHP': { title: '', value: 'Rekap BHP', icon: FileSpreadsheet, color: 'amber', action: () => router.visit(route('requests.bhp.recap.index')) },
            'Pengajuan Pembayaran': { title: '', value: 'Buat Tagihan', icon: FileSignature, color: 'red', action: () => router.visit(route('payment-requests.index')) },
            'Data Hutang': { title: '', value: 'Data Hutang', icon: FileText, color: 'red', action: () => router.visit(route('payables.index')) },
            'Data Piutang': { title: '', value: 'Data Piutang', icon: FileText, color: 'blue', action: () => router.visit(route('receivables.index')) },
            'Pemasukan': { title: '', value: 'Pemasukan', icon: ArrowDownLeft, color: 'emerald', action: () => router.visit(route('finance.incomes.index')) },
            'Pengeluaran': { title: '', value: 'Pengeluaran', icon: ArrowUpRight, color: 'red', action: () => router.visit(route('finance.expenses.index')) },
            'Persetujuan Pembayaran': { title: '', value: 'Persetujuan Tagihan', icon: CheckCircle, color: 'red', action: () => router.visit(route('payment-approvals.index')) },
            'Laporan Logistik': { title: '', value: 'Penjualan', icon: Archive, color: 'amber', action: () => router.visit(route('logistic-reports.index')) },
            'Penjualan': { title: '', value: 'Penjualan', icon: Archive, color: 'amber', action: () => router.visit(route('logistic-reports.index')) },
            'Barang Masuk': { title: '', value: 'Barang Masuk', icon: PackagePlus, color: 'emerald', action: () => router.visit(route('warehouse-stock-ins.index')) },
            'Surat Pesanan': { title: '', value: 'Surat Pesanan', icon: FileText, color: 'emerald', action: () => router.visit(route('purchase-orders.index')) },
            'Data Penyedia': { title: '', value: 'Data Penyedia', icon: Building, color: 'blue', action: () => router.visit(route('providers.index')) },
            'Data Produk': { title: '', value: 'Data Produk', icon: Package, color: 'slate', action: () => router.visit(route('products.index')) },
            'Kebutuhan Barang': { title: '', value: 'Kebutuhan Brg', icon: Box, color: 'amber', action: () => router.visit(route('item-requirements.index')) },
            'Data Outlet': { title: '', value: 'Data Outlet', icon: Building, color: 'slate', action: () => router.visit(route('outlets.index')) },
            'Pemetaan Outlet': { title: '', value: 'Pemetaan', icon: Map, color: 'slate', action: () => router.visit(route('outlet-mappings.index')) },
            'Data Armada': { title: '', value: 'Data Armada', icon: Truck, color: 'slate', action: () => router.visit(route('vehicles.index')) },
            'Data Perusahaan': { title: '', value: 'Perusahaan', icon: Building, color: 'slate', action: () => router.visit(route('company.index')) },
            'Data Pengguna': { title: '', value: 'Pengguna', icon: Users, color: 'blue', action: () => router.visit(route('users.index')) },
            'Manajemen Gaji': { title: '', value: 'Manajemen Gaji', icon: CreditCard, color: 'emerald', action: () => router.visit(route('salaries.index')) },
            'Slip Gaji': { title: '', value: 'Slip Gaji', icon: CreditCard, color: 'blue', action: () => router.visit(route('salaries.my-slip')) },
            'Lapor WBS': { title: '', value: 'Lapor WBS', icon: FileText, color: 'red', action: () => router.visit(route('wbs-reports.my-reports')) },
            'Laporan WBS': { title: '', value: 'Laporan WBS', icon: FileText, color: 'red', action: () => router.visit(route('wbs-reports.index')) },
            'Manajemen SOP': { title: '', value: 'SOP', icon: ShieldCheck, color: 'slate', action: () => router.visit(route('sops.index')) },
            'Rekap Absensi': { title: 'Rekap Absensi (Hari Ini)', value: stats.attendance_today || 0, icon: FileSpreadsheet, color: 'blue', action: () => router.visit(route('absensi.rekap')) },
            'Riwayat Perubahan': { title: '', value: 'Riwayat Log', icon: FileClock, color: 'slate', action: () => router.visit(route('system.activity-logs')) },
            'Notifikasi': { title: '', value: 'Notifikasi', icon: Bell, color: 'slate', action: () => router.visit(route('notifications.index')) },
            'Profil & Akun': { title: '', value: 'Profil Akun', icon: User, color: 'slate', action: () => router.visit(route('profile.edit')) },
            'Stok Gudang': { title: '', value: 'Stok Gudang', icon: Box, color: 'amber', action: () => router.visit(route('warehouse-stocks.index')) },
            'Penggunaan Kendaraan': { title: '', value: 'Penggunaan Kdrn', icon: Truck, color: 'slate', action: () => router.visit(route('vehicle-usages.index')) },
            'Dashboard Laporan': { title: '', value: 'Dash Laporan', icon: LayoutDashboard, color: 'emerald', action: () => router.visit(route('reports.index')) },
            'Data Laporan Tersinkronisasi': { title: '', value: 'Data Laporan', icon: FileSpreadsheet, color: 'emerald', action: () => router.visit(route('spreadsheet.index')) },
            'Pengajuan Direksi': hasStrictFeature('Pengajuan Direksi')
                ? { title: '', value: 'Pengajuan Direksi', icon: Landmark, color: 'blue', action: () => router.visit(route('direksi.pengajuan')) }
                : null,
            'Pengajuan + Histori': hasStrictFeature('Pengajuan Direksi')
                ? { title: '', value: 'Pengajuan Direksi', icon: Landmark, color: 'blue', action: () => router.visit(route('direksi.pengajuan')) }
                : null,
            'Purchase': hasStrictFeature('Purchase Direksi')
                ? { title: '', value: 'Purchase', icon: Landmark, color: 'blue', action: () => router.visit(route('direksi.purchase.index')) }
                : null,
            'Purchase Direksi': hasStrictFeature('Purchase Direksi')
                ? { title: '', value: 'Purchase', icon: Landmark, color: 'blue', action: () => router.visit(route('direksi.purchase.index')) }
                : null,
            'Marketing Support': hasStrictFeature('Marketing Support Direksi')
                ? { title: '', value: 'Marketing Support', icon: Landmark, color: 'blue', action: () => router.visit(route('direksi.marketing-support.index')) }
                : null,
            'Marketing Support Direksi': hasStrictFeature('Marketing Support Direksi')
                ? { title: '', value: 'Marketing Support', icon: Landmark, color: 'blue', action: () => router.visit(route('direksi.marketing-support.index')) }
                : null,
            'Riwayat Pengajuan': hasStrictFeature('Riwayat Pengajuan Direksi')
                ? { title: '', value: 'Riwayat Pengajuan', icon: Landmark, color: 'blue', action: () => router.visit(route('direksi.riwayat')) }
                : null,
            'Riwayat Pengajuan Direksi': hasStrictFeature('Riwayat Pengajuan Direksi')
                ? { title: '', value: 'Riwayat Pengajuan', icon: Landmark, color: 'blue', action: () => router.visit(route('direksi.riwayat')) }
                : null,
        };

        return configs[key];
    };

    const dashboardPrefs = auth.user?.preferences?.dashboard || ['attendance', 'marketing', 'uc', 'bhp'];

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={
                <div className="flex items-center justify-between">
                    <h2 className="font-bold text-2xl text-gray-800 leading-tight">Beranda</h2>
                </div>
            }
        >
            <Head title="Dashboard" />

            <div className="pb-6 pt-0 space-y-6">
                {/* Main Metrics (Today/Pending) */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
                    {dashboardPrefs.map((prefKey, idx) => {
                        const config = getWidgetConfig(prefKey);
                        if (!config) return null;
                        return (
                            <StatCard
                                key={idx}
                                title={config.title}
                                value={config.value}
                                icon={config.icon}
                                color={config.color}
                                onClick={config.action}
                            />
                        );
                    })}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Admin Specific Metrics */}
                    <div className="order-2 lg:order-1 lg:col-span-2">
                        {isAdmin && (
                            <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-sm border border-gray-200 h-full">
                                <div className="flex justify-between items-center mb-5 border-b border-gray-200 pb-4">
                                    <h3 className="font-bold text-lg text-gray-900 flex items-center gap-2">
                                        <Archive className="text-blue-600 w-5 h-5" />
                                        Total Data Sinkronisasi Spreadsheet
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 flex flex-col gap-1">
                                        <span className="text-gray-600 font-medium text-sm">Surat Pesanan</span>
                                        <span className="text-2xl font-black text-gray-900 tabular-nums">{stats.total_surat_pesanan}</span>
                                    </div>
                                    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 flex flex-col gap-1">
                                        <span className="text-gray-600 font-medium text-sm">Data Piutang</span>
                                        <span className="text-2xl font-black text-gray-900 tabular-nums">{stats.total_piutang}</span>
                                    </div>
                                    <div className="p-4 bg-gray-50 rounded-xl border border-gray-200 flex flex-col gap-1">
                                        <span className="text-gray-600 font-medium text-sm">Penjualan</span>
                                        <span className="text-2xl font-black text-gray-900 tabular-nums">{stats.total_logistik}</span>
                                    </div>
                                </div>
                            </div>
                        )}
                        {!isAdmin && (
                            <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200 h-full flex flex-col items-center justify-center text-center">
                                <div className="w-16 h-16 flex items-center justify-center rounded-2xl bg-slate-900 text-white mb-4">
                                    <Briefcase className="w-8 h-8" />
                                </div>
                                <h3 className="text-xl font-bold text-gray-900">Ringkasan Operasional Harian</h3>
                                <p className="text-sm text-gray-600 mt-1 max-w-md">
                                    Gunakan pintasan di atas untuk mencatat absensi, laporan sales, atau pengajuan operasional Anda.
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Greeting Card */}
                    <div className="order-1 lg:order-2 bg-[#0D281D] rounded-2xl p-5 sm:p-6 text-white shadow-sm border border-[#184432] flex flex-col justify-between">
                        <div>
                            <p className="text-xs font-semibold uppercase tracking-wider text-blue-100 mb-1">Selamat Datang</p>
                            <h2 className="text-2xl sm:text-3xl font-black mb-6 text-white">{auth.user.name}</h2>
                        </div>
                        <Link href={route('absensi.index')} className="w-full bg-blue-600 hover:bg-blue-700 text-center text-white font-bold py-3 rounded-xl transition-colors shadow-sm">
                            Buka Menu Absensi
                        </Link>
                    </div>
                </div>
            </div>

            {/* Modal for Details */}
            <Modal show={activeModal !== null} onClose={() => setActiveModal(null)} maxWidth="lg">
                <div className="p-4 sm:p-6">
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-xl font-bold text-gray-900">
                            {activeModal === 'attendance' && 'Daftar Absen (Hari Ini)'}
                            {activeModal === 'marketing' && 'Daftar Kunjungan Sales (Hari Ini)'}
                            {activeModal === 'uc' && 'Daftar Pengajuan UC (Pending)'}
                            {activeModal === 'bhp' && 'Daftar Pengajuan BHP (Pending)'}
                        </h2>
                        <button type="button" onClick={() => setActiveModal(null)} aria-label="Tutup" className="p-2 text-gray-500 hover:bg-gray-100 hover:text-gray-800 rounded-lg transition-colors">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="max-h-[60vh] overflow-y-auto pr-2 custom-scrollbar">
                        {activeModal === 'attendance' && (
                            <div className="space-y-3">
                                {stats.attendance_list?.length > 0 ? stats.attendance_list.map((item, idx) => (
                                    <div key={idx} className="p-4 bg-white rounded-xl border border-gray-200 flex justify-between items-center">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold shrink-0">
                                                {item.user?.name?.charAt(0)}
                                            </div>
                                            <div>
                                                <span className="font-bold text-gray-900 block">{item.user?.name}</span>
                                                <span className="text-xs text-gray-500">{new Date(item.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                            </div>
                                        </div>
                                        <span className="text-xs font-bold text-blue-700">{item.status || 'Hadir'}</span>
                                    </div>
                                )) : <div className="text-center text-gray-500 py-8 bg-gray-50 rounded-xl border border-dashed border-gray-300">Belum ada data hari ini.</div>}
                            </div>
                        )}

                        {activeModal === 'marketing' && (
                            <div className="space-y-3">
                                {stats.marketing_list?.length > 0 ? stats.marketing_list.map((item, idx) => (
                                    <div key={idx} className="p-4 bg-white rounded-xl border border-gray-200 flex flex-col gap-2">
                                        <div className="flex items-center gap-2">
                                            <Building className="w-4 h-4 text-blue-600" />
                                            <span className="font-bold text-gray-900">{item.pic_name || 'Kunjungan'}</span>
                                        </div>
                                        <div className="text-sm text-gray-600 flex items-center gap-2">
                                            <Users className="w-3.5 h-3.5 text-gray-500" /> {item.user?.name}
                                        </div>
                                    </div>
                                )) : <div className="text-center text-gray-500 py-8 bg-gray-50 rounded-xl border border-dashed border-gray-300">Belum ada data hari ini.</div>}
                            </div>
                        )}

                        {activeModal === 'uc' && (
                            <div className="space-y-3">
                                {stats.uc_list?.length > 0 ? stats.uc_list.map((item, idx) => {
                                    const itemsTotal = Array.isArray(item.items) && item.items.length > 0 ? item.items.reduce((sum, it) => sum + ((Number(it.quantity) || 0) * (Number(it.estimated_cost) || 0)), 0) : 0;
                                    const totalAmount = itemsTotal > 0 ? itemsTotal : (
                                        (Number(item.estimated_gas_cost) || 0) +
                                        (Number(item.estimated_meals_cost) || 0) +
                                        (Number(item.estimated_accommodation_cost) || 0) +
                                        (Number(item.flight_ticket_cost) || 0) +
                                        (Number(item.ship_ticket_cost) || 0)
                                    );
                                    return (
                                        <div key={idx} className="p-4 bg-white rounded-xl border border-gray-200 flex justify-between items-center">
                                            <div className="flex items-center gap-3">
                                                <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                                                    <CreditCard className="w-5 h-5" />
                                                </div>
                                                <div>
                                                    <span className="font-bold text-gray-900 block">{item.user?.name}</span>
                                                    <span className="text-xs text-gray-500">Menunggu Persetujuan</span>
                                                </div>
                                            </div>
                                            <span className="text-sm font-black text-gray-800 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200 tabular-nums">
                                                Rp {new Intl.NumberFormat('id-ID').format(totalAmount)}
                                            </span>
                                        </div>
                                    );
                                }) : <div className="text-center text-gray-500 py-8 bg-gray-50 rounded-xl border border-dashed border-gray-300">Tidak ada pengajuan pending.</div>}
                            </div>
                        )}

                        {activeModal === 'bhp' && (
                            <div className="space-y-3">
                                {stats.bhp_list?.length > 0 ? stats.bhp_list.map((item, idx) => (
                                    <div key={idx} className="p-4 bg-white rounded-xl border border-gray-200 flex justify-between items-center">
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 rounded-full bg-amber-600 text-white flex items-center justify-center shrink-0">
                                                <ClipboardList className="w-5 h-5" />
                                            </div>
                                            <div>
                                                <span className="font-bold text-gray-900 block">{item.user?.name}</span>
                                                <span className="text-xs text-gray-500">Menunggu Persetujuan</span>
                                            </div>
                                        </div>
                                        <span className="text-xs font-bold text-amber-700">
                                            {item.status}
                                        </span>
                                    </div>
                                )) : <div className="text-center text-gray-500 py-8 bg-gray-50 rounded-xl border border-dashed border-gray-300">Tidak ada pengajuan pending.</div>}
                            </div>
                        )}
                    </div>
                </div>
            </Modal>
        </AuthenticatedLayout>
    );
}
