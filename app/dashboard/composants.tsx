import { formatNumber } from '@/app/lib/format';

/** Mise en forme des valeurs du tableau de bord ; « — » si la valeur est inconnue. */

export function fcfa(valeur: number | null | undefined): string {
    return valeur == null ? '—' : `${formatNumber(Math.round(valeur))} FCFA`;
}

export function nombre(valeur: number | null | undefined): string {
    return valeur == null ? '—' : formatNumber(valeur);
}

export function jours(valeur: number | null | undefined): string {
    return valeur == null ? '—' : `${formatNumber(valeur)} j`;
}

export function pourcent(valeur: number | null | undefined): string {
    return valeur == null ? '—' : `${valeur} %`;
}

const FORMAT_MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' });

/** « 2026-11 » → « nov. 26 ». */
export function moisCourt(cle: string): string {
    const [annee, mois] = cle.split('-').map(Number);
    return FORMAT_MOIS.format(new Date(annee, mois - 1, 1));
}
