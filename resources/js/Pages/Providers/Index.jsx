import ExportDropdown from '@/Components/ExportDropdown';
import React, { useState, useEffect, useRef } from 'react';
import { Head, usePage, useForm, router } from '@inertiajs/react';
import AuthenticatedLayout from '@/Layouts/AuthenticatedLayout';
import { 
    Plus, Search, Edit, Trash2, Eye, Building, Phone, User, Store, FileText, Wrench, X, ShieldCheck
} from 'lucide-react';
import Swal from 'sweetalert2';
import PrimaryButton from '@/Components/PrimaryButton';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import InputLabel from '@/Components/InputLabel';
import InputError from '@/Components/InputError';
import CustomSelect from '@/Components/CustomSelect';
import ClientPagination from '@/Components/ClientPagination';
import useEscapeKey from '@/Hooks/useEscapeKey';

export default function Index({ providers, filters }) {
    const { auth } = usePage().props;
    const [searchTerm, setSearchTerm] = useState(filters?.search || '');
    const [filterType, setFilterType] = useState('All');
    const firstRender = useRef(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    useEscapeKey(isModalOpen, () => setIsModalOpen(false));
    const [isEditMode, setIsEditMode] = useState(false);
    const [editingProvider, setEditingProvider] = useState(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPage] = useState(50);

    const { data, setData, post, put, delete: destroy, processing, errors, reset, clearErrors } = useForm({
        name: '',
        type: '',
        business_type: '',
        address: '',
        phone: '',
        pic_name: '',
        pic_phone: '',
        notes: '',
    });

    const providerTypes = [
        'BMHP',
        'Alat',
        'Lainnya'
    ];

    const businessTypes = [
        'Distributor',
        'Non Distributor'
    ];

    useEffect(() => {
        if (firstRender.current) {
            firstRender.current = false;
            return;
        }

        const delayDebounceFn = setTimeout(() => {
            router.get(
                route('providers.index'),
                { search: searchTerm },
                { preserveState: true, preserveScroll: true, replace: true }
            );
        }, 500);

        return () => clearTimeout(delayDebounceFn);
    }, [searchTerm]);

    const openCreateModal = () => {
        setIsEditMode(false);
        setEditingProvider(null);
        reset();
        clearErrors();
        setIsModalOpen(true);
    };

    const openEditModal = (provider) => {
        setIsEditMode(true);
        setEditingProvider(provider);
        clearErrors();
        setData({
            name: provider.name || '',
            type: provider.type || '',
            business_type: provider.business_type || '',
            address: provider.address || '',
            phone: provider.phone || '',
            pic_name: provider.pic_name || '',
            pic_phone: provider.pic_phone || '',
            notes: provider.notes || '',
        });
        setIsModalOpen(true);
    };

    const getWaLink = (phone) => {
        if (!phone) return null;
        let formatted = phone.toString().replace(/\D/g, '');
        if (formatted.startsWith('0')) {
            formatted = '62' + formatted.substring(1);
        }
        return `https://wa.me/${formatted}`;
    };

    const handleDelete = (id) => {
        Swal.fire({
            title: 'Hapus Penyedia?',
            text: "Data yang dihapus tidak dapat dikembalikan!",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' }
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('providers.destroy', id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        Swal.fire({
                            title: 'Terhapus!',
                            text: 'Data penyedia berhasil dihapus.',
                            icon: 'success',
                            confirmButtonColor: '#3b82f6',
                            customClass: { popup: 'rounded-2xl' }
                        });
                    },
                });
            }
        });
    };

    const handleDeleteMapping = (id, rawName) => {
        Swal.fire({
            title: 'Hapus Pemetaan?',
            text: `Yakin ingin menghapus typo "${rawName}" dari penyedia ini?`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#ef4444',
            cancelButtonColor: '#9ca3af',
            confirmButtonText: 'Ya, Hapus!',
            cancelButtonText: 'Batal',
            customClass: { popup: 'rounded-2xl' }
        }).then((result) => {
            if (result.isConfirmed) {
                destroy(route('provider-mappings.destroy', id), {
                    preserveScroll: true,
                    onSuccess: () => {
                        setEditingProvider(prev => ({
                            ...prev,
                            mappings: prev.mappings.filter(m => m.id !== id)
                        }));
                    }
                });
            }
        });
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        
        const options = {
            preserveScroll: true,
            onSuccess: () => {
                setIsModalOpen(false);
                reset();
                Swal.fire({
                    title: 'Berhasil!',
                    text: isEditMode ? 'Data penyedia berhasil diperbarui.' : 'Data penyedia berhasil ditambahkan.',
                    icon: 'success',
                    confirmButtonColor: '#3b82f6',
                    customClass: { popup: 'rounded-2xl' }
                });
            },
        };

        if (isEditMode) {
            put(route('providers.update', editingProvider.id), options);
        } else {
            post(route('providers.store'), options);
        }
    };

    const getProviderIcon = (type) => {
        switch (type?.toLowerCase()) {
            case 'bengkel': return <Wrench className="w-5 h-5 text-amber-600" />;
            case 'toko sparepart': return <Store className="w-5 h-5 text-blue-600" />;
            case 'bmhp': return <FileText className="w-5 h-5 text-slate-700" />;
            case 'alat': return <Wrench className="w-5 h-5 text-blue-600" />;
            case 'asuransi': return <ShieldCheck className="w-5 h-5 text-emerald-600" />;
            default: return <Building className="w-5 h-5 text-gray-600" />;
        }
    };

    const countAlat = providers.filter(p => p?.type?.toLowerCase() === 'alat').length;
    const countBMHP = providers.filter(p => p?.type?.toLowerCase() === 'bmhp').length;
    const countDistributor = providers.filter(p => p?.business_type?.toLowerCase() === 'distributor').length;
    const countNonDistributor = providers.filter(p => p?.business_type?.toLowerCase() === 'non distributor').length;

    const filteredProviders = providers.filter(provider => {
        const type = provider?.type?.toLowerCase();
        const businessType = provider?.business_type?.toLowerCase();
        
        if (filterType === 'All') return true;
        if (filterType === 'Alat') return type === 'alat';
        if (filterType === 'BMHP') return type === 'bmhp';
        if (filterType === 'Distributor') return businessType === 'distributor';
        if (filterType === 'Non Distributor') return businessType === 'non distributor';
        return true;
    });

    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filterType]);

    return (
        <AuthenticatedLayout
            user={auth.user}
            header={<h2 className="font-bold text-2xl text-gray-800 leading-tight">Data Penyedia</h2>}
        >
            <Head title="Data Penyedia" />

            <div className="pb-6 pt-0 space-y-6">
                
                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8 mt-4">
                    <div 
                        onClick={() => setFilterType(filterType === 'Alat' ? 'All' : 'Alat')}
                        className={`bg-white rounded-2xl p-6 shadow-sm border cursor-pointer transition-colors ${filterType === 'Alat' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-gray-100 border border-gray-200 flex items-center justify-center">
                                <Wrench className="w-6 h-6 text-slate-700" />
                            </div>
                        </div>
                        <p className="text-sm font-medium text-gray-500 mb-1">Penyedia Alat</p>
                        <h3 className="text-3xl font-extrabold text-gray-900">{countAlat}</h3>
                    </div>

                    <div 
                        onClick={() => setFilterType(filterType === 'BMHP' ? 'All' : 'BMHP')}
                        className={`bg-white rounded-2xl p-6 shadow-sm border cursor-pointer transition-colors ${filterType === 'BMHP' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-gray-100 border border-gray-200 flex items-center justify-center">
                                <FileText className="w-6 h-6 text-slate-700" />
                            </div>
                        </div>
                        <p className="text-sm font-medium text-gray-500 mb-1">Penyedia BMHP</p>
                        <h3 className="text-3xl font-extrabold text-gray-900">{countBMHP}</h3>
                    </div>

                    <div 
                        onClick={() => setFilterType(filterType === 'Distributor' ? 'All' : 'Distributor')}
                        className={`bg-white rounded-2xl p-6 shadow-sm border cursor-pointer transition-colors ${filterType === 'Distributor' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-gray-100 border border-gray-200 flex items-center justify-center">
                                <Building className="w-6 h-6 text-slate-700" />
                            </div>
                        </div>
                        <p className="text-sm font-medium text-gray-500 mb-1">Total Distributor</p>
                        <h3 className="text-3xl font-extrabold text-gray-900">{countDistributor}</h3>
                    </div>

                    <div 
                        onClick={() => setFilterType(filterType === 'Non Distributor' ? 'All' : 'Non Distributor')}
                        className={`bg-white rounded-2xl p-6 shadow-sm border cursor-pointer transition-colors ${filterType === 'Non Distributor' ? 'border-blue-600 ring-1 ring-blue-600' : 'border-slate-200 hover:border-slate-300'}`}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div className="w-12 h-12 rounded-2xl bg-gray-100 border border-gray-200 flex items-center justify-center">
                                <ShieldCheck className="w-6 h-6 text-slate-700" />
                            </div>
                        </div>
                        <p className="text-sm font-medium text-gray-500 mb-1">Total Non Distributor</p>
                        <h3 className="text-3xl font-extrabold text-gray-900">{countNonDistributor}</h3>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                    <div>
                        <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900 tracking-tight flex items-center gap-3">
                            <Store className="w-8 h-8 text-blue-600" />
                            Daftar Penyedia
                        </h1>
                        <p className="mt-2 text-sm text-gray-500 max-w-2xl">
                            Kelola data penyedia BMHP, Alat, Distributor, dan Non Distributor.
                        </p>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                        <ExportDropdown pdfRoute={route('providers.export.pdf')} excelRoute={route('providers.export.excel')} />
                        <button 
                            onClick={openCreateModal}
                            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 border border-transparent rounded-xl font-semibold text-xs text-white tracking-wide hover:bg-blue-700 active:bg-blue-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all shadow-md hover:shadow-lg shrink-0"
                        >
                            <Plus className="w-4 h-4" /> Tambah Penyedia
                        </button>
                    </div>
                </div>

                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-4 border-b border-gray-100 flex flex-col sm:flex-row justify-between items-center gap-4 bg-gray-50">
                        <div className="relative w-full sm:w-96">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <Search className="h-5 w-5 text-gray-500" />
                            </div>
                            <input
                                type="text"
                                className="block w-full pl-10 pr-3 py-2.5 border border-gray-200 rounded-xl leading-5 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:text-sm transition-all"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                        <div className="text-sm font-medium text-gray-500 bg-white px-4 py-2 rounded-xl border border-gray-200 shadow-sm">
                            Total Data: <span className="text-gray-900 font-bold">{filteredProviders.length}</span>
                        </div>
                    </div>
                    


                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left text-gray-500">
                            <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-100">
                                <tr>
                                    <th className="px-6 py-4">Nama Penyedia & Jenis</th>
                                    <th className="px-6 py-4">Kontak & Alamat</th>
                                    <th className="px-6 py-4">Penanggung Jawab (PIC)</th>
                                    <th className="px-6 py-4 text-center">Aksi</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredProviders.length > 0 ? filteredProviders.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage).map((provider) => (
                                    <tr 
                                        key={provider.id} 
                                        onClick={() => router.get(route('providers.show', provider.id))}
                                        className="bg-white border-b border-gray-50 hover:bg-blue-50 transition-colors cursor-pointer"
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
                                                <div className="w-10 h-10 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center">
                                                    {getProviderIcon(provider.type)}
                                                </div>
                                                <div>
                                                    <p className="font-bold text-gray-900 text-base">{provider.name}</p>
                                                    <span className="inline-block bg-blue-600 text-white text-xs font-bold px-2 py-0.5 rounded mt-1">
                                                        {provider.type || 'Lainnya'}
                                                    </span>
                                                    {provider.business_type && (
                                                        <span className="inline-block bg-emerald-600 text-white text-xs font-bold px-2 py-0.5 rounded mt-1 ml-2">
                                                            {provider.business_type}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-1">
                                                <div className="flex items-center gap-1.5 text-gray-700">
                                                    <Phone className="w-3.5 h-3.5 text-gray-500" />
                                                    <span className="font-medium">{provider.phone || '-'}</span>
                                                </div>
                                                <div className="text-xs text-gray-500 max-w-[200px] truncate" title={provider.address}>
                                                    {provider.address || 'Alamat tidak tersedia'}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex flex-col gap-1">
                                                <div className="flex items-center gap-1.5 text-gray-700">
                                                    <User className="w-3.5 h-3.5 text-gray-500" />
                                                    <span className="font-semibold">{provider.pic_name || '-'}</span>
                                                </div>
                                                {provider.pic_phone && (
                                                    <div className="text-xs text-gray-500">
                                                        HP: {provider.pic_phone}
                                                    </div>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-center">
                                            <div className="flex justify-center gap-2">
                                                <button 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        router.get(route('providers.show', provider.id));
                                                    }} 
                                                    className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" 
                                                    title="Detail"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        openEditModal(provider);
                                                    }} 
                                                    className="p-2 text-gray-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors" 
                                                    title="Edit"
                                                >
                                                    <Edit className="w-4 h-4" />
                                                </button>
                                                <button 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDelete(provider.id);
                                                    }} 
                                                    className="p-2 text-gray-500 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors" 
                                                    title="Hapus"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan="4" className="px-6 py-8 text-center text-gray-500">
                                            Tidak ada data penyedia yang ditemukan.
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    {filteredProviders.length > 0 && (
                        <div className="mt-4 border-t">
                            <ClientPagination 
                                total={filteredProviders.length} 
                                itemsPerPage={itemsPerPage} 
                                currentPage={currentPage} 
                                onPageChange={setCurrentPage}
                                onItemsPerPageChange={setItemsPerPage} 
                            />
                        </div>
                    )}
                </div>

                {/* MODAL FORM (Tambah/Edit) */}
                {isModalOpen && (
                    <div className="fixed inset-0 z-50 overflow-y-auto flex justify-center items-start pt-10 pb-10 px-4 bg-gray-900/50 backdrop-blur-sm custom-scrollbar animate-backdrop-enter">
                        <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl my-auto animate-modal-enter">
                            <form onSubmit={handleSubmit}>
                                <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-white rounded-t-2xl">
                                    <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                                        <Store className="w-6 h-6 text-blue-600"/>
                                        {isEditMode ? 'Edit Data Penyedia' : 'Tambah Penyedia Baru'}
                                    </h3>
                                    <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-500 hover:text-gray-600 bg-gray-50 hover:bg-gray-100 p-2 rounded-full transition-colors"><X className="w-5 h-5" /></button>
                                </div>

                                <div className="p-6 space-y-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                        <div className="md:col-span-2">
                                            <InputLabel htmlFor="name" value="Nama Penyedia" required />
                                            <TextInput
                                                id="name"
                                                type="text"
                                                name="name"
                                                value={data.name}
                                                className="mt-1 block w-full"
                                                onChange={(e) => setData('name', e.target.value)}
                                                required
                                            />
                                            <InputError message={errors.name} className="mt-2" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="type" value="Kategori Penyedia" />
                                            <CustomSelect
                                                value={data.type}
                                                onChange={(val) => setData('type', val)}
                                                options={[
                                                    { value: '', label: '-- Pilih Kategori --' },
                                                    ...providerTypes.map(type => ({ value: type, label: type }))
                                                ]}
                                                />
                                            <InputError message={errors.type} className="mt-2" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="business_type" value="Tipe Penyedia" />
                                            <CustomSelect
                                                value={data.business_type}
                                                onChange={(val) => setData('business_type', val)}
                                                options={[
                                                    { value: '', label: '-- Pilih Tipe --' },
                                                    ...businessTypes.map(type => ({ value: type, label: type }))
                                                ]}
                                                />
                                            <InputError message={errors.business_type} className="mt-2" />
                                        </div>

                                        <div>
                                            <InputLabel htmlFor="phone" value="No. Telepon / Kantor" />
                                            <TextInput
                                                id="phone"
                                                type="text"
                                                name="phone"
                                                value={data.phone}
                                                className="mt-1 block w-full"
                                                onChange={(e) => setData('phone', e.target.value)}
                                            />
                                            <InputError message={errors.phone} className="mt-2" />
                                        </div>

                                        <div className="md:col-span-2">
                                            <InputLabel htmlFor="address" value="Alamat Lengkap" />
                                            <textarea
                                                id="address"
                                                name="address"
                                                value={data.address}
                                                onChange={(e) => setData('address', e.target.value)}
                                                className="mt-1 block w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-xl shadow-sm"
                                                rows="3"
                                            ></textarea>
                                            <InputError message={errors.address} className="mt-2" />
                                        </div>

                                        <div className="md:col-span-2 border-t border-gray-100 pt-6 mt-2">
                                            <h4 className="text-sm font-semibold text-gray-800 mb-4 flex items-center gap-2">
                                                <User className="w-4 h-4 text-blue-600"/>
                                                Kontak Penanggung Jawab (PIC)
                                            </h4>
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                                <div>
                                                    <InputLabel htmlFor="pic_name" value="Nama PIC" />
                                                    <TextInput
                                                        id="pic_name"
                                                        type="text"
                                                        name="pic_name"
                                                        value={data.pic_name}
                                                        className="mt-1 block w-full"
                                                        onChange={(e) => setData('pic_name', e.target.value)}
                                                    />
                                                    <InputError message={errors.pic_name} className="mt-2" />
                                                </div>
                                                <div>
                                                    <InputLabel htmlFor="pic_phone" value="No HP / WA PIC" />
                                                    <TextInput
                                                        id="pic_phone"
                                                        type="text"
                                                        name="pic_phone"
                                                        value={data.pic_phone}
                                                        className="mt-1 block w-full"
                                                        onChange={(e) => setData('pic_phone', e.target.value)}
                                                    />
                                                    <InputError message={errors.pic_phone} className="mt-2" />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="md:col-span-2">
                                            <InputLabel htmlFor="notes" value="Catatan Tambahan (Opsional)" />
                                            <textarea
                                                id="notes"
                                                name="notes"
                                                value={data.notes}
                                                onChange={(e) => setData('notes', e.target.value)}
                                                className="mt-1 block w-full border-gray-300 focus:border-blue-500 focus:ring-blue-500 rounded-xl shadow-sm"
                                                rows="2"
                                            ></textarea>
                                            <InputError message={errors.notes} className="mt-2" />
                                        </div>
                                    </div>
                                </div>

                                {/* Data Pemetaan Nama */}
                                {isEditMode && editingProvider?.mappings?.length > 0 && (
                                    <div className="mt-6 pt-6 border-t border-gray-100 mx-6">
                                        <h4 className="font-semibold text-gray-700 mb-3 flex items-center gap-2">
                                            <Store className="w-4 h-4" /> Daftar Typo yang Dipetakan ke Penyedia ini:
                                        </h4>
                                        <div className="flex flex-wrap gap-2">
                                            {editingProvider.mappings.map(m => (
                                                <span key={m.id} className="inline-flex items-center gap-1 bg-emerald-600 text-white border border-emerald-700 pl-3 pr-1 py-1 rounded-lg text-sm font-medium">
                                                    {m.raw_name}
                                                    <button type="button" onClick={() => handleDeleteMapping(m.id, m.raw_name)} className="p-0.5 hover:bg-emerald-200 rounded text-emerald-600 hover:text-emerald-800 transition-colors">
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                                {isEditMode && (!editingProvider?.mappings || editingProvider.mappings.length === 0) && (
                                    <div className="mt-6 pt-6 border-t border-gray-100 mx-6">
                                        <p className="text-sm text-gray-500 italic">Belum ada nama typo yang dipetakan ke penyedia ini.</p>
                                    </div>
                                )}

                                <div className="mt-4 flex justify-end gap-3 p-6 border-t border-gray-100 bg-gray-50 rounded-b-3xl">
                                    <SecondaryButton type="button" onClick={() => setIsModalOpen(false)} className="rounded-xl px-6 py-3">Batal</SecondaryButton>
                                    <PrimaryButton disabled={processing} >
                                        {processing ? 'Menyimpan...' : 'Simpan'}
                                    </PrimaryButton>
                                </div>
                            </form>
                        </div>
                    </div>
                )}
            </div>
        </AuthenticatedLayout>
    );
}
