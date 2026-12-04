/**
 * Dégradés chauds partagés par toutes les icônes lucide (voir app/icones-chaudes.css).
 * Définis une seule fois dans le layout. En unités de l'espace utilisateur (0 → 24),
 * comme la viewBox lucide : les traits droits (largeur ou hauteur nulle) restent visibles.
 * Pas de display:none, sinon certains navigateurs ignorent les dégradés.
 */
const DEGRADES: ReadonlyArray<{ id: string; arrets: ReadonlyArray<string> }> = [
    { id: 'ic-couchant', arrets: ['#ea580c', '#db2777'] },
    { id: 'ic-mangue', arrets: ['#d97706', '#c2410c'] },
    { id: 'ic-orchidee', arrets: ['#db2777', '#a21caf'] },
    { id: 'ic-corail', arrets: ['#e11d48', '#f97316'] },
    { id: 'ic-braise', arrets: ['#b45309', '#e11d48'] },
];

export default function DegradesIcones() {
    return (
        <svg
            aria-hidden="true"
            focusable="false"
            width="0"
            height="0"
            style={{ position: 'absolute', width: 0, height: 0, overflow: 'hidden' }}
        >
            <defs>
                {DEGRADES.map(({ id, arrets }) => (
                    <linearGradient key={id} id={id} gradientUnits="userSpaceOnUse" x1="2" y1="2" x2="22" y2="22">
                        {arrets.map((couleur, i) => (
                            <stop key={couleur} offset={arrets.length === 1 ? 0 : i / (arrets.length - 1)} stopColor={couleur} />
                        ))}
                    </linearGradient>
                ))}
            </defs>
        </svg>
    );
}
