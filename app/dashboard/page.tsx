'use client';

import { useState } from 'react';
import { Filter, Loader2, Printer, RotateCcw, Snowflake, Sun } from 'lucide-react';
import type { ReactNode } from 'react';
import ArmateurSelect from '@/app/components/ArmateurSelect';
import { useIndicateurs } from './useIndicateurs';
import type { FiltresTableau } from './useIndicateurs';
import { IndicateursCles } from './IndicateursCles';
import { useAmbiance } from './useAmbiance';
import type { Ambiance } from './useAmbiance';
import './dashboard.css';

const SANS_FILTRE: FiltresTableau = { armateur: '', startDate: '', endDate: '' };

const FORMAT_GENERATION = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

/** « 2026-12-04 » → « 04/12/2026 ». */
function dateFr(iso: string): string {
    const [a, m, j] = iso.split('-');
    return j && m && a ? `${j}/${m}/${a}` : iso;
}

/** Filtres appliqués, en clair, pour l'en-tête du document imprimé. */
function decrireFiltres(f: FiltresTableau): string {
    const armateur = f.armateur || 'Tous les armateurs';
    const periode = f.startDate || f.endDate
        ? `réception ${f.startDate ? `du ${dateFr(f.startDate)}` : ''}${f.startDate && f.endDate ? ' ' : ''}${f.endDate ? `au ${dateFr(f.endDate)}` : ''}`
        : 'toute la période';
    return `${armateur} · ${periode}`;
}

/**
 * Tableau de bord : les 8 indicateurs les plus parlants parmi les 14 calculés par
 * /api/dashboard/indicateurs, en cartes de verre sur fond de halos colorés.
 * Deux ambiances au choix (chaude ou sobre), mémorisées dans le navigateur.
 * « Imprimer / PDF » ouvre l'impression du navigateur ; la mise en page A4 est dans dashboard.css.
 */
export default function Dashboard() {
    const [brouillon, setBrouillon] = useState<FiltresTableau>(SANS_FILTRE);
    const [filtres, setFiltres] = useState<FiltresTableau>(SANS_FILTRE);
    const etat = useIndicateurs(filtres);
    const [ambiance, setAmbiance] = useAmbiance();

    const modifier = (cle: keyof FiltresTableau) => (valeur: string) => setBrouillon(f => ({ ...f, [cle]: valeur }));

    return (
        <div className="dv-page" data-ambiance={ambiance}>
            <div className="dv-halos" aria-hidden="true"><span /><span /><span /><span /></div>

            {/* En-tête visible uniquement sur le document imprimé */}
            {etat.statut === 'pret' && (
                <header className="dv-impression-entete">
                    <div>
                        <strong>Suivi Caution DSM · Tableau de bord</strong>
                        <span>{decrireFiltres(filtres)}</span>
                    </div>
                    <span>Édité le {FORMAT_GENERATION.format(new Date(etat.donnees.genereLe))}</span>
                </header>
            )}

            <header className="dv-entete">
                <div>
                    <h1>Tableau de bord</h1>
                    <p>L&apos;essentiel de l&apos;activité des cautions, en 8 indicateurs</p>
                </div>

                <div className="dv-entete-actions">
                    <form className="dv-verre dv-filtres" onSubmit={e => { e.preventDefault(); setFiltres(brouillon); }}>
                        <div>
                            <label>Armateur</label>
                            <ArmateurSelect value={brouillon.armateur} onChange={modifier('armateur')} hideAdd={true} />
                        </div>
                        <ChampDate id="filtre-du" libelle="Réception du" valeur={brouillon.startDate} onChange={modifier('startDate')} />
                        <ChampDate id="filtre-au" libelle="Au" valeur={brouillon.endDate} onChange={modifier('endDate')} />
                        <button type="submit" className="btn btn-primary"><Filter size={16} aria-hidden="true" /> Filtrer</button>
                        <button type="button" className="btn-refresh" title="Réinitialiser les filtres" aria-label="Réinitialiser les filtres"
                            onClick={() => { setBrouillon(SANS_FILTRE); setFiltres(SANS_FILTRE); }}>
                            <RotateCcw size={16} aria-hidden="true" />
                        </button>
                    </form>
                    <button type="button" className="btn btn-secondary dv-imprimer" onClick={() => window.print()}
                        disabled={etat.statut !== 'pret'}
                        title="Imprimer le tableau de bord ou l'enregistrer en PDF (choisir « Enregistrer au format PDF » comme imprimante)">
                        <Printer size={16} aria-hidden="true" /> Imprimer / PDF
                    </button>
                    <ChoixAmbiance valeur={ambiance} onChange={setAmbiance} />
                </div>
            </header>

            {etat.statut === 'chargement' && (
                <div className="dv-verre dv-etat" role="status">
                    <Loader2 size={24} className="animate-spin" aria-hidden="true" />
                    <p>Calcul des indicateurs sur l&apos;ensemble des dossiers…</p>
                </div>
            )}
            {etat.statut === 'erreur' && (
                <div className="dv-verre dv-etat" role="alert">{etat.message} Rechargez la page pour réessayer.</div>
            )}
            {etat.statut === 'pret' && <IndicateursCles donnees={etat.donnees} />}
        </div>
    );
}

const AMBIANCES: { valeur: Ambiance; libelle: string; icone: ReactNode; aide: string }[] = [
    { valeur: 'chaude', libelle: 'Chaude', icone: <Sun size={15} aria-hidden="true" />, aide: 'Couleurs chaudes : ambre, corail, framboise' },
    { valeur: 'sobre', libelle: 'Sobre', icone: <Snowflake size={15} aria-hidden="true" />, aide: 'Couleurs sobres : bleu marine, bleus et sarcelle' },
];

/** Bascule entre les deux ambiances de couleurs du tableau de bord. */
function ChoixAmbiance({ valeur, onChange }: { valeur: Ambiance; onChange: (a: Ambiance) => void }) {
    return (
        <div className="dv-verre dv-ambiance" role="group" aria-label="Ambiance de couleurs">
            {AMBIANCES.map(a => (
                <button key={a.valeur} type="button" aria-pressed={valeur === a.valeur} title={a.aide} onClick={() => onChange(a.valeur)}>
                    {a.icone} {a.libelle}
                </button>
            ))}
        </div>
    );
}

/** Champ date affiché « JJ/MM/AAAA » tant qu'il est vide. */
function ChampDate({ id, libelle, valeur, onChange }: { id: string; libelle: string; valeur: string; onChange: (v: string) => void }) {
    return (
        <div>
            <label htmlFor={id}>{libelle}</label>
            <input id={id} type={valeur ? 'date' : 'text'} value={valeur} placeholder="JJ/MM/AAAA"
                onChange={e => onChange(e.target.value)}
                onFocus={e => { e.target.type = 'date'; }}
                onBlur={e => { if (!valeur) e.target.type = 'text'; }} />
        </div>
    );
}
