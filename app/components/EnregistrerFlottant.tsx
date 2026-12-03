'use client';

import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import { GripVertical, RefreshCw, Save } from 'lucide-react';
import './EnregistrerFlottant.css';

/** Position mesurée depuis le coin bas-droit de la fenêtre, en pixels. */
type Position = { droite: number; bas: number };

const CLE_STOCKAGE = 'dossier_enregistrer_flottant_position';
/** Au-dessus de la zone des notifications (bas-droite) pour ne pas être masqué après un enregistrement. */
const POSITION_PAR_DEFAUT: Position = { droite: 32, bas: 104 };
const MARGE_ECRAN = 8;
const PAS_CLAVIER = 16;
const PAS_CLAVIER_RAPIDE = 64;

function lirePositionMemorisee(): Position {
    if (typeof window === 'undefined') return POSITION_PAR_DEFAUT;
    try {
        const brut = window.localStorage.getItem(CLE_STOCKAGE);
        const position = brut ? JSON.parse(brut) as Partial<Position> : null;
        return typeof position?.droite === 'number' && typeof position?.bas === 'number'
            ? { droite: position.droite, bas: position.bas }
            : POSITION_PAR_DEFAUT;
    } catch {
        return POSITION_PAR_DEFAUT;
    }
}

function memoriser(position: Position): void {
    try {
        window.localStorage.setItem(CLE_STOCKAGE, JSON.stringify(position));
    } catch {
        // Stockage indisponible (navigation privée) : la position vaut pour la session en cours.
    }
}

/** Garde le bouton entièrement visible dans la fenêtre. */
function borner(position: Position, element: HTMLElement | null): Position {
    const largeur = element?.offsetWidth ?? 0;
    const hauteur = element?.offsetHeight ?? 0;
    const maxDroite = Math.max(MARGE_ECRAN, window.innerWidth - largeur - MARGE_ECRAN);
    const maxBas = Math.max(MARGE_ECRAN, window.innerHeight - hauteur - MARGE_ECRAN);
    return {
        droite: Math.min(Math.max(position.droite, MARGE_ECRAN), maxDroite),
        bas: Math.min(Math.max(position.bas, MARGE_ECRAN), maxBas),
    };
}

type Props = {
    onEnregistrer: () => void;
    estEnCours: boolean;
};

/**
 * Bouton « Enregistrer » flottant et déplaçable. On le déplace par sa poignée
 * (souris, doigt ou flèches du clavier) : glisser ne déclenche jamais un enregistrement.
 * Double-clic ou touche Origine sur la poignée : retour à la position d'origine.
 */
export default function EnregistrerFlottant({ onEnregistrer, estEnCours }: Props) {
    const conteneur = useRef<HTMLDivElement>(null);
    const depart = useRef<{ x: number; y: number; position: Position } | null>(null);
    const [position, setPosition] = useState<Position>(lirePositionMemorisee);
    const [estDeplace, setEstDeplace] = useState(false);

    useEffect(() => {
        const recadrer = () => setPosition(p => borner(p, conteneur.current));
        window.addEventListener('resize', recadrer);
        return () => window.removeEventListener('resize', recadrer);
    }, []);

    const deplacerVers = (suivante: Position) => {
        const bornee = borner(suivante, conteneur.current);
        setPosition(bornee);
        memoriser(bornee);
    };

    const commencer = (e: PointerEvent<HTMLButtonElement>) => {
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        depart.current = { x: e.clientX, y: e.clientY, position };
        setEstDeplace(true);
    };

    const suivre = (e: PointerEvent<HTMLButtonElement>) => {
        if (!depart.current) return;
        const { x, y, position: initiale } = depart.current;
        setPosition(borner({ droite: initiale.droite - (e.clientX - x), bas: initiale.bas - (e.clientY - y) }, conteneur.current));
    };

    const terminer = (e: PointerEvent<HTMLButtonElement>) => {
        if (!depart.current) return;
        const { x, y, position: initiale } = depart.current;
        depart.current = null;
        e.currentTarget.releasePointerCapture(e.pointerId);
        setEstDeplace(false);
        deplacerVers({ droite: initiale.droite - (e.clientX - x), bas: initiale.bas - (e.clientY - y) });
    };

    const deplacerAuClavier = (e: KeyboardEvent<HTMLButtonElement>) => {
        if (e.key === 'Home') {
            e.preventDefault();
            deplacerVers(POSITION_PAR_DEFAUT);
            return;
        }
        const pas = e.shiftKey ? PAS_CLAVIER_RAPIDE : PAS_CLAVIER;
        const decalages: Record<string, [number, number]> = {
            ArrowLeft: [pas, 0], ArrowRight: [-pas, 0], ArrowUp: [0, pas], ArrowDown: [0, -pas],
        };
        const decalage = decalages[e.key];
        if (!decalage) return;
        e.preventDefault();
        deplacerVers({ droite: position.droite + decalage[0], bas: position.bas + decalage[1] });
    };

    return (
        <div
            ref={conteneur}
            className={`enregistrer-flottant ${estDeplace ? 'is-deplace' : ''}`}
            style={{ right: position.droite, bottom: position.bas }}
        >
            <button
                type="button"
                className="enregistrer-flottant-poignee"
                aria-label="Déplacer le bouton Enregistrer (flèches du clavier, Origine pour le replacer)"
                title="Glisser pour déplacer · double-clic pour replacer"
                onPointerDown={commencer}
                onPointerMove={suivre}
                onPointerUp={terminer}
                onPointerCancel={terminer}
                onDoubleClick={() => deplacerVers(POSITION_PAR_DEFAUT)}
                onKeyDown={deplacerAuClavier}
            >
                <GripVertical size={18} aria-hidden="true" />
            </button>
            <button type="button" className="enregistrer-flottant-action" onClick={onEnregistrer} disabled={estEnCours}>
                {estEnCours
                    ? <RefreshCw size={18} className="animate-spin" aria-hidden="true" />
                    : <Save size={18} aria-hidden="true" />}
                {estEnCours ? 'Enregistrement…' : 'Enregistrer'}
            </button>
        </div>
    );
}
