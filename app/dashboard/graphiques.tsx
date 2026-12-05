'use client';

import { useId } from 'react';
import type { ReactNode } from 'react';

/**
 * Graphiques du tableau de bord : SVG et HTML purs, sans dépendance.
 * Couleurs lues dans les variables CSS de l'ambiance (« chaude » ou « sobre »,
 * voir dashboard.css) : le même graphique change de teintes avec l'ambiance.
 */
export const PALETTE = Array.from({ length: 11 }, (_, i) => `var(--dv-c${i})`);

/** Ancienneté croissante, du plus récent au plus ancien. */
export const COULEURS_ANCIENNETE = ['var(--dv-age-0)', 'var(--dv-age-1)', 'var(--dv-age-2)', 'var(--dv-age-3)'] as const;

/** Identifiant utilisable dans url(#…) : useId peut produire des « : » ou « « ». */
function useIdSvg(prefixe: string): string {
    return `${prefixe}-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

export type Segment = { cle: string; libelle: string; valeur: number; couleur: string; detail?: string };

/** Anneau de répartition, chiffre au centre. */
export function Anneau({ segments, centre, sousCentre }: { segments: Segment[]; centre: string; sousCentre: string }) {
    const R = 70, EPAISSEUR = 24, ESPACE = 2;
    const C = 2 * Math.PI * R;
    const total = segments.reduce((s, x) => s + x.valeur, 0);
    let cumul = 0;
    return (
        <svg viewBox="0 0 200 200" className="dv-anneau" role="img"
            aria-label={segments.map(s => `${s.libelle} : ${s.detail ?? s.valeur}`).join(', ')}>
            <circle cx="100" cy="100" r={R} fill="none" style={{ stroke: 'rgba(var(--dv-ombre), 0.08)' }} strokeWidth={EPAISSEUR} />
            {total > 0 && segments.map(s => {
                const longueur = (s.valeur / total) * C;
                const trait = Math.max(0, longueur - (longueur > ESPACE * 2 ? ESPACE : 0));
                const decalage = -cumul;
                cumul += longueur;
                return (
                    <circle key={s.cle} cx="100" cy="100" r={R} fill="none" style={{ stroke: s.couleur }} strokeWidth={EPAISSEUR}
                        strokeDasharray={`${trait} ${C - trait}`} strokeDashoffset={decalage}
                        transform="rotate(-90 100 100)" className="dv-anneau-part">
                        <title>{`${s.libelle} : ${s.detail ?? s.valeur}`}</title>
                    </circle>
                );
            })}
            <text x="100" y="96" textAnchor="middle" className="dv-anneau-centre">{centre}</text>
            <text x="100" y="118" textAnchor="middle" className="dv-anneau-sous">{sousCentre}</text>
        </svg>
    );
}

/** Jauge circulaire en pourcentage, arc en dégradé de trois teintes de l'ambiance. */
export function Jauge({ pourcentage, libelle }: { pourcentage: number | null; libelle: string }) {
    const id = useIdSvg('jauge');
    const R = 62, C = 2 * Math.PI * R;
    const p = Math.max(0, Math.min(100, pourcentage ?? 0));
    return (
        <svg viewBox="0 0 160 160" className="dv-jauge" role="img" aria-label={`${libelle} : ${pourcentage ?? '—'} %`}>
            <defs>
                <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" style={{ stopColor: 'var(--dv-jauge-a)' }} />
                    <stop offset="0.5" style={{ stopColor: 'var(--dv-jauge-b)' }} />
                    <stop offset="1" style={{ stopColor: 'var(--dv-jauge-c)' }} />
                </linearGradient>
            </defs>
            <circle cx="80" cy="80" r={R} fill="none" style={{ stroke: 'rgba(var(--dv-ombre), 0.1)' }} strokeWidth="16" />
            <circle cx="80" cy="80" r={R} fill="none" stroke={`url(#${id})`} strokeWidth="16" strokeLinecap="round"
                strokeDasharray={`${(p / 100) * C} ${C}`} transform="rotate(-90 80 80)" />
            <text x="80" y="88" textAnchor="middle" className="dv-jauge-valeur">{pourcentage == null ? '—' : `${pourcentage}%`}</text>
        </svg>
    );
}

