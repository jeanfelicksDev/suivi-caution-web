import { estRempli, lireDate } from './dates.ts';
import { estEnAttente } from '../attente-regles.ts';
import { FILES_ATTENTE } from '../attente.ts';
import type { FileAttenteKey } from '../attente.ts';

/** Champs date d'un dossier, dans l'ordre du parcours. */
export const CHAMPS_DATE = [
    'date_reception', 'date_transmission_ligne', 'date_retour_ligne',
    'date_bad', 'date_sortie', 'date_retour',
    'date_mise_litige', 'date_fin_litige', 'date_trans_sce_detention',
    'date_mise_avoir', 'date_fin_avoir', 'date_trans_rec', 'date_ret_rec',
    'date_suspendu', 'date_fin_suspension',
    'date_1er_signature', 'date_retour_1er_signature', 'date_2e_signature', 'date_retour_2e_signature',
    'date_piece_caisse', 'date_transmission_compta', 'date_retour_compta',
    'date_cheque', 'date_cloture', 'dateClotureSansCheque',
] as const;

export type ChampDate = typeof CHAMPS_DATE[number];

export const LIBELLES_CHAMPS: Record<ChampDate, string> = {
    date_reception: 'Réception',
    date_transmission_ligne: 'Transmission ligne',
    date_retour_ligne: 'Retour ligne',
    date_bad: 'BAD',
    date_sortie: 'Sortie',
    date_retour: 'Retour conteneur',
    date_mise_litige: 'Début litige',
    date_fin_litige: 'Fin litige',
    date_trans_sce_detention: 'Transmission détention',
    date_mise_avoir: 'Début avoir',
    date_fin_avoir: 'Fin avoir',
    date_trans_rec: 'Transmission recouvrement',
    date_ret_rec: 'Retour recouvrement',
    date_suspendu: 'Début suspension',
    date_fin_suspension: 'Fin suspension',
    date_1er_signature: '1ère signature',
    date_retour_1er_signature: 'Retour 1ère signature',
    date_2e_signature: '2ème signature',
    date_retour_2e_signature: 'Retour 2ème signature',
    date_piece_caisse: 'Pièce de caisse',
    date_transmission_compta: 'Transmission compta',
    date_retour_compta: 'Retour compta',
    date_cheque: 'Chèque',
    date_cloture: 'Clôture',
    dateClotureSansCheque: 'Clôture sans chèque',
};

export type DossierIndicateur = Record<ChampDate, string | null> & {
    id: number;
    num_facture_caution: string | null;
    num_avoir: string | null;
    montant_caution: number | null;
    armateur: string | null;
    client_nom: string | null;
    transitaire_nom: string | null;
    raison_suspension: string | null;
    num_cheque: string | null;
    cloture_sans_cheque: boolean | null;
};

/** Retenues d'un dossier : détentions (DMDT) et recouvrements, en FCFA. */
export type Retenue = { detentions: number; nbDetentions: number; recouvrements: number };
export const AUCUNE_RETENUE: Retenue = { detentions: 0, nbDetentions: 0, recouvrements: 0 };

export function montantRetenu(r: Retenue): number {
    return r.detentions + r.recouvrements;
}

/** Chèque rattaché à un numéro de facture (ou d'avoir). */
export type Cheque = { num: string; montant: number | null; date: Date | null };

export type LigneChequeExcel = { id: number; num_facture_caution: string | null; montant: number | null; date_cheque: string | null };
export type LigneChequeAccess = { id: number; num_fact_caution: string | null; montant_cheque: number | null; date_cheque: Date | string | null };

export function normaliserNumero(num: string | null | undefined): string {
    return (num ?? '').trim().toUpperCase();
}

/**
 * Un chèque par numéro, même priorité que la fiche dossier : l'import Excel d'abord
 * (le plus récent), puis l'ancien Access. Un chèque n'est jamais compté deux fois.
 */
export function fusionnerCheques(excel: readonly LigneChequeExcel[], access: readonly LigneChequeAccess[]): Map<string, Cheque> {
    const cheques = new Map<string, Cheque>();
    const parIdDecroissant = <T extends { id: number }>(lignes: readonly T[]) => [...lignes].sort((a, b) => b.id - a.id);
    for (const ligne of parIdDecroissant(excel)) {
        const num = normaliserNumero(ligne.num_facture_caution);
        if (num && !cheques.has(num)) cheques.set(num, { num, montant: ligne.montant, date: lireDate(ligne.date_cheque) });
    }
    for (const ligne of parIdDecroissant(access)) {
        const num = normaliserNumero(ligne.num_fact_caution);
        if (num && !cheques.has(num)) cheques.set(num, { num, montant: ligne.montant_cheque, date: lireDate(ligne.date_cheque) });
    }
    return cheques;
}

