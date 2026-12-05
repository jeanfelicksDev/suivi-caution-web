'use client';

import { useId } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Wallet, Banknote, Timer, Layers, TrendingUp, PieChart, Target, Hourglass, Percent, Container, Info } from 'lucide-react';
import type { Indicateurs } from '@/app/lib/indicateurs/index.ts';
import { presentationEtape } from '@/app/lib/indicateurs/dossier.ts';
import { LIBELLES_TRANCHES, MIN_DOSSIERS_ARMATEUR } from '@/app/lib/indicateurs/config.ts';
import { FILES_ATTENTE } from '@/app/lib/attente';
import { fcfa, jours, moisCourt, nombre, pourcent } from './composants';
import { Anneau, BarresEmpilees, Classement, COULEURS_ANCIENNETE, GraphiqueFlux, Jauge, MiniColonnes, PALETTE } from './graphiques';
import type { Segment } from './graphiques';

/** Nombre d'étapes montrées dans l'anneau de l'encours ; le reste est regroupé. */
const ETAPES_ANNEAU = 6;
/** Lignes des classements par armateur. */
const TAILLE_TOP = 6;
/** Taux de respect du délai cible en dessous duquel le chiffre passe en alerte. */
const SEUIL_RESPECT = 80;

/**
 * Explications des bulles d'aide, écrites simplement (pour un lecteur de 15 ans).
 * Une par tuile ou carte du tableau de bord.
 */
const AIDES = {
    encours: "C'est tout l'argent des cautions que l'on doit encore rendre aux clients. Une caution, c'est comme un dépôt de garantie : le client nous l'a confiée et on la lui rend quand son dossier est terminé. Plus ce chiffre baisse, mieux c'est. La flèche dit s'il a monté ou baissé depuis la fin du mois dernier.",
    rembourse: "L'argent déjà rendu aux clients depuis le début du mois, grâce aux chèques émis. C'est le résultat concret du travail du service : plus ce chiffre est haut, plus de clients ont récupéré leur argent.",
    delai: "Le nombre de jours de travail qu'il faut, en général, pour traiter un dossier, de son arrivée jusqu'à l'envoi à la comptabilité. C'est la médiane : la moitié des dossiers va plus vite, l'autre moitié plus lentement. « Attente client », c'est le temps total avant que le client reçoive son chèque.",
    attente: "Le nombre de dossiers ouverts qui attendent encore une étape. Le chiffre en rouge compte ceux qui attendent depuis plus de 60 jours : ce sont les plus urgents à débloquer.",
    flux: "Chaque mois, deux colonnes côte à côte : à gauche les dossiers arrivés (« Entrées »), à droite ceux qui sont sortis, remboursés ou clôturés (« Sorties »). La ligne montre combien il en reste en fin de mois (« Stock »). Si les entrées dépassent souvent les sorties, la pile de dossiers grossit.",
    repartition: "Ce cercle découpe l'argent à rendre selon l'étape où se trouvent les dossiers. Plus une part est grosse, plus il y a d'argent qui attend à cette étape : c'est là qu'il faut agir en priorité.",
    respect: "Le pourcentage de dossiers traités dans les temps, c'est-à-dire en moins de 30 jours de travail. 100 %, c'est parfait. Les petites colonnes montrent ce score mois par mois, pour voir si on s'améliore.",
    anciennete: "Pour chaque service, la barre montre combien de dossiers attendent et depuis combien de temps. Les couleurs suivent la légende, de gauche à droite : des plus récents aux plus anciens ; la dernière couleur, c'est plus de 60 jours. Beaucoup de cette dernière couleur, c'est un service qui a besoin d'aide. Clique sur un nom pour voir ses dossiers.",
    retenue: "Quand il y a eu des frais (retard, dégâts…), on garde une partie de la caution au lieu de tout rendre. Ce pourcentage dit quelle part des cautions a été gardée. Les barres comparent les armateurs (les compagnies maritimes) : ceux du haut sont ceux pour qui on retient le plus.",
    detention: "Quand un conteneur est rendu en retard, la compagnie maritime fait payer des « frais de détention ». Le pourcentage dit combien de dossiers en ont eu. Les barres classent les armateurs selon le montant moyen de ces frais par dossier.",
} as const;

