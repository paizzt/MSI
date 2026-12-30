import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, router } from '@inertiajs/react';
import { useState, useMemo } from 'react';
import Modal from '@/Components/Modal';
import ExportDropdown from '@/Components/ExportDropdown';
import CustomSelect from '@/Components/CustomSelect';
import SecondaryButton from '@/Components/SecondaryButton';
import ClientPagination from '@/Components/ClientPagination';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
import {
    Download,
    Eye,
    X,
    Calendar,
} from 'lucide-react';

dayjs.locale('id');

const MONTHS = [
    { value: 1, label: 'Januari' },
    { value: 2, label: 'Februari' },
    { value: 3, label: 'Maret' },
    { value: 4, label: 'April' },
    { value: 5, label: 'Mei' },
    { value: 6, label: 'Juni' },
    { value: 7, label: 'Juli' },
    { value: 8, label: 'Agustus' },
    { value: 9, label: 'September' },
    { value: 10, label: 'Oktober' },
    { value: 11, label: 'November' },
    { value: 12, label: 'Desember' },
];

const getStatusMeta = (status) => {
    if (status === 'paid') {
        return { label: 'Dibayarkan', dot: 'bg-emerald-600', text: 'text-emerald-700' };
    }
    if (status === 'published') {
        return { label: 'Publik', dot: 'bg-blue-600', text: 'text-blue-700' };
    }
    return { label: 'Draft', dot: 'bg-gray-400', text: 'text-gray-600' };
};

