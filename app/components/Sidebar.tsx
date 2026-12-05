'use client';

import React, { Suspense, useEffect, useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Search, LayoutDashboard, Database, LogOut, CreditCard, ShieldCheck, Eye, Users, Clock, ChevronDown } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { totalCompteurs, useCompteursAttente } from '@/app/lib/attente-counts';
import type { CompteursAttente } from '@/app/lib/attente-counts';
import { FILES_ATTENTE, trouverFileAttente } from '@/app/lib/attente';
import type { FileAttenteKey } from '@/app/lib/attente';
import './Sidebar.css';

const ICON_SIZE = 19;
const ICON_SIZE_HAUT = 16;
const CHEMIN_ATTENTE = '/attente';

/** Une rubrique de navigation : icône (et couleur) dans le rail, icône et nom court dans le menu du haut. */
type Rubrique = { name: string; court: string; couleur: string; icon: (taille: number) => ReactNode; path: string; show: boolean };

function getInitials(name: string): string {
    const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
    const initials = parts.slice(0, 2).map(p => p[0]).join('');
    return initials || '?';
}

/** Icône du rail : le libellé sert d'infobulle (data-libelle) et de nom accessible. */
function LienRail({ rubrique, actif }: { rubrique: Rubrique; actif: boolean }) {
    return (
        <Link href={rubrique.path} className={`rail-lien ${actif ? 'active' : ''}`} data-libelle={rubrique.name}
            style={{ ['--rail-couleur' as string]: rubrique.couleur }}
            aria-label={rubrique.name} aria-current={actif ? 'page' : undefined}>
            <span aria-hidden="true" style={{ display: 'flex' }}>{rubrique.icon(ICON_SIZE)}</span>
        </Link>
    );
}

/** Entrée simple du menu du haut. */
function LienHaut({ rubrique, actif }: { rubrique: Rubrique; actif: boolean }) {
    return (
        <Link href={rubrique.path} className={`topbar-entree ${actif ? 'active' : ''}`} title={rubrique.name}
            aria-current={actif ? 'page' : undefined}>
            <span aria-hidden="true" style={{ display: 'flex' }}>{rubrique.icon(ICON_SIZE_HAUT)}</span>
            <span className="topbar-entree-libelle">{rubrique.court}</span>
        </Link>
    );
}

/** Ferme le panneau au clic en dehors ou à la touche Échap (rend alors le focus au bouton). */
function useFermetureDeroulant(ouvert: boolean, fermer: () => void) {
    const conteneur = useRef<HTMLDivElement>(null);
    const bouton = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (!ouvert) return;
        const surClic = (e: MouseEvent) => {
            if (!conteneur.current?.contains(e.target as Node)) fermer();
        };
        const surTouche = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            fermer();
            bouton.current?.focus();
        };
        document.addEventListener('mousedown', surClic);
        document.addEventListener('keydown', surTouche);
        return () => {
            document.removeEventListener('mousedown', surClic);
            document.removeEventListener('keydown', surTouche);
        };
    }, [ouvert, fermer]);
    return { conteneur, bouton };
}

