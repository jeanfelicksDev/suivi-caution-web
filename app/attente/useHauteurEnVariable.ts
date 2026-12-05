import { useCallback } from 'react';

/**
 * Ref à poser sur un bloc collant : sa hauteur est publiée dans la variable CSS `nom`
 * (sur <html>) et suivie à chaque redimensionnement, pour que les blocs collants
 * placés dessous se calent juste en dessous. La variable est retirée au démontage.
 */
export function useHauteurEnVariable(nom: string) {
    return useCallback((element: HTMLElement | null) => {
        if (!element) return;
        const racine = document.documentElement;
        const publier = () => racine.style.setProperty(nom, `${element.offsetHeight}px`);
        const observateur = new ResizeObserver(publier);
        observateur.observe(element);
        publier();
        return () => {
            observateur.disconnect();
            racine.style.removeProperty(nom);
        };
    }, [nom]);
}
