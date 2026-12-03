'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/app/components/AuthProvider';
import type { Indicateurs } from '@/app/lib/indicateurs/index.ts';

export type FiltresTableau = { armateur: string; startDate: string; endDate: string };

export type EtatIndicateurs =
    | { statut: 'chargement'; donnees: null }
    | { statut: 'pret'; donnees: Indicateurs }
    | { statut: 'erreur'; donnees: null; message: string };

/** Charge les 14 indicateurs pour les filtres appliqués ; recharge à chaque changement de filtre. */
export function useIndicateurs(filtres: FiltresTableau): EtatIndicateurs {
    const { user } = useAuth();
    const [etat, setEtat] = useState<EtatIndicateurs>({ statut: 'chargement', donnees: null });
    const userId = user?.id;

    useEffect(() => {
        if (userId === undefined) return;
        const controleur = new AbortController();
        const params = new URLSearchParams();
        if (filtres.armateur) params.set('armateur', filtres.armateur);
        if (filtres.startDate) params.set('startDate', filtres.startDate);
        if (filtres.endDate) params.set('endDate', filtres.endDate);

        fetch(`/api/dashboard/indicateurs?${params.toString()}`, {
            headers: { 'x-user-id': String(userId) },
            signal: controleur.signal,
            cache: 'no-store',
        })
            .then(async res => {
                if (!res.ok) {
                    const corps: { error?: string } = await res.json().catch(() => ({}));
                    throw new Error(corps.error ?? `Indicateurs indisponibles (${res.status}).`);
                }
                return res.json() as Promise<Indicateurs>;
            })
            .then(donnees => setEtat({ statut: 'pret', donnees }))
            .catch((erreur: unknown) => {
                if (controleur.signal.aborted) return;
                console.error(erreur);
                const message = erreur instanceof Error ? erreur.message : 'Indicateurs indisponibles.';
                setEtat({ statut: 'erreur', donnees: null, message });
            });
        return () => controleur.abort();
    }, [userId, filtres.armateur, filtres.startDate, filtres.endDate]);

    return etat;
}
