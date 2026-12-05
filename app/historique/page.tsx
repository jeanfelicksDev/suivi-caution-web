'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import { Search, RefreshCw, FileText, X, User, Printer, Download, Trash2, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import ArmateurSelect from '@/app/components/ArmateurSelect';
import TransmissionReport from '@/app/components/TransmissionReport';
import PartenaireCombobox from '@/app/components/PartenaireCombobox';
import PartenaireSelect from '@/app/components/PartenaireSelect';
import PartenaireModal from '@/app/components/PartenaireModal';
import ComptaReport from '@/app/components/ComptaReport';
import * as XLSX from 'xlsx';
import { Badge } from '@/app/components/ui/Badge';
import type { BadgeTone } from '@/app/components/ui/Badge';
import { useFeedback } from '@/app/components/ui/Toast';

interface DossierRow {
    id: number;
    num_facture_caution: string | null;
    num_bl: string | null;
    montant_caution: number | null;
    montant_final: number | null;
    armateur: string | null;
    client_nom: string | null;
    transitaire_nom: string | null;
    mandataire_nom?: string | null;
    date_reception: string | null;
    date_transmission_ligne: string | null;
    date_mise_litige: string | null;
    date_suspendu: string | null;
    date_fin_suspension: string | null;
    date_retour_ligne: string | null;
    date_piece_caisse: string | null;
    date_1er_signature: string | null;
    date_2e_signature: string | null;
    date_cloture: string | null;
    date_transmission_compta: string | null;
    date_cheque: string | null;
    date_trans_sce_detention: string | null;
    date_mise_avoir: string | null;
    date_trans_rec: string | null;
    num_cheque: string | null;
}

/* ── Définition des étapes ─────────────────────────────────────────── */
const ETAPES = [
    { value: '', label: '—' },
    { value: 'date_reception', label: 'Demande Reçu' },
    { value: 'date_transmission_ligne', label: 'Transmission à l’armateur' },
    { value: 'date_mise_litige', label: 'Mise en Litige sans détention' },
    { value: 'date_trans_sce_detention', label: 'Mise en Litige Service détention' },
    { value: 'date_mise_avoir', label: 'Traitement de l’avoir' },
    { value: 'date_trans_rec', label: 'Contrôle Sce recouvrement' },
    { value: 'date_suspendu', label: 'Remboursement suspendue' },
    { value: 'date_1er_signature', label: 'Transmission pour 1ère signature' },
    { value: 'date_2e_signature', label: 'Transmission pour 2ème signature' },
    { value: 'date_piece_caisse', label: 'Pièce de caisse établie' },
    { value: 'date_transmission_compta', label: 'Transmission à la compta' },
    { value: 'date_cheque', label: 'Chèque émis' },
    { value: 'date_cloture', label: 'Clôturé sans chèque' },
] as const;

/**
 * Ton du badge par étape — la couleur porte un sens :
 * brand = circuit normal, warning = à surveiller, danger = bloquant,
 * success = chèque émis, neutral = reçu ou clôturé sans suite.
 */
const ETAPE_TONES: Record<string, BadgeTone> = {
    date_reception: 'neutral',
    date_transmission_ligne: 'brand',
    date_mise_litige: 'warning',
    date_trans_sce_detention: 'warning',
    date_mise_avoir: 'brand',
    date_trans_rec: 'warning',
    date_suspendu: 'danger',
    date_1er_signature: 'brand',
    date_2e_signature: 'brand',
    date_piece_caisse: 'brand',
    date_transmission_compta: 'brand',
    date_cheque: 'success',
    date_cloture: 'neutral',
};

/** Couleurs (tokens) associées à un ton, pour les éléments qui ne sont pas des badges. */
const TONE_COLORS: Record<BadgeTone, { bg: string; color: string }> = {
    neutral: { bg: 'var(--gray-100)', color: 'var(--gray-600)' },
    brand: { bg: 'var(--accent-bg)', color: 'var(--accent)' },
    success: { bg: 'var(--success-bg)', color: 'var(--success-fg)' },
    warning: { bg: 'var(--warning-bg)', color: 'var(--warning-fg)' },
    danger: { bg: 'var(--danger-bg)', color: 'var(--danger-fg)' },
    info: { bg: 'var(--info-bg)', color: 'var(--info-fg)' },
};

