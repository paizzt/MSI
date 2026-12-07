import PWAInstallPrompt from '@/Components/PWAInstallPrompt';

export default function Guest({ children }) {
    return (
        <div className="min-h-screen flex flex-col sm:justify-center items-center p-4 sm:p-0 bg-slate-100 relative overflow-hidden">
            <div className="w-full sm:max-w-[420px] p-8 sm:p-10 bg-white shadow-md rounded-2xl border border-slate-200 relative z-10">
                {children}
            </div>
            <PWAInstallPrompt />
        </div>
    );
}
