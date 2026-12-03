'use client';

import type { Indicateurs } from '@/app/lib/indicateurs/index.ts';
import { presentationEtape } from '@/app/lib/indicateurs/dossier.ts';
import { MIN_DOSSIERS_ARMATEUR } from '@/app/lib/indicateurs/config.ts';
import { Bloc, Chiffre, Classement, Section, fcfa, nombre, pourcent } from './composants';


function Variation({ actuel, precedent }: { actuel: number; precedent: number }) {
    if (precedent === 0) return <>Pas de point de comparaison fin du mois dernier.</>;
    const ecart = actuel - precedent;
    const sens = ecart > 0 ? 'hausse' : ecart < 0 ? 'baisse' : 'stable';
    const classe = ecart > 0 ? 'dash-delta is-alerte' : ecart < 0 ? 'dash-delta is-bon' : 'dash-delta';
    return (
        <>
            <span className={classe}>{sens === 'stable' ? 'Stable' : `${ecart > 0 ? '+' : '−'} ${fcfa(Math.abs(ecart))}`}</span>
            {' '}depuis la fin du mois dernier ({fcfa(precedent)})
        </>
    );
}

export function SectionArgent({ argent }: { argent: Indicateurs['argent'] }) {
    const { encours, retenue, rembourse } = argent;
    const totalFiles = encours.parFile.reduce((s, f) => s + f.montant, 0);

    return (
        <Section id="argent" titre="Argent" intro="Ce que l'on doit encore aux clients, ce que l'on retient et ce que l'on rembourse.">
            <Bloc
                titre="Encours à rembourser"
                className="dash-bloc-large"
                note={<>Cautions des {nombre(encours.nbDossiers)} dossiers non clôturés. Encours net estimé, retenues déjà saisies déduites : {fcfa(encours.net)}.
                    {encours.nbSansMontant > 0 && ` ${nombre(encours.nbSansMontant)} dossiers sans montant ne sont pas comptés.`}</>}
            >
                <Chiffre valeur={nombre(encours.brut)} unite="FCFA" contexte={<Variation actuel={encours.brut} precedent={encours.finMoisPrecedent} />} />
                {totalFiles > 0 && (
                    <>
                        <div className="dash-empile" role="img" aria-label="Répartition de l'encours par étape">
                            {encours.parFile.filter(f => f.montant > 0).map(f => (
                                <span key={f.file} data-file={presentationEtape(f.file).couleur}
                                    style={{ width: `${(f.montant / totalFiles) * 100}%` }} title={`${presentationEtape(f.file).libelle} : ${fcfa(f.montant)}`} />
                            ))}
                        </div>
                        <ul className="dash-legende">
                            {encours.parFile.map(f => (
                                <li key={f.file} data-file={presentationEtape(f.file).couleur}>
                                    <span className="nav-dot" aria-hidden="true" />
                                    {presentationEtape(f.file).libelle}
                                    <span className="tabular">{fcfa(f.montant)} · {nombre(f.nb)} dossiers</span>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
                {encours.suspendus.nb > 0 && (
                    <p className="dash-note">Dont {fcfa(encours.suspendus.montant)} sur {nombre(encours.suspendus.nb)} dossiers suspendus.</p>
                )}
            </Bloc>

            <div className="dash-grille-2">
                <Bloc
                    titre="Taux de retenue"
                    note={`Détentions et recouvrements rapportés aux cautions, sur ${nombre(retenue.nb)} dossiers clôturés. En grisé : moins de ${MIN_DOSSIERS_ARMATEUR} dossiers, à interpréter avec prudence.`}
                >
                    <Chiffre valeur={pourcent(retenue.taux)} contexte={`${fcfa(retenue.montantRetenu)} retenus sur ${fcfa(retenue.montantCaution)}`} />
                    <Classement
                        vide="Aucun dossier clôturé sur la période."
                        lignes={retenue.parArmateur.slice(0, 8).map(l => ({
                            cle: l.armateur, libelle: l.armateur, valeur: l.taux, affichage: pourcent(l.taux),
                            detail: `${fcfa(l.montantRetenu)} · ${nombre(l.nb)} dossiers`, attenue: l.faibleVolume,
                        }))}
                    />
                </Bloc>

                <Bloc
                    titre="Remboursé ce mois-ci"
                    note={<>Chèques datés du mois, sans double compte entre l&apos;import Excel et l&apos;ancien Access.
                        {rembourse.nbSansMontant > 0 && ` ${nombre(rembourse.nbSansMontant)} chèques sans montant.`}</>}
                >
                    <Chiffre valeur={nombre(rembourse.montant)} unite="FCFA" contexte={`${nombre(rembourse.nb)} chèques émis`} />
                </Bloc>
            </div>
        </Section>
    );
}
