'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, ChevronDown } from 'lucide-react';
import type { Indicateurs } from '@/app/lib/indicateurs/index.ts';
import type { Controle } from '@/app/lib/indicateurs/qualite.ts';
import { Badge } from '@/app/components/ui/Badge';
import { Bloc, Chiffre, Colonnes, ListeDossiers, Section, lienDossier, nombre } from './composants';

const FORMAT_JOUR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });

function jourCourt(cle: string): string {
    const [a, m, j] = cle.split('-').map(Number);
    return FORMAT_JOUR.format(new Date(a, m - 1, j));
}

export function SectionPortail({ portail }: { portail: Indicateurs['portail'] }) {
    return (
        <Section id="portail" titre="Portail client" intro="Ce que les clients viennent vérifier eux-mêmes sur la page de consultation.">
            <div className="dash-grille-2">
                <Bloc titre="Consultations sur 30 jours"
                    note="Un pic de consultations suit souvent un allongement des délais. Si elles baissent à délais égaux, le portail évite des appels.">
                    <Chiffre valeur={nombre(portail.total)} contexte={`${nombre(portail.moyenneJour)} par jour en moyenne`} />
                    <Colonnes file="avoir" pasEtiquette={5} format={v => `${nombre(v)} consultations`}
                        points={portail.jours.map(j => ({ cle: j.date, libelle: jourCourt(j.date), valeur: j.nombre }))} />
                </Bloc>

                <Bloc titre="Dossiers les plus consultés"
                    note="Un dossier consulté plusieurs fois par son client est un client qui s'inquiète : un dossier à traiter en priorité s'il est encore ouvert.">
                    <ListeDossiers
                        entetes={['Consultations', 'Étape', 'Âge']}
                        visibles={10}
                        vide="Aucune consultation sur les 30 derniers jours."
                        lignes={portail.plusConsultes.map(d => ({
                            num: d.num,
                            colonnes: [
                                <strong key="n" className="tabular">{nombre(d.consultations)}</strong>,
                                d.ouvert ? <Badge key="e" tone="warning">{d.etape}</Badge> : d.etape,
                                d.ageJours == null ? '—' : `${nombre(d.ageJours)} j`,
                            ],
                        }))}
                    />
                </Bloc>
            </div>
        </Section>
    );
}

function LigneControle({ controle }: { controle: Controle }) {
    const [estOuvert, setEstOuvert] = useState(false);
    const aDesAnomalies = controle.nb > 0;
    return (
        <li className={`dash-controle ${aDesAnomalies ? 'is-anomalie' : ''}`}>
            <button type="button" className="dash-controle-entete" onClick={() => setEstOuvert(v => !v)}
                aria-expanded={estOuvert} disabled={!aDesAnomalies}>
                {aDesAnomalies
                    ? <Badge tone="danger" className="tabular">{nombre(controle.nb)}</Badge>
                    : <CheckCircle2 size={18} color="var(--success)" aria-label="Aucune anomalie" />}
                <span className="dash-controle-texte">
                    <strong>{controle.libelle}</strong>
                    <span>{controle.description}</span>
                </span>
                {aDesAnomalies && <ChevronDown size={16} aria-hidden="true" style={{ transform: estOuvert ? 'rotate(180deg)' : undefined }} />}
            </button>
            {estOuvert && (
                <ul className="dash-controle-exemples">
                    {controle.exemples.map((a, i) => (
                        <li key={`${a.num}-${i}`}>
                            <Link href={lienDossier(a.num)} className="dash-liste-num">{a.num}</Link>
                            <span>{a.detail}</span>
                        </li>
                    ))}
                    {controle.nb > controle.exemples.length && (
                        <li className="dash-note">… et {nombre(controle.nb - controle.exemples.length)} autres.</li>
                    )}
                </ul>
            )}
        </li>
    );
}

export function SectionQualite({ qualite }: { qualite: Controle[] }) {
    const total = qualite.reduce((s, c) => s + c.nb, 0);
    return (
        <Section id="qualite" titre="Qualité des données"
            intro={total === 0 ? 'Aucune anomalie détectée : les indicateurs ci-dessus reposent sur des données cohérentes.'
                : `${nombre(total)} anomalies faussent une partie des indicateurs ci-dessus. Les corriger fiabilise tout le tableau de bord.`}>
            <ul className="card dash-controles">
                {qualite.map(c => <LigneControle key={c.code} controle={c} />)}
            </ul>
        </Section>
    );
}
