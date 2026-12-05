'use client';

import { Suspense } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertTriangle, Calculator, FileCheck, PenLine, PenSquare, Ship } from 'lucide-react';
import { useAuth } from '@/app/components/AuthProvider';
import { FILES_ATTENTE, trouverFileAttente } from '@/app/lib/attente';
import type { FileAttenteKey } from '@/app/lib/attente';
import { useCompteursAttente } from '@/app/lib/attente-counts';
import ListeAttente from './ListeAttente';
import { useHauteurEnVariable } from './useHauteurEnVariable';
import './attente.css';

const ICONES: Record<FileAttenteKey, ReactNode> = {
    armateur: <Ship size={16} />,
    detention: <AlertTriangle size={16} />,
    avoir: <FileCheck size={16} />,
    recouvrement: <Calculator size={16} />,
    signature1: <PenLine size={16} />,
    signature2: <PenSquare size={16} />,
};

function PageAttente() {
    const { user } = useAuth();
    const params = useSearchParams();
    const compteurs = useCompteursAttente();
    const fileActive = trouverFileAttente(params.get('file'));
    const refZoneFigee = useHauteurEnVariable('--attente-fige');

    if (!user) return null;

    const perms = Array.isArray(user.permissions) ? user.permissions : [];
    const estAutorise = user.role === 'ADMIN' || perms.includes('ATTENTE');
    if (!estAutorise) {
        return (
            <div className="container">
                <div className="card">Vous n&apos;avez pas accès aux dossiers en attente.</div>
            </div>
        );
    }

    return (
        <div className="container">
            {/* Titre et files restent figés au défilement */}
            <div className="attente-fige" ref={refZoneFigee}>
                <header className="page-header">
                    <div>
                        <h1 className="page-title">Dossiers en attente</h1>
                        <p className="page-subtitle">
                            Dossiers transmis à un service dont le retour n&apos;est pas encore saisi. Les plus anciens apparaissent en premier.
                        </p>
                    </div>
                </header>

                <nav className="attente-onglets" aria-label="Files d'attente">
                    {FILES_ATTENTE.map(file => {
                        const estActive = file.key === fileActive.key;
                        const compte = compteurs[file.key];
                        const classes = ['attente-onglet', estActive ? 'is-active' : '', compte === 0 ? 'is-empty' : '']
                            .filter(Boolean).join(' ');
                        return (
                            <Link
                                key={file.key}
                                href={`/attente?file=${file.key}`}
                                replace
                                scroll={false}
                                data-file={file.key}
                                className={classes}
                                aria-current={estActive ? 'page' : undefined}
                            >
                                <span className="attente-onglet-tete">
                                    <span className="attente-onglet-chip" aria-hidden="true">{ICONES[file.key]}</span>
                                    {file.label}
                                </span>
                                <span className="attente-onglet-compte tabular" aria-label={compte === undefined ? 'chargement' : `${compte} dossier(s)`}>
                                    {compte ?? '·'}
                                </span>
                            </Link>
                        );
                    })}
                </nav>
            </div>

            <ListeAttente key={fileActive.key} file={fileActive} />
        </div>
    );
}

export default function Page() {
    return (
        <Suspense fallback={null}>
            <PageAttente />
        </Suspense>
    );
}
