import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ExportDropdown from '@/Components/ExportDropdown';
import Modal from '@/Components/Modal';
import { Head, useForm, usePage, Link, router } from '@inertiajs/react';
import {
    PlaneTakeoff,
    FileCheck,
    Calendar,
    FileImage,
    UploadCloud,
    X,
    FileText,
    ExternalLink,
    Edit,
    Ban,
    ChevronDown,
    Search,
    MapPin,
    Car,
    Users,
} from 'lucide-react';
import Swal from 'sweetalert2';
import { useEffect, useMemo, useState } from 'react';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import ClientPagination from '@/Components/ClientPagination';
import { compressImageFile } from '@/Utils/imageUpload';
import CurrencyInput from '@/Components/CurrencyInput';
import { resolveUcCompanyInfo } from '@/Utils/ucCompany';

const CompanyMiniLogo = ({ logo, fallbackLogo, alt }) => {
    const [src, setSrc] = useState(logo || null);
    const [triedFallback, setTriedFallback] = useState(false);

    useEffect(() => {
        setSrc(logo || null);
        setTriedFallback(false);
    }, [logo, fallbackLogo]);

    if (!src) return null;

    return (
        <img
            src={src}
            alt={alt}
            className="h-4 max-w-[48px] object-contain inline-block shrink-0"
            onError={() => {
                if (!triedFallback && fallbackLogo && fallbackLogo !== src) {
                    setTriedFallback(true);
                    setSrc(fallbackLogo);
                } else {
                    setSrc(null);
                }
            }}
        />
    );
};

