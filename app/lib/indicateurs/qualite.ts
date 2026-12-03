import { TAILLE_EXEMPLES, TOLERANCE_RAPPROCHEMENT } from './config.ts';
import { estRempli, lireDate } from './dates.ts';
import {
    AUCUNE_RETENUE, CHAMPS_DATE, LIBELLES_CHAMPS, chequeDuDossier, estClos, montantRetenu, normaliserNumero,
} from './dossier.ts';
import type { ChampDate, Cheque, DossierIndicateur, Retenue } from './dossier.ts';
import { formatNumber } from '../format.ts';

export type Anomalie = { num: string; detail: string };
export type Controle = { code: string; libelle: string; description: string; nb: number; exemples: Anomalie[] };

/** Couples (avant, après) qui doivent respecter l'ordre chronologique. */
const COUPLES_ORDONNES: [ChampDate, ChampDate][] = [
    ['date_reception', 'date_transmission_ligne'],
    ['date_transmission_ligne', 'date_retour_ligne'],
    ['date_mise_litige', 'date_fin_litige'],
    ['date_mise_avoir', 'date_fin_avoir'],
    ['date_trans_rec', 'date_ret_rec'],
    ['date_suspendu', 'date_fin_suspension'],
    ['date_1er_signature', 'date_retour_1er_signature'],
    ['date_2e_signature', 'date_retour_2e_signature'],
    ['date_reception', 'date_transmission_compta'],
    ['date_reception', 'date_cheque'],
];

function fmtDate(date: Date): string {
    return date.toLocaleDateString('fr-FR');
}

function numero(d: DossierIndicateur): string {
    return d.num_facture_caution ?? `#${d.id}`;
}

/** Construit un contrôle à partir d'une fonction qui renvoie le détail de l'anomalie, ou null. */
function controler(
    dossiers: readonly DossierIndicateur[],
    entete: Omit<Controle, 'nb' | 'exemples'>,
    detecter: (d: DossierIndicateur) => string | null,
): Controle {
    const anomalies = dossiers.flatMap(d => {
        const detail = detecter(d);
        return detail ? [{ num: numero(d), detail }] : [];
    });
    return { ...entete, nb: anomalies.length, exemples: anomalies.slice(0, TAILLE_EXEMPLES) };
}

/** 14. Contrôles de cohérence : chaque anomalie fausse un ou plusieurs indicateurs. */
export function calculerQualite(
    dossiers: readonly DossierIndicateur[],
    retenues: ReadonlyMap<string, Retenue>,
    cheques: ReadonlyMap<string, Cheque>,
    aujourdhui: Date,
): Controle[] {
    const retenueDe = (d: DossierIndicateur) => retenues.get(normaliserNumero(d.num_facture_caution)) ?? AUCUNE_RETENUE;

    const ordre = controler(dossiers, {
        code: 'ordre', libelle: 'Dates dans le désordre',
        description: "Une date de fin ou de retour précède la date de départ de l'étape.",
    }, d => {
        for (const [avant, apres] of COUPLES_ORDONNES) {
            const a = lireDate(d[avant]);
            const b = lireDate(d[apres]);
            if (a && b && b < a) return `${LIBELLES_CHAMPS[apres]} (${fmtDate(b)}) avant ${LIBELLES_CHAMPS[avant].toLowerCase()} (${fmtDate(a)})`;
        }
        return null;
    });

    const futur = controler(dossiers, {
        code: 'futur', libelle: 'Dates dans le futur', description: "Une date d'étape est postérieure à aujourd'hui.",
    }, d => {
        const champ = CHAMPS_DATE.find(c => { const date = lireDate(d[c]); return date !== null && date > aujourdhui; });
        return champ ? `${LIBELLES_CHAMPS[champ]} au ${fmtDate(lireDate(d[champ])!)}` : null;
    });

    const manquants = controler(dossiers, {
        code: 'manquants', libelle: 'Informations manquantes', description: 'Armateur, montant ou date de réception absent.',
    }, d => {
        const absents = [
            !d.armateur?.trim() && 'armateur',
            !(d.montant_caution && d.montant_caution > 0) && 'montant',
            !estRempli(d.date_reception) && 'date de réception',
        ].filter(Boolean);
        return absents.length > 0 ? `Sans ${absents.join(', ')}` : null;
    });

    const occurrences = new Map<string, number>();
    for (const d of dossiers) {
        const num = normaliserNumero(d.num_facture_caution);
        if (num) occurrences.set(num, (occurrences.get(num) ?? 0) + 1);
    }
    const doublonsVus = new Set<string>();
    const doublons = controler(dossiers, {
        code: 'doublons', libelle: 'Numéros en double', description: 'Le même numéro de facture est saisi sur plusieurs dossiers.',
    }, d => {
        const num = normaliserNumero(d.num_facture_caution);
        const n = occurrences.get(num) ?? 0;
        if (n < 2 || doublonsVus.has(num)) return null;
        doublonsVus.add(num);
        return `${n} dossiers`;
    });

    const retenueExcessive = controler(dossiers, {
        code: 'retenue', libelle: 'Retenue supérieure à la caution', description: 'Détentions et recouvrements dépassent le montant de la caution.',
    }, d => {
        const retenu = montantRetenu(retenueDe(d));
        const caution = d.montant_caution ?? 0;
        return caution > 0 && retenu > caution ? `Retenu ${formatNumber(retenu)} pour ${formatNumber(caution)} FCFA` : null;
    });

    const rapprochement = controler(dossiers, {
        code: 'rapprochement', libelle: 'Écart de rapprochement',
        description: 'Le montant du chèque diffère de la caution moins les retenues.',
    }, d => {
        const cheque = chequeDuDossier(d, cheques);
        if (!cheque || cheque.montant == null || !d.montant_caution) return null;
        const attendu = d.montant_caution - montantRetenu(retenueDe(d));
        return Math.abs(cheque.montant - attendu) > TOLERANCE_RAPPROCHEMENT
            ? `Chèque ${formatNumber(cheque.montant)}, attendu ${formatNumber(attendu)} FCFA`
            : null;
    });

    const chequeNonReporte = controler(dossiers, {
        code: 'cheque', libelle: 'Chèque non reporté', description: 'Un chèque figure dans les listes importées mais le dossier est encore ouvert.',
    }, d => {
        const cheque = chequeDuDossier(d, cheques);
        return cheque && !estClos(d) ? `Chèque du ${cheque.date ? fmtDate(cheque.date) : 'date inconnue'}` : null;
    });

    return [rapprochement, chequeNonReporte, ordre, futur, retenueExcessive, doublons, manquants];
}
