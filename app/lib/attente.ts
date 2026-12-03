/**
 * Files d'attente des dossiers : configuration partagée entre la barre latérale
 * et la page /attente, et calcul du temps d'attente en jours ouvrés.
 * Les clés correspondent aux types acceptés par /api/attente.
 */

export type FileAttenteKey = 'armateur' | 'detention' | 'avoir' | 'recouvrement' | 'signature1' | 'signature2';

export type FileAttente = {
    key: FileAttenteKey;
    /** Libellé court : onglet et menu. */
    label: string;
    /** Ce que l'on attend, en une phrase. */
    description: string;
    /** Colonne de la date qui a fait entrer le dossier dans la file. */
    labelDebut: string;
    /** Date qui fait sortir le dossier de la file (celle que l'on saisit). */
    labelFin: string;
};

export const FILES_ATTENTE: readonly FileAttente[] = [
    {
        key: 'armateur',
        label: "Chez l'armateur",
        description: 'Transmis à la ligne, en attente de son retour.',
        labelDebut: 'Transmis le',
        labelFin: 'Date de retour ligne',
    },
    {
        key: 'detention',
        label: 'Service détention',
        description: 'Transmis au service détention, en attente de la 1ère signature.',
        labelDebut: 'Transmis le',
        labelFin: 'Date de 1ère signature',
    },
    {
        key: 'avoir',
        label: 'Traitement des avoirs',
        description: "Avoir en cours d'établissement.",
        labelDebut: 'Mis en avoir le',
        labelFin: "Date de fin d'avoir",
    },
    {
        key: 'recouvrement',
        label: 'Service recouvrement',
        description: 'Transmis au recouvrement, en attente de son retour.',
        labelDebut: 'Transmis le',
        labelFin: 'Date de retour recouvrement',
    },
    {
        key: 'signature1',
        label: '1ère signature',
        description: 'Parti en 1ère signature, en attente du retour signé.',
        labelDebut: 'Envoyé le',
        labelFin: 'Date de retour 1ère signature',
    },
    {
        key: 'signature2',
        label: '2ème signature',
        description: 'Parti en 2ème signature, en attente du retour signé.',
        labelDebut: 'Envoyé le',
        labelFin: 'Date de retour 2ème signature',
    },
];

export function trouverFileAttente(key: string | null): FileAttente {
    return FILES_ATTENTE.find(f => f.key === key) ?? FILES_ATTENTE[0];
}

/** Au-delà de ce nombre de jours ouvrés, l'attente est à surveiller. */
export const SEUIL_ATTENTE_ALERTE = 14;
/** Au-delà de ce nombre de jours ouvrés, l'attente est critique. */
export const SEUIL_ATTENTE_CRITIQUE = 30;

export type NiveauAttente = 'normal' | 'alerte' | 'critique';

export function niveauAttente(jours: number): NiveauAttente {
    if (jours > SEUIL_ATTENTE_CRITIQUE) return 'critique';
    if (jours > SEUIL_ATTENTE_ALERTE) return 'alerte';
    return 'normal';
}

/** Jours fériés fixes en Côte d'Ivoire (MM-JJ). */
const FERIES_CI = ['01-01', '05-01', '08-07', '08-15', '11-01', '11-15', '12-25'];

/** Lit une date « AAAA-MM-JJ » en date locale (et non UTC, qui décale d'un jour selon le fuseau). */
export function lireDateIso(valeur: string | null | undefined): Date | null {
    if (!valeur) return null;
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(valeur.trim());
    if (!match) return null;
    const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
    return Number.isNaN(date.getTime()) ? null : date;
}

/** Nombre de jours ouvrés entre deux dates (début inclus, fin exclue), hors week-ends et fériés. */
export function joursOuvresEntre(debut: Date, fin: Date): number {
    const courant = new Date(debut.getFullYear(), debut.getMonth(), debut.getDate());
    const limite = new Date(fin.getFullYear(), fin.getMonth(), fin.getDate());
    let total = 0;
    while (courant < limite) {
        const jour = courant.getDay();
        const mmjj = `${String(courant.getMonth() + 1).padStart(2, '0')}-${String(courant.getDate()).padStart(2, '0')}`;
        if (jour >= 1 && jour <= 5 && !FERIES_CI.includes(mmjj)) total++;
        courant.setDate(courant.getDate() + 1);
    }
    return total;
}

/**
 * Temps d'attente en jours ouvrés depuis l'entrée dans la file,
 * période de suspension déduite (en cours si pas de date de fin).
 */
export function calculerJoursAttente(
    dateDebut: string | null,
    dateSuspendu: string | null | undefined,
    dateFinSuspension: string | null | undefined,
    aujourdhui: Date,
): number | null {
    const debut = lireDateIso(dateDebut);
    if (!debut) return null;
    let total = joursOuvresEntre(debut, aujourdhui);
    const suspension = lireDateIso(dateSuspendu);
    if (suspension) {
        const finSuspension = lireDateIso(dateFinSuspension) ?? aujourdhui;
        total -= joursOuvresEntre(suspension, finSuspension);
    }
    return Math.max(0, total);
}

/** « AAAA-MM-JJ » → « JJ/MM/AAAA ». */
export function formaterDateCourte(valeur: string | null | undefined): string {
    const date = lireDateIso(valeur);
    if (!date) return '—';
    return date.toLocaleDateString('fr-FR');
}

/** Date du jour au format « AAAA-MM-JJ » attendu par les champs date. */
export function dateIsoDuJour(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