/** Bulle d'aide affichée au survol ou au focus de sa tuile (voir .dv-bulle). */
function Bulle({ id, texte }: { id: string; texte: string }) {
    return (
        <div className="dv-bulle" role="tooltip" id={id}>
            <Info size={16} aria-hidden="true" />
            <p>{texte}</p>
        </div>
    );
}

/** Carte en verre : icône, titre, sous-titre, contenu. `large` = nombre de colonnes sur 12. */
function Carte({ icone, titre, sousTitre, large, children, note, aide }: {
    icone: ReactNode; titre: string; sousTitre?: string; large: 4 | 6 | 8 | 12; children: ReactNode; note?: ReactNode; aide: string;
}) {
    const idBulle = useId();
    return (
        <section className={`dv-verre dv-carte dv-l${large}`} tabIndex={0} aria-describedby={idBulle}>
            <Bulle id={idBulle} texte={aide} />
            <header className="dv-carte-entete">
                <span className="dv-puce" aria-hidden="true">{icone}</span>
                <div>
                    <h2>{titre}</h2>
                    {sousTitre && <p>{sousTitre}</p>}
                </div>
            </header>
            {children}
            {note && <p className="dv-note">{note}</p>}
        </section>
    );
}

/** Tuile de chiffre clé, en haut du tableau de bord. */
function Tuile({ icone, titre, valeur, unite, contexte, teinte, aide }: {
    icone: ReactNode; titre: string; valeur: string; unite?: string; contexte: ReactNode; teinte: number; aide: string;
}) {
    const idBulle = useId();
    return (
        <section className="dv-verre dv-tuile dv-l3" tabIndex={0} aria-describedby={idBulle}
            style={{ ['--teinte-a' as string]: PALETTE[teinte], ['--teinte-b' as string]: PALETTE[teinte + 2] }}>
            <Bulle id={idBulle} texte={aide} />
            <div className="dv-tuile-haut">
                <h2>{titre}</h2>
                <span className="dv-puce" aria-hidden="true">{icone}</span>
            </div>
            <p className="dv-tuile-valeur tabular">{valeur}{unite && <span>{unite}</span>}</p>
            <p className="dv-tuile-contexte">{contexte}</p>
        </section>
    );
}

function Variation({ actuel, precedent }: { actuel: number; precedent: number }) {
    if (precedent === 0) return <>Pas de point de comparaison</>;
    const ecart = actuel - precedent;
    if (ecart === 0) return <>Stable depuis fin du mois dernier</>;
    return (
        <><strong className={ecart > 0 ? 'dv-hausse' : 'dv-baisse'}>{ecart > 0 ? '▲' : '▼'} {fcfa(Math.abs(ecart))}</strong> depuis fin du mois dernier</>
    );
}

function segmentsEncours(parFile: Indicateurs['argent']['encours']['parFile']): Segment[] {
    const tries = parFile.filter(f => f.montant > 0).sort((a, b) => b.montant - a.montant);
    const principaux = tries.slice(0, ETAPES_ANNEAU).map((f, i) => ({
        cle: f.file, libelle: presentationEtape(f.file).libelle, valeur: f.montant,
        couleur: PALETTE[i], detail: `${fcfa(f.montant)} · ${nombre(f.nb)} dossiers`,
    }));
    const reste = tries.slice(ETAPES_ANNEAU);
    if (reste.length === 0) return principaux;
    const montant = reste.reduce((s, f) => s + f.montant, 0);
    const nb = reste.reduce((s, f) => s + f.nb, 0);
    return [...principaux, { cle: 'autres', libelle: 'Autres étapes', valeur: montant, couleur: PALETTE[9], detail: `${fcfa(montant)} · ${nombre(nb)} dossiers` }];
}

