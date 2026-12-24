import React, { useEffect, useState } from 'react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, Link } from '@inertiajs/react';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import CurrencyInput from '@/Components/CurrencyInput';
import CustomSelect from '@/Components/CustomSelect';
import CustomDatePicker from '@/Components/CustomDatePicker';
import Swal from 'sweetalert2';
import { UploadCloud, X, FileText } from 'lucide-react';
import { compressImageFile } from '@/Utils/imageUpload';

function FileImagePreview({ file }) {
    const [src, setSrc] = useState(null);
    useEffect(() => {
        const url = URL.createObjectURL(file);
        setSrc(url);
        return () => URL.revokeObjectURL(url);
    }, [file]);
    if (!src) return null;
    return <img src={src} alt={file.name} className="w-full h-full object-cover" />;
}

export default function Create({ auth, vendors, companies, user }) {
    const categoryOptions = [
        { value: 'Pengajuan Umum', label: 'Pengajuan Umum' },
        { value: 'Entertaint', label: 'Entertaint' },
        { value: 'Support', label: 'Support' },
        { value: 'Purchasing', label: 'Purchasing' },
    ];

    const { data, setData, post, processing, errors } = useForm({
        company_name: '',
        payment_deadline: '',
        transaction_date: '',
        category: 'Pengajuan Umum',
        purpose: '',
        letter_number: '',
        notes: '',
        recipient_name: '',
        vendor_id: '',
        invoice_reference: '',
        project_or_outlet: '',
        payment_method: '',
        bank_or_wallet: '',
        account_number: '',
        account_name: '',
        account_used_before: false,
        account_changed: false,
        account_change_note: '',
        vat_status: 'Tidak Dikenakan',
        vat_rate: 0,
        discount: 0,
        other_cost: 0,
        items: [{ description: '', quantity: 1, unit: '', unit_price: 0 }],
        lampiran_foto: []
    });

    const [isCompressingFiles, setIsCompressingFiles] = useState(false);

    const handleFileChange = async (e) => {
        const pickedFiles = Array.from(e.target.files || []);
        e.target.value = '';
        if (pickedFiles.length === 0) return;

        setIsCompressingFiles(true);
        try {
            const processedFiles = await Promise.all(
                pickedFiles.map((file) => compressImageFile(file, { maxDimension: 1280, quality: 0.8 }))
            );
            setData('lampiran_foto', [...(data.lampiran_foto || []), ...processedFiles]);
        } finally {
            setIsCompressingFiles(false);
        }
    };

    const removeFile = (index) => {
        const updated = [...(data.lampiran_foto || [])];
        updated.splice(index, 1);
        setData('lampiran_foto', updated);
    };

    const addItem = () => {
        setData('items', [...data.items, { description: '', quantity: 1, unit: '', unit_price: 0 }]);
    };

    const removeItem = (index) => {
        const newItems = [...data.items];
        newItems.splice(index, 1);
        setData('items', newItems);
    };

    const handleItemChange = (index, field, value) => {
        const newItems = data.items.map((item, i) =>
            i === index ? { ...item, [field]: value } : item
        );
        setData('items', newItems);
    };

    const subtotal = data.items.reduce((acc, item) => acc + ((Number(item.quantity) || 0) * (Number(item.unit_price) || 0)), 0);
    const vatAmount = data.vat_status === 'Belum Termasuk' ? subtotal * ((Number(data.vat_rate) || 0) / 100) : 0;
    const grandTotal = subtotal - (Number(data.discount) || 0) + (Number(data.other_cost) || 0) + vatAmount;

    const validateForm = () => {
        const emptyFields = [];

        if (!data.company_name || !data.company_name.trim()) emptyFields.push('Nama Perusahaan');
        if (!data.transaction_date || !data.transaction_date.trim()) emptyFields.push('Tanggal Transaksi');
        if (!data.payment_deadline || !data.payment_deadline.trim()) emptyFields.push('Batas Akhir Pembayaran');
        if (!data.category || !data.category.trim()) emptyFields.push('Kategori Pengajuan');

        if (data.category === 'Support' || data.category === 'Entertaint') {
            if (!data.project_or_outlet || !data.project_or_outlet.trim()) emptyFields.push('Nama Outlet');
            if (!data.recipient_name || !data.recipient_name.trim()) emptyFields.push('Nama Penerima / Bagian');
            if (!data.purpose || !data.purpose.trim()) emptyFields.push('Perihal / Keterangan Kegiatan');
        } else if (data.category === 'Purchasing') {
            if (!data.project_or_outlet || !data.project_or_outlet.trim()) emptyFields.push('Nama RS / DINKES');
            if (!data.recipient_name || !data.recipient_name.trim()) emptyFields.push('Penyedia / Nama Vendor');
            if (!data.purpose || !data.purpose.trim()) emptyFields.push('Perihal / Kebutuhan Barang');
        } else {
            if (!data.purpose || !data.purpose.trim()) emptyFields.push('Perihal / Tujuan');
            if (!data.recipient_name || !data.recipient_name.trim()) emptyFields.push('Nama Penerima');
        }

        if (!data.items || data.items.length === 0) {
            emptyFields.push('Rincian Anggaran (minimal 1 baris)');
        } else {
            data.items.forEach((item, idx) => {
                const rowNum = idx + 1;
                if (!item.description || !item.description.trim()) {
                    emptyFields.push(`Uraian pada baris ke-${rowNum}`);
                }
                if (!item.quantity || Number(item.quantity) <= 0) {
                    emptyFields.push(`Qty pada baris ke-${rowNum}`);
                }
                if (item.unit_price === '' || item.unit_price === null || item.unit_price === undefined || Number(item.unit_price) <= 0) {
                    emptyFields.push(`Harga Satuan pada baris ke-${rowNum}`);
                }
            });
        }

        if (!data.payment_method || !data.payment_method.trim()) {
            emptyFields.push('Metode Pembayaran');
        } else if (data.payment_method !== 'Tunai') {
            if (!data.bank_or_wallet || !data.bank_or_wallet.trim()) emptyFields.push('Bank / E-Wallet');
            if (!data.account_number || !String(data.account_number).trim()) emptyFields.push('No. Rekening / QRIS');
        }

        if (!data.account_name || !data.account_name.trim()) emptyFields.push('Atas Nama Rekening / Penerima');

        return emptyFields;
    };

    const submit = (e) => {
        e.preventDefault();

        const emptyFields = validateForm();
        if (emptyFields.length > 0) {
            Swal.fire({
                icon: 'warning',
                title: 'Kolom Wajib Belum Terisi',
                html: `
                    <div class="text-left text-sm">
                        <p class="mb-2 font-medium text-gray-700">Mohon lengkapi kolom berikut sebelum mengirim pengajuan:</p>
                        <ul class="list-disc pl-5 space-y-1 text-red-600 font-medium max-h-60 overflow-y-auto">
                            ${emptyFields.map(f => `<li>${f}</li>`).join('')}
                        </ul>
                    </div>
                `,
                confirmButtonColor: '#4f46e5',
                confirmButtonText: 'Mengerti'
            });
            return;
        }

        post(route('payment-requests.store'), {
            onError: (errors) => {
                console.error(errors);
                Swal.fire({
                    icon: 'error',
                    title: 'Validasi Gagal',
                    text: 'Silakan periksa pesan error berwarna merah pada form.',
                });
            }
        });
    };

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-semibold text-xl text-gray-800 leading-tight">Buat Pengajuan Pembayaran</h2>}
        >
            <Head title="Buat Pengajuan" />

            <div className="py-2">
                <div className="">
                    <form onSubmit={submit} noValidate className="bg-white p-6 shadow sm:rounded-lg space-y-6">

                        {/* Section A: Informasi Pengajuan */}
                        <div>
                            <h3 className="text-lg font-medium text-gray-900 border-b pb-2 mb-4">Informasi Pengajuan</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <InputLabel value="Nama Perusahaan" />
                                    <CustomSelect
                                        value={data.company_name}
                                        onChange={(val) => setData('company_name', val)}
                                        options={companies.map(c => ({ value: c.name, label: c.name }))}
                                        className="w-full"
                                    />
                                    <InputError message={errors.company_name} />
                                </div>
                                <div>
                                    <InputLabel value="Nama Pengaju & Divisi" />
                                    <TextInput value={`${user.name} - ${user.division?.name}`} disabled className="w-full bg-gray-100" />
                                </div>
                                <div>
                                    <InputLabel value="Tanggal Transaksi" />
                                    <CustomDatePicker value={data.transaction_date} onChange={(val) => setData('transaction_date', val)} className="mt-1" required ariaLabel="Tanggal Transaksi" />
                                    <InputError message={errors.transaction_date} />
                                </div>
                                <div>
                                    <InputLabel value="Batas Akhir Pembayaran" />
                                    <CustomDatePicker value={data.payment_deadline} onChange={(val) => setData('payment_deadline', val)} className="mt-1" required ariaLabel="Batas Akhir Pembayaran" />
                                    <InputError message={errors.payment_deadline} />
                                </div>
                                <div className="md:col-span-2">
                                    <InputLabel value="Kategori Pengajuan" />
                                    <CustomSelect
                                        value={data.category}
                                        onChange={(val) => setData('category', val)}
                                        options={categoryOptions}
                                        className="w-full"
                                    />
                                    <InputError message={errors.category} />
                                </div>

                                {/* Dynamic Fields based on Category */}
                                {(data.category === 'Support' || data.category === 'Entertaint') && (
                                    <>
                                        <div>
                                            <InputLabel value="Nama Outlet" />
                                            <TextInput
                                                value={data.project_or_outlet}
                                                onChange={e => setData('project_or_outlet', e.target.value)}
                                                className="w-full"
                                                placeholder={data.category === 'Support' ? "Contoh: RSUD I LAGA LIGO" : "Contoh: RSUD ANWAR MAKKATUTU"}
                                                required
                                            />
                                            <InputError message={errors.project_or_outlet} />
                                        </div>
                                        <div>
                                            <InputLabel value="Nama Penerima / Bagian" />
                                            <TextInput
                                                value={data.recipient_name}
                                                onChange={e => setData('recipient_name', e.target.value)}
                                                className="w-full"
                                                placeholder={data.category === 'Support' ? "Contoh: dr. IRFAN / DIREKTUR RUMAH SAKIT" : "Contoh: PAK ASWIN / PEMESANAN"}
                                                required
                                            />
                                            <InputError message={errors.recipient_name} />
                                        </div>
                                        <div className="md:col-span-2">
                                            <InputLabel value={data.category === 'Support' ? "Keterangan Kegiatan / Perihal" : "Perihal / Keterangan Entertain"} />
                                            <TextInput
                                                value={data.purpose}
                                                onChange={e => setData('purpose', e.target.value)}
                                                className="w-full"
                                                placeholder={data.category === 'Support' ? "Contoh: KEGIATAN DI KEMENKES RI / PEMESANAN 2 KAMAR HOTEL" : "Contoh: MAKANAN DAN MINUMAN KOORDINASI"}
                                                required
                                            />
                                            <InputError message={errors.purpose} />
                                        </div>
                                        <div className="md:col-span-2">
                                            <InputLabel value="Catatan / Keterangan Tambahan (Opsional)" />
                                            <textarea
                                                value={data.notes}
                                                onChange={e => setData('notes', e.target.value)}
                                                className="w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-md shadow-sm text-sm"
                                                rows="3"
                                                placeholder="Contoh: Pemesanan kamar hotel diharapkan dekat dengan lokasi acara..."
                                            />
                                            <InputError message={errors.notes} />
                                        </div>
                                    </>
                                )}

                                {data.category === 'Purchasing' && (
                                    <>
                                        <div>
                                            <InputLabel value="No. Pesanan / Klikkan (Opsional)" />
                                            <TextInput
                                                value={data.invoice_reference}
                                                onChange={e => setData('invoice_reference', e.target.value)}
                                                className="w-full"
                                                placeholder="Contoh: EP-01M5Y7XEDWGMBAKE1QJRYVJNOV"
                                            />
                                            <InputError message={errors.invoice_reference} />
                                        </div>
                                        <div>
                                            <InputLabel value="Nama RS / DINKES" />
                                            <TextInput
                                                value={data.project_or_outlet}
                                                onChange={e => setData('project_or_outlet', e.target.value)}
                                                className="w-full"
                                                placeholder="Contoh: RSUD I LAGA LIGO"
                                                required
                                            />
                                            <InputError message={errors.project_or_outlet} />
                                        </div>
                                        <div>
                                            <InputLabel value="Penyedia / Nama Vendor" />
                                            <TextInput
                                                value={data.recipient_name}
                                                onChange={e => setData('recipient_name', e.target.value)}
                                                className="w-full"
                                                placeholder="Contoh: PT. KUNINGAN SARANA BERSAMA"
                                                required
                                            />
                                            <InputError message={errors.recipient_name} />
                                        </div>
                                        <div>
                                            <InputLabel value="Perihal / Kebutuhan Barang" />
                                            <TextInput
                                                value={data.purpose}
                                                onChange={e => setData('purpose', e.target.value)}
                                                className="w-full"
                                                placeholder="Contoh: Pengadaan Apron LL / Kebutuhan Barang Tgl 03/11/2026"
                                                required
                                            />
                                            <InputError message={errors.purpose} />
                                        </div>
                                        <div className="md:col-span-2">
                                            <InputLabel value="Keterangan (Opsional)" />
                                            <textarea
                                                value={data.notes}
                                                onChange={e => setData('notes', e.target.value)}
                                                className="w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-md shadow-sm text-sm"
                                                rows="3"
                                                placeholder="Contoh: Pembayaran Cash / Transfer..."
                                            />
                                            <InputError message={errors.notes} />
                                        </div>
                                    </>
                                )}

                                {data.category !== 'Support' && data.category !== 'Entertaint' && data.category !== 'Purchasing' && (
                                    <>
                                        <div>
                                            <InputLabel value="Perihal / Tujuan" />
                                            <TextInput value={data.purpose} onChange={e => setData('purpose', e.target.value)} className="w-full" required />
                                            <InputError message={errors.purpose} />
                                        </div>
                                        <div>
                                            <InputLabel value="Nomor Surat (Opsional)" />
                                            <TextInput value={data.letter_number} onChange={e => setData('letter_number', e.target.value)} className="w-full" />
                                            <InputError message={errors.letter_number} />
                                        </div>
                                        <div>
                                            <InputLabel value="Nama Penerima" />
                                            <TextInput value={data.recipient_name} onChange={e => setData('recipient_name', e.target.value)} className="w-full" required />
                                            <InputError message={errors.recipient_name} />
                                        </div>
                                        <div className="md:col-span-2">
                                            <InputLabel value="Keterangan (Opsional)" />
                                            <textarea
                                                value={data.notes}
                                                onChange={e => setData('notes', e.target.value)}
                                                className="w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-md shadow-sm text-sm"
                                                rows="3"
                                                placeholder="Masukkan keterangan atau catatan tambahan jika ada..."
                                            />
                                            <InputError message={errors.notes} />
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Section B: Rincian */}
                        <div>
                            <h3 className="text-lg font-medium text-gray-900 border-b pb-2 mb-4 flex justify-between items-center">
                                Rincian Anggaran
                                <button type="button" onClick={addItem} className="text-sm font-semibold bg-blue-600 text-white px-3.5 py-2 min-h-[44px] sm:min-h-0 rounded-lg hover:bg-blue-700 transition-colors">
                                    + Tambah Baris
                                </button>
                            </h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-gray-50">
                                        <tr>
                                            <th className="px-4 py-2">Uraian</th>
                                            <th className="px-4 py-2 w-24">Qty</th>
                                            <th className="px-4 py-2 w-48">Harga Satuan</th>
                                            <th className="px-4 py-2 w-48 text-right">Jumlah</th>
                                            <th className="px-4 py-2 w-16"></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.items.map((item, index) => (
                                            <tr key={index} className="border-b align-top">
                                                <td className="px-2 py-2">
                                                    <TextInput value={item.description} onChange={e => handleItemChange(index, 'description', e.target.value)} className="w-full text-sm" required />
                                                    <InputError message={errors[`items.${index}.description`]} className="mt-1" />
                                                </td>
                                                <td className="px-2 py-2">
                                                    <TextInput type="number" min="1" value={item.quantity} onChange={e => handleItemChange(index, 'quantity', e.target.value)} className="w-full text-sm" required />
                                                    <InputError message={errors[`items.${index}.quantity`]} className="mt-1" />
                                                </td>
                                                <td className="px-2 py-2">
                                                    <CurrencyInput value={item.unit_price} onChange={(val) => handleItemChange(index, 'unit_price', val)} className="w-full text-sm" required />
                                                    <InputError message={errors[`items.${index}.unit_price`]} className="mt-1" />
                                                </td>
                                                <td className="px-2 py-2 text-right font-medium">
                                                    Rp {(item.quantity * item.unit_price).toLocaleString('id-ID')}
                                                </td>
                                                <td className="px-2 py-2 text-center">
                                                    {data.items.length > 1 && (
                                                        <button type="button" onClick={() => removeItem(index)} aria-label="Hapus baris" className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:p-1.5 inline-flex items-center justify-center rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors">&times;</button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="mt-6 flex justify-end">
                                <div className="w-full sm:w-2/3 md:w-1/2 lg:w-1/3 space-y-3">
                                    <div className="flex justify-between items-center text-sm font-medium">
                                        <span>Subtotal</span>
                                        <span>Rp {subtotal.toLocaleString('id-ID')}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <span className="text-sm">Status PPN</span>
                                        <CustomSelect
                                            value={data.vat_status}
                                            onChange={(val) => setData('vat_status', val)}
                                            options={[
                                                { value: 'Tidak Dikenakan', label: 'Tidak Dikenakan' },
                                                { value: 'Belum Termasuk', label: 'Belum Termasuk' },
                                                { value: 'Sudah Termasuk', label: 'Sudah Termasuk' }
                                            ]}
                                            className="w-[140px] sm:w-48"
                                        />
                                    </div>
                                    {data.vat_status === 'Belum Termasuk' && (
                                        <div className="flex justify-between items-center">
                                            <span className="text-sm">Tarif PPN (%)</span>
                                            <TextInput type="number" min="0" max="100" value={data.vat_rate} onChange={e => setData('vat_rate', e.target.value)} className="w-20 text-sm py-1" />
                                        </div>
                                    )}
                                    <div className="flex justify-between items-center text-lg font-bold border-t pt-3">
                                        <span>Grand Total</span>
                                        <span className="text-blue-600">Rp {grandTotal.toLocaleString('id-ID')}</span>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Section C: Pembayaran */}
                        <div>
                            <h3 className="text-lg font-medium text-gray-900 border-b pb-2 mb-4">Metode Pembayaran</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <InputLabel value="Metode Pembayaran" />
                                    <CustomSelect
                                        value={data.payment_method}
                                        onChange={(val) => setData('payment_method', val)}
                                        options={[
                                            { value: 'Transfer Bank', label: 'Transfer Bank' },
                                            { value: 'QRIS', label: 'QRIS' },
                                            { value: 'Tunai', label: 'Tunai' },
                                            { value: 'E-Wallet', label: 'E-Wallet' }
                                        ]}
                                        className="w-full"
                                    />
                                    <InputError message={errors.payment_method} />
                                </div>
                                {data.payment_method && data.payment_method !== 'Tunai' && (
                                    <>
                                        <div>
                                            <InputLabel value="Bank / E-Wallet" />
                                            <TextInput value={data.bank_or_wallet} onChange={e => setData('bank_or_wallet', e.target.value)} className="w-full" required />
                                            <InputError message={errors.bank_or_wallet} />
                                        </div>
                                        <div>
                                            <InputLabel value="No. Rekening / QRIS" />
                                            <TextInput value={data.account_number} onChange={e => setData('account_number', e.target.value)} className="w-full" required />
                                            <InputError message={errors.account_number} />
                                        </div>
                                    </>
                                )}
                                <div>
                                    <InputLabel value="Atas Nama Rekening / Penerima" />
                                    <TextInput value={data.account_name} onChange={e => setData('account_name', e.target.value)} className="w-full" required />
                                    <InputError message={errors.account_name} />
                                </div>
                            </div>
                        </div>

                        {/* Section D: Lampiran */}
                        <div>
                            <div className="border-b pb-2 mb-4">
                                <h3 className="text-lg font-medium text-gray-900">Lampiran Tambahan</h3>
                            </div>
                            <div className="mt-2 space-y-4">
                                <div className="border-2 border-dashed border-gray-200 hover:border-blue-400 rounded-2xl p-6 text-center transition-colors bg-gray-50">
                                    <input
                                        type="file"
                                        id="lampiran-upload-create"
                                        accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.zip,.rar"
                                        multiple
                                        onChange={handleFileChange}
                                        className="hidden"
                                    />
                                    <label htmlFor="lampiran-upload-create" className="cursor-pointer flex flex-col items-center justify-center">
                                        <div className="w-12 h-12 bg-slate-900 text-white rounded-xl flex items-center justify-center mb-2 shadow-sm">
                                            <UploadCloud className="w-6 h-6" />
                                        </div>
                                        <p className="text-sm font-semibold text-gray-700">
                                            Klik untuk memilih file berkas / dokumen atau foto bukti
                                        </p>
                                        <p className="text-xs text-gray-500 mt-1">
                                            Mendukung File Dokumen (PDF, Word, Excel, ZIP) atau Foto (PNG, JPG, JPEG)
                                        </p>
                                    </label>
                                </div>
                                <InputError message={errors.lampiran_foto} />

                                {/* Preview File yang Dipilih */}
                                {data.lampiran_foto && data.lampiran_foto.length > 0 && (
                                    <div className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <p className="text-xs font-bold text-gray-600 uppercase tracking-wider">
                                                File Terpilih ({data.lampiran_foto.length}):
                                            </p>
                                            <label htmlFor="lampiran-upload-create" className="text-xs font-semibold text-blue-600 hover:text-blue-800 cursor-pointer">
                                                + Tambah File / Foto Lain
                                            </label>
                                        </div>
                                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                                            {data.lampiran_foto.map((file, idx) => {
                                                const isImg = file.type?.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|bmp)$/i.test(file.name);
                                                const ext = (file.name.split('.').pop() || '').toUpperCase();
                                                const isPdf = ext === 'PDF';
                                                const isSheet = ['XLS', 'XLSX', 'CSV'].includes(ext);
                                                const isDoc = ['DOC', 'DOCX'].includes(ext);

                                                return (
                                                    <div key={idx} className="relative group border rounded-xl overflow-hidden bg-white shadow-sm p-2 flex flex-col items-center">
                                                        <div className="w-full h-24 rounded-lg overflow-hidden bg-gray-50 border border-gray-100 flex flex-col items-center justify-center mb-2">
                                                            {isImg ? (
                                                                <FileImagePreview file={file} />
                                                            ) : (
                                                                <div className="flex flex-col items-center justify-center p-2 text-center">
                                                                    <FileText className={`w-8 h-8 mb-1 ${isPdf ? 'text-red-500' : (isSheet ? 'text-emerald-600' : (isDoc ? 'text-blue-600' : 'text-blue-500'))}`} />
                                                                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded text-white ${isPdf ? 'bg-red-600' : (isSheet ? 'bg-emerald-600' : (isDoc ? 'bg-blue-600' : 'bg-gray-600'))}`}>
                                                                        {ext || 'FILE'}
                                                                    </span>
                                                                </div>
                                                            )}
                                                        </div>
                                                        <p className="text-xs text-gray-700 truncate w-full font-medium" title={file.name}>
                                                            {file.name}
                                                        </p>
                                                        <span className="text-[11px] text-gray-500 w-full">
                                                            {(file.size / 1024).toFixed(0)} KB
                                                        </span>
                                                        <button
                                                            type="button"
                                                            onClick={() => removeFile(idx)}
                                                            className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600 transition shadow"
                                                            title="Hapus file ini"
                                                        >
                                                            <X className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="flex justify-end pt-6 border-t">
                            <Link href={route('payment-requests.index')} className="mr-3 px-4 py-2 border rounded-md text-gray-600 hover:bg-gray-50">
                                Batal
                            </Link>
                            <PrimaryButton type="submit" disabled={processing || isCompressingFiles}>
                                {isCompressingFiles ? 'Memproses Foto...' : 'Kirim Pengajuan'}
                            </PrimaryButton>
                        </div>
                    </form>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
