'use client';

import { useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { formatNumber } from '@/app/lib/format';

/** Montant en FCFA lisible ; « — » si inconnu. */
export function fcfa(valeur: number | null | undefined): string {
    return valeur == null ? '—' : `${formatNumber(Math.round(valeur))} FCFA`;
}

export function nombre(valeur: number | null | undefined): string {
    return valeur == null ? '—' : formatNumber(valeur);
}

export function jours(valeur: number | null | undefined): string {
    return valeur == null ? '—' : `${formatNumber(valeur)} j`;
}

export function pourcent(valeur: number | null | undefined): string {
    return valeur == null ? '—' : `${valeur} %`;
}

const FORMAT_MOIS = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: '2-digit' });

/** « 2026-11 » → « nov. 26 ». */
export function moisCourt(cle: string): string {
    const [annee, mois] = cle.split('-').map(Number);
    return FORMAT_MOIS.format(new Date(annee, mois - 1, 1));
}

export function lienDossier(num: string): string {
    return `/?facture=${encodeURIComponent(num)}`;
}

/** Section du tableau de bord, ancrée pour la barre de navigation. */
export function Section({ id, titre, intro, children }: { id: string; titre: string; intro: string; children: ReactNode }) {
    return (
        <section id={id} className="dash-section" aria-labelledby={`${id}-titre`}>
            <header className="dash-section-entete">
                <h2 id={`${id}-titre`} className="dash-section-titre">{titre}</h2>
                <p className="dash-section-intro">{intro}</p>
            </header>
            {children}
        </section>
    );
}

/** Bloc d'indicateur : titre, contenu, et une note de lecture en pied. */
export function Bloc({ titre, note, children, className = '' }: { titre: string; note?: ReactNode; children: ReactNode; className?: string }) {
    return (
        <div className={`card dash-bloc ${className}`.trim()}>
            <h3 className="dash-bloc-titre">{titre}</h3>
            {children}
            {note && <p className="dash-note">{note}</p>}
        </div>
    );
}

/** Chiffre principal d'un bloc, avec unité et ligne de contexte. */
export function Chiffre({ valeur, unite, contexte, ton }: { valeur: string; unite?: string; contexte?: ReactNode; ton?: 'alerte' | 'bon' }) {
    return (
        <div className="dash-chiffre">
            <span className={`dash-chiffre-valeur tabular ${ton ? `is-${ton}` : ''}`.trim()}>
                {valeur}
                {unite && <span className="dash-chiffre-unite">{unite}</span>}
            </span>
            {contexte && <span className="dash-chiffre-contexte">{contexte}</span>}
        </div>
    );
}

export type LigneClassement = { cle: string; libelle: string; valeur: number | null; affichage: string; detail?: string; attenue?: boolean };

/** Classement en barres horizontales, à l'échelle de la plus grande valeur. */
export function Classement({ lignes, file = 'neutre', vide }: { lignes: LigneClassement[]; file?: string; vide: string }) {
    if (lignes.length === 0) return <p className="dash-vide">{vide}</p>;
    const max = Math.max(1, ...lignes.map(l => l.valeur ?? 0));
    return (
        <ol className="dash-classement" data-file={file}>
            {lignes.map(l => (
                <li key={l.cle} className={l.attenue ? 'is-attenue' : undefined}>
                    <span className="dash-classement-libelle" title={l.libelle}>{l.libelle}</span>
                    <span className="dash-classement-piste" aria-hidden="true">
                        <span style={{ width: `${((l.valeur ?? 0) / max) * 100}%` }} />
                    </span>
                    <span className="dash-classement-valeur tabular">{l.affichage}</span>
                    {l.detail && <span className="dash-classement-detail">{l.detail}</span>}
                </li>
            ))}
        </ol>
    );
}

export type LigneDossier = { num: string; colonnes: ReactNode[] };

/** Liste de dossiers dépliable : les premiers visibles, le reste à la demande. */
export function ListeDossiers({ entetes, lignes, total, visibles = 5, vide }: {
    entetes: string[];
    lignes: LigneDossier[];
    total?: number;
    visibles?: number;
    vide: string;
}) {
    const [estDeplie, setEstDeplie] = useState(false);
    if (lignes.length === 0) return <p className="dash-vide">{vide}</p>;
    const affichees = estDeplie ? lignes : lignes.slice(0, visibles);
    const reste = (total ?? lignes.length) - affichees.length;

    return (
        <div className="dash-liste">
            <table className="data-table">
                <thead>
                    <tr>
                        <th scope="col">N° facture</th>
                        {entetes.map(e => <th key={e} scope="col">{e}</th>)}
                    </tr>
                </thead>
                <tbody>
                    {affichees.map((ligne, i) => (
                        <tr key={`${ligne.num}-${i}`}>
                            <td className="dash-liste-num">
                                <Link href={lienDossier(ligne.num)}>{ligne.num}</Link>
                            </td>
                            {ligne.colonnes.map((c, j) => <td key={j}>{c}</td>)}
                        </tr>
                    ))}
                </tbody>
            </table>
            {lignes.length > visibles && (
                <button type="button" className="btn btn-ghost btn-sm dash-liste-plus" onClick={() => setEstDeplie(v => !v)} aria-expanded={estDeplie}>
                    <ChevronDown size={14} aria-hidden="true" style={{ transform: estDeplie ? 'rotate(180deg)' : undefined }} />
                    {estDeplie ? 'Réduire' : `Afficher ${lignes.length - visibles} de plus`}
                </button>
            )}
            {estDeplie && reste > 0 && (
                <p className="dash-note">{nombre(reste)} autres dossiers non listés ; les plus importants sont affichés en premier.</p>
            )}
        </div>
    );
}

/** Petit histogramme en colonnes (12 mois, 30 jours…), valeur au survol. */
export function Colonnes({ points, file = 'neutre', format, pasEtiquette = 1 }: {
    points: { cle: string; libelle: string; valeur: number | null }[];
    file?: string;
    format: (v: number | null) => string;
    /** N'affiche qu'une étiquette sur `pasEtiquette` (la dernière toujours), pour les séries longues. */
    pasEtiquette?: number;
}) {
    const max = Math.max(1, ...points.map(p => p.valeur ?? 0));
    return (
        <div className="dash-colonnes" data-file={file} role="img"
            aria-label={points.map(p => `${p.libelle} : ${format(p.valeur)}`).join(', ')}>
            {points.map((p, i) => {
                const etiquetteVisible = i % pasEtiquette === 0 || i === points.length - 1;
                return (
                    <span key={p.cle} className="dash-colonne" title={`${p.libelle} : ${format(p.valeur)}`}>
                        <span className="dash-colonne-barre" style={{ height: `${((p.valeur ?? 0) / max) * 100}%` }} />
                        <span className="dash-colonne-libelle">{etiquetteVisible ? p.libelle : ' '}</span>
                    </span>
                );
            })}
        </div>
    );
}