/** Ligne 1 : quatre chiffres clés. */
function ChiffresCles({ donnees }: { donnees: Indicateurs }) {
    const { encours, rembourse } = donnees.argent;
    const { traitement, client } = donnees.delais.delais;
    const enAttente = donnees.stock.pyramide.reduce((s, l) => s + l.total, 0);
    const tresAnciens = donnees.stock.pyramide.reduce((s, l) => s + (l.tranches[l.tranches.length - 1] ?? 0), 0);
    return (
        <>
            <Tuile icone={<Wallet size={18} />} titre="Encours à rembourser" aide={AIDES.encours} teinte={0} valeur={nombre(encours.brut)} unite="FCFA"
                contexte={<Variation actuel={encours.brut} precedent={encours.finMoisPrecedent} />} />
            <Tuile icone={<Banknote size={18} />} titre="Remboursé ce mois-ci" aide={AIDES.rembourse} teinte={2} valeur={nombre(rembourse.montant)} unite="FCFA"
                contexte={`${nombre(rembourse.nb)} chèques émis`} />
            <Tuile icone={<Timer size={18} />} titre="Délai de traitement" aide={AIDES.delai} teinte={1} valeur={nombre(traitement.mediane)} unite="j"
                contexte={<>Médiane · attente client {jours(client.mediane)}</>} />
            <Tuile icone={<Layers size={18} />} titre="Dossiers en attente" aide={AIDES.attente} teinte={4} valeur={nombre(enAttente)}
                contexte={<><strong className="dv-hausse">{nombre(tresAnciens)}</strong> depuis plus de 60 jours</>} />
        </>
    );
}

export function IndicateursCles({ donnees }: { donnees: Indicateurs }) {
    const { encours, retenue } = donnees.argent;
    const { respect } = donnees.delais;
    const { pyramide, flux } = donnees.stock;
    const { litiges } = donnees.risques;
    const solde = flux.slice(-3).reduce((s, m) => s + m.entrees - m.sorties, 0);

    return (
        <>
        <div className="dv-grille">
            <ChiffresCles donnees={donnees} />

            <Carte large={8} aide={AIDES.flux} icone={<TrendingUp size={18} />} titre="Entrées et sorties sur 12 mois" sousTitre="Dossiers reçus, dossiers sortis et stock en fin de mois"
                note={solde > 0 ? <>Sur 3 mois, <strong>{nombre(solde)} dossiers de plus sont entrés que sortis</strong> : le stock grossit.</>
                    : solde < 0 ? <>Sur 3 mois, {nombre(-solde)} dossiers de plus sont sortis qu&apos;entrés : le stock se résorbe.</> : <>Entrées et sorties s&apos;équilibrent sur 3 mois.</>}>
                <ul className="dv-legende">
                    <li><span className="dv-pastille" style={{ background: 'linear-gradient(var(--dv-entrees-a), var(--dv-entrees-b))' }} />Entrées</li>
                    <li><span className="dv-pastille" style={{ background: 'linear-gradient(var(--dv-sorties-a), var(--dv-sorties-b))' }} />Sorties</li>
                    <li><span className="dv-trait" />Stock</li>
                </ul>
                <GraphiqueFlux points={flux.map(m => ({ cle: m.mois, libelle: moisCourt(m.mois), entrees: m.entrees, sorties: m.sorties, stock: m.stockFin }))} />
            </Carte>

            <Carte large={4} aide={AIDES.repartition} icone={<PieChart size={18} />} titre="Où se trouve l'encours" sousTitre={`${nombre(encours.nbDossiers)} dossiers non clôturés`}>
                <AnneauEncours encours={encours} />
            </Carte>

            <Carte large={4} aide={AIDES.respect} icone={<Target size={18} />} titre={`Traités en moins de ${respect.cible} jours`} sousTitre="Réception → transmission compta"
                note={`${nombre(respect.nbHorsDelai)} dossiers hors délai sur ${nombre(respect.nb)}.`}>
                <div className={`dv-jauge-bloc ${respect.taux !== null && respect.taux < SEUIL_RESPECT ? 'is-alerte' : ''}`}>
                    <Jauge pourcentage={respect.taux} libelle="Dossiers traités dans le délai cible" />
                </div>
                <MiniColonnes format={pourcent} points={respect.parMois.map(m => ({ cle: m.mois, libelle: moisCourt(m.mois), valeur: m.taux }))} />
            </Carte>

            <Carte large={8} aide={AIDES.anciennete} icone={<Hourglass size={18} />} titre="Ancienneté des dossiers en attente" sousTitre="Par file, en jours ouvrés hors suspensions — cliquez une file pour l'ouvrir">
                <BarresEmpilees libellesParts={LIBELLES_TRANCHES} couleurs={COULEURS_ANCIENNETE}
                    lignes={pyramide.map(l => ({
                        cle: l.file, total: l.total, parts: l.tranches,
                        libelle: <Link href={`/attente?file=${l.file}`}>{FILES_ATTENTE.find(f => f.key === l.file)?.label ?? l.file}</Link>,
                    }))} />
            </Carte>

            <Carte large={6} aide={AIDES.retenue} icone={<Percent size={18} />} titre="Taux de retenue" sousTitre={`Sur ${nombre(retenue.nb)} dossiers clôturés`}
                note={`En grisé : moins de ${MIN_DOSSIERS_ARMATEUR} dossiers, à interpréter avec prudence.`}>
                <p className="dv-gros tabular">{pourcent(retenue.taux)}<span>{fcfa(retenue.montantRetenu)} retenus sur {fcfa(retenue.montantCaution)}</span></p>
                <Classement vide="Aucun dossier clôturé sur la période." decalageCouleur={0}
                    lignes={retenue.parArmateur.slice(0, TAILLE_TOP).map(l => ({
                        cle: l.armateur, libelle: l.armateur, valeur: l.taux ?? 0, affichage: pourcent(l.taux),
                        detail: `${fcfa(l.montantRetenu)} · ${nombre(l.nb)} dossiers`, attenue: l.faibleVolume,
                    }))} />
            </Carte>

            <Carte large={6} aide={AIDES.detention} icone={<Container size={18} />} titre="Frais de détention" sousTitre="Coût moyen par dossier, par armateur">
                <p className="dv-gros tabular">{pourcent(litiges.detention.taux)}<span>des dossiers · {fcfa(litiges.detention.montantMoyen)} en moyenne</span></p>
                <Classement vide="Aucun armateur avec assez de dossiers." decalageCouleur={3}
                    lignes={litiges.parArmateur.slice(0, TAILLE_TOP).map(l => ({
                        cle: l.nom, libelle: l.nom, valeur: l.montantMoyen, affichage: nombre(l.montantMoyen),
                        detail: `FCFA par dossier · détention sur ${pourcent(l.taux)} de ses ${nombre(l.nb)} dossiers`,
                    }))} />
            </Carte>
        </div>
        <Glossaire cible={respect.cible} />
        </>
    );
}