export default function MySlip({ auth, slips = [], year, user }) {
    const [selectedYear, setSelectedYear] = useState(Number(year) || new Date().getFullYear());
    const [previewSlip, setPreviewSlip] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(20);

    const formatRp = (val) => {
        if (!val || isNaN(val)) return 'Rp 0';
        return `Rp ${new Intl.NumberFormat('id-ID').format(Math.round(val))}`;
    };

    const handleYearChange = (newYear) => {
        const y = parseInt(newYear, 10);
        setSelectedYear(y);
        setCurrentPage(1);
        router.get(route('salaries.my-slip'), { year: y }, {
            preserveState: true,
            preserveScroll: true,
        });
    };

    const totalsYear = useMemo(() => {
        return slips.reduce(
            (acc, s) => ({
                penerimaan: acc.penerimaan + (parseFloat(s.total_penerimaan) || 0),
                potongan: acc.potongan + (parseFloat(s.total_potongan) || 0),
                thp: acc.thp + (parseFloat(s.total_diterima) || 0),
            }),
            { penerimaan: 0, potongan: 0, thp: 0 }
        );
    }, [slips]);

    const paginatedSlips = slips.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);
    const employeeName = user?.name || auth.user?.name || '-';
    const employeeMeta = [
        user?.position?.name || 'Karyawan',
        user?.division?.name || null,
        user?.company?.name || null,
        user?.employee_id || user?.nik || null,
    ].filter(Boolean).join(' • ');

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-xl sm:text-2xl text-gray-800 leading-tight">Slip Gaji</h2>}
        >
            <Head title="Slip Gaji Saya" />

            <div className="pb-6 pt-0 space-y-5">
                {/* Header & Employee Identity Card */}
                <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-200 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                            <div className="flex items-baseline gap-2.5 flex-wrap">
                                <h1 className="text-lg sm:text-xl font-bold text-gray-900 tracking-tight">
                                    Slip Gaji Saya
                                </h1>
                                <span className="text-xs font-medium text-gray-500 tabular-nums">
                                    ({slips.length} slip tahun {selectedYear})
                                </span>
                            </div>
                            <p className="mt-1 text-xs sm:text-sm text-gray-700 font-medium truncate">
                                {employeeName}
                            </p>
                            <p className="text-xs text-gray-500 truncate">
                                {employeeMeta}
                            </p>
                        </div>

                        <div className="w-full sm:w-44 shrink-0">
                            <label className="block text-xs font-medium text-gray-600 mb-1">Tahun Periode</label>
                            <CustomSelect
                                value={selectedYear}
                                onChange={handleYearChange}
                                icon={Calendar}
                                options={[2024, 2025, 2026, 2027, 2028].map((y) => ({ value: y, label: `Tahun ${y}` }))}
                            />
                        </div>
                    </div>

                    {/* Clean 4-Metric Summary Strip */}
                    <div className="pt-4 border-t border-gray-200 grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-200 border-t-2 border-t-gray-700">
                            <p className="text-xs text-gray-500 font-medium">Slip Terbit ({selectedYear})</p>
                            <p className="mt-1 text-base sm:text-lg font-bold text-gray-900 tabular-nums">
                                {slips.length} Bulan
                            </p>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-200 border-t-2 border-t-blue-600">
                            <p className="text-xs text-gray-500 font-medium">Total Penerimaan</p>
                            <p className="mt-1 text-sm sm:text-base font-bold text-gray-900 tabular-nums truncate">
                                {formatRp(totalsYear.penerimaan)}
                            </p>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-200 border-t-2 border-t-rose-600">
                            <p className="text-xs text-gray-500 font-medium">Total Potongan</p>
                            <p className="mt-1 text-sm sm:text-base font-bold text-red-700 tabular-nums truncate">
                                {formatRp(totalsYear.potongan)}
                            </p>
                        </div>
                        <div className="bg-gray-50 rounded-xl p-3.5 border border-gray-200 border-t-2 border-t-emerald-600">
                            <p className="text-xs text-gray-500 font-medium">Total Diterima (THP)</p>
                            <p className="mt-1 text-sm sm:text-base font-bold text-emerald-700 tabular-nums truncate">
                                {formatRp(totalsYear.thp)}
                            </p>
                        </div>
                    </div>
                </div>

                {/* Main Slip List Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
                    <div className="px-4 sm:px-5 py-3.5 border-b border-gray-200 flex items-center justify-between gap-2 bg-gray-50">
                        <h3 className="text-sm font-semibold text-gray-900">
                            Riwayat Slip Gaji Tahun {selectedYear}
                        </h3>
                        <span className="text-xs font-medium text-gray-500 tabular-nums">
                            {slips.length} data
                        </span>
                    </div>

                    {/* Mobile Card List (< md) */}
                    <div className="block md:hidden divide-y divide-gray-200">
                        {paginatedSlips.length === 0 ? (
                            <div className="p-8 text-center text-gray-500 text-sm">
                                Slip gaji untuk tahun {selectedYear} belum diterbitkan oleh bagian HRD/Keuangan.
                            </div>
                        ) : (
                            paginatedSlips.map((slip) => {
                                const monthLabel = MONTHS.find((m) => m.value === slip.period_month)?.label || slip.period_month;
                                const statusMeta = getStatusMeta(slip.status);

                                return (
                                    <div key={slip.id} className="p-4 bg-white space-y-3">
                                        <div
                                            onClick={() => setPreviewSlip(slip)}
                                            className="cursor-pointer space-y-2.5"
                                        >
                                            <div className="flex items-baseline justify-between gap-2">
                                                <h4 className="font-semibold text-gray-900 text-sm">
                                                    {monthLabel} {slip.period_year}
                                                </h4>
                                                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.text}`}>
                                                    <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                                                    {statusMeta.label}
                                                </span>
                                            </div>

                                            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                                                <div>
                                                    <span className="text-gray-500 block">Gaji Pokok</span>
                                                    <span className="font-semibold text-gray-900 tabular-nums">{formatRp(slip.gaji_pokok)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 block">Total Penerimaan</span>
                                                    <span className="font-semibold text-blue-700 tabular-nums">{formatRp(slip.total_penerimaan)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 block">Total Potongan</span>
                                                    <span className="font-semibold text-red-700 tabular-nums">{formatRp(slip.total_potongan)}</span>
                                                </div>
                                                <div>
                                                    <span className="text-gray-500 block">Gaji Bersih (THP)</span>
                                                    <span className="font-bold text-emerald-700 tabular-nums text-sm">{formatRp(slip.total_diterima)}</span>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center gap-2 pt-2.5 border-t border-gray-100">
                                            <button
                                                type="button"
                                                onClick={() => setPreviewSlip(slip)}
                                                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 min-h-[38px] bg-white hover:bg-gray-50 text-gray-800 border border-gray-300 rounded-lg text-xs font-semibold transition-colors"
                                            >
                                                <Eye className="w-3.5 h-3.5" />
                                                Lihat Rincian
                                            </button>
                                            <ExportDropdown
                                                pdfRoute={route('salaries.slip.pdf', slip.id)}
                                                defaultOrientation="portrait"
                                                bypassPermissionCheck={true}
                                                trigger={
                                                    <button
                                                        type="button"
                                                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-colors"
                                                    >
                                                        <Download className="w-3.5 h-3.5" />
                                                        PDF
                                                    </button>
                                                }
                                            />
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>

                    {/* Desktop Table (>= md) */}
                    <div className="hidden md:block overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-700 border-collapse">
                            <thead className="text-xs text-gray-600 uppercase tracking-wider bg-gray-50 border-b border-gray-200">
                                <tr>
                                    <th className="px-5 py-3 font-semibold">Periode</th>
                                    <th className="px-4 py-3 font-semibold text-right">Gaji Pokok</th>
                                    <th className="px-4 py-3 font-semibold text-right">Total Penerimaan</th>
                                    <th className="px-4 py-3 font-semibold text-right">Total Potongan</th>
                                    <th className="px-4 py-3 font-semibold text-right">Gaji Bersih (THP)</th>
                                    <th className="px-4 py-3 font-semibold">Status</th>
                                    <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {paginatedSlips.length === 0 ? (
                                    <tr>
                                        <td colSpan="7" className="px-6 py-10 text-center text-gray-500 text-sm">
                                            Slip gaji untuk tahun {selectedYear} belum diterbitkan oleh bagian HRD/Keuangan.
                                        </td>
                                    </tr>
                                ) : (
                                    paginatedSlips.map((slip) => {
                                        const monthLabel = MONTHS.find((m) => m.value === slip.period_month)?.label || slip.period_month;
                                        const statusMeta = getStatusMeta(slip.status);

                                        return (
                                            <tr
                                                key={slip.id}
                                                onClick={() => setPreviewSlip(slip)}
                                                className="bg-white hover:bg-gray-50 transition-colors cursor-pointer"
                                            >
                                                <td className="px-5 py-3.5">
                                                    <div className="font-semibold text-gray-900">
                                                        {monthLabel} {slip.period_year}
                                                    </div>
                                                    {slip.payment_date && (
                                                        <div className="text-xs text-gray-500">
                                                            Dibayar: {dayjs(slip.payment_date).format('DD MMM YYYY')}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-medium text-gray-900 whitespace-nowrap tabular-nums">
                                                    {formatRp(slip.gaji_pokok)}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-medium text-blue-700 whitespace-nowrap tabular-nums">
                                                    {formatRp(slip.total_penerimaan)}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-medium text-red-700 whitespace-nowrap tabular-nums">
                                                    {formatRp(slip.total_potongan)}
                                                </td>
                                                <td className="px-4 py-3.5 text-right font-bold text-emerald-700 whitespace-nowrap tabular-nums">
                                                    {formatRp(slip.total_diterima)}
                                                </td>
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusMeta.text}`}>
                                                        <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                                                        {statusMeta.label}
                                                    </span>
                                                </td>
                                                <td className="px-5 py-3.5 text-right whitespace-nowrap">
                                                    <div className="inline-flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                        <button
                                                            type="button"
                                                            onClick={() => setPreviewSlip(slip)}
                                                            className="inline-flex items-center justify-center p-2 min-w-[34px] min-h-[34px] bg-white hover:bg-gray-100 text-gray-600 hover:text-blue-700 border border-gray-200 rounded-lg transition-colors"
                                                            title="Lihat Rincian Slip"
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </button>
                                                        <ExportDropdown
                                                            pdfRoute={route('salaries.slip.pdf', slip.id)}
                                                            defaultOrientation="portrait"
                                                            bypassPermissionCheck={true}
                                                            trigger={
                                                                <button
                                                                    type="button"
                                                                    className="inline-flex items-center justify-center p-2 min-w-[34px] min-h-[34px] bg-white hover:bg-emerald-50 text-gray-600 hover:text-emerald-700 border border-gray-200 rounded-lg transition-colors"
                                                                    title="Pratinjau & Unduh Slip PDF"
                                                                >
                                                                    <Download className="w-4 h-4" />
                                                                </button>
                                                            }
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {slips.length > 0 && (
                        <div className="border-t border-gray-200">
                            <ClientPagination
                                total={slips.length}
                                itemsPerPage={itemsPerPage}
                                currentPage={currentPage}
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage}
                                alwaysShow={true}
                            />
                        </div>
                    )}
                </div>
            </div>

            {/* Modal: Pratinjau Detail Slip Gaji */}
            <Modal show={!!previewSlip} onClose={() => setPreviewSlip(null)} maxWidth="2xl">
                {previewSlip && (
                    <div className="flex flex-col bg-white max-h-[88dvh] overflow-hidden">
                        {/* Sticky Header */}
                        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-gray-200 bg-gray-50">
                            <div className="min-w-0">
                                <h3 className="font-bold text-gray-900 text-base sm:text-lg truncate">
                                    Slip Gaji {MONTHS.find((m) => m.value === previewSlip.period_month)?.label} {previewSlip.period_year}
                                </h3>
                                <p className="text-xs text-gray-500 truncate mt-0.5">
                                    {previewSlip.company?.name || previewSlip.user?.company?.name || 'PT MEDICAL SOLUTION INDONESIA'}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setPreviewSlip(null)}
                                aria-label="Tutup slip gaji"
                                className="inline-flex items-center justify-center min-w-[44px] min-h-[44px] sm:min-w-[38px] sm:min-h-[38px] bg-white border border-gray-200 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-colors shrink-0"
                            >
                                <X className="w-4 h-4 sm:w-5 sm:h-5" />
                            </button>
                        </div>

                        {/* Body */}
                        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-4 text-xs sm:text-sm custom-scrollbar">
                            {/* Employee Info */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
                                <div>
                                    <span className="text-gray-500 block text-xs">Nama Karyawan</span>
                                    <span className="font-semibold text-gray-900">{previewSlip.user?.name || '-'}</span>
                                </div>
                                <div>
                                    <span className="text-gray-500 block text-xs">Jabatan / Divisi</span>
                                    <span className="font-semibold text-gray-900">
                                        {previewSlip.user?.position?.name || '-'} / {previewSlip.user?.division?.name || '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500 block text-xs">NIK / ID Karyawan</span>
                                    <span className="font-semibold text-gray-900 tabular-nums">
                                        {previewSlip.user?.employee_id || previewSlip.user?.nik || '-'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-gray-500 block text-xs">Tanggal Pembayaran</span>
                                    <span className="font-semibold text-gray-900">
                                        {previewSlip.payment_date ? dayjs(previewSlip.payment_date).format('DD MMMM YYYY') : '-'}
                                    </span>
                                </div>
                            </div>

                            {/* Penerimaan & Potongan */}
                            {(() => {
                                const jamLembur = Number(previewSlip.jumlah_jam_lembur) || ((Number(previewSlip.jumlah_lembur_weekday_pertama) || 0) + (Number(previewSlip.jumlah_jam_lembur_weekday_berikutnya) || 0) + (Number(previewSlip.jumlah_jam_lembur_sabtu) || 0));
                                const potKeterlambatan = Number(previewSlip.potongan_keterlambatan || 0) || (Number(previewSlip.jumlah_terlambat || 0) > 0 && Number(previewSlip.potongan_absen || 0) > 0 ? Number(previewSlip.potongan_absen || 0) : 0);
                                const potAbsen = Number(previewSlip.potongan_keterlambatan || 0) > 0 ? Number(previewSlip.potongan_absen || 0) : (Number(previewSlip.jumlah_terlambat || 0) > 0 ? 0 : Number(previewSlip.potongan_absen || 0));
                                const hasDetailBpjs = (Number(previewSlip.tunjangan_jkn || 0) + Number(previewSlip.tunjangan_jkk || 0) + Number(previewSlip.tunjangan_jkm || 0) + Number(previewSlip.tunjangan_jht || 0)) > 0;

                                return (
                                    <>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
                                                <h5 className="font-bold text-gray-900 border-b border-gray-200 pb-2 text-xs uppercase tracking-wider">
                                                    Penerimaan
                                                </h5>
                                                <div className="space-y-1.5 text-xs text-gray-600">
                                                    <div className="flex justify-between gap-2"><span>Gaji Pokok</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.gaji_pokok)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Operasional</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.operasional)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Jam Lembur ({jamLembur} jam)</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.lembur)}</strong></div>
                                                    {Number(previewSlip.tunjangan_jabatan || 0) > 0 && (
                                                        <div className="flex justify-between gap-2"><span>T. Jabatan</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.tunjangan_jabatan)}</strong></div>
                                                    )}
                                                    {Number(previewSlip.thr || 0) > 0 && (
                                                        <div className="flex justify-between gap-2"><span>THR</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.thr)}</strong></div>
                                                    )}
                                                    <div className="flex justify-between gap-2 border-t border-gray-200 pt-2 font-bold text-blue-700">
                                                        <span>Total Penerimaan</span>
                                                        <span className="tabular-nums">{formatRp(previewSlip.total_penerimaan)}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="bg-white border border-gray-200 rounded-xl p-4 space-y-2">
                                                <h5 className="font-bold text-gray-900 border-b border-gray-200 pb-2 text-xs uppercase tracking-wider">
                                                    Potongan
                                                </h5>
                                                <div className="space-y-1.5 text-xs text-gray-600">
                                                    <div className="flex justify-between gap-2"><span>Keterlambatan ({previewSlip.jumlah_terlambat || 0}x)</span><strong className="text-red-700 tabular-nums">{formatRp(potKeterlambatan)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Iuran BPJS Kesehatan ({previewSlip.bpjs_kesehatan_persen}%)</span><strong className="text-red-700 tabular-nums">{formatRp(previewSlip.bpjs_kesehatan)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Iuran BPJS Ketenagakerjaan ({previewSlip.bpjs_ketenagakerjaan_persen}%)</span><strong className="text-red-700 tabular-nums">{formatRp(previewSlip.bpjs_ketenagakerjaan)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Potongan Pinjaman</span><strong className="text-red-700 tabular-nums">{formatRp(previewSlip.potongan_pinjaman)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Pajak (PPh 21)</span><strong className="text-red-700 tabular-nums">{formatRp(previewSlip.pajak)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Potongan Absen</span><strong className="text-red-700 tabular-nums">{formatRp(potAbsen)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Piutang</span><strong className="text-red-700 tabular-nums">{formatRp(previewSlip.piutang)}</strong></div>
                                                    <div className="flex justify-between gap-2"><span>Potongan Lainnya</span><strong className="text-red-700 tabular-nums">{formatRp(previewSlip.potongan_lainnya)}</strong></div>
                                                    <div className="flex justify-between gap-2 border-t border-gray-200 pt-2 font-bold text-red-700">
                                                        <span>Total Potongan</span>
                                                        <span className="tabular-nums">{formatRp(previewSlip.total_potongan)}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* Tunjangan BPJS Perusahaan */}
                                        <div className="bg-gray-50 border border-gray-200 p-3.5 rounded-xl text-xs text-gray-700 space-y-2">
                                            <div className="flex items-center justify-between gap-2 border-b border-gray-200 pb-1.5">
                                                <span className="font-bold text-gray-900">Tunjangan BPJS Dibayarkan Perusahaan</span>
                                                <strong className="font-bold text-gray-900 tabular-nums whitespace-nowrap">
                                                    {formatRp(previewSlip.total_bpjs_perusahaan)}
                                                </strong>
                                            </div>
                                            {hasDetailBpjs ? (
                                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                                    <div><span className="text-gray-500 block">Tunjangan JKN ({previewSlip.tunjangan_jkn_persen ?? 5}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.tunjangan_jkn)}</strong></div>
                                                    <div><span className="text-gray-500 block">Tunjangan JKK ({previewSlip.tunjangan_jkk_persen ?? 0.24}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.tunjangan_jkk)}</strong></div>
                                                    <div><span className="text-gray-500 block">Tunjangan JKM ({previewSlip.tunjangan_jkm_persen ?? 0.3}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.tunjangan_jkm)}</strong></div>
                                                    <div><span className="text-gray-500 block">Tunjangan JHT ({previewSlip.tunjangan_jht_persen ?? 3.7}%)</span><strong className="text-gray-900 tabular-nums">{formatRp(previewSlip.tunjangan_jht)}</strong></div>
                                                </div>
                                            ) : (
                                                <div className="text-xs text-gray-600">
                                                    BPJS Kes ({previewSlip.bpjs_kesehatan_perusahaan_persen}%): {formatRp(previewSlip.bpjs_kesehatan_perusahaan)} | BPJS TK ({previewSlip.bpjs_ketenagakerjaan_perusahaan_persen}%): {formatRp(previewSlip.bpjs_ketenagakerjaan_perusahaan)}
                                                </div>
                                            )}
                                        </div>
                                    </>
                                );
                            })()}

                            {/* THP Box */}
                            <div className="bg-gray-50 border border-gray-300 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <div className="min-w-0">
                                    <span className="font-bold text-emerald-900 uppercase block text-xs tracking-wide">
                                        Total Gaji Diterima (Take Home Pay)
                                    </span>
                                    {previewSlip.terbilang && (
                                        <span className="text-xs text-emerald-800 italic block mt-0.5">
                                            Terbilang: {previewSlip.terbilang}
                                        </span>
                                    )}
                                </div>
                                <span className="text-lg sm:text-xl font-extrabold text-emerald-800 tabular-nums whitespace-nowrap">
                                    {formatRp(previewSlip.total_diterima)}
                                </span>
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="shrink-0 px-4 sm:px-6 py-3.5 border-t border-gray-200 bg-gray-50 flex flex-wrap items-center justify-end gap-2">
                            <SecondaryButton type="button" onClick={() => setPreviewSlip(null)} className="rounded-xl px-4 py-2 min-h-[42px]">
                                Tutup
                            </SecondaryButton>
                            <ExportDropdown
                                pdfRoute={route('salaries.slip.pdf', previewSlip.id)}
                                defaultOrientation="portrait"
                                bypassPermissionCheck={true}
                                trigger={
                                    <button
                                        type="button"
                                        className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[42px] bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors shadow-sm"
                                    >
                                        <Download className="w-4 h-4" />
                                        Pratinjau &amp; Unduh PDF
                                    </button>
                                }
                            />
                        </div>
                    </div>
                )}
            </Modal>
        </AuthenticatedLayout>
    );
}
