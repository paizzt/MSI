import { router } from '@inertiajs/react';
import Swal from 'sweetalert2';
import { formatRupiah } from '@/Utils/direksiFormat';

export function promptDeleteDireksi(record, { onStart, onFinish } = {}) {
    if (!record?.id) {
        return;
    }

    Swal.fire({
        title: 'Hapus Pengajuan Direksi?',
        text: `Pengajuan ${record.company_name || ''} (${formatRupiah(record.grand_total)}) akan dihapus.`.trim(),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#475569',
        confirmButtonText: 'Ya, Hapus',
        cancelButtonText: 'Batal',
    }).then((result) => {
        if (!result.isConfirmed) {
            return;
        }
        onStart?.(record.id);
        router.delete(route('direksi.destroy', record.id), {
            preserveScroll: true,
            onFinish: () => onFinish?.(),
        });
    });
}