/** Entrée « En attente » du menu du haut : un menu déroulant avec toutes les files et leurs compteurs. */
function DeroulantAttente({ rubrique, actif, fileActive }: { rubrique: Rubrique; actif: boolean; fileActive: FileAttenteKey | null }) {
    const compteurs = useCompteursAttente();
    const total = totalCompteurs(compteurs);
    const [ouvert, setOuvert] = useState(false);
    const fermer = React.useCallback(() => setOuvert(false), []);
    const { conteneur, bouton } = useFermetureDeroulant(ouvert, fermer);
    const idPanneau = useId();

    return (
        <div className="topbar-deroulant" ref={conteneur}>
            <button ref={bouton} type="button" className={`topbar-entree ${actif ? 'active' : ''}`} title={rubrique.name}
                aria-expanded={ouvert} aria-controls={idPanneau} onClick={() => setOuvert(o => !o)}>
                <span aria-hidden="true" style={{ display: 'flex' }}>{rubrique.icon(ICON_SIZE_HAUT)}</span>
                <span className="topbar-entree-libelle">{rubrique.court}</span>
                {total !== null && <span className="topbar-compteur topbar-compteur-total" aria-label={`${total} dossier(s)`}>{total}</span>}
                <ChevronDown size={14} aria-hidden="true" className="topbar-chevron" />
            </button>
            {ouvert && (
                <div className="topbar-panneau" id={idPanneau}>
                    <Link href={CHEMIN_ATTENTE} className={`topbar-lien topbar-lien-principal ${actif && !fileActive ? 'active' : ''}`} onClick={fermer}>
                        Toutes les files
                        {total !== null && <span className="topbar-compteur topbar-compteur-total">{total}</span>}
                    </Link>
                    <span className="topbar-panneau-filet" aria-hidden="true" />
                    {FILES_ATTENTE.map(file => (
                        <FileDuMenu key={file.key} cle={file.key} libelle={file.label} compte={compteurs[file.key]}
                            active={actif && file.key === fileActive} onClick={fermer} />
                    ))}
                </div>
            )}
        </div>
    );
}

function FileDuMenu({ cle, libelle, compte, active, onClick }: {
    cle: FileAttenteKey; libelle: string; compte: CompteursAttente[FileAttenteKey]; active: boolean; onClick: () => void;
}) {
    return (
        <Link href={`${CHEMIN_ATTENTE}?file=${cle}`} data-file={cle} className={`topbar-lien ${active ? 'active' : ''}`}
            aria-current={active ? 'page' : undefined} onClick={onClick}>
            <span className="topbar-point" aria-hidden="true" />
            {libelle}
            <span className={`topbar-compteur ${compte === 0 ? 'is-zero' : ''}`}
                aria-label={compte === undefined ? 'chargement' : `${compte} dossier(s)`}>
                {compte ?? '·'}
            </span>
        </Link>
    );
}

/** Lit la file affichée dans l'URL ; isolé dans un Suspense pour que la barre reste rendue sans attendre l'URL. */
function DeroulantAttenteSelonUrl({ rubrique }: { rubrique: Rubrique }) {
    const params = useSearchParams();
    const file = params.get('file');
    return <DeroulantAttente rubrique={rubrique} actif={true} fileActive={file ? trouverFileAttente(file).key : null} />;
}

/** Menu du haut : les mêmes rubriques que le rail, « En attente » en menu déroulant. */
function MenuHaut({ rubriques, pathname }: { rubriques: Rubrique[]; pathname: string }) {
    return (
        <nav className="topbar-menu" aria-label="Menu principal">
            {rubriques.map(r => {
                if (r.path !== CHEMIN_ATTENTE) return <LienHaut key={r.path} rubrique={r} actif={pathname === r.path} />;
                if (pathname !== CHEMIN_ATTENTE) return <DeroulantAttente key={r.path} rubrique={r} actif={false} fileActive={null} />;
                return (
                    <Suspense key={r.path} fallback={<DeroulantAttente rubrique={r} actif={true} fileActive={null} />}>
                        <DeroulantAttenteSelonUrl rubrique={r} />
                    </Suspense>
                );
            })}
        </nav>
    );
}

/**
 * Navigation de l'application : un rail d'icônes flottant à gauche et, en haut, une barre
 * avec la marque, les mêmes rubriques en menu (files d'attente en déroulant) et le profil.
 */