function getEtapeColors(etape: string): { bg: string; color: string } | undefined {
    const tone = ETAPE_TONES[etape];
    return tone ? TONE_COLORS[tone] : undefined;
}

/** Détermine l'étape courante d'un dossier côté client (pour affichage badge) */
const ETAPE_SEQUENCE = [
    'date_reception',
    'date_transmission_ligne',
    'date_mise_litige',
    'date_trans_sce_detention',
    'date_mise_avoir',
    'date_trans_rec',
    'date_suspendu',
    'date_1er_signature',
    'date_2e_signature',
    'date_piece_caisse',
    'date_transmission_compta',
    'date_cheque',
    'date_cloture',
] as const;

function getEtapeCourante(row: DossierRow): { value: string; label: string } {
    let current = { value: '', label: '—' };
    for (const field of ETAPE_SEQUENCE) {
        if (row[field as keyof DossierRow]) {
            const found = ETAPES.find(e => e.value === field);
            if (found) current = { value: found.value, label: found.label };
        }
    }
    
    // Règle stricte: Si num_cheque est non vide, c'est l'étape "Chèque émis"
    if (row.num_cheque) {
        current = { value: 'date_cheque', label: 'Chèque émis' };
    } else if (row.date_cloture && !row.num_cheque) {
        current = { value: 'date_cloture', label: 'Clôturé sans chèque' };
    }

    return current;
}

/* ── Filtres initiaux ─────────────────────────────────────────────── */
const emptyFilters = {
    numFacture: '',
    numBl: '',
    client: '',
    transitaire: '',
    armateur: '',
    etape: '',
    dateFrom: '',
    dateTo: '',
};

