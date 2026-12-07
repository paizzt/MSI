import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import ExportDropdown from '@/Components/ExportDropdown';
import { Head, useForm, usePage } from '@inertiajs/react';
import { ShoppingCart, Calendar, PackageOpen, Box, Download, FileText } from 'lucide-react';
import Swal from 'sweetalert2';
import { useEffect } from 'react';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import CustomDatePicker from '@/Components/CustomDatePicker';

export default function BHP({ requests, today }) {
    const user = usePage().props.auth.user;

    const { data, setData, post, processing, errors, reset } = useForm({
        request_date: today,
        department: 'Sales',
        target_date: '',
        product_name: '',
        specifications: '',
    });

    const { flash } = usePage().props;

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
        post(route('requests.bhp.store'), { preserveScroll: true });
    };

    return (
        <AuthenticatedLayout
            user={user}
            header={<h2 className="font-bold text-2xl text-gray-800 leading-tight">Pengajuan BHP</h2>}
        >
            <Head title="Pengajuan BHP" />

            <div className="pb-6 pt-0">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    {/* Left Column: Form & History */}
                    <div className="lg:col-span-7 space-y-8">
                        {/* Form Pengajuan BHP */}
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                            <div className="mb-6 border-b border-gray-50 pb-4">
                                <h3 className="font-bold text-xl text-gray-800 flex items-center gap-2">
                                    <ShoppingCart className="text-amber-600" /> Form Pengajuan BHP
                                </h3>
                                <p className="text-gray-500 text-sm mt-1">Ajukan kebutuhan Barang Habis Pakai harian untuk divisi Anda.</p>
                            </div>

                            <form onSubmit={submit} className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <InputLabel value="Tanggal Pengajuan" className="flex items-center gap-2"><Calendar className="w-4 h-4 text-gray-500"/> Tanggal Pengajuan</InputLabel>
                                        <TextInput 
                                            type="date"
                                            className="mt-1 block w-full bg-gray-50 text-gray-600" 
                                            value={data.request_date}
                                            readOnly
                                        />
                                    </div>
                                    <div>
                                        <InputLabel value="Divisi / Departemen *" />
                                        <TextInput 
                                            className="mt-1 block w-full" 
                                            value={data.department}
                                            onChange={(e) => setData('department', e.target.value)}
                                        />
                                        <InputError message={errors.department} className="mt-2" />
                                    </div>
                                </div>

                                <div>
                                    <InputLabel value="Target Tanggal Barang Dibutuhkan *" className="flex items-center gap-2"><Calendar className="w-4 h-4 text-amber-600"/> Tanggal Dibutuhkan</InputLabel>
                                    <div className="md:w-1/2 mt-1">
                                        <CustomDatePicker 
                                            value={data.target_date}
                                            onChange={(val) => setData('target_date', val)}
                                        />
                                    </div>
                                    <InputError message={errors.target_date} className="mt-2" />
                                </div>

                                <div className="space-y-6">
                                    <div>
                                        <InputLabel value="Nama Produk / Barang *" className="flex items-center gap-2"><PackageOpen className="w-4 h-4 text-amber-600"/> Nama Barang</InputLabel>
                                        <TextInput 
                                            className="mt-1 block w-full" 
                                            value={data.product_name}
                                            onChange={(e) => setData('product_name', e.target.value)}
                                        />
                                        <InputError message={errors.product_name} className="mt-2" />
                                    </div>
                                    <div>
                                        <InputLabel value="Spesifikasi Detail & Jumlah *" />
                                        <textarea 
                                            className="mt-1 block w-full rounded-xl border-gray-200 focus:border-amber-600 focus:ring-amber-600"
                                            rows="3"
                                            value={data.specifications}
                                            onChange={(e) => setData('specifications', e.target.value)}
                                        ></textarea>
                                        <InputError message={errors.specifications} className="mt-2" />
                                    </div>
                                </div>

                                <div className="pt-4 flex justify-end">
                                    <PrimaryButton disabled={processing} >
                                        Ajukan
                                    </PrimaryButton>
                                </div>
                            </form>
                        </div>

                        {/* Daftar BHP */}
                        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
                            <h3 className="font-bold text-xl text-gray-800 mb-6 flex items-center gap-2 border-b border-gray-50 pb-4">
                                <Box className="text-blue-500" /> Riwayat Pengajuan BHP
                            </h3>

                            {requests.length === 0 ? (
                                <div className="text-center py-10 text-gray-500">
                                    <ShoppingCart className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                                    <p>Belum ada riwayat pengajuan BHP</p>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {requests.map(req => (
                                        <div key={req.id} className="p-5 rounded-2xl border border-gray-100 hover:shadow-md transition-all flex flex-col justify-between">
                                            <div>
                                                <div className="flex justify-between items-start mb-2">
                                                    <h4 className="font-bold text-lg text-gray-800">{req.product_name}</h4>
                                                    <span className="text-xs text-gray-500 font-medium">{req.request_date}</span>
                                                </div>
                                                <p className="text-sm text-gray-600 mb-4">{req.specifications}</p>
                                            </div>
                                            <div className="flex items-center justify-between mt-auto pt-4 border-t border-gray-50">
                                                <p className="text-xs font-semibold text-gray-500"><span className="font-normal text-gray-500">Dibutuhkan: </span>{req.target_date}</p>
                                                <div className="flex gap-2">
                                                    <span className={`text-xs font-bold ${req.status === 'Disetujui' ? 'text-emerald-700' : req.status === 'Ditolak' ? 'text-red-600' : 'text-amber-600'}`}>
                                                        {req.status}
                                                    </span>
                                                    {/* Simulate approval logic for demo purposes */}
                                                    {req.status !== 'Ditolak' && (
                                                        <ExportDropdown pdfRoute={route('requests.bhp.pdf', req.id)} trigger={
                                                        <button type="button" className="px-3.5 py-2 min-h-[44px] sm:min-h-0 sm:py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors flex items-center gap-1 shadow-xs">
                                                            <Download className="w-3 h-3" /> PDF
                                                        </button>
                                                    } />
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Live Preview Paper */}
                    <div className="lg:col-span-5 relative">
                        <div className="sticky top-6">
                            <h3 className="font-bold text-xl text-gray-800 mb-4 flex items-center gap-2 px-2">
                                <FileText className="text-gray-500" /> Preview Cetak (A4)
                            </h3>
                            
                            <div className="bg-white shadow-md rounded-sm p-8 sm:p-10 w-full aspect-[1/1.414] relative border border-gray-200 font-serif text-gray-900 mx-auto max-w-[500px]">
                                {/* Paper watermark / styling */}
                                <div className="absolute inset-0 border-[20px] border-white pointer-events-none rounded-sm"></div>

                                <div className="relative z-10 h-full flex flex-col">
                                    <div className="text-center border-b-2 border-gray-800 pb-4 mb-6">
                                        <h1 className="text-xl sm:text-2xl font-bold uppercase tracking-wide">Pengajuan BHP</h1>
                                        <h2 className="text-sm text-gray-600 mt-1 uppercase">(Barang Habis Pakai)</h2>
                                    </div>

                                    <div className="space-y-4 text-sm sm:text-base">
                                        <div className="flex border-b border-gray-100 pb-2">
                                            <span className="w-32 font-semibold">Divisi</span>
                                            <span className="px-2">:</span>
                                            <span className="flex-1">{data.department || <span className="text-gray-300 italic">..........................</span>}</span>
                                        </div>
                                        <div className="flex border-b border-gray-100 pb-2">
                                            <span className="w-32 font-semibold">Tgl Pengajuan</span>
                                            <span className="px-2">:</span>
                                            <span className="flex-1">{data.request_date || <span className="text-gray-300 italic">..........................</span>}</span>
                                        </div>
                                        <div className="flex border-b border-gray-100 pb-2">
                                            <span className="w-32 font-semibold">Tgl Dibutuhkan</span>
                                            <span className="px-2">:</span>
                                            <span className="flex-1">{data.target_date || <span className="text-gray-300 italic">..........................</span>}</span>
                                        </div>
                                    </div>

                                    <div className="mt-8 flex-1">
                                        <h4 className="font-semibold mb-3">Rincian Permintaan:</h4>
                                        <div className="min-h-[150px] border-2 border-dashed border-gray-300 p-4 bg-gray-50 rounded-lg">
                                            {data.product_name || data.specifications ? (
                                                <>
                                                    <p className="font-bold text-lg mb-1">{data.product_name}</p>
                                                    <p className="whitespace-pre-wrap text-gray-700">{data.specifications}</p>
                                                </>
                                            ) : (
                                                <div className="h-full flex items-center justify-center text-gray-300 italic text-sm">
                                                    Isi form di samping untuk melihat rincian di sini...
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    <div className="mt-auto pt-8 flex justify-end">
                                        <div className="text-center w-40">
                                            <p className="mb-16 text-sm">Pemohon,</p>
                                            <p className="font-bold underline text-sm">{user.name}</p>
                                            <p className="text-xs text-gray-500 mt-1">{data.department || 'Divisi'}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
