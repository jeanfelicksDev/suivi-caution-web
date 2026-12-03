'use client';

import React, { useState } from 'react';
import { LayoutDashboard, TrendingUp, Users, Clock, RotateCcw, CalendarDays, Briefcase, Filter } from 'lucide-react';
import ArmateurSelect from '@/app/components/ArmateurSelect';
import MonthlyChart from '@/app/components/MonthlyChart';
import { Badge } from '@/app/components/ui/Badge';
import type { BadgeTone } from '@/app/components/ui/Badge';

interface StatsData {
    avgGlobal: number;
    avgAgent: number;
    stepAverages: number[];
    statsCards: {
        totalDossiers: number;
        actifs: number;
        clientsUniques: number;
        tauxRetour: number;
        countAvoir: number;
        countCompta: number;
        countCheque: number;
    };
}

/** Au-delà de ce délai moyen (en jours) une étape est signalée comme à surveiller. */
const STEP_DELAY_ALERT_DAYS = 5;

/**
 * Étapes dans l'ordre renvoyé par /api/dashboard/stats, chacune avec la couleur nacre
 * de sa file d'attente (data-file) ; les étapes sans file prennent le bleu AGL neutre.
 */
const STEPS: { name: string; file: string }[] = [
    { name: 'Traitement réception', file: 'neutre' },
    { name: 'Traitement armateur', file: 'armateur' },
    { name: 'Sce détention', file: 'detention' },
    { name: 'Mise en litige', file: 'detention' },
    { name: 'Traitement des avoirs', file: 'avoir' },
    { name: 'Mise au recouvrement', file: 'recouvrement' },
    { name: '1ère signature', file: 'signature1' },
    { name: '2ème signature', file: 'signature2' },
    { name: 'Pièce de caisse', file: 'neutre' },
    { name: 'Comptabilité', file: 'neutre' },
];

/** Largeur minimale d'une barre non nulle, pour qu'un délai d'un jour reste visible. */
const MIN_BAR_PERCENT = 3;

const numberFormat = new Intl.NumberFormat('fr-FR');

function formatCount(value: number | undefined): string {
    return value === undefined ? '—' : numberFormat.format(value);
}

function getStepTone(avg: number): BadgeTone {
    if (avg === 0) return 'neutral';
    return avg > STEP_DELAY_ALERT_DAYS ? 'warning' : 'success';
}

