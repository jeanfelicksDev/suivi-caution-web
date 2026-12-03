'use client';

import Link from 'next/link';
import type { Indicateurs } from '@/app/lib/indicateurs/index.ts';
import type { MoisFlux } from '@/app/lib/indicateurs/stock.ts';
import { LIBELLES_TRANCHES } from '@/app/lib/indicateurs/config.ts';
import { FILES_ATTENTE } from '@/app/lib/attente';
import { Bloc, ListeDossiers, Section, moisCourt, nombre } from './composants';

/** Au-delà de cette intensité, le chiffre passe en blanc pour rester lisible sur la case foncée. */
const SEUIL_TEXTE_CLAIR = 0.55;

function Pyramide({ lignes }: { lignes: Indicateurs['stock']['pyramide'] }) {
    const max = Math.max(1, ...lignes.flatMap(l => l.tranches));
    return (
        <table className="dash-pyramide">
            <thead>
                <tr>
                    <th scope="col">File</th>
                    {LIBELLES_TRANCHES.map(t => <th key={t} scope="col">{t}</th>)}
                    <th scope="col">Total</th>
                </tr>
            </thead>
            <tbody>
                {lignes.map(ligne => {
                    const file = FILES_ATTENTE.find(f => f.key === ligne.file);
                    return (
                        <tr key={ligne.file} data-file={ligne.file}>
                            <th scope="row">
                                <Link href={`/attente?file=${ligne.file}`}>
                                    <span className="nav-dot" aria-hidden="true" />{file?.label}
                                </Link>
                            </th>
                            {ligne.tranches.map((n, i) => {
                                const intensite = n / max;
                                return (
                                    <td key={i} className={`tabular ${intensite > SEUIL_TEXTE_CLAIR ? 'is-fonce' : ''}`}
                                        style={{ ['--intensite' as string]: n === 0 ? 0 : 0.12 + intensite * 0.88 }}>
                                        {n === 0 ? '·' : nombre(n)}
                                    </td>
                                );
                            })}
                            <td className="tabular dash-pyramide-total">{nombre(ligne.total)}</td>
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );
}

const W = 860, H = 240;
const MARGE = { haut: 16, droite: 48, bas: 32, gauche: 40 };

/** Entrées et sorties en colonnes (échelle de gauche), stock fin de mois en ligne (échelle de droite). */
function GraphiqueFlux({ flux }: { flux: MoisFlux[] }) {
    const largeur = W - MARGE.gauche - MARGE.droite;
    const hauteur = H - MARGE.haut - MARGE.bas;
    const maxFlux = Math.max(1, ...flux.flatMap(m => [m.entrees, m.sorties]));
    const maxStock = Math.max(1, ...flux.map(m => m.stockFin));
    const pas = largeur / flux.length;
    const barre = pas * 0.3;
    const y = (v: number, max: number) => MARGE.haut + hauteur - (v / max) * hauteur;
    const ligneStock = flux.map((m, i) => `${MARGE.gauche + pas * i + pas / 2},${y(m.stockFin, maxStock)}`).join(' ');

    return (
        <figure className="dash-flux">
            <ul className="dash-legende" aria-hidden="true">
                <li data-file="armateur"><span className="nav-dot" />Entrées (dossiers reçus)</li>
                <li data-file="signature2"><span className="nav-dot" />Sorties (chèque ou clôture)</li>
                <li data-file="neutre"><span className="dash-legende-trait" />Stock en fin de mois</li>
            </ul>
            <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Entrées, sorties et stock de dossiers sur 12 mois">
                {[0, 0.5, 1].map(t => (
                    <g key={t}>
                        <line x1={MARGE.gauche} x2={W - MARGE.droite} y1={y(maxFlux * t, maxFlux)} y2={y(maxFlux * t, maxFlux)} className="dash-flux-grille" />
                        <text x={MARGE.gauche - 8} y={y(maxFlux * t, maxFlux) + 4} textAnchor="end" className="dash-flux-axe">{Math.round(maxFlux * t)}</text>
                        <text x={W - MARGE.droite + 8} y={y(maxStock * t, maxStock) + 4} className="dash-flux-axe">{Math.round(maxStock * t)}</text>
                    </g>
                ))}
                {flux.map((m, i) => {
                    const x = MARGE.gauche + pas * i + pas / 2;
                    return (
                        <g key={m.mois}>
                            <title>{`${moisCourt(m.mois)} : ${m.entrees} entrées, ${m.sorties} sorties, stock ${m.stockFin}`}</title>
                            <rect x={x - barre - 1} y={y(m.entrees, maxFlux)} width={barre} height={MARGE.haut + hauteur - y(m.entrees, maxFlux)} rx={2} fill="#009a9c" />
                            <rect x={x + 1} y={y(m.sorties, maxFlux)} width={barre} height={MARGE.haut + hauteur - y(m.sorties, maxFlux)} rx={2} fill="#a75fb7" />
                            <text x={x} y={H - 10} textAnchor="middle" className="dash-flux-axe">{moisCourt(m.mois)}</text>
                        </g>
                    );
                })}
                <polyline points={ligneStock} fill="none" stroke="#1d3557" strokeWidth={2.5} strokeLinejoin="round" />
                {flux.map((m, i) => (
                    <circle key={m.mois} cx={MARGE.gauche + pas * i + pas / 2} cy={y(m.stockFin, maxStock)} r={3.5} fill="#ffffff" stroke="#1d3557" strokeWidth={2} />
                ))}
            </svg>
        </figure>
    );
}

export function SectionStock({ stock }: { stock: Indicateurs['stock'] }) {
    const { pyramide, dormants, flux } = stock;
    const dernier = flux[flux.length - 1];
    const solde = flux.slice(-3).reduce((s, m) => s + m.entrees - m.sorties, 0);

    return (
        <Section id="stock" titre="Stock et goulots" intro="Où les dossiers s'accumulent, depuis combien de temps, et si le stock grossit.">
            <Bloc titre="Ancienneté des dossiers en attente" className="dash-bloc-large"
                note="Jours ouvrés depuis l'entrée dans la file, hors suspensions : mêmes chiffres que la page « Dossiers en attente ». Cliquez sur une file pour l'ouvrir.">
                <Pyramide lignes={pyramide} />
            </Bloc>

            <Bloc titre="Entrées et sorties sur 12 mois" className="dash-bloc-large"
                note={dernier && <>Stock actuel : {nombre(dernier.stockFin)} dossiers. Sur les 3 derniers mois, {solde > 0
                    ? <><strong>{nombre(solde)} dossiers de plus sont entrés que sortis</strong> : le stock grossit.</>
                    : solde < 0 ? <>{nombre(-solde)} dossiers de plus sont sortis qu&apos;entrés : le stock se résorbe.</> : <>entrées et sorties s&apos;équilibrent.</>}</>}>
                <GraphiqueFlux flux={flux} />
            </Bloc>

            <Bloc titre={`Dossiers dormants : ${nombre(dormants.nb)}`}
                note={`Dossiers ouverts dont aucune date d'étape n'a changé depuis plus de ${dormants.seuil} jours. Souvent un retour jamais saisi : à relancer ou à clôturer.`}>
                <ListeDossiers
                    entetes={['Dernière étape', 'Sans mouvement', 'Armateur']}
                    total={dormants.nb}
                    vide="Aucun dossier dormant."
                    lignes={dormants.liste.map(d => ({
                        num: d.num,
                        colonnes: [d.suspendu ? `${d.derniereEtape} (suspendu)` : d.derniereEtape, <strong key="j" className="tabular">{nombre(d.joursSansMouvement)} j</strong>, d.armateur ?? '—'],
                    }))}
                />
            </Bloc>
        </Section>
    );
}
