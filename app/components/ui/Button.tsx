import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

type ButtonVariant = 'primary' | 'secondary' | 'success' | 'danger' | 'ghost';
type ButtonSize = 'md' | 'sm';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
    size?: ButtonSize;
    icon?: ReactNode;
    isLoading?: boolean;
};

/**
 * Bouton du système de design. Les styles vivent dans globals.css (.btn-*),
 * ce composant ne fait qu'assembler les classes et l'état de chargement.
 */
export function Button({
    variant = 'secondary',
    size = 'md',
    icon,
    isLoading = false,
    disabled,
    className = '',
    children,
    type = 'button',
    ...rest
}: ButtonProps) {
    const classes = [
        'btn',
        `btn-${variant}`,
        size === 'sm' ? 'btn-sm' : '',
        !children ? 'btn-icon' : '',
        className,
    ].filter(Boolean).join(' ');

    return (
        <button type={type} className={classes} disabled={disabled || isLoading} aria-busy={isLoading || undefined} {...rest}>
            {isLoading ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : icon}
            {children}
        </button>
    );
}
