import { joursOuvresEntre } from '../attente.ts';

const MS_PAR_JOUR = 86_400_000;
/** Bornes plausibles d'un numéro de série de date Excel (≈ 1954 à 2119). */
const SERIE_EXCEL_MIN = 20_000;
const SERIE_EXCEL_MAX = 80_000;
/** Jour zéro des numéros de série Excel (30/12/1899). */
const ORIGINE_EXCEL = Date.UTC(1899, 11, 30);

function dateLocale(annee: number, mois: number, jour: number): Date | null {
    const date = new Date(annee, mois - 1, jour);
    const valide = date.getFullYear() === annee && date.getMonth() === mois - 1 && date.getDate() === jour;
    return valide ? date : null;
}

/**
 * Lit une date quel que soit le format produit par les imports :
 * « AAAA-MM-JJ » (avec ou sans heure), « JJ/MM/AAAA » (ou - .), objet Date,
 * numéro de série Excel. Renvoie une date locale à minuit, ou null.
 */
export function lireDate(valeur: unknown): Date | null {
    if (valeur == null || valeur === '') return null;
    if (valeur instanceof Date) {
        return Number.isNaN(valeur.getTime()) ? null : dateLocale(valeur.getFullYear(), valeur.getMonth() + 1, valeur.getDate());
    }
    const texte = String(valeur).trim();

    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(texte);
    if (iso) return dateLocale(Number(iso[1]), Number(iso[2]), Number(iso[3]));

    const fr = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(texte);
    if (fr) return dateLocale(Number(fr[3]), Number(fr[2]), Number(fr[1]));

    if (/^\d{5}(\.\d+)?$/.test(texte)) {
        const serie = Math.floor(Number(texte));
        if (serie >= SERIE_EXCEL_MIN && serie <= SERIE_EXCEL_MAX) {
            const utc = new Date(ORIGINE_EXCEL + serie * MS_PAR_JOUR);
            return dateLocale(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate());
        }
    }
    return null;
}

export function estRempli(valeur: unknown): boolean {
    return typeof valeur === 'string' ? valeur.trim() !== '' : valeur != null;
}

/** Jours calendaires de a à b (négatif si b précède a). */
export function joursCalendaires(a: Date, b: Date): number {
    const debut = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
    const fin = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
    return Math.round((fin - debut) / MS_PAR_JOUR);
}

/**
 * Jours ouvrés de debut à fin, moins la partie de la suspension comprise dans l'intervalle.
 * Suspension sans fin : elle court jusqu'à fin.
 */
export function joursOuvresHorsSuspension(
    debut: Date,
    fin: Date,
    debutSuspension: Date | null,
    finSuspension: Date | null,
): number {
    if (fin < debut) return 0;
    let total = joursOuvresEntre(debut, fin);
    if (debutSuspension) {
        const chevauchementDebut = debutSuspension > debut ? debutSuspension : debut;
        const finEffective = finSuspension ?? fin;
        const chevauchementFin = finEffective < fin ? finEffective : fin;
        if (chevauchementDebut < chevauchementFin) total -= joursOuvresEntre(chevauchementDebut, chevauchementFin);
    }
    return Math.max(0, total);
}

/** « AAAA-MM » d'une date. */
export function cleMois(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/** Les n derniers mois, du plus ancien au mois de la date de référence inclus. */
export function derniersMois(reference: Date, n: number): string[] {
    return Array.from({ length: n }, (_, i) => cleMois(new Date(reference.getFullYear(), reference.getMonth() - (n - 1 - i), 1)));
}

/** Dernier jour (minuit) du mois « AAAA-MM ». */
export function finDeMois(cle: string): Date {
    const [annee, mois] = cle.split('-').map(Number);
    return new Date(annee, mois, 0);
}

/** Centile par interpolation linéaire (comme CENTILE.INCLURE d'Excel), arrondi à l'entier. */
export function centile(valeurs: readonly number[], p: number): number | null {
    if (valeurs.length === 0) return null;
    const tries = [...valeurs].sort((a, b) => a - b);
    const rang = (tries.length - 1) * p;
    const bas = Math.floor(rang);
    const haut = Math.ceil(rang);
    return Math.round(tries[bas] + (tries[haut] - tries[bas]) * (rang - bas));
}

export function mediane(valeurs: readonly number[]): number | null {
    return centile(valeurs, 0.5);
}

export function moyenne(valeurs: readonly number[]): number | null {
    if (valeurs.length === 0) return null;
    return Math.round(valeurs.reduce((s, v) => s + v, 0) / valeurs.length);
}

/** Part en pourcentage arrondi, null si le total est nul. */
export function pourcentage(partie: number, total: number): number | null {
    return total > 0 ? Math.round((partie / total) * 100) : null;
}
