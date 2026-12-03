import { MOIS_HISTORIQUE, SEUIL_DORMANT_JOURS, TAILLE_LISTE, TRANCHES_AGE } from './config.ts';
import { cleMois, derniersMois, finDeMois, joursCalendaires, lireDate } from './dates.ts';
import { CHAMPS_DATE, LIBELLES_CHAMPS, dateDeCloture, estClos, estSuspenduEnCours, refDossier } from './dossier.ts';
import type { ChampDate, DossierIndicateur, RefDossier } from './dossier.ts';
import { estEnAttente, TYPES_CONFIG } from '../attente-regles.ts';
import { calculerJoursAttente, FILES_ATTENTE } from '../attente.ts';
import type { FileAttenteKey } from '../attente.ts';

export type LignePyramide = { file: FileAttenteKey; total: number; tranches: number[] };

function indiceTranche(jours: number): number {
    const indice = TRANCHES_AGE.findIndex(borne => jours <= borne);
    return indice === -1 ? TRANCHES_AGE.length : indice;
}

/**
 * 7. Dossiers en attente par file et par ancienneté (jours ouvrés hors suspension),
 * calculés exactement comme la page « Dossiers en attente ».
 */
export function calculerPyramide(dossiers: readonly DossierIndicateur[], aujourdhui: Date): LignePyramide[] {
    return FILES_ATTENTE.map(file => {
        const tranches = Array<number>(TRANCHES_AGE.length + 1).fill(0);
        const champDebut = TYPES_CONFIG[file.key].dateDebut as ChampDate;
        let total = 0;
        for (const d of dossiers) {
            if (!estEnAttente(d, file.key)) continue;
            total++;
            const jours = calculerJoursAttente(d[champDebut], d.date_suspendu, d.date_fin_suspension, aujourdhui) ?? 0;
            tranches[indiceTranche(jours)]++;
        }
        return { file: file.key, total, tranches };
    });
}

export type Dormant = RefDossier & { joursSansMouvement: number; derniereEtape: string; suspendu: boolean };
export type Dormants = { seuil: number; nb: number; liste: Dormant[] };

/** Dernière date d'étape renseignée d'un dossier, et le libellé de cette étape. */
function dernierMouvement(d: DossierIndicateur): { date: Date; etape: string } | null {
    let dernier: { date: Date; etape: string } | null = null;
    for (const champ of CHAMPS_DATE) {
        const date = lireDate(d[champ]);
        if (date && (!dernier || date > dernier.date)) dernier = { date, etape: LIBELLES_CHAMPS[champ] };
    }
    return dernier;
}

/** 8. Dossiers ouverts dont aucune date d'étape n'a bougé depuis le seuil. */
export function calculerDormants(dossiers: readonly DossierIndicateur[], aujourdhui: Date): Dormants {
    const dormants = dossiers.flatMap(d => {
        if (estClos(d)) return [];
        const mouvement = dernierMouvement(d);
        if (!mouvement) return [];
        const jours = joursCalendaires(mouvement.date, aujourdhui);
        if (jours <= SEUIL_DORMANT_JOURS) return [];
        return [{ ...refDossier(d), joursSansMouvement: jours, derniereEtape: mouvement.etape, suspendu: estSuspenduEnCours(d) }];
    }).sort((a, b) => b.joursSansMouvement - a.joursSansMouvement);

    return { seuil: SEUIL_DORMANT_JOURS, nb: dormants.length, liste: dormants.slice(0, TAILLE_LISTE) };
}

export type MoisFlux = { mois: string; entrees: number; sorties: number; stockFin: number };

/** 9. Entrées (réception) et sorties (chèque ou clôture) par mois, et stock en fin de mois. */
export function calculerFlux(dossiers: readonly DossierIndicateur[], aujourdhui: Date): MoisFlux[] {
    const dates = dossiers.map(d => ({ reception: lireDate(d.date_reception), cloture: dateDeCloture(d) }));
    return derniersMois(aujourdhui, MOIS_HISTORIQUE).map(mois => {
        const fin = finDeMois(mois);
        let entrees = 0, sorties = 0, stockFin = 0;
        for (const { reception, cloture } of dates) {
            if (reception && cleMois(reception) === mois) entrees++;
            if (cloture && cleMois(cloture) === mois) sorties++;
            if (reception && reception <= fin && (!cloture || cloture > fin)) stockFin++;
        }
        return { mois, entrees, sorties, stockFin };
    });
}