/** Chèque du dossier, cherché sur le n° de facture puis sur le n° d'avoir (comme la fiche dossier). */
export function chequeDuDossier(d: DossierIndicateur, cheques: ReadonlyMap<string, Cheque>): Cheque | undefined {
    return cheques.get(normaliserNumero(d.num_facture_caution)) ?? cheques.get(normaliserNumero(d.num_avoir));
}

/** Clos = chèque émis ou clôture (avec ou sans chèque) saisi sur le dossier. */
export function estClos(d: DossierIndicateur): boolean {
    return estRempli(d.date_cheque) || estRempli(d.num_cheque) || estRempli(d.date_cloture) || d.cloture_sans_cheque === true;
}

export function dateDeCloture(d: DossierIndicateur): Date | null {
    return lireDate(d.date_cheque) ?? lireDate(d.date_cloture) ?? lireDate(d.dateClotureSansCheque);
}

export function estSuspenduEnCours(d: DossierIndicateur): boolean {
    return estRempli(d.date_suspendu) && !estRempli(d.date_fin_suspension);
}

/** File d'attente où se trouve le dossier, ou null s'il est à une autre étape. */
export function fileDuDossier(d: DossierIndicateur): FileAttenteKey | null {
    return FILES_ATTENTE.find(f => estEnAttente(d, f.key))?.key ?? null;
}

/**
 * Étapes hors des six files, pour détailler où se trouve un dossier ouvert.
 * `couleur` est la valeur data-file utilisée à l'écran (nuances du bleu AGL).
 */
export const AUTRES_ETAPES = [
    { cle: 'reception', libelle: 'Reçus, pas encore transmis', couleur: 'neutre' },
    { cle: 'litige', libelle: 'Litige sans détention', couleur: 'neutre-clair' },
    { cle: 'suspension', libelle: 'Suspendus', couleur: 'neutre-clair' },
    { cle: 'caisse', libelle: 'Pièce de caisse', couleur: 'neutre-fonce' },
    { cle: 'compta', libelle: 'Traitement compta', couleur: 'neutre-fonce' },
] as const;

export type EtapeDossier = FileAttenteKey | typeof AUTRES_ETAPES[number]['cle'] | 'autre';

/** Étape d'un dossier ouvert : sa file d'attente, sinon l'étape du parcours où il se trouve. */
export function etapeDuDossier(d: DossierIndicateur): EtapeDossier {
    return fileDuDossier(d) ?? AUTRES_ETAPES.find(e => estEnAttente(d, e.cle))?.cle ?? 'autre';
}

/** Libellé et couleur d'une étape, pour l'affichage. */
export function presentationEtape(etape: EtapeDossier): { libelle: string; couleur: string } {
    const file = FILES_ATTENTE.find(f => f.key === etape);
    if (file) return { libelle: file.label, couleur: file.key };
    const autre = AUTRES_ETAPES.find(e => e.cle === etape);
    return autre ? { libelle: autre.libelle, couleur: autre.couleur } : { libelle: 'Autres situations', couleur: 'neutre-clair' };
}

export type Filtres = { armateur?: string | null; debut?: string | null; fin?: string | null };

export function filtrerParArmateur(dossiers: readonly DossierIndicateur[], armateur?: string | null): DossierIndicateur[] {
    return armateur ? dossiers.filter(d => d.armateur === armateur) : [...dossiers];
}

/** Filtre armateur + période de réception (bornes incluses), comme le tableau de bord actuel. */
export function filtrerDossiers(dossiers: readonly DossierIndicateur[], filtres: Filtres): DossierIndicateur[] {
    const debut = lireDate(filtres.debut);
    const fin = lireDate(filtres.fin);
    return filtrerParArmateur(dossiers, filtres.armateur).filter(d => {
        if (!debut && !fin) return true;
        const reception = lireDate(d.date_reception);
        if (!reception) return false;
        return (!debut || reception >= debut) && (!fin || reception <= fin);
    });
}

/** Référence courte d'un dossier pour les listes : numéro et lien vers sa fiche. */
export type RefDossier = { num: string; armateur: string | null; client: string | null };

export function refDossier(d: DossierIndicateur): RefDossier {
    return { num: d.num_facture_caution ?? `#${d.id}`, armateur: d.armateur, client: d.client_nom };
}
