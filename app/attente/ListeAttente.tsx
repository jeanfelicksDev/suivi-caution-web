'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, ArrowUp, ArrowUpDown, CheckCircle2, Clock, Loader2, Search, X } from 'lucide-react';
import { Badge } from '@/app/components/ui/Badge';
import type { BadgeTone } from '@/app/components/ui/Badge';
import { Button } from '@/app/components/ui/Button';
import { useFeedback } from '@/app/components/ui/Toast';
import {
    SEUIL_ATTENTE_ALERTE, SEUIL_ATTENTE_CRITIQUE,
    calculerJoursAttente, dateIsoDuJour, formaterDateCourte, lireDateIso, niveauAttente,
} from '@/app/lib/attente';
import type { FileAttente, NiveauAttente } from '@/app/lib/attente';
import { rafraichirCompteursAttente } from '@/app/lib/attente-counts';
import { useHauteurEnVariable } from './useHauteurEnVariable';

type DossierAttente = {
    id: number;
    num_facture_caution: string | null;
    date_debut: string | null;
    armateur: string | null;
    client_nom: string | null;
    date_suspendu?: string | null;
    date_fin_suspension?: string | null;
};

type LigneAttente = DossierAttente & { joursAttente: number | null };

type ColonneTri = 'facture' | 'client' | 'armateur' | 'debut' | 'attente';
type Tri = { colonne: ColonneTri; sens: 'asc' | 'desc' };
type EtatChargement = 'chargement' | 'pret' | 'erreur';

/** Sens appliqué au premier clic sur une colonne : les attentes longues et les dates anciennes d'abord. */
const SENS_INITIAL: Record<ColonneTri, Tri['sens']> = {
    facture: 'asc', client: 'asc', armateur: 'asc', debut: 'asc', attente: 'desc',
};

const TON_PAR_NIVEAU: Record<NiveauAttente, BadgeTone> = {
    normal: 'neutral', alerte: 'warning', critique: 'danger',
};

