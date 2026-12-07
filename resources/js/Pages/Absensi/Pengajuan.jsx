import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, usePage, router } from '@inertiajs/react';
import { 
    FileText, 
    Clock, 
    CheckCircle2, 
    XCircle, 
    UploadCloud, 
    Paperclip, 
    Download, 
    X, 
    Trash2, 
    Image as ImageIcon,
    Eye,
    Pencil,
    Calendar
} from 'lucide-react';
import Swal from 'sweetalert2';
import { useEffect, useState } from 'react';
import InputLabel from '@/Components/InputLabel';

import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import CustomSelect from '@/Components/CustomSelect';
import CustomDateRangePicker from '@/Components/CustomDateRangePicker';
import Modal from '@/Components/Modal';
import ClientPagination from '@/Components/ClientPagination';
import { compressImageFile } from '@/Utils/imageUpload';

const getTodayDateString = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const ID_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const ID_MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const formatDayAndDate = (raw) => {
    if (!raw) return '-';
    const match = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) return String(raw);
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const dateObj = new Date(year, month - 1, day);
    if (Number.isNaN(dateObj.getTime())) return String(raw);
    return `${ID_DAYS[dateObj.getDay()]}, ${day} ${ID_MONTHS[month - 1]} ${year}`;
};

const formatDateRangeWithDay = (startDate, endDate) => {
    if (!startDate) return '-';
    const startFormatted = formatDayAndDate(startDate);
    if (!endDate || startDate === endDate) {
        return startFormatted;
    }
    return `${startFormatted} s/d ${formatDayAndDate(endDate)}`;
};

