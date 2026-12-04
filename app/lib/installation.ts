// Règles pures de la proposition d'installation (PWA), testables hors navigateur.

/** Après un « Plus tard », on ne repropose pas l'installation avant ce délai. */
export const DELAI_RAPPEL_MS = 7 * 24 * 60 * 60 * 1000;

/** Clé localStorage où l'on garde la date (ms) du dernier refus. */
export const CLE_REFUS_INSTALLATION = 'installation-refusee-le';

/** Événement relayé par le script de capture une fois l'invitation du navigateur reçue. */
export const EVENEMENT_INSTALLATION_PRETE = 'installation-prete';

/**
 * Script injecté avant l'hydratation (layout.tsx) : Chrome peut émettre
 * `beforeinstallprompt` avant que React soit prêt ; on le met de côté.
 */
export const SCRIPT_CAPTURE_INSTALLATION = `
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window.__invitationInstallation = e;
  window.dispatchEvent(new Event('${EVENEMENT_INSTALLATION_PRETE}'));
});
window.addEventListener('appinstalled', function () { window.__invitationInstallation = null; });
`;

const IOS_UA = /iPad|iPhone|iPod/;

type EtatInstallation = {
    estInstallee: boolean;
    refusLe: number | null;
    maintenant: number;
};

export function doitProposerInstallation({ estInstallee, refusLe, maintenant }: EtatInstallation): boolean {
    if (estInstallee) return false;
    if (refusLe === null || !Number.isFinite(refusLe)) return true;
    return maintenant - refusLe > DELAI_RAPPEL_MS;
}

/**
 * Safari iOS n'émet pas `beforeinstallprompt` : il faut y guider l'utilisateur
 * à la main. Les iPad récents se présentent comme un Mac, d'où le test tactile.
 */
export function estAppareilIos(userAgent: string, pointsTactiles: number): boolean {
    if (IOS_UA.test(userAgent)) return true;
    return userAgent.includes('Macintosh') && pointsTactiles > 1;
}
