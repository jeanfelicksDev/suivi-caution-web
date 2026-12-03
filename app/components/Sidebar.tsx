'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Search, LayoutDashboard, Database, LogOut, CreditCard, ShieldCheck, Eye, Users, Clock } from 'lucide-react';
import { useAuth } from './AuthProvider';
import { totalCompteurs, useCompteursAttente } from '@/app/lib/attente-counts';

const ICON_SIZE = 18;

/** Entrée « Dossiers en attente » : le total reste visible sans ouvrir la page. */
function LienAttente({ estActif }: { estActif: boolean }) {
    const total = totalCompteurs(useCompteursAttente());
    return (
        <Link
            href="/attente"
            className={`nav-item ${estActif ? 'active' : ''}`}
            aria-current={estActif ? 'page' : undefined}
        >
            <span aria-hidden="true" style={{ display: 'flex' }}><Clock size={ICON_SIZE} /></span>
            <span style={{ flex: 1 }}>Dossiers en attente</span>
            {total !== null && total > 0 && (
                <span className="nav-count tabular" aria-label={`${total} dossier(s) en attente`}>{total}</span>
            )}
        </Link>
    );
}

function getInitials(name: string): string {
    const parts = name.trim().split(/[\s._-]+/).filter(Boolean);
    const initials = parts.slice(0, 2).map(p => p[0]).join('');
    return initials || '?';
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
                <div className="sidebar-brand-mark">
                    <Image src="/logo-agl.png" alt="AGL" width={32} height={20} style={{ objectFit: 'contain' }} priority />
                </div>
                <div>
                    <div className="sidebar-brand-name">Suivi Caution</div>
                    <div className="sidebar-brand-sub">DSM · v2.0</div>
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
                        <LienAttente estActif={pathname === '/attente'} />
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

            <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 'var(--space-3)' }}>
                <div className="sidebar-user">
                    <div className="sidebar-avatar" aria-hidden="true">{getInitials(user.username)}</div>
                    <div style={{ minWidth: 0 }}>
                        <div className="sidebar-user-name" title={user.username}>{user.username}</div>
                        <div className="sidebar-user-role">{user.role.toLowerCase()}</div>
                    </div>
                </div>
                <button type="button" onClick={logout} className="nav-item" style={{ background: 'transparent', border: 'none', cursor: 'pointer' }}>
                    <LogOut size={ICON_SIZE} aria-hidden="true" />
                    <span>Déconnexion</span>
                </button>
            </div>
        </aside>
    );
};

export default Sidebar;
