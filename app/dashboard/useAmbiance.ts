'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Ambiance de couleurs du tableau de bord (voir les variables --dv-* de dashboard.css). */
export type Ambiance = 'chaude' | 'sobre';

const CLE_STOCKAGE = 'dv-ambiance';
const EVENEMENT = 'dv-ambiance-change';
const PAR_DEFAUT: Ambiance = 'chaude';

function lire(): Ambiance {
    try {
        return window.localStorage.getItem(CLE_STOCKAGE) === 'sobre' ? 'sobre' : 'chaude';
    } catch {
        return PAR_DEFAUT; // stockage indisponible (navigation privée stricte…)
    }
}

/** Suit les changements faits dans cet onglet (événement maison) et dans les autres (storage). */
function abonner(rappel: () => void): () => void {
    window.addEventListener('storage', rappel);
    window.addEventListener(EVENEMENT, rappel);
    return () => {
        window.removeEventListener('storage', rappel);
        window.removeEventListener(EVENEMENT, rappel);
    };
}

/** Ambiance choisie, mémorisée dans le navigateur ; « chaude » au rendu serveur. */
export function useAmbiance(): [Ambiance, (ambiance: Ambiance) => void] {
    const ambiance = useSyncExternalStore(abonner, lire, () => PAR_DEFAUT);
    const changer = useCallback((nouvelle: Ambiance) => {
        try {
            window.localStorage.setItem(CLE_STOCKAGE, nouvelle);
        } catch {
            // Stockage refusé : le choix ne survivra pas au rechargement, rien d'autre à faire.
        }
        window.dispatchEvent(new Event(EVENEMENT));
    }, []);
    return [ambiance, changer];
}
