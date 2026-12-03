'use client';

import type { Indicateurs } from '@/app/lib/indicateurs/index.ts';
import { MIN_DOSSIERS_ARMATEUR, MIN_DOSSIERS_TRANSITAIRE } from '@/app/lib/indicateurs/config.ts';
import { Bloc, Chiffre, Classement, ListeDossiers, Section, fcfa, nombre, pourcent } from './composants';

function formatDate(valeur: string | null): string {
    if (!valeur) return '—';
    const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(valeur);
    return iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : valeur;
}

export function SectionRisques({ risques }: { risques: Indicateurs['risques'] }) {
    const { litiges, suspensions, cloturesSansCheque } = risques;
    return (
        <Section id="risques" titre="Détentions et risques" intro="Qui coûte en frais de détention, ce qui est suspendu, et ce qui se clôt sans remboursement.">
            <Bloc titre="Frais de détention" className="dash-bloc-large"
                note={<>Les frais de détention (DMDT) signalent un conteneur rendu en retard. Classements par détention moyenne par dossier, limités aux armateurs d&apos;au moins {MIN_DOSSIERS_ARMATEUR} dossiers et aux transitaires d&apos;au moins {MIN_DOSSIERS_TRANSITAIRE}.
                    Pour information, {pourcent(litiges.taux)} des dossiers passent par l&apos;étape litige ou service détention : c&apos;est une étape quasi systématique du circuit, pas un signal de risque.</>}>
                <Chiffre valeur={pourcent(litiges.detention.taux)}
                    contexte={`des dossiers ont des frais de détention · ${nombre(litiges.detention.nbAvecDetention)} dossiers, ${fcfa(litiges.detention.montantMoyen)} en moyenne`} />
                <div className="dash-grille-2 dash-grille-interne">
                    {[
                        { titre: 'Par armateur', lignes: litiges.parArmateur, file: 'detention' },
                        { titre: 'Par transitaire', lignes: litiges.parTransitaire, file: 'recouvrement' },
                    ].map(groupe => (
                        <div key={groupe.titre}>
                            <h4 className="dash-sous-titre">{groupe.titre}</h4>
                            <Classement file={groupe.file} vide="Aucun groupe avec assez de dossiers."
                                lignes={groupe.lignes.map(l => ({
                                    cle: l.nom, libelle: l.nom, valeur: l.montantMoyen, affichage: nombre(l.montantMoyen),
                                    detail: `FCFA par dossier · détention sur ${pourcent(l.taux)} de ses ${nombre(l.nb)} dossiers`,
                                }))} />
                        </div>
                    ))}
                </div>
            </Bloc>

            <div className="dash-grille-2">
                <Bloc titre={`Suspensions en cours : ${nombre(suspensions.nbEnCours)}`}
                    note={<>Durée moyenne des suspensions terminées : {suspensions.dureeMoyenneTerminees == null ? '—' : `${nombre(suspensions.dureeMoyenneTerminees)} jours`} ({nombre(suspensions.nbTerminees)} suspensions).
                        Les suspensions sont retirées du calcul des délais : une suspension qui dure masque un dossier bloqué.</>}>
                    <ListeDossiers
                        entetes={['Depuis', 'Motif']}
                        total={suspensions.nbEnCours}
                        vide="Aucune suspension en cours."
                        lignes={suspensions.enCours.map(s => ({ num: s.num, colonnes: [<strong key="j" className="tabular">{nombre(s.depuisJours)} j</strong>, s.raison ?? 'Non précisé'] }))}
                    />
                </Bloc>

                <Bloc titre="Clôtures sans chèque"
                    note={`Dossiers clôturés sans chèque, ni sur le dossier ni dans les listes importées : caution entièrement retenue, annulation, doublon… À expliquer si la part augmente.`}>
                    <Chiffre valeur={pourcent(cloturesSansCheque.part)} contexte={`${nombre(cloturesSansCheque.nb)} sur ${nombre(cloturesSansCheque.nbClos)} dossiers clôturés`} />
                    <ListeDossiers
                        entetes={['Clôturé le', 'Armateur']}
                        total={cloturesSansCheque.nb}
                        vide="Aucune clôture sans chèque."
                        lignes={cloturesSansCheque.liste.map(c => ({ num: c.num, colonnes: [formatDate(c.date), c.armateur ?? '—'] }))}
                    />
                </Bloc>
            </div>
        </Section>
    );
}
