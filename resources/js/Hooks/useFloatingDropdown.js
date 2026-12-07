import { useState, useLayoutEffect, useEffect, useCallback } from 'react';

export default function useFloatingDropdown({
    isOpen,
    triggerRef,
    minWidth = 0,
    preferredMaxHeight = 280,
    gap = 6,
    align = 'left',
}) {
    const [position, setPosition] = useState({
        top: undefined,
        bottom: undefined,
        left: 0,
        width: 0,
        maxHeight: preferredMaxHeight,
        placement: 'bottom',
        ready: false,
    });

    const updatePosition = useCallback(() => {
        const triggerEl = triggerRef?.current;
        if (!triggerEl) return;

        const rect = triggerEl.getBoundingClientRect();
        const viewportW = window.innerWidth;
        const viewportH = window.innerHeight;
        const margin = 8;

        const spaceBelow = viewportH - rect.bottom - gap - margin;
        const spaceAbove = rect.top - gap - margin;

        const flipThreshold = Math.min(preferredMaxHeight, 210);
        const shouldFlipTop = spaceBelow < flipThreshold && spaceAbove > spaceBelow;
        const placement = shouldFlipTop ? 'top' : 'bottom';

        const availableSpace = placement === 'bottom' ? spaceBelow : spaceAbove;
        const maxHeight = Math.max(120, Math.min(preferredMaxHeight, Math.floor(availableSpace)));

        const desiredWidth = Math.max(rect.width, minWidth || 0);
        const width = Math.min(desiredWidth, viewportW - margin * 2);

        let left = align === 'right' ? rect.right - width : rect.left;
        left = Math.max(margin, Math.min(left, viewportW - width - margin));

        if (placement === 'bottom') {
            setPosition({
                top: Math.round(rect.bottom + gap),
                bottom: undefined,
                left: Math.round(left),
                width: Math.round(width),
                maxHeight,
                placement,
                ready: true,
            });
        } else {
            setPosition({
                top: undefined,
                bottom: Math.round(viewportH - rect.top + gap),
                left: Math.round(left),
                width: Math.round(width),
                maxHeight,
                placement,
                ready: true,
            });
        }
    }, [triggerRef, minWidth, preferredMaxHeight, gap, align]);

    useLayoutEffect(() => {
        if (!isOpen) {
            setPosition((prev) => (prev.ready ? { ...prev, ready: false } : prev));
            return;
        }
        updatePosition();
    }, [isOpen, updatePosition]);

    useEffect(() => {
        if (!isOpen) return;

        const handleReposition = () => {
            updatePosition();
        };

        window.addEventListener('resize', handleReposition);
        window.addEventListener('scroll', handleReposition, true);

        let resizeObserver;
        if (typeof ResizeObserver !== 'undefined' && triggerRef?.current) {
            resizeObserver = new ResizeObserver(handleReposition);
            resizeObserver.observe(triggerRef.current);
        }

        return () => {
            window.removeEventListener('resize', handleReposition);
            window.removeEventListener('scroll', handleReposition, true);
            if (resizeObserver) resizeObserver.disconnect();
        };
    }, [isOpen, triggerRef, updatePosition]);

    const style = {
        position: 'fixed',
        left: `${position.left}px`,
        width: `${position.width}px`,
        ...(position.top !== undefined ? { top: `${position.top}px` } : {}),
        ...(position.bottom !== undefined ? { bottom: `${position.bottom}px` } : {}),
    };

    return {
        style,
        maxHeight: position.maxHeight,
        placement: position.placement,
        ready: position.ready,
        updatePosition,
    };
}