/* ── Page ─────────────────────────────────────────────────────────── */
export default function HistoriquePage() {
    const { notify } = useFeedback();
    // Chargement initial depuis sessionStorage
    const initFilters = (): typeof emptyFilters => {
        if (typeof window === 'undefined') return emptyFilters;
        try {
            const saved = sessionStorage.getItem('historique_filters');
            return saved ? { ...emptyFilters, ...JSON.parse(saved) } : emptyFilters;
        } catch { return emptyFilters; }
    };
    const initRows = (): DossierRow[] => {
        if (typeof window === 'undefined') return [];
        try {
            const saved = sessionStorage.getItem('historique_rows');
            return saved ? JSON.parse(saved) : [];
        } catch { return []; }
    };
    const initSearched = (): boolean => {
        if (typeof window === 'undefined') return false;
        return sessionStorage.getItem('historique_searched') === 'true';
    };

    const [filters, setFilters] = useState(initFilters);
    const [rows, setRows] = useState<DossierRow[]>(initRows);
    const [loading, setLoading] = useState(false);
    const [searched, setSearched] = useState(initSearched);
    const [error, setError] = useState<string | null>(null);
    const [showTransmissionReport, setShowTransmissionReport] = useState(false);
    const [showComptaReport, setShowComptaReport] = useState(false);
    const [partenaireModal, setPartenaireModal] = useState<{ open: boolean; id?: number }>({ open: false });

    // Sauvegarde automatique dans sessionStorage à chaque changement
    useEffect(() => {
        sessionStorage.setItem('historique_filters', JSON.stringify(filters));
    }, [filters]);
    useEffect(() => {
        sessionStorage.setItem('historique_rows', JSON.stringify(rows));
    }, [rows]);
    useEffect(() => {
        sessionStorage.setItem('historique_searched', String(searched));
    }, [searched]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        setFilters(prev => ({ ...prev, [e.target.name]: e.target.value }));
    };

    const doSearch = useCallback(async (e?: React.FormEvent) => {
        if (e) e.preventDefault();
        setLoading(true);
        setError(null);
        try {
            const params = new URLSearchParams();
            if (filters.numFacture) params.set('numFacture', filters.numFacture);
            if (filters.numBl) params.set('numBl', filters.numBl);
            if (filters.client) params.set('client', filters.client);
            if (filters.transitaire) params.set('transitaire', filters.transitaire);
            if (filters.armateur) params.set('armateur', filters.armateur);
            if (filters.etape) params.set('etape', filters.etape);
            if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
            if (filters.dateTo) params.set('dateTo', filters.dateTo);

            const res = await fetch(`/api/dossiers?${params.toString()}`);
            if (!res.ok) throw new Error();
            const data = await res.json();
            setRows(data);
            setSearched(true);
        } catch {
            setError('Impossible de contacter le serveur.');
        } finally {
            setLoading(false);
        }
    }, [filters]);

    // Au retour sur la page, la liste mémorisée s'affiche aussitôt puis est rechargée depuis
    // le serveur : un dossier supprimé ou modifié entre-temps n'y reste pas en l'état.
    const listeRafraichie = useRef(false);
    useEffect(() => {
        if (listeRafraichie.current || !searched) return;
        listeRafraichie.current = true;
        void doSearch();
    }, [searched, doSearch]);

    const doReset = () => {
        setFilters(emptyFilters);
        setRows([]);
        setSearched(false);
        setError(null);
        sessionStorage.removeItem('historique_filters');
        sessionStorage.removeItem('historique_rows');
        sessionStorage.removeItem('historique_searched');
    };

    const fmt = (v: number | null) =>
        v != null ? v.toLocaleString('fr-FR') + ' FCFA' : '—';


    const etapeLabel = ETAPES.find(e => e.value === filters.etape)?.label || '';

    const handleExportExcel = () => {
        if (rows.length === 0) return;
        
        // Préparation des données pour l'export
        const exportData = rows.map(row => {
            const etape = getEtapeCourante(row);
            return {
                'Date Réception': row.date_reception ? new Date(row.date_reception).toLocaleDateString('fr-FR') : '',
                'N° Facture': row.num_facture_caution || '',
                'N° BL': row.num_bl || '',
                'Montant Caution': row.montant_caution || 0,
                'Montant Final': row.montant_final || 0,
                'Armateur': row.armateur || '',
                'Client': row.client_nom || '',
                'Transitaire': row.transitaire_nom || '',
                'Mandataire': row.mandataire_nom || ''
            };
        });

        const worksheet = XLSX.utils.json_to_sheet(exportData);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, "Historique");

        // Génération du fichier
        XLSX.writeFile(workbook, `Historique_Dossiers_${new Date().toISOString().split('T')[0]}.xlsx`);
    };

    return (
        <div className="container" style={{ maxWidth: 1350 }}>

            {/* Zone sticky : en-tête + filtres */}
            <div style={{
                position: 'sticky', top: 'var(--haut-fixe, 0px)', zIndex: 100,
                background: 'var(--background)',
                padding: '0.75rem 0 0.25rem 0',
                marginBottom: '0.75rem',
            }}>

                {/* En-tête */}
                <header style={{ marginBottom: '1rem' }}>
                    <h1 style={{
                        fontSize: 'var(--fs-xl)', marginBottom: '0.2rem',
                        background: 'linear-gradient(90deg, var(--primary) 0%, var(--accent) 100%)',
                        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text',
                    }}>
                        Historique des Dossiers
                    </h1>
                    <p style={{ color: 'var(--text-muted)', fontSize: 'var(--fs-base)' }}>
                        Filtrez et consultez tous les dossiers de caution enregistrés.
                    </p>
                </header>

                {/* Formulaire de filtres */}
                <section className="card" style={{ marginBottom: '1.25rem', borderTop: '4px solid var(--accent)' }}>
                    <form onSubmit={doSearch}>

                        {/* Ligne 1 : 4 champs texte */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.75rem', marginBottom: '0.75rem' }}>
                            <div>
                                <label>N° Facture</label>
                                <input type="text" name="numFacture" value={filters.numFacture}
                                    onChange={handleChange} placeholder="ex: FI01202158" autoComplete="off" />
                            </div>
                            <div>
                                <label>N° BL</label>
                                <input type="text" name="numBl" value={filters.numBl}
                                    onChange={handleChange} placeholder="ex: MSCUX123456" autoComplete="off" />
                            </div>
                            <div>
                                <label style={{ textTransform: 'uppercase' }}>Client</label>
                                <PartenaireCombobox
                                    name="client"
                                    value={filters.client}
                                    onChange={(val) => setFilters(prev => ({ ...prev, client: val }))}
                                    type="client"
                                    onManage={(id) => setPartenaireModal({ open: true, id })}
                                    placeholder="NOM DU CLIENT"
                                    formData={filters}
                                />
                            </div>
                            <div>
                                <label style={{ textTransform: 'uppercase' }}>Transitaire</label>
                                <PartenaireCombobox
                                    name="transitaire"
                                    value={filters.transitaire}
                                    onChange={(val) => setFilters(prev => ({ ...prev, transitaire: val }))}
                                    type="transitaire"
                                    onManage={(id) => setPartenaireModal({ open: true, id })}
                                    placeholder="NOM DU TRANSITAIRE"
                                    formData={filters}
                                />
                            </div>
                        </div>

                        {/* Ligne 2 : Période + Armateur + Étape + boutons */}
                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-end', marginBottom: '0.75rem' }}>
                            <div>
                                <label>
                                    {filters.etape 
                                        ? `Période de ${ETAPES.find(e => e.value === filters.etape)?.label || 'Traitement'} Du :`
                                        : 'Période De Réception Du :'
                                    }
                                </label>
                                <input type={filters.dateFrom ? "date" : "text"} name="dateFrom" value={filters.dateFrom} onChange={handleChange}
                                    onFocus={(e) => (e.target.type = "date")}
                                    onBlur={(e) => !filters.dateFrom && (e.target.type = "text")}
                                    placeholder="JJ/MM/AAAA"
                                    className={filters.dateFrom ? 'has-value' : ''}
                                    style={{ borderRadius: 'var(--radius-control)' }} />
                            </div>
                            <div>
                                <label>Au :</label>
                                <input type={filters.dateTo ? "date" : "text"} name="dateTo" value={filters.dateTo} onChange={handleChange}
                                    onFocus={(e) => (e.target.type = "date")}
                                    onBlur={(e) => !filters.dateTo && (e.target.type = "text")}
                                    placeholder="JJ/MM/AAAA"
                                    className={filters.dateTo ? 'has-value' : ''}
                                    style={{ borderRadius: 'var(--radius-control)' }} />
                            </div>

                            {/* Combobox Armateur */}
                            <div style={{ flex: '0 0 170px' }}>
                                <label>Armateur</label>
                                <ArmateurSelect
                                    value={filters.armateur}
                                    onChange={(val) => setFilters(prev => ({ ...prev, armateur: val }))}
                                    hideAdd={true}
                                    style={{
                                        width: '100%',
                                        fontWeight: filters.armateur ? 700 : 400,
                                        background: filters.armateur ? 'var(--brand-50)' : 'white',
                                        color: filters.armateur ? 'var(--brand-600)' : 'inherit',
                                    }}
                                />
                            </div>

                            {/* Combobox Etape */}
                            <div style={{ flex: '0 0 300px' }}>
                                <label>Étape du dossier</label>
                                <select name="etape" value={filters.etape} onChange={handleChange}
                                    style={{
                                        width: '100%',
                                        background: filters.etape
                                            ? (getEtapeColors(filters.etape)?.bg || 'white')
                                            : 'white',
                                        color: filters.etape
                                            ? (getEtapeColors(filters.etape)?.color || 'inherit')
                                            : 'inherit',
                                        fontWeight: filters.etape ? 700 : 400,
                                    }}>
                                    {ETAPES.map(e => (
                                        <option key={e.value} value={e.value}>{e.label}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Boutons à droite */}
                            <div style={{ flex: 1, display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', alignItems: 'flex-end' }}>
                                <button type="button" onClick={() => { doReset(); window.location.reload(); }} title="Actualiser la page" className="btn-refresh">
                                    <RotateCcw size={18} />
                                </button>
                                <button type="submit" className="btn btn-primary" disabled={loading}
                                    style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    {loading
                                        ? <><RefreshCw size={15} style={{ animation: 'spin 1s linear infinite' }} /> Recherche...</>
                                        : <><Search size={15} /> Rechercher</>
                                    }
                                </button>
                            </div>
                        </div>

                    </form>

                    {error && (
                        <p style={{ color: 'var(--danger)', marginTop: '0.5rem', fontSize: 'var(--fs-sm)', fontWeight: 600 }}>
                            ⚠ {error}
                        </p>
                    )}
                </section>
            </div>{/* fin zone sticky */}

            {/* Tableau des résultats */}
            {searched && (
                <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    {rows.length === 0 ? (
                        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
                            <FileText size={40} style={{ marginBottom: '0.75rem', opacity: 0.3 }} />
                            <p style={{ fontWeight: 600 }}>Aucun dossier trouvé pour ces critères.</p>
                        </div>
                    ) : (
                        <>
                            {/* Barre résumé */}
                            <div style={{
                                padding: '0.75rem 1.25rem', background: 'var(--primary-light)',
                                borderBottom: '1px solid var(--border)',
                                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            }}>
                                <span style={{ fontWeight: 700, fontSize: 'var(--fs-sm)', color: 'var(--text-muted)' }}>
                                    {rows.length} dossier{rows.length > 1 ? 's' : ''} trouvé{rows.length > 1 ? 's' : ''}
                                    {etapeLabel && filters.etape && (
                                        <Badge tone={ETAPE_TONES[filters.etape] ?? 'neutral'} style={{ marginLeft: 'var(--space-3)' }}>
                                            {etapeLabel}
                                        </Badge>
                                    )}
                                </span>
                            </div>

                            <div style={{ overflowX: 'auto' }}>
                                <table className="data-table">
                                    <thead>
                                        <tr>
                                            <th scope="col">Date réception</th>
                                            <th scope="col">N° facture</th>
                                            <th scope="col">N° BL</th>
                                            <th scope="col" className="num">Montant caution</th>
                                            <th scope="col">Armateur</th>
                                            <th scope="col">Client</th>
                                            <th scope="col">Transitaire</th>
                                            <th scope="col">Étape courante</th>
                                            <th scope="col"><span className="sr-only">Actions</span></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rows.map((row) => {
                                            const etape = getEtapeCourante(row);
                                            const dossierHref = `/?facture=${row.num_facture_caution}`;
                                            return (
                                                <tr key={row.id}>
                                                    <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                                                        {row.date_reception ? new Date(row.date_reception).toLocaleDateString('fr-FR') : '—'}
                                                    </td>
                                                    <td style={{ whiteSpace: 'nowrap' }}>
                                                        {row.num_facture_caution ? (
                                                            <Link href={dossierHref} style={{ fontWeight: 600, color: 'var(--accent)', fontFamily: 'var(--font-mono)' }}>
                                                                {row.num_facture_caution}
                                                            </Link>
                                                        ) : '—'}
                                                    </td>
                                                    <td style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>{row.num_bl || '—'}</td>
                                                    <td className="num" style={{ fontWeight: 600 }}>{fmt(row.montant_caution)}</td>
                                                    <td>{row.armateur || '—'}</td>
                                                    <td style={{ maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.client_nom || ''}>{row.client_nom || '—'}</td>
                                                    <td style={{ maxWidth: '180px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={row.transitaire_nom || ''}>{row.transitaire_nom || '—'}</td>
                                                    <td>
                                                        {etape.value
                                                            ? <Badge tone={ETAPE_TONES[etape.value] ?? 'neutral'}>{etape.label}</Badge>
                                                            : '—'}
                                                    </td>
                                                    <td style={{ textAlign: 'right' }}>
                                                        <Link href={dossierHref} title="Ouvrir le dossier" aria-label={`Ouvrir le dossier ${row.num_facture_caution ?? ''}`} className="btn btn-ghost btn-sm btn-icon" style={{ width: '30px' }}>
                                                            <FileText size={14} />
                                                        </Link>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Boutons d'action en dessous de la liste */}
                            <div style={{ 
                                padding: '1.5rem', borderTop: '1px solid var(--border)',
                                display: 'flex', justifyContent: 'center', gap: '1rem', background: 'var(--gray-50)'
                            }}>
                                {/* Export Excel (Toujours visible si résultats) */}
                                <button 
                                    type="button" 
                                    onClick={handleExportExcel}
                                    className="btn btn-secondary"
                                    style={{ 
                                        background: 'var(--success)', color: 'white', border: 'none',
                                        display: 'flex', alignItems: 'center', gap: '0.6rem',
                                        padding: '0.75rem 2rem', borderRadius: 'var(--radius-control)', fontWeight: 700,
                                        boxShadow: 'var(--shadow-card)',
                                        transition: 'transform 0.2s'
                                    }}
                                    onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
                                    onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                                >
                                    <Download size={18} /> Exporter en Excel
                                </button>

                                {/* Rapport Transmission Compta (PDF) - Apparaît UNIQUEMENT si l'étape correspondante est sélectionnée */}
                                {filters.etape === 'date_transmission_compta' && (
                                    <button 
                                        type="button" 
                                        onClick={() => {
                                            if (!filters.dateFrom || !filters.dateTo) {
                                                notify('warning', 'Renseignez une période (du / au) pour générer le rapport PDF.');
                                                return;
                                            }
                                            setShowComptaReport(true);
                                        }}
                                        className="btn btn-secondary"
                                        style={{ 
                                            background: 'var(--warning)', color: 'white', border: 'none',
                                            display: 'flex', alignItems: 'center', gap: '0.6rem',
                                            padding: '0.75rem 2rem', borderRadius: 'var(--radius-control)', fontWeight: 700,
                                            boxShadow: 'var(--shadow-card)',
                                            transition: 'transform 0.2s', margin: '0 5px'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
                                        onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                                    >
                                        <Printer size={18} /> Bordereau Transmission Compta (PDF)
                                    </button>
                                )}

                                {/* Rapport Dossier Ligne (Conditionnel) */}
                                {((filters.etape === 'date_reception' || filters.etape === 'date_1er_signature' || filters.etape === 'date_2e_signature' || !filters.etape)) && (
                                    <button 
                                        type="button" 
                                        onClick={() => {
                                            if (!filters.dateFrom || !filters.dateTo) {
                                                notify('warning', 'Renseignez une période (du / au) pour générer le rapport PDF.');
                                                return;
                                            }
                                            setShowTransmissionReport(true);
                                        }}
                                        className="btn btn-secondary"
                                        style={{ 
                                            background: 'var(--gray-800)', color: 'white', border: 'none',
                                            display: 'flex', alignItems: 'center', gap: '0.6rem',
                                            padding: '0.75rem 2rem', borderRadius: 'var(--radius-control)', fontWeight: 700,
                                            boxShadow: 'var(--shadow-card)',
                                            transition: 'transform 0.2s'
                                        }}
                                        onMouseEnter={(e) => e.currentTarget.style.transform = 'translateY(-2px)'}
                                        onMouseLeave={(e) => e.currentTarget.style.transform = 'translateY(0)'}
                                    >
                                        <Printer size={18} /> {
                                            filters.etape === 'date_1er_signature' ? 'Bordereau 1ère Signature (PDF)' :
                                            filters.etape === 'date_2e_signature' ? 'Bordereau 2ème Signature (PDF)' :
                                            'Rapport Dossier Ligne (PDF)'
                                        }
                                    </button>
                                )}
                            </div>
                        </>
                    )}
                </section>
            )}

            <style jsx>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
            
            {showTransmissionReport && (
                <TransmissionReport 
                    from={filters.dateFrom}
                    to={filters.dateTo}
                    type={filters.etape === 'date_1er_signature' ? 'sig1' : filters.etape === 'date_2e_signature' ? 'sig2' : (filters.etape === 'date_reception' ? 'reception' : 'all')}
                    onClose={() => setShowTransmissionReport(false)}
                />
            )}

            {showComptaReport && (
                <ComptaReport 
                    from={filters.dateFrom}
                    to={filters.dateTo}
                    onClose={() => setShowComptaReport(false)}
                />
            )}

            <PartenaireModal
                isOpen={partenaireModal.open}
                onClose={() => setPartenaireModal({ open: false })}
                partenaireId={partenaireModal.id}
                onSaveSuccess={(p) => {
                    // Optionnel
                }}
            />
        </div>
    );
}