export default function UcHistory({ requests = [], activeUcs = [], companies = [], isAdmin = false }) {
    const { auth, flash } = usePage().props;
    const user = auth?.user;

    const {
        data: resultData,
        setData: setResultData,
        post: postResult,
        processing: resultProcessing,
        errors: resultErrors,
        reset: resultReset,
    } = useForm({
        result_summary: '',
        receipt_photos: [],
        total_nota: '',
        dibayarkan: '',
        reimburse_sisa_dana: '',
        pengembalian_dana: '',
    });

    const [selectedUc, setSelectedUc] = useState(null);
    const [expandedActiveUc, setExpandedActiveUc] = useState(null);
    const [expandedRequest, setExpandedRequest] = useState(null);
    const [previewUrls, setPreviewUrls] = useState([]);
    const [previewImage, setPreviewImage] = useState(null);
    const [isCompressingPhotos, setIsCompressingPhotos] = useState(false);
    const [selectedTab, setSelectedTab] = useState('Semua');
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(10);

    const formatRupiah = (val) => {
        if (val === null || val === undefined || val === '') return '-';
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
        }).format(Number(val) || 0);
    };

    const getDurationDays = (item) => {
        if (item?.departure_date && item?.return_date) {
            const [sy, sm, sd] = String(item.departure_date).substring(0, 10).split('-').map(Number);
            const [ey, em, ed] = String(item.return_date).substring(0, 10).split('-').map(Number);
            if (sy && sm && sd && ey && em && ed) {
                const utc1 = Date.UTC(sy, sm - 1, sd);
                const utc2 = Date.UTC(ey, em - 1, ed);
                return Math.round(Math.abs(utc2 - utc1) / (1000 * 60 * 60 * 24)) + 1;
            }
        }
        return Number(item?.estimated_days) || 0;
    };

    const getRequestTotal = (req) => {
        if (req.approved_gas_cost) return Number(req.approved_gas_cost);
        if (req.items && req.items.length > 0) {
            return req.items.reduce(
                (sum, item) =>
                    sum + (Number(item.total_cost) || Number(item.quantity || 1) * Number(item.estimated_cost || 0)),
                0
            );
        }
        return 0;
    };

    const formatCompanions = (companions) => {
        if (!Array.isArray(companions) || companions.length === 0) return '-';
        return companions
            .map((comp) => {
                if (typeof comp === 'string') return comp.trim();
                if (comp && typeof comp === 'object') {
                    return comp.position ? `${comp.name || '-'} (${comp.position})` : comp.name || '-';
                }
                return '';
            })
            .filter(Boolean)
            .join(', ') || '-';
    };

    const getStatusInfo = (req) => {
        const s = req.status || 'Menunggu';
        if (s === 'Selesai') {
            return { label: 'Selesai', color: 'text-emerald-700' };
        }
        if (s === 'Selesai / Result Dikirim') {
            return { label: 'Result Dikirim', color: 'text-blue-700' };
        }
        if (s === 'Disetujui' || s === 'ACC') {
            return {
                label: req.result_report ? 'Result Dikirim' : 'ACC (Disetujui)',
                color: req.result_report ? 'text-blue-700' : 'text-emerald-700',
            };
        }
        if (s === 'Ditolak' || s === 'Tolak') {
            return { label: 'Ditolak', color: 'text-red-700' };
        }
        if (s === 'Dibatalkan' || s === 'Batal') {
            return { label: 'Dibatalkan', color: 'text-gray-500' };
        }
        if (s === 'Direvisi' || s === 'Revisi') {
            return { label: 'Direvisi', color: 'text-amber-700' };
        }
        if (s === 'Dicairkan') {
            return { label: 'Dicairkan', color: 'text-blue-700' };
        }
        return { label: 'Menunggu Persetujuan', color: 'text-amber-700' };
    };

    const openResultForm = (req) => {
        if (selectedUc === req.id) {
            setSelectedUc(null);
            return;
        }
        setSelectedUc(req.id);
        setExpandedRequest(req.id);
        const totalApproved = Number(req.approved_gas_cost) || getRequestTotal(req);
        let defaultDibayarkan = req.dibayarkan;
        if (defaultDibayarkan === undefined || defaultDibayarkan === null || defaultDibayarkan === '') {
            defaultDibayarkan =
                req.payment_option === 'PANJAR BIAYA 50%' ? Math.round(totalApproved / 2) : totalApproved;
        }
        const initialNota =
            req.total_nota !== null && req.total_nota !== undefined && req.total_nota !== '' ? req.total_nota : '';
        const initialPaid =
            defaultDibayarkan !== null && defaultDibayarkan !== undefined && defaultDibayarkan !== ''
                ? defaultDibayarkan
                : '';

        const nNota = parseFloat(initialNota) || 0;
        const nPaid = parseFloat(initialPaid) || 0;
        const initialReimburse =
            req.reimburse_sisa_dana !== null &&
            req.reimburse_sisa_dana !== undefined &&
            req.reimburse_sisa_dana !== ''
                ? req.reimburse_sisa_dana
                : nNota > nPaid
                    ? nNota - nPaid
                    : 0;
        const initialPengembalian =
            req.pengembalian_dana !== null &&
            req.pengembalian_dana !== undefined &&
            req.pengembalian_dana !== ''
                ? req.pengembalian_dana
                : nPaid > nNota
                    ? nPaid - nNota
                    : 0;

        setResultData({
            result_summary: req.result_report || '',
            receipt_photos: [],
            total_nota: initialNota,
            dibayarkan: initialPaid,
            reimburse_sisa_dana: initialReimburse,
            pengembalian_dana: initialPengembalian,
        });
        setPreviewUrls([]);
    };

    const handleTotalNotaChange = (val) => {
        const nNota = parseFloat(val) || 0;
        const nPaid = parseFloat(resultData.dibayarkan) || 0;
        const reimb = nNota > nPaid ? nNota - nPaid : 0;
        const refund = nPaid > nNota ? nPaid - nNota : 0;
        setResultData((prev) => ({
            ...prev,
            total_nota: val,
            reimburse_sisa_dana: reimb,
            pengembalian_dana: refund,
        }));
    };

    const handleDibayarkanChange = (val) => {
        const nPaid = parseFloat(val) || 0;
        const nNota = parseFloat(resultData.total_nota) || 0;
        const reimb = nNota > nPaid ? nNota - nPaid : 0;
        const refund = nPaid > nNota ? nPaid - nNota : 0;
        setResultData((prev) => ({
            ...prev,
            dibayarkan: val,
            reimburse_sisa_dana: reimb,
            pengembalian_dana: refund,
        }));
    };

    useEffect(() => {
        setCurrentPage(1);
    }, [selectedTab, searchQuery]);

    useEffect(() => {
        if (flash?.success) {
            Swal.fire({
                title: 'Berhasil!',
                text: flash.success,
                icon: 'success',
                confirmButtonColor: '#2563eb',
                customClass: { popup: 'rounded-2xl' },
            });
            resultReset();
            setSelectedUc(null);
            setPreviewUrls([]);
        }
    }, [flash]);

    const submitResult = (e, id) => {
        e.preventDefault();
        if (isCompressingPhotos) return;
        postResult(route('requests.uc.storeResult', id), { preserveScroll: true });
    };

    const handleCancel = (req) => {
        Swal.fire({
            title: 'Batalkan Pengajuan UC?',
            text: `Apakah Anda yakin ingin membatalkan pengajuan ${req.request_number}? Pengajuan ini tidak akan diproses lebih lanjut.`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#dc2626',
            cancelButtonColor: '#6b7280',
            confirmButtonText: 'Ya, Batalkan',
            cancelButtonText: 'Kembali',
            customClass: { popup: 'rounded-2xl' },
        }).then((result) => {
            if (result.isConfirmed) {
                router.post(
                    route('requests.uc.cancel', req.id),
                    {},
                    {
                        preserveScroll: true,
                        onSuccess: () => {
                            Swal.fire({
                                title: 'Dibatalkan!',
                                text: 'Pengajuan UC berhasil dibatalkan.',
                                icon: 'success',
                                timer: 1500,
                                showConfirmButton: false,
                                customClass: { popup: 'rounded-2xl' },
                            });
                        },
                    }
                );
            }
        });
    };

    const handleFileChange = async (e) => {
        const pickedFiles = Array.from(e.target.files || []);
        e.target.value = '';
        if (pickedFiles.length === 0) return;

        setIsCompressingPhotos(true);
        try {
            const newFiles = await Promise.all(
                pickedFiles.map((file) => compressImageFile(file, { maxDimension: 1280, quality: 0.8 }))
            );
            const allFiles = [...resultData.receipt_photos, ...newFiles];
            setResultData('receipt_photos', allFiles);

            const newUrls = newFiles.map((file) => URL.createObjectURL(file));
            setPreviewUrls((prev) => [...prev, ...newUrls]);
        } finally {
            setIsCompressingPhotos(false);
        }
    };

    const removeFile = (indexToRemove) => {
        const removedUrl = previewUrls[indexToRemove];
        if (removedUrl && removedUrl.startsWith('blob:')) URL.revokeObjectURL(removedUrl);
        const newFiles = resultData.receipt_photos.filter((_, index) => index !== indexToRemove);
        setResultData('receipt_photos', newFiles);
        setPreviewUrls((prev) => prev.filter((_, index) => index !== indexToRemove));
    };

    const counts = useMemo(
        () => ({
            semua: requests.length,
            menunggu: requests.filter((r) => !r.status || r.status === 'Menunggu' || r.status === 'Pending').length,
            disetujui: requests.filter((r) => (r.status === 'Disetujui' || r.status === 'ACC') && !r.result_report).length,
            direvisi: requests.filter((r) => r.status === 'Direvisi' || r.status === 'Revisi').length,
            ditolak: requests.filter((r) => r.status === 'Ditolak' || r.status === 'Tolak').length,
            dibatalkan: requests.filter((r) => r.status === 'Dibatalkan' || r.status === 'Batal').length,
            selesai: requests.filter(
                (r) =>
                    r.status === 'Selesai' ||
                    r.status === 'Selesai / Result Dikirim' ||
                    (Boolean(r.result_report) && (r.status === 'Disetujui' || r.status === 'ACC'))
            ).length,
        }),
        [requests]
    );

    const filteredRequests = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return requests.filter((req) => {
            const s = req.status || 'Menunggu';
            let statusMatch = true;
            if (selectedTab === 'Menunggu') statusMatch = !req.status || s === 'Menunggu' || s === 'Pending';
            else if (selectedTab === 'Disetujui') statusMatch = (s === 'Disetujui' || s === 'ACC') && !req.result_report;
            else if (selectedTab === 'Direvisi') statusMatch = s === 'Direvisi' || s === 'Revisi';
            else if (selectedTab === 'Ditolak') statusMatch = s === 'Ditolak' || s === 'Tolak';
            else if (selectedTab === 'Dibatalkan') statusMatch = s === 'Dibatalkan' || s === 'Batal';
            else if (selectedTab === 'Selesai') {
                statusMatch =
                    s === 'Selesai' ||
                    s === 'Selesai / Result Dikirim' ||
                    (Boolean(req.result_report) && (s === 'Disetujui' || s === 'ACC'));
            }
            if (!statusMatch) return false;

            if (!q) return true;
            const companyInfo = req.entity ? resolveUcCompanyInfo(req.entity, companies) : null;
            const haystack = [
                req.request_number,
                req.user?.name,
                req.department,
                req.destination_city,
                req.description,
                req.entity,
                companyInfo?.name,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return haystack.includes(q);
        });
    }, [requests, selectedTab, searchQuery, companies]);

    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedRequests = filteredRequests.slice(startIndex, startIndex + itemsPerPage);

    const tabs = [
        { key: 'Semua', label: 'Semua', count: counts.semua },
        { key: 'Menunggu', label: 'Menunggu', count: counts.menunggu },
        { key: 'Disetujui', label: 'ACC', count: counts.disetujui },
        { key: 'Direvisi', label: 'Direvisi', count: counts.direvisi },
        { key: 'Ditolak', label: 'Ditolak', count: counts.ditolak },
        ...(counts.dibatalkan > 0 ? [{ key: 'Dibatalkan', label: 'Dibatalkan', count: counts.dibatalkan }] : []),
        { key: 'Selesai', label: 'Selesai', count: counts.selesai },
    ];

    return (
        <AuthenticatedLayout
            user={user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-gray-900 leading-tight">Riwayat &amp; Result UC</h2>}
        >
            <Head title="Riwayat & Result UC" />

            <div className="pb-6 pt-1 space-y-5">
                {/* Ringkasan Singkat */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Total Pengajuan</p>
                        <p className="text-2xl font-bold text-gray-900 mt-1 tabular-nums">{counts.semua}</p>
                        <p className="text-xs text-gray-500 mt-0.5">Seluruh catatan UC</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Sedang UC Hari Ini</p>
                        <p className="text-2xl font-bold text-blue-700 mt-1 tabular-nums">{activeUcs.length}</p>
                        <p className="text-xs text-gray-500 mt-0.5">Perjalanan aktif hari ini</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Menunggu / ACC</p>
                        <p className="text-2xl font-bold text-amber-700 mt-1 tabular-nums">{counts.menunggu + counts.disetujui}</p>
                        <p className="text-xs text-gray-500 mt-0.5">{counts.menunggu} menunggu, {counts.disetujui} belum result</p>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm">
                        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Selesai</p>
                        <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{counts.selesai}</p>
                        <p className="text-xs text-gray-500 mt-0.5">Result sudah dilaporkan</p>
                    </div>
                </div>

                {/* Sedang UC Hari Ini */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-4 border-b border-gray-200 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <PlaneTakeoff className="text-blue-600 w-5 h-5 shrink-0" />
                            <div className="min-w-0">
                                <h3 className="font-bold text-base sm:text-lg text-gray-900 truncate">Sedang UC Hari Ini</h3>
                                <p className="text-xs text-gray-500">Daftar perjalanan dinas yang berlangsung pada tanggal hari ini</p>
                            </div>
                        </div>
                        <span className="text-xs font-semibold text-gray-600 shrink-0 tabular-nums">
                            {activeUcs.length} perjalanan
                        </span>
                    </div>

                    {activeUcs.length === 0 ? (
                        <div className="px-6 py-6 text-center text-sm text-gray-500 bg-white">
                            Tidak ada perjalanan UC yang berlangsung hari ini.
                        </div>
                    ) : (
                        <div className="divide-y divide-gray-200">
                            {activeUcs.map((uc) => {
                                const activeCompany = uc.entity ? resolveUcCompanyInfo(uc.entity, companies) : null;
                                const isOpen = expandedActiveUc === uc.id;
                                return (
                                    <div key={uc.id} className="bg-white">
                                        <button
                                            type="button"
                                            onClick={() => setExpandedActiveUc(isOpen ? null : uc.id)}
                                            className="w-full text-left px-4 sm:px-6 py-3.5 hover:bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-colors cursor-pointer"
                                        >
                                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                                <div className="w-9 h-9 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-sm shrink-0">
                                                    {uc.user?.name?.charAt(0) || '?'}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="font-bold text-sm text-gray-900 break-words leading-snug">
                                                        {uc.user?.name || '-'}
                                                    </div>
                                                    <div className="text-xs text-gray-600 mt-0.5 break-words">
                                                        {uc.department || '-'} &bull; Tujuan <strong className="text-gray-800">{uc.destination_city || '-'}</strong>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between sm:justify-end gap-3 pl-12 sm:pl-0 shrink-0">
                                                <div className="text-left sm:text-right">
                                                    <div className="text-xs font-semibold text-blue-700">
                                                        {uc.departure_date} s/d {uc.return_date}
                                                    </div>
                                                    <div className="text-xs text-gray-500">
                                                        {getDurationDays(uc)} Hari
                                                    </div>
                                                </div>
                                                <ChevronDown
                                                    className={`w-4 h-4 text-gray-500 shrink-0 transition-transform duration-200 ${
                                                        isOpen ? 'rotate-180 text-blue-600' : ''
                                                    }`}
                                                />
                                            </div>
                                        </button>

                                        {isOpen && (
                                            <div className="px-4 sm:px-6 py-4 bg-gray-50 border-t border-gray-200 space-y-3 text-xs sm:text-sm">
                                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                                    {activeCompany && (
                                                        <div className="bg-white rounded-xl border border-gray-200 p-3">
                                                            <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Perusahaan (PT)</p>
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <CompanyMiniLogo
                                                                    logo={activeCompany.logo}
                                                                    fallbackLogo={activeCompany.fallbackLogo}
                                                                    alt={activeCompany.name}
                                                                />
                                                                <span className="font-semibold text-gray-900 break-words text-xs">{activeCompany.name}</span>
                                                            </div>
                                                        </div>
                                                    )}
                                                    <div className="bg-white rounded-xl border border-gray-200 p-3">
                                                        <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Tanggal Perjalanan</p>
                                                        <p className="font-semibold text-gray-900 text-xs">
                                                            {uc.departure_date} s/d {uc.return_date} ({getDurationDays(uc)} Hari)
                                                        </p>
                                                    </div>
                                                    <div className="bg-white rounded-xl border border-gray-200 p-3">
                                                        <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Transportasi</p>
                                                        <p className="font-semibold text-gray-900 text-xs break-words">
                                                            {uc.transport_type || '-'} {uc.vehicle_number ? `(${uc.vehicle_number})` : ''}
                                                        </p>
                                                    </div>
                                                    <div className="bg-white rounded-xl border border-gray-200 p-3">
                                                        <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Pendamping</p>
                                                        <p className="font-medium text-gray-800 text-xs break-words">
                                                            {formatCompanions(uc.companions)}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex justify-end pt-1">
                                                    <ExportDropdown
                                                        pdfRoute={route('requests.uc.pdf', { id: uc.id, without_result: 1 })}
                                                        trigger={
                                                            <button
                                                                type="button"
                                                                className="px-3.5 py-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-sm"
                                                                title="Pratinjau & Unduh PDF Formulir UC (Tanpa Result)"
                                                            >
                                                                <FileText className="w-3.5 h-3.5 text-red-600" /> Unduh PDF UC
                                                            </button>
                                                        }
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Daftar Riwayat Pengajuan UC */}
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                    <div className="px-4 sm:px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <FileCheck className="text-blue-600 w-5 h-5 shrink-0" />
                            <div className="min-w-0">
                                <h3 className="font-bold text-base sm:text-lg text-gray-900 truncate">Riwayat Pengajuan UC</h3>
                                <p className="text-xs text-gray-500">
                                    Menampilkan {filteredRequests.length} dari {requests.length} pengajuan
                                </p>
                            </div>
                        </div>
                        <div className="shrink-0">
                            <ExportDropdown
                                pdfRoute={route('requests.uc.export.pdf')}
                                excelRoute={route('requests.uc.export.excel')}
                            />
                        </div>
                    </div>

                    {/* Toolbar Pencarian & Filter Status */}
                    <div className="px-4 sm:px-6 py-3.5 bg-gray-50 border-b border-gray-200 space-y-3">
                        <div className="relative max-w-md">
                            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari nama pegawai, tujuan, nomor UC, atau PT..."
                                className="w-full pl-10 pr-9 py-2 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Hapus pencarian"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            {tabs.map((tab) => {
                                const isActive = selectedTab === tab.key;
                                return (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        onClick={() => setSelectedTab(tab.key)}
                                        className={`px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors cursor-pointer shrink-0 ${
                                            isActive
                                                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                                                : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-100'
                                        }`}
                                    >
                                        {tab.label} ({tab.count})
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {filteredRequests.length === 0 ? (
                        <div className="px-6 py-12 text-center bg-white">
                            <PlaneTakeoff className="w-10 h-10 mx-auto mb-2.5 text-gray-300" />
                            <p className="text-sm font-semibold text-gray-700">Tidak ada data riwayat pengajuan</p>
                            <p className="text-xs text-gray-500 mt-1">
                                {searchQuery.trim() !== ''
                                    ? `Tidak ditemukan hasil untuk "${searchQuery.trim()}".`
                                    : selectedTab !== 'Semua'
                                        ? `Belum ada pengajuan UC dengan status ${selectedTab}.`
                                        : 'Belum ada pengajuan UC yang tercatat.'}
                            </p>
                        </div>
                    ) : (
                        <>
                            <div className="divide-y divide-gray-200">
                                {paginatedRequests.map((req) => {
                                    const stInfo = getStatusInfo(req);
                                    const total = getRequestTotal(req);
                                    const isAcc =
                                        req.status === 'Disetujui' ||
                                        req.status === 'ACC' ||
                                        req.status === 'Dicairkan';
                                    const isTolak = req.status === 'Ditolak' || req.status === 'Tolak';
                                    const isRevisi = req.status === 'Direvisi' || req.status === 'Revisi';
                                    const isDibatalkan = req.status === 'Dibatalkan' || req.status === 'Batal';
                                    const isSelesai =
                                        req.status === 'Selesai' ||
                                        req.status === 'Selesai / Result Dikirim' ||
                                        (Boolean(req.result_report) && isAcc);
                                    const canDownloadPdfUc =
                                        isAcc || isSelesai || Boolean(req.result_report) || Boolean(req.approved_at);

                                    const isOwner = req.user_id === user?.id || req.created_by === user?.id;
                                    const isInitialOrPending =
                                        !req.status ||
                                        req.status === 'Menunggu' ||
                                        req.status === 'Pending' ||
                                        isRevisi;
                                    const isApprovedBeforeResult = isAcc && !req.result_report;

                                    const hasResult = Boolean(req.result_report && req.result_report.trim().length > 0);
                                    const isResultAcc =
                                        req.status === 'Selesai' ||
                                        (hasResult && (req.status === 'Disetujui' || req.status === 'ACC'));

                                    const canEdit =
                                        (isOwner || isAdmin) &&
                                        !isResultAcc &&
                                        !hasResult &&
                                        (isInitialOrPending || isApprovedBeforeResult) &&
                                        !isTolak &&
                                        !isDibatalkan;
                                    const canCancel =
                                        (isOwner || isAdmin) &&
                                        !isResultAcc &&
                                        !hasResult &&
                                        (isInitialOrPending || isApprovedBeforeResult) &&
                                        !isTolak &&
                                        !isDibatalkan;

                                    let photos = [];
                                    try {
                                        if (req.result_receipts) {
                                            const parsed = JSON.parse(req.result_receipts);
                                            if (Array.isArray(parsed)) photos = parsed;
                                        }
                                    } catch (e) {}

                                    const isExpanded = expandedRequest === req.id || selectedUc === req.id;
                                    const reqCompany = req.entity ? resolveUcCompanyInfo(req.entity, companies) : null;

                                    return (
                                        <div key={req.id} className="bg-white">
                                            {/* Baris Ringkasan */}
                                            <button
                                                type="button"
                                                onClick={() => setExpandedRequest(isExpanded ? null : req.id)}
                                                className={`w-full text-left px-4 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer ${
                                                    isExpanded ? 'bg-gray-50' : 'bg-white hover:bg-gray-50'
                                                }`}
                                            >
                                                <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                                                    <div className="w-10 h-10 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-sm shrink-0">
                                                        {req.user?.name?.charAt(0) || '?'}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <h4 className="font-bold text-gray-900 text-sm sm:text-base break-words leading-snug">
                                                                {req.user?.name || '-'}
                                                            </h4>
                                                            <span className="text-xs font-mono text-gray-500">
                                                                {req.request_number}
                                                            </span>
                                                        </div>
                                                        <div className="text-xs text-gray-600 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                                            <span className="font-semibold text-gray-800 capitalize">
                                                                {req.destination_city || '-'}
                                                            </span>
                                                            <span className="text-gray-300">|</span>
                                                            <span>
                                                                {req.departure_date} s/d {req.return_date} ({getDurationDays(req)} Hari)
                                                            </span>
                                                            {reqCompany && (
                                                                <>
                                                                    <span className="text-gray-300">|</span>
                                                                    <span className="text-gray-700 font-medium">{reqCompany.name}</span>
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className="flex items-center justify-between sm:justify-end gap-4 pl-[52px] sm:pl-0 pt-2 border-t border-gray-100 sm:pt-0 sm:border-t-0 shrink-0">
                                                    <div className="flex sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto gap-2 sm:gap-0.5">
                                                        <span className={`text-xs font-bold ${stInfo.color}`}>
                                                            {stInfo.label}
                                                        </span>
                                                        <span className="text-sm font-bold text-gray-900 tabular-nums whitespace-nowrap">
                                                            {formatRupiah(total)}
                                                        </span>
                                                    </div>
                                                    <ChevronDown
                                                        className={`w-5 h-5 text-gray-400 shrink-0 transition-transform duration-200 ease-snappy ${
                                                            isExpanded ? 'rotate-180 text-blue-600' : ''
                                                        }`}
                                                    />
                                                </div>
                                            </button>

                                            {/* Rincian Lengkap */}
                                            {isExpanded && (
                                                <div className="px-4 sm:px-6 py-5 border-t border-gray-200 bg-white space-y-5 animate-panel-enter">
                                                    {/* Informasi Utama Grid */}
                                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                                                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                                                            <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Perusahaan &amp; Divisi</p>
                                                            <div className="flex items-center gap-1.5 flex-wrap">
                                                                {reqCompany && (
                                                                    <CompanyMiniLogo
                                                                        logo={reqCompany.logo}
                                                                        fallbackLogo={reqCompany.fallbackLogo}
                                                                        alt={reqCompany.name}
                                                                    />
                                                                )}
                                                                <span className="font-semibold text-gray-900 break-words">
                                                                    {reqCompany ? reqCompany.name : '-'}
                                                                </span>
                                                            </div>
                                                            <p className="text-gray-600 mt-0.5">Divisi: {req.department || '-'}</p>
                                                        </div>

                                                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                                                            <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1 flex items-center gap-1">
                                                                <MapPin className="w-3.5 h-3.5 text-gray-400" /> Tujuan &amp; Jadwal
                                                            </p>
                                                            <p className="font-semibold text-gray-900 capitalize break-words">
                                                                {req.destination_city || '-'}
                                                            </p>
                                                            <p className="text-gray-600 mt-0.5 flex items-center gap-1">
                                                                <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                                                                <span>{req.departure_date} s/d {req.return_date} ({getDurationDays(req)} Hari)</span>
                                                            </p>
                                                        </div>

                                                        <div className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                                                            <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1 flex items-center gap-1">
                                                                <Car className="w-3.5 h-3.5 text-gray-400" /> Transportasi &amp; Pembayaran
                                                            </p>
                                                            <p className="font-semibold text-gray-900 break-words">
                                                                {req.transport_type || '-'} {req.vehicle_number ? `(${req.vehicle_number})` : ''}
                                                            </p>
                                                            <p className="text-gray-600 mt-0.5">
                                                                Skema: <strong className="text-gray-800">{req.payment_option || 'PANJAR BIAYA 50%'}</strong>
                                                            </p>
                                                        </div>

                                                        {req.companions && req.companions.length > 0 && (
                                                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 sm:col-span-2 lg:col-span-3">
                                                                <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1 flex items-center gap-1">
                                                                    <Users className="w-3.5 h-3.5 text-gray-400" /> Pendamping
                                                                </p>
                                                                <p className="text-gray-900 font-medium break-words">
                                                                    {formatCompanions(req.companions)}
                                                                </p>
                                                            </div>
                                                        )}

                                                        {req.description && (
                                                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 sm:col-span-2 lg:col-span-3">
                                                                <p className="text-[11px] font-semibold text-gray-500 uppercase mb-1">Keterangan</p>
                                                                <p className="text-gray-800 whitespace-pre-wrap break-words leading-relaxed">
                                                                    {req.description}
                                                                </p>
                                                            </div>
                                                        )}
                                                    </div>

                                                    {/* Rincian Item Estimasi Biaya */}
                                                    {req.items && req.items.length > 0 && (
                                                        <div className="border border-gray-200 rounded-xl overflow-hidden">
                                                            <div className="px-4 py-2.5 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                                                                <span className="text-xs font-bold text-gray-800 uppercase tracking-wide">
                                                                    Rincian Estimasi Biaya
                                                                </span>
                                                                <span className="text-xs font-semibold text-gray-500">
                                                                    {req.items.length} item
                                                                </span>
                                                            </div>
                                                            <div className="overflow-x-auto">
                                                                <table className="w-full text-xs">
                                                                    <thead>
                                                                        <tr className="bg-white border-b border-gray-200 text-gray-500">
                                                                            <th className="text-left font-semibold px-4 py-2">Item</th>
                                                                            <th className="text-center font-semibold px-4 py-2 whitespace-nowrap">Rincian</th>
                                                                            <th className="text-right font-semibold px-4 py-2 whitespace-nowrap">Subtotal</th>
                                                                        </tr>
                                                                    </thead>
                                                                    <tbody className="divide-y divide-gray-100">
                                                                        {req.items.map((item, idx) => (
                                                                            <tr key={idx} className="bg-white">
                                                                                <td className="px-4 py-2.5 font-medium text-gray-900 break-words">
                                                                                    {item.item_name}
                                                                                </td>
                                                                                <td className="px-4 py-2.5 text-center text-gray-600 whitespace-nowrap tabular-nums">
                                                                                    {item.quantity}x @ {formatRupiah(item.estimated_cost)}
                                                                                </td>
                                                                                <td className="px-4 py-2.5 text-right font-semibold text-gray-900 whitespace-nowrap tabular-nums">
                                                                                    {formatRupiah(item.total_cost || item.quantity * item.estimated_cost)}
                                                                                </td>
                                                                            </tr>
                                                                        ))}
                                                                    </tbody>
                                                                    <tfoot>
                                                                        <tr className="bg-gray-50 border-t border-gray-200">
                                                                            <td colSpan={2} className="px-4 py-2.5 font-bold text-gray-900">
                                                                                Total Estimasi Biaya
                                                                            </td>
                                                                            <td className="px-4 py-2.5 text-right font-bold text-gray-900 whitespace-nowrap tabular-nums">
                                                                                {formatRupiah(total)}
                                                                            </td>
                                                                        </tr>
                                                                    </tfoot>
                                                                </table>
                                                            </div>
                                                        </div>
                                                    )}

                                                    {/* Catatan Finance / Alasan Penolakan / Catatan Revisi */}
                                                    {req.finance_note && (
                                                        <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-300 text-xs space-y-1">
                                                            <div
                                                                className={`font-bold ${
                                                                    isTolak
                                                                        ? 'text-red-700'
                                                                        : isRevisi
                                                                            ? 'text-amber-700'
                                                                            : 'text-gray-800'
                                                                }`}
                                                            >
                                                                {isTolak
                                                                    ? 'Alasan Penolakan'
                                                                    : isRevisi
                                                                        ? 'Catatan Revisi'
                                                                        : 'Catatan Finance'}
                                                            </div>
                                                            <p className="whitespace-pre-wrap break-words text-gray-800 leading-relaxed">
                                                                {req.finance_note}
                                                            </p>
                                                        </div>
                                                    )}

                                                    {/* Bar Aksi */}
                                                    <div className="pt-3 border-t border-gray-200 flex flex-wrap items-center justify-between gap-2.5">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            {isAcc && !req.result_report && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openResultForm(req)}
                                                                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
                                                                >
                                                                    {selectedUc === req.id ? 'Tutup Form Result' : 'Isi Result & Nota'}
                                                                </button>
                                                            )}

                                                            {isRevisi && req.result_report && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openResultForm(req)}
                                                                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-colors cursor-pointer"
                                                                >
                                                                    {selectedUc === req.id ? 'Tutup Form' : 'Perbaiki Result & Nota'}
                                                                </button>
                                                            )}

                                                            {canEdit && (
                                                                <Link
                                                                    href={route('uc-requests.edit', req.id)}
                                                                    className="px-3.5 py-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 text-xs font-semibold rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                                                                    title="Edit Data Pengajuan UC"
                                                                >
                                                                    <Edit className="w-3.5 h-3.5 text-amber-600" /> Edit Pengajuan
                                                                </Link>
                                                            )}

                                                            {canCancel && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleCancel(req)}
                                                                    className="px-3.5 py-2 bg-white hover:bg-red-600 text-red-700 hover:text-white border border-red-300 hover:border-red-600 text-xs font-semibold rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                                                                    title="Batalkan Pengajuan UC"
                                                                >
                                                                    <Ban className="w-3.5 h-3.5" /> Batalkan
                                                                </button>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            {canDownloadPdfUc && (
                                                                <ExportDropdown
                                                                    pdfRoute={route('requests.uc.pdf', { id: req.id, without_result: 1 })}
                                                                    trigger={
                                                                        <button
                                                                            type="button"
                                                                            className="px-3.5 py-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 text-xs font-semibold rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                                                                            title="Pratinjau & Unduh PDF Formulir UC saja tanpa lampiran result"
                                                                        >
                                                                            <FileText className="w-3.5 h-3.5 text-red-600" /> Unduh PDF UC
                                                                        </button>
                                                                    }
                                                                />
                                                            )}

                                                            {(isSelesai || req.result_report) && (
                                                                <ExportDropdown
                                                                    pdfRoute={route('requests.uc.pdf', req.id)}
                                                                    trigger={
                                                                        <button
                                                                            type="button"
                                                                            className="px-3.5 py-2 bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 text-xs font-semibold rounded-xl shadow-sm transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                                                                            title="Pratinjau & Unduh PDF Formulir UC lengkap (+ Result & Nota)"
                                                                        >
                                                                            <FileCheck className="w-3.5 h-3.5 text-emerald-700" /> Unduh PDF + Result
                                                                        </button>
                                                                    }
                                                                />
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Form Input Result & Nota */}
                                                    {selectedUc === req.id && (
                                                        <div className="p-4 sm:p-5 bg-gray-50 border border-gray-200 rounded-2xl">
                                                            <h5 className="text-sm font-bold text-gray-900 mb-4">
                                                                Formulir Laporan Result &amp; Nota
                                                            </h5>
                                                            <form onSubmit={(e) => submitResult(e, req.id)} className="space-y-4">
                                                                <div>
                                                                    <InputLabel value="Hasil Result UC *" />
                                                                    <textarea
                                                                        className="mt-1 block w-full rounded-xl bg-white border-gray-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 text-sm text-gray-900"
                                                                        rows="3"
                                                                        value={resultData.result_summary}
                                                                        onChange={(e) => setResultData('result_summary', e.target.value)}
                                                                        placeholder="Tuliskan ringkasan hasil kegiatan dan agenda perjalanan dinas..."
                                                                    />
                                                                    <InputError message={resultErrors.result_summary} className="mt-1.5" />
                                                                </div>

                                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-white rounded-xl border border-gray-200">
                                                                    <div>
                                                                        <InputLabel value="Total Nota *" />
                                                                        <div className="mt-1">
                                                                            <CurrencyInput
                                                                                value={resultData.total_nota}
                                                                                onChange={handleTotalNotaChange}
                                                                                placeholder="0"
                                                                                className="rounded-xl border-gray-300 bg-white"
                                                                                required
                                                                            />
                                                                        </div>
                                                                        <InputError message={resultErrors.total_nota} className="mt-1" />
                                                                    </div>

                                                                    <div>
                                                                        <InputLabel value="Dibayarkan *" />
                                                                        <div className="mt-1">
                                                                            <CurrencyInput
                                                                                value={resultData.dibayarkan}
                                                                                onChange={handleDibayarkanChange}
                                                                                placeholder="0"
                                                                                className="rounded-xl border-gray-300 bg-white"
                                                                                required
                                                                            />
                                                                        </div>
                                                                        <p className="text-[11px] text-gray-500 mt-1">
                                                                            Dana awal yang diterima (Panjar / Full)
                                                                        </p>
                                                                        <InputError message={resultErrors.dibayarkan} className="mt-1" />
                                                                    </div>

                                                                    <div>
                                                                        <InputLabel value="Reimburse Sisa Dana" />
                                                                        <div className="mt-1">
                                                                            <CurrencyInput
                                                                                value={resultData.reimburse_sisa_dana}
                                                                                onChange={(val) => setResultData('reimburse_sisa_dana', val)}
                                                                                placeholder="0"
                                                                                className="rounded-xl border-gray-300 bg-white font-bold text-emerald-700"
                                                                            />
                                                                        </div>
                                                                        <p className="text-[11px] text-gray-500 mt-1">
                                                                            Otomatis terisi jika Total Nota lebih besar dari Dibayarkan
                                                                        </p>
                                                                        <InputError message={resultErrors.reimburse_sisa_dana} className="mt-1" />
                                                                    </div>

                                                                    <div>
                                                                        <InputLabel value="Pengembalian Dana" />
                                                                        <div className="mt-1">
                                                                            <CurrencyInput
                                                                                value={resultData.pengembalian_dana}
                                                                                onChange={(val) => setResultData('pengembalian_dana', val)}
                                                                                placeholder="0"
                                                                                className="rounded-xl border-gray-300 bg-white font-bold text-blue-700"
                                                                            />
                                                                        </div>
                                                                        <p className="text-[11px] text-gray-500 mt-1">
                                                                            Otomatis terisi jika Dibayarkan lebih besar dari Total Nota
                                                                        </p>
                                                                        <InputError message={resultErrors.pengembalian_dana} className="mt-1" />
                                                                    </div>
                                                                </div>

                                                                <div>
                                                                    <InputLabel value="Upload Foto Nota (Bisa lebih dari 1) *" />
                                                                    <div className="mt-1 flex items-center justify-center w-full">
                                                                        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-xl cursor-pointer bg-white hover:bg-gray-50 transition-colors">
                                                                            <div className="flex flex-col items-center justify-center py-4 px-3 text-center">
                                                                                <UploadCloud className="w-7 h-7 text-gray-400 mb-1.5" />
                                                                                <p className="mb-0.5 text-xs sm:text-sm font-semibold text-gray-700">
                                                                                    Klik untuk memilih foto nota
                                                                                </p>
                                                                                <p className="text-xs text-gray-500">Format: PNG, JPG (Bisa pilih beberapa file)</p>
                                                                            </div>
                                                                            <input
                                                                                type="file"
                                                                                className="hidden"
                                                                                multiple
                                                                                accept="image/*"
                                                                                onChange={handleFileChange}
                                                                            />
                                                                        </label>
                                                                    </div>

                                                                    {previewUrls.length > 0 && (
                                                                        <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                                                                            {previewUrls.map((url, i) => (
                                                                                <div
                                                                                    key={i}
                                                                                    className="relative rounded-xl overflow-hidden border border-gray-200 aspect-square bg-white shadow-sm"
                                                                                >
                                                                                    <img
                                                                                        src={url}
                                                                                        alt={`Preview ${i + 1}`}
                                                                                        className="w-full h-full object-cover"
                                                                                    />
                                                                                    <button
                                                                                        type="button"
                                                                                        onClick={() => removeFile(i)}
                                                                                        aria-label="Hapus foto nota"
                                                                                        className="absolute top-1.5 right-1.5 bg-red-600 hover:bg-red-700 text-white p-1 rounded-full shadow-sm cursor-pointer"
                                                                                    >
                                                                                        <X className="w-3.5 h-3.5" />
                                                                                    </button>
                                                                                </div>
                                                                            ))}
                                                                        </div>
                                                                    )}

                                                                    {resultData.receipt_photos.length > 0 && (
                                                                        <p className="text-xs font-semibold text-emerald-700 mt-2.5 flex items-center gap-1.5">
                                                                            <FileImage className="w-4 h-4" />
                                                                            {resultData.receipt_photos.length} file nota siap dikirim
                                                                        </p>
                                                                    )}
                                                                    <InputError message={resultErrors.receipt_photos} className="mt-1.5" />
                                                                </div>

                                                                <div className="flex justify-end gap-2 pt-1">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => setSelectedUc(null)}
                                                                        className="px-4 py-2 bg-white hover:bg-gray-100 text-gray-700 border border-gray-300 font-semibold text-xs rounded-xl cursor-pointer transition-colors"
                                                                    >
                                                                        Batal
                                                                    </button>
                                                                    <PrimaryButton disabled={resultProcessing || isCompressingPhotos}>
                                                                        {isCompressingPhotos ? 'Memproses Foto...' : 'Kirim Laporan Result'}
                                                                    </PrimaryButton>
                                                                </div>
                                                            </form>
                                                        </div>
                                                    )}

                                                    {/* Hasil Perjalanan / Result yang Sudah Dikirim */}
                                                    {req.result_report && (
                                                        <div className="bg-gray-50 border border-gray-200 p-4 rounded-xl space-y-3.5">
                                                            <div>
                                                                <div className="text-xs font-bold text-gray-900 uppercase tracking-wide mb-1">
                                                                    Hasil Perjalanan / Result
                                                                </div>
                                                                <p className="text-xs sm:text-sm text-gray-700 whitespace-pre-wrap break-words leading-relaxed">
                                                                    {req.result_report}
                                                                </p>
                                                            </div>

                                                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-3 border-t border-gray-200 text-xs">
                                                                <div className="bg-white p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2 sm:block">
                                                                    <span className="text-gray-500 text-[11px] font-medium sm:block">Total Nota</span>
                                                                    <span className="font-bold text-gray-900 tabular-nums shrink-0 sm:mt-0.5 sm:block">
                                                                        {formatRupiah(req.total_nota)}
                                                                    </span>
                                                                </div>
                                                                <div className="bg-white p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2 sm:block">
                                                                    <span className="text-gray-500 text-[11px] font-medium sm:block">Dibayarkan</span>
                                                                    <span className="font-bold text-gray-900 tabular-nums shrink-0 sm:mt-0.5 sm:block">
                                                                        {formatRupiah(req.dibayarkan)}
                                                                    </span>
                                                                </div>
                                                                <div className="bg-white p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2 sm:block">
                                                                    <span className="text-gray-500 text-[11px] font-medium sm:block">Reimburse Sisa Dana</span>
                                                                    <span
                                                                        className={`font-bold tabular-nums shrink-0 sm:mt-0.5 sm:block ${
                                                                            Number(req.reimburse_sisa_dana) > 0
                                                                                ? 'text-emerald-700'
                                                                                : 'text-gray-500'
                                                                        }`}
                                                                    >
                                                                        {formatRupiah(req.reimburse_sisa_dana)}
                                                                    </span>
                                                                </div>
                                                                <div className="bg-white p-3 rounded-xl border border-gray-200 flex items-center justify-between gap-2 sm:block">
                                                                    <span className="text-gray-500 text-[11px] font-medium sm:block">Pengembalian Dana</span>
                                                                    <span
                                                                        className={`font-bold tabular-nums shrink-0 sm:mt-0.5 sm:block ${
                                                                            Number(req.pengembalian_dana) > 0
                                                                                ? 'text-blue-700'
                                                                                : 'text-gray-500'
                                                                        }`}
                                                                    >
                                                                        {formatRupiah(req.pengembalian_dana)}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            {photos.length > 0 && (
                                                                <div className="pt-3 border-t border-gray-200 flex gap-2 flex-wrap items-center">
                                                                    <span className="text-xs text-gray-600 font-semibold">Bukti Nota:</span>
                                                                    {photos.map((photo, i) => {
                                                                        const normalizedPhoto = photo.replace('://i.ibb.co/', '://i.ibb.co.com/');
                                                                        const photoUrl = normalizedPhoto.startsWith('http')
                                                                            ? normalizedPhoto.includes('i.ibb.co')
                                                                                ? `https://wsrv.nl/?url=${encodeURIComponent(normalizedPhoto)}`
                                                                                : normalizedPhoto
                                                                            : `/storage/${normalizedPhoto.replace(/^\/+/, '')}`;
                                                                        return (
                                                                            <button
                                                                                key={i}
                                                                                type="button"
                                                                                onClick={() =>
                                                                                    setPreviewImage({
                                                                                        url: photoUrl,
                                                                                        title: `Nota ${i + 1} (${req.destination_city || ''})`,
                                                                                    })
                                                                                }
                                                                                className="px-3 py-1.5 rounded-xl bg-white hover:bg-gray-100 text-gray-800 border border-gray-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                                                                            >
                                                                                <FileImage className="w-3.5 h-3.5 text-blue-600" />
                                                                                Lihat Nota {i + 1}
                                                                            </button>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            <ClientPagination
                                total={filteredRequests.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                                perPageOptions={[10, 20, 50, 100]}
                                alwaysShow={true}
                            />
                        </>
                    )}
                </div>
            </div>

            {/* Modal Pop-up Lihat Nota dengan Latar Blur */}
            <Modal show={Boolean(previewImage)} onClose={() => setPreviewImage(null)} maxWidth="3xl">
                {previewImage && (
                    <div className="flex flex-col bg-white">
                        <div className="flex justify-between items-center gap-2 px-4 sm:px-6 py-3.5 border-b border-gray-200 bg-gray-50">
                            <h3 className="font-bold text-gray-900 flex items-center gap-2 text-sm sm:text-base min-w-0">
                                <FileImage className="w-5 h-5 text-blue-600 shrink-0" />
                                <span className="truncate">{previewImage.title || 'Foto Nota'}</span>
                            </h3>
                            <div className="flex items-center gap-2 shrink-0">
                                <a
                                    href={previewImage.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-xs text-white font-semibold px-3 py-1.5 bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors inline-flex items-center gap-1.5"
                                >
                                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                    <span className="hidden sm:inline">Buka Tab Baru</span>
                                    <span className="sm:hidden">Buka</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setPreviewImage(null)}
                                    className="text-gray-600 hover:text-gray-900 hover:bg-gray-200 p-1.5 rounded-xl transition-colors cursor-pointer"
                                    title="Tutup"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                        <div className="p-4 sm:p-6 overflow-auto flex items-center justify-center bg-gray-100 min-h-[300px]">
                            <img
                                src={previewImage.url}
                                alt={previewImage.title || 'Nota'}
                                className="max-h-[72vh] w-auto max-w-full object-contain rounded-xl shadow-sm border border-gray-200 bg-white"
                            />
                        </div>
                    </div>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}
