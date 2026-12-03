import { MIN_DOSSIERS_ARMATEUR, MIN_DOSSIERS_TRANSITAIRE, TAILLE_CLASSEMENT, TAILLE_LISTE } from './config.ts';
import { estRempli, joursCalendaires, lireDate, moyenne, pourcentage } from './dates.ts';
import { AUCUNE_RETENUE, chequeDuDossier, estClos, estSuspenduEnCours, normaliserNumero, refDossier } from './dossier.ts';
import type { Cheque, DossierIndicateur, RefDossier, Retenue } from './dossier.ts';

export type LigneDetention = { nom: string; montantMoyen: number; taux: number | null; nb: number };
export type Litiges = {
    /** Passage par l'étape litige / service détention : quasi systématique, donné pour information. */
    taux: number | null;
    nbLitiges: number;
    nb: number;
    /** Armateurs classés par détention moyenne par dossier. */
    parArmateur: LigneDetention[];
    /** Frais de détention (DMDT) : courants, ils ne signalent pas un litige mais un retour tardif. */
    detention: { taux: number | null; nbAvecDetention: number; montantMoyen: number | null };
    /** Transitaires classés par détention moyenne par dossier : qui restitue les conteneurs en retard. */
    parTransitaire: LigneDetention[];
};

function estEnLitige(d: DossierIndicateur): boolean {
    return estRempli(d.date_mise_litige) || estRempli(d.date_trans_sce_detention);
}

/** Groupes d'au moins `minimum` dossiers, par nom normalisé. */
function grouper<T>(elements: readonly T[], nom: (e: T) => string | null, minimum: number): [string, T[]][] {
    const groupes = new Map<string, T[]>();
    for (const e of elements) {
        const cle = nom(e)?.trim();
        if (cle) groupes.set(cle, [...(groupes.get(cle) ?? []), e]);
    }
    return [...groupes.entries()].filter(([, g]) => g.length >= minimum);
}

/** Classement par détention moyenne par dossier (frais rapportés à tous les dossiers du groupe). */
function classerDetention(groupes: [string, { detention: number }[]][]): LigneDetention[] {
    return groupes
        .map(([nom, g]) => ({
            nom,
            montantMoyen: Math.round(g.reduce((s, m) => s + m.detention, 0) / g.length),
            taux: pourcentage(g.filter(m => m.detention > 0).length, g.length),
            nb: g.length,
        }))
        .sort((a, b) => b.montantMoyen - a.montantMoyen)
        .slice(0, TAILLE_CLASSEMENT);
}

/** 10. Frais de détention par armateur et par transitaire ; passage par l'étape litige pour information. */
export function calculerLitiges(dossiers: readonly DossierIndicateur[], retenues: ReadonlyMap<string, Retenue>): Litiges {
    const marques = dossiers.map(d => ({
        d,
        detention: (retenues.get(normaliserNumero(d.num_facture_caution)) ?? AUCUNE_RETENUE).detentions,
        litige: estEnLitige(d),
    }));
    const nbLitiges = marques.filter(m => m.litige).length;
    const avecDetention = marques.filter(m => m.detention > 0);

    const parArmateur = classerDetention(grouper(marques, m => m.d.armateur, MIN_DOSSIERS_ARMATEUR));
    const parTransitaire = classerDetention(grouper(marques, m => m.d.transitaire_nom, MIN_DOSSIERS_TRANSITAIRE));

    return {
        taux: pourcentage(nbLitiges, marques.length),
        nbLitiges,
        nb: marques.length,
        parArmateur,
        detention: {
            taux: pourcentage(avecDetention.length, marques.length),
            nbAvecDetention: avecDetention.length,
            montantMoyen: moyenne(avecDetention.map(m => m.detention)),
        },
        parTransitaire,
    };
}

export type SuspensionEnCours = RefDossier & { depuisJours: number; raison: string | null };
export type Suspensions = { nbEnCours: number; enCours: SuspensionEnCours[]; dureeMoyenneTerminees: number | null; nbTerminees: number };

/** 11. Suspensions en cours (dossiers non clos) et durée moyenne des suspensions terminées. */
export function calculerSuspensions(dossiers: readonly DossierIndicateur[], aujourdhui: Date): Suspensions {
    const enCours = dossiers.flatMap(d => {
        const debut = lireDate(d.date_suspendu);
        if (!debut || !estSuspenduEnCours(d) || estClos(d)) return [];
        return [{ ...refDossier(d), depuisJours: joursCalendaires(debut, aujourdhui), raison: d.raison_suspension?.trim() || null }];
    }).sort((a, b) => b.depuisJours - a.depuisJours);

    const durees = dossiers.flatMap(d => {
        const debut = lireDate(d.date_suspendu);
        const fin = lireDate(d.date_fin_suspension);
        return debut && fin && fin >= debut ? [joursCalendaires(debut, fin)] : [];
    });

    return { nbEnCours: enCours.length, enCours: enCours.slice(0, TAILLE_LISTE), dureeMoyenneTerminees: moyenne(durees), nbTerminees: durees.length };
}

export type ClotureSansCheque = RefDossier & { date: string | null };
export type CloturesSansCheque = { part: number | null; nb: number; nbClos: number; liste: ClotureSansCheque[] };

/** 12. Dossiers clos sans aucun chèque (ni sur le dossier, ni dans les listes importées). */
export function calculerCloturesSansCheque(dossiers: readonly DossierIndicateur[], cheques: ReadonlyMap<string, Cheque>): CloturesSansCheque {
    const clos = dossiers.filter(estClos);
    const sansCheque = clos.filter(d =>
        !estRempli(d.date_cheque) && !estRempli(d.num_cheque) && !chequeDuDossier(d, cheques),
    );
    return {
        part: pourcentage(sansCheque.length, clos.length),
        nb: sansCheque.length,
        nbClos: clos.length,
        liste: sansCheque.slice(0, TAILLE_LISTE).map(d => ({ ...refDossier(d), date: d.date_cloture ?? d.dateClotureSansCheque })),
    };
}