export type PointFlux = { cle: string; libelle: string; entrees: number; sorties: number; stock: number };

const FW = 640, FH = 230;
const FM = { haut: 14, droite: 40, bas: 28, gauche: 34 };

/** Entrées et sorties en colonnes (échelle de gauche), stock en aire et courbe (échelle de droite). */
export function GraphiqueFlux({ points }: { points: PointFlux[] }) {
    const id = useIdSvg('flux');
    const larg = FW - FM.gauche - FM.droite, haut = FH - FM.haut - FM.bas;
    const maxFlux = Math.max(1, ...points.flatMap(p => [p.entrees, p.sorties]));
    const maxStock = Math.max(1, ...points.map(p => p.stock));
    const pas = larg / Math.max(1, points.length);
    const barre = pas * 0.3;
    const y = (v: number, max: number) => FM.haut + haut - (v / max) * haut;
    const xc = (i: number) => FM.gauche + pas * i + pas / 2;
    const courbe = points.map((p, i) => `${xc(i)},${y(p.stock, maxStock)}`).join(' ');
    const aire = points.length ? `${xc(0)},${FM.haut + haut} ${courbe} ${xc(points.length - 1)},${FM.haut + haut}` : '';

    return (
        <svg viewBox={`0 0 ${FW} ${FH}`} className="dv-flux" role="img" aria-label="Entrées, sorties et stock de dossiers sur 12 mois">
            <defs>
                <linearGradient id={`${id}-e`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--dv-entrees-a)' }} /><stop offset="1" style={{ stopColor: 'var(--dv-entrees-b)' }} /></linearGradient>
                <linearGradient id={`${id}-s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--dv-sorties-a)' }} /><stop offset="1" style={{ stopColor: 'var(--dv-sorties-b)' }} /></linearGradient>
                <linearGradient id={`${id}-a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: 'var(--dv-stock)', stopOpacity: 0.28 }} /><stop offset="1" style={{ stopColor: 'var(--dv-stock)', stopOpacity: 0 }} /></linearGradient>
            </defs>
            {[0, 0.5, 1].map(t => (
                <g key={t}>
                    <line x1={FM.gauche} x2={FW - FM.droite} y1={y(maxFlux * t, maxFlux)} y2={y(maxFlux * t, maxFlux)} className="dv-ligne-repere" />
                    <text x={FM.gauche - 6} y={y(maxFlux * t, maxFlux) + 4} textAnchor="end" className="dv-axe">{Math.round(maxFlux * t)}</text>
                    <text x={FW - FM.droite + 6} y={y(maxStock * t, maxStock) + 4} className="dv-axe">{Math.round(maxStock * t)}</text>
                </g>
            ))}
            <polygon points={aire} fill={`url(#${id}-a)`} />
            {points.map((p, i) => (
                <g key={p.cle}>
                    <title>{`${p.libelle} : ${p.entrees} entrées, ${p.sorties} sorties, stock ${p.stock}`}</title>
                    <rect x={xc(i) - barre - 1} y={y(p.entrees, maxFlux)} width={barre} height={FM.haut + haut - y(p.entrees, maxFlux)} rx={3} fill={`url(#${id}-e)`} />
                    <rect x={xc(i) + 1} y={y(p.sorties, maxFlux)} width={barre} height={FM.haut + haut - y(p.sorties, maxFlux)} rx={3} fill={`url(#${id}-s)`} />
                    <text x={xc(i)} y={FH - 8} textAnchor="middle" className="dv-axe">{p.libelle}</text>
                </g>
            ))}
            <polyline points={courbe} fill="none" style={{ stroke: 'var(--dv-stock)' }} strokeWidth={2.5} strokeLinejoin="round" />
            {points.map((p, i) => (
                <circle key={p.cle} cx={xc(i)} cy={y(p.stock, maxStock)} r={3.5} style={{ fill: 'var(--dv-stock-point)', stroke: 'var(--dv-stock)' }} strokeWidth={2} />
            ))}
        </svg>
    );
}

