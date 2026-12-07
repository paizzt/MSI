import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import Modal from '@/Components/Modal';
import SecondaryButton from '@/Components/SecondaryButton';
import TextInput from '@/Components/TextInput';
import { useForm } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { AlertTriangle, Trash2, Key } from 'lucide-react';

export default function DeleteUserForm({ className = '' }) {
    const [confirmingUserDeletion, setConfirmingUserDeletion] = useState(false);
    const passwordInput = useRef();

    const {
        data,
        setData,
        delete: destroy,
        processing,
        reset,
        errors,
        clearErrors,
    } = useForm({
        password: '',
    });

    const confirmUserDeletion = () => {
        setConfirmingUserDeletion(true);
    };

    const deleteUser = (e) => {
        e.preventDefault();

        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => passwordInput.current.focus(),
            onFinish: () => reset(),
        });
    };

    const closeModal = () => {
        setConfirmingUserDeletion(false);
        clearErrors();
        reset();
    };

    return (
        <section className={className}>
            <button
                onClick={confirmUserDeletion}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
            >
                <Trash2 className="w-4 h-4" /> Hapus
            </button>

            <Modal show={confirmingUserDeletion} onClose={closeModal}>
                <div className="p-8">
                    <div className="flex items-center gap-4 mb-6">
                        <div className="w-14 h-14 bg-red-600 rounded-xl flex items-center justify-center flex-shrink-0 text-white">
                            <AlertTriangle className="w-7 h-7" />
                        </div>
                        <div>
                            <h2 className="text-xl font-bold text-gray-900">
                                Yakin ingin menghapus akun?
                            </h2>
                            <p className="mt-1 text-sm text-gray-600">
                                Sekali akun Anda dihapus, semua sumber daya dan data akan dihapus secara permanen.
                            </p>
                        </div>
                    </div>

                    <form onSubmit={deleteUser}>
                        <div className="mt-6">
                            <InputLabel htmlFor="delete_account_password" value="PIN (6 Digit)" className="sr-only" />
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                                    <Key className="h-5 w-5 text-gray-400" />
                                </div>
                                <TextInput
                                    id="delete_account_password"
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={6}
                                    placeholder="Masukkan 6 digit PIN konfirmasi"
                                    name="password"
                                    ref={passwordInput}
                                    value={data.password}
                                    onChange={(e) => setData('password', e.target.value.replace(/\D/g, '').slice(0, 6))}
                                    className="block w-full pl-11 py-3 bg-gray-50 border-gray-200 rounded-xl focus:bg-white focus:border-red-500 focus:ring-red-500 tracking-[0.25em] tabular-nums transition-all"
                                    isFocused
                                />
                            </div>
                            <InputError message={errors.password} className="mt-2" />
                        </div>

                        <div className="mt-8 flex justify-end gap-3">
                            <SecondaryButton onClick={closeModal}>
                                Batal
                            </SecondaryButton>

                            <button
                                type="submit"
                                className="inline-flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-semibold shadow-sm transition-all focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 disabled:opacity-50"
                                disabled={processing}
                            >
                                <Trash2 className="w-4 h-4" /> Hapus
                            </button>
                        </div>
                    </form>
                </div>
            </Modal>
        </section>
    );
}