export default function Dashboard() {
    const [stats, setStats] = useState<StatsData | null>(null);
    const [globalStats, setGlobalStats] = useState<StatsData | null>(null);
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [armateur, setArmateur] = useState('');
    const [appliedFilters, setAppliedFilters] = useState({ armateur: '', startDate: '', endDate: '' });

    const fetchStats = React.useCallback(async () => {
        let url = '/api/dashboard/stats';
        const params = new URLSearchParams();
        if (startDate) params.append('startDate', startDate);
        if (endDate) params.append('endDate', endDate);
        if (armateur) params.append('armateur', armateur);
        if (params.toString()) url += `?${params.toString()}`;

        let globalUrl = '/api/dashboard/stats?all=true';
        if (params.toString()) globalUrl += `&${params.toString()}`;

        try {
            const [res, globalRes] = await Promise.all([fetch(url), fetch(globalUrl)]);
            if (res.ok) {
                const data = await res.json();
                setStats(data);
                setAppliedFilters({ armateur, startDate, endDate });
            } else {
                console.error('Stats API error:', res.status, await res.text());
            }

            if (globalRes.ok) {
                const globalData = await globalRes.json();
                setGlobalStats(globalData);
            } else {
                console.error('Global stats API error:', globalRes.status);
            }
        } catch (error) {
            console.error('Stats fetch failed:', error);
        }
    }, [startDate, endDate, armateur]);

    React.useEffect(() => {
        fetchStats();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const currentMonthName = new Date().toLocaleString('fr-FR', { month: 'long' });
    const monthLabel = currentMonthName.charAt(0).toUpperCase() + currentMonthName.slice(1);
    const cards = stats?.statsCards;
    const globalCards = globalStats?.statsCards;

    return (
        <div className="container" style={{ paddingBottom: 'var(--space-8)' }}>
            <header className="page-header" style={{ flexWrap: 'wrap' }}>
                <div>
                    <h1 className="page-title">Tableau de bord</h1>
                    <p className="page-subtitle">Aperçu global de l&apos;activité des cautions</p>
                </div>

                <div className="card" style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-end', padding: 'var(--space-3) var(--space-4)', flexWrap: 'wrap' }}>
                    <div style={{ width: '150px' }}>
                        <label>Armateur</label>
                        <ArmateurSelect value={armateur} onChange={(val) => setArmateur(val)} hideAdd={true} />
                    </div>
                    <div style={{ width: '150px' }}>
                        <label htmlFor="filtre-du">Réception du</label>
                        <input id="filtre-du" type={startDate ? 'date' : 'text'}
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            onFocus={(e) => (e.target.type = 'date')}
                            onBlur={(e) => !startDate && (e.target.type = 'text')}
                            placeholder="JJ/MM/AAAA"
                        />
                    </div>
                    <div style={{ width: '150px' }}>
                        <label htmlFor="filtre-au">Au</label>
                        <input id="filtre-au" type={endDate ? 'date' : 'text'}
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            onFocus={(e) => (e.target.type = 'date')}
                            onBlur={(e) => !endDate && (e.target.type = 'text')}
                            placeholder="JJ/MM/AAAA"
                        />
                    </div>
                    <button type="button" className="btn btn-primary" onClick={fetchStats}>
                        <Filter size={16} aria-hidden="true" /> Filtrer
                    </button>
                    <button type="button" onClick={() => window.location.reload()} title="Actualiser la page" aria-label="Actualiser la page" className="btn-refresh">
                        <RotateCcw size={16} />
                    </button>
                </div>
            </header>

            <SectionHeading title={`Mois en cours · ${monthLabel}`} />
            <div className="stat-grid">
                <ShareTile label="Dossiers reçus" value={cards?.totalDossiers} />
                <ShareTile label="Dossiers en avoir" value={cards?.countAvoir} total={cards?.totalDossiers} file="avoir" />
                <ShareTile label="Transmis à la compta" value={cards?.countCompta} total={cards?.totalDossiers} file="signature1" />
                <ShareTile label="Chèques disponibles" value={cards?.countCheque} total={cards?.totalDossiers} file="signature2" />
            </div>

            <SectionHeading title="Vue globale · ensemble des dossiers en base" />
            <div className="stat-grid">
                <StatCard label="Dossiers reçus" value={formatCount(globalCards?.totalDossiers)} icon={<LayoutDashboard size={18} />} />
                <StatCard label="Dossiers en traitement" value={formatCount(globalCards?.actifs)} icon={<Briefcase size={18} />} />
                <StatCard label="Taux de dossiers traités" value={globalCards ? `${globalCards.tauxRetour} %` : '—'} icon={<TrendingUp size={18} />} />
                <StatCard label="Clients et transitaires" value={formatCount(globalCards?.clientsUniques)} icon={<Users size={18} />} />
            </div>

            {globalStats && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-6)' }}>
                    <div className="grid grid-cols-2">
                        <DelayCard
                            icon={<CalendarDays size={18} />}
                            title="Délai moyen en jours calendaires"
                            detail="De la réception à la transmission compta, week-ends et jours fériés inclus."
                            days={globalStats.avgGlobal}
                        />
                        <DelayCard
                            icon={<Clock size={18} />}
                            title="Délai moyen en jours ouvrables"
                            detail="De la réception à la compta, hors week-ends, jours fériés et suspensions."
                            days={globalStats.avgAgent}
                        />
                    </div>

                    <section className="card" aria-labelledby="titre-etapes">
                        <h2 id="titre-etapes" className="section-title">
                            <Clock size={16} aria-hidden="true" />
                            Temps moyen par étape
                            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>· {monthLabel}</span>
                        </h2>
                        <StepBars averages={stats?.stepAverages ?? []} />
                        <p style={{ marginTop: 'var(--space-4)', fontSize: 'var(--fs-xs)', color: 'var(--text-muted)' }}>
                            Chaque barre prend la couleur de sa file d&apos;attente. Valeur en orange : délai moyen supérieur à {STEP_DELAY_ALERT_DAYS} jours.
                        </p>
                    </section>

                    <section className="card" aria-labelledby="titre-evolution">
                        <h2 id="titre-evolution" className="section-title">
                            <TrendingUp size={16} aria-hidden="true" />
                            Évolution mensuelle · 12 derniers mois
                        </h2>
                        <MonthlyChart armateur={appliedFilters.armateur} />
                    </section>
                </div>
            )}
        </div>
    );
}