const Sidebar = () => {
    const pathname = usePathname();
    const { user, logout } = useAuth();

    if (!user) return null;

    const isAdmin = user.role === 'ADMIN';
    const perms = Array.isArray(user.permissions) ? user.permissions : [];

    const canReadAttente = isAdmin || perms.includes('ATTENTE');
    const canReadDashboard = isAdmin || perms.includes('DASHBOARD');
    const canReadDossier = isAdmin || perms.includes('DOSSIER_READ') || perms.includes('DOSSIER_WRITE');
    const canReadHistorique = isAdmin || perms.includes('HISTORIQUE_READ') || perms.includes('HISTORIQUE_WRITE');
    const canReadPartenaires = isAdmin || perms.includes('PARTENAIRE_READ') || perms.includes('PARTENAIRE_WRITE');
    const canReadCheques = isAdmin || perms.includes('CHEQUE_READ') || perms.includes('CHEQUE_WRITE');
    // S'il n'a aucune permission (aucune case cochée), il a accès à la consultation client par défaut
    const canReadConsultation = isAdmin || perms.includes('CONSULTATION_CLIENT') || perms.length === 0;

    const toutes: Rubrique[] = [
        { name: 'Tableau de bord', court: 'Tableau de bord', couleur: '#2563eb', icon: t => <LayoutDashboard size={t} />, path: '/dashboard', show: canReadDashboard },
        { name: 'Dossier (saisie et recherche)', court: 'Dossier', couleur: '#0d9488', icon: t => <Search size={t} />, path: '/', show: canReadDossier },
        { name: 'Dossiers en attente', court: 'En attente', couleur: '#d97706', icon: t => <Clock size={t} />, path: CHEMIN_ATTENTE, show: canReadAttente },
        { name: 'Historique', court: 'Historique', couleur: '#7c3aed', icon: t => <Database size={t} />, path: '/historique', show: canReadHistorique },
        { name: 'Chèques émis', court: 'Chèques émis', couleur: '#db2777', icon: t => <CreditCard size={t} />, path: '/cheques', show: canReadCheques },
        { name: 'Partenaires', court: 'Partenaires', couleur: '#16a34a', icon: t => <Users size={t} />, path: '/partenaires', show: canReadPartenaires },
        { name: 'Consultation client', court: 'Consultation', couleur: '#ea580c', icon: t => <Eye size={t} />, path: '/consultation', show: canReadConsultation },
        { name: "Droits d'accès", court: 'Droits', couleur: '#64748b', icon: t => <ShieldCheck size={t} />, path: '/utilisateurs', show: isAdmin },
    ];
    const rubriques = toutes.filter(r => r.show);
    const principales = rubriques.filter(r => r.path !== '/utilisateurs');
    const droits = rubriques.find(r => r.path === '/utilisateurs');

    return (
        <>
            <header className="topbar">
                <Link href="/" className="topbar-marque" aria-label="Suivi Caution, DSM (Direction des Solutions Maritimes), accueil">
                    <span className="topbar-logo" aria-hidden="true">
                        DSM
                        <small>Direction des Solutions Maritimes</small>
                    </span>
                    <span className="topbar-titre">
                        Suivi Caution
                        <span>V3.0</span>
                    </span>
                </Link>

                <MenuHaut rubriques={rubriques} pathname={pathname} />

                <div className="topbar-profil">
                    <div className="topbar-avatar" aria-hidden="true">{getInitials(user.username)}</div>
                    <div style={{ minWidth: 0 }}>
                        <div className="topbar-nom" title={user.username}>{user.username}</div>
                        <div className="topbar-role">{user.role.toLowerCase()}</div>
                    </div>
                    <button type="button" onClick={logout} className="topbar-deconnexion" title="Déconnexion" aria-label="Déconnexion">
                        <LogOut size={16} aria-hidden="true" />
                    </button>
                </div>
            </header>

            <nav className="rail" aria-label="Navigation principale">
                {principales.map(r => <LienRail key={r.path} rubrique={r} actif={pathname === r.path} />)}
                {droits && (
                    <>
                        <span className="rail-separateur" aria-hidden="true" />
                        <LienRail rubrique={droits} actif={pathname === droits.path} />
                    </>
                )}
            </nav>
        </>
    );
};

export default Sidebar;