export type LigneEmpilee = { cle: string; libelle: ReactNode; parts: number[]; total: number };

/** Barres horizontales empilées : longueur = volume, découpage = parts (ancienneté…). */
export function BarresEmpilees({ lignes, libellesParts, couleurs }: { lignes: LigneEmpilee[]; libellesParts: readonly string[]; couleurs: readonly string[] }) {
    const max = Math.max(1, ...lignes.map(l => l.total));
    return (
        <div className="dv-empile">
            <ul className="dv-legende">
                {libellesParts.map((l, i) => <li key={l}><span className="dv-pastille" style={{ background: couleurs[i] }} />{l}</li>)}
            </ul>
            <ol className="dv-empile-lignes">
                {lignes.map(l => (
                    <li key={l.cle}>
                        <span className="dv-empile-libelle">{l.libelle}</span>
                        <span className="dv-empile-piste">
                            <span className="dv-empile-barre" style={{ width: `${(l.total / max) * 100}%` }}>
                                {l.parts.map((n, i) => n > 0 && (
                                    <span key={i} style={{ flexGrow: n, background: couleurs[i] }} title={`${libellesParts[i]} : ${n}`} />
                                ))}
                            </span>
                        </span>
                        <span className="dv-empile-total tabular">{l.total}</span>
                    </li>
                ))}
            </ol>
        </div>
    );
}

export type LigneClassement = { cle: string; libelle: string; valeur: number; affichage: string; detail?: string; attenue?: boolean };

/** Classement en barres horizontales ; chaque ligne reçoit sa propre teinte. */
export function Classement({ lignes, vide, decalageCouleur = 0 }: { lignes: LigneClassement[]; vide: string; decalageCouleur?: number }) {
    if (lignes.length === 0) return <p className="dv-vide">{vide}</p>;
    const max = Math.max(1, ...lignes.map(l => l.valeur));
    return (
        <ol className="dv-classement">
            {lignes.map((l, i) => {
                const a = PALETTE[(i + decalageCouleur) % PALETTE.length];
                const b = PALETTE[(i + decalageCouleur + 2) % PALETTE.length];
                return (
                    <li key={l.cle} className={l.attenue ? 'is-attenue' : undefined} title={l.detail}>
                        <span className="dv-classement-libelle">{l.libelle}</span>
                        <span className="dv-classement-piste">
                            <span style={{ width: `${(l.valeur / max) * 100}%`, background: `linear-gradient(90deg, ${a}, ${b})` }} />
                        </span>
                        <span className="dv-classement-valeur tabular">{l.affichage}</span>
                    </li>
                );
            })}
        </ol>
    );
}

/** Petites colonnes (tendance sur 12 mois), valeur au survol. */
export function MiniColonnes({ points, format }: { points: { cle: string; libelle: string; valeur: number | null }[]; format: (v: number | null) => string }) {
    const max = Math.max(1, ...points.map(p => p.valeur ?? 0));
    return (
        <div className="dv-colonnes" role="img" aria-label={points.map(p => `${p.libelle} : ${format(p.valeur)}`).join(', ')}>
            {points.map((p, i) => (
                <span key={p.cle} className="dv-colonne" title={`${p.libelle} : ${format(p.valeur)}`}>
                    <span className="dv-colonne-barre" style={{
                        height: `${((p.valeur ?? 0) / max) * 100}%`,
                        background: `linear-gradient(180deg, ${PALETTE[i % 5]}, ${PALETTE[(i + 2) % 5]})`,
                    }} />
                    <span className="dv-colonne-libelle">{i % 3 === 0 || i === points.length - 1 ? p.libelle : ' '}</span>
                </span>
            ))}
        </div>
    );
}