/**
 * « Comment lire ces indicateurs » : les explications des bulles d'aide, réunies
 * pour le document imprimé (une feuille ne se survole pas). Masqué à l'écran.
 */
function Glossaire({ cible }: { cible: number }) {
    const entrees: { titre: string; aide: string }[] = [
        { titre: 'Encours à rembourser', aide: AIDES.encours },
        { titre: 'Remboursé ce mois-ci', aide: AIDES.rembourse },
        { titre: 'Délai de traitement', aide: AIDES.delai },
        { titre: 'Dossiers en attente', aide: AIDES.attente },
        { titre: 'Entrées et sorties sur 12 mois', aide: AIDES.flux },
        { titre: "Où se trouve l'encours", aide: AIDES.repartition },
        { titre: `Traités en moins de ${cible} jours`, aide: AIDES.respect },
        { titre: 'Ancienneté des dossiers en attente', aide: AIDES.anciennete },
        { titre: 'Taux de retenue', aide: AIDES.retenue },
        { titre: 'Frais de détention', aide: AIDES.detention },
    ];
    return (
        <section className="dv-glossaire" aria-label="Comment lire ces indicateurs">
            <h2>Comment lire ces indicateurs</h2>
            <dl>
                {entrees.map(e => (
                    <div key={e.titre}>
                        <dt>{e.titre}</dt>
                        <dd>{e.aide}</dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}

function AnneauEncours({ encours }: { encours: Indicateurs['argent']['encours'] }) {
    const segments = segmentsEncours(encours.parFile);
    if (segments.length === 0) return <p className="dv-vide">Aucun encours sur la période.</p>;
    const millions = encours.brut / 1_000_000;
    return (
        <div className="dv-anneau-bloc">
            <Anneau segments={segments} centre={`${millions >= 10 ? Math.round(millions) : millions.toFixed(1)} M`} sousCentre="FCFA" />
            <ul className="dv-legende dv-legende-colonne">
                {segments.map(s => (
                    <li key={s.cle} title={s.detail}>
                        <span className="dv-pastille" style={{ background: s.couleur }} />
                        <span className="dv-legende-libelle">{s.libelle}</span>
                        <span className="tabular">{Math.round((s.valeur / encours.brut) * 100)} %</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}
