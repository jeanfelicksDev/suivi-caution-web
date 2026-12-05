'use client';

import { useState, useSyncExternalStore } from 'react';
import { Download, Share, SquarePlus, X } from 'lucide-react';
import {
    CLE_REFUS_INSTALLATION,
    EVENEMENT_INSTALLATION_PRETE,
    doitProposerInstallation,
    estAppareilIos,
} from '@/app/lib/installation';
import './InstallationApp.css';

/** Événement Chromium (Chrome, Edge, Android) non typé par le DOM standard. */
type EvenementInstallation = Event & {
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

declare global {
    interface Window {
        __invitationInstallation?: EvenementInstallation | null;
    }
}

type Mode = 'bouton' | 'ios';

function estDejaInstallee(): boolean {
    const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
    return iosStandalone || window.matchMedia('(display-mode: standalone)').matches;
}

function lireRefus(): number | null {
    try {
        const brut = localStorage.getItem(CLE_REFUS_INSTALLATION);
        return brut === null ? null : Number(brut);
    } catch {
        return null; // stockage bloqué (navigation privée) : on propose quand même
    }
}

function memoriserRefus(): void {
    try {
        localStorage.setItem(CLE_REFUS_INSTALLATION, String(Date.now()));
    } catch {
        // stockage bloqué : la proposition reviendra à la prochaine ouverture
    }
}

// --- Lectures de l'état navigateur pour useSyncExternalStore (null/false côté serveur) ---

function sAbonnerInvitation(notifier: () => void): () => void {
    window.addEventListener(EVENEMENT_INSTALLATION_PRETE, notifier);
    window.addEventListener('appinstalled', notifier);
    return () => {
        window.removeEventListener(EVENEMENT_INSTALLATION_PRETE, notifier);
        window.removeEventListener('appinstalled', notifier);
    };
}

const lireInvitation = () => window.__invitationInstallation ?? null;
const sansAbonnement = () => () => {};
const lirePeutProposer = () =>
    doitProposerInstallation({ estInstallee: estDejaInstallee(), refusLe: lireRefus(), maintenant: Date.now() });
const lireEstIos = () => estAppareilIos(navigator.userAgent, navigator.maxTouchPoints);
const coteServeurNull = () => null;
const coteServeurFaux = () => false;

/**
 * Propose d'installer l'application dès l'ouverture de la page :
 * bouton « Installer » sur Chrome/Edge/Android, mode d'emploi sur iPhone/iPad.
 */
export default function InstallationApp() {
    const invitation = useSyncExternalStore(sAbonnerInvitation, lireInvitation, coteServeurNull);
    const peutProposer = useSyncExternalStore(sansAbonnement, lirePeutProposer, coteServeurFaux);
    const estIos = useSyncExternalStore(sansAbonnement, lireEstIos, coteServeurFaux);
    const [estFermee, setEstFermee] = useState(false);

    const mode: Mode | null = invitation ? 'bouton' : estIos ? 'ios' : null;
    if (estFermee || !peutProposer || mode === null) return null;

    const handleInstaller = async () => {
        await invitation?.prompt();
        const choix = await invitation?.userChoice;
        // Une invitation ne sert qu'une fois ; Chrome en réémettra une plus tard si besoin.
        window.__invitationInstallation = null;
        if (choix?.outcome === 'dismissed') memoriserRefus();
        setEstFermee(true);
    };

    const handlePlusTard = () => {
        memoriserRefus();
        setEstFermee(true);
    };

    return (
        <aside className="installation-app" aria-labelledby="installation-app-titre">
            {/* eslint-disable-next-line @next/next/no-img-element -- icône statique de 48 px, déjà en cache PWA */}
            <img className="installation-app__icone" src="/icon-192x192-v3.png" alt="" width={48} height={48} />
            <div className="installation-app__texte">
                <p id="installation-app-titre" className="installation-app__titre">
                    Installer Suivi Caution
                </p>
                {mode === 'bouton' ? (
                    <p className="installation-app__aide">
                        Lancez-la depuis votre bureau ou votre écran d&apos;accueil, comme une application à part entière.
                    </p>
                ) : (
                    <p className="installation-app__aide">
                        Touchez <Share size={15} aria-label="Partager" className="installation-app__picto" />,
                        puis <SquarePlus size={15} aria-hidden="true" className="installation-app__picto" />
                        <strong> Sur l&apos;écran d&apos;accueil</strong>.
                    </p>
                )}
            </div>
            <div className="installation-app__actions">
                {mode === 'bouton' && (
                    <button type="button" className="btn btn-chaud btn-sm" onClick={handleInstaller}>
                        <Download size={16} aria-hidden="true" />
                        Installer
                    </button>
                )}
                <button type="button" className="btn btn-ghost btn-sm" onClick={handlePlusTard}>
                    Plus tard
                </button>
            </div>
            <button
                type="button"
                className="installation-app__fermer"
                onClick={handlePlusTard}
                aria-label="Fermer la proposition d'installation"
            >
                <X size={16} aria-hidden="true" />
            </button>
        </aside>
    );
}
