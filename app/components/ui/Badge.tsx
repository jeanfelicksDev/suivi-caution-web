import type { HTMLAttributes, ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger' | 'info';

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
    tone?: BadgeTone;
    icon?: ReactNode;
};

/**
 * Pastille de statut. La couleur porte un sens :
 * neutral = inactif/terminé sans suite, brand = en cours normal,
 * success = abouti, warning = à surveiller, danger = bloquant, info = information.
 */
export function Badge({ tone = 'neutral', icon, className = '', children, ...rest }: BadgeProps) {
    return (
        <span className={`badge badge-${tone} ${className}`.trim()} {...rest}>
            {icon}
            {children}
        </span>
    );
}
