'use client';

import React, { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { Search, LayoutDashboard, Database, LogOut, CreditCard, ShieldCheck, Eye, Users, Clock } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { totalCompteurs, useCompteursAttente } from '@/app/lib/attente-counts';
import type { CompteursAttente } from '@/app/lib/attente-counts';
import { FILES_ATTENTE, trouverFileAttente } from '@/app/lib/attente';
import type { FileAttenteKey } from '@/app/lib/attente';

const ICON_SIZE = 18;

function getInitials(name: string): string {
    const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
    const initials = parts.slice(0, 2).map(p => p[0]).join('');
    return initials || '?';
}

/** Les six files, chacune avec sa pastille nacre et son compteur. */
function SousFiles({ compteurs, fileActive }: { compteurs: CompteursAttente; fileActive: FileAttenteKey | null }) {
    return (
        <div className="nav-subs">
            {FILES_ATTENTE.map(file => {
                const compte = compteurs[file.key];
                const estActive = file.key === fileActive;
                return (
                    <Link
                        key={file.key}
                        href={`/attente?file=${file.key}`}
                        data-file={file.key}
                        className={`nav-sub ${estActive ? 'active' : ''}`}
                        aria-current={estActive ? 'page' : undefined}
                    >
                        <span className="nav-dot" aria-hidden="true" />
                        <span>{file.label}</span>
                        <span
                            className={`nav-sub-count ${compte === 0 ? 'is-zero' : ''}`}
                            aria-label={compte === undefined ? 'chargement' : `${compte} dossier(s)`}
                        >
                            {compte ?? '·'}
                        </span>
                    </Link>
                );
            })}
        </div>
    );
}

/** Lit la file affichée dans l'URL ; isolé pour que la barre latérale reste rendue sans attendre l'URL. */
function SousFilesSelonUrl({ compteurs }: { compteurs: CompteursAttente }) {
    const params = useSearchParams();
    return <SousFiles compteurs={compteurs} fileActive={trouverFileAttente(params.get('file')).key} />;
}

/** Entrée « Dossiers en attente » : total visible en permanence, files détaillées en dessous. */
function MenuAttente({ surPageAttente }: { surPageAttente: boolean }) {
    const compteurs = useCompteursAttente();
    const total = totalCompteurs(compteurs);
    return (
        <>
            <Link
                href="/attente"
                className={`nav-item ${surPageAttente ? 'active' : ''}`}
                aria-current={surPageAttente ? 'page' : undefined}
            >
                <span aria-hidden="true" style={{ display: 'flex' }}><Clock size={ICON_SIZE} /></span>
                <span>Dossiers en attente</span>
                {total !== null && total > 0 && (
                    <span className="nav-count tabular" aria-label={`${total} dossier(s) en attente`}>{total}</span>
                )}
            </Link>
            {surPageAttente ? (
                <Suspense fallback={<SousFiles compteurs={compteurs} fileActive={null} />}>
                    <SousFilesSelonUrl compteurs={compteurs} />
                </Suspense>
            ) : (
                <SousFiles compteurs={compteurs} fileActive={null} />
            )}
        </>
    );
}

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

    const menuItems = [
        { name: 'Tableau de bord', icon: <LayoutDashboard size={ICON_SIZE} />, path: '/dashboard', show: canReadDashboard },
        { name: 'Dossier (saisie et recherche)', icon: <Search size={ICON_SIZE} />, path: '/', show: canReadDossier },
        { name: 'Historique', icon: <Database size={ICON_SIZE} />, path: '/historique', show: canReadHistorique },
        { name: 'Chèques émis', icon: <CreditCard size={ICON_SIZE} />, path: '/cheques', show: canReadCheques },
        { name: 'Partenaires', icon: <Users size={ICON_SIZE} />, path: '/partenaires', show: canReadPartenaires },
        { name: 'Consultation client', icon: <Eye size={ICON_SIZE} />, path: '/consultation', show: canReadConsultation },
    ];

    return (
        <aside className="sidebar" aria-label="Navigation principale">
            <div className="sidebar-brand">
                <div className="sidebar-brand-plate">
                    <Image src="/logo-agl.png" alt="AGL, Africa Global Logistics" width={90} height={56} style={{ objectFit: 'contain' }} priority />
                </div>
                <div className="sidebar-brand-name">
                    Suivi Caution
                    <span className="sidebar-brand-sub">DSM · v2.0</span>
                </div>
            </div>

            <nav style={{ flex: 1 }}>
                <div className="sidebar-section-label">Activité</div>
                {menuItems.filter(i => i.show).map((item) => {
                    const isActive = pathname === item.path;
                    return (
                        <Link
                            key={item.path}
                            href={item.path}
                            className={`nav-item ${isActive ? 'active' : ''}`}
                            aria-current={isActive ? 'page' : undefined}
                        >
                            <span aria-hidden="true" style={{ display: 'flex' }}>{item.icon}</span>
                            <span>{item.name}</span>
                        </Link>
                    );
                })}

                {canReadAttente && (
                    <>
                        <div className="sidebar-section-label">Suivi</div>
                        <MenuAttente surPageAttente={pathname === '/attente'} />
                    </>
                )}

                {isAdmin && (
                    <>
                        <div className="sidebar-section-label">Administration</div>
                        <Link
                            href="/utilisateurs"
                            className={`nav-item ${pathname === '/utilisateurs' ? 'active' : ''}`}
                            aria-current={pathname === '/utilisateurs' ? 'page' : undefined}
                        >
                            <span aria-hidden="true" style={{ display: 'flex' }}><ShieldCheck size={ICON_SIZE} /></span>
                            <span>Droits d&apos;accès</span>
                        </Link>
                    </>
                )}
            </nav>

            <div className="sidebar-user">
                <div className="sidebar-avatar" aria-hidden="true">{getInitials(user.username)}</div>
                <div style={{ minWidth: 0 }}>
                    <div className="sidebar-user-name" title={user.username}>{user.username}</div>
                    <div className="sidebar-user-role">{user.role.toLowerCase()}</div>
                </div>
                <button type="button" onClick={logout} className="sidebar-logout" title="Déconnexion" aria-label="Déconnexion">
                    <LogOut size={ICON_SIZE} aria-hidden="true" />
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