/** Temps moyen par étape en barres horizontales, à l'échelle de l'étape la plus longue. */
function StepBars({ averages }: { averages: number[] }) {
    const max = Math.max(0, ...averages);
    return (
        <ol className="step-bars">
            {STEPS.map((step, index) => {
                const avg = averages[index] ?? 0;
                const percent = max > 0 && avg > 0 ? Math.max(MIN_BAR_PERCENT, (avg / max) * 100) : 0;
                return (
                    <li key={step.name} className="step-bar" data-file={step.file}>
                        <span className="step-bar-name">{step.name}</span>
                        <span className="step-bar-track" aria-hidden="true">
                            <span className="step-bar-fill" style={{ width: `${percent}%` }} />
                        </span>
                        <Badge tone={getStepTone(avg)} className="tabular step-bar-value">{avg} j</Badge>
                    </li>
                );
            })}
        </ol>
    );
}

function SectionHeading({ title }: { title: string }) {
    return (
        <h2 style={{
            fontSize: 'var(--fs-xs)', fontWeight: 600, color: 'var(--text-muted)',
            textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 'var(--space-3)',
        }}>
            {title}
        </h2>
    );
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
    return (
        <div className="stat-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="stat-label">{label}</div>
                <div aria-hidden="true" style={{
                    display: 'flex', padding: '6px', borderRadius: 'var(--radius-control)',
                    background: 'var(--accent-bg)', color: 'var(--accent)',
                }}>
                    {icon}
                </div>
            </div>
            <div className="stat-value">{value}</div>
        </div>
    );
}

/** Indicateur « x sur total » avec barre de proportion. Sans total : simple compteur. */
function ShareTile({ label, value, total, file = 'neutre' }: { label: string; value?: number; total?: number; file?: string }) {
    const hasTotal = total !== undefined;
    const ratio = hasTotal && value !== undefined && total > 0 ? Math.min(value / total, 1) : 0;
    const percent = Math.round(ratio * 100);

    return (
        <div className="stat-card" data-file={file} style={{ padding: 'var(--space-4) var(--space-6)' }}>
            <div className="stat-label">{label}</div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)', marginTop: 'var(--space-2)' }}>
                <span className="stat-value" style={{ marginTop: 0 }}>{formatCount(value)}</span>
                {hasTotal && (
                    <span className="tabular" style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
                        sur {formatCount(total)}
                    </span>
                )}
            </div>
            {hasTotal && (
                <div
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={percent}
                    aria-label={`${label} : ${percent} %`}
                    style={{ marginTop: 'var(--space-3)', height: '6px', borderRadius: '3px', background: 'var(--file-bg)', overflow: 'hidden' }}
                >
                    <div style={{ width: `${percent}%`, height: '100%', borderRadius: '3px', background: 'var(--file)' }} />
                </div>
            )}
        </div>
    );
}

function DelayCard({ icon, title, detail, days }: { icon: React.ReactNode; title: string; detail: string; days: number }) {
    return (
        <div className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                <span aria-hidden="true" style={{ display: 'flex', color: 'var(--accent)' }}>{icon}</span>
                <h3 style={{ fontSize: 'var(--fs-base)', fontWeight: 600, color: 'var(--text)' }}>{title}</h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 'var(--space-2)', marginTop: 'var(--space-3)' }}>
                <span className="tabular" style={{ fontSize: '2.5rem', fontWeight: 700, color: 'var(--text-strong)', lineHeight: 1 }}>{days}</span>
                <span style={{ fontSize: 'var(--fs-md)', color: 'var(--text-muted)' }}>jours</span>
            </div>
            <p style={{ marginTop: 'var(--space-2)', fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>{detail}</p>
        </div>
    );
}
