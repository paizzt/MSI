import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { Head, useForm, usePage, Link } from '@inertiajs/react';
import { PlaneTakeoff, MapPin, Calendar, Users, Car, Loader2, X, FileText } from 'lucide-react';
import Swal from 'sweetalert2';
import { useEffect } from 'react';
import InputLabel from '@/Components/InputLabel';
import TextInput from '@/Components/TextInput';
import InputError from '@/Components/InputError';
import PrimaryButton from '@/Components/PrimaryButton';
import SearchableSelect from '@/Components/SearchableSelect';
import CustomDatePicker from '@/Components/CustomDatePicker';
import CustomSelect from '@/Components/CustomSelect';
import UcPreview from '@/Components/UcPreview';
import CurrencyInput from '@/Components/CurrencyInput';
import { buildCompanySelectOptions, findMatchingCompany, getDefaultUcEntity } from '@/Utils/ucCompany';


export default function UcEdit({ ucRequest, users, vehicles, companies = [], isAdmin }) {
    const user = usePage().props.auth.user;
    const initialEntity = findMatchingCompany(ucRequest.entity, companies)?.name || ucRequest.entity || getDefaultUcEntity(companies);
    
    // Calculate inclusive days between departure and return dates
    const calculateDays = (start, end) => {
        if (!start || !end) return 0;
        const [sy, sm, sd] = String(start).substring(0, 10).split('-').map(Number);
        const [ey, em, ed] = String(end).substring(0, 10).split('-').map(Number);
        if (!sy || !sm || !sd || !ey || !em || !ed) return 0;
        const utc1 = Date.UTC(sy, sm - 1, sd);
        const utc2 = Date.UTC(ey, em - 1, ed);
        const diffDays = Math.round(Math.abs(utc2 - utc1) / (1000 * 60 * 60 * 24));
        return diffDays + 1;
    };

    const { data, setData, put, processing, errors, reset } = useForm({
        user_id: ucRequest.user_id || user.id,
        entity: initialEntity,
        department: ucRequest.department || 'Sales',
        destination_city: ucRequest.destination_city || '',
        description: ucRequest.description || ucRequest.keterangan || '',
        departure_date: ucRequest.departure_date ? ucRequest.departure_date.substring(0,10) : '',
        return_date: ucRequest.return_date ? ucRequest.return_date.substring(0,10) : '',
        estimated_days: ucRequest.estimated_days || 0,
        companions: ucRequest.companions || [],
        transportation_type: ucRequest.transport_type || 'Darat',
        vehicle_number: ucRequest.vehicle_number || '',
        items: ucRequest.items && ucRequest.items.length > 0 
                ? ucRequest.items.map(i => ({ item_name: i.item_name, quantity: i.quantity, estimated_cost: i.estimated_cost })) 
                : [{ item_name: '', quantity: 1, estimated_cost: '' }],
        payment_option: ucRequest.payment_option || 'BAYAR FULL',
    });

    const { flash } = usePage().props;

    const companySelectOptions = buildCompanySelectOptions(companies, data.entity);

    useEffect(() => {
        if (data.departure_date && data.return_date) {
            setData('estimated_days', calculateDays(data.departure_date, data.return_date));
        }
    }, [data.departure_date, data.return_date]);

    useEffect(() => {
        if (flash?.success) {
            Swal.fire({
                title: 'Berhasil!',
                text: flash.success,
                icon: 'success',
                confirmButtonColor: '#3b82f6',
                customClass: { popup: 'rounded-2xl' }
            });
        }
    }, [flash]);

    const submit = (e) => {
        e.preventDefault();
        put(route('uc-requests.update', ucRequest.id), { preserveScroll: true });
    };

    const handleCompanionChange = (index, value) => {
        const newCompanions = [data.companions?.[0] || '', data.companions?.[1] || ''];
        newCompanions[index] = value;
        setData('companions', newCompanions);
    };

    const handleItemChange = (index, field, value) => {
        const newItems = data.items.map((item, i) =>
            i === index ? { ...item, [field]: value } : item
        );
        setData('items', newItems);
    };

    const addItem = () => {
        setData('items', [...data.items, { item_name: '', quantity: 1, estimated_cost: '' }]);
    };

    const removeItem = (index) => {
        const newItems = data.items.filter((_, i) => i !== index);
        setData('items', newItems);
    };

    const itemOptions = [
        { value: 'Bensin', label: 'Bensin' },
        { value: 'Penginapan', label: 'Penginapan' },
        { value: 'Konsumsi', label: 'Konsumsi' },
        { value: 'Parkir', label: 'Parkir' },
        { value: 'Sewa kapal', label: 'Sewa kapal' },
        { value: 'Penyeberangan', label: 'Penyeberangan' },
        { value: 'Sewa motor', label: 'Sewa motor' },
        { value: 'Angkutan umum', label: 'Angkutan umum' }
    ];

    // Removed handleCurrencyChange and formatRupiah because CurrencyInput handles formatting internally

    return (
        <AuthenticatedLayout
            user={user}
            header={<h2 className="font-bold text-2xl text-gray-800 leading-tight">Edit Pengajuan Upcountry (UC)</h2>}
        >
            <Head title="Edit Pengajuan UC" />

            <div className="pb-6 pt-0">
                <div className="flex flex-col lg:flex-row gap-8">
                    {/* Form Pengajuan UC */}
                    <div className="w-full lg:w-5/12 xl:w-1/2 bg-white rounded-2xl p-6 shadow-sm border border-gray-100 h-fit">
                    
                    {/* Kop Surat removed from here */}

                    <div className="mb-6 border-b border-gray-50 pb-4">
                        <h3 className="font-bold text-xl text-gray-800 flex items-center gap-2">
                            <PlaneTakeoff className="text-blue-600" /> Form Edit Biaya (UC)
                        </h3>
                        <p className="text-gray-500 text-sm mt-1">Lengkapi formulir di bawah ini untuk mengubah biaya perjalanan dinas Upcountry.</p>
                    </div>

                    <form onSubmit={submit} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <InputLabel value="Pilih Entitas Perusahaan *" />
                                <div className="mt-1">
                                    <CustomSelect
                                        value={data.entity}
                                        onChange={(val) => setData('entity', val)}
                                        options={companySelectOptions}
                                    />
                                </div>
                            </div>
                            <div>
                                <InputLabel value="Nama Pegawai" />
                                <div className="mt-1">
                                    <SearchableSelect
                                        value={data.user_id}
                                        onChange={(val) => setData('user_id', val)}
                                        options={users.map(u => ({ value: u.id, label: u.name }))}
                                    />
                                    <InputError message={errors.user_id} className="mt-2" />
                                </div>
                            </div>
                            <div>
                                <InputLabel value="Jabatan / Divisi *" />
                                <TextInput 
                                    className="mt-1 block w-full" 
                                    value={data.department}
                                    onChange={(e) => setData('department', e.target.value)}
                                />
                                <InputError message={errors.department} className="mt-2" />
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <InputLabel value="Kota Tujuan *" className="flex items-center gap-2"><MapPin className="w-4 h-4 text-amber-600"/> Tujuan</InputLabel>
                                <TextInput 
                                    className="mt-1 block w-full" 
                                    value={data.destination_city}
                                    onChange={(e) => setData('destination_city', e.target.value)}
                                    placeholder="Contoh: Surabaya, Palu, dll..."
                                />
                                <InputError message={errors.destination_city} className="mt-2" />
                            </div>

                            <div>
                                <InputLabel value="Keterangan" className="flex items-center gap-2"><FileText className="w-4 h-4 text-blue-500"/> Keterangan</InputLabel>
                                <textarea 
                                    className="mt-1 block w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-xl shadow-sm text-sm" 
                                    rows="3"
                                    value={data.description}
                                    onChange={(e) => setData('description', e.target.value)}
                                    placeholder="Tuliskan keterangan keperluan perjalanan dinas..."
                                />
                                <InputError message={errors.description} className="mt-2" />
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <div>
                                <InputLabel value="Tgl Berangkat *" className="flex items-center gap-2"><Calendar className="w-4 h-4 text-gray-500"/> Berangkat</InputLabel>
                                <div className="mt-1">
                                    <CustomDatePicker 
                                        value={data.departure_date}
                                        onChange={(val) => setData('departure_date', val)}
                                    />
                                </div>
                                <InputError message={errors.departure_date} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel value="Tgl Pulang *" className="flex items-center gap-2"><Calendar className="w-4 h-4 text-gray-500"/> Pulang</InputLabel>
                                <div className="mt-1">
                                    <CustomDatePicker 
                                        value={data.return_date}
                                        onChange={(val) => setData('return_date', val)}
                                    />
                                </div>
                                <InputError message={errors.return_date} className="mt-2" />
                            </div>
                            <div>
                                <InputLabel value="Estimasi Waktu (Hari)" />
                                <div className="mt-1 block w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-2 font-bold text-gray-700">
                                    {data.estimated_days} Hari
                                </div>
                            </div>
                        </div>

                        <div className="p-4 bg-gray-50 rounded-2xl border border-gray-100">
                            <InputLabel value="Nama Pendamping" className="flex items-center gap-2 mb-3">
                                <Users className="w-4 h-4 text-gray-500"/> Nama Pendamping
                            </InputLabel>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <span className="text-xs font-medium text-gray-500 mb-1 block">Pendamping 1</span>
                                    <div className="flex items-center gap-1.5">
                                        <div className="flex-1">
                                            <SearchableSelect
                                                value={data.companions?.[0] || ''}
                                                onChange={(val) => handleCompanionChange(0, val)}
                                                options={(users || []).map(u => ({ value: u.name, label: u.name }))}
                                                placeholder="Pilih Pendamping 1..."
                                            />
                                        </div>
                                        {data.companions?.[0] && (
                                            <button
                                                type="button"
                                                onClick={() => handleCompanionChange(0, '')}
                                                className="p-2 text-gray-500 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                                                title="Hapus Pendamping 1"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                                <div>
                                    <span className="text-xs font-medium text-gray-500 mb-1 block">Pendamping 2</span>
                                    <div className="flex items-center gap-1.5">
                                        <div className="flex-1">
                                            <SearchableSelect
                                                value={data.companions?.[1] || ''}
                                                onChange={(val) => handleCompanionChange(1, val)}
                                                options={(users || []).map(u => ({ value: u.name, label: u.name }))}
                                                placeholder="Pilih Pendamping 2..."
                                            />
                                        </div>
                                        {data.companions?.[1] && (
                                            <button
                                                type="button"
                                                onClick={() => handleCompanionChange(1, '')}
                                                className="p-2 text-gray-500 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                                                title="Hapus Pendamping 2"
                                            >
                                                <X className="w-4 h-4" />
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div>
                                <InputLabel value="Jenis Transportasi *" className="flex items-center gap-2"><Car className="w-4 h-4 text-gray-500"/> Transportasi</InputLabel>
                                <div className="mt-1">
                                    <SearchableSelect
                                        value={data.transportation_type}
                                        onChange={(val) => setData('transportation_type', val)}
                                        options={[
                                            { value: 'Darat', label: 'Darat' },
                                            { value: 'Laut', label: 'Laut' },
                                            { value: 'Udara', label: 'Udara' }
                                        ]}
                                        />
                                </div>
                            </div>
                            <div>
                                <InputLabel value="No. Polisi Kendaraan (Jika Darat)" />
                                <div className="mt-1 flex items-center gap-1.5">
                                    <div className="flex-1">
                                        <SearchableSelect 
                                            value={data.vehicle_number}
                                            onChange={(val) => setData('vehicle_number', val)}
                                            placeholder="Pilih Kendaraan..."
                                            options={[
                                                { value: 'Kendaraan Pribadi', label: 'Kendaraan Pribadi' },
                                                { value: 'Angkutan Umum', label: 'Angkutan Umum' },
                                                ...(vehicles || []).map(v => ({ 
                                                    value: v.license_plate, 
                                                    label: `${v.license_plate} - ${v.brand_type || 'Kendaraan'}` 
                                                }))
                                            ]}
                                        />
                                    </div>
                                    {data.vehicle_number && (
                                        <button
                                            type="button"
                                            onClick={() => setData('vehicle_number', '')}
                                            className="p-2 text-gray-500 hover:text-red-600 rounded-lg hover:bg-red-50 transition"
                                            title="Hapus Kendaraan"
                                        >
                                            <X className="w-4 h-4" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="p-5 mt-6 bg-gray-50 border border-gray-100 rounded-2xl">
                            <div className="flex justify-between items-center mb-4">
                                <h4 className="font-semibold text-gray-700 flex items-center gap-2">Estimasi Biaya</h4>
                                <button type="button" onClick={addItem} className="px-3.5 py-2 min-h-[44px] sm:min-h-0 sm:py-1.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors">
                                    + Tambah Item
                                </button>
                            </div>
                            
                            <div className="space-y-4">
                                {data.items.map((item, index) => (
                                    <div key={index} className="flex flex-col md:flex-row gap-4 p-4 bg-white border border-gray-200 rounded-xl items-end relative">
                                        {data.items.length > 1 && (
                                            <button 
                                                type="button" 
                                                onClick={() => removeItem(index)} 
                                                className="absolute -top-2 -right-2 w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center hover:bg-red-700 transition-colors font-bold z-10"
                                                title="Hapus Item"
                                            >
                                                &times;
                                            </button>
                                        )}
                                        <div className="w-full md:w-5/12">
                                            <InputLabel value="Nama Item" />
                                            <TextInput 
                                                type="text"
                                                value={item.item_name}
                                                onChange={(e) => handleItemChange(index, 'item_name', e.target.value)}
                                                className="w-full"
                                                placeholder="Ketik nama item (contoh: Bensin, dll)..."
                                                required
                                            />
                                            <InputError message={errors[`items.${index}.item_name`]} />
                                        </div>
                                        <div className="w-full md:w-2/12">
                                            <InputLabel value="QTY" />
                                            <TextInput 
                                                type="number" 
                                                min="1"
                                                value={item.quantity} 
                                                onChange={(e) => handleItemChange(index, 'quantity', e.target.value)} 
                                                className="w-full" 
                                            />
                                            <InputError message={errors[`items.${index}.quantity`]} />
                                        </div>
                                        <div className="w-full md:w-5/12">
                                            <InputLabel value="Estimasi Biaya (Satuan)" />
                                            <CurrencyInput 
                                                className="mt-1 block w-full bg-white" 
                                                value={item.estimated_cost}
                                                onChange={(val) => handleItemChange(index, 'estimated_cost', val)}
                                            />
                                            <InputError message={errors[`items.${index}.estimated_cost`]} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="p-5 mt-6 bg-gray-50 border border-gray-200 rounded-2xl">
                            <InputLabel value="Opsi Pembayaran *" className="text-blue-800 font-semibold mb-3" />
                            <div className="flex gap-6">
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input 
                                        type="radio" 
                                        name="payment_option"
                                        value="BAYAR FULL"
                                        checked={data.payment_option === 'BAYAR FULL'}
                                        onChange={(e) => setData('payment_option', e.target.value)}
                                        className="text-blue-600 border-gray-300 focus:ring-blue-500 w-5 h-5"
                                    />
                                    <span className="text-gray-700 font-medium">BAYAR FULL</span>
                                </label>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input 
                                        type="radio" 
                                        name="payment_option"
                                        value="PANJAR BIAYA 50%"
                                        checked={data.payment_option === 'PANJAR BIAYA 50%'}
                                        onChange={(e) => setData('payment_option', e.target.value)}
                                        className="text-blue-600 border-gray-300 focus:ring-blue-500 w-5 h-5"
                                    />
                                    <span className="text-gray-700 font-medium">PANJAR BIAYA 50%</span>
                                </label>
                            </div>
                            <InputError message={errors.payment_option} className="mt-2" />
                        </div>

                        <div className="pt-4 flex justify-end items-center gap-3">
                            <Link
                                href={route('requests.uc.history')}
                                className="px-4 py-2 border border-gray-300 rounded-xl text-gray-700 hover:bg-gray-50 font-medium text-sm transition"
                            >
                                Batal
                            </Link>
                            <PrimaryButton disabled={processing} >
                                {processing && <Loader2 className="w-5 h-5 animate-spin" />}
                                {processing ? 'Memproses...' : 'Simpan Perubahan'}
                            </PrimaryButton>
                        </div>
                    </form>
                    </div>

                    {/* Live Preview Paper */}
                    <div className="hidden lg:block w-full lg:w-7/12 xl:w-1/2">
                        <div className="sticky top-6">
                            <h3 className="font-bold text-lg text-gray-700 mb-4 flex items-center gap-2">
                                Preview Cetakan
                            </h3>
                            <UcPreview 
                                data={data} 
                                user={(users || []).find(u => String(u.id) === String(data.user_id)) || user} 
                                creator={user}
                                users={users} 
                                companies={companies} 
                            />
                        </div>
                    </div>
                </div>
            </div>
        </AuthenticatedLayout>
    );
}