function normaliser(texte: string): string {
    return texte.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function pluriel(n: number, mot: string): string {
    return `${n} ${mot}${n > 1 ? 's' : ''}`;
}

function minusculeInitiale(texte: string): string {
    return texte.charAt(0).toLowerCase() + texte.slice(1);
}

function filtrerLignes(lignes: LigneAttente[], filtre: string): LigneAttente[] {
    const recherche = normaliser(filtre.trim());
    if (!recherche) return lignes;
    return lignes.filter(l =>
        [l.num_facture_caution, l.client_nom, l.armateur].some(v => v && normaliser(v).includes(recherche)),
    );
}

function valeurTri(ligne: LigneAttente, colonne: ColonneTri): string | number | null {
    switch (colonne) {
        case 'facture': return ligne.num_facture_caution;
        case 'client': return ligne.client_nom;
        case 'armateur': return ligne.armateur;
        case 'debut': return lireDateIso(ligne.date_debut)?.getTime() ?? null;
        case 'attente': return ligne.joursAttente;
    }
}

/** Tri stable ; les valeurs manquantes restent en fin de liste quel que soit le sens. */
function trierLignes(lignes: LigneAttente[], tri: Tri): LigneAttente[] {
    const facteur = tri.sens === 'asc' ? 1 : -1;
    return [...lignes].sort((a, b) => {
        const va = valeurTri(a, tri.colonne);
        const vb = valeurTri(b, tri.colonne);
        if (va === null || va === '') return vb === null || vb === '' ? 0 : 1;
        if (vb === null || vb === '') return -1;
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * facteur;
        return String(va).localeCompare(String(vb), 'fr', { numeric: true }) * facteur;
    });
}

export default function ListeAttente({ file }: { file: FileAttente }) {
    const { notify, confirm } = useFeedback();
    const [dossiers, setDossiers] = useState<DossierAttente[]>([]);
    const [etat, setEtat] = useState<EtatChargement>('chargement');
    const [versionChargement, setVersionChargement] = useState(0);
    const [filtre, setFiltre] = useState('');
    const refEntete = useHauteurEnVariable('--attente-entete');
    const [tri, setTri] = useState<Tri>({ colonne: 'attente', sens: 'desc' });
    const [selection, setSelection] = useState<ReadonlySet<number>>(() => new Set());
    const [dateFin, setDateFin] = useState(dateIsoDuJour);
    const [enregistrement, setEnregistrement] = useState(false);
    const [aujourdhui] = useState(() => new Date());

    useEffect(() => {
        const controleur = new AbortController();
        fetch(`/api/attente?type=${file.key}`, { signal: controleur.signal, cache: 'no-store' })
            .then(res => {
                if (!res.ok) throw new Error(`Chargement de la file ${file.key} impossible (${res.status})`);
                return res.json() as Promise<{ dossiers?: DossierAttente[] }>;
            })
            .then(data => {
                setDossiers(data.dossiers ?? []);
                setEtat('pret');
            })
            .catch(erreur => {
                if (controleur.signal.aborted) return;
                console.error(erreur);
                setEtat('erreur');
            });
        return () => controleur.abort();
    }, [file.key, versionChargement]);

    const recharger = () => {
        setEtat('chargement');
        setVersionChargement(v => v + 1);
    };

    const lignes = useMemo<LigneAttente[]>(
        () => dossiers.map(d => ({
            ...d,
            joursAttente: calculerJoursAttente(d.date_debut, d.date_suspendu, d.date_fin_suspension, aujourdhui),
        })),
        [dossiers, aujourdhui],
    );
    const visibles = useMemo(() => trierLignes(filtrerLignes(lignes, filtre), tri), [lignes, filtre, tri]);
    // Seuls les dossiers visibles comptent : un dossier masqué par le filtre n'est jamais modifié.
    const selectionVisible = visibles.filter(l => selection.has(l.id));
    const toutSelectionne = visibles.length > 0 && selectionVisible.length === visibles.length;
    const selectionPartielle = selectionVisible.length > 0 && !toutSelectionne;

    const basculer = (id: number) => {
        setSelection(prec => {
            const suivante = new Set(prec);
            if (suivante.has(id)) suivante.delete(id);
            else suivante.add(id);
            return suivante;
        });
    };

    const basculerTout = () => {
        setSelection(prec => {
            const suivante = new Set(prec);
            visibles.forEach(l => (toutSelectionne ? suivante.delete(l.id) : suivante.add(l.id)));
            return suivante;
        });
    };

    const trierPar = (colonne: ColonneTri) => {
        setTri(prec => prec.colonne === colonne
            ? { colonne, sens: prec.sens === 'asc' ? 'desc' : 'asc' }
            : { colonne, sens: SENS_INITIAL[colonne] });
    };

    const enregistrerDate = async () => {
        const cibles = selectionVisible;
        const dateChoisie = lireDateIso(dateFin);
        if (cibles.length === 0) return;
        if (!dateChoisie) {
            notify('warning', `Choisissez la ${minusculeInitiale(file.labelFin)} avant d'enregistrer.`);
            return;
        }

        const anterieurs = cibles.filter(l => {
            const debut = lireDateIso(l.date_debut);
            return debut !== null && dateChoisie < debut;
        }).length;
        const avertissement = anterieurs > 0
            ? ` Attention : cette date est antérieure à la date d'entrée de ${pluriel(anterieurs, 'dossier')}.`
            : '';

        const accepte = await confirm({
            title: `Enregistrer la ${minusculeInitiale(file.labelFin)} pour ${pluriel(cibles.length, 'dossier')} ?`,
            message: `Date saisie : ${formaterDateCourte(dateFin)}. Ces dossiers sortiront de la file « ${file.label} ».${avertissement}`,
            confirmLabel: 'Enregistrer',
        });
        if (!accepte) return;

        setEnregistrement(true);
        try {
            const res = await fetch('/api/attente', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ type: file.key, ids: cibles.map(l => l.id), date_fin: dateFin }),
            });
            if (!res.ok) throw new Error(`Mise à jour refusée (${res.status})`);
            notify('success', `${pluriel(cibles.length, 'dossier')} mis à jour : ${minusculeInitiale(file.labelFin)} au ${formaterDateCourte(dateFin)}.`);
            setSelection(new Set());
            recharger();
            void rafraichirCompteursAttente();
        } catch (erreur) {
            console.error(erreur);
            notify('error', "L'enregistrement a échoué. Aucun dossier n'a été modifié, réessayez.");
        } finally {
            setEnregistrement(false);
        }
    };

    const critiques = visibles.filter(l => l.joursAttente !== null && niveauAttente(l.joursAttente) === 'critique').length;
    const enAlerte = visibles.filter(l => l.joursAttente !== null && niveauAttente(l.joursAttente) === 'alerte').length;

    return (
        <>
            <section className="attente-panneau" data-file={file.key} aria-label={`File : ${file.label}`}>
                <div className="attente-entete" ref={refEntete}>
                    <p className="attente-description">
                        <strong>{file.label}</strong> · {file.description}
                    </p>
                    <div className="attente-barre">
                        <div className="attente-recherche">
                            <Search size={16} aria-hidden="true" />
                            <input
                                type="search"
                                value={filtre}
                                onChange={e => setFiltre(e.target.value)}
                                placeholder="Filtrer : n° facture, client, armateur"
                                aria-label="Filtrer les dossiers"
                            />
                        </div>
                        {etat === 'pret' && lignes.length > 0 && (
                            <p className="attente-resume" aria-live="polite">
                                {filtre.trim() ? `${visibles.length} sur ${pluriel(lignes.length, 'dossier')}` : pluriel(lignes.length, 'dossier')}
                                {critiques > 0 && <Badge tone="danger">{critiques} au-delà de {SEUIL_ATTENTE_CRITIQUE} j</Badge>}
                                {enAlerte > 0 && <Badge tone="warning">{enAlerte} au-delà de {SEUIL_ATTENTE_ALERTE} j</Badge>}
                            </p>
                        )}
                    </div>
                </div>

                {etat === 'chargement' && (
                    <EtatVide icone={<Loader2 size={24} className="animate-spin" />} titre="Chargement des dossiers…" />
                )}
                {etat === 'erreur' && (
                    <EtatVide
                        titre="Impossible de charger cette file."
                        detail="Vérifiez la connexion puis réessayez."
                        action={<Button variant="secondary" onClick={recharger}>Réessayer</Button>}
                    />
                )}
                {etat === 'pret' && lignes.length === 0 && (
                    <EtatVide
                        icone={<CheckCircle2 size={28} color="var(--success)" />}
                        titre="Aucun dossier en attente dans cette file."
                    />
                )}
                {etat === 'pret' && lignes.length > 0 && visibles.length === 0 && (
                    <EtatVide
                        titre={`Aucun dossier ne correspond à « ${filtre.trim()} ».`}
                        action={<Button variant="secondary" icon={<X size={16} />} onClick={() => setFiltre('')}>Effacer le filtre</Button>}
                    />
                )}

                {etat === 'pret' && visibles.length > 0 && (
                    <table className="data-table attente-table">
                        <thead>
                            <tr>
                                <th scope="col" className="attente-col-check">
                                    <input
                                        type="checkbox"
                                        checked={toutSelectionne}
                                        ref={el => { if (el) el.indeterminate = selectionPartielle; }}
                                        onChange={basculerTout}
                                        aria-label="Sélectionner tous les dossiers affichés"
                                    />
                                </th>
                                <EnTeteTriable colonne="facture" tri={tri} onTrier={trierPar}>N° facture</EnTeteTriable>
                                <EnTeteTriable colonne="client" tri={tri} onTrier={trierPar}>Client</EnTeteTriable>
                                <EnTeteTriable colonne="armateur" tri={tri} onTrier={trierPar}>Armateur</EnTeteTriable>
                                <EnTeteTriable colonne="debut" tri={tri} onTrier={trierPar}>{file.labelDebut}</EnTeteTriable>
                                <EnTeteTriable colonne="attente" tri={tri} onTrier={trierPar}>Attente</EnTeteTriable>
                                <th scope="col"><span className="sr-only">Ouvrir le dossier</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibles.map(ligne => (
                                <LigneDossier
                                    key={ligne.id}
                                    ligne={ligne}
                                    estSelectionnee={selection.has(ligne.id)}
                                    onBasculer={basculer}
                                />
                            ))}
                        </tbody>
                    </table>
                )}

                <p className="attente-legende">
                    <Clock size={12} aria-hidden="true" />
                    <span>
                        Attente en jours ouvrés depuis l&apos;entrée dans la file, hors week-ends, jours fériés et suspensions.
                        Orange au-delà de {SEUIL_ATTENTE_ALERTE} j, rouge au-delà de {SEUIL_ATTENTE_CRITIQUE} j.
                        {etat === 'pret' && visibles.length > 0 && ' Cochez des dossiers pour saisir leur date de retour en une fois.'}
                    </span>
                </p>
            </section>

            {selectionVisible.length > 0 && (
                <div className="attente-action" role="region" aria-label="Action sur les dossiers sélectionnés">
                    <span className="attente-action-compte">
                        <strong className="tabular">{selectionVisible.length}</strong>{' '}
                        {selectionVisible.length > 1 ? 'dossiers sélectionnés' : 'dossier sélectionné'}
                    </span>
                    <label htmlFor="attente-date-fin" className="attente-action-label">{file.labelFin}</label>
                    <input
                        id="attente-date-fin"
                        type="date"
                        value={dateFin}
                        onChange={e => setDateFin(e.target.value)}
                        className="attente-action-date"
                    />
                    <Button variant="ghost" size="sm" onClick={() => setDateFin(dateIsoDuJour())}>Aujourd&apos;hui</Button>
                    <span className="attente-action-espace" />
                    <Button variant="secondary" onClick={() => setSelection(new Set())}>Désélectionner</Button>
                    <Button variant="primary" icon={<CheckCircle2 size={16} />} isLoading={enregistrement} onClick={enregistrerDate}>
                        Enregistrer la date
                    </Button>
                </div>
            )}
        </>
    );
}

