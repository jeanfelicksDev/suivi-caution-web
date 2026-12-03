'use client';

import type { ReactNode } from 'react';
import type { Indicateurs } from '@/app/lib/indicateurs/index.ts';
import type { Distribution } from '@/app/lib/indicateurs/delais.ts';
import { MIN_DOSSIERS_ARMATEUR } from '@/app/lib/indicateurs/config.ts';
import { Bloc, Chiffre, Classement, Colonnes, ListeDossiers, Section, jours, moisCourt, nombre, pourcent } from './composants';

function BlocDistribution({ titre, distribution, explication }: { titre: string; distribution: Distribution; explication: string }) {
    return (
        <Bloc titre={titre} note={`${explication} Sur ${nombre(distribution.nb)} dossiers. Moyenne pour mémoire : ${jours(distribution.moyenne)}.`}>
            <div className="dash-duo">
                <Chiffre valeur={nombre(distribution.mediane)} unite="j" contexte="Médiane : la moitié des dossiers fait mieux" />
                <Chiffre valeur={nombre(distribution.p90)} unite="j" contexte="90e centile : seuls 10 % font pire" ton="alerte" />
            </div>
        </Bloc>
    );
}

export function SectionDelais({ delais, etapes }: { delais: Indicateurs['delais']; etapes: ReactNode }) {
    const { respect, armateurs } = delais;
    return (
        <Section id="delais" titre="Délais" intro="En jours ouvrés, hors week-ends, jours fériés et suspensions. Médiane et 90e centile résistent aux dossiers extrêmes, contrairement à la moyenne.">
            <div className="dash-grille-2">
                <BlocDistribution titre="Traitement par le service" distribution={delais.delais.traitement}
                    explication="De la réception à la transmission compta." />
                <BlocDistribution titre="Attente vécue par le client" distribution={delais.delais.client}
                    explication="De la réception au chèque." />
            </div>

            <Bloc
                titre={`Dossiers traités en moins de ${respect.cible} jours ouvrés`}
                className="dash-bloc-large"
                note={`Réception → transmission compta, sur ${nombre(respect.nb)} dossiers ; chaque colonne regroupe les dossiers transmis à la compta ce mois-là.`}
            >
                <div className="dash-cote-a-cote">
                    <Chiffre valeur={pourcent(respect.taux)} contexte={`${nombre(respect.nbHorsDelai)} dossiers hors délai`}
                        ton={respect.taux !== null && respect.taux < 80 ? 'alerte' : 'bon'} />
                    <Colonnes file="neutre" format={pourcent}
                        points={respect.parMois.map(m => ({ cle: m.mois, libelle: moisCourt(m.mois), valeur: m.taux }))} />
                </div>
                <ListeDossiers
                    entetes={['Armateur', 'Client', 'Délai']}
                    total={respect.nbHorsDelai}
                    vide="Tous les dossiers ont été traités dans le délai cible."
                    lignes={respect.horsDelai.map(d => ({ num: d.num, colonnes: [d.armateur ?? '—', d.client ?? '—', <strong key="j" className="tabular">{jours(d.jours)}</strong>] }))}
                />
            </Bloc>

            <Bloc
                titre="Délai chez l'armateur"
                note={`Médiane de la transmission au retour de la ligne. En grisé : moins de ${MIN_DOSSIERS_ARMATEUR} retours, à interpréter avec prudence.`}
            >
                <Classement
                    file="armateur"
                    vide="Aucun retour de ligne enregistré sur la période."
                    lignes={armateurs.map(a => ({
                        cle: a.armateur, libelle: a.armateur, valeur: a.mediane, affichage: jours(a.mediane), attenue: a.faibleVolume,
                        detail: a.enAttente > 0
                            ? `${nombre(a.nb)} retours · ${nombre(a.enAttente)} en attente, le plus ancien depuis ${jours(a.plusAncienJours)}`
                            : `${nombre(a.nb)} retours · aucun en attente`,
                    }))}
                />
            </Bloc>

            {etapes}
        </Section>
    );
}
