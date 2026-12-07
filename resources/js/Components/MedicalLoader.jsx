import React, { useState, useEffect } from 'react';
import { router } from '@inertiajs/react';

export default function MedicalLoader() {
    const [isLoading, setIsLoading] = useState(false);

    useEffect(() => {
        let timeoutId;
        
        const start = (event) => {
            if (event?.detail?.visit?.prefetch) return;
            clearTimeout(timeoutId);
            setIsLoading(true);
        };
        
        const finish = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                setIsLoading(false);
            }, 180);
        };

        const unsubscribeStart = router.on('start', start);
        const unsubscribeFinish = router.on('finish', finish);
        const unsubscribeInvalid = router.on('invalid', finish);
        const unsubscribeException = router.on('exception', finish);
        
        return () => {
            clearTimeout(timeoutId);
            unsubscribeStart();
            unsubscribeFinish();
            unsubscribeInvalid();
            unsubscribeException();
        };
    }, []);

    return (
        <div
            aria-hidden={!isLoading}
            className={`fixed inset-0 z-[99999] flex items-center justify-center bg-white/60 backdrop-blur-sm transition-opacity duration-200 ease-snappy ${
                isLoading ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
        >
            <div className={isLoading ? 'loading-svg' : ''}>
                <svg width="64px" height="48px" viewBox="0 0 64 48">
                    <polyline points="0.157 23.954, 14 23.954, 21.843 48, 43 0, 50 24, 64 24" id="back" />
                    <polyline points="0.157 23.954, 14 23.954, 21.843 48, 43 0, 50 24, 64 24" id="front" />
                </svg>
            </div>
        </div>
    );
}