function LigneDossier({ ligne, estSelectionnee, onBasculer }: {
    ligne: LigneAttente;
    estSelectionnee: boolean;
    onBasculer: (id: number) => void;
}) {
    const numero = ligne.num_facture_caution ?? '';
    return (
        <tr className={estSelectionnee ? 'is-selected' : undefined} onClick={() => onBasculer(ligne.id)}>
            <td className="attente-col-check">
                <input
                    type="checkbox"
                    checked={estSelectionnee}
                    onChange={() => onBasculer(ligne.id)}
                    onClick={e => e.stopPropagation()}
                    aria-label={`Sélectionner le dossier ${numero}`}
                />
            </td>
            <td className="attente-facture">{numero || '—'}</td>
            <td className="attente-texte attente-col-client" title={ligne.client_nom ?? undefined}>{ligne.client_nom || '—'}</td>
            <td className="attente-texte" title={ligne.armateur ?? undefined}>{ligne.armateur || '—'}</td>
            <td className="tabular">{formaterDateCourte(ligne.date_debut)}</td>
            <td><BadgeAttente jours={ligne.joursAttente} /></td>
            <td className="attente-col-ouvrir">
                {numero && (
                    <Link
                        href={`/?facture=${encodeURIComponent(numero)}`}
                        onClick={e => e.stopPropagation()}
                        className="btn btn-ghost btn-sm"
                        aria-label={`Ouvrir le dossier ${numero}`}
                    >
                        Ouvrir <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                )}
            </td>
        </tr>
    );
}

