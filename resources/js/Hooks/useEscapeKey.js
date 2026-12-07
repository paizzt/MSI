import { useEffect } from 'react';

export default function useEscapeKey(isActive, onEscape) {
    useEffect(() => {
        if (!isActive) return;

        const handleKeyDown = (event) => {
            if (event.key === 'Escape') {
                onEscape();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isActive, onEscape]);
}
