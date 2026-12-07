import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ExportDropdown from '@/Components/ExportDropdown';
import ClientPagination from '@/Components/ClientPagination';
import Modal from '@/Components/Modal';
import { Head, useForm, usePage, router } from '@inertiajs/react';
import {
    FileCheck,
    X,
    Loader2,
    CheckCircle,
    RotateCcw,
    XCircle,
    FileImage,
    ExternalLink,
    PlaneTakeoff,
    FileText,
    CheckCircle2,
    Clock,
    Receipt,
    Search,
    Building,
    Download,
    Eye,
    Plus,
} from 'lucide-react';
import Swal from 'sweetalert2';
import { useState, useMemo, useEffect } from 'react';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import CustomSelect from '@/Components/CustomSelect';
import CurrencyInput from '@/Components/CurrencyInput';
import InputError from '@/Components/InputError';

const escapeHtml = (val) =>
    String(val ?? '').replace(/[&<>"']/g, (ch) => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;',
    }[ch]));

const getAvatarColor = () => 'bg-slate-800';

const getInitials = (name = '') => {
    const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const resolveReceiptUrl = (photo) => {
    if (!photo || typeof photo !== 'string') return '';
    const normalized = photo.replace('://i.ibb.co/', '://i.ibb.co.com/');
    if (normalized.startsWith('http')) {
        return normalized.includes('i.ibb.co')
            ? `https://wsrv.nl/?url=${encodeURIComponent(normalized)}`
            : normalized;
    }
    return `/storage/${normalized.replace(/^\/+/, '')}`;
};

const parsePhotos = (raw) => {
    if (!raw) return [];
    if (Array.isArray(raw)) return raw;
    try {
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
        return [];
    }
};

export default function UcApproval({
    requests = [],
    isAdmin = false,
    companies = [],
    savedPt = '',
    isCompanyRestricted = false,
}) {
    const user = usePage().props.auth.user;
    const storageKey = 'uc_approval_selected_pt_' + (user?.id || 'default');

    const isPtAllowedInView = (ptValue) => {
        if (!ptValue) return true;
        if (!isCompanyRestricted) return true;
        const target = String(ptValue).trim().toLowerCase();
        const inRequests = (requests || []).some((r) => r?.entity && r.entity.trim().toLowerCase() === target);
        const inCompanies = (companies || []).some((c) => c?.name && c.name.trim().toLowerCase() === target);
        return inRequests || inCompanies;
    };

    const getInitialPt = () => {
        if (savedPt && isPtAllowedInView(savedPt)) return savedPt;
        try {
            const cached = localStorage.getItem(storageKey) || localStorage.getItem('uc_approval_selected_pt') || '';
            if (cached && isPtAllowedInView(cached)) {
                return cached;
            }
            if (cached) {
                localStorage.removeItem(storageKey);
                localStorage.removeItem('uc_approval_selected_pt');
            }
            return '';
        } catch (e) {
            return '';
        }
    };

    const [selectedRequest, setSelectedRequest] = useState(null);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [previewImage, setPreviewImage] = useState(null);
    const [modalSource, setModalSource] = useState('uc');
    const [selectedPt, setSelectedPt] = useState(getInitialPt);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeSection, setActiveSection] = useState('uc');
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(20);

    const handlePtChange = (val) => {
        setSelectedPt(val);
        setCurrentPage(1);
        try {
            if (val) {
                localStorage.setItem(storageKey, val);
                localStorage.setItem('uc_approval_selected_pt', val);
            } else {
                localStorage.removeItem(storageKey);
                localStorage.removeItem('uc_approval_selected_pt');
            }
        } catch (e) {}

        try {
            if (window.axios) {
                window.axios.post(route('requests.uc.approval.preference'), { pt: val }).catch(() => {});
            }
        } catch (e) {}
    };

    const { data, setData, post, processing, reset, errors, transform } = useForm({
        status: '',
        items: [],
        approved_gas_cost: '',
        approved_meals_cost: '',
        approved_accommodation_cost: '',
        finance_note: '',
        total_nota: '',
        dibayarkan: '',
        reimburse_sisa_dana: '',
        pengembalian_dana: '',
    });

    const formatRupiah = (number) => {
        return new Intl.NumberFormat('id-ID', {
            style: 'currency',
            currency: 'IDR',
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
        }).format(Number(number) || 0);
    };

    const parseNominal = (val) => {
        if (val === null || val === undefined || val === '') return 0;
        if (typeof val === 'number') return isNaN(val) ? 0 : val;
        let s = String(val).trim();
        if (/^\d+\.\d{1,2}$/.test(s)) {
            return parseFloat(s) || 0;
        }
        if (s.includes(',')) {
            s = s.split(',')[0];
        }
        const cleanDigits = s.replace(/[^0-9]/g, '');
        return parseFloat(cleanDigits) || 0;
    };

    const calculateItemsTotal = (items) => {
        if (!items || !items.length) return 0;
        return items.reduce(
            (sum, item) => sum + parseNominal(item.total_cost || item.quantity * parseNominal(item.estimated_cost)),
            0
        );
    };

    const getRequestTotal = (req) => {
        if (!req) return 0;
        if (req.items && req.items.length > 0) {
            return calculateItemsTotal(req.items);
        }
        return (
            (parseFloat(req.estimated_gas_cost) || 0) +
            (parseFloat(req.estimated_meals_cost) || 0) +
            (parseFloat(req.estimated_accommodation_cost) || 0) +
            (parseFloat(req.flight_ticket_cost) || 0) +
            (parseFloat(req.ship_ticket_cost) || 0)
        );
    };

    const isCompletedResult = (req) => {
        if (!req) return false;
        return req.status === 'Selesai' || req.status === 'Ditolak' || req.status === 'Tolak';
    };

    const isUcInitialPending = (req) => {
        if (!req) return false;
        if (isCompletedResult(req)) return false;
        if (
            req.status === 'Disetujui' ||
            req.status === 'ACC' ||
            req.status === 'Selesai / Result Dikirim' ||
            req.status === 'Dibatalkan' ||
            req.status === 'Batal' ||
            req.status === 'Ditolak' ||
            req.status === 'Tolak'
        ) {
            return false;
        }
        if (req.result_report && req.result_report.trim().length > 0) {
            return false;
        }
        return true;
    };

    const isResultPending = (req) => {
        if (!req) return false;
        if (
            req.status === 'Dibatalkan' ||
            req.status === 'Batal' ||
            req.status === 'Ditolak' ||
            req.status === 'Tolak'
        ) {
            return false;
        }
        return !isCompletedResult(req) && !isUcInitialPending(req);
    };

    const ptOptions = useMemo(() => {
        const counts = {};
        (requests || []).forEach((r) => {
            const entity = r && r.entity && r.entity.trim() ? r.entity.trim() : null;
            if (entity) {
                counts[entity] = (counts[entity] || 0) + 1;
            }
        });

        const options = Object.keys(counts)
            .sort()
            .map((entity) => ({
                value: entity,
                label: `${entity} (${counts[entity]})`,
                count: counts[entity],
            }));

        if (
            selectedPt &&
            isPtAllowedInView(selectedPt) &&
            !options.some((o) => o.value.trim().toLowerCase() === selectedPt.trim().toLowerCase())
        ) {
            options.unshift({
                value: selectedPt,
                label: `${selectedPt} (0)`,
                count: 0,
            });
        }

        return options;
    }, [requests, selectedPt, companies, isCompanyRestricted]);

    const ptFilteredRequests = useMemo(() => {
        if (!selectedPt) return requests || [];
        return (requests || []).filter((r) => {
            if (!r || !r.entity) return false;
            return r.entity.trim().toLowerCase() === selectedPt.trim().toLowerCase();
        });
    }, [requests, selectedPt]);

    const ucAll = useMemo(() => ptFilteredRequests.filter(isUcInitialPending), [ptFilteredRequests]);
    const resultAll = useMemo(() => ptFilteredRequests.filter(isResultPending), [ptFilteredRequests]);
    const completedAll = useMemo(() => ptFilteredRequests.filter(isCompletedResult), [ptFilteredRequests]);

    const applySearch = (list) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return list;
        return list.filter((req) => {
            const hay = [
                req.request_number,
                req.user?.name,
                req.department,
                req.entity,
                req.destination_city,
                req.result_report,
                req.status,
            ]
                .filter(Boolean)
                .join(' ')
                .toLowerCase();
            return hay.includes(q);
        });
    };

    const ucRequests = useMemo(() => applySearch(ucAll), [ucAll, searchQuery]);
    const pendingResultRequests = useMemo(() => applySearch(resultAll), [resultAll, searchQuery]);
    const completedResultRequests = useMemo(() => applySearch(completedAll), [completedAll, searchQuery]);

    const readyResultCount = useMemo(
        () =>
            resultAll.filter((req) => {
                const photos = parsePhotos(req.result_receipts);
                return Boolean(
                    (req.result_report && req.result_report.trim().length > 0) ||
                        photos.length > 0 ||
                        req.status === 'Selesai / Result Dikirim'
                );
            }).length,
        [resultAll]
    );

    useEffect(() => {
        setCurrentPage(1);
    }, [activeSection, searchQuery, selectedPt]);

    const activeList =
        activeSection === 'uc'
            ? ucRequests
            : activeSection === 'result'
                ? pendingResultRequests
                : completedResultRequests;

    const paginatedList = useMemo(() => {
        const start = (currentPage - 1) * itemsPerPage;
        return activeList.slice(start, start + itemsPerPage);
    }, [activeList, currentPage, itemsPerPage]);

    const openModal = (req, defaultStatus = null, source = null) => {
        setSelectedRequest(req);
        const determinedSource =
            source || (isCompletedResult(req) ? 'completed' : isResultPending(req) ? 'result' : 'uc');
        setModalSource(determinedSource);

        let initialItems = [];
        if (req.items && req.items.length > 0) {
            initialItems = req.items.map((item) => ({
                item_name: item.item_name || '',
                quantity: item.quantity || 1,
                estimated_cost: parseNominal(item.estimated_cost),
            }));
        } else {
            if (req.estimated_gas_cost) {
                initialItems.push({
                    item_name: 'BBM / Bensin',
                    quantity: 1,
                    estimated_cost: parseNominal(req.estimated_gas_cost),
                });
            }
            if (req.estimated_meals_cost) {
                initialItems.push({
                    item_name: 'Uang Makan / Konsumsi',
                    quantity: 1,
                    estimated_cost: parseNominal(req.estimated_meals_cost),
                });
            }
            if (req.estimated_accommodation_cost) {
                initialItems.push({
                    item_name: 'Penginapan / Hotel',
                    quantity: 1,
                    estimated_cost: parseNominal(req.estimated_accommodation_cost),
                });
            }
            if (req.flight_ticket_cost) {
                initialItems.push({
                    item_name: 'Tiket Pesawat',
                    quantity: 1,
                    estimated_cost: parseNominal(req.flight_ticket_cost),
                });
            }
            if (req.ship_ticket_cost) {
                initialItems.push({
                    item_name: 'Tiket Kapal',
                    quantity: 1,
                    estimated_cost: parseNominal(req.ship_ticket_cost),
                });
            }
            if (initialItems.length === 0) {
                initialItems = [{ item_name: '', quantity: 1, estimated_cost: '' }];
            }
        }

        let initialStatus = defaultStatus;
        if (!initialStatus) {
            if (req.status === 'Ditolak' || req.status === 'Tolak') {
                initialStatus = 'Ditolak';
            } else if (req.status === 'Direvisi' || req.status === 'Revisi') {
                initialStatus = 'Direvisi';
            } else if (determinedSource === 'result' || req.status === 'Selesai') {
                initialStatus = 'Selesai';
            } else {
                initialStatus = 'Disetujui';
            }
        }

        setData({
            status: initialStatus,
            items: initialItems,
            approved_gas_cost: req.approved_gas_cost || '',
            approved_meals_cost: req.approved_meals_cost || '',
            approved_accommodation_cost: req.approved_accommodation_cost || '',
            finance_note: req.finance_note || '',
            total_nota: req.total_nota || '',
            dibayarkan: req.dibayarkan || '',
            reimburse_sisa_dana: req.reimburse_sisa_dana || '',
            pengembalian_dana: req.pengembalian_dana || '',
        });
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setSelectedRequest(null);
        reset();
    };

    const handleItemChange = (index, field, value) => {
        setData(
            'items',
            data.items.map((item, i) => (i === index ? { ...item, [field]: value } : item))
        );
    };

    const addItem = () => {
        setData('items', [...data.items, { item_name: '', quantity: 1, estimated_cost: '' }]);
    };

    const removeItem = (index) => {
        if (data.items.length > 1) {
            setData(
                'items',
                data.items.filter((_, i) => i !== index)
            );
        }
    };

    const currentTotalApproved = (data.items || []).reduce((sum, item) => {
        const qty = parseFloat(item.quantity) || 0;
        const rawCost = parseNominal(item.estimated_cost);
        return sum + qty * rawCost;
    }, 0);

    const submitApproval = (statusChoice) => {
        let finalStatus = statusChoice || data.status || 'Disetujui';

        if (modalSource === 'result' && (finalStatus === 'Disetujui' || finalStatus === 'ACC')) {
            finalStatus = 'Selesai';
        }

        let cleanedItems = [];
        if (modalSource === 'uc') {
            cleanedItems = (data.items || []).map((it) => ({
                item_name: (it.item_name || '').trim(),
                quantity: Math.max(1, parseInt(it.quantity) || 1),
                estimated_cost: parseNominal(it.estimated_cost),
            }));

            const emptyItemIndex = cleanedItems.findIndex((it) => !it.item_name);
            if (emptyItemIndex !== -1) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Rincian Belum Lengkap',
                    text: `Nama item ke-${emptyItemIndex + 1} belum diisi. Silakan lengkapi atau hapus item tersebut sebelum melanjutkan.`,
                });
                return;
            }

            if (cleanedItems.length === 0) {
                Swal.fire({
                    icon: 'warning',
                    title: 'Rincian Kosong',
                    text: 'Minimal harus ada 1 item estimasi biaya.',
                });
                return;
            }
        }

        setData('status', finalStatus);
        transform((currData) => ({
            ...currData,
            status: finalStatus,
            items: modalSource === 'uc' ? cleanedItems : currData.items,
        }));

        post(route('requests.uc.approval.update', selectedRequest.id), {
            preserveScroll: true,
            onSuccess: () => {
                closeModal();
                let label = 'disetujui (ACC)';
                if (finalStatus === 'Selesai') label = 'disetujui selesai (ACC)';
                else if (finalStatus === 'Direvisi' || finalStatus === 'Revisi') label = 'diminta revisi';
                else if (finalStatus === 'Ditolak' || finalStatus === 'Tolak') label = 'ditolak';
                Swal.fire({
                    icon: 'success',
                    title: 'Berhasil!',
                    text: `Pengajuan UC berhasil ${label}`,
                    timer: 1500,
                    showConfirmButton: false,
                    customClass: { popup: 'rounded-2xl' },
                });
            },
            onError: (errs) => {
                const firstErr = Object.values(errs || {})[0];
                Swal.fire({
                    icon: 'error',
                    title: 'Gagal Menyimpan',
                    text:
                        typeof firstErr === 'string'
                            ? firstErr
                            : 'Terjadi kesalahan saat memproses data. Silakan periksa kembali formulir.',
                    customClass: { popup: 'rounded-2xl' },
                });
            },
        });
    };

    const getStatusText = (req, context = 'uc') => {
        if (!req) return { label: '-', color: 'text-slate-500 font-bold', dot: 'bg-slate-400' };
        const s = typeof req === 'string' ? req : req.status || 'Menunggu';

        if (s === 'Ditolak' || s === 'Tolak') {
            return { label: 'Ditolak', color: 'text-red-700 font-bold', dot: 'bg-red-600' };
        }
        if (s === 'Dibatalkan' || s === 'Batal') {
            return { label: 'Dibatalkan', color: 'text-slate-500 font-bold', dot: 'bg-slate-400' };
        }
        if (context === 'completed' || s === 'Selesai') {
            return { label: 'ACC (Selesai)', color: 'text-emerald-700 font-bold', dot: 'bg-emerald-600' };
        }
        if (context === 'result' || (typeof req === 'object' && isResultPending(req))) {
            if (s === 'Selesai / Result Dikirim') {
                return { label: 'Result Dikirim', color: 'text-blue-700 font-bold', dot: 'bg-blue-600' };
            }
            if (s === 'Direvisi' || s === 'Revisi') {
                return { label: 'Result Direvisi', color: 'text-amber-700 font-bold', dot: 'bg-amber-600' };
            }
            if (typeof req === 'object' && req.result_report && req.result_report.trim().length > 0) {
                return { label: 'Result Dikirim', color: 'text-blue-700 font-bold', dot: 'bg-blue-600' };
            }
            return { label: 'Menunggu Result', color: 'text-slate-600 font-semibold', dot: 'bg-slate-400' };
        }
        if (s === 'Disetujui' || s === 'ACC') {
            return { label: 'ACC', color: 'text-emerald-700 font-bold', dot: 'bg-emerald-600' };
        }
        if (s === 'Direvisi' || s === 'Revisi') {
            return { label: 'Revisi', color: 'text-amber-700 font-bold', dot: 'bg-amber-600' };
        }
        if (s === 'Dicairkan') {
            return { label: 'Dicairkan', color: 'text-blue-700 font-bold', dot: 'bg-blue-600' };
        }
        return { label: s, color: 'text-amber-700 font-bold', dot: 'bg-amber-500' };
    };

    const handleRowAction = (req, actionType, source = 'uc') => {
        const isResultSource = source === 'result';
        const reqLabel = isResultSource ? 'Result UC' : 'Pengajuan UC';

        if (actionType === 'Disetujui') {
            const nextStatus = isResultSource ? 'Selesai' : 'Disetujui';
            const actionTitle = isResultSource ? 'ACC Result UC?' : 'ACC Pengajuan UC?';
            const actionText = isResultSource
                ? 'Result UC akan disetujui dan dipindahkan ke daftar Selesai.'
                : 'Pengajuan UC akan disetujui dan dipindahkan ke daftar Pengajuan Result.';

            Swal.fire({
                title: actionTitle,
                html: `
                    <div class="text-left text-sm space-y-1.5 p-3 bg-gray-50 rounded-xl border border-gray-200">
                        <p><span class="text-gray-500">No. Request:</span> <strong>${escapeHtml(req.request_number)}</strong></p>
                        <p><span class="text-gray-500">Pengaju:</span> <strong>${escapeHtml(req.user?.name || '-')}</strong> (${escapeHtml(req.department || '-')})</p>
                        <p><span class="text-gray-500">Tujuan:</span> <strong>${escapeHtml(req.destination_city || '-')}</strong></p>
                        <p><span class="text-gray-500">Total Biaya:</span> <strong>${escapeHtml(formatRupiah(req.approved_gas_cost || getRequestTotal(req)))}</strong></p>
                        ${req.result_report ? `<p><span class="text-gray-500">Laporan:</span> <span class="italic text-gray-700 block mt-0.5 line-clamp-2">${escapeHtml(req.result_report)}</span></p>` : ''}
                        <p class="text-xs text-blue-700 font-semibold pt-1">${actionText}</p>
                    </div>
                `,
                icon: 'question',
                showCancelButton: true,
                showDenyButton: true,
                confirmButtonColor: '#059669',
                denyButtonColor: '#2563eb',
                cancelButtonColor: '#6b7280',
                confirmButtonText: 'Ya, ACC Sekarang',
                denyButtonText: 'Periksa / Ubah Rincian',
                cancelButtonText: 'Batal',
                customClass: { popup: 'rounded-2xl' },
            }).then((result) => {
                if (result.isConfirmed) {
                    router.post(
                        route('requests.uc.approval.update', req.id),
                        {
                            status: nextStatus,
                            items: req.items && req.items.length > 0 ? req.items : undefined,
                            approved_gas_cost: req.approved_gas_cost || getRequestTotal(req),
                            finance_note: req.finance_note || '',
                        },
                        {
                            preserveScroll: true,
                            onSuccess: () => {
                                Swal.fire({
                                    icon: 'success',
                                    title: 'Berhasil!',
                                    text: `${reqLabel} berhasil di-ACC`,
                                    timer: 1500,
                                    showConfirmButton: false,
                                    customClass: { popup: 'rounded-2xl' },
                                });
                            },
                        }
                    );
                } else if (result.isDenied) {
                    openModal(req, nextStatus, source);
                }
            });
        } else if (actionType === 'Ditolak') {
            Swal.fire({
                title: `Tolak ${reqLabel}?`,
                text: `${reqLabel} ${req.request_number} dari ${req.user?.name || '-'} akan ditolak.`,
                input: 'textarea',
                inputPlaceholder: 'Tuliskan alasan penolakan di sini...',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                cancelButtonColor: '#6b7280',
                confirmButtonText: 'Ya, Tolak',
                cancelButtonText: 'Batal',
                customClass: { popup: 'rounded-2xl' },
                inputValidator: (val) => {
                    if (!val || !val.trim()) {
                        return 'Alasan penolakan wajib diisi!';
                    }
                },
            }).then((result) => {
                if (result.isConfirmed) {
                    router.post(
                        route('requests.uc.approval.update', req.id),
                        {
                            status: 'Ditolak',
                            finance_note: result.value || req.finance_note || '',
                        },
                        {
                            preserveScroll: true,
                            onSuccess: () => {
                                Swal.fire({
                                    icon: 'success',
                                    title: 'Berhasil!',
                                    text: `${reqLabel} berhasil ditolak`,
                                    timer: 1500,
                                    showConfirmButton: false,
                                    customClass: { popup: 'rounded-2xl' },
                                });
                            },
                        }
                    );
                }
            });
        } else if (actionType === 'Direvisi') {
            Swal.fire({
                title: `Minta Revisi ${reqLabel}?`,
                text: `Masukkan catatan bagian yang perlu direvisi untuk ${req.request_number}:`,
                input: 'textarea',
                inputPlaceholder: 'Tuliskan rincian apa yang perlu diperbaiki...',
                icon: 'warning',
                showCancelButton: true,
                confirmButtonColor: '#d97706',
                cancelButtonColor: '#6b7280',
                confirmButtonText: 'Kirim Revisi',
                cancelButtonText: 'Batal',
                customClass: { popup: 'rounded-2xl' },
                inputValidator: (val) => {
                    if (!val || !val.trim()) {
                        return 'Catatan revisi wajib diisi!';
                    }
                },
            }).then((result) => {
                if (result.isConfirmed) {
                    router.post(
                        route('requests.uc.approval.update', req.id),
                        {
                            status: 'Direvisi',
                            finance_note: result.value,
                        },
                        {
                            preserveScroll: true,
                            onSuccess: () => {
                                Swal.fire({
                                    icon: 'success',
                                    title: 'Berhasil!',
                                    text: `Permintaan revisi ${reqLabel} berhasil dikirim`,
                                    timer: 1500,
                                    showConfirmButton: false,
                                    customClass: { popup: 'rounded-2xl' },
                                });
                            },
                        }
                    );
                }
            });
        }
    };

    return (
        <AuthenticatedLayout
            user={user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-slate-900 leading-tight">Persetujuan UC</h2>}
        >
            <Head title="Persetujuan UC" />

            <div className="pb-8 pt-1 space-y-5">
                {/* Command Hero Banner */}
                <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-md border border-slate-800">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                            <div className="w-12 h-12 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 flex items-center justify-center shrink-0">
                                <FileCheck className="w-6 h-6" />
                            </div>
                            <div className="min-w-0">
                                <h1 className="text-lg sm:text-2xl font-bold text-white tracking-tight">
                                    Persetujuan Upcountry (UC)
                                </h1>
                                <p className="mt-0.5 text-xs sm:text-sm text-slate-300">
                                    Review pengajuan biaya perjalanan dinas, verifikasi result beserta bukti nota, dan unduh dokumen PDF.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
                            <div className="w-full sm:w-64">
                                <CustomSelect
                                    value={selectedPt}
                                    onChange={handlePtChange}
                                    icon={Building}
                                    options={[
                                        { value: '', label: `Semua PT (${requests?.length || 0})` },
                                        ...ptOptions,
                                    ]}
                                    placeholder="Pilih PT..."
                                />
                            </div>

                            <ExportDropdown
                                pdfRoute={route('requests.uc.approval.export.pdf', selectedPt ? { pt: selectedPt } : {})}
                                excelRoute={route('requests.uc.approval.export.excel', selectedPt ? { pt: selectedPt } : {})}
                                trigger={
                                    <button
                                        type="button"
                                        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[42px] bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 rounded-xl font-semibold text-xs sm:text-sm transition-colors shadow-sm w-full sm:w-auto whitespace-nowrap cursor-pointer"
                                    >
                                        <Download className="w-4 h-4 text-slate-300 shrink-0" />
                                        Unduh
                                    </button>
                                }
                            />
                        </div>
                    </div>
                </div>

                {/* 3 Kartu Navigasi Bagian (Tenang, Tanpa Warna Pelangi) */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
                    <button
                        type="button"
                        onClick={() => setActiveSection('uc')}
                        className={`text-left rounded-2xl p-4 border transition-all duration-150 ease-snappy cursor-pointer flex items-center gap-3.5 shadow-sm ${
                            activeSection === 'uc'
                                ? 'bg-white border-blue-600 ring-1 ring-blue-600'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                    >
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            activeSection === 'uc'
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                        }`}>
                            <PlaneTakeoff className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className={`text-[11px] font-bold uppercase tracking-wide truncate ${
                                activeSection === 'uc' ? 'text-blue-700' : 'text-slate-500'
                            }`}>
                                Daftar Pengajuan UC
                            </p>
                            <p className="text-2xl font-extrabold text-slate-900 tabular-nums leading-tight mt-0.5">
                                {ucAll.length}
                            </p>
                            <p className="text-xs text-slate-500 truncate">Menunggu ACC biaya awal</p>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveSection('result')}
                        className={`text-left rounded-2xl p-4 border transition-all duration-150 ease-snappy cursor-pointer flex items-center gap-3.5 shadow-sm ${
                            activeSection === 'result'
                                ? 'bg-white border-blue-600 ring-1 ring-blue-600'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                    >
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            activeSection === 'result'
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                        }`}>
                            <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className={`text-[11px] font-bold uppercase tracking-wide truncate ${
                                activeSection === 'result' ? 'text-blue-700' : 'text-slate-500'
                            }`}>
                                Daftar Pengajuan Result
                            </p>
                            <p className="text-2xl font-extrabold text-slate-900 tabular-nums leading-tight mt-0.5">
                                {resultAll.length}
                            </p>
                            <p className="text-xs text-slate-500 truncate">
                                {readyResultCount} siap review, {Math.max(0, resultAll.length - readyResultCount)} menunggu nota
                            </p>
                        </div>
                    </button>

                    <button
                        type="button"
                        onClick={() => setActiveSection('completed')}
                        className={`text-left rounded-2xl p-4 border transition-all duration-150 ease-snappy cursor-pointer flex items-center gap-3.5 shadow-sm ${
                            activeSection === 'completed'
                                ? 'bg-white border-blue-600 ring-1 ring-blue-600'
                                : 'bg-white border-slate-200 hover:border-slate-300'
                        }`}
                    >
                        <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            activeSection === 'completed'
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 text-slate-700'
                        }`}>
                            <CheckCircle2 className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                            <p className={`text-[11px] font-bold uppercase tracking-wide truncate ${
                                activeSection === 'completed' ? 'text-blue-700' : 'text-slate-500'
                            }`}>
                                Selesai &amp; Ditolak
                            </p>
                            <p className="text-2xl font-extrabold text-slate-900 tabular-nums leading-tight mt-0.5">
                                {completedAll.length}
                            </p>
                            <p className="text-xs text-slate-500 truncate">Arsip &amp; unduh dokumen PDF</p>
                        </div>
                    </button>
                </div>

                {/* Kontainer Utama Lebar Penuh (Pas Layar, Tanpa Terpotong) */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                    {/* Bar Tab & Pencarian */}
                    <div className="px-4 sm:px-6 py-4 bg-slate-50 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setActiveSection('uc')}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                    activeSection === 'uc'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                                }`}
                            >
                                Pengajuan UC ({ucAll.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveSection('result')}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                    activeSection === 'result'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                                }`}
                            >
                                Pengajuan Result ({resultAll.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setActiveSection('completed')}
                                className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                                    activeSection === 'completed'
                                        ? 'bg-blue-600 text-white shadow-sm'
                                        : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'
                                }`}
                            >
                                Selesai &amp; Ditolak ({completedAll.length})
                            </button>
                        </div>

                        <div className="relative w-full lg:w-80">
                            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Cari pengaju, tujuan, nomor UC, atau PT..."
                                className="w-full min-h-[40px] pl-10 pr-9 py-1.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 shadow-sm focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => setSearchQuery('')}
                                    aria-label="Hapus pencarian"
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Active Section Content */}
                    <div key={activeSection} className="animate-panel-enter">
                    {/* Empty State */}
                    {activeList.length === 0 ? (
                        <div className="px-6 py-14 text-center bg-white">
                            {activeSection === 'uc' && <PlaneTakeoff className="w-10 h-10 mx-auto mb-2.5 text-slate-300" />}
                            {activeSection === 'result' && <FileText className="w-10 h-10 mx-auto mb-2.5 text-slate-300" />}
                            {activeSection === 'completed' && <CheckCircle2 className="w-10 h-10 mx-auto mb-2.5 text-slate-300" />}
                            <p className="text-sm font-semibold text-slate-700">
                                {activeSection === 'uc' && `Belum ada pengajuan biaya UC${selectedPt ? ` untuk ${selectedPt}` : ''}.`}
                                {activeSection === 'result' && `Belum ada pengajuan result${selectedPt ? ` untuk ${selectedPt}` : ''}.`}
                                {activeSection === 'completed' && `Belum ada arsip pengajuan UC${selectedPt ? ` untuk ${selectedPt}` : ''}.`}
                            </p>
                            {searchQuery.trim() !== '' && (
                                <p className="text-xs text-slate-500 mt-1">
                                    Tidak ditemukan hasil untuk &quot;{searchQuery.trim()}&quot;.
                                </p>
                            )}
                        </div>
                    ) : (
                        <>
                            {/* MOBILE & TABLET VIEW (< lg) */}
                            <div className="block lg:hidden bg-slate-100 p-3 sm:p-4 space-y-3">
                                {paginatedList.map((req) => {
                                    const totalEst = getRequestTotal(req);
                                    const st = getStatusText(req, activeSection);
                                    const photos = parsePhotos(req.result_receipts);
                                    const hasResult = Boolean(
                                        (req.result_report && req.result_report.trim().length > 0) ||
                                            photos.length > 0 ||
                                            req.status === 'Selesai / Result Dikirim'
                                    );
                                    const isWaitingResult = activeSection === 'result' && (st.label === 'Menunggu Result' || !hasResult);
                                    const isRejected = req.status === 'Ditolak' || req.status === 'Tolak';
                                    const hasFinancialSummary =
                                        Number(req.total_nota) > 0 ||
                                        Number(req.dibayarkan) > 0 ||
                                        Number(req.reimburse_sisa_dana) > 0 ||
                                        Number(req.pengembalian_dana) > 0;

                                    return (
                                        <div
                                            key={req.id}
                                            className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                                        >
                                            <div
                                                onClick={() => openModal(req, null, activeSection)}
                                                className="p-4 space-y-3 cursor-pointer"
                                            >
                                                <div className="flex items-start gap-3">
                                                    <div
                                                        className={`w-10 h-10 rounded-xl ${getAvatarColor(req.user?.name || '')} text-white flex items-center justify-center font-bold text-xs shrink-0`}
                                                    >
                                                        {getInitials(req.user?.name)}
                                                    </div>
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-baseline justify-between gap-2">
                                                            <h4 className="font-bold text-slate-900 text-sm truncate">
                                                                {req.user?.name || '-'}
                                                            </h4>
                                                            <span className={`inline-flex items-center gap-1.5 text-xs shrink-0 ${st.color}`}>
                                                                <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                                                                {st.label}
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-slate-500 truncate mt-0.5">
                                                            {req.department || '-'}{req.entity ? ` · ${req.entity}` : ''}
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 grid grid-cols-2 gap-2 text-xs">
                                                    <div className="min-w-0">
                                                        <span className="text-[11px] font-semibold text-slate-500 block">Tujuan &amp; Durasi</span>
                                                        <span className="font-bold text-slate-900 capitalize block truncate mt-0.5">
                                                            {req.destination_city || '-'}
                                                        </span>
                                                        <span className="text-slate-600">{req.estimated_days} Hari</span>
                                                    </div>
                                                    <div className="min-w-0 text-right">
                                                        <span className="text-[11px] font-semibold text-slate-500 block">
                                                            {activeSection === 'uc' ? 'Estimasi Biaya' : 'Total Biaya'}
                                                        </span>
                                                        <span className="font-bold text-slate-900 tabular-nums whitespace-nowrap block mt-0.5">
                                                            {formatRupiah(req.approved_gas_cost || totalEst)}
                                                        </span>
                                                        <span className="text-slate-600 text-[11px]">{req.payment_option || 'BAYAR FULL'}</span>
                                                    </div>
                                                </div>

                                                {activeSection !== 'uc' && (
                                                    <div className="text-xs space-y-2">
                                                        {req.result_report ? (
                                                            <p className="text-slate-700 line-clamp-2 leading-relaxed">{req.result_report}</p>
                                                        ) : (
                                                            <p className="text-slate-600 italic">Menunggu laporan hasil dinas &amp; nota</p>
                                                        )}

                                                        {hasFinancialSummary && (
                                                            <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1.5">
                                                                <div className="flex items-center justify-between gap-3">
                                                                    <span className="text-slate-500 shrink-0">Total Nota</span>
                                                                    <strong className="text-slate-900 tabular-nums whitespace-nowrap">
                                                                        {formatRupiah(req.total_nota)}
                                                                    </strong>
                                                                </div>
                                                                <div className="flex items-center justify-between gap-3">
                                                                    <span className="text-slate-500 shrink-0">Dibayarkan</span>
                                                                    <strong className="text-slate-900 tabular-nums whitespace-nowrap">
                                                                        {formatRupiah(req.dibayarkan)}
                                                                    </strong>
                                                                </div>
                                                                {Number(req.reimburse_sisa_dana) > 0 && (
                                                                    <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between gap-3 text-emerald-700 font-bold">
                                                                        <span className="shrink-0">Reimburse</span>
                                                                        <span className="tabular-nums whitespace-nowrap">
                                                                            {formatRupiah(req.reimburse_sisa_dana)}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                                {Number(req.pengembalian_dana) > 0 && (
                                                                    <div className="pt-1.5 border-t border-slate-200 flex items-center justify-between gap-3 text-blue-700 font-bold">
                                                                        <span className="shrink-0">Pengembalian</span>
                                                                        <span className="tabular-nums whitespace-nowrap">
                                                                            {formatRupiah(req.pengembalian_dana)}
                                                                        </span>
                                                                    </div>
                                                                )}
                                                            </div>
                                                        )}

                                                        {photos.length > 0 && (
                                                            <div className="flex flex-wrap gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                                {photos.map((photo, i) => (
                                                                    <button
                                                                        key={i}
                                                                        type="button"
                                                                        onClick={() =>
                                                                            setPreviewImage({
                                                                                url: resolveReceiptUrl(photo),
                                                                                title: `Nota ${i + 1} (${req.destination_city || ''})`,
                                                                            })
                                                                        }
                                                                        className="px-2.5 py-1 bg-white hover:bg-slate-100 text-blue-700 border border-slate-300 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                                                    >
                                                                        <FileImage className="w-3 h-3" /> Nota {i + 1}
                                                                    </button>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            {/* Mobile Card Actions */}
                                            <div
                                                className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center gap-2"
                                                onClick={(e) => e.stopPropagation()}
                                            >
                                                {activeSection === 'uc' && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRowAction(req, 'Disetujui', 'uc')}
                                                            className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                        >
                                                            ACC
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRowAction(req, 'Direvisi', 'uc')}
                                                            className="flex-1 py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                        >
                                                            Revisi
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => handleRowAction(req, 'Ditolak', 'uc')}
                                                            className="flex-1 py-2 px-3 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                        >
                                                            Tolak
                                                        </button>
                                                    </>
                                                )}

                                                {activeSection === 'result' &&
                                                    (!isWaitingResult ? (
                                                        <>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRowAction(req, 'Disetujui', 'result')}
                                                                className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                            >
                                                                ACC
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRowAction(req, 'Direvisi', 'result')}
                                                                className="flex-1 py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                            >
                                                                Revisi
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRowAction(req, 'Ditolak', 'result')}
                                                                className="flex-1 py-2 px-3 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                            >
                                                                Tolak
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => openModal(req, null, 'result')}
                                                            className="w-full py-2 px-3 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs rounded-lg inline-flex items-center justify-center gap-1.5 transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" /> Lihat Detail (Menunggu Result)
                                                        </button>
                                                    ))}

                                                {activeSection === 'completed' && (
                                                    <>
                                                        <ExportDropdown
                                                            pdfRoute={route('requests.uc.pdf', { id: req.id, without_result: 1 })}
                                                            trigger={
                                                                <button
                                                                    type="button"
                                                                    className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                                                                >
                                                                    <FileText className="w-3.5 h-3.5 text-red-600" /> PDF UC
                                                                </button>
                                                            }
                                                        />
                                                        {(!isRejected || req.result_report) && (
                                                            <ExportDropdown
                                                                pdfRoute={route('requests.uc.pdf', req.id)}
                                                                trigger={
                                                                    <button
                                                                        type="button"
                                                                        className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                                                                    >
                                                                        <FileCheck className="w-3.5 h-3.5" /> PDF + Result
                                                                    </button>
                                                                }
                                                            />
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {/* DESKTOP FULL-WIDTH TABLE (>= lg) */}
                            <div className="hidden lg:block overflow-x-auto">
                                {activeSection === 'uc' && (
                                    <table className="w-full min-w-[940px] table-fixed text-sm text-left text-slate-700 border-collapse">
                                        <thead className="text-xs text-slate-600 uppercase tracking-wider bg-slate-100 border-b border-slate-200">
                                            <tr>
                                                <th className="px-5 py-3.5 font-semibold w-[26%]">Pengaju &amp; Perusahaan</th>
                                                <th className="px-4 py-3.5 font-semibold w-[22%]">Tujuan &amp; Jadwal</th>
                                                <th className="px-4 py-3.5 font-semibold w-[18%]">Estimasi Biaya</th>
                                                <th className="px-3 py-3.5 font-semibold w-[13%]">Status</th>
                                                <th className="px-4 py-3.5 font-semibold text-right w-[21%]">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {paginatedList.map((req) => {
                                                const totalEst = getRequestTotal(req);
                                                const st = getStatusText(req, 'uc');
                                                return (
                                                    <tr
                                                        key={req.id}
                                                        onClick={() => openModal(req, null, 'uc')}
                                                        className="odd:bg-white even:bg-slate-50 hover:bg-blue-50 transition-colors cursor-pointer"
                                                        title="Klik baris untuk Review Pengajuan"
                                                    >
                                                        <td className="px-5 py-3.5">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <div
                                                                    className={`w-9 h-9 rounded-xl ${getAvatarColor(req.user?.name || '')} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm`}
                                                                >
                                                                    {getInitials(req.user?.name)}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className="font-bold text-slate-900 truncate">
                                                                        {req.user?.name || '-'}
                                                                    </div>
                                                                    <div className="text-xs text-slate-500 truncate mt-0.5">
                                                                        {req.department || '-'}
                                                                        {req.entity ? ` · ${req.entity}` : ''}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5">
                                                            <div className="font-semibold text-slate-900 capitalize break-words">
                                                                {req.destination_city || '-'}
                                                            </div>
                                                            <div className="text-xs text-slate-500 mt-0.5">
                                                                {req.departure_date ? `${req.departure_date} · ` : ''}
                                                                {req.estimated_days} Hari
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                                            <div className="font-bold text-slate-900 tabular-nums">
                                                                {formatRupiah(totalEst)}
                                                            </div>
                                                            <div className="text-xs text-slate-500 font-medium mt-0.5">
                                                                {req.payment_option || 'BAYAR FULL'}
                                                            </div>
                                                            {req.approved_gas_cost && req.approved_gas_cost != totalEst && (
                                                                <div className="text-xs text-emerald-700 font-semibold mt-0.5 tabular-nums">
                                                                    Rev: {formatRupiah(req.approved_gas_cost)}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-3.5 whitespace-nowrap">
                                                            <span className={`inline-flex items-center gap-1.5 text-xs ${st.color}`}>
                                                                <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                                                                {st.label}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3.5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                            <div className="inline-flex items-center justify-end gap-1.5">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRowAction(req, 'Disetujui', 'uc')}
                                                                    className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                                >
                                                                    ACC
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRowAction(req, 'Direvisi', 'uc')}
                                                                    className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                                >
                                                                    Revisi
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleRowAction(req, 'Ditolak', 'uc')}
                                                                    className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                                >
                                                                    Tolak
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                )}

                                {activeSection === 'result' && (
                                    <table className="w-full min-w-[980px] table-fixed text-sm text-left text-slate-700 border-collapse">
                                        <thead className="text-xs text-slate-600 uppercase tracking-wider bg-slate-100 border-b border-slate-200">
                                            <tr>
                                                <th className="px-5 py-3.5 font-semibold w-[22%]">Pengaju &amp; Perusahaan</th>
                                                <th className="px-4 py-3.5 font-semibold w-[14%]">Tujuan</th>
                                                <th className="px-4 py-3.5 font-semibold w-[29%]">Hasil &amp; Bukti Nota</th>
                                                <th className="px-3 py-3.5 font-semibold w-[14%]">Status</th>
                                                <th className="px-4 py-3.5 font-semibold text-right w-[21%]">Aksi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {paginatedList.map((req) => {
                                                const st = getStatusText(req, 'result');
                                                const photos = parsePhotos(req.result_receipts);
                                                const hasResult = Boolean(
                                                    (req.result_report && req.result_report.trim().length > 0) ||
                                                        photos.length > 0 ||
                                                        req.status === 'Selesai / Result Dikirim'
                                                );
                                                const isWaitingResult = st.label === 'Menunggu Result' || !hasResult;
                                                const hasFinancialSummary =
                                                    Number(req.total_nota) > 0 ||
                                                    Number(req.dibayarkan) > 0 ||
                                                    Number(req.reimburse_sisa_dana) > 0 ||
                                                    Number(req.pengembalian_dana) > 0;

                                                return (
                                                    <tr
                                                        key={req.id}
                                                        onClick={() => openModal(req, null, 'result')}
                                                        className="odd:bg-white even:bg-slate-50 hover:bg-blue-50 transition-colors cursor-pointer"
                                                        title="Klik baris untuk Review Result"
                                                    >
                                                        <td className="px-5 py-3.5 align-top">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <div
                                                                    className={`w-9 h-9 rounded-xl ${getAvatarColor(req.user?.name || '')} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm`}
                                                                >
                                                                    {getInitials(req.user?.name)}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className="font-bold text-slate-900 truncate">
                                                                        {req.user?.name || '-'}
                                                                    </div>
                                                                    <div className="text-xs text-slate-500 truncate mt-0.5">
                                                                        {req.department || '-'}
                                                                        {req.entity ? ` · ${req.entity}` : ''}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5 align-top">
                                                            <div className="font-semibold text-slate-900 capitalize break-words">
                                                                {req.destination_city || '-'}
                                                            </div>
                                                            <div className="text-xs text-slate-500 mt-0.5">
                                                                {req.estimated_days} Hari
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5 align-top">
                                                            {req.result_report ? (
                                                                <p className="text-xs text-slate-800 line-clamp-2 leading-relaxed break-words" title={req.result_report}>
                                                                    {req.result_report}
                                                                </p>
                                                            ) : (
                                                                <span className="text-xs text-slate-600 italic block">
                                                                    Menunggu laporan hasil dinas &amp; nota dari pengaju
                                                                </span>
                                                            )}

                                                            {hasFinancialSummary && (
                                                                <div className="mt-2 p-2.5 bg-white rounded-xl border border-slate-200 text-xs space-y-1.5">
                                                                    <div className="flex items-center justify-between gap-3">
                                                                        <span className="text-slate-500 shrink-0">Total Nota</span>
                                                                        <strong className="text-slate-900 tabular-nums whitespace-nowrap">
                                                                            {formatRupiah(req.total_nota)}
                                                                        </strong>
                                                                    </div>
                                                                    <div className="flex items-center justify-between gap-3">
                                                                        <span className="text-slate-500 shrink-0">Dibayarkan</span>
                                                                        <strong className="text-slate-900 tabular-nums whitespace-nowrap">
                                                                            {formatRupiah(req.dibayarkan)}
                                                                        </strong>
                                                                    </div>
                                                                    {Number(req.reimburse_sisa_dana) > 0 && (
                                                                        <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-slate-100 text-emerald-700 font-bold">
                                                                            <span className="shrink-0">Reimburse</span>
                                                                            <span className="tabular-nums whitespace-nowrap">
                                                                                {formatRupiah(req.reimburse_sisa_dana)}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                    {Number(req.pengembalian_dana) > 0 && (
                                                                        <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-slate-100 text-blue-700 font-bold">
                                                                            <span className="shrink-0">Pengembalian</span>
                                                                            <span className="tabular-nums whitespace-nowrap">
                                                                                {formatRupiah(req.pengembalian_dana)}
                                                                            </span>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}

                                                            {photos.length > 0 && (
                                                                <div
                                                                    className="flex items-center gap-1.5 flex-wrap mt-2"
                                                                    onClick={(e) => e.stopPropagation()}
                                                                >
                                                                    {photos.map((photo, i) => (
                                                                        <button
                                                                            key={i}
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setPreviewImage({
                                                                                    url: resolveReceiptUrl(photo),
                                                                                    title: `Nota ${i + 1} (${req.destination_city || ''})`,
                                                                                })
                                                                            }
                                                                            className="px-2.5 py-1 bg-white hover:bg-blue-600 text-blue-700 hover:text-white border border-slate-300 hover:border-blue-600 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                                                        >
                                                                            <FileImage className="w-3 h-3" /> Nota {i + 1}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-3.5 align-top whitespace-nowrap">
                                                            <span className={`inline-flex items-center gap-1.5 text-xs ${st.color}`}>
                                                                <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                                                                {st.label}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3.5 align-top text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                            {!isWaitingResult ? (
                                                                <div className="inline-flex items-center justify-end gap-1.5">
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRowAction(req, 'Disetujui', 'result')}
                                                                        className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                                    >
                                                                        ACC
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRowAction(req, 'Direvisi', 'result')}
                                                                        className="px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                                    >
                                                                        Revisi
                                                                    </button>
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleRowAction(req, 'Ditolak', 'result')}
                                                                        className="px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                                    >
                                                                        Tolak
                                                                    </button>
                                                                </div>
                                                            ) : (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openModal(req, null, 'result')}
                                                                    className="px-3 py-1.5 bg-white hover:bg-slate-800 text-slate-700 hover:text-white border border-slate-300 hover:border-slate-800 font-semibold text-xs rounded-lg inline-flex items-center gap-1.5 transition-all duration-150 ease-snappy active:scale-[0.98] cursor-pointer"
                                                                >
                                                                    <Eye className="w-3.5 h-3.5" /> Detail
                                                                </button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                )}

                                {activeSection === 'completed' && (
                                    <table className="w-full min-w-[1020px] table-fixed text-sm text-left text-slate-700 border-collapse">
                                        <thead className="text-xs text-slate-600 uppercase tracking-wider bg-slate-100 border-b border-slate-200">
                                            <tr>
                                                <th className="px-5 py-3.5 font-semibold w-[20%]">Pengaju &amp; Perusahaan</th>
                                                <th className="px-3 py-3.5 font-semibold w-[13%]">Tujuan</th>
                                                <th className="px-3 py-3.5 font-semibold w-[14%]">Total Biaya</th>
                                                <th className="px-4 py-3.5 font-semibold w-[21%]">Hasil &amp; Bukti Nota</th>
                                                <th className="px-3 py-3.5 font-semibold w-[13%]">Status</th>
                                                <th className="px-4 py-3.5 font-semibold text-right w-[19%]">Unduh PDF</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200">
                                            {paginatedList.map((req) => {
                                                const totalEst = getRequestTotal(req);
                                                const isRejected = req.status === 'Ditolak' || req.status === 'Tolak';
                                                const st = getStatusText(req, 'completed');
                                                const photos = parsePhotos(req.result_receipts);

                                                return (
                                                    <tr
                                                        key={req.id}
                                                        onClick={() => openModal(req, null, 'completed')}
                                                        className="odd:bg-white even:bg-slate-50 hover:bg-blue-50 transition-colors cursor-pointer"
                                                        title="Klik baris untuk Lihat Detail"
                                                    >
                                                        <td className="px-5 py-3.5 align-top">
                                                            <div className="flex items-center gap-3 min-w-0">
                                                                <div
                                                                    className={`w-9 h-9 rounded-xl ${getAvatarColor(req.user?.name || '')} text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-sm`}
                                                                >
                                                                    {getInitials(req.user?.name)}
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <div className="font-bold text-slate-900 truncate">
                                                                        {req.user?.name || '-'}
                                                                    </div>
                                                                    <div className="text-xs text-slate-500 truncate mt-0.5">
                                                                        {req.department || '-'}
                                                                        {req.entity ? ` · ${req.entity}` : ''}
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-3.5 align-top">
                                                            <div className="font-semibold text-slate-900 capitalize break-words">
                                                                {req.destination_city || '-'}
                                                            </div>
                                                            <div className="text-xs text-slate-500 mt-0.5">
                                                                {req.estimated_days} Hari
                                                            </div>
                                                        </td>
                                                        <td className="px-3 py-3.5 align-top whitespace-nowrap">
                                                            <div className="font-bold text-slate-900 tabular-nums">
                                                                {formatRupiah(req.approved_gas_cost || totalEst)}
                                                            </div>
                                                            <div className="text-xs text-slate-500 font-medium mt-0.5">
                                                                {req.payment_option || 'BAYAR FULL'}
                                                            </div>
                                                        </td>
                                                        <td className="px-4 py-3.5 align-top">
                                                            {req.result_report ? (
                                                                <p className="text-xs text-slate-800 line-clamp-2 leading-relaxed break-words" title={req.result_report}>
                                                                    {req.result_report}
                                                                </p>
                                                            ) : (
                                                                <span className="text-xs text-slate-500">-</span>
                                                            )}
                                                            {photos.length > 0 && (
                                                                <div
                                                                    className="flex items-center gap-1.5 flex-wrap mt-1.5"
                                                                    onClick={(e) => e.stopPropagation()}
                                                                >
                                                                    {photos.map((photo, i) => (
                                                                        <button
                                                                            key={i}
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setPreviewImage({
                                                                                    url: resolveReceiptUrl(photo),
                                                                                    title: `Nota ${i + 1} (${req.destination_city || ''})`,
                                                                                })
                                                                            }
                                                                            className="px-2 py-0.5 bg-white hover:bg-blue-600 text-blue-700 hover:text-white border border-slate-300 hover:border-blue-600 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                                                        >
                                                                            <FileImage className="w-3 h-3" /> Nota {i + 1}
                                                                        </button>
                                                                    ))}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td className="px-3 py-3.5 align-top whitespace-nowrap">
                                                            <span className={`inline-flex items-center gap-1.5 text-xs ${st.color}`}>
                                                                <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} />
                                                                {st.label}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-3.5 align-top text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                                            <div className="inline-flex items-center justify-end gap-1.5">
                                                                <ExportDropdown
                                                                    pdfRoute={route('requests.uc.pdf', { id: req.id, without_result: 1 })}
                                                                    trigger={
                                                                        <button
                                                                            type="button"
                                                                            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-xs rounded-lg transition-all duration-150 ease-snappy active:scale-[0.98] inline-flex items-center gap-1 cursor-pointer"
                                                                            title="Pratinjau & Unduh PDF formulir UC saja"
                                                                        >
                                                                            <FileText className="w-3.5 h-3.5 text-red-600" /> UC
                                                                        </button>
                                                                    }
                                                                />
                                                                {(!isRejected || req.result_report) && (
                                                                    <ExportDropdown
                                                                        pdfRoute={route('requests.uc.pdf', req.id)}
                                                                        trigger={
                                                                            <button
                                                                                type="button"
                                                                                className="px-2.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg shadow-sm transition-all duration-150 ease-snappy active:scale-[0.98] inline-flex items-center gap-1 cursor-pointer"
                                                                                title="Pratinjau & Unduh PDF lengkap (+ Result & Nota)"
                                                                            >
                                                                                <FileCheck className="w-3.5 h-3.5" /> + Result
                                                                            </button>
                                                                        }
                                                                    />
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                )}
                            </div>

                            <div className="border-t border-slate-200">
                                <ClientPagination
                                    total={activeList.length}
                                    itemsPerPage={itemsPerPage}
                                    currentPage={currentPage}
                                    onPageChange={setCurrentPage}
                                    onItemsPerPageChange={setItemsPerPage}
                                    perPageOptions={[10, 20, 50, 100]}
                                    alwaysShow={true}
                                />
                            </div>
                        </>
                    )}
                    </div>
                </div>
            </div>

            {/* Modal Review Pengajuan / Result UC */}
            <Modal show={Boolean(isModalOpen && selectedRequest)} onClose={closeModal} maxWidth="3xl">
                {selectedRequest &&
                    (() => {
                        const photos = parsePhotos(selectedRequest.result_receipts);
                        const isResultReview = modalSource === 'result' || modalSource === 'completed';
                        const hasResultData = Boolean(
                            (selectedRequest.result_report && selectedRequest.result_report.trim().length > 0) ||
                                photos.length > 0 ||
                                selectedRequest.status === 'Selesai / Result Dikirim'
                        );
                        const isResultWaiting = modalSource === 'result' && !hasResultData;

                        return (
                            <div className="flex flex-col bg-white">
                                <div className="flex justify-between items-center gap-3 px-5 sm:px-6 py-4 bg-slate-900 text-white">
                                    <div className="min-w-0">
                                        <h3 className="text-base sm:text-lg font-bold text-white truncate">
                                            {modalSource === 'result'
                                                ? 'Review Pengajuan Result UC'
                                                : modalSource === 'completed'
                                                    ? selectedRequest?.status === 'Ditolak' || selectedRequest?.status === 'Tolak'
                                                        ? 'Detail Pengajuan UC (Ditolak)'
                                                        : 'Detail Pengajuan UC (Selesai)'
                                                    : 'Review Pengajuan Biaya UC'}
                                        </h3>
                                        <p className="text-xs text-slate-300 truncate mt-0.5">
                                            {selectedRequest.request_number} &bull; {selectedRequest.user?.name || '-'}
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        className="bg-slate-800 hover:bg-slate-700 text-white p-2 rounded-xl transition-colors shrink-0 cursor-pointer"
                                    >
                                        <X className="w-5 h-5" />
                                    </button>
                                </div>

                                <form
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        submitApproval();
                                    }}
                                    className="p-5 sm:p-6 bg-slate-100 space-y-5"
                                >
                                    {/* Ringkasan Data Pengajuan */}
                                    <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm text-sm grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <span className="text-xs font-semibold text-slate-500 block">Pengaju</span>
                                            <span className="font-bold text-slate-900">
                                                {selectedRequest.user?.name} ({selectedRequest.department})
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-xs font-semibold text-slate-500 block">Perusahaan / PT</span>
                                            <span className="font-bold text-blue-700">{selectedRequest.entity || '-'}</span>
                                        </div>
                                        <div>
                                            <span className="text-xs font-semibold text-slate-500 block">Tujuan</span>
                                            <span className="font-bold text-slate-900 capitalize">{selectedRequest.destination_city}</span>
                                        </div>
                                        <div>
                                            <span className="text-xs font-semibold text-slate-500 block">Jadwal</span>
                                            <span className="font-bold text-slate-900">
                                                {selectedRequest.departure_date} s/d {selectedRequest.return_date} ({selectedRequest.estimated_days} Hari)
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-xs font-semibold text-slate-500 block">Opsi Pembayaran</span>
                                            <span className="font-bold text-slate-900">
                                                {selectedRequest.payment_option || 'BAYAR FULL'}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-xs font-semibold text-slate-500 block">
                                                {modalSource === 'uc' ? 'Total Estimasi Diajukan' : 'Total Biaya Disetujui'}
                                            </span>
                                            <span className="font-bold text-emerald-700 tabular-nums text-base">
                                                {formatRupiah(
                                                    modalSource === 'uc'
                                                        ? getRequestTotal(selectedRequest)
                                                        : selectedRequest.approved_gas_cost || getRequestTotal(selectedRequest)
                                                )}
                                            </span>
                                        </div>
                                        {selectedRequest.description && (
                                            <div className="sm:col-span-2 pt-3 border-t border-slate-200">
                                                <span className="text-xs font-semibold text-slate-500 block mb-1">Keterangan</span>
                                                <span className="text-slate-800 whitespace-pre-wrap text-xs sm:text-sm">
                                                    {selectedRequest.description}
                                                </span>
                                            </div>
                                        )}

                                        {modalSource === 'uc' && selectedRequest.items && selectedRequest.items.length > 0 && (
                                            <div className="sm:col-span-2 pt-3 border-t border-slate-200">
                                                <span className="text-xs font-bold text-slate-700 uppercase tracking-wide block mb-2">
                                                    Rincian Estimasi Biaya Diajukan
                                                </span>
                                                <div className="rounded-xl border border-slate-200 overflow-hidden">
                                                    <table className="min-w-full text-xs text-left">
                                                        <thead className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200">
                                                            <tr>
                                                                <th className="px-3 py-2">Item</th>
                                                                <th className="px-3 py-2 text-center">QTY</th>
                                                                <th className="px-3 py-2 text-right">Biaya Satuan</th>
                                                                <th className="px-3 py-2 text-right">Subtotal</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className="divide-y divide-slate-200 bg-white">
                                                            {selectedRequest.items.map((it, idx) => (
                                                                <tr key={idx}>
                                                                    <td className="px-3 py-2 text-slate-900 font-medium">{it.item_name}</td>
                                                                    <td className="px-3 py-2 text-center text-slate-600 tabular-nums">{it.quantity}</td>
                                                                    <td className="px-3 py-2 text-right text-slate-600 tabular-nums">{formatRupiah(it.estimated_cost)}</td>
                                                                    <td className="px-3 py-2 text-right font-bold text-slate-900 tabular-nums">
                                                                        {formatRupiah(it.total_cost || it.quantity * it.estimated_cost)}
                                                                    </td>
                                                                </tr>
                                                            ))}
                                                        </tbody>
                                                    </table>
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Khusus Review Result: Rekap Realisasi, Laporan & Bukti Nota */}
                                    {isResultReview && (
                                        <div className="space-y-4">
                                            <div className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
                                                <div className="flex items-center gap-2 mb-3 text-slate-900 font-bold text-sm">
                                                    <span className="w-7 h-7 rounded-lg bg-amber-600 text-white inline-flex items-center justify-center">
                                                        <Receipt className="w-4 h-4" />
                                                    </span>
                                                    <span>Rekapitulasi Biaya &amp; Nota Perjalanan</span>
                                                </div>
                                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                                                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                                                        <span className="text-slate-500 block text-xs">Total Nota</span>
                                                        <span className="font-bold text-slate-900 text-base tabular-nums">
                                                            {formatRupiah(selectedRequest.total_nota)}
                                                        </span>
                                                    </div>
                                                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                                                        <span className="text-slate-500 block text-xs">Dibayarkan</span>
                                                        <span className="font-bold text-slate-900 text-base tabular-nums">
                                                            {formatRupiah(selectedRequest.dibayarkan)}
                                                        </span>
                                                    </div>
                                                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                                                        <span className="text-slate-500 block text-xs">Reimburse Sisa Dana</span>
                                                        <span
                                                            className={`font-bold text-base tabular-nums ${
                                                                Number(selectedRequest.reimburse_sisa_dana) > 0
                                                                    ? 'text-emerald-700'
                                                                    : 'text-slate-600'
                                                            }`}
                                                        >
                                                            {formatRupiah(selectedRequest.reimburse_sisa_dana)}
                                                        </span>
                                                        {Number(selectedRequest.reimburse_sisa_dana) > 0 && (
                                                            <span className="text-[11px] text-emerald-700 block mt-0.5">
                                                                Kantor mengganti kekurangan dana ke karyawan
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200">
                                                        <span className="text-slate-500 block text-xs">Pengembalian Dana</span>
                                                        <span
                                                            className={`font-bold text-base tabular-nums ${
                                                                Number(selectedRequest.pengembalian_dana) > 0
                                                                    ? 'text-blue-700'
                                                                    : 'text-slate-600'
                                                            }`}
                                                        >
                                                            {formatRupiah(selectedRequest.pengembalian_dana)}
                                                        </span>
                                                        {Number(selectedRequest.pengembalian_dana) > 0 && (
                                                            <span className="text-[11px] text-blue-700 block mt-0.5">
                                                                Karyawan mengembalikan kelebihan dana ke kantor
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
                                                <div className="flex items-center gap-2 mb-2.5 text-slate-900 font-bold text-sm">
                                                    <span className="w-7 h-7 rounded-lg bg-blue-600 text-white inline-flex items-center justify-center">
                                                        <FileText className="w-4 h-4" />
                                                    </span>
                                                    <span>Hasil Kunjungan / Laporan Perjalanan Dinas</span>
                                                </div>
                                                <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed min-h-[60px]">
                                                    {selectedRequest.result_report ? (
                                                        selectedRequest.result_report
                                                    ) : (
                                                        <span className="text-slate-600 italic">
                                                            Belum ada laporan hasil yang diisi oleh pengaju.
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <div className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
                                                <div className="flex items-center justify-between gap-2 mb-3">
                                                    <div className="flex items-center gap-2 text-slate-900 font-bold text-sm">
                                                        <span className="w-7 h-7 rounded-lg bg-emerald-600 text-white inline-flex items-center justify-center">
                                                            <FileImage className="w-4 h-4" />
                                                        </span>
                                                        <span>
                                                            Bukti Nota / Kwitansi {photos.length > 0 ? `(${photos.length} Nota)` : ''}
                                                        </span>
                                                    </div>
                                                </div>

                                                {photos.length === 0 ? (
                                                    <div className="p-4 text-center text-xs text-slate-600 italic bg-slate-50 rounded-xl border border-dashed border-slate-300">
                                                        Tidak ada lampiran bukti nota.
                                                    </div>
                                                ) : (
                                                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                                        {photos.map((photo, i) => {
                                                            const photoUrl = resolveReceiptUrl(photo);
                                                            return (
                                                                <button
                                                                    key={i}
                                                                    type="button"
                                                                    onClick={() =>
                                                                        setPreviewImage({
                                                                            url: photoUrl,
                                                                            title: `Nota ${i + 1} (${selectedRequest.destination_city || ''})`,
                                                                        })
                                                                    }
                                                                    className="group bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm hover:border-blue-600 transition-colors cursor-pointer text-left"
                                                                >
                                                                    <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                                                                        <img
                                                                            src={photoUrl}
                                                                            alt={`Nota ${i + 1}`}
                                                                            className="w-full h-full object-cover"
                                                                            loading="lazy"
                                                                        />
                                                                    </div>
                                                                    <div className="p-2 text-center bg-white border-t border-slate-200 text-xs font-bold text-slate-700 group-hover:text-blue-700">
                                                                        Nota {i + 1}
                                                                    </div>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* Status Banner atau Aksi Persetujuan */}
                                    <div className="space-y-4">
                                        {modalSource === 'completed' ? (
                                            <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                                <div className="flex items-center gap-2 text-sm font-bold">
                                                    {selectedRequest?.status === 'Ditolak' || selectedRequest?.status === 'Tolak' ? (
                                                        <>
                                                            <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                                                            <span className="text-red-700">Pengajuan UC ini telah Ditolak</span>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0" />
                                                            <span className="text-emerald-700">Pengajuan UC ini telah Selesai (ACC)</span>
                                                        </>
                                                    )}
                                                </div>
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <ExportDropdown
                                                        pdfRoute={route('requests.uc.pdf', { id: selectedRequest.id, without_result: 1 })}
                                                        trigger={
                                                            <button
                                                                type="button"
                                                                className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                                                            >
                                                                <FileText className="w-3.5 h-3.5 text-red-600" /> Unduh PDF UC
                                                            </button>
                                                        }
                                                    />
                                                    {!(selectedRequest?.status === 'Ditolak' || selectedRequest?.status === 'Tolak') && (
                                                        <ExportDropdown
                                                            pdfRoute={route('requests.uc.pdf', selectedRequest.id)}
                                                            trigger={
                                                                <button
                                                                    type="button"
                                                                    className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
                                                                >
                                                                    <FileCheck className="w-3.5 h-3.5" /> Unduh PDF + Result
                                                                </button>
                                                            }
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        ) : isResultWaiting ? (
                                            <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                                                <div className="flex items-center gap-2.5 text-slate-700 text-xs sm:text-sm font-medium">
                                                    <Clock className="w-5 h-5 text-blue-600 shrink-0" />
                                                    <span>
                                                        Menunggu pengaju mengisi laporan hasil dinas &amp; bukti nota. Aksi persetujuan result tersedia setelah result dikirim.
                                                    </span>
                                                </div>
                                                <ExportDropdown
                                                    pdfRoute={route('requests.uc.pdf', { id: selectedRequest.id, without_result: 1 })}
                                                    trigger={
                                                        <button
                                                            type="button"
                                                            className="px-3.5 py-2 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-semibold text-xs rounded-xl inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap cursor-pointer"
                                                        >
                                                            <FileText className="w-3.5 h-3.5 text-red-600" /> Unduh PDF UC
                                                        </button>
                                                    }
                                                />
                                            </div>
                                        ) : (
                                            <div className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
                                                <InputLabel value="Keputusan Persetujuan" className="mb-2.5 font-bold text-slate-800" />
                                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                                    <button
                                                        type="button"
                                                        onClick={() => setData('status', modalSource === 'result' ? 'Selesai' : 'Disetujui')}
                                                        className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 border cursor-pointer ${
                                                            data.status === 'Disetujui' || data.status === 'ACC' || data.status === 'Selesai'
                                                                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <CheckCircle className="w-4 h-4" />
                                                        {modalSource === 'result' ? 'ACC Result' : 'ACC'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setData('status', 'Direvisi')}
                                                        className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 border cursor-pointer ${
                                                            data.status === 'Direvisi' || data.status === 'Revisi'
                                                                ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <RotateCcw className="w-4 h-4" /> Revisi
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setData('status', 'Ditolak')}
                                                        className={`py-2.5 px-3 rounded-xl font-bold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 border cursor-pointer ${
                                                            data.status === 'Ditolak' || data.status === 'Tolak'
                                                                ? 'bg-red-600 text-white border-red-600 shadow-sm'
                                                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                                                        }`}
                                                    >
                                                        <XCircle className="w-4 h-4" /> Tolak
                                                    </button>
                                                </div>
                                                <InputError message={errors.status} />
                                            </div>
                                        )}

                                        {modalSource === 'uc' && (
                                            <div className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
                                                <div className="flex justify-between items-center gap-3 mb-3.5">
                                                    <div>
                                                        <h4 className="font-bold text-slate-900 text-sm">Estimasi Biaya Disetujui</h4>
                                                        <p className="text-xs text-slate-500">
                                                            Sesuaikan item atau nominal jika ingin merevisi biaya yang disetujui.
                                                        </p>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={addItem}
                                                        className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl transition-colors inline-flex items-center gap-1 shrink-0 cursor-pointer"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" /> Tambah Item
                                                    </button>
                                                </div>

                                                <div className="space-y-3">
                                                    {data.items.map((item, index) => (
                                                        <div
                                                            key={index}
                                                            className="flex flex-col sm:flex-row gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl items-end relative"
                                                        >
                                                            {data.items.length > 1 && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => removeItem(index)}
                                                                    className="absolute -top-2 -right-2 w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center hover:bg-red-700 transition-colors font-bold z-10 text-xs cursor-pointer"
                                                                    title="Hapus Item"
                                                                >
                                                                    &times;
                                                                </button>
                                                            )}
                                                            <div className="w-full sm:w-5/12">
                                                                <InputLabel value="Nama Item" className="text-xs" />
                                                                <TextInput
                                                                    type="text"
                                                                    value={item.item_name}
                                                                    onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                                                                    className="w-full text-sm mt-1 bg-white"
                                                                    placeholder="Ketik nama item..."
                                                                    required
                                                                />
                                                                <InputError message={errors[`items.${index}.item_name`]} />
                                                            </div>
                                                            <div className="w-full sm:w-2/12">
                                                                <InputLabel value="QTY" className="text-xs" />
                                                                <TextInput
                                                                    type="number"
                                                                    min="1"
                                                                    value={item.quantity}
                                                                    onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                                                    className="w-full text-sm mt-1 text-center bg-white"
                                                                />
                                                                <InputError message={errors[`items.${index}.quantity`]} />
                                                            </div>
                                                            <div className="w-full sm:w-5/12">
                                                                <InputLabel value="Biaya Disetujui (Satuan)" className="text-xs" />
                                                                <CurrencyInput
                                                                    className="mt-1 block w-full bg-white text-sm"
                                                                    value={item.estimated_cost}
                                                                    onChange={(val) => handleItemChange(index, 'estimated_cost', val)}
                                                                />
                                                                <InputError message={errors[`items.${index}.estimated_cost`]} />
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                <div className="mt-4 p-3.5 bg-slate-900 text-white rounded-xl flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2">
                                                    <div>
                                                        <span className="text-[11px] text-slate-300 uppercase font-semibold">
                                                            Total Biaya Disetujui
                                                        </span>
                                                        <div className="text-lg font-bold text-white tabular-nums">
                                                            {formatRupiah(currentTotalApproved)}
                                                        </div>
                                                    </div>
                                                    {selectedRequest.payment_option === 'PANJAR BIAYA 50%' && (
                                                        <div className="sm:text-right">
                                                            <span className="text-[11px] text-amber-300 font-bold uppercase block">
                                                                Panjar Disetujui (50%)
                                                            </span>
                                                            <span className="text-base font-extrabold text-amber-300 tabular-nums">
                                                                {formatRupiah(currentTotalApproved / 2)}
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {!isResultWaiting && modalSource !== 'completed' && (
                                            <div className="p-4 sm:p-5 bg-white border border-slate-200 rounded-2xl shadow-sm">
                                                <InputLabel value="Catatan Finance / Manager (Opsional)" />
                                                <textarea
                                                    className="w-full border-slate-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 rounded-xl shadow-sm mt-1.5 text-sm bg-white"
                                                    rows="3"
                                                    value={data.finance_note}
                                                    onChange={(e) => setData('finance_note', e.target.value)}
                                                    placeholder="Tambahkan catatan jika diperlukan..."
                                                />
                                                <InputError message={errors.finance_note} />
                                            </div>
                                        )}
                                    </div>

                                    {/* Footer Modal */}
                                    <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
                                        <button
                                            type="button"
                                            onClick={closeModal}
                                            disabled={processing}
                                            className="px-4 py-2.5 text-slate-700 bg-white hover:bg-slate-200 border border-slate-300 rounded-xl text-sm font-semibold transition-colors cursor-pointer"
                                        >
                                            {isResultWaiting || modalSource === 'completed' ? 'Tutup' : 'Batal'}
                                        </button>

                                        {modalSource !== 'completed' && !isResultWaiting ? (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    disabled={processing}
                                                    onClick={() => submitApproval('Ditolak')}
                                                    className="px-4 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold text-sm transition-colors shadow-sm inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                                >
                                                    {processing && (data.status === 'Ditolak' || data.status === 'Tolak') ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <XCircle className="w-4 h-4" />
                                                    )}
                                                    Tolak
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={processing}
                                                    onClick={() => submitApproval('Direvisi')}
                                                    className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-sm transition-colors shadow-sm inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                                >
                                                    {processing && (data.status === 'Direvisi' || data.status === 'Revisi') ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <RotateCcw className="w-4 h-4" />
                                                    )}
                                                    Revisi
                                                </button>
                                                <button
                                                    type="button"
                                                    disabled={processing}
                                                    onClick={() => submitApproval(modalSource === 'result' ? 'Selesai' : 'Disetujui')}
                                                    className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition-colors shadow-sm inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                                                >
                                                    {processing &&
                                                    (data.status === 'Disetujui' || data.status === 'ACC' || data.status === 'Selesai') ? (
                                                        <Loader2 className="w-4 h-4 animate-spin" />
                                                    ) : (
                                                        <CheckCircle className="w-4 h-4" />
                                                    )}
                                                    {modalSource === 'result'
                                                        ? 'ACC Result'
                                                        : modalSource === 'uc' &&
                                                            selectedRequest &&
                                                            Math.round(currentTotalApproved) !== Math.round(getRequestTotal(selectedRequest))
                                                            ? 'ACC (Biaya Direvisi)'
                                                            : 'ACC'}
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={closeModal}
                                                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-sm transition-colors shadow-sm cursor-pointer"
                                            >
                                                Tutup
                                            </button>
                                        )}
                                    </div>
                                </form>
                            </div>
                        );
                    })()}
            </Modal>

            {/* Modal Pop-up Lihat Nota */}
            <Modal show={Boolean(previewImage)} onClose={() => setPreviewImage(null)} maxWidth="3xl">
                {previewImage && (
                    <div className="flex flex-col bg-white">
                        <div className="flex justify-between items-center gap-2 px-5 py-3.5 bg-slate-900 text-white">
                            <h3 className="font-bold text-white flex items-center gap-2 text-sm sm:text-base min-w-0">
                                <FileImage className="w-5 h-5 text-blue-400 shrink-0" />
                                <span className="truncate">{previewImage.title || 'Foto Nota'}</span>
                            </h3>
                            <div className="flex items-center gap-2 shrink-0">
                                <a
                                    href={previewImage.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-xs text-white font-semibold px-3 py-1.5 bg-blue-600 hover:bg-blue-500 rounded-xl transition-colors inline-flex items-center gap-1.5"
                                >
                                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                                    <span>Buka Tab Baru</span>
                                </a>
                                <button
                                    type="button"
                                    onClick={() => setPreviewImage(null)}
                                    className="text-white bg-slate-800 hover:bg-slate-700 p-1.5 rounded-xl transition-colors cursor-pointer"
                                    title="Tutup"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>
                        </div>
                        <div className="p-4 sm:p-6 overflow-auto flex items-center justify-center bg-slate-100 min-h-[300px]">
                            <img
                                src={previewImage.url}
                                alt={previewImage.title || 'Nota'}
                                className="max-h-[72vh] w-auto max-w-full object-contain rounded-xl shadow-sm border border-slate-200 bg-white"
                            />
                        </div>
                    </div>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}