export default function Pengajuan({ requests = [], canApprove, isSuperAdmin }) {
    const [currentPage, setCurrentPage] = useState(1);
    const [isCompressingAttachment, setIsCompressingAttachment] = useState(false);
    const itemsPerPage = 3;
    const totalPages = Math.max(1, Math.ceil(requests.length / itemsPerPage));

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [requests.length, currentPage, totalPages]);

    const startIndex = (currentPage - 1) * itemsPerPage;
    const paginatedRequests = requests.slice(startIndex, startIndex + itemsPerPage);

    const { data, setData, post, processing, errors, reset } = useForm({
        type: 'Sakit',
        start_date: '',
        end_date: '',
        reason: '',
        attachment: null,
    });

    const todayDateStr = getTodayDateString();
    const isTodayOnlySelected = data.start_date === todayDateStr && data.end_date === todayDateStr;

    const { auth, flash } = usePage().props;
    const currentUser = auth.user;
    const userIsSuperAdmin = isSuperAdmin || (currentUser?.role && ['super admin', 'superadmin', 'super_admin'].includes(currentUser.role.toLowerCase()));

    // Modal state for editing date range (Superadmin only)
    const [editModal, setEditModal] = useState({
        isOpen: false,
        request: null,
        start_date: '',
        end_date: '',
        processing: false,
        errors: {},
    });

    const handleOpenEditModal = (req) => {
        setEditModal({
            isOpen: true,
            request: req,
            start_date: req.start_date,
            end_date: req.end_date,
            processing: false,
            errors: {},
        });
    };

    const handleSaveDates = (e) => {
        e.preventDefault();
        if (!editModal.request) return;

        if (!editModal.start_date || !editModal.end_date) {
            setEditModal(prev => ({
                ...prev,
                errors: {
                    start_date: !prev.start_date ? 'Tanggal mulai wajib diisi.' : null,
                    end_date: !prev.end_date ? 'Tanggal selesai wajib diisi.' : null,
                }
            }));
            return;
        }

        if (editModal.start_date > editModal.end_date) {
            setEditModal(prev => ({
                ...prev,
                errors: {
                    end_date: 'Tanggal selesai tidak boleh sebelum tanggal mulai.'
                }
            }));
            return;
        }

        setEditModal(prev => ({ ...prev, processing: true }));

        router.put(route('absensi.pengajuan.update-dates', editModal.request.id), {
            start_date: editModal.start_date,
            end_date: editModal.end_date
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setEditModal({
                    isOpen: false,
                    request: null,
                    start_date: '',
                    end_date: '',
                    processing: false,
                    errors: {},
                });
                Swal.fire({
                    title: 'Berhasil!',
                    text: 'Rentang tanggal pengajuan berhasil diperbarui.',
                    icon: 'success',
                    confirmButtonColor: '#3b82f6',
                    customClass: { popup: 'rounded-2xl' }
                });
            },
            onError: (errs) => {
                setEditModal(prev => ({ ...prev, processing: false, errors: errs }));
            }
        });
    };

    // Modal state for previewing attachments
    const [previewModal, setPreviewModal] = useState({
        isOpen: false,
        url: '',
        downloadUrl: '',
        fallbackUrl: '',
        loadError: false,
        type: '', // 'pdf' or 'image'
        title: '',
        fileName: '',
    });

    useEffect(() => {
        if (flash.success) {
            Swal.fire({
                title: 'Berhasil!',
                text: flash.success,
                icon: 'success',
                confirmButtonColor: '#3b82f6',
                customClass: { popup: 'rounded-2xl' }
            });
            reset();
        }
    }, [flash]);

    const submit = (e) => {
        e.preventDefault();
        if (isCompressingAttachment) return;
        post(route('absensi.pengajuan.store'), {
            preserveScroll: true,
            onSuccess: () => setCurrentPage(1),
        });
    };

    const handleUpdateStatus = (id, status) => {
        router.put(route('absensi.pengajuan.status', id), { status }, {
            preserveScroll: true,
            onSuccess: () => {
                Swal.fire({
                    title: 'Berhasil!',
                    text: 'Status pengajuan berhasil diperbarui.',
                    icon: 'success',
                    confirmButtonColor: '#3b82f6',
                    customClass: { popup: 'rounded-2xl' }
                });
            }
        });
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus Pengajuan?',
            text: 'Data pengajuan dan lampirannya akan dihapus secara permanen!',
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' }
        }).then((result) => {
            if (result.isConfirmed) {
                router.delete(route('absensi.pengajuan.destroy', id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        Swal.fire({
                            title: 'Terhapus!',
                            text: 'Pengajuan berhasil dihapus.',
                            icon: 'success',
                            confirmButtonColor: '#3b82f6',
                            customClass: { popup: 'rounded-2xl' }
                        });
                    },
                    onError: () => {
                        Swal.fire({
                            title: 'Gagal!',
                            text: 'Terjadi kesalahan saat menghapus data.',
                            icon: 'error',
                            confirmButtonColor: '#3b82f6',
                            customClass: { popup: 'rounded-2xl' }
                        });
                    }
                });
            }
        });
    };

    const getStatusIcon = (status) => {
        switch(status) {
            case 'Menunggu': return <Clock className="w-4 h-4 text-amber-500" />;
            case 'Disetujui': return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
            case 'Ditolak': return <XCircle className="w-4 h-4 text-red-500" />;
            default: return null;
        }
    };

    const buildAttachmentRoute = (id, download = false) => {
        let base = `/absensi/pengajuan/${id}/attachment`;
        try {
            if (typeof route === 'function' && route().has && route().has('absensi.pengajuan.attachment')) {
                base = route('absensi.pengajuan.attachment', id);
            }
        } catch (e) {
            // Fallback ke path relatif
        }
        if (!download) return base;
        return `${base}${base.includes('?') ? '&' : '?'}download=1`;
    };

    const getFallbackImageUrl = (rawAttachment) => {
        if (!rawAttachment || !rawAttachment.startsWith('http')) return '';
        const cdnUrl = rawAttachment.replace('://i.ibb.co/', '://i.ibb.co.com/');
        if (cdnUrl.includes('i.ibb.co')) {
            return `https://wsrv.nl/?url=${encodeURIComponent(cdnUrl)}`;
        }
        return cdnUrl;
    };

    const getAttachmentUrl = (req) => {
        if (!req?.attachment && !req?.attachment_url) return null;
        if (req.attachment && (req.attachment.includes('://i.ibb.co/') || req.attachment.includes('://i.ibb.co.com/'))) {
            return req.id ? buildAttachmentRoute(req.id, false) : getFallbackImageUrl(req.attachment);
        }
        if (req.attachment_url && !req.attachment_url.includes('://i.ibb.co/')) {
            return req.attachment_url;
        }
        if (!req.attachment) return null;
        if (req.attachment.startsWith('http://') || req.attachment.startsWith('https://')) {
            return req.attachment;
        }
        return `/storage/${req.attachment}`;
    };

    const isPdf = (urlOrPath) => {
        if (!urlOrPath) return false;
        const clean = urlOrPath.split('?')[0].toLowerCase();
        return clean.endsWith('.pdf');
    };

    const handleOpenPreview = (req) => {
        const url = getAttachmentUrl(req);
        if (!url) return;
        const isPdfFile = isPdf(req.attachment || url);
        const downloadUrl = req.id ? buildAttachmentRoute(req.id, true) : url;
        const fallbackUrl = !isPdfFile ? getFallbackImageUrl(req.attachment) : '';
        setPreviewModal({
            isOpen: true,
            url: url,
            downloadUrl: downloadUrl,
            fallbackUrl: fallbackUrl,
            loadError: false,
            type: isPdfFile ? 'pdf' : 'image',
            title: `Lampiran ${req.type} - ${req.user?.name || 'User'} (${formatDateRangeWithDay(req.start_date, req.end_date)})`,
            fileName: (req.attachment || 'lampiran').split('/').pop(),
        });
    };

    const handleClosePreview = () => {
        setPreviewModal(prev => ({ ...prev, isOpen: false, loadError: false }));
    };

    return (
        <AuthenticatedLayout
            user={currentUser}
            header={<h2 className="font-bold text-2xl text-gray-800 leading-tight">Pengajuan Izin / Sakit</h2>}
        >
            <Head title="Pengajuan Izin/Sakit" />

            <div className="pb-6 pt-0">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    
                    {/* Form Section */}
                    <div className="lg:col-span-1">
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                            <h3 className="font-bold text-lg text-gray-800 mb-6 flex items-center gap-2">
                                <FileText className="text-blue-600 w-5 h-5" />
                                Buat Pengajuan Baru
                            </h3>

                            <form onSubmit={submit} className="space-y-4">
                                <div>
                                    <InputLabel value="Jenis Pengajuan" />
                                    <CustomSelect
                                        value={data.type}
                                        onChange={(val) => setData('type', val)}
                                        options={[
                                            { value: 'Sakit', label: 'Sakit' },
                                            { value: 'Izin', label: 'Izin' },
                                            { value: 'Izin Khusus', label: 'Izin Khusus' },
                                            { value: 'Cuti', label: 'Cuti' }
                                        ]}
                                    />
                                    <InputError message={errors.type} className="mt-2" />
                                </div>

                                <div>
                                    <InputLabel value="Rentang Tanggal" />
                                    <div className="mt-1 flex items-stretch gap-2">
                                        <div className="flex-1 min-w-0">
                                            <CustomDateRangePicker
                                                value={{
                                                    startDate: data.start_date || null,
                                                    endDate: data.end_date || null,
                                                }}
                                                onChange={(range) => {
                                                    setData((prev) => ({
                                                        ...prev,
                                                        start_date: range?.startDate || '',
                                                        end_date: range?.endDate || range?.startDate || '',
                                                    }));
                                                }}
                                                placeholder="Pilih Rentang Tanggal"
                                                primaryColor="blue"
                                                showShortcuts={false}
                                                showFooter={false}
                                                displayFormat="DD MMM YYYY"
                                                readOnly={true}
                                            />
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                const today = getTodayDateString();
                                                setData((prev) => ({
                                                    ...prev,
                                                    start_date: today,
                                                    end_date: today,
                                                }));
                                            }}
                                            className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold border shadow-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                                isTodayOnlySelected
                                                    ? 'bg-blue-600 text-white border-blue-600'
                                                    : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-100'
                                            }`}
                                        >
                                            <Calendar className="w-4 h-4 shrink-0" />
                                            <span>Hari Ini Saja</span>
                                        </button>
                                    </div>
                                    <InputError message={errors.start_date || errors.end_date} className="mt-2" />
                                </div>

                                <div>
                                    <InputLabel value="Alasan / Keterangan" />
                                    <textarea 
                                        className="mt-1 block w-full rounded-xl border-gray-200 focus:border-blue-500 focus:ring-blue-500"
                                        rows="3"
                                        placeholder="Tuliskan keterangan detail pengajuan..."
                                        value={data.reason}
                                        onChange={(e) => setData('reason', e.target.value)}
                                    ></textarea>
                                    <InputError message={errors.reason} className="mt-2" />
                                </div>

                                <div>
                                    <InputLabel value="Lampiran (Surat Dokter, Formulir Cuti, dll)" />
                                    <div className="mt-1 flex items-center justify-center w-full">
                                        <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-gray-300 border-dashed rounded-xl cursor-pointer bg-gray-50 hover:bg-gray-100 transition-colors">
                                            <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                                <UploadCloud className="w-8 h-8 text-gray-500 mb-2" />
                                                <p className="mb-1 text-sm text-gray-600"><span className="font-semibold text-blue-600">Klik untuk upload lampiran</span></p>
                                                <p className="text-xs text-gray-500">PNG, JPG, PDF (Maks 5MB)</p>
                                                {data.attachment && (
                                                    <p className="text-xs font-bold text-white mt-2 bg-emerald-700 px-2.5 py-1 rounded-md truncate max-w-[220px]">
                                                        {data.attachment.name}
                                                    </p>
                                                )}
                                            </div>
                                            <input 
                                                type="file" 
                                                className="hidden" 
                                                accept="image/*,.pdf"
                                                onChange={async (e) => {
                                                    const picked = e.target.files?.[0];
                                                    if (!picked) { setData('attachment', null); return; }
                                                    setIsCompressingAttachment(true);
                                                    try {
                                                        const processed = await compressImageFile(picked, { maxDimension: 1280, quality: 0.8 });
                                                        setData('attachment', processed);
                                                    } finally {
                                                        setIsCompressingAttachment(false);
                                                    }
                                                }}
                                            />
                                        </label>
                                    </div>
                                    <InputError message={errors.attachment} className="mt-2" />
                                </div>

                                <div className="pt-4 flex justify-center">
                                    <button
                                        type="submit"
                                        disabled={processing || isCompressingAttachment}
                                        className="w-full flex items-center justify-center bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-semibold py-3 px-4 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-600 focus:ring-offset-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                    >
                                        {isCompressingAttachment ? 'Memproses File...' : (processing ? 'Mengirim...' : 'Kirim')}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>

                    {/* History Section */}
                    <div className="lg:col-span-2">
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                            <div className="flex items-center justify-between border-b border-gray-50 pb-4 mb-6">
                                <h3 className="font-bold text-lg text-gray-800 flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-blue-600" />
                                    Riwayat Pengajuan
                                </h3>
                                <span className="text-xs font-semibold px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full">
                                    Total: {requests.length}
                                </span>
                            </div>
                            
                            {requests.length === 0 ? (
                                <div className="text-center py-12 text-gray-500">
                                    <FileText className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                                    <p className="font-medium text-sm">Belum ada riwayat pengajuan</p>
                                    <p className="text-xs text-gray-500 mt-1">Formulir yang Anda ajukan akan muncul di sini.</p>
                                </div>
                            ) : (
                                <>
                                    <div className="space-y-4">
                                        {paginatedRequests.map(req => {
                                            const attachmentUrl = getAttachmentUrl(req);
                                            const hasAttachment = Boolean(req.attachment);
                                            const isAttachmentPdf = isPdf(req.attachment || attachmentUrl);
                                            const isOwner = currentUser && req.user_id === currentUser.id;
                                            const canDelete = canApprove || (isOwner && req.status === 'Menunggu');

                                            return (
                                                <div 
                                                    key={req.id} 
                                                    className="p-4 md:p-5 rounded-2xl border border-gray-100 bg-white hover:border-blue-100 hover:shadow-sm transition-all flex flex-col md:flex-row md:items-start justify-between gap-4"
                                                >
                                                    <div className="flex-1 min-w-0">
                                                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                                            <span className={`px-2.5 py-0.5 text-xs font-bold rounded-lg ${
                                                                req.type === 'Sakit' ? 'bg-red-600 text-white' : 
                                                                req.type === 'Cuti' ? 'bg-slate-700 text-white' : 
                                                                'bg-blue-600 text-white'
                                                            }`}>
                                                                {req.type}
                                                            </span>
                                                            <span className="text-sm font-semibold text-gray-800">
                                                                {formatDateRangeWithDay(req.start_date, req.end_date)}
                                                            </span>
                                                            {canApprove && (
                                                                <span className="text-xs font-semibold text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                                                                    {req.user?.name || 'User'}
                                                                </span>
                                                            )}
                                                        </div>

                                                        <p className="text-sm text-gray-600 mt-1 whitespace-pre-line break-words">
                                                            {req.reason}
                                                        </p>

                                                        {/* Lampiran Section */}
                                                        {hasAttachment ? (
                                                            <div className="mt-3 flex flex-wrap items-center gap-2">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => handleOpenPreview(req)}
                                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                                                                    title="Pratinjau lampiran"
                                                                >
                                                                    {isAttachmentPdf ? (
                                                                        <FileText className="w-3.5 h-3.5 text-white" />
                                                                    ) : (
                                                                        <ImageIcon className="w-3.5 h-3.5 text-white" />
                                                                    )}
                                                                    <span>Lihat Lampiran {isAttachmentPdf ? '(PDF)' : ''}</span>
                                                                    <Eye className="w-3.5 h-3.5 text-white ml-0.5" />
                                                                </button>
                                                            </div>
                                                        ) : (
                                                            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-gray-500 italic">
                                                                <Paperclip className="w-3 h-3 text-gray-500" />
                                                                <span>Tidak ada lampiran</span>
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="flex md:flex-col items-center md:items-end justify-between md:justify-start gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-gray-50">
                                                        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gray-50 border border-gray-100">
                                                            {getStatusIcon(req.status)}
                                                            <span className={`text-xs font-bold ${
                                                                req.status === 'Menunggu' ? 'text-amber-600' : 
                                                                req.status === 'Disetujui' ? 'text-emerald-600' : 'text-red-600'
                                                            }`}>
                                                                {req.status}
                                                            </span>
                                                        </div>

                                                        {canApprove && req.status === 'Menunggu' && (
                                                            <div className="flex gap-1.5 mt-1">
                                                                <button 
                                                                    onClick={() => handleUpdateStatus(req.id, 'Disetujui')}
                                                                    className="text-xs px-2.5 py-1 bg-emerald-500 text-white font-semibold rounded-lg hover:bg-emerald-600 shadow-sm transition-colors"
                                                                >
                                                                    Setujui
                                                                </button>
                                                                <button 
                                                                    onClick={() => handleUpdateStatus(req.id, 'Ditolak')}
                                                                    className="text-xs px-2.5 py-1 bg-red-500 text-white font-semibold rounded-lg hover:bg-red-600 shadow-sm transition-colors"
                                                                >
                                                                    Tolak
                                                                </button>
                                                            </div>
                                                        )}

                                                        {(userIsSuperAdmin || canDelete) && (
                                                            <div className="flex items-center gap-1 mt-0.5">
                                                                {userIsSuperAdmin && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleOpenEditModal(req)}
                                                                        className="p-1.5 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                                                        title="Edit Rentang Tanggal"
                                                                    >
                                                                        <Pencil className="w-4 h-4" />
                                                                    </button>
                                                                )}
                                                                {canDelete && (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleDelete(req.id)}
                                                                        className="p-1.5 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                                                        title="Hapus Pengajuan"
                                                                    >
                                                                        <Trash2 className="w-4 h-4" />
                                                                    </button>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="mt-4">
                                        <ClientPagination 
                                            total={requests.length} 
                                            itemsPerPage={itemsPerPage} 
                                            currentPage={currentPage} 
                                            onPageChange={setCurrentPage}
                                            alwaysShow={true}
                                            iconOnlyNav={true}
                                        />
                                    </div>
                                </>
                            )}
                        </div>
                    </div>

                </div>
            </div>

            {/* Modal Preview Lampiran */}
            <Modal show={previewModal.isOpen} onClose={handleClosePreview} maxWidth="3xl">
                <div className="p-6">
                    <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
                        <div className="flex items-center gap-3">
                            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-white ${
                                previewModal.type === 'pdf' ? 'bg-red-600' : 'bg-blue-600'
                            }`}>
                                {previewModal.type === 'pdf' ? (
                                    <FileText className="w-5 h-5 text-white" />
                                ) : (
                                    <ImageIcon className="w-5 h-5 text-white" />
                                )}
                            </div>
                            <div>
                                <h3 className="font-bold text-base text-gray-900 leading-tight">
                                    {previewModal.title}
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5 truncate max-w-md">
                                    {previewModal.fileName}
                                </p>
                            </div>
                        </div>
                        <button
                            onClick={handleClosePreview}
                            className="p-2 text-gray-500 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="bg-gray-50 rounded-2xl p-2 border border-gray-200 flex items-center justify-center min-h-[320px] max-h-[70vh] overflow-auto">
                        {previewModal.type === 'pdf' ? (
                            <iframe
                                src={previewModal.url}
                                className="w-full h-[65vh] rounded-xl bg-white border border-gray-200"
                                title={previewModal.title}
                            />
                        ) : previewModal.loadError ? (
                            <div className="flex flex-col items-center justify-center gap-2 py-10 px-4 text-center text-gray-500">
                                <ImageIcon className="w-10 h-10 text-gray-300" />
                                <p className="text-sm font-medium text-gray-600">Gagal memuat pratinjau gambar.</p>
                                <p className="text-xs text-gray-500">Silakan gunakan tombol Unduh di bawah untuk menyimpan lampiran.</p>
                            </div>
                        ) : (
                            <img
                                key={previewModal.url}
                                src={previewModal.url}
                                alt={previewModal.title}
                                onError={(e) => {
                                    const img = e.currentTarget;
                                    if (previewModal.fallbackUrl && !img.dataset.retried) {
                                        img.dataset.retried = '1';
                                        img.src = previewModal.fallbackUrl;
                                    } else {
                                        setPreviewModal(prev => ({ ...prev, loadError: true }));
                                    }
                                }}
                                className="max-h-[65vh] w-auto max-w-full rounded-xl object-contain shadow-sm bg-white"
                            />
                        )}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-gray-100">
                        <span className="text-xs text-gray-500">
                            Sistem Sanzaya &bull; Dokumen Lampiran
                        </span>
                        <div className="flex items-center gap-2">
                            <a
                                href={previewModal.downloadUrl || previewModal.url}
                                download={previewModal.fileName || true}
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-semibold transition-colors"
                            >
                                <Download className="w-4 h-4" />
                                Unduh
                            </a>
                            <button
                                onClick={handleClosePreview}
                                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-gray-800 rounded-xl text-xs font-semibold transition-colors"
                            >
                                Tutup
                            </button>
                        </div>
                    </div>
                </div>
            </Modal>

            {/* Modal Edit Rentang Tanggal Khusus Superadmin */}
            <Modal show={editModal.isOpen} onClose={() => setEditModal(prev => ({ ...prev, isOpen: false }))} maxWidth="xl">
                <div className="p-6 min-h-[420px]">
                    <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-4">
                        <h3 className="font-bold text-lg text-gray-800 flex items-center gap-2">
                            <Calendar className="w-5 h-5 text-blue-600" />
                            Edit Rentang Tanggal Pengajuan
                        </h3>
                        <button 
                            type="button"
                            onClick={() => setEditModal(prev => ({ ...prev, isOpen: false }))}
                            className="text-gray-500 hover:text-gray-600 p-1 rounded-lg"
                        >
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    {editModal.request && (
                        <div className="mb-4 p-3.5 bg-gray-50 rounded-2xl text-xs space-y-1.5 text-gray-600 border border-gray-100">
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-gray-700">Karyawan:</span>
                                <span className="font-bold text-gray-900">{editModal.request.user?.name || 'User'}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-gray-700">Jenis:</span>
                                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold text-white ${
                                    editModal.request.type === 'Sakit' ? 'bg-red-600' :
                                    editModal.request.type === 'Cuti' ? 'bg-slate-700' : 'bg-blue-600'
                                }`}>{editModal.request.type}</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <span className="font-semibold text-gray-700">Status:</span>
                                <span className={`font-bold ${
                                    editModal.request.status === 'Disetujui' ? 'text-emerald-600' :
                                    editModal.request.status === 'Ditolak' ? 'text-red-600' : 'text-amber-600'
                                }`}>{editModal.request.status}</span>
                            </div>
                            {editModal.request.reason && (
                                <div className="pt-1.5 border-t border-gray-200">
                                    <span className="font-semibold text-gray-700">Alasan: </span>
                                    <span>{editModal.request.reason}</span>
                                </div>
                            )}
                        </div>
                    )}

                    <form onSubmit={handleSaveDates} className="space-y-4">
                        <div>
                            <InputLabel value="Rentang Tanggal" />
                            <div className="mt-1 flex items-stretch gap-2">
                                <div className="flex-1 min-w-0">
                                    <CustomDateRangePicker
                                        value={{
                                            startDate: editModal.start_date || null,
                                            endDate: editModal.end_date || null,
                                        }}
                                        onChange={(range) => setEditModal(prev => ({
                                            ...prev,
                                            start_date: range?.startDate || '',
                                            end_date: range?.endDate || range?.startDate || '',
                                            errors: { ...prev.errors, start_date: null, end_date: null },
                                        }))}
                                        placeholder="Pilih Rentang Tanggal"
                                        primaryColor="blue"
                                        showShortcuts={false}
                                        showFooter={false}
                                        displayFormat="DD MMM YYYY"
                                        readOnly={true}
                                    />
                                </div>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const today = getTodayDateString();
                                        setEditModal(prev => ({
                                            ...prev,
                                            start_date: today,
                                            end_date: today,
                                            errors: { ...prev.errors, start_date: null, end_date: null },
                                        }));
                                    }}
                                    className={`inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 rounded-xl text-xs sm:text-sm font-semibold border shadow-sm whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                                        editModal.start_date === todayDateStr && editModal.end_date === todayDateStr
                                            ? 'bg-blue-600 text-white border-blue-600'
                                            : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-100'
                                    }`}
                                >
                                    <Calendar className="w-4 h-4 shrink-0" />
                                    <span>Hari Ini Saja</span>
                                </button>
                            </div>
                            {(editModal.errors?.start_date || editModal.errors?.end_date) && (
                                <InputError message={editModal.errors.start_date || editModal.errors.end_date} className="mt-1" />
                            )}
                        </div>

                        <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-100">
                            <button
                                type="button"
                                onClick={() => setEditModal(prev => ({ ...prev, isOpen: false }))}
                                className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
                            >
                                Batal
                            </button>
                            <PrimaryButton 
                                disabled={editModal.processing}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-bold px-5 py-2.5 rounded-xl shadow-sm transition-colors"
                            >
                                {editModal.processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                            </PrimaryButton>
                        </div>
                    </form>
                </div>
            </Modal>
        </AuthenticatedLayout>
    );
}
