import { Fragment, useState, useEffect } from 'react';
import { Link, usePage, router } from '@inertiajs/react';
import { Menu, Transition } from '@headlessui/react';
import ApplicationLogo from '@/Components/ApplicationLogo';
import {
    Menu as LucideMenu,
    X,
    Bell,
    ChevronDown,
    LogOut,
    LayoutDashboard,
    Settings,
    FileText,
    Camera,
    ChevronLeft,
    ChevronRight,
    Briefcase,
    Database,
    FileCheck,
    Truck,
    Wallet,
    BookOpen,
    Download,
    Landmark,
} from 'lucide-react';
import Swal from 'sweetalert2';
import axios from 'axios';

const SidebarItem = ({ item, sidebarCollapsed, setSidebarCollapsed }) => {
    const hasActiveChild = Boolean(item.children && item.children.some(c => c.active));
    const [isOpen, setIsOpen] = useState(item.active || hasActiveChild);

    useEffect(() => {
        if ((item.active || hasActiveChild) && !sidebarCollapsed) setIsOpen(true);
    }, [item.active, hasActiveChild, sidebarCollapsed]);

    if (!item.children) {
        return (
            <Link
                href={item.href}
                title={sidebarCollapsed ? item.name : ''}
                className={`flex items-center ${sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3.5'} py-2.5 rounded-xl transition-all duration-150 ${
                    item.active
                        ? 'bg-blue-600 text-white font-semibold shadow-sm'
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900 font-medium'
                }`}
            >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                {!sidebarCollapsed && <span className="whitespace-nowrap overflow-hidden text-sm truncate">{item.name}</span>}
            </Link>
        );
    }

    const activeChild = item.children.some(c => c.active);

    return (
        <div className="flex flex-col">
            <button
                type="button"
                onClick={() => {
                    if (sidebarCollapsed) setSidebarCollapsed(false);
                    setIsOpen(!isOpen);
                }}
                aria-expanded={isOpen && !sidebarCollapsed}
                title={sidebarCollapsed ? item.name : ''}
                className={`flex justify-between items-center ${sidebarCollapsed ? 'justify-center px-0' : 'px-3.5'} py-2.5 rounded-xl border transition-all duration-150 cursor-pointer ${
                    activeChild || item.active
                        ? 'bg-gray-100 text-blue-700 border-gray-300 font-semibold'
                        : isOpen && !sidebarCollapsed
                            ? 'bg-gray-100 text-gray-900 border-gray-200 font-semibold'
                            : 'bg-transparent text-gray-600 border-transparent hover:bg-gray-100 hover:text-gray-900 font-medium'
                }`}
            >
                <div className={`flex items-center min-w-0 ${sidebarCollapsed ? 'justify-center w-full' : 'gap-3'}`}>
                    <item.icon className={`w-5 h-5 flex-shrink-0 ${activeChild || item.active ? 'text-blue-600' : ''}`} />
                    {!sidebarCollapsed && <span className="whitespace-nowrap overflow-hidden text-sm truncate">{item.name}</span>}
                </div>
                {!sidebarCollapsed && (
                    <ChevronDown className={`w-4 h-4 shrink-0 transition-transform duration-200 ease-snappy ${isOpen ? 'rotate-180 text-blue-600' : 'text-gray-400'}`} />
                )}
            </button>
            
            <div className={`grid transition-[grid-template-rows,opacity] duration-200 ease-snappy ${isOpen && !sidebarCollapsed ? 'grid-rows-[1fr] opacity-100 mt-1.5' : 'grid-rows-[0fr] opacity-0'}`}>
                <div className="overflow-hidden">
                    <div className="flex flex-col gap-1 ml-6 pl-3 pr-1 py-1 border-l-2 border-gray-200">
                        {item.children.filter(c => c.show !== false).map(child => (
                            <Link
                                key={child.name}
                                href={child.href}
                                className={`px-3 py-2 text-sm rounded-lg transition-colors duration-150 ${
                                    child.active
                                        ? 'bg-blue-600 text-white font-semibold shadow-sm'
                                        : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 font-medium'
                                }`}
                            >
                                {child.name}
                            </Link>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default function Authenticated({ user, header, children }) {
    const [showingNavigationDropdown, setShowingNavigationDropdown] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [deferredPrompt, setDeferredPrompt] = useState(null);
    const [isInstallable, setIsInstallable] = useState(false);
    const { url } = usePage();
    const { auth, flash } = usePage().props;
    const notifications = auth?.notifications || [];
    const unreadCount = auth?.unread_count || 0;
    const currentUser = user || auth?.user;

    useEffect(() => {
        if (!showingNavigationDropdown) return;
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') setShowingNavigationDropdown(false);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [showingNavigationDropdown]);

    const hasFeature = (featureName) => {
        if (!auth?.active_feature_names) return true;
        const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const target = norm(featureName);
        return auth.active_feature_names.some(f => norm(f) === target);
    };

    const hasStrictFeature = (featureName) => {
        if (!Array.isArray(auth?.active_feature_names)) return false;
        const norm = (s) => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const target = norm(featureName);
        return auth.active_feature_names.some(f => norm(f) === target);
    };

    useEffect(() => {
        if (flash?.success) {
            Swal.fire({
                icon: 'success',
                title: 'Berhasil',
                text: flash.success,
                timer: 3000,
                showConfirmButton: false,
            });
        }
        if (flash?.error) {
            Swal.fire({
                icon: 'error',
                title: 'Gagal',
                text: flash.error,
            });
        }
    }, [flash?.success, flash?.error]);

    useEffect(() => {
        const handleBeforeInstallPrompt = (e) => {
            e.preventDefault();
            setDeferredPrompt(e);
            setIsInstallable(true);
        };

        const handleAppInstalled = () => {
            setIsInstallable(false);
            setDeferredPrompt(null);
        };

        window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
        window.addEventListener('appinstalled', handleAppInstalled);

        return () => {
            window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
            window.removeEventListener('appinstalled', handleAppInstalled);
        };
    }, []);

    const handleInstallClick = async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            setIsInstallable(false);
        }
        setDeferredPrompt(null);
    };

    const markAsRead = (id) => {
        router.post(route('notifications.markRead', id), {}, { preserveScroll: true, preserveState: true });
    };

    const markAllAsRead = () => {
        router.post(route('notifications.markAllRead'), {}, { preserveScroll: true, preserveState: true });
    };


    useEffect(() => {
        if ('serviceWorker' in navigator && 'PushManager' in window) {
            if ('Notification' in window && Notification.permission === 'denied') {
                return;
            }
            
            navigator.serviceWorker.ready.then(registration => {
                registration.pushManager.getSubscription().then(subscription => {
                    if (!subscription) {
                        subscribeUser(registration);
                    }
                });
            }).catch(() => {});
        }
    }, []);

    const subscribeUser = async (registration) => {
        try {
            const response = await axios.get(route('notifications.vapidPublicKey'));
            if (!response.data.publicKey) return;
            const applicationServerKey = urlB64ToUint8Array(response.data.publicKey);
            const subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: applicationServerKey
            });
            await axios.post(route('push.subscribe'), subscription);
        } catch {
            // Silently ignore push subscription failures (e.g., user dismissed prompt)
        }
    };

    const urlB64ToUint8Array = (base64String) => {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding).replace(/\-/g, '+').replace(/_/g, '/');
        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);
        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    };


    const handleLogout = (e) => {
        e.preventDefault();
        Swal.fire({
            icon: 'warning',
            title: 'Keluar Aplikasi?',
            text: "Apakah Anda yakin ingin mengakhiri sesi ini?",
            showCancelButton: true,
            confirmButtonText: 'Ya, Keluar',
            cancelButtonText: 'Batal',
        }).then((result) => {
            if (result.isConfirmed) {
                router.post(route('logout'));
            }
        });
    };

    const baseNavItems = [
        { name: 'Dashboard', href: route('dashboard'), icon: LayoutDashboard, active: url === '/dashboard', show: hasFeature('Dashboard') },
        { 
            name: 'Absensi', icon: Camera, 
            active: url.startsWith('/absensi') && !url.startsWith('/absensi/rekap'),
            children: [
                { name: 'Ambil Absensi', href: route('absensi.index'), active: url === '/absensi', show: hasFeature('Ambil Absensi') },
                { name: 'Izin/Sakit', href: route('absensi.pengajuan'), active: url.startsWith('/absensi/pengajuan'), show: hasFeature('Izin / Sakit') },
            ]
        },
        { 
            name: 'Marketing', icon: Briefcase, 
            active: url.startsWith('/marketing'),
            children: [
                { name: 'Form Marketing', href: route('marketing.index'), active: url === '/marketing', show: hasFeature('Form Marketing') },
                { name: 'Rekap Marketing', href: route('marketing.recap.index'), active: url.startsWith('/marketing/recap-all'), show: hasFeature('Rekap Marketing') },
                { name: 'Rekapan', href: route('marketing.rekapan.index'), active: url.startsWith('/marketing/rekapan'), show: hasFeature('Rekapan Marketing') },
                { name: 'Cari Produk', href: route('marketing.products.index'), active: url.startsWith('/marketing/products'), show: hasFeature('Cari Produk') },
            ]
        },
        {
            name: 'Pengajuan', icon: FileText,
            active: (url.startsWith('/requests') && !url.startsWith('/requests/uc-approval')) || url.startsWith('/payment-requests'),
            children: [
                { name: 'Form UC', href: route('requests.uc.index'), active: url.startsWith('/requests/uc') && !url.startsWith('/requests/uc-approval') && !url.startsWith('/requests/uc-history'), show: hasFeature('Menu Pengajuan UC') },
                { name: 'Riwayat UC', href: route('requests.uc.history'), active: url.startsWith('/requests/uc-history'), show: hasFeature('Riwayat UC') },
                { name: 'Input BHP', href: route('requests.bhp.index'), active: url.startsWith('/requests/bhp') && !url.startsWith('/requests/bhp-recap'), show: hasFeature('Menu Pengajuan BHP') },
                { name: 'Rekap BHP', href: route('requests.bhp.recap.index'), active: url.startsWith('/requests/bhp-recap'), show: hasFeature('Rekap BHP') },
                { name: 'Pengajuan Pembayaran', href: route('payment-requests.index'), active: url.startsWith('/payment-requests'), show: hasFeature('Menu Pengajuan Pembayaran') },
            ]
        },
        {
            name: 'Finance', icon: Wallet,
            active: url.startsWith('/payables') || url.startsWith('/receivables') || url.startsWith('/finance/pemasukan') || url.startsWith('/finance/pengeluaran') || url.startsWith('/payment-approvals') || url.startsWith('/requests/uc-approval'),
            children: [
                { name: 'Data Hutang', href: route('payables.index'), active: url.startsWith('/payables'), show: hasFeature('Data Hutang') },
                { name: 'Data Piutang', href: route('receivables.index'), active: url.startsWith('/receivables'), show: hasFeature('Data Piutang') },
                { name: 'Pemasukan', href: route('finance.incomes.index'), active: url.startsWith('/finance/pemasukan'), show: hasFeature('Pemasukan') },
                { name: 'Pengeluaran', href: route('finance.expenses.index'), active: url.startsWith('/finance/pengeluaran'), show: hasFeature('Pengeluaran') },
                { name: 'Persetujuan Pembayaran', href: route('payment-approvals.index'), active: url.startsWith('/payment-approvals'), show: hasFeature('Persetujuan Pembayaran') },
                { name: 'Persetujuan UC', href: route('requests.uc.approval.index'), active: url.startsWith('/requests/uc-approval'), show: hasFeature('Menu Persetujuan UC') },
            ]
        },
        {
            name: 'Direksi', icon: Landmark,
            active: url.startsWith('/direksi'),
            children: [
                {
                    name: 'Pengajuan Direksi',
                    href: route('direksi.pengajuan'),
                    active:
                        url.startsWith('/direksi') &&
                        !url.startsWith('/direksi/riwayat') &&
                        !url.startsWith('/direksi/purchase') &&
                        !url.startsWith('/direksi/marketing-support'),
                    show: hasStrictFeature('Pengajuan Direksi'),
                },
                {
                    name: 'Purchase',
                    href: route('direksi.purchase.index'),
                    active: url.startsWith('/direksi/purchase'),
                    show: hasStrictFeature('Purchase Direksi'),
                },
                {
                    name: 'Marketing Support',
                    href: route('direksi.marketing-support.index'),
                    active: url.startsWith('/direksi/marketing-support'),
                    show: hasStrictFeature('Marketing Support Direksi'),
                },
                {
                    name: 'Riwayat Pengajuan',
                    href: route('direksi.riwayat'),
                    active: url.startsWith('/direksi/riwayat'),
                    show: hasStrictFeature('Riwayat Pengajuan Direksi'),
                },
            ]
        },
        {
            name: 'Logistik', icon: Truck,
            active: url.startsWith('/logistic-reports') || url.startsWith('/warehouse-stock-ins') || url.startsWith('/purchase-orders') || url.startsWith('/providers') || url.startsWith('/products') || url.startsWith('/item-requirements') || url.startsWith('/outlets') || url.startsWith('/outlet-mappings') || url.startsWith('/warehouse-stocks'),
            children: [
                { name: 'Penjualan', href: route('logistic-reports.index'), active: url.startsWith('/logistic-reports'), show: hasFeature('Laporan Logistik') },
                { name: 'Barang Masuk', href: route('warehouse-stock-ins.index'), active: url.startsWith('/warehouse-stock-ins'), show: hasFeature('Barang Masuk') },
                { name: 'Stok Gudang', href: route('warehouse-stocks.index'), active: url.startsWith('/warehouse-stocks'), show: hasFeature('Stok Gudang') },
                { name: 'Surat Pesanan', href: route('purchase-orders.index'), active: url.startsWith('/purchase-orders'), show: hasFeature('Surat Pesanan') },
                { name: 'Data Penyedia', href: route('providers.index'), active: url.startsWith('/providers'), show: hasFeature('Data Penyedia') },
                { name: 'Data Produk', href: route('products.index'), active: url.startsWith('/products'), show: hasFeature('Data Produk') },
                { name: 'Kebutuhan Barang', href: route('item-requirements.index'), active: url.startsWith('/item-requirements'), show: hasFeature('Kebutuhan Barang') },
                { name: 'Data Outlet', href: route('outlets.index'), active: url.startsWith('/outlets'), show: hasFeature('Data Outlet') },
            ]
        },
        {
            name: 'Manajemen', icon: Database,
            active: url.startsWith('/vehicles') || url.startsWith('/vehicle-usages') || url.startsWith('/company') || url.startsWith('/users') || (url.startsWith('/salaries') && !url.startsWith('/salaries/my-slip')) || url.startsWith('/sops') || url.startsWith('/absensi/rekap') || (url.startsWith('/wbs-reports') && !url.startsWith('/wbs-reports/my-reports')),
            children: [
                { name: 'Laporan WBS', href: route('wbs-reports.index'), active: url === '/wbs-reports' || url.startsWith('/wbs-reports?'), show: hasFeature('Laporan WBS') },
                { name: 'Data Armada', href: route('vehicles.index'), active: url.startsWith('/vehicles') || url.startsWith('/vehicle-usages'), show: hasFeature('Data Armada') },
                { name: 'Data Perusahaan', href: route('company.index'), active: url.startsWith('/company'), show: hasFeature('Data Perusahaan') },
                { name: 'Data Pengguna', href: route('users.index'), active: url.startsWith('/users'), show: hasFeature('Data Pengguna') },
                { name: 'Manajemen Gaji', href: route('salaries.index'), active: url.startsWith('/salaries') && !url.startsWith('/salaries/my-slip'), show: hasFeature('Manajemen Gaji') },
                { name: 'Manajemen SOP', href: route('sops.index'), active: url.startsWith('/sops'), show: hasFeature('Manajemen SOP') },
                { name: 'Rekap Absensi', href: route('absensi.rekap'), active: url.startsWith('/absensi/rekap'), show: hasFeature('Rekap Absensi') },
            ]
        },
        {
            name: 'Sistem', icon: Settings,
            active: url.startsWith('/activity-logs') || url.startsWith('/settings') || url.startsWith('/profile') || url.startsWith('/salaries/my-slip') || url.startsWith('/slip-gaji') || url.startsWith('/wbs-reports/my-reports') || url === '/lapor-wbs' || url.startsWith('/mappings'),
            children: [
                { name: 'Slip Gaji', href: route('salaries.my-slip'), active: url.startsWith('/salaries/my-slip') || url.startsWith('/slip-gaji'), show: hasFeature('Slip Gaji') },
                { name: 'Pemetaan', href: route('mappings.index'), active: url.startsWith('/mappings'), show: hasFeature('Pemetaan Outlet') },
                { name: 'Lapor WBS', href: route('wbs-reports.my-reports'), active: url.startsWith('/wbs-reports/my-reports') || url === '/lapor-wbs', show: hasFeature('Riwayat Laporan Saya') || hasFeature('Lapor WBS') },
                { name: 'Riwayat Perubahan', href: route('system.activity-logs'), active: url.startsWith('/activity-logs'), show: hasFeature('Riwayat Perubahan') },
                { name: 'Notifikasi', href: route('notifications.index'), active: url.startsWith('/settings/notifications'), show: hasFeature('Notifikasi') },
                { name: 'Profil & Akun', href: route('profile.edit'), active: url.startsWith('/profile'), show: hasFeature('Profil & Akun') },
            ]
        },
        ...(hasFeature('Data Laporan Tersinkronisasi')
            ? [{
                name: 'Spreadsheet', icon: FileCheck,
                active: url.startsWith('/spreadsheet') || url.startsWith('/reports'),
                children: [
                    { name: 'Data Laporan Tersinkronisasi', href: route('spreadsheet.index'), active: url.startsWith('/spreadsheet'), show: hasFeature('Data Laporan Tersinkronisasi') },
                    { name: 'Dashboard Laporan', href: route('reports.index'), active: url.startsWith('/reports'), show: hasFeature('Dashboard Laporan') },
                ]
            }] 
            : hasFeature('Dashboard Laporan') ? [{
                name: 'Dashboard Laporan', href: route('reports.index'), icon: FileCheck,
                active: url.startsWith('/reports'),
                show: true
            }] : []
        )
    ];

    const navItems = baseNavItems.map(item => {
        if (item.children) {
            const visibleChildren = item.children.filter(child => child.show !== false);
            return {
                ...item,
                children: visibleChildren,
                show: visibleChildren.length > 0,
            };
        }
        return item;
    }).filter(item => item.show !== false);

    return (
        <div className="min-h-screen bg-gray-50 flex overflow-x-hidden w-full max-w-full">
            {/* Sidebar Desktop */}
            <aside className={`hidden lg:flex flex-col bg-white border-r border-gray-200 shadow-sm fixed h-full z-20 transition-[width] duration-300 ease-snappy ${sidebarCollapsed ? 'w-20' : 'w-64'}`}>
                <div className={`flex items-center justify-center h-28 border-b border-gray-100 mb-2 transition-[padding] duration-300 ${sidebarCollapsed ? 'p-3' : 'p-6'}`}>
                    <Link href={route('dashboard')} className={`relative flex items-center justify-center shrink-0 bg-white rounded-2xl shadow-sm border border-gray-200 hover:border-blue-300 transition-colors duration-200 group overflow-hidden ${sidebarCollapsed ? 'w-12 h-12 p-1.5' : 'w-full h-16 p-2'}`}>
                        {auth.user?.company?.logo ? (
                            <img 
                                src={`/storage/${auth.user.company.logo}`} 
                                alt={auth.user.company.name}
                                className={`relative z-10 h-full w-full object-contain transition-all duration-300 ${sidebarCollapsed ? 'scale-90' : 'px-2'}`} 
                            />
                        ) : (
                            <ApplicationLogo
                                compact={sidebarCollapsed}
                                className={`relative z-10 object-contain transition-all duration-300 ${sidebarCollapsed ? 'w-9 h-9' : 'w-full max-w-[168px] max-h-11 h-auto px-1'}`}
                            />
                        )}
                    </Link>
                </div>
                <div className="flex-1 px-4 py-4 space-y-1.5 overflow-y-auto">
                    {navItems.map((item) => (
                        <SidebarItem key={item.name} item={item} sidebarCollapsed={sidebarCollapsed} setSidebarCollapsed={setSidebarCollapsed} />
                    ))}
                </div>
                
                {/* Collapse Toggle Button */}
                <div className="p-4 border-t border-gray-100 flex justify-end">
                    <button 
                        type="button"
                        onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                        className={`p-2 rounded-xl text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition-colors duration-200 flex items-center justify-center ${sidebarCollapsed ? 'w-full' : ''}`}
                        title={sidebarCollapsed ? "Buka Sidebar" : "Tutup Sidebar"}
                        aria-label={sidebarCollapsed ? "Buka Sidebar" : "Tutup Sidebar"}
                    >
                        {sidebarCollapsed ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <div className={`flex-1 min-w-0 max-w-full overflow-x-hidden flex flex-col min-h-screen transition-[padding-left] duration-300 ease-snappy ${sidebarCollapsed ? 'lg:pl-20' : 'lg:pl-64'}`}>
                {/* Topbar */}
                <header className="bg-white sticky top-0 z-50 border-b border-gray-200 shadow-sm transition-all duration-300">
                    <div className="max-w-7xl mx-auto px-2 sm:px-6 lg:px-8">
                        <div className="flex justify-between h-16">
                            <div className="flex items-center lg:hidden">
                                <button
                                    type="button"
                                    onClick={() => setShowingNavigationDropdown(!showingNavigationDropdown)}
                                    aria-label={showingNavigationDropdown ? "Tutup Menu" : "Buka Menu"}
                                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 transition duration-150 ease-in-out"
                                >
                                    {showingNavigationDropdown ? <X className="w-6 h-6" /> : <LucideMenu className="w-6 h-6" />}
                                </button>
                                <Link href={route("dashboard")} className="ml-1.5 sm:ml-3 relative flex items-center justify-center bg-white rounded-xl shadow-sm border border-gray-200 px-2 py-1 h-9 sm:h-10 w-24 sm:w-28 shrink-0">
                                    {auth.user?.company?.logo ? (
                                        <img 
                                            src={`/storage/${auth.user.company.logo}`} 
                                            alt={auth.user.company.name}
                                            className="w-full h-full object-contain" 
                                        />
                                    ) : (
                                        <ApplicationLogo className="w-full h-full object-contain" />
                                    )}
                                </Link>
                            </div>

                            {header && (
                                <div className="hidden md:flex items-center flex-1 px-4 lg:px-6">
                                    {header}
                                </div>
                            )}

                            <div className="flex items-center ml-auto gap-1.5 sm:gap-4 shrink-0">
                                {isInstallable && (
                                    <button
                                        onClick={handleInstallClick}
                                        className="md:hidden relative p-1.5 sm:p-2 text-gray-500 hover:text-blue-600 transition-colors rounded-full hover:bg-blue-50 focus:outline-none"
                                        title="Install Aplikasi"
                                    >
                                        <Download className="w-5 h-5" />
                                    </button>
                                )}
                                <Link
                                    href={route('sops.index')}
                                    className="hidden md:block relative p-2 text-gray-500 hover:text-blue-600 transition-colors rounded-full hover:bg-blue-50 focus:outline-none"
                                    title="Lihat SOP"
                                >
                                    <BookOpen className="w-5 h-5" />
                                </Link>

                                <Menu as="div" className="relative">
                                    {({ open }) => (
                                        <>
                                            <Menu.Button
                                                className={`relative p-1.5 sm:p-2 transition-colors rounded-xl focus:outline-none ${
                                                    open
                                                        ? 'bg-gray-100 text-blue-700'
                                                        : 'text-gray-500 hover:text-blue-600 hover:bg-blue-50'
                                                }`}
                                            >
                                                <Bell className="w-5 h-5" />
                                                {unreadCount > 0 && (
                                                    <span className="absolute top-1.5 right-1.5 flex h-2.5 w-2.5 items-center justify-center rounded-full bg-red-500 border-2 border-white text-[10px] text-white font-bold">
                                                    </span>
                                                )}
                                            </Menu.Button>
                                            <Transition
                                                as={Fragment}
                                                enter="transition ease-snappy duration-150"
                                                enterFrom="opacity-0 -translate-y-1 scale-[0.98]"
                                                enterTo="opacity-100 translate-y-0 scale-100"
                                                leave="transition ease-in duration-100"
                                                leaveFrom="opacity-100 translate-y-0 scale-100"
                                                leaveTo="opacity-0 -translate-y-1 scale-[0.98]"
                                            >
                                                <Menu.Items className="absolute -right-14 sm:right-0 z-[80] mt-2 w-[290px] sm:w-80 origin-top-right rounded-2xl bg-white shadow-xl border border-gray-200 focus:outline-none overflow-hidden">
                                                    <div className="px-4 py-3 border-b border-gray-200 flex justify-between items-center bg-gray-50">
                                                        <h3 className="text-sm font-bold text-gray-900">Notifikasi ({unreadCount})</h3>
                                                        {unreadCount > 0 && (
                                                            <button onClick={markAllAsRead} className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline">
                                                                Tandai Semua Dibaca
                                                            </button>
                                                        )}
                                                    </div>
                                                    <div className="max-h-96 overflow-y-auto custom-scrollbar divide-y divide-gray-100">
                                                        {notifications.length === 0 ? (
                                                            <div className="p-6 text-center text-sm text-gray-500 bg-white">
                                                                Tidak ada notifikasi baru.
                                                            </div>
                                                        ) : (
                                                            notifications.map((notif) => (
                                                                <Menu.Item key={notif.id}>
                                                                    {({ active }) => (
                                                                        <button
                                                                            onClick={() => markAsRead(notif.id)}
                                                                            className={`${active ? 'bg-gray-100' : 'bg-white'} flex w-full flex-col gap-1 px-4 py-3.5 text-left transition-colors`}
                                                                        >
                                                                            <div className="flex items-center gap-2">
                                                                                <div className="w-2 h-2 rounded-full bg-blue-600 flex-shrink-0"></div>
                                                                                <span className="text-sm font-bold text-gray-900">{notif.data?.title || 'Pemberitahuan'}</span>
                                                                            </div>
                                                                            <p className="text-xs text-gray-600 ml-4">{notif.data?.message || ''}</p>
                                                                            <span className="text-[11px] text-gray-500 ml-4 mt-0.5">Baru saja</span>
                                                                        </button>
                                                                    )}
                                                                </Menu.Item>
                                                            ))
                                                        )}
                                                    </div>
                                                </Menu.Items>
                                            </Transition>
                                        </>
                                    )}
                                </Menu>
                                
                                <div className="h-6 sm:h-8 w-px bg-gray-200 mx-1 sm:mx-2"></div>

                                <div className="flex items-center gap-1.5 sm:gap-3">
                                    <Link
                                        href={route('profile.edit')}
                                        title="Profil & Akun"
                                        aria-label="Buka Profil & Akun"
                                        className="flex items-center gap-1.5 sm:gap-3 rounded-xl px-1.5 py-1 hover:bg-gray-100 transition-colors cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                                    >
                                        <div className="text-right hidden md:block">
                                            <p className="text-sm font-semibold text-gray-700 group-hover:text-blue-600 transition-colors">{currentUser?.name || 'Pengguna'}</p>
                                            <p className="text-xs text-gray-500">{currentUser?.roles?.length > 0 ? currentUser.roles[0].name : 'Pengguna'}</p>
                                        </div>
                                        <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-900 text-white flex items-center justify-center border-2 border-white shadow-sm font-bold text-xs sm:text-base shrink-0 group-hover:bg-blue-600 transition-colors">
                                            {(currentUser?.name || 'U').charAt(0).toUpperCase()}
                                        </div>
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={handleLogout}
                                        aria-label="Keluar"
                                        className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-2 flex items-center justify-center text-gray-500 hover:text-red-600 transition-colors rounded-lg hover:bg-red-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 shrink-0"
                                        title="Keluar"
                                    >
                                        <LogOut className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </header>

                {/* Mobile Menu */}
                <div
                    aria-hidden={!showingNavigationDropdown}
                    className={`lg:hidden fixed inset-0 z-[60] transition-opacity duration-200 ease-snappy ${
                        showingNavigationDropdown ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
                    }`}
                >
                    <div
                        className="absolute inset-0 bg-gray-900/50 backdrop-blur-sm"
                        onClick={() => setShowingNavigationDropdown(false)}
                    />
                    <aside
                        className={`absolute left-0 top-0 bottom-0 w-64 bg-white shadow-xl flex flex-col transform transition-transform duration-300 ease-snappy ${
                            showingNavigationDropdown ? 'translate-x-0' : '-translate-x-full'
                        }`}
                    >
                        <div className="p-6 flex items-center border-b border-gray-200 relative h-24">
                            <div className="flex-1 flex justify-center w-full px-2">
                                <Link href={route("dashboard")} className="relative flex items-center justify-center bg-white rounded-2xl shadow-sm border border-gray-200 p-2 h-16 w-full max-w-[200px]">
                                    {auth.user?.company?.logo ? (
                                        <img 
                                            src={`/storage/${auth.user.company.logo}`} 
                                            alt={auth.user.company.name}
                                            className="w-full h-full object-contain px-2" 
                                        />
                                    ) : (
                                        <ApplicationLogo className="w-full max-w-[160px] max-h-11 h-auto object-contain px-1" />
                                    )}
                                </Link>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowingNavigationDropdown(false)}
                                aria-label="Tutup Menu"
                                className="absolute right-4 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
                            {navItems.map((item) => (
                                <SidebarItem key={item.name} item={item} sidebarCollapsed={false} setSidebarCollapsed={() => {}} />
                            ))}
                        </div>
                    </aside>
                </div>

                {header && (
                    <div className="md:hidden bg-white border-b border-gray-200 transition-all duration-300">
                        <div className="max-w-7xl mx-auto py-4 px-4 sm:px-6 lg:px-8">
                            {header}
                        </div>
                    </div>
                )}

                <main className="flex-1 min-w-0 max-w-full overflow-x-hidden px-4 sm:px-6 lg:px-8 pt-2 sm:pt-4 lg:pt-4 pb-24 lg:pb-8">
                    <div key={url.split('?')[0]} className="max-w-7xl mx-auto animate-page-enter">
                        {children}
                    </div>
                </main>
            </div>
            
            {/* Bottom Navigation for Mobile */}
            <div className="lg:hidden fixed bottom-0 left-0 right-0 w-full max-w-full bg-white border-t border-gray-200 pb-safe z-50 flex justify-around p-1.5 shadow-sm">
                {(() => {
                    const allItems = [];
                    baseNavItems.forEach(parent => {
                        if (parent.children) {
                            parent.children.forEach(child => {
                                allItems.push({
                                    id: child.name, // Using name as ID
                                    name: child.name,
                                    href: child.href,
                                    icon: child.icon || parent.icon, // Fallback to parent icon if child has none
                                    active: child.active,
                                    show: child.show
                                });
                            });
                        } else {
                            allItems.push({
                                id: parent.name,
                                name: parent.name,
                                href: parent.href,
                                icon: parent.icon,
                                active: parent.active,
                                show: parent.show
                            });
                        }
                    });
                    
                    const defaultPrefs = ['Dashboard', 'Ambil Absensi', 'Form Marketing', 'Izin/Sakit'];
                    const rawPrefs = Array.isArray(auth.user?.preferences?.bottom_nav)
                        ? auth.user.preferences.bottom_nav
                        : defaultPrefs;
                    // Migrate old keys if they were saved previously
                    const keyMap = {
                        'dashboard': 'Dashboard',
                        'absensi': 'Ambil Absensi',
                        'marketing': 'Form Marketing',
                        'izin': 'Izin/Sakit',
                        'Pemetaan Outlet': 'Pemetaan',
                        'Pengajuan + Histori': 'Pengajuan Direksi',
                        'Purchase Direksi': 'Purchase',
                        'Marketing Support Direksi': 'Marketing Support',
                        'Riwayat Pengajuan Direksi': 'Riwayat Pengajuan',
                        'Laporan Logistik': 'Penjualan',
                        'Rekapan Marketing': 'Rekapan',
                    };
                    const prefs = rawPrefs.map(p => keyMap[p] || p);
                    
                    return allItems.filter(item => {
                        return item.show && prefs.includes(item.id);
                    }).slice(0, 4).map((item) => (
                        <Link key={item.name} href={item.href} className={`flex flex-col items-center justify-center min-h-[44px] py-1.5 px-1 rounded-xl transition-colors ${item.active ? 'text-white bg-blue-600 font-semibold' : 'text-gray-500 hover:text-gray-800'} w-1/4`}>
                            <item.icon className="w-5 h-5 mb-1 flex-shrink-0" />
                            <span className="text-[11px] font-medium text-center leading-tight line-clamp-1">{item.name}</span>
                        </Link>
                    ));
                })()}
            </div>

        </div>
    );
}
