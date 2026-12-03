'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

type ToastType = 'success' | 'error' | 'warning' | 'info';

type ToastItem = {
    id: number;
    type: ToastType;
    message: string;
};

type ConfirmOptions = {
    title: string;
    message?: string;
    confirmLabel?: string;
    cancelLabel?: string;
    isDestructive?: boolean;
};

type PendingConfirm = ConfirmOptions & {
    resolve: (accepted: boolean) => void;
    opener: HTMLElement | null;
};

type FeedbackContextValue = {
    notify: (type: ToastType, message: string) => void;
    confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const TOAST_DURATION_MS = 4500;
const ERROR_TOAST_DURATION_MS = 7000;

const TOAST_ICONS: Record<ToastType, ReactNode> = {
    success: <CheckCircle2 size={18} color="var(--success)" aria-hidden="true" />,
    error: <XCircle size={18} color="var(--danger)" aria-hidden="true" />,
    warning: <AlertTriangle size={18} color="var(--warning)" aria-hidden="true" />,
    info: <Info size={18} color="var(--info)" aria-hidden="true" />,
};

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

/**
 * Remplace alert()/confirm() natifs : notifications non bloquantes
 * et boîte de confirmation stylée, accessibles au clavier.
 */
export function FeedbackProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const [pending, setPending] = useState<PendingConfirm | null>(null);
    const nextId = useRef(0);

    const dismiss = useCallback((id: number) => {
        setToasts(current => current.filter(t => t.id !== id));
    }, []);

    const notify = useCallback((type: ToastType, message: string) => {
        nextId.current += 1;
        const id = nextId.current;
        setToasts(current => [...current, { id, type, message }]);
        const duration = type === 'error' ? ERROR_TOAST_DURATION_MS : TOAST_DURATION_MS;
        window.setTimeout(() => dismiss(id), duration);
    }, [dismiss]);

    const confirm = useCallback((options: ConfirmOptions) => {
        // Élément à l'origine de la demande : le focus y reviendra à la fermeture.
        const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        return new Promise<boolean>(resolve => {
            // Une confirmation déjà ouverte est considérée comme refusée : son appelant ne reste pas bloqué.
            setPending(previous => {
                previous?.resolve(false);
                return { ...options, resolve, opener };
            });
        });
    }, []);

    const settle = useCallback((accepted: boolean) => {
        const opener = pending?.opener;
        pending?.resolve(accepted);
        setPending(null);
        window.requestAnimationFrame(() => {
            if (opener?.isConnected) opener.focus();
        });
    }, [pending]);

    return (
        <FeedbackContext.Provider value={{ notify, confirm }}>
            {children}

            <div className="toast-region" role="status" aria-live="polite">
                {toasts.map(toast => (
                    <div key={toast.id} className={`toast toast-${toast.type}`}>
                        {TOAST_ICONS[toast.type]}
                        <span className="toast-message">{toast.message}</span>
                        <button type="button" className="toast-close" onClick={() => dismiss(toast.id)} aria-label="Fermer la notification">
                            <X size={16} />
                        </button>
                    </div>
                ))}
            </div>

            {pending && <ConfirmDialog options={pending} onSettle={settle} />}
        </FeedbackContext.Provider>
    );
}

function ConfirmDialog({ options, onSettle }: { options: ConfirmOptions; onSettle: (accepted: boolean) => void }) {
    const cancelRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        // Focus sur « Annuler » par défaut : une validation accidentelle à la touche Entrée est évitée.
        cancelRef.current?.focus();
    }, []);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onSettle(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onSettle]);

    return (
        <div className="confirm-backdrop" onClick={() => onSettle(false)}>
            <div
                className="confirm-dialog"
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="confirm-title"
                onClick={e => e.stopPropagation()}
            >
                <h2 id="confirm-title" className="confirm-title">{options.title}</h2>
                {options.message && <p className="confirm-message">{options.message}</p>}
                <div className="confirm-actions">
                    <button ref={cancelRef} type="button" className="btn btn-secondary" onClick={() => onSettle(false)}>
                        {options.cancelLabel ?? 'Annuler'}
                    </button>
                    <button
                        type="button"
                        className={`btn ${options.isDestructive ? 'btn-danger' : 'btn-primary'}`}
                        onClick={() => onSettle(true)}
                    >
                        {options.confirmLabel ?? 'Confirmer'}
                    </button>
                </div>
            </div>
        </div>
    );
}

export function useFeedback(): FeedbackContextValue {
    const ctx = useContext(FeedbackContext);
    if (!ctx) {
        throw new Error('useFeedback doit être utilisé à l’intérieur de <FeedbackProvider>');
    }
    return ctx;
}
