import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import GuestLayout from '@/Layouts/GuestLayout';
import ApplicationLogo from '@/Components/ApplicationLogo';
import { Head, Link, useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';

export default function ForgotPassword({ status }) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(route('password.email'));
    };

    return (
        <GuestLayout>
            <Head title="Lupa Kata Sandi" />

            <div className="text-center mb-10">
                <div className="flex justify-center mb-6">
                    <div className="px-5 py-3 bg-white rounded-2xl shadow-sm border border-slate-200">
                        <ApplicationLogo className="w-44 max-w-full h-auto object-contain" />
                    </div>
                </div>
                <h1 className="text-[28px] font-extrabold text-gray-900 mb-2 tracking-tight">Lupa Kata Sandi</h1>
                <p className="text-[14px] text-gray-500 leading-relaxed px-4">
                    Tidak masalah. Cukup beri tahu kami alamat email Anda dan kami akan mengirimkan tautan pengaturan ulang kata sandi.
                </p>
            </div>

            {status && (
                <div className="mb-6 text-sm font-medium text-emerald-800 bg-gray-50 p-4 rounded-xl border border-emerald-400">
                    {status}
                </div>
            )}

            <form onSubmit={submit} className="space-y-5">
                <div>
                    <InputLabel htmlFor="email" value="Email Perusahaan" className="text-xs font-semibold text-gray-700 mb-1.5" />
                    <TextInput
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        className="mt-1 block w-full px-4 py-3 rounded-xl border-slate-300 bg-white focus:border-blue-600 focus:ring-2 focus:ring-blue-100 shadow-sm transition-colors text-sm"
                        isFocused={true}
                        onChange={(e) => setData('email', e.target.value)}
                    />
                    <InputError message={errors.email} className="mt-2" />
                </div>

                <div className="pt-5 flex flex-col gap-3">
                    <PrimaryButton className="w-full justify-center py-3.5 rounded-xl text-[15px] font-semibold bg-blue-600 hover:bg-blue-700 transition-colors shadow-sm border-0" disabled={processing}>
                        {processing ? (
                            <span className="flex items-center gap-2">
                                <Loader2 className="w-5 h-5 animate-spin" />
                                Mengirim...
                            </span>
                        ) : (
                            'Kirim Tautan'
                        )}
                    </PrimaryButton>
                    <Link
                        href={route('login')}
                        className="w-full text-center py-3.5 rounded-xl text-[15px] font-semibold tracking-wide bg-gray-100 hover:bg-gray-200 text-gray-700 transition-all duration-300"
                    >
                        Kembali ke Halaman Login
                    </Link>
                </div>
            </form>
        </GuestLayout>
    );
}