function BadgeAttente({ jours }: { jours: number | null }) {
    if (jours === null) return <span className="attente-sans-date">—</span>;
    const niveau = niveauAttente(jours);
    return (
        <Badge
            tone={TON_PAR_NIVEAU[niveau]}
            className="tabular"
            icon={niveau === 'normal' ? undefined : <Clock size={12} aria-hidden="true" />}
        >
            {jours} j
        </Badge>
    );
}

function EnTeteTriable({ colonne, tri, onTrier, children }: {
    colonne: ColonneTri;
    tri: Tri;
    onTrier: (colonne: ColonneTri) => void;
    children: ReactNode;
}) {
    const estActive = tri.colonne === colonne;
    const ariaSort = estActive ? (tri.sens === 'asc' ? 'ascending' : 'descending') : 'none';
    const fleche = !estActive
        ? <ArrowUpDown size={12} className="attente-tri-inactif" aria-hidden="true" />
        : tri.sens === 'asc'
            ? <ArrowUp size={12} aria-hidden="true" />
            : <ArrowDown size={12} aria-hidden="true" />;
    return (
        <th scope="col" aria-sort={ariaSort}>
            <button type="button" className="attente-tri" onClick={() => onTrier(colonne)}>
                {children}
                {fleche}
            </button>
        </th>
    );
}

function EtatVide({ icone, titre, detail, action }: {
    icone?: ReactNode;
    titre: string;
    detail?: string;
    action?: ReactNode;
}) {
    return (
        <div className="attente-etat" role="status">
            {icone && <span aria-hidden="true">{icone}</span>}
            <p className="attente-etat-titre">{titre}</p>
            {detail && <p>{detail}</p>}
            {action}
        </div>
    );
}
