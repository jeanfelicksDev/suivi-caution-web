import { MIN_DOSSIERS_ARMATEUR } from './config.ts';
import { cleMois, lireDate, pourcentage } from './dates.ts';
import {
    AUCUNE_RETENUE, chequeDuDossier, dateDeCloture, estClos, estSuspenduEnCours,
    etapeDuDossier, montantRetenu, normaliserNumero,
} from './dossier.ts';
import type { Cheque, DossierIndicateur, EtapeDossier, Retenue } from './dossier.ts';

type Retenues = ReadonlyMap<string, Retenue>;

function retenueDe(d: DossierIndicateur, retenues: Retenues): Retenue {
    return retenues.get(normaliserNumero(d.num_facture_caution)) ?? AUCUNE_RETENUE;
}

function caution(d: DossierIndicateur): number {
    return d.montant_caution != null && d.montant_caution > 0 ? d.montant_caution : 0;
}

export type Encours = {
    brut: number;
    net: number;
    nbDossiers: number;
    nbSansMontant: number;
    suspendus: { montant: number; nb: number };
    parFile: { file: EtapeDossier; montant: number; nb: number }[];
    /** Encours brut à la fin du mois précédent, pour la variation. */
    finMoisPrecedent: number;
};

/** 1. Ce que l'on doit encore aux clients : cautions des dossiers non clôturés. */
export function calculerEncours(dossiers: readonly DossierIndicateur[], retenues: Retenues, aujourdhui: Date): Encours {
    const ouverts = dossiers.filter(d => !estClos(d));
    const parFile = new Map<EtapeDossier, { montant: number; nb: number }>();
    let brut = 0, net = 0, nbSansMontant = 0;
    const suspendus = { montant: 0, nb: 0 };

    for (const d of ouverts) {
        const montant = caution(d);
        if (montant === 0) nbSansMontant++;
        brut += montant;
        net += Math.max(0, montant - montantRetenu(retenueDe(d, retenues)));
        if (estSuspenduEnCours(d)) { suspendus.montant += montant; suspendus.nb++; }
        const file = etapeDuDossier(d);
        const cumul = parFile.get(file) ?? { montant: 0, nb: 0 };
        parFile.set(file, { montant: cumul.montant + montant, nb: cumul.nb + 1 });
    }

    const finPrecedent = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), 0);
    const finMoisPrecedent = dossiers.reduce((somme, d) => {
        const reception = lireDate(d.date_reception);
        const cloture = dateDeCloture(d);
        const ouvertAlors = reception !== null && reception <= finPrecedent && (cloture === null || cloture > finPrecedent);
        return ouvertAlors ? somme + caution(d) : somme;
    }, 0);

    return {
        brut, net, nbDossiers: ouverts.length, nbSansMontant, suspendus, finMoisPrecedent,
        parFile: [...parFile.entries()].map(([file, v]) => ({ file, ...v })).sort((a, b) => b.montant - a.montant),
    };
}

export type LigneRetenue = { armateur: string; taux: number | null; montantRetenu: number; nb: number; faibleVolume: boolean };
export type TauxRetenue = { taux: number | null; montantRetenu: number; montantCaution: number; nb: number; parArmateur: LigneRetenue[] };

/** 2. Part de la caution conservée, sur les dossiers clôturés (retenue définitive). */
export function calculerTauxRetenue(dossiers: readonly DossierIndicateur[], retenues: Retenues): TauxRetenue {
    const clos = dossiers.filter(d => estClos(d) && caution(d) > 0);
    const parArmateur = new Map<string, { retenu: number; caution: number; nb: number }>();
    let montantRetenuTotal = 0, montantCaution = 0;

    for (const d of clos) {
        const retenu = montantRetenu(retenueDe(d, retenues));
        montantRetenuTotal += retenu;
        montantCaution += caution(d);
        const cle = d.armateur?.trim() || 'Non renseigné';
        const cumul = parArmateur.get(cle) ?? { retenu: 0, caution: 0, nb: 0 };
        parArmateur.set(cle, { retenu: cumul.retenu + retenu, caution: cumul.caution + caution(d), nb: cumul.nb + 1 });
    }

    const lignes = [...parArmateur.entries()].map(([armateur, v]) => ({
        armateur,
        taux: pourcentage(v.retenu, v.caution),
        montantRetenu: v.retenu,
        nb: v.nb,
        faibleVolume: v.nb < MIN_DOSSIERS_ARMATEUR,
    }));
    lignes.sort((a, b) => Number(a.faibleVolume) - Number(b.faibleVolume) || (b.taux ?? 0) - (a.taux ?? 0));

    return { taux: pourcentage(montantRetenuTotal, montantCaution), montantRetenu: montantRetenuTotal, montantCaution, nb: clos.length, parArmateur: lignes };
}

export type Rembourse = { mois: string; montant: number; nb: number; nbSansMontant: number };

/**
 * 3. Chèques datés du mois en cours. Avec un filtre armateur, seuls les chèques
 * rattachés à un dossier de cet armateur comptent.
 */
export function calculerRembourseDuMois(
    cheques: ReadonlyMap<string, Cheque>,
    tousDossiers: readonly DossierIndicateur[],
    armateur: string | null | undefined,
    aujourdhui: Date,
): Rembourse {
    const mois = cleMois(aujourdhui);
    const numerosRetenus = armateur
        ? new Set(tousDossiers.filter(d => d.armateur === armateur && chequeDuDossier(d, cheques)).map(d => chequeDuDossier(d, cheques)!.num))
        : null;

    let montant = 0, nb = 0, nbSansMontant = 0;
    for (const cheque of cheques.values()) {
        if (!cheque.date || cleMois(cheque.date) !== mois) continue;
        if (numerosRetenus && !numerosRetenus.has(cheque.num)) continue;
        nb++;
        if (cheque.montant == null) nbSansMontant++;
        else montant += cheque.montant;
    }
    return { mois, montant, nb, nbSansMontant };
}
