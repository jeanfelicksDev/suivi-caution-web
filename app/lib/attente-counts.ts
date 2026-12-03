'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { FILES_ATTENTE } from './attente';
import type { FileAttenteKey } from './attente';

/**
 * Compteurs des files d'attente, partagés entre la barre latérale et la page /attente :
 * un seul chargement pour tous les composants abonnés, rafraîchi après chaque mise à jour.
 */
export type CompteursAttente = Partial<Record<FileAttenteKey, number>>;

const AUCUN_COMPTEUR: CompteursAttente = {};

let compteurs: CompteursAttente = AUCUN_COMPTEUR;
let chargementEnCours: Promise<void> | null = null;
const abonnes = new Set<() => void>();

function sAbonner(abonne: () => void): () => void {
    abonnes.add(abonne);
    return () => abonnes.delete(abonne);
}

async function compterFile(key: FileAttenteKey): Promise<number> {
    const res = await fetch(`/api/attente?type=${key}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`Compteur ${key} indisponible (${res.status})`);
    const data: { dossiers?: unknown[] } = await res.json();
    return data.dossiers?.length ?? 0;
}

/** Recharge tous les compteurs. Les appels simultanés partagent le même chargement. */
export function rafraichirCompteursAttente(): Promise<void> {
    if (chargementEnCours) return chargementEnCours;
    chargementEnCours = Promise.allSettled(FILES_ATTENTE.map(f => compterFile(f.key)))
        .then(resultats => {
            const suivants: CompteursAttente = { ...compteurs };
            resultats.forEach((resultat, i) => {
                const key = FILES_ATTENTE[i].key;
                if (resultat.status === 'fulfilled') {
                    suivants[key] = resultat.value;
                } else {
                    // Compteur non bloquant : on garde la dernière valeur connue et on trace l'échec.
                    console.warn(resultat.reason);
                }
            });
            compteurs = suivants;
            abonnes.forEach(abonne => abonne());
        })
        .finally(() => { chargementEnCours = null; });
    return chargementEnCours;
}

export function useCompteursAttente(): CompteursAttente {
    const valeur = useSyncExternalStore(sAbonner, () => compteurs, () => AUCUN_COMPTEUR);
    useEffect(() => { void rafraichirCompteursAttente(); }, []);
    return valeur;
}

export function totalCompteurs(valeurs: CompteursAttente): number | null {
    const connus = Object.values(valeurs);
    if (connus.length === 0) return null;
    return connus.reduce((somme, n) => somme + (n ?? 0), 0);
}
