import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ExportDropdown from '@/Components/ExportDropdown';
import { Head, useForm, usePage, Link } from '@inertiajs/react';
import {
    Target,
    Building2,
    MapPin,
    Download,
    X,
    Calendar,
    Clock,
    Camera,
    Upload,
    Copy,
    Search,
    CheckCircle2,
    FileText,
    RotateCcw,
    ArrowUpRight,
    ClipboardList,
    Briefcase,
    User as UserIcon,
} from 'lucide-react';
import Swal from 'sweetalert2';
import axios from 'axios';
import { useEffect, useMemo, useRef, useState } from 'react';
import CustomSelect from '@/Components/CustomSelect';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import CustomDatePicker from '@/Components/CustomDatePicker';
import CustomMonthPicker from '@/Components/CustomMonthPicker';
import CurrencyInput from '@/Components/CurrencyInput';
import SignaturePad from '@/Components/SignaturePad';
import Modal from '@/Components/Modal';
import OutletSuggestInput, {
    mapMasterTypeToMarketingLabel,
} from '@/Components/OutletSuggestInput';
import { compressImageFile } from '@/Utils/imageUpload';

const getLocalToday = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const getLocalTime = () => {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

const OUTLET_TYPE_OPTIONS = [
    { value: '', label: 'Pilih jenis outlet' },
    { value: 'RS (Rumah Sakit)', label: 'RS (Rumah Sakit)' },
    { value: 'Dinas Kesehatan (DINKES)', label: 'Dinas Kesehatan (DINKES)' },
    { value: 'Klinik', label: 'Klinik' },
    { value: 'Apotek', label: 'Apotek' },
    { value: 'Lainnya', label: 'Lainnya' },
];

export default function Index({
    auth,
    outlets = [],
    reports = [],
    target,
    allTargets = [],
    realization = { visits: 0, transactions: 0 },
    spreadsheet,
    isAdminMarketing,
    sales_users = [],
}) {
    const user = usePage().props.auth.user;
    const { flash } = usePage().props;

    const { data, setData, post, processing, errors, reset, clearErrors, transform } = useForm({
        activity_type: 'Kunjungan',
        visit_date: getLocalToday(),
        visit_time: getLocalTime(),
        outlet_type: '',
        outlet_name: '',
        outlet_id: '',
        pic_phone: '',
        pic_position: '',
        pic_name: '',
        outlet_status: 'Prospek Lama',
        visit_type: 'Kunjungan Awal',
        result_category: 'kunjungan_rutin',
        estimated_value: '',
        target_po_date: '',
        po_status: 'prospek',
        interested_products: '',
        billing_amount: '',
        promise_pay_date: '',
        payment_status: 'menunggu',
        follow_up_date: '',
        follow_up_plan: '',
        follow_up_status: 'terjadwal',
        issue_type: 'Tidak Ada Kendala',
        competitor_notes: '',
        visit_result: '',
        signature: '',
        photos: null,
    });

    const [activeTab, setActiveTab] = useState('laporan');
    const [outletSearch, setOutletSearch] = useState('');
    const [reportSearch, setReportSearch] = useState('');
    const [expandedTypes, setExpandedTypes] = useState([]);
    const [selectedTarget, setSelectedTarget] = useState(null);
    const [isCompressingPhoto, setIsCompressingPhoto] = useState(false);
    const [selectedPhotoName, setSelectedPhotoName] = useState('');
    const [photoPreviewUrl, setPhotoPreviewUrl] = useState('');
    const [signatureResetKey, setSignatureResetKey] = useState(0);
    const photoInputRef = useRef(null);

    const currentTargetDate = new Date();
    const currentTargetYear = currentTargetDate.getFullYear();
    const currentTargetMonth = String(currentTargetDate.getMonth() + 1).padStart(2, '0');
    const initialTargetStartDate = `${currentTargetYear}-${currentTargetMonth}-01`;
    const initialTargetLastDay = new Date(currentTargetYear, currentTargetDate.getMonth() + 1, 0).getDate();
    const initialTargetEndDate = `${currentTargetYear}-${currentTargetMonth}-${String(initialTargetLastDay).padStart(2, '0')}`;

    const {
        data: targetData,
        setData: setTargetData,
        post: postTarget,
        processing: targetProcessing,
        errors: targetErrors,
        reset: resetTarget,
    } = useForm({
        user_id: isAdminMarketing ? '' : user.id,
        start_date: initialTargetStartDate,
        end_date: initialTargetEndDate,
        target_outlets: [],
        custom_outlet: '',
    });

    const [isCopyingLastTarget, setIsCopyingLastTarget] = useState(false);

    useEffect(() => {
        return () => {
            if (photoPreviewUrl) {
                URL.revokeObjectURL(photoPreviewUrl);
            }
        };
    }, [photoPreviewUrl]);

    const clearPhotoSelection = () => {
        if (photoPreviewUrl) {
            URL.revokeObjectURL(photoPreviewUrl);
        }
        setPhotoPreviewUrl('');
        setSelectedPhotoName('');
        setData('photos', null);
        if (photoInputRef.current) {
            photoInputRef.current.value = '';
        }
    };

    const handleResetForm = () => {
        reset();
        clearErrors();
        setData((prev) => ({
            ...prev,
            visit_date: getLocalToday(),
            visit_time: getLocalTime(),
        }));
        clearPhotoSelection();
        setSignatureResetKey((prev) => prev + 1);
    };

    const handleSelectMasterOutlet = (outlet) => {
        if (!outlet) return;
        const mappedType = mapMasterTypeToMarketingLabel(outlet.type);
        setData((prev) => {
            const switchedLinkedOutlet = Boolean(prev.outlet_id) && String(prev.outlet_id) !== String(outlet.id);
            return {
                ...prev,
                outlet_id: outlet.id,
                outlet_name: outlet.name || '',
                outlet_type: mappedType || (switchedLinkedOutlet ? '' : prev.outlet_type),
                pic_name: outlet.pic_name || (switchedLinkedOutlet ? '' : prev.pic_name),
                pic_phone: outlet.phone || (switchedLinkedOutlet ? '' : prev.pic_phone),
                pic_position: outlet.pic_position || (switchedLinkedOutlet ? '' : prev.pic_position),
            };
        });
    };

    const handleOutletTextChange = (nextText) => {
        setData((prev) => ({
            ...prev,
            outlet_name: nextText,
            outlet_id: '',
        }));
    };

    const handleClearOutlet = () => {
        setData((prev) => ({
            ...prev,
            outlet_id: '',
            outlet_name: '',
        }));
    };

    const copyLastTarget = async () => {
        const userId = targetData.user_id || user.id;
        if (!userId) {
            Swal.fire({
                title: 'Pilih Sales',
                text: 'Silakan pilih nama sales terlebih dahulu.',
                icon: 'warning',
                confirmButtonColor: '#1F6E43',
            });
            return;
        }

        try {
            setIsCopyingLastTarget(true);
            const response = await axios.get(route('marketing.target.last', { user_id: userId }));
            if (response.data && response.data.target_outlets) {
                let lastOutlets = response.data.target_outlets;
                if (typeof lastOutlets === 'string') {
                    try {
                        lastOutlets = JSON.parse(lastOutlets);
                    } catch (e) {
                        lastOutlets = [];
                    }
                }

                const parsedOutlets = Array.isArray(lastOutlets)
                    ? lastOutlets.map((id) => (/^\d+$/.test(String(id).trim()) ? parseInt(id, 10) : String(id)))
                    : [];

                if (parsedOutlets.length > 0) {
                    setTargetData('target_outlets', parsedOutlets);
                    Swal.fire({
                        title: 'Berhasil Disalin',
                        text: `Berhasil menyalin ${parsedOutlets.length} outlet dari target sebelumnya.`,
                        icon: 'success',
                        showConfirmButton: false,
                        timer: 1800,
                    });
                } else {
                    Swal.fire({
                        title: 'Info',
                        text: 'Target sebelumnya tidak memiliki outlet yang dipilih.',
                        icon: 'info',
                        confirmButtonColor: '#1F6E43',
                    });
                }
            } else {
                Swal.fire({
                    title: 'Tidak Ada Target',
                    text: 'Tidak ditemukan data target pada bulan sebelumnya.',
                    icon: 'info',
                    confirmButtonColor: '#1F6E43',
                });
            }
        } catch (error) {
            console.error('Error fetching last target:', error);
            Swal.fire({
                title: 'Gagal',
                text: 'Gagal mengambil target bulan lalu.',
                icon: 'error',
                confirmButtonColor: '#9c1a1c',
            });
        } finally {
            setIsCopyingLastTarget(false);
        }
    };

    const handleOutletToggle = (outletId) => {
        let currentOutlets = [...targetData.target_outlets];
        if (currentOutlets.includes(outletId)) {
            currentOutlets = currentOutlets.filter((id) => id !== outletId);
        } else {
            currentOutlets.push(outletId);
        }
        setTargetData('target_outlets', currentOutlets);
    };

    const submitTarget = (e) => {
        e.preventDefault();
        postTarget(route('marketing.target.store'), {
            preserveScroll: true,
            onSuccess: () => resetTarget('target_outlets'),
        });
    };

    const groupedOutlets = useMemo(() => {
        const searchLower = outletSearch.trim().toLowerCase();
        return (outlets || [])
            .filter((outlet) => {
                if (!searchLower) return true;
                const city = outlet.marketing_area?.name || outlet.city || '';
                return (
                    (outlet.name && outlet.name.toLowerCase().includes(searchLower)) ||
                    city.toLowerCase().includes(searchLower)
                );
            })
            .reduce((acc, outlet) => {
                const type = outlet.type || 'Lainnya';
                if (!acc[type]) acc[type] = [];
                acc[type].push(outlet);
                return acc;
            }, {});
    }, [outlets, outletSearch]);

    const filteredReports = useMemo(() => {
        const q = reportSearch.trim().toLowerCase();
        if (!q) return reports || [];
        return (reports || []).filter((r) => {
            const haystack = [
                r.outlet?.name,
                r.pic_name,
                r.activity_type,
                r.visit_type,
                r.issue_type,
                r.visit_result,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(q);
        });
    }, [reports, reportSearch]);

    useEffect(() => {
        if (flash?.success) {
            Swal.fire({
                title: 'Berhasil',
                text: flash.success,
                icon: 'success',
                confirmButtonColor: '#1F6E43',
            });
            reset();
            setData((prev) => ({
                ...prev,
                visit_date: getLocalToday(),
                visit_time: getLocalTime(),
            }));
            clearPhotoSelection();
            setSignatureResetKey((prev) => prev + 1);
        } else if (flash?.error) {
            Swal.fire({
                title: 'Gagal',
                text: flash.error,
                icon: 'error',
                confirmButtonColor: '#9c1a1c',
            });
        }
    }, [flash]);

    const submit = (e) => {
        e.preventDefault();
        if (isCompressingPhoto) return;

        transform((formData) => {
            const newData = { ...formData };
            if (newData.signature && typeof newData.signature === 'string' && newData.signature.startsWith('data:image')) {
                try {
                    const arr = newData.signature.split(',');
                    const mime = arr[0].match(/:(.*?);/)[1];
                    const bstr = atob(arr[1]);
                    let n = bstr.length;
                    const u8arr = new Uint8Array(n);
                    while (n--) {
                        u8arr[n] = bstr.charCodeAt(n);
                    }
                    newData.signature = new File([u8arr], 'signature.png', { type: mime });
                } catch (err) {
                    console.error('Signature conversion error', err);
                }
            }
            return newData;
        });

        post(route('marketing.report.store'), {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    const handlePhotoChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) {
            clearPhotoSelection();
            return;
        }

        const isKnownImage = Boolean(
            file.type?.startsWith('image/') ||
                file.name?.match(/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i)
        );
        if (!isKnownImage && file.size > 4 * 1024 * 1024) {
            Swal.fire({
                icon: 'warning',
                title: 'Ukuran File Terlalu Besar',
                text: 'Ukuran foto lebih dari 4 MB dan format tidak didukung. Gunakan foto JPG atau PNG.',
                confirmButtonColor: '#1F6E43',
            });
            e.target.value = '';
            return;
        }

        setIsCompressingPhoto(true);
        setSelectedPhotoName(file.name);
        try {
            const processed = await compressImageFile(file, { maxDimension: 1200, quality: 0.8 });
            if (photoPreviewUrl) {
                URL.revokeObjectURL(photoPreviewUrl);
            }
            setPhotoPreviewUrl(URL.createObjectURL(processed));
            setData('photos', processed);
            setSelectedPhotoName(processed.name);
        } catch (err) {
            console.error('Photo processing error:', err);
            Swal.fire({
                icon: 'error',
                title: 'Gagal Memproses Foto',
                text: 'Gagal memproses foto yang dipilih. Silakan gunakan foto lain.',
                confirmButtonColor: '#9c1a1c',
            });
            clearPhotoSelection();
        } finally {
            setIsCompressingPhoto(false);
        }
    };

    const formatRupiah = (value) => {
        if (!value) return 'Rp 0';
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
        }).format(value);
    };

    const visitProgressPct =
        target?.target_visits > 0
            ? Math.round(((realization?.visits || 0) / target.target_visits) * 100)
            : 0;
    const salesProgressPct =
        spreadsheet?.monthly_target > 0
            ? Math.round(((spreadsheet?.total_monthly || 0) / spreadsheet.monthly_target) * 100)
            : 0;

    const tabs = [
        { key: 'laporan', label: 'Form Laporan', icon: FileText },
        { key: 'target', label: 'Target Bulanan', icon: Target },
        { key: 'rekap_laporan', label: 'Rekap Laporan', icon: ClipboardList, count: reports.length },
        { key: 'rekap_target', label: 'Rekap Target', icon: Calendar, count: allTargets.length },
    ];

    const recentReports = (reports || []).slice(0, 8);

    return (
        <AuthenticatedLayout
            user={user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">Modul Marketing</h2>}
        >
            <Head title="Marketing" />

            <div className="pb-8 pt-0 space-y-5 sm:space-y-6 min-w-0 max-w-full">
                {/* Ringkasan Capaian */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
                    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-sm min-w-0">
                        <div className="flex items-start justify-between gap-3 mb-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                    <Target className="w-5 h-5" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                        Target Kunjungan Bulanan
                                    </p>
                                    <div className="flex flex-wrap items-baseline gap-x-2 mt-0.5">
                                        <span className="text-2xl font-bold text-slate-900 tabular-nums">
                                            {realization?.visits || 0}
                                        </span>
                                        <span className="text-sm font-medium text-slate-500 tabular-nums">
                                            / {target?.target_visits || 0} Outlet
                                        </span>
                                    </div>
                                </div>
                            </div>
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                                {visitProgressPct}%
                            </span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                            <div
                                className="bg-blue-600 h-full rounded-full transition-all duration-500"
                                style={{ width: `${Math.min(100, visitProgressPct)}%` }}
                            />
                        </div>
                    </div>

                    <Link
                        href={route('reports.index')}
                        className="group bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 hover:border-blue-600 shadow-sm transition-colors block min-w-0"
                    >
                        <div className="flex items-start justify-between gap-3 mb-3.5">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 group-hover:bg-blue-600 group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                                    <ArrowUpRight className="w-5 h-5" aria-hidden="true" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                                        Total Penjualan Bulan Ini
                                    </p>
                                    <h3 className="text-lg sm:text-2xl font-bold text-slate-900 break-words leading-tight tabular-nums mt-0.5">
                                        Rp {new Intl.NumberFormat('id-ID').format(spreadsheet?.total_monthly || 0)}
                                    </h3>
                                    {spreadsheet?.monthly_target > 0 && (
                                        <p className="text-xs text-slate-500 font-medium mt-0.5 tabular-nums">
                                            Target: <span className="font-semibold text-slate-700">Rp {new Intl.NumberFormat('id-ID').format(spreadsheet.monthly_target)}</span>
                                        </p>
                                    )}
                                </div>
                            </div>
                            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold tabular-nums shrink-0">
                                {Math.min(100, salesProgressPct)}%
                            </span>
                        </div>
                        <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                            <div
                                className="bg-emerald-600 h-full rounded-full transition-all duration-500"
                                style={{ width: `${Math.min(100, salesProgressPct)}%` }}
                            />
                        </div>
                    </Link>
                </div>

                {/* Tab Navigasi Utama */}
                <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm min-w-0">
                    <div className="grid grid-cols-2 sm:inline-flex sm:flex-wrap gap-1.5 w-full sm:w-auto">
                        {tabs.map((tab) => {
                            const Icon = tab.icon;
                            const isActive = activeTab === tab.key;
                            return (
                                <button
                                    key={tab.key}
                                    type="button"
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                                        isActive
                                            ? 'bg-blue-600 text-white shadow-sm'
                                            : 'bg-white text-slate-700 hover:bg-slate-100'
                                    }`}
                                >
                                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{tab.label}</span>
                                    {typeof tab.count === 'number' && (
                                        <span
                                            className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold tabular-nums ${
                                                isActive
                                                    ? 'bg-blue-700 text-white'
                                                    : 'bg-slate-100 text-slate-600'
                                            }`}
                                        >
                                            {tab.count}
                                        </span>
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 min-w-0 items-start">
                    {/* Form Laporan Harian */}
                    {activeTab === 'laporan' && (
                        <div className="lg:col-span-2 min-w-0">
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="font-bold text-base sm:text-lg text-slate-900">
                                            Form Laporan Harian
                                        </h3>
                                        <p className="text-xs text-slate-600 mt-0.5">
                                            Catat kunjungan outlet atau aktivitas operasional harian.
                                        </p>
                                    </div>
                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700">
                                        <UserIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                                        <span className="truncate max-w-[180px]">{user.name}</span>
                                    </span>
                                </div>

                                <form onSubmit={submit} className="p-4 sm:p-6 space-y-6 min-w-0">
                                    {/* Bagian 1: Aktivitas & Waktu */}
                                    <section className="space-y-4">
                                        <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                                                1
                                            </span>
                                            <h4 className="text-sm font-bold text-slate-900">
                                                Aktivitas & Waktu
                                            </h4>
                                        </div>

                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                            <div className="md:col-span-5 min-w-0">
                                                <InputLabel value="Jenis Aktivitas" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                <div className="grid grid-cols-2 gap-2">
                                                    {['Kunjungan', 'Non-Kunjungan'].map((typeOpt) => {
                                                        const active = data.activity_type === typeOpt;
                                                        return (
                                                            <button
                                                                key={typeOpt}
                                                                type="button"
                                                                onClick={() => setData('activity_type', typeOpt)}
                                                                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold border transition-colors cursor-pointer ${
                                                                    active
                                                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                                                                }`}
                                                            >
                                                                {typeOpt}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                                <InputError message={errors.activity_type} className="mt-1.5" />
                                            </div>

                                            <div className="md:col-span-4 min-w-0">
                                                <InputLabel value="Tanggal" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                <CustomDatePicker
                                                    value={data.visit_date}
                                                    onChange={(val) => setData('visit_date', val)}
                                                />
                                                <InputError message={errors.visit_date} className="mt-1.5" />
                                            </div>

                                            <div className="md:col-span-3 min-w-0">
                                                <InputLabel htmlFor="visit_time" value="Waktu" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                <div className="relative">
                                                    <input
                                                        id="visit_time"
                                                        type="time"
                                                        className="block w-full min-h-[44px] rounded-xl border-slate-300 bg-white text-sm text-slate-900 focus:border-blue-600 focus:ring-blue-600 shadow-sm tabular-nums"
                                                        value={data.visit_time}
                                                        onChange={(e) => setData('visit_time', e.target.value)}
                                                    />
                                                </div>
                                                <InputError message={errors.visit_time} className="mt-1.5" />
                                            </div>
                                        </div>
                                    </section>

                                    {/* Bagian 2: Data Outlet & PIC */}
                                    {data.activity_type === 'Kunjungan' && (
                                        <section className="pt-5 border-t border-slate-200 space-y-4">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                                                        2
                                                    </span>
                                                    <h4 className="text-sm font-bold text-slate-900">
                                                        Data Outlet & PIC
                                                    </h4>
                                                </div>
                                                <span className="text-xs text-slate-500">
                                                    Ketik nama untuk melihat saran outlet mirip
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                                <div className="md:col-span-7 min-w-0">
                                                    <InputLabel
                                                        htmlFor="marketing-outlet-name"
                                                        value="Nama Outlet"
                                                        className="text-xs font-semibold text-slate-700 mb-1.5"
                                                    />
                                                    <OutletSuggestInput
                                                        id="marketing-outlet-name"
                                                        value={data.outlet_name}
                                                        selectedOutletId={data.outlet_id}
                                                        outlets={outlets}
                                                        preferredType={data.outlet_type}
                                                        onChangeText={handleOutletTextChange}
                                                        onSelectOutlet={handleSelectMasterOutlet}
                                                        onClear={handleClearOutlet}
                                                        placeholder="Ketik nama outlet (mis. RSUD Labuang Baji)..."
                                                    />
                                                    <InputError message={errors.outlet_name || errors.outlet_id} className="mt-1.5" />
                                                </div>

                                                <div className="md:col-span-5 min-w-0">
                                                    <InputLabel
                                                        value="Jenis Outlet"
                                                        className="text-xs font-semibold text-slate-700 mb-1.5"
                                                    />
                                                    <CustomSelect
                                                        value={data.outlet_type}
                                                        onChange={(val) => setData('outlet_type', val)}
                                                        options={OUTLET_TYPE_OPTIONS}
                                                    />
                                                    <InputError message={errors.outlet_type} className="mt-1.5" />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                                <div className="min-w-0">
                                                    <InputLabel htmlFor="pic_name" value="Nama PIC Outlet" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                    <TextInput
                                                        id="pic_name"
                                                        className="block w-full min-h-[44px] bg-white text-sm"
                                                        value={data.pic_name}
                                                        onChange={(e) => setData('pic_name', e.target.value)}
                                                        placeholder="Nama dokter / staff PIC"
                                                    />
                                                    <InputError message={errors.pic_name} className="mt-1.5" />
                                                </div>

                                                <div className="min-w-0">
                                                    <InputLabel htmlFor="pic_phone" value="No HP PIC Outlet" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                    <TextInput
                                                        id="pic_phone"
                                                        type="tel"
                                                        className="block w-full min-h-[44px] bg-white text-sm tabular-nums"
                                                        value={data.pic_phone}
                                                        onChange={(e) => setData('pic_phone', e.target.value)}
                                                        placeholder="08xxxxxxxxxx"
                                                    />
                                                    <InputError message={errors.pic_phone} className="mt-1.5" />
                                                </div>

                                                <div className="min-w-0 sm:col-span-2 lg:col-span-1">
                                                    <InputLabel htmlFor="pic_position" value="Jabatan PIC Outlet" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                    <TextInput
                                                        id="pic_position"
                                                        className="block w-full min-h-[44px] bg-white text-sm"
                                                        value={data.pic_position}
                                                        onChange={(e) => setData('pic_position', e.target.value)}
                                                        placeholder="Mis. Kepala Farmasi"
                                                    />
                                                    <InputError message={errors.pic_position} className="mt-1.5" />
                                                </div>
                                            </div>
                                        </section>
                                    )}

                                    {/* Bagian 3: Detail Kunjungan & Hasil */}
                                    <section className="pt-5 border-t border-slate-200 space-y-4">
                                        <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                                                {data.activity_type === 'Kunjungan' ? '3' : '2'}
                                            </span>
                                            <h4 className="text-sm font-bold text-slate-900">
                                                {data.activity_type === 'Kunjungan'
                                                    ? 'Detail Kunjungan & Hasil'
                                                    : 'Detail Aktivitas'}
                                            </h4>
                                        </div>

                                        {data.activity_type === 'Kunjungan' && (
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div className="min-w-0">
                                                    <InputLabel value="Status Outlet" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                    <CustomSelect
                                                        value={data.outlet_status}
                                                        onChange={(val) => setData('outlet_status', val)}
                                                        options={[
                                                            { value: 'Prospek Lama', label: 'Prospek Lama' },
                                                            { value: 'Prospek Baru', label: 'Prospek Baru' },
                                                        ]}
                                                    />
                                                </div>

                                                <div className="min-w-0">
                                                    <InputLabel value="Jenis Kunjungan" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                    <CustomSelect
                                                        value={data.visit_type}
                                                        onChange={(val) => {
                                                            setData((prev) => ({
                                                                ...prev,
                                                                visit_type: val,
                                                                result_category:
                                                                    val === 'Penagihan'
                                                                        ? 'penagihan'
                                                                        : val === 'Negosiasi'
                                                                            ? 'potensi_penjualan'
                                                                            : prev.result_category,
                                                            }));
                                                        }}
                                                        options={[
                                                            { value: 'Kunjungan Awal', label: 'Kunjungan Awal' },
                                                            { value: 'Follow Up', label: 'Follow Up' },
                                                            { value: 'Negosiasi', label: 'Negosiasi' },
                                                            { value: 'Administrasi', label: 'Administrasi' },
                                                            { value: 'Penagihan', label: 'Penagihan' },
                                                        ]}
                                                    />
                                                </div>

                                                <div className="min-w-0">
                                                    <InputLabel value="Kendala / Jenis Kendala" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                    <CustomSelect
                                                        value={data.issue_type}
                                                        onChange={(val) => setData('issue_type', val)}
                                                        options={[
                                                            { value: 'Tidak Ada Kendala', label: 'Tidak Ada Kendala' },
                                                            { value: 'Kompetitor', label: 'Kompetitor' },
                                                            { value: 'Harga', label: 'Harga' },
                                                            { value: 'Administrasi', label: 'Administrasi' },
                                                        ]}
                                                    />
                                                </div>

                                                <div className="min-w-0">
                                                    <InputLabel htmlFor="competitor_notes" value="Identifikasi Kompetitor" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                                    <TextInput
                                                        id="competitor_notes"
                                                        className="block w-full min-h-[44px] bg-white text-sm"
                                                        value={data.competitor_notes}
                                                        onChange={(e) => setData('competitor_notes', e.target.value)}
                                                        placeholder="Nama kompetitor atau catatan (opsional)"
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {data.activity_type === 'Kunjungan' && (
                                            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-4">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div>
                                                        <InputLabel value="Jenis Hasil Kunjungan (Masuk ke Rekapan & Monitoring)" className="text-xs font-bold text-slate-800 mb-0" />
                                                        <p className="text-xs text-slate-500 mt-0.5">
                                                            Pilih jalur tindak lanjut agar otomatis masuk ke dashboard Rekapan.
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                                    {[
                                                        {
                                                            value: 'potensi_penjualan',
                                                            title: 'Potensi Penjualan',
                                                            sub: 'Monitoring sampai PO',
                                                        },
                                                        {
                                                            value: 'penagihan',
                                                            title: 'Penagihan',
                                                            sub: 'Monitoring janji bayar',
                                                        },
                                                        {
                                                            value: 'kunjungan_rutin',
                                                            title: 'Kunjungan Rutin',
                                                            sub: 'Jadwal follow up',
                                                        },
                                                    ].map((opt) => {
                                                        const active = data.result_category === opt.value;
                                                        return (
                                                            <button
                                                                key={opt.value}
                                                                type="button"
                                                                onClick={() => setData('result_category', opt.value)}
                                                                className={`text-left px-3.5 py-2.5 min-h-[52px] rounded-xl border transition-colors cursor-pointer ${
                                                                    active
                                                                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                                        : 'bg-white text-slate-800 border-slate-300 hover:border-slate-400'
                                                                }`}
                                                            >
                                                                <div className="text-xs sm:text-sm font-bold leading-snug">{opt.title}</div>
                                                                <div className={`text-[11px] mt-0.5 ${active ? 'text-white/90' : 'text-slate-500'}`}>
                                                                    {opt.sub}
                                                                </div>
                                                            </button>
                                                        );
                                                    })}
                                                </div>

                                                {data.result_category === 'potensi_penjualan' && (
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                                                        <div className="min-w-0">
                                                            <InputLabel value="Estimasi Nilai Penjualan (Rp)" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <CurrencyInput
                                                                value={data.estimated_value}
                                                                onChange={(val) => setData('estimated_value', val)}
                                                                placeholder="0"
                                                                className="min-h-[44px] rounded-xl text-sm bg-white tabular-nums"
                                                            />
                                                            <InputError message={errors.estimated_value} className="mt-1" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <InputLabel value="Target Tanggal PO" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <CustomDatePicker
                                                                value={data.target_po_date}
                                                                onChange={(val) => setData('target_po_date', val)}
                                                                placeholder="Pilih target tanggal PO"
                                                                ariaLabel="Target Tanggal PO"
                                                            />
                                                            <InputError message={errors.target_po_date} className="mt-1" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <InputLabel value="Tahap Monitoring PO" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <CustomSelect
                                                                value={data.po_status}
                                                                onChange={(val) => setData('po_status', val)}
                                                                options={[
                                                                    { value: 'prospek', label: 'Prospek' },
                                                                    { value: 'penawaran', label: 'Penawaran' },
                                                                    { value: 'negosiasi', label: 'Negosiasi' },
                                                                    { value: 'po_terbit', label: 'PO Terbit' },
                                                                ]}
                                                            />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <InputLabel htmlFor="interested_products" value="Produk yang Diminati" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <TextInput
                                                                id="interested_products"
                                                                className="block w-full min-h-[44px] bg-white text-sm"
                                                                value={data.interested_products}
                                                                onChange={(e) => setData('interested_products', e.target.value)}
                                                                placeholder="Nama produk / alkes (opsional)"
                                                            />
                                                        </div>
                                                    </div>
                                                )}

                                                {data.result_category === 'penagihan' && (
                                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                                                        <div className="min-w-0">
                                                            <InputLabel value="Nominal Tagihan (Rp)" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <CurrencyInput
                                                                value={data.billing_amount}
                                                                onChange={(val) => setData('billing_amount', val)}
                                                                placeholder="0"
                                                                className="min-h-[44px] rounded-xl text-sm bg-white tabular-nums"
                                                            />
                                                            <InputError message={errors.billing_amount} className="mt-1" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <InputLabel value="Tanggal Janji Bayar" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <CustomDatePicker
                                                                value={data.promise_pay_date}
                                                                onChange={(val) => setData('promise_pay_date', val)}
                                                                placeholder="Pilih tanggal janji bayar"
                                                                ariaLabel="Tanggal Janji Bayar"
                                                            />
                                                            <InputError message={errors.promise_pay_date} className="mt-1" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <InputLabel value="Status Pembayaran" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <CustomSelect
                                                                value={data.payment_status}
                                                                onChange={(val) => setData('payment_status', val)}
                                                                options={[
                                                                    { value: 'menunggu', label: 'Menunggu Bayar' },
                                                                    { value: 'sebagian', label: 'Bayar Sebagian' },
                                                                    { value: 'lunas', label: 'Lunas' },
                                                                ]}
                                                            />
                                                        </div>
                                                    </div>
                                                )}

                                                {data.result_category === 'kunjungan_rutin' && (
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                                                        <div className="min-w-0">
                                                            <InputLabel value="Jadwal Follow Up Berikutnya" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <CustomDatePicker
                                                                value={data.follow_up_date}
                                                                onChange={(val) => setData('follow_up_date', val)}
                                                                placeholder="Pilih tanggal follow up"
                                                                ariaLabel="Jadwal Follow Up Berikutnya"
                                                            />
                                                            <InputError message={errors.follow_up_date} className="mt-1" />
                                                        </div>
                                                        <div className="min-w-0">
                                                            <InputLabel htmlFor="follow_up_plan" value="Rencana Follow Up" className="text-xs font-semibold text-slate-700 mb-1" />
                                                            <TextInput
                                                                id="follow_up_plan"
                                                                className="block w-full min-h-[44px] bg-white text-sm"
                                                                value={data.follow_up_plan}
                                                                onChange={(e) => setData('follow_up_plan', e.target.value)}
                                                                placeholder="Mis. Kirim penawaran ulang / kunjungi kembali"
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <div className="min-w-0">
                                            <InputLabel
                                                htmlFor="visit_result"
                                                value={
                                                    data.activity_type === 'Non-Kunjungan'
                                                        ? 'Keterangan / Detail Aktivitas'
                                                        : 'Hasil Kunjungan / Laporan Aktivitas'
                                                }
                                                className="text-xs font-semibold text-slate-700 mb-1.5"
                                            />
                                            <textarea
                                                id="visit_result"
                                                className="block w-full rounded-xl border-slate-300 bg-white focus:border-blue-600 focus:ring-blue-600 shadow-sm text-sm text-slate-900 placeholder:text-slate-400"
                                                rows="4"
                                                value={data.visit_result}
                                                onChange={(e) => setData('visit_result', e.target.value)}
                                                placeholder="Tuliskan ringkasan hasil kunjungan, kebutuhan outlet, atau rencana tindak lanjut..."
                                            />
                                            <InputError message={errors.visit_result} className="mt-1.5" />
                                        </div>
                                    </section>

                                    {/* Bagian 4: Dokumentasi & Tanda Tangan */}
                                    <section className="pt-5 border-t border-slate-200 space-y-5">
                                        <div className="flex items-center gap-2">
                                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-md bg-slate-900 text-white text-xs font-bold tabular-nums shrink-0">
                                                {data.activity_type === 'Kunjungan' ? '4' : '3'}
                                            </span>
                                            <h4 className="text-sm font-bold text-slate-900">
                                                Dokumentasi & Tanda Tangan
                                            </h4>
                                        </div>

                                        <div className="min-w-0">
                                            <div className="flex items-center justify-between gap-2 mb-1.5">
                                                <InputLabel value="Foto Dokumentasi *" className="text-xs font-semibold text-slate-700 mb-0" />
                                                <span className="text-[11px] font-medium text-slate-500">
                                                    Wajib (JPG / PNG / WEBP)
                                                </span>
                                            </div>

                                            <input
                                                ref={photoInputRef}
                                                type="file"
                                                className="hidden"
                                                onChange={handlePhotoChange}
                                                accept="image/*"
                                            />

                                            {photoPreviewUrl && !isCompressingPhoto ? (
                                                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center gap-3.5">
                                                    <img
                                                        src={photoPreviewUrl}
                                                        alt="Pratinjau dokumentasi"
                                                        className="w-full sm:w-28 h-36 sm:h-20 object-cover rounded-lg border border-slate-200 bg-white shrink-0"
                                                    />
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
                                                            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                                                            <span>Foto siap diunggah</span>
                                                        </div>
                                                        <p className="text-xs text-slate-600 truncate mt-1">
                                                            {selectedPhotoName}
                                                        </p>
                                                    </div>
                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <button
                                                            type="button"
                                                            onClick={() => photoInputRef.current?.click()}
                                                            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                                                        >
                                                            Ganti Foto
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={clearPhotoSelection}
                                                            aria-label="Hapus foto"
                                                            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white border border-slate-300 hover:border-red-600 hover:text-red-700 text-slate-600 transition-colors cursor-pointer"
                                                        >
                                                            <X className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => photoInputRef.current?.click()}
                                                    disabled={isCompressingPhoto}
                                                    className="w-full min-h-[84px] rounded-xl border-2 border-dashed border-slate-300 hover:border-blue-600 bg-white hover:bg-slate-50 px-4 py-4 flex flex-col sm:flex-row items-center justify-center gap-3 text-center sm:text-left transition-colors cursor-pointer disabled:opacity-60"
                                                >
                                                    <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                                                        {isCompressingPhoto ? (
                                                            <Upload className="w-5 h-5" aria-hidden="true" />
                                                        ) : (
                                                            <Camera className="w-5 h-5" aria-hidden="true" />
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="text-sm font-semibold text-slate-900">
                                                            {isCompressingPhoto
                                                                ? 'Sedang memproses dan mengompres foto...'
                                                                : 'Pilih atau Ambil Foto Dokumentasi'}
                                                        </p>
                                                        <p className="text-xs text-slate-500 mt-0.5">
                                                            Foto otomatis dikompres agar unggahan lebih cepat
                                                        </p>
                                                    </div>
                                                </button>
                                            )}

                                            <InputError message={errors.photos} className="mt-1.5" />
                                        </div>

                                        <div className="min-w-0">
                                            <InputLabel
                                                value="Tanda Tangan (Dokter / Staff / PIC di Lokasi)"
                                                className="text-xs font-semibold text-slate-700 mb-1.5"
                                            />
                                            <SignaturePad
                                                key={signatureResetKey}
                                                onEnd={(base64String) => setData('signature', base64String)}
                                            />
                                            <InputError message={errors.signature} className="mt-1.5" />
                                        </div>
                                    </section>

                                    {/* Tombol Aksi */}
                                    <div className="pt-5 border-t border-slate-200 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                                        <button
                                            type="button"
                                            onClick={handleResetForm}
                                            disabled={processing || isCompressingPhoto}
                                            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-sm font-semibold text-slate-700 transition-colors cursor-pointer disabled:opacity-50"
                                        >
                                            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                                            Reset Form
                                        </button>
                                        <PrimaryButton
                                            disabled={processing || isCompressingPhoto}
                                            className="w-full sm:w-auto justify-center min-h-[44px] px-6"
                                        >
                                            {isCompressingPhoto
                                                ? 'Memproses Foto...'
                                                : processing
                                                    ? 'Menyimpan...'
                                                    : 'Simpan Laporan'}
                                        </PrimaryButton>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    {/* Form Target Bulanan */}
                    {activeTab === 'target' && (
                        <div className="lg:col-span-2 min-w-0">
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
                                    <div>
                                        <h3 className="font-bold text-base sm:text-lg text-slate-900">
                                            Target Bulanan Sales
                                        </h3>
                                        <p className="text-xs text-slate-600 mt-0.5">
                                            Tentukan daftar outlet target kunjungan untuk periode bulan terpilih.
                                        </p>
                                    </div>
                                    <span className="inline-flex items-center px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold tabular-nums">
                                        {targetData.target_outlets.length} Outlet Dipilih
                                    </span>
                                </div>

                                <form onSubmit={submitTarget} className="p-4 sm:p-6 space-y-5 min-w-0">
                                    {isAdminMarketing && (
                                        <div className="min-w-0">
                                            <InputLabel value="Nama Sales" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                            <CustomSelect
                                                value={targetData.user_id}
                                                onChange={(val) => setTargetData('user_id', val)}
                                                options={[
                                                    { value: '', label: 'Pilih Sales' },
                                                    ...(sales_users || []).map((u) => ({ value: u.id, label: u.name })),
                                                ]}
                                            />
                                            <InputError message={targetErrors.user_id} className="mt-1.5" />
                                        </div>
                                    )}

                                    <div className="min-w-0">
                                        <div className="flex flex-wrap justify-between items-center gap-2 mb-1.5">
                                            <InputLabel value="Periode Target (Bulan)" className="text-xs font-semibold text-slate-700 mb-0" />
                                            <button
                                                type="button"
                                                onClick={copyLastTarget}
                                                disabled={isCopyingLastTarget}
                                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 bg-white hover:bg-slate-100 px-3.5 py-2 min-h-[44px] rounded-xl transition-colors border border-slate-300 disabled:opacity-50 shrink-0 cursor-pointer"
                                            >
                                                <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                                {isCopyingLastTarget ? 'Menyalin...' : 'Salin Outlet Bulan Lalu'}
                                            </button>
                                        </div>
                                        <CustomMonthPicker
                                            value={targetData.start_date ? targetData.start_date.substring(0, 7) : ''}
                                            onChange={(val) => {
                                                if (!val) {
                                                    setTargetData((prev) => ({ ...prev, start_date: '', end_date: '' }));
                                                    return;
                                                }
                                                const [year, month] = val.split('-');
                                                const startDate = `${year}-${month}-01`;
                                                const end = new Date(year, month, 0);
                                                const endDate = `${year}-${month}-${String(end.getDate()).padStart(2, '0')}`;

                                                setTargetData((prev) => ({
                                                    ...prev,
                                                    start_date: startDate,
                                                    end_date: endDate,
                                                }));
                                            }}
                                            placeholder="Pilih Bulan Target"
                                            clearLabel="Hapus"
                                            ariaLabel="Periode Target Bulanan"
                                        />
                                        <InputError message={targetErrors.start_date} className="mt-1.5" />
                                        <InputError message={targetErrors.end_date} className="mt-1" />
                                    </div>

                                    <div className="pt-4 border-t border-slate-200 min-w-0">
                                        <div className="mb-4 min-w-0">
                                            <InputLabel value="Cari / Tambah Outlet" className="text-xs font-semibold text-slate-700 mb-1.5" />
                                            <div className="flex flex-col sm:flex-row gap-2.5 min-w-0">
                                                <div className="flex-1 min-w-0">
                                                    <TextInput
                                                        className="block w-full min-h-[44px] text-sm placeholder-slate-400"
                                                        placeholder="Cari nama atau kota outlet..."
                                                        value={outletSearch}
                                                        onChange={(e) => setOutletSearch(e.target.value)}
                                                    />
                                                </div>
                                                <div className="flex-1 flex gap-2 min-w-0">
                                                    <TextInput
                                                        className="block w-full min-w-0 min-h-[44px] flex-1 text-sm placeholder-slate-400 bg-white"
                                                        placeholder="Ketik outlet baru..."
                                                        value={targetData.custom_outlet || ''}
                                                        onChange={(e) => setTargetData('custom_outlet', e.target.value)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                if (targetData.custom_outlet?.trim()) {
                                                                    const currentOutlets = [...targetData.target_outlets];
                                                                    if (!currentOutlets.includes(targetData.custom_outlet.trim())) {
                                                                        currentOutlets.push(targetData.custom_outlet.trim());
                                                                    }
                                                                    setTargetData((prev) => ({
                                                                        ...prev,
                                                                        target_outlets: currentOutlets,
                                                                        custom_outlet: '',
                                                                    }));
                                                                }
                                                            }
                                                        }}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (targetData.custom_outlet?.trim()) {
                                                                const currentOutlets = [...targetData.target_outlets];
                                                                if (!currentOutlets.includes(targetData.custom_outlet.trim())) {
                                                                    currentOutlets.push(targetData.custom_outlet.trim());
                                                                }
                                                                setTargetData((prev) => ({
                                                                    ...prev,
                                                                    target_outlets: currentOutlets,
                                                                    custom_outlet: '',
                                                                }));
                                                            }
                                                        }}
                                                        className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 min-h-[44px] rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                                    >
                                                        Tambah
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {targetData.target_outlets.filter((item) => typeof item === 'string').length > 0 && (
                                            <div className="mb-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200 min-w-0">
                                                <h4 className="font-bold text-slate-700 mb-2 text-xs">
                                                    Outlet Tambahan Manual
                                                </h4>
                                                <div className="flex flex-wrap gap-2">
                                                    {targetData.target_outlets
                                                        .filter((item) => typeof item === 'string')
                                                        .map((outletName, idx) => (
                                                            <div
                                                                key={idx}
                                                                className="flex items-center gap-1.5 bg-white border border-slate-300 text-slate-800 px-3 py-1.5 rounded-lg text-xs font-semibold max-w-full min-w-0"
                                                            >
                                                                <span className="break-words min-w-0">{outletName}</span>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => {
                                                                        setTargetData(
                                                                            'target_outlets',
                                                                            targetData.target_outlets.filter((item) => item !== outletName)
                                                                        );
                                                                    }}
                                                                    className="ml-0.5 p-0.5 text-slate-500 hover:text-red-600 transition-colors cursor-pointer shrink-0"
                                                                    aria-label={`Hapus ${outletName}`}
                                                                >
                                                                    <X className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        ))}
                                                </div>
                                            </div>
                                        )}

                                        <div className="space-y-4 min-w-0">
                                            {Object.entries(groupedOutlets).map(([type, typeOutlets]) => {
                                                const isExpanded = expandedTypes.includes(type) || outletSearch.trim() !== '';
                                                const visibleOutlets = isExpanded ? typeOutlets : typeOutlets.slice(0, 6);

                                                return (
                                                    <div key={type} className="bg-slate-50 rounded-2xl p-3.5 sm:p-4 border border-slate-200 min-w-0">
                                                        <h4 className="font-bold text-sm text-slate-800 mb-3 flex items-center gap-2 min-w-0">
                                                            <Building2 className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                                                            <span className="break-words min-w-0">{type}</span>
                                                            <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                                                                ({typeOutlets.length})
                                                            </span>
                                                        </h4>
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                                                            {visibleOutlets.map((outlet) => {
                                                                const checked = targetData.target_outlets.includes(outlet.id);
                                                                const cityLabel = outlet.marketing_area?.name || outlet.city || '-';
                                                                return (
                                                                    <label
                                                                        key={outlet.id}
                                                                        className={`flex items-start gap-3 p-3 min-h-[44px] rounded-xl border cursor-pointer transition-colors min-w-0 ${
                                                                            checked
                                                                                ? 'bg-white border-blue-600 ring-1 ring-blue-600'
                                                                                : 'bg-white border-slate-200 hover:border-slate-400'
                                                                        }`}
                                                                    >
                                                                        <input
                                                                            type="checkbox"
                                                                            className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-600 w-4 h-4 shrink-0"
                                                                            checked={checked}
                                                                            onChange={() => handleOutletToggle(outlet.id)}
                                                                        />
                                                                        <div className="flex flex-col min-w-0 flex-1">
                                                                            <span className="text-sm font-semibold text-slate-900 leading-snug break-words">
                                                                                {outlet.name}
                                                                            </span>
                                                                            <span className="text-xs text-slate-500 break-words mt-0.5">
                                                                                {cityLabel}
                                                                            </span>
                                                                        </div>
                                                                    </label>
                                                                );
                                                            })}
                                                        </div>
                                                        {typeOutlets.length > 6 && !isExpanded && (
                                                            <div className="mt-3 text-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedTypes([...expandedTypes, type])}
                                                                    className="w-full sm:w-auto text-slate-800 hover:bg-slate-100 text-xs font-semibold transition-colors bg-white border border-slate-300 px-4 py-2 min-h-[44px] rounded-xl cursor-pointer"
                                                                >
                                                                    Tampilkan {typeOutlets.length - 6} lainnya
                                                                </button>
                                                            </div>
                                                        )}
                                                        {typeOutlets.length > 6 && isExpanded && !outletSearch.trim() && (
                                                            <div className="mt-3 text-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setExpandedTypes(expandedTypes.filter((t) => t !== type))}
                                                                    className="w-full sm:w-auto text-slate-700 hover:bg-slate-200 text-xs font-semibold transition-colors bg-slate-100 px-4 py-2 min-h-[44px] rounded-xl cursor-pointer"
                                                                >
                                                                    Tampilkan lebih sedikit
                                                                </button>
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                        <InputError message={targetErrors.target_outlets} className="mt-2" />
                                    </div>

                                    <div className="pt-4 border-t border-slate-200 flex justify-end">
                                        <PrimaryButton disabled={targetProcessing} className="w-full sm:w-auto justify-center min-h-[44px] px-6">
                                            {targetProcessing ? 'Menyimpan...' : 'Simpan Target'}
                                        </PrimaryButton>
                                    </div>
                                </form>
                            </div>
                        </div>
                    )}

                    {/* Rekap Laporan Harian */}
                    {activeTab === 'rekap_laporan' && (
                        <div className="lg:col-span-2 min-w-0">
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <h3 className="font-bold text-base sm:text-lg text-slate-900">
                                            Rekap Laporan Harian
                                        </h3>
                                        <p className="text-xs text-slate-600 mt-0.5 tabular-nums">
                                            Menampilkan {filteredReports.length} dari {reports.length} laporan
                                        </p>
                                    </div>
                                    <div className="w-full sm:w-auto">
                                        <ExportDropdown
                                            pdfRoute={route('marketing.export.pdf')}
                                            excelRoute={route('marketing.export.excel')}
                                            trigger={
                                                <button
                                                    type="button"
                                                    className="flex items-center justify-center gap-2 bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-xl text-sm font-semibold shadow-sm transition-colors min-h-[44px] shrink-0 w-full sm:w-auto cursor-pointer"
                                                >
                                                    <Download className="w-4 h-4" /> Unduh
                                                </button>
                                            }
                                        />
                                    </div>
                                </div>

                                <div className="p-4 sm:p-6 space-y-4">
                                    <div className="relative">
                                        <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                                        <input
                                            type="text"
                                            value={reportSearch}
                                            onChange={(e) => setReportSearch(e.target.value)}
                                            placeholder="Cari outlet, PIC, jenis kunjungan, atau hasil..."
                                            className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:ring-blue-600"
                                        />
                                    </div>

                                    <div className="overflow-x-auto">
                                        <table className="block md:table w-full text-sm text-left">
                                            <thead className="hidden md:table-header-group bg-slate-100 text-slate-600 border-b border-slate-200 text-xs font-bold uppercase tracking-wider">
                                                <tr>
                                                    <th className="px-4 py-3">Tanggal & Waktu</th>
                                                    <th className="px-4 py-3">Aktivitas</th>
                                                    <th className="px-4 py-3">Outlet / PIC</th>
                                                    <th className="px-4 py-3">Kendala / Hasil</th>
                                                    <th className="px-4 py-3 text-right">Estimasi / Aktual</th>
                                                </tr>
                                            </thead>
                                            <tbody className="block md:table-row-group divide-y divide-transparent md:divide-slate-200">
                                                {filteredReports.length > 0 ? (
                                                    filteredReports.map((r) => (
                                                        <tr
                                                            key={r.id}
                                                            className="block md:table-row hover:bg-slate-50 mb-3 md:mb-0 bg-white md:bg-transparent border border-slate-200 md:border-0 rounded-2xl md:rounded-none p-4 md:p-0 transition-colors"
                                                        >
                                                            <td className="block md:table-cell px-0 md:px-4 py-2 md:py-3 border-b border-slate-100 md:border-none">
                                                                <div className="flex justify-between md:block items-start gap-3">
                                                                    <span className="md:hidden font-semibold text-slate-500 text-xs shrink-0">Tanggal & Waktu</span>
                                                                    <div className="text-right md:text-left min-w-0 tabular-nums">
                                                                        <div className="font-bold text-slate-900">
                                                                            {new Date(r.visit_date).toLocaleDateString('id-ID')}
                                                                        </div>
                                                                        <div className="text-xs text-slate-500">
                                                                            {r.visit_time ? r.visit_time.substring(0, 5) : '-'}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="block md:table-cell px-0 md:px-4 py-2 md:py-3 border-b border-slate-100 md:border-none">
                                                                <div className="flex justify-between md:block items-center gap-3">
                                                                    <span className="md:hidden font-semibold text-slate-500 text-xs shrink-0">Aktivitas</span>
                                                                    <div className="text-right md:text-left min-w-0">
                                                                        <span className="inline-block bg-slate-900 text-white px-2.5 py-0.5 rounded-md text-xs font-semibold">
                                                                            {r.activity_type}
                                                                        </span>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="block md:table-cell px-0 md:px-4 py-2 md:py-3 border-b border-slate-100 md:border-none">
                                                                <div className="flex justify-between md:block items-start gap-3">
                                                                    <span className="md:hidden font-semibold text-slate-500 text-xs shrink-0">Outlet / PIC</span>
                                                                    <div className="text-right md:text-left min-w-0 flex-1 break-words">
                                                                        {r.activity_type?.includes('Non-Kunjungan') ? (
                                                                            <span className="text-slate-500">-</span>
                                                                        ) : (
                                                                            <>
                                                                                <div className="font-semibold text-slate-900 break-words">
                                                                                    {r.outlet?.name || r.outlet_id || '-'}
                                                                                </div>
                                                                                {r.pic_name && (
                                                                                    <div className="text-xs text-slate-500 break-words">
                                                                                        PIC: {r.pic_name}
                                                                                    </div>
                                                                                )}
                                                                            </>
                                                                        )}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="block md:table-cell px-0 md:px-4 py-2 md:py-3 border-b border-slate-100 md:border-none">
                                                                <div className="flex flex-col sm:flex-row sm:justify-between md:block items-start gap-1 sm:gap-3">
                                                                    <span className="md:hidden font-semibold text-slate-500 text-xs shrink-0">Kendala / Hasil</span>
                                                                    <div className="text-left sm:text-right md:text-left min-w-0 flex-1 break-words w-full">
                                                                        {r.issue_type && r.issue_type !== 'Tidak Ada Kendala' && (
                                                                            <div className="text-xs text-amber-700 font-semibold break-words">
                                                                                Kendala: {r.issue_type}
                                                                            </div>
                                                                        )}
                                                                        <div className="text-slate-700 line-clamp-2 text-xs sm:text-sm mt-0.5 break-words" title={r.visit_result}>
                                                                            {r.visit_result || '-'}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="block md:table-cell px-0 md:px-4 pt-2 pb-0 md:py-3">
                                                                <div className="flex justify-between md:justify-end items-start gap-3">
                                                                    <span className="md:hidden font-semibold text-slate-500 text-xs shrink-0">Estimasi / Aktual</span>
                                                                    <div className="text-right min-w-0 tabular-nums">
                                                                        <div className="text-slate-500 text-xs">
                                                                            Est: {formatRupiah(r.estimated_value)}
                                                                        </div>
                                                                        <div className="font-semibold text-emerald-700 text-xs sm:text-sm">
                                                                            Akt: {formatRupiah(r.actual_value)}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    ))
                                                ) : (
                                                    <tr className="block md:table-row">
                                                        <td colSpan="5" className="block md:table-cell px-4 py-10 text-center text-slate-500">
                                                            Belum ada data laporan harian yang cocok.
                                                        </td>
                                                    </tr>
                                                )}
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Rekap Target Bulanan */}
                    {activeTab === 'rekap_target' && (
                        <div className="lg:col-span-2 min-w-0">
                            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <h3 className="font-bold text-base sm:text-lg text-slate-900">
                                        Rekap Target Bulanan
                                    </h3>
                                    <div className="w-full sm:w-auto">
                                        <ExportDropdown
                                            pdfRoute={route('marketing.export_target.pdf')}
                                            trigger={
                                                <button
                                                    type="button"
                                                    className="inline-flex items-center justify-center w-full sm:w-auto min-h-[44px] rounded-xl bg-blue-600 hover:bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors shrink-0 shadow-sm cursor-pointer"
                                                >
                                                    <Download className="w-4 h-4 mr-2" /> Unduh
                                                </button>
                                            }
                                        />
                                    </div>
                                </div>
                                <div className="p-4 sm:p-6 overflow-x-auto">
                                    <table className="w-full text-xs sm:text-sm text-left">
                                        <thead className="bg-slate-100 text-slate-600 border-b border-slate-200 text-xs font-bold uppercase tracking-wider">
                                            <tr>
                                                <th className="px-3 sm:px-4 py-3">Bulan / Tahun</th>
                                                <th className="px-3 sm:px-4 py-3 text-center">Target</th>
                                                <th className="px-3 sm:px-4 py-3 text-center">Capaian</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {allTargets && allTargets.length > 0 ? (
                                                allTargets.map((t) => {
                                                    const pct =
                                                        t.target_visits > 0
                                                            ? Math.min(100, Math.round(((t.realized_visits || 0) / t.target_visits) * 100))
                                                            : 0;
                                                    return (
                                                        <tr key={t.id} className="hover:bg-slate-50">
                                                            <td className="px-3 sm:px-4 py-3 font-semibold text-slate-900">
                                                                {new Date(t.start_date).toLocaleDateString('id-ID', {
                                                                    month: 'long',
                                                                    year: 'numeric',
                                                                })}
                                                            </td>
                                                            <td className="px-3 sm:px-4 py-3 text-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setSelectedTarget(t)}
                                                                    className="bg-blue-600 text-white hover:bg-blue-700 transition-colors px-3 py-1.5 min-h-[36px] rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap tabular-nums"
                                                                >
                                                                    {t.target_visits} Outlet
                                                                </button>
                                                            </td>
                                                            <td className="px-3 sm:px-4 py-3">
                                                                <div className="flex flex-col items-center">
                                                                    <span className="font-bold text-slate-900 tabular-nums">
                                                                        {t.realized_visits || 0}{' '}
                                                                        <span className="text-slate-500 font-normal text-xs">
                                                                            / {t.target_visits}
                                                                        </span>
                                                                    </span>
                                                                    <div className="w-16 bg-slate-200 rounded-full h-1.5 mt-1 overflow-hidden">
                                                                        <div className="bg-blue-600 h-1.5 rounded-full" style={{ width: `${pct}%` }} />
                                                                    </div>
                                                                    <span className="text-[11px] font-semibold text-slate-600 mt-0.5 tabular-nums">
                                                                        {pct}%
                                                                    </span>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })
                                            ) : (
                                                <tr>
                                                    <td colSpan="3" className="px-4 py-10 text-center text-slate-500">
                                                        Belum ada data target bulanan.
                                                    </td>
                                                </tr>
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Sidebar Riwayat Kunjungan */}
                    <div className="lg:col-span-1 min-w-0">
                        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden min-w-0">
                            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                                <h3 className="font-bold text-base text-slate-900">
                                    Riwayat Terbaru
                                </h3>
                                <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                    {reports.length} Total
                                </span>
                            </div>

                            <div className="p-4 sm:p-5">
                                {recentReports.length === 0 ? (
                                    <div className="text-center py-8 text-slate-500 text-sm">
                                        <MapPin className="w-9 h-9 mx-auto mb-2.5 text-slate-300" aria-hidden="true" />
                                        <p className="font-medium text-slate-600">Belum ada riwayat laporan</p>
                                        <p className="text-xs text-slate-500 mt-1">
                                            Laporan yang Anda kirim akan muncul di sini.
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-3">
                                        {recentReports.map((rep) => (
                                            <div
                                                key={rep.id}
                                                className="p-3.5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition-colors min-w-0"
                                            >
                                                <div className="flex items-start justify-between gap-2 mb-1.5 min-w-0">
                                                    <h4 className="font-bold text-slate-900 text-sm break-words min-w-0 flex-1 leading-snug">
                                                        {rep.activity_type === 'Non-Kunjungan'
                                                            ? 'Aktivitas Non-Kunjungan'
                                                            : rep.outlet?.name || 'Outlet Umum'}
                                                    </h4>
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md shrink-0 tabular-nums">
                                                        <Clock className="w-3 h-3 text-slate-500" aria-hidden="true" />
                                                        {rep.visit_time ? rep.visit_time.substring(0, 5) : '-'}
                                                    </span>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mb-1.5">
                                                    <span className="tabular-nums">
                                                        {rep.visit_date
                                                            ? new Date(rep.visit_date).toLocaleDateString('id-ID', {
                                                                  day: '2-digit',
                                                                  month: 'short',
                                                                  year: 'numeric',
                                                              })
                                                            : '-'}
                                                    </span>
                                                    {rep.visit_type && rep.activity_type === 'Kunjungan' && (
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                                                            {rep.visit_type}
                                                        </span>
                                                    )}
                                                    {rep.pic_name && (
                                                        <span className="inline-flex items-center gap-1 truncate">
                                                            <Briefcase className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                                                            {rep.pic_name}
                                                        </span>
                                                    )}
                                                </div>

                                                {rep.visit_result && (
                                                    <p className="text-xs text-slate-700 line-clamp-2 break-words leading-relaxed">
                                                        {rep.visit_result}
                                                    </p>
                                                )}
                                            </div>
                                        ))}

                                        {reports.length > 8 && (
                                            <button
                                                type="button"
                                                onClick={() => setActiveTab('rekap_laporan')}
                                                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 transition-colors cursor-pointer"
                                            >
                                                Lihat semua {reports.length} laporan
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal Daftar Outlet Target */}
            <Modal show={selectedTarget !== null} onClose={() => setSelectedTarget(null)} maxWidth="lg">
                <div className="flex justify-between items-center px-5 py-4 border-b border-slate-200 bg-slate-50 rounded-t-2xl gap-3">
                    <h2 className="text-base sm:text-lg font-bold text-slate-900">
                        Daftar Outlet Target
                    </h2>
                    <button
                        type="button"
                        onClick={() => setSelectedTarget(null)}
                        aria-label="Tutup modal"
                        className="text-slate-600 hover:text-slate-900 transition-colors bg-white hover:bg-slate-100 border border-slate-200 p-2 rounded-xl min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>
                <div className="p-5 overflow-y-auto max-h-[60vh] custom-scrollbar">
                    {selectedTarget?.target_outlet_names?.length > 0 ? (
                        <ul className="space-y-2">
                            {selectedTarget.target_outlet_names.map((outletName, idx) => (
                                <li
                                    key={idx}
                                    className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 min-w-0"
                                >
                                    <div className="w-7 h-7 rounded-lg bg-slate-900 text-white flex items-center justify-center font-bold text-xs tabular-nums shrink-0">
                                        {idx + 1}
                                    </div>
                                    <span className="font-semibold text-sm text-slate-800 break-words min-w-0 flex-1">
                                        {outletName}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="text-center py-8 text-slate-500 text-sm">Tidak ada outlet target.</div>
                    )}
                </div>
            </Modal>
        </AuthenticatedLayout>
    );
}
