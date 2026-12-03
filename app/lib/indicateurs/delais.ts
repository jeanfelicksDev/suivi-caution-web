import { DELAI_CIBLE_JOURS_OUVRES, MIN_DOSSIERS_ARMATEUR, MOIS_HISTORIQUE, TAILLE_LISTE } from './config.ts';
import { centile, cleMois, derniersMois, joursOuvresHorsSuspension, lireDate, mediane, moyenne, pourcentage } from './dates.ts';
import { estEnAttente } from '../attente-regles.ts';
import { joursOuvresEntre } from '../attente.ts';
import { refDossier } from './dossier.ts';
import type { DossierIndicateur, RefDossier } from './dossier.ts';

export type Distribution = { mediane: number | null; p90: number | null; moyenne: number | null; nb: number };

function distribution(valeurs: number[]): Distribution {
    return { mediane: mediane(valeurs), p90: centile(valeurs, 0.9), moyenne: moyenne(valeurs), nb: valeurs.length };
}

/** Jours ouvrés hors suspension entre la réception et une date de fin, ou null si l'une manque. */
function delaiDepuisReception(d: DossierIndicateur, fin: string | null): number | null {
    const debut = lireDate(d.date_reception);
    const arrivee = lireDate(fin);
    if (!debut || !arrivee || arrivee < debut) return null;
    return joursOuvresHorsSuspension(debut, arrivee, lireDate(d.date_suspendu), lireDate(d.date_fin_suspension));
}

export type Delais = {
    /** Réception → transmission compta : le travail du service. */
    traitement: Distribution;
    /** Réception → chèque : ce que vit le client. */
    client: Distribution;
};

/** 4. Médiane, 90e centile (et moyenne pour mémoire), en jours ouvrés hors suspension. */
export function calculerDelais(dossiers: readonly DossierIndicateur[]): Delais {
    const traitement = dossiers.map(d => delaiDepuisReception(d, d.date_transmission_compta)).filter((v): v is number => v !== null);
    const client = dossiers.map(d => delaiDepuisReception(d, d.date_cheque)).filter((v): v is number => v !== null);
    return { traitement: distribution(traitement), client: distribution(client) };
}

export type RespectCible = {
    cible: number;
    taux: number | null;
    nb: number;
    parMois: { mois: string; taux: number | null; nb: number }[];
    horsDelai: (RefDossier & { jours: number })[];
    nbHorsDelai: number;
};

/** 5. Part des dossiers transmis à la compta dans le délai cible ; suivi sur 12 mois. */
export function calculerRespectCible(dossiers: readonly DossierIndicateur[], aujourdhui: Date): RespectCible {
    const mesures = dossiers.flatMap(d => {
        const jours = delaiDepuisReception(d, d.date_transmission_compta);
        const fin = lireDate(d.date_transmission_compta);
        return jours === null || !fin ? [] : [{ d, jours, mois: cleMois(fin) }];
    });
    const dansDelai = (m: { jours: number }) => m.jours <= DELAI_CIBLE_JOURS_OUVRES;
    const horsDelai = mesures.filter(m => !dansDelai(m)).sort((a, b) => b.jours - a.jours);

    return {
        cible: DELAI_CIBLE_JOURS_OUVRES,
        taux: pourcentage(mesures.filter(dansDelai).length, mesures.length),
        nb: mesures.length,
        parMois: derniersMois(aujourdhui, MOIS_HISTORIQUE).map(mois => {
            const duMois = mesures.filter(m => m.mois === mois);
            return { mois, taux: pourcentage(duMois.filter(dansDelai).length, duMois.length), nb: duMois.length };
        }),
        horsDelai: horsDelai.slice(0, TAILLE_LISTE).map(m => ({ ...refDossier(m.d), jours: m.jours })),
        nbHorsDelai: horsDelai.length,
    };
}

export type LigneArmateur = {
    armateur: string;
    mediane: number | null;
    nb: number;
    enAttente: number;
    plusAncienJours: number | null;
    faibleVolume: boolean;
};

/** 6. Délai transmission → retour ligne par armateur, et ce qui attend encore chez lui. */
export function calculerDelaiArmateurs(dossiers: readonly DossierIndicateur[], aujourdhui: Date): LigneArmateur[] {
    const groupes = new Map<string, { delais: number[]; enAttente: number; plusAncien: number | null }>();
    for (const d of dossiers) {
        const armateur = d.armateur?.trim();
        const transmission = lireDate(d.date_transmission_ligne);
        if (!armateur || !transmission) continue;
        const groupe = groupes.get(armateur) ?? { delais: [], enAttente: 0, plusAncien: null };
        const retour = lireDate(d.date_retour_ligne);
        if (retour && retour >= transmission) groupe.delais.push(joursOuvresEntre(transmission, retour));
        if (estEnAttente(d, 'armateur')) {
            const age = joursOuvresEntre(transmission, aujourdhui);
            groupe.enAttente++;
            groupe.plusAncien = Math.max(groupe.plusAncien ?? 0, age);
        }
        groupes.set(armateur, groupe);
    }

    const lignes = [...groupes.entries()].map(([armateur, g]) => ({
        armateur,
        mediane: mediane(g.delais),
        nb: g.delais.length,
        enAttente: g.enAttente,
        plusAncienJours: g.plusAncien,
        faibleVolume: g.delais.length < MIN_DOSSIERS_ARMATEUR,
    }));
    return lignes.sort((a, b) => Number(a.faibleVolume) - Number(b.faibleVolume) || (b.mediane ?? -1) - (a.mediane ?? -1));
}
