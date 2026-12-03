/**
 * Règles d'appartenance aux files d'attente, partagées par /api/attente
 * et les indicateurs du tableau de bord pour que les deux comptent pareil.
 * Module sans dépendance (importé aussi par les tests node:test).
 */

export type ConfigFile = { dateDebut: string; dateFin: string; label: string; readOnly?: boolean };

/** Type de file → date d'entrée et date de sortie. */
export const TYPES_CONFIG: Record<string, ConfigFile> = {
    reception: { dateDebut: 'date_reception', dateFin: 'date_transmission_ligne', label: 'Traitement Réception' },
    armateur: { dateDebut: 'date_transmission_ligne', dateFin: 'date_retour_ligne', label: 'Chez Armateur' },
    litige: { dateDebut: 'date_mise_litige', dateFin: 'date_fin_litige', label: 'Litige sans détention' },
    detention: { dateDebut: 'date_trans_sce_detention', dateFin: 'date_1er_signature', label: 'Sce Détention' },
    avoir: { dateDebut: 'date_mise_avoir', dateFin: 'date_fin_avoir', label: 'Traitement Avoirs' },
    recouvrement: { dateDebut: 'date_trans_rec', dateFin: 'date_ret_rec', label: 'Sce Recouvrement' },
    suspension: { dateDebut: 'date_suspendu', dateFin: 'date_fin_suspension', label: 'Remboursement suspendue' },
    signature1: { dateDebut: 'date_1er_signature', dateFin: 'date_retour_1er_signature', label: '1ère Signature' },
    signature2: { dateDebut: 'date_2e_signature', dateFin: 'date_retour_2e_signature', label: '2ème Signature' },
    caisse: { dateDebut: 'date_piece_caisse', dateFin: 'date_transmission_compta', label: 'Pièce de Caisse' },
    compta: { dateDebut: 'date_transmission_compta', dateFin: 'date_cheque', label: 'Traitement Compta' },
    cheque: { dateDebut: 'date_cheque', dateFin: 'date_cloture', label: 'Chèque émis' },
    cloture_manuel: { dateDebut: 'date_cloture', dateFin: '__none__', label: 'Clôturé sans chèque', readOnly: true },
};

/** Ordre logique du workflow : une date postérieure remplie signifie que le dossier a avancé. */
export const WORKFLOW_SEQUENCE = [
    'date_reception',
    'date_transmission_ligne',
    'date_retour_ligne',
    'date_bad',
    'date_sortie',
    'date_retour',
    'date_mise_litige',
    'date_fin_litige',
    'date_trans_sce_detention',
    'date_mise_avoir',
    'date_fin_avoir',
    'date_trans_rec',
    'date_ret_rec',
    'date_suspendu',
    'date_fin_suspension',
    'date_1er_signature',
    'date_retour_1er_signature',
    'date_2e_signature',
    'date_retour_2e_signature',
    'date_piece_caisse',
    'date_transmission_compta',
    'date_retour_compta',
    'date_cheque',
    'date_cloture',
] as const;

/**
 * Champs date réellement chargés par /api/attente. Seuls eux comptent pour décider
 * qu'un dossier « a avancé » : les indicateurs, qui chargent tous les champs,
 * obtiennent ainsi exactement les mêmes files que la page.
 */
export const CHAMPS_DATE_ATTENTE: ReadonlySet<string> = new Set([
    'date_transmission_ligne', 'date_retour_ligne',
    'date_mise_litige', 'date_fin_litige',
    'date_trans_sce_detention',
    'date_mise_avoir', 'date_fin_avoir',
    'date_trans_rec', 'date_ret_rec',
    'date_suspendu', 'date_fin_suspension',
    'date_1er_signature', 'date_retour_1er_signature',
    'date_2e_signature', 'date_retour_2e_signature',
    'date_piece_caisse', 'date_transmission_compta',
    'date_cheque', 'date_cloture',
]);

type DossierChamps = Record<string, unknown>;

function estRempli(valeur: unknown): boolean {
    return typeof valeur === 'string' ? valeur.trim() !== '' : valeur != null;
}

/** Dossier clôturé manuellement (date de clôture) sans chèque émis. */
export function estClotureManuelle(d: DossierChamps): boolean {
    return estRempli(d.date_cloture) && !estRempli(d.date_cheque);
}

/**
 * Le dossier attend-il dans cette file ? Date d'entrée remplie, date de sortie vide,
 * et aucune étape postérieure entamée (le dossier n'a pas pris une autre branche).
 */
export function estEnAttente(d: DossierChamps, type: string): boolean {
    const config = TYPES_CONFIG[type];
    if (!config) return false;
    if (config.readOnly) return estClotureManuelle(d);

    if (!estRempli(d[config.dateDebut]) || estRempli(d[config.dateFin])) return false;

    const debutIndex = WORKFLOW_SEQUENCE.indexOf(config.dateDebut as typeof WORKFLOW_SEQUENCE[number]);
    if (debutIndex === -1) return true;
    return !WORKFLOW_SEQUENCE.slice(debutIndex + 1)
        .some(champ => CHAMPS_DATE_ATTENTE.has(champ) && estRempli(d[champ]));
}
