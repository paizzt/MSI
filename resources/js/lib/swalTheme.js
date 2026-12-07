import Swal from 'sweetalert2';

const ICON_SVGS = {
    success:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7"/></svg>',
    error:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    warning:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4"/><path d="M12 17h.01"/><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/></svg>',
    info:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>',
    question:
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></svg>',
};

const DANGER_COLORS = new Set(['#ef4444', '#dc2626', '#d33', '#dd3333', '#e11d48', '#b91c1c', 'red']);
const SUCCESS_COLORS = new Set(['#10b981', '#059669', '#047857', '#16a34a', '#22c55e', 'green']);
const WARNING_COLORS = new Set(['#f59e0b', '#d97706', '#b45309', '#eab308', 'orange']);

function mergeClass(...classes) {
    return classes
        .flat()
        .filter((cls) => typeof cls === 'string' && cls.trim().length > 0)
        .join(' ');
}

function resolveConfirmTone(opts) {
    const color = typeof opts.confirmButtonColor === 'string'
        ? opts.confirmButtonColor.trim().toLowerCase()
        : '';
    const actionLabel = `${opts.confirmButtonText || ''} ${opts.title || ''}`;

    if (
        DANGER_COLORS.has(color) ||
        opts.icon === 'error' ||
        (opts.showCancelButton && /(hapus|tolak|keluar|nonaktif|batalkan)/i.test(actionLabel))
    ) {
        return 'danger';
    }

    if (
        SUCCESS_COLORS.has(color) ||
        (opts.icon === 'success' && !opts.showCancelButton)
    ) {
        return 'success';
    }

    if (
        WARNING_COLORS.has(color) ||
        (opts.showCancelButton && /revisi/i.test(actionLabel))
    ) {
        return 'warning';
    }

    return 'primary';
}

function normalizeSwalArgs(args) {
    if (args.length === 0) {
        return {};
    }

    if (typeof args[0] === 'string') {
        const normalized = { title: args[0] };
        if (args[1] !== undefined) normalized.html = args[1];
        if (args[2] !== undefined) normalized.icon = args[2];
        return normalized;
    }

    if (args[0] && typeof args[0] === 'object') {
        return { ...args[0] };
    }

    return {};
}

export function initSwalTheme() {
    if (Swal.__sanzayaThemeInstalled) {
        return;
    }

    const originalFire = Swal.fire.bind(Swal);

    Swal.fire = function themedFire(...args) {
        const raw = normalizeSwalArgs(args);
        const isToast = Boolean(raw.toast);
        const iconType = typeof raw.icon === 'string' ? raw.icon.toLowerCase() : '';
        const confirmTone = resolveConfirmTone(raw);
        const hasRichContent = Boolean(raw.input || (typeof raw.html === 'string' && raw.html.length > 90));
        const userCustomClass = raw.customClass && typeof raw.customClass === 'object' ? raw.customClass : {};

        // Strip legacy inline color props so buttonsStyling: false governs semantic classes cleanly
        const {
            confirmButtonColor: _ignoredConfirmColor,
            cancelButtonColor: _ignoredCancelColor,
            denyButtonColor: _ignoredDenyColor,
            customClass: _ignoredCustomClass,
            didOpen: userDidOpen,
            ...rest
        } = raw;

        const baseCustomClass = {
            container: mergeClass(
                'sanzaya-swal-container',
                isToast ? 'sanzaya-swal-toast-container' : 'sanzaya-swal-modal-container',
                userCustomClass.container
            ),
            popup: mergeClass(
                isToast ? 'sanzaya-swal-toast' : 'sanzaya-swal-popup',
                !isToast && hasRichContent ? 'sanzaya-swal-popup--wide' : '',
                iconType ? `sanzaya-swal-tone--${iconType}` : '',
                userCustomClass.popup
            ),
            icon: mergeClass('sanzaya-swal-icon', userCustomClass.icon),
            title: mergeClass('sanzaya-swal-title', userCustomClass.title),
            htmlContainer: mergeClass('sanzaya-swal-html', userCustomClass.htmlContainer),
            input: mergeClass('sanzaya-swal-input', userCustomClass.input),
            inputLabel: mergeClass('sanzaya-swal-input-label', userCustomClass.inputLabel),
            validationMessage: mergeClass('sanzaya-swal-validation', userCustomClass.validationMessage),
            actions: mergeClass(
                'sanzaya-swal-actions',
                (raw.showCancelButton || raw.showDenyButton) ? 'sanzaya-swal-actions--split' : 'sanzaya-swal-actions--single',
                userCustomClass.actions
            ),
            confirmButton: mergeClass(
                'sanzaya-swal-btn',
                'sanzaya-swal-confirm',
                `sanzaya-swal-confirm--${confirmTone}`,
                userCustomClass.confirmButton
            ),
            cancelButton: mergeClass(
                'sanzaya-swal-btn',
                'sanzaya-swal-cancel',
                userCustomClass.cancelButton
            ),
            denyButton: mergeClass(
                'sanzaya-swal-btn',
                'sanzaya-swal-deny',
                userCustomClass.denyButton
            ),
            closeButton: mergeClass('sanzaya-swal-close', userCustomClass.closeButton),
            timerProgressBar: mergeClass(
                'sanzaya-swal-progress',
                iconType ? `sanzaya-swal-progress--${iconType}` : '',
                userCustomClass.timerProgressBar
            ),
            loader: mergeClass('sanzaya-swal-loader', userCustomClass.loader),
        };

        const themedOptions = {
            buttonsStyling: false,
            ...rest,
            customClass: baseCustomClass,
        };

        if (iconType && ICON_SVGS[iconType] && !rest.iconHtml) {
            themedOptions.iconHtml = ICON_SVGS[iconType];
        }

        if (!isToast) {
            if (themedOptions.reverseButtons === undefined) {
                themedOptions.reverseButtons = true;
            }
            if (themedOptions.showCancelButton && !themedOptions.cancelButtonText) {
                themedOptions.cancelButtonText = 'Batal';
            }
            if (!themedOptions.confirmButtonText) {
                themedOptions.confirmButtonText = 'OK';
            }
            if (!themedOptions.showClass) {
                themedOptions.showClass = {
                    popup: 'sanzaya-swal-show',
                    backdrop: 'swal2-backdrop-show sanzaya-swal-backdrop-show',
                };
            }
            if (!themedOptions.hideClass) {
                themedOptions.hideClass = {
                    popup: 'sanzaya-swal-hide',
                    backdrop: 'swal2-backdrop-hide sanzaya-swal-backdrop-hide',
                };
            }
        } else {
            if (themedOptions.timer && themedOptions.timerProgressBar === undefined) {
                themedOptions.timerProgressBar = true;
            }
            if (!themedOptions.showClass) {
                themedOptions.showClass = {
                    popup: 'sanzaya-swal-toast-show',
                };
            }
            if (!themedOptions.hideClass) {
                themedOptions.hideClass = {
                    popup: 'sanzaya-swal-toast-hide',
                };
            }
        }

        themedOptions.didOpen = (popup) => {
            if (isToast && themedOptions.timer) {
                popup.addEventListener('mouseenter', Swal.stopTimer);
                popup.addEventListener('mouseleave', Swal.resumeTimer);
            }
            if (typeof userDidOpen === 'function') {
                userDidOpen(popup);
            }
        };

        return originalFire(themedOptions);
    };

    Swal.__sanzayaThemeInstalled = true;
}
