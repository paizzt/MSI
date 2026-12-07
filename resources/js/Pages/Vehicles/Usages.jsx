import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, Link, usePage, router } from '@inertiajs/react';
import { Activity, Truck, FileText, Image as ImageIcon, Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import dayjs from 'dayjs';
import 'dayjs/locale/id';
dayjs.locale('id');
import Swal from 'sweetalert2';
import CustomSelect from '@/Components/CustomSelect';

const resolveUsagePhotoUrl = (rawUrl, preferredUrl = null) => {
    if (preferredUrl) return preferredUrl;
    if (!rawUrl || typeof rawUrl !== 'string') return null;
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
        if (trimmed.includes('://i.ibb.co/') || trimmed.includes('://i.ibb.co.com/')) {
            const cdnUrl = trimmed.replace('://i.ibb.co/', '://i.ibb.co.com/');
            return `https://wsrv.nl/?url=${encodeURIComponent(cdnUrl)}`;
        }
        return trimmed;
    }
    return `/storage/${trimmed.replace(/^\/+/, '')}`;
};

export default function Usages({ usages, vehicles, filters }) {
    const { flash } = usePage().props;

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus Catatan?',
            text: "Catatan penggunaan ini akan dihapus secara permanen!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' }
        }).then((result) => {
            if (result.isConfirmed) {
                router.delete(route('vehicle-usages.destroy', id), { preserveScroll: true });
            }
        });
    };

    const handleFilterChange = (val) => {
        router.get(route('vehicle-usages.index'), { vehicle_id: val }, { preserveState: true });
    };

    return (
        <AuthenticatedLayout
            user={usePage().props.auth.user}
            header={<h2 className="font-bold text-2xl text-gray-800 leading-tight">Log Penggunaan Armada</h2>}
        >
            <Head title="Log Armada" />

            <div className="pb-6 pt-0 space-y-6">
                <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-6 gap-4">
                    <div className="flex items-center gap-4">
                        <Link 
                            href={route('vehicles.index')}
                            className="p-2.5 bg-white text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-xl shadow-sm transition-all border border-gray-100 flex items-center justify-center w-fit"
                            title="Kembali ke Data Armada"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-arrow-left w-5 h-5" aria-hidden="true"><path d="m12 19-7-7 7-7"></path><path d="M19 12H5"></path></svg>
                        </Link>
                        <div>
                            <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                                <Activity className="w-6 h-6 text-emerald-600" />
                                Riwayat Penggunaan Seluruh Armada
                            </h3>
                        </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                        <div className="w-full sm:w-64">
                            <CustomSelect
                                value={filters.vehicle_id || ''}
                                onChange={handleFilterChange}
                                icon={Truck}
                                placeholder="Semua Kendaraan"
                                options={[
                                    { value: '', label: 'Semua Kendaraan' },
                                    ...vehicles.map(v => ({ value: v.id, label: `${v.license_plate} - ${v.brand_type}` })),
                                ]}
                            />
                        </div>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-500">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-100">
                                <tr>
                                    <th className="px-6 py-4">Tanggal & User</th>
                                    <th className="px-6 py-4">Kendaraan</th>
                                    <th className="px-6 py-4">Status</th>
                                    <th className="px-6 py-4">Tujuan</th>
                                    <th className="px-6 py-4">Odometer</th>
                                    <th className="px-6 py-4">Biaya Bensin</th>
                                    <th className="px-6 py-4 text-center">Bukti Foto</th>
                                    <th className="px-6 py-4 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {usages.data.length > 0 ? usages.data.map((usage) => (
                                    <tr key={usage.id} className="bg-white border-b border-gray-50 hover:bg-gray-50 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-semibold text-gray-900">{dayjs(usage.created_at).format('DD MMM YYYY HH:mm')}</div>
                                            <div className="text-xs text-gray-500 mt-1">Oleh: {usage.user?.name || 'Sistem'}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="font-bold text-gray-900 uppercase">{usage.vehicle?.license_plate}</div>
                                            <div className="text-xs text-gray-500">{usage.vehicle?.brand_type}</div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {usage.status === 'in_use' ? (
                                                <span className="text-amber-600 font-bold text-xs whitespace-nowrap">Sedang Dipakai</span>
                                            ) : (
                                                <span className="text-emerald-700 font-bold text-xs whitespace-nowrap">Selesai</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 font-medium text-gray-800">
                                            {usage.destination || '-'}
                                        </td>
                                        <td className="px-6 py-4 font-semibold text-gray-700">
                                            <div className="text-xs">
                                                <span className="text-gray-500 block">Pergi:</span> 
                                                {usage.last_odometer ? `${usage.last_odometer.toLocaleString('id-ID')} KM` : '-'}
                                            </div>
                                            <div className="text-xs mt-1">
                                                <span className="text-gray-500 block">Pulang:</span> 
                                                {usage.final_odometer ? `${usage.final_odometer.toLocaleString('id-ID')} KM` : '-'}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            {usage.gas_expense > 0 ? (
                                                <span className="font-semibold text-red-600">Rp {Number(usage.gas_expense).toLocaleString('id-ID')}</span>
                                            ) : (
                                                <span className="text-gray-500">-</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <div className="flex justify-center items-center gap-2">
                                                {usage.usage_photo && (
                                                    <a href={resolveUsagePhotoUrl(usage.usage_photo, usage.usage_photo_url)} target="_blank" rel="noopener noreferrer" className="p-2 bg-white border border-gray-200 text-blue-700 hover:bg-blue-600 hover:text-white rounded-lg tooltip transition-colors" title="Lihat Foto Kendaraan">
                                                        <ImageIcon className="w-4 h-4" />
                                                    </a>
                                                )}
                                                {usage.receipt_photo && (
                                                    Array.isArray(usage.receipt_photo) ? (
                                                        usage.receipt_photo.map((photo, idx) => (
                                                            <a key={idx} href={resolveUsagePhotoUrl(photo, usage.receipt_photo_urls?.[idx])} target="_blank" rel="noopener noreferrer" className="p-2 bg-white border border-gray-200 text-amber-700 hover:bg-amber-600 hover:text-white rounded-lg tooltip transition-colors" title={`Lihat Nota Bensin ${idx + 1}`}>
                                                                <FileText className="w-4 h-4" />
                                                            </a>
                                                        ))
                                                    ) : (
                                                        <a href={resolveUsagePhotoUrl(usage.receipt_photo, usage.receipt_photo_urls?.[0])} target="_blank" rel="noopener noreferrer" className="p-2 bg-white border border-gray-200 text-amber-700 hover:bg-amber-600 hover:text-white rounded-lg tooltip transition-colors" title="Lihat Nota Bensin">
                                                            <FileText className="w-4 h-4" />
                                                        </a>
                                                    )
                                                )}
                                                {!usage.usage_photo && !usage.receipt_photo && (
                                                    <span className="text-xs text-gray-500">-</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex justify-center">
                                                <button 
                                                    onClick={() => handleDelete(usage.id)}
                                                    className="p-2 text-red-700 bg-white border border-gray-200 hover:bg-red-600 hover:text-white rounded-lg transition-colors tooltip"
                                                    title="Hapus Catatan"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan="8" className="px-6 py-8 text-center text-gray-500">
                                            Belum ada data log penggunaan.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* Pagination */}
                {usages.links && usages.links.length > 3 && (
                    <div className="flex justify-center mt-6">
                        <div className="flex flex-wrap items-center justify-center gap-1 bg-white p-1 rounded-xl shadow-sm border border-gray-100">
                            {usages.links.map((link, k) => {
                                const labelStr = String(link.label || '');
                                const isPrev = k === 0 || /previous|&laquo;|«/i.test(labelStr);
                                const isNext = k === usages.links.length - 1 || /next|&raquo;|»/i.test(labelStr);
                                const navTitle = isPrev ? 'Halaman sebelumnya' : isNext ? 'Halaman selanjutnya' : undefined;
                                const content = isPrev ? <ChevronLeft className="w-4 h-4" /> : isNext ? <ChevronRight className="w-4 h-4" /> : <span dangerouslySetInnerHTML={{ __html: link.label }} />;

                                return link.url ? (
                                    <Link
                                        key={k}
                                        href={link.url}
                                        aria-label={navTitle}
                                        title={navTitle}
                                        className={`inline-flex items-center justify-center text-sm rounded-lg border font-medium ${isPrev || isNext ? 'px-2.5 py-1.5 min-w-[34px]' : 'px-3 py-1'} ${
                                            link.active 
                                                ? 'bg-blue-600 text-white font-semibold border-blue-600' 
                                                : 'bg-white text-gray-600 hover:bg-gray-50 hover:text-blue-600 border-gray-200'
                                        }`}
                                    >
                                        {content}
                                    </Link>
                                ) : (
                                    <span
                                        key={k}
                                        aria-label={navTitle}
                                        title={navTitle}
                                        className={`inline-flex items-center justify-center text-sm rounded-lg border font-medium bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed ${isPrev || isNext ? 'px-2.5 py-1.5 min-w-[34px]' : 'px-3 py-1'}`}
                                    >
                                        {content}
                                    </span>
                                );
                            })}
                        </div>
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
