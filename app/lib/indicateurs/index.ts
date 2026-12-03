import { calculerEncours, calculerRembourseDuMois, calculerTauxRetenue } from './argent.ts';
import type { Encours, Rembourse, TauxRetenue } from './argent.ts';
import { calculerDelaiArmateurs, calculerDelais, calculerRespectCible } from './delais.ts';
import type { Delais, LigneArmateur, RespectCible } from './delais.ts';
import { fusionnerCheques, filtrerDossiers, filtrerParArmateur, normaliserNumero } from './dossier.ts';
import type { DossierIndicateur, Filtres, LigneChequeAccess, LigneChequeExcel, Retenue } from './dossier.ts';
import { calculerQualite } from './qualite.ts';
import type { Controle } from './qualite.ts';
import { calculerCloturesSansCheque, calculerLitiges, calculerSuspensions } from './risques.ts';
import type { CloturesSansCheque, Litiges, Suspensions } from './risques.ts';
import { calculerPortail } from './portail.ts';
import type { Portail } from './portail.ts';
import { calculerDormants, calculerFlux, calculerPyramide } from './stock.ts';
import type { Dormants, LignePyramide, MoisFlux } from './stock.ts';

export type EntreesIndicateurs = {
    dossiers: readonly DossierIndicateur[];
    detentions: readonly { num_facture_caution: string | null; montant: number; nb: number }[];
    recouvrements: readonly { num_facture_caution: string | null; montant: number }[];
    chequesExcel: readonly LigneChequeExcel[];
    chequesAccess: readonly LigneChequeAccess[];
    visites: readonly { visit_date: string; visit_count: number }[];
    consultations: readonly { num_facture_caution: string; consulted_at: Date | string }[];
};

export type Indicateurs = {
    genereLe: string;
    argent: { encours: Encours; retenue: TauxRetenue; rembourse: Rembourse };
    delais: { delais: Delais; respect: RespectCible; armateurs: LigneArmateur[] };
    stock: { pyramide: LignePyramide[]; dormants: Dormants; flux: MoisFlux[] };
    risques: { litiges: Litiges; suspensions: Suspensions; cloturesSansCheque: CloturesSansCheque };
    portail: Portail;
    qualite: Controle[];
};

function indexerRetenues(entrees: EntreesIndicateurs): Map<string, Retenue> {
    const retenues = new Map<string, Retenue>();
    const lire = (num: string | null) => retenues.get(normaliserNumero(num)) ?? { detentions: 0, nbDetentions: 0, recouvrements: 0 };
    for (const ligne of entrees.detentions) {
        const num = normaliserNumero(ligne.num_facture_caution);
        if (!num) continue;
        const r = lire(num);
        retenues.set(num, { ...r, detentions: r.detentions + ligne.montant, nbDetentions: r.nbDetentions + ligne.nb });
    }
    for (const ligne of entrees.recouvrements) {
        const num = normaliserNumero(ligne.num_facture_caution);
        if (!num) continue;
        const r = lire(num);
        retenues.set(num, { ...r, recouvrements: r.recouvrements + ligne.montant });
    }
    return retenues;
}

/**
 * Calcule les 14 indicateurs. Périmètres :
 * - dossiers filtrés (armateur + période de réception) : la plupart des indicateurs ;
 * - armateur seul : flux sur 12 mois et chèques du mois (fenêtres de temps fixes) ;
 * - toute la base : portail client.
 */
export function calculerIndicateurs(entrees: EntreesIndicateurs, filtres: Filtres, aujourdhui: Date): Indicateurs {
    const retenues = indexerRetenues(entrees);
    const cheques = fusionnerCheques(entrees.chequesExcel, entrees.chequesAccess);
    const dossiers = filtrerDossiers(entrees.dossiers, filtres);
    const dossiersArmateur = filtrerParArmateur(entrees.dossiers, filtres.armateur);

    return {
        genereLe: aujourdhui.toISOString(),
        argent: {
            encours: calculerEncours(dossiers, retenues, aujourdhui),
            retenue: calculerTauxRetenue(dossiers, retenues),
            rembourse: calculerRembourseDuMois(cheques, entrees.dossiers, filtres.armateur, aujourdhui),
        },
        delais: {
            delais: calculerDelais(dossiers),
            respect: calculerRespectCible(dossiers, aujourdhui),
            armateurs: calculerDelaiArmateurs(dossiers, aujourdhui),
        },
        stock: {
            pyramide: calculerPyramide(dossiers, aujourdhui),
            dormants: calculerDormants(dossiers, aujourdhui),
            flux: calculerFlux(dossiersArmateur, aujourdhui),
        },
        risques: {
            litiges: calculerLitiges(dossiers, retenues),
            suspensions: calculerSuspensions(dossiers, aujourdhui),
            cloturesSansCheque: calculerCloturesSansCheque(dossiers, cheques),
        },
        portail: calculerPortail(entrees.visites, entrees.consultations, entrees.dossiers, aujourdhui),
        qualite: calculerQualite(dossiers, retenues, cheques, aujourdhui),
    };
}

export type { DossierIndicateur, Filtres } from './dossier.ts';
