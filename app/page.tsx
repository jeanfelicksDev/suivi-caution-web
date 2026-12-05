'use client';


import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Search, FilePlus, Save, RotateCcw, AlertCircle,
  CheckCircle2, Trash2, X, AlertTriangle, RefreshCw,
  FileText, ExternalLink, ClipboardList, Mail, Printer, FolderOpen,
  Plus, LayoutDashboard, Clock, Users, TrendingUp, Edit3, Loader2, Copy
} from 'lucide-react';

import RecouvrementModal from '@/app/components/RecouvrementModal';
import DetentionModal from '@/app/components/DetentionModal';
import FicheAvoir from '@/app/components/FicheAvoir';
import ArmateurSelect from '@/app/components/ArmateurSelect';
import PartenaireCombobox from '@/app/components/PartenaireCombobox';
import PartenaireModal from '@/app/components/PartenaireModal';
import FormattedNumberInput from '@/app/components/FormattedNumberInput';
import EnregistrerFlottant from '@/app/components/EnregistrerFlottant';
import { useAuth } from '@/app/components/AuthProvider';
import { useFeedback } from '@/app/components/ui/Toast';
import { formatNumber } from '@/app/lib/format';
import './nouveau-dossier.css';

interface Dossier {
  id?: number;
  type_remboursement?: string | null;
  nature_rembt?: string | null;
  num_facture_caution?: string | null;
  montant_caution?: number | null;
  date_facture?: string | null;
  num_bl?: string | null;
  armateur?: string | null;
  date_reception?: string | null;
  transitaire_actif?: number | null;
  transitaire_nom?: string | null;
  client_actif?: number | null;
  client_nom?: string | null;
  mandataire_nom?: string | null;
  num_piece_mandataire?: string | null;
  date_transmission_ligne?: string | null;
  date_retour_ligne?: string | null;
  date_mise_litige?: string | null;
  date_fin_litige?: string | null;
  date_trans_sce_detention?: string | null;
  commentaire_sce_detention?: string | null;
  date_suspendu?: string | null;
  date_fin_suspension?: string | null;
  raison_suspension?: string | null;
  date_trans_rec?: string | null;
  date_ret_rec?: string | null;
  observ_rec?: string | null;
  jours_franchise?: number | null;
  date_bad?: string | null;
  date_sortie?: string | null;
  date_retour?: string | null;
  nbre_20?: number | null;
  nbre_40?: number | null;
  date_mise_avoir?: string | null;
  date_fin_avoir?: string | null;
  num_avoir?: string | null;
  commentaire_avoir?: string | null;
  date_piece_caisse?: string | null;
  date_1er_signature?: string | null;
  date_retour_1er_signature?: string | null;
  date_2e_signature?: string | null;
  date_retour_2e_signature?: string | null;
  date_transmission_compta?: string | null;
  date_retour_compta?: string | null;
  date_cheque?: string | null;
  num_cheque?: string | null;
  montant_final?: number | null;
  date_cloture?: string | null;
  propose_par?: string | null;
  banque?: string | null;
  cloture_sans_cheque?: boolean | null;
  dateClotureSansCheque?: string | null;
}

const emptyDossier: Dossier = {
  transitaire_actif: 0,
  client_actif: 0,
  type_remboursement: 'CAUTION',
};

/** Date du jour au format des champs date (« AAAA-MM-JJ »), en heure locale. */
function dateDuJour(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* ═══════════ MODAL SIMPLIFIÉ ═══════════ */
function NewDossierModal({
  numFacture,
  onClose,
  onSuccess,
  setPartenaireModal,
}: {
  numFacture: string;
  onClose: () => void;
  onSuccess: (dossier: Dossier) => void;
  setPartenaireModal: (v: { open: boolean; id?: number }) => void;
}) {
  const [form, setForm] = useState<Dossier>(() => ({
    ...emptyDossier,
    num_facture_caution: numFacture,
    date_reception: dateDuJour(),
  }));
  const [notificationEmail, setNotificationEmail] = useState('');
  const [emailAutoFilled, setEmailAutoFilled] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [animateError, setAnimateError] = useState(false);
  const { user } = useAuth();
  const perms = Array.isArray(user?.permissions) ? user?.permissions : [];
  const isAdmin = user?.role === 'ADMIN';
  const canWrite = isAdmin || perms.includes('DOSSIER_WRITE');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    let finalValue = value;
    if (type !== 'number' && type !== 'date' && typeof value === 'string') {
      finalValue = value.toUpperCase();
    }
    setForm(prev => ({ ...prev, [name]: type === 'number' ? (value === '' ? null : parseFloat(value)) : finalValue }));
  };

  const handleCheck = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    setForm(prev => {
      if (!checked) return prev;
      return { 
        ...prev, 
        [name]: 1,
        [name === 'client_actif' ? 'transitaire_actif' : 'client_actif']: 0
      };
    });
  };

  // Auto-remplir l'email de notification quand un partenaire avec email est sélectionné
  const handlePartnerSelect = (partner: { email?: string | null }) => {
    if (partner.email && partner.email.trim()) {
      setNotificationEmail(partner.email.trim());
      setEmailAutoFilled(true);
      setTimeout(() => setEmailAutoFilled(false), 3000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    // Vérification qu'au moins un Actif (Transitaire ou Client) est coché
    if (form.transitaire_actif !== 1 && form.client_actif !== 1) {
      setError('Le client ou le Transitaire doit etre coché');
      setAnimateError(true);
      setTimeout(() => setAnimateError(false), 2000);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/dossier', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': user?.id.toString() || ''
        },
        body: JSON.stringify({ ...form, notification_email: notificationEmail }),
      });
      if (!res.ok) throw new Error('Erreur lors de la création');
      const created = await res.json();
      onSuccess(created);
    } catch {
      setError('Impossible de créer le dossier. Vérifiez le serveur.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="nd-overlay">
      <div className="nd-modal" role="dialog" aria-modal="true" aria-labelledby="nd-titre">
        <header className="nd-entete">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)', minWidth: 0 }}>
            <span className="nd-entete-icone" aria-hidden="true"><FilePlus size={22} /></span>
            <div style={{ minWidth: 0 }}>
              <h2 id="nd-titre">Nouveau dossier</h2>
              <p className="nd-entete-sous-titre">
                <span className="nd-numero">{numFacture}</span>
                Ce dossier n&apos;existe pas encore dans la base de données.
              </p>
            </div>
          </div>
          <button type="button" className="nd-fermer" onClick={onClose} aria-label="Fermer" title="Fermer">
            <X size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="nd-corps">
          {error && (
            <div style={{ background: 'var(--danger-bg)', border: '1px solid var(--danger-bg)', borderRadius: 'var(--radius-md)', color: 'var(--danger)', padding: '0.75rem 1rem', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: 'var(--fs-base)' }}>
              <AlertTriangle size={16} /> {error}
            </div>
          )}

          <ModalSection
            title="Prise en compte de la demande de remboursement"
            subtitle="Facture, connaissement, parties concernées et notification"
            icon={<ClipboardList size={16} />}
          >
            {/* Grille 3 colonnes : tout le formulaire tient à l'écran, sans ascenseur. */}
            <div className="grid nd-grille">
              <Field className="nd-field" label="Type Remboursement *">
                <input type="text" name="type_remboursement" value="CAUTION" readOnly style={{ fontWeight: 700, background: 'var(--gray-100)' }} />
              </Field>
              <Field className="nd-field" label="N° Facture Caution">
                <input type="text" name="num_facture_caution" value={form.num_facture_caution || ''} onChange={handleChange} style={{ fontWeight: 700, background: 'var(--gray-100)' }} readOnly />
              </Field>
              <Field className="nd-field" label="Date de Facture *">
                <input type={form.date_facture ? "date" : "text"} name="date_facture" value={form.date_facture || ''} onChange={handleChange} 
                  onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !form.date_facture && (e.target.type = "text")} 
                  placeholder="JJ/MM/AAAA" className={form.date_facture ? 'has-value' : ''} required disabled={!canWrite} />
              </Field>
              <Field className="nd-field" label="Montant Caution (FCFA) *">
                <FormattedNumberInput
                  name="montant_caution"
                  value={form.montant_caution ?? null}
                  onChange={(val: number | null) => setForm(prev => ({ ...prev, montant_caution: val }))}
                  required
                  disabled={!canWrite}
                />
              </Field>
              <Field className="nd-field" label="Numéro du BL *">
                <input type="text" name="num_bl" value={form.num_bl || ''} onChange={handleChange} placeholder="—" required disabled={!canWrite} />
              </Field>
              <Field className="nd-field" label="Armateur *">
                <ArmateurSelect
                  value={form.armateur || ''}
                  onChange={(val) => setForm(prev => ({ ...prev, armateur: val }))}
                  required
                  disabled={!canWrite}
                />
              </Field>
              <Field className="nd-field" label="Date de Réception *">
                <input type={form.date_reception ? "date" : "text"} name="date_reception" value={form.date_reception || ''} onChange={handleChange} 
                  onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !form.date_reception && (e.target.type = "text")} 
                  placeholder="JJ/MM/AAAA" className={form.date_reception ? 'has-value' : ''} required disabled={!canWrite} />
              </Field>
              <Field className="nd-field" label={
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  Nom Transitaire *
                  <input type="checkbox" name="transitaire_actif" title="transitaire actif" checked={form.transitaire_actif === 1} onChange={handleCheck} 
                    style={{ cursor: 'pointer', margin: 0, width: '13px', height: '13px' }} 
                    className={animateError ? 'highlight-error' : ''} disabled={!canWrite} />
                </div>
              }>
                <PartenaireCombobox
                  name="transitaire_nom"
                  value={form.transitaire_nom || ''}
                  onChange={(val) => setForm(prev => ({ ...prev, transitaire_nom: val }))}
                  type="transitaire"
                  onManage={(id) => setPartenaireModal({ open: true, id })}
                  onPartnerSelect={handlePartnerSelect}
                  placeholder="Rechercher transitaire..."
                  formData={form}
                  required
                  disabled={!canWrite}
                />
              </Field>
              <Field className="nd-field" label={
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  Nom Client *
                  <input type="checkbox" name="client_actif" title="client actif" checked={form.client_actif === 1} onChange={handleCheck} 
                    style={{ cursor: 'pointer', margin: 0, width: '13px', height: '13px' }} 
                    className={animateError ? 'highlight-error-delayed' : ''} disabled={!canWrite} />
                </div>
              }>
                <PartenaireCombobox
                  name="client_nom"
                  value={form.client_nom || ''}
                  onChange={(val) => setForm(prev => ({ ...prev, client_nom: val }))}
                  type="client"
                  onManage={(id) => setPartenaireModal({ open: true, id })}
                  onPartnerSelect={handlePartnerSelect}
                  placeholder="Rechercher client..."
                  formData={form}
                  required
                  disabled={!canWrite}
                />
              </Field>
              <Field className="nd-field" label="Mandataire *">
                <input type="text" name="mandataire_nom" value={form.mandataire_nom || ''} onChange={handleChange} placeholder="—" required disabled={!canWrite} />
              </Field>
              <Field className="nd-field" label="N° Pièce Mandataire *">
                <input type="text" name="num_piece_mandataire" value={form.num_piece_mandataire || ''} onChange={handleChange} placeholder="—" required disabled={!canWrite} />
              </Field>
              <div className="nd-field">
                <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  Email de notification
                  {emailAutoFilled ? (
                    <span className="nd-badge-auto" title="Email récupéré automatiquement depuis la fiche partenaire">
                      <CheckCircle2 size={12} aria-hidden="true" /> auto
                    </span>
                  ) : (
                    <span className="nd-facultatif">facultatif</span>
                  )}
                </label>
                <div style={{ position: 'relative' }}>
                <Mail size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: emailAutoFilled ? 'var(--brand-700)' : 'var(--gray-400)', transition: 'color 0.3s' }} />
                <input
                  type="email"
                  value={notificationEmail}
                  onChange={(e) => { setNotificationEmail(e.target.value); setEmailAutoFilled(false); }}
                  placeholder="ex: client@email.com"
                  style={{
                    paddingLeft: '2.5rem',
                    borderColor: emailAutoFilled ? 'var(--brand-700)' : undefined,
                    boxShadow: emailAutoFilled ? 'var(--focus-ring)' : undefined,
                    transition: 'border-color 0.3s, box-shadow 0.3s'
                  }}
                  disabled={!canWrite}
                  aria-describedby="nd-note-email"
                />
                </div>
              </div>
            </div>
          </ModalSection>
          </div>

          <footer className="nd-pied">
            <span className="nd-pied-note" id="nd-note-email">
              Champs * obligatoires. Si un email est saisi, un récapitulatif y est envoyé à la création.
            </span>
            <div className="nd-pied-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>
                <X size={15} aria-hidden="true" /> Annuler
              </button>
              {canWrite && (
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? <RefreshCw size={15} className="animate-spin" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}
                  {saving ? 'Création…' : 'Créer le dossier'}
                </button>
              )}
            </div>
          </footer>
        </form>
      </div>
    </div>
  );
}

/* ═══════════ MAIN PAGE COMPONENTS ═══════════ */

function HomePageInternal() {
  const { user } = useAuth();
  const perms = Array.isArray(user?.permissions) ? user?.permissions : [];
  const isAdmin = user?.role === 'ADMIN';
  const canWrite = isAdmin || perms.includes('DOSSIER_WRITE');
  
  const initNumFacture = () => {
    if (typeof window === 'undefined') return '';
    return sessionStorage.getItem('home_numFacture') || '';
  };
  const initFormData = (): Dossier => {
    if (typeof window === 'undefined') return emptyDossier;
    try {
      const saved = sessionStorage.getItem('home_formData');
      return saved ? JSON.parse(saved) : emptyDossier;
    } catch { return emptyDossier; }
  };
  const initSearchResult = () => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = sessionStorage.getItem('home_searchResult');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  };

  const [numFacture, setNumFacture] = useState(initNumFacture);
  const [loading, setLoading] = useState(false);
  const [searchResult, setSearchResult] = useState<{ 
    found: boolean; 
    dossier?: Dossier; 
    counts?: { detentions: number; recouvrements: number };
  } | null>(initSearchResult);
  const [showModal, setShowModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { notify, confirm: confirmAction } = useFeedback();
  const [formData, setFormData] = useState<Dossier>(initFormData);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [showDetentionModal, setShowDetentionModal] = useState(false);
  const [showRecouvrementModal, setShowRecouvrementModal] = useState(false);
  const [showFicheAvoir, setShowFicheAvoir] = useState(false);
  const [partenaireModal, setPartenaireModal] = useState<{ open: boolean; id?: number }>({ open: false });
  const [dashboardStats, setDashboardStats] = useState<any>(null);
  const [scanFolderPath, setScanFolderPath] = useState("file:///C:/Chemin/Vers/Dossier/Scanne");
  const [isOpeningPdf, setIsOpeningPdf] = useState(false);

  const searchParams = useSearchParams();
  const router = useRouter();
  const champRecherche = React.useRef<HTMLInputElement>(null);
  const champTransLigne = React.useRef<HTMLInputElement>(null);
  /**
   * « Date Trans. Ligne » en cours de saisie : le champ reste en type date même vide.
   * Un état plutôt qu'une modification directe du DOM, que React 19 annule au rendu suivant
   * (or le focus automatique tombe pendant que les statistiques se chargent).
   */
  const [saisieTransLigne, setSaisieTransLigne] = useState(false);

  useEffect(() => {
    fetch('/api/dashboard/stats')
      .then(res => res.json())
      .then(data => setDashboardStats(data))
      .catch(err => console.error('Stats error', err));
    
    fetch('/api/config', { cache: 'no-store' })
      .then(res => res.json())
      .then(data => {
        if (data.scanFolderPath) setScanFolderPath(data.scanFolderPath);
      })
      .catch(err => console.error('Config error', err));
  }, []);

  useEffect(() => {
    const f = searchParams.get('facture');
    if (f) doSearch(f);
  }, [searchParams]);

  /** « Créer un dossier » (bouton du tableau de bord) : recherche vidée et prête pour le nouveau numéro. */
  const demandeCreationTraitee = React.useRef(false);
  useEffect(() => {
    if (searchParams.get('nouveau') === null) {
      demandeCreationTraitee.current = false;
      return;
    }
    if (demandeCreationTraitee.current) return;
    demandeCreationTraitee.current = true;
    doReset();
    router.replace('/', { scroll: false });
    notify('info', 'Saisissez le n° de facture du nouveau dossier, puis « Vérifier ».');
    requestAnimationFrame(() => champRecherche.current?.focus());
  }, [searchParams, notify, router]);

  useEffect(() => { sessionStorage.setItem('home_numFacture', numFacture); }, [numFacture]);
  useEffect(() => { sessionStorage.setItem('home_formData', JSON.stringify(formData)); }, [formData]);
  useEffect(() => { sessionStorage.setItem('home_searchResult', JSON.stringify(searchResult)); }, [searchResult]);

  useEffect(() => {
    if (formData.date_cheque) {
      if (formData.date_cloture !== formData.date_cheque || formData.date_retour_compta !== formData.date_cheque) {
        setFormData(prev => ({
          ...prev,
          date_cloture: prev.date_cheque,
          date_retour_compta: prev.date_cheque
        }));
      }
    }
  }, [formData.date_cheque, formData.date_cloture, formData.date_retour_compta]);

  const isExisting = searchResult?.found === true;
  /** Aucun dossier ouvert : la recherche occupe le centre de la page. */
  const estAccueil = !isExisting;

  /**
   * À l'ouverture d'un dossier (recherche, création, rechargement de la page), le curseur
   * se place dans « Date Trans. Ligne », préremplie avec la date du jour si elle est vide
   * (une date déjà saisie n'est jamais remplacée). Le rechargement après un enregistrement
   * garde le même numéro : ni le focus ni la date ne bougent pendant la saisie.
   */
  const dossierOuvert = isExisting ? formData.num_facture_caution ?? null : null;
  useEffect(() => {
    if (!dossierOuvert || !canWrite) return;
    setFormData(prev => (prev.date_transmission_ligne ? prev : { ...prev, date_transmission_ligne: dateDuJour() }));
    const id = requestAnimationFrame(() => champTransLigne.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [dossierOuvert, canWrite]);

  // Calcul du chemin PDF scanné pour affichage dans le rendu
  let finalPdfUrl = '';
  if (formData.num_facture_caution && scanFolderPath) {
    let base = scanFolderPath.replace(/\\/g, '/');
    if (!base.startsWith('http') && !base.startsWith('file:///')) {
      base = 'file:///' + base.replace(/^([a-zA-Z]):\//, '$1:/').replace(/^\/+/, '');
    }
    // S'assurer de n'avoir qu'un seul file:///
    if (base.startsWith('file:///file:///')) {
        base = base.replace('file:///file:///', 'file:///');
    }
    if (base.endsWith('/')) base = base.slice(0, -1);
    finalPdfUrl = `${base}/${formData.num_facture_caution}.pdf`;
    // Encoder les espaces et accents (sauf si le chemin est déjà encodé)
    if (!finalPdfUrl.includes('%')) finalPdfUrl = encodeURI(finalPdfUrl);
  }

  // Même fichier, en notation Windows : c'est ce que l'on colle dans l'explorateur
  let windowsPdfPath = '';
  if (formData.num_facture_caution && scanFolderPath) {
    let base = scanFolderPath.replace(/^file:\/+/i, '').replace(/\//g, '\\');
    if (base.endsWith('\\')) base = base.slice(0, -1);
    windowsPdfPath = `${base}\\${formData.num_facture_caution}.pdf`;
  }

  const copierChemin = async () => {
    if (!windowsPdfPath) return;
    try {
      await navigator.clipboard.writeText(windowsPdfPath);
      showNotif('success', "Chemin copié. Collez-le dans la barre d'adresse de l'explorateur Windows, puis Entrée.");
    } catch {
      showNotif('error', 'Copie impossible. Sélectionnez le chemin affiché sous le titre du dossier.');
    }
  };

  const showNotif = (type: 'success' | 'error', message: string) => notify(type, message);

  const doSearch = async (e?: React.FormEvent | string) => {
    let searchFacture = numFacture;
    if (typeof e === 'string') {
      searchFacture = e;
      setNumFacture(e);
    } else if (e) {
      e.preventDefault();
    }

    if (!searchFacture.trim()) return;

    // Recharger le dossier déjà ouvert (après un enregistrement, une détention, un recouvrement)
    // ne doit pas le masquer : la fiche reste affichée jusqu'à l'arrivée des données à jour.
    const rechargeDossierOuvert = searchResult?.found === true
      && searchFacture.trim().toUpperCase() === (formData.num_facture_caution ?? '').toUpperCase();

    setLoading(true);
    setError(null);
    if (!rechargeDossierOuvert) setSearchResult(null);
    try {
      const res = await fetch(`/api/dossier/${searchFacture.trim()}`);
      if (!res.ok) throw new Error();
      const data = await res.json();
      setSearchResult(data);
      if (data.found) {
        const dossier = data.dossier;
        if (!dossier.commentaire_avoir) dossier.commentaire_avoir = 'ANNULATION DE LA CAUTION';
        setFormData(dossier);
      } else {
        if (canWrite) {
          setShowModal(true);
        } else {
          setError(`Le dossier ${searchFacture} n'existe pas.`);
          showNotif('error', `Le dossier ${searchFacture} n'existe pas et vous n'avez pas les droits de création.`);
        }
      }
    } catch {
      setError('Impossible de contacter le serveur.');
      showNotif('error', 'Erreur de connexion au serveur.');
    } finally {
      setLoading(false);
    }
  };

  const doReset = () => {
    setNumFacture('');
    setSearchResult(null);
    setFormData(emptyDossier);
    setError(null);
    setShowModal(false);
    sessionStorage.removeItem('home_numFacture');
    sessionStorage.removeItem('home_formData');
    sessionStorage.removeItem('home_searchResult');
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value, type } = e.target;
    let finalValue = value;
    if (type !== 'number' && type !== 'date' && typeof value === 'string' && name !== 'notification_email') {
      finalValue = value.toUpperCase();
    }
    setFormData(prev => ({ ...prev, [name]: type === 'number' ? (value === '' ? null : parseFloat(value)) : finalValue }));
  };

  const handleCheck = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, checked } = e.target;
    if (!checked) return;
    setFormData(prev => ({
      ...prev,
      [name]: 1,
      [name === 'client_actif' ? 'transitaire_actif' : 'client_actif']: 0
    }));
  };

  /** Ferme le dossier et revient à l'écran de recherche, champ prêt pour le numéro suivant. */
  const retourALaRecherche = () => {
    doReset();
    if (searchParams.get('facture')) router.replace('/', { scroll: false });
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => champRecherche.current?.focus());
  };

  /**
   * Enregistre le dossier. Par défaut la fiche reste ouverte et se recharge ;
   * avec retourRecherche (bouton flottant), on revient à l'écran de recherche une fois l'enregistrement réussi.
   */
  const doSave = async ({ retourRecherche = false }: { retourRecherche?: boolean } = {}) => {
    const finalData = { ...formData };
    if (finalData.date_cheque) {
      finalData.date_cloture = finalData.date_cheque;
      finalData.date_retour_compta = finalData.date_cheque;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/dossier/${formData.num_facture_caution}`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          'x-user-id': user?.id.toString() || ''
        },
        body: JSON.stringify(finalData),
      });
      if (res.ok && retourRecherche) {
        showNotif('success', `Dossier ${formData.num_facture_caution} enregistré.`);
        retourALaRecherche();
      } else if (res.ok) {
        showNotif('success', 'Dossier mis à jour avec succès.');
        setFormData(finalData);
        await doSearch(formData.num_facture_caution || '');
      } else {
        showNotif('error', 'Erreur lors de la sauvegarde.');
      }
    } catch { showNotif('error', 'Erreur réseau.'); }
    finally { setSaving(false); }
  };

  const doDelete = async () => {
    const accepted = await confirmAction({
      title: `Supprimer le dossier ${formData.num_facture_caution} ?`,
      message: 'Le dossier et ses données seront définitivement supprimés. Cette action est irréversible.',
      confirmLabel: 'Supprimer',
      isDestructive: true,
    });
    if (!accepted) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/dossier/${formData.num_facture_caution}`, { 
        method: 'DELETE',
        headers: { 'x-user-id': user?.id.toString() || '' }
      });
      if (!res.ok) throw new Error();
      showNotif('success', 'Dossier supprimé.');
      doReset();
    } catch {
      showNotif('error', 'Erreur lors de la suppression.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="container" style={{ position: 'relative', minHeight: '100vh', padding: 0, maxWidth: 'none' }}>
      
      {showModal && (
        <NewDossierModal
          numFacture={numFacture}
          onClose={() => { setShowModal(false); setSearchResult(null); }}
          onSuccess={(created) => {
            setShowModal(false);
            showNotif('success', `Dossier ${numFacture} créé avec succès !`);
            setSearchResult({ found: true, dossier: created });
            setFormData(created);
          }}
          setPartenaireModal={setPartenaireModal}
        />
      )}

      <main style={{ flex: 1, padding: '0 var(--space-8) var(--space-8)' }}>

        {/* Sans dossier ouvert : recherche centrée en pleine page. Dossier ouvert : barre collée au sommet. */}
        <div style={estAccueil ? {
          // Hauteur visible sous la barre du haut ; la marge basse plus grande remonte le bloc d'environ 1 cm
          minHeight: 'calc(100vh - var(--haut-fixe, 0px))',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 'var(--space-6)', padding: 'var(--space-8) 0 calc(var(--space-8) + 12px)',
        } : {
          position: 'sticky', top: 'var(--haut-fixe, 0px)', zIndex: 100,
          background: 'var(--surface-page)',
          padding: 'var(--space-4) 0 var(--space-3)',
          display: 'flex', flexDirection: 'column', gap: 'var(--space-3)',
        }}>
          <section className="card" style={{ maxWidth: estAccueil ? '640px' : '1200px', width: '100%', margin: '0 auto', padding: 'var(--space-3) var(--space-4)' }}>
            <form onSubmit={(e) => { e.preventDefault(); doSearch(); }} style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--space-2)', alignItems: 'center' }} role="search">
              <div style={{ flex: 1, position: 'relative', minWidth: '200px', maxWidth: estAccueil ? 'none' : '420px' }}>
                <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  ref={champRecherche}
                  aria-label="Numéro de facture"
                  placeholder="Ex. : FI01202158"
                  value={numFacture}
                  onChange={e => setNumFacture(e.target.value.toUpperCase())}
                  style={{ paddingLeft: '2.25rem', fontSize: 'var(--fs-md)', fontWeight: 600, fontFamily: 'var(--font-mono)' }}
                  autoFocus={estAccueil}
                  required
                />
              </div>
              <button type="submit" className={`btn ${isExisting ? 'btn-secondary' : 'btn-primary'}`} disabled={loading}>
                {loading ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" /> : <Search size={16} aria-hidden="true" />}
                Vérifier
              </button>

              {searchResult && (
                <button type="button" className="btn btn-ghost btn-icon" onClick={doReset} title="Nouvelle recherche" aria-label="Nouvelle recherche">
                  <RotateCcw size={16} />
                </button>
              )}

              {isExisting && canWrite && (
                <button type="button" className="btn btn-primary" onClick={() => doSave()} disabled={saving} style={{ marginLeft: 'auto' }}>
                  {saving ? <RefreshCw size={16} className="animate-spin" aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}
                  Enregistrer les modifications
                </button>
              )}
            </form>

            {error && (
              <p role="alert" style={{ color: 'var(--danger-fg)', marginTop: 'var(--space-2)', fontWeight: 500, display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--fs-sm)' }}>
                <AlertCircle size={14} aria-hidden="true" /> {error}
              </p>
            )}
          </section>

          {/* Libellé placé sous le champ de recherche. */}
          {estAccueil && (
            <header style={{ maxWidth: '560px', textAlign: 'center' }}>
              <h1 style={{ fontSize: 'var(--fs-xl)', color: 'var(--brand-700)', marginBottom: 'var(--space-2)' }}>Rechercher ou créer un dossier</h1>
              <p style={{ fontSize: 'var(--fs-base)', color: 'var(--text-muted)' }}>
                Saisissez le numéro de facture de caution. Si le dossier existe, sa fiche s&apos;ouvre ;
                sinon{canWrite ? ' un formulaire de création vous est proposé' : ' vous en serez informé'}.
              </p>
            </header>
          )}

          {isExisting && (
            <section className="dossier-header animate-fade-in" aria-label={`Dossier ${formData.num_facture_caution ?? ''}`}>
              <div className="dossier-header-main">
                <div style={{ minWidth: 0 }}>
                  <h2 className="dossier-header-title">{formData.num_facture_caution}</h2>
                  <p className="dossier-header-meta">
                    {[formData.client_nom, formData.transitaire_nom, formData.armateur, formData.num_bl && `BL ${formData.num_bl}`].filter(Boolean).join(' · ') || 'Modification du dossier existant'}
                  </p>
                </div>
                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="dossier-header-eyebrow">Montant caution</div>
                  <div className="dossier-header-amount">
                    {formData.montant_caution != null ? formatNumber(formData.montant_caution) : '—'}
                    <span>FCFA</span>
                  </div>
                  {formData.montant_final != null && formData.montant_final !== formData.montant_caution && (
                    <div className="dossier-header-meta tabular">
                      Montant final : {formatNumber(formData.montant_final)} FCFA
                    </div>
                  )}
                </div>
              </div>

              <div className="dossier-header-actions">
                {/* Option 1 : lien direct file:// (nécessite l'extension « Enable local file links ») */}
                <a
                  href={finalPdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Ouverture standard (nécessite l'extension « Enable local file links »)"
                  className="btn btn-sm btn-on-dark"
                  style={{ textDecoration: 'none', opacity: formData.num_facture_caution ? 1 : 0.5, pointerEvents: formData.num_facture_caution ? 'auto' : 'none' }}
                >
                  <ExternalLink size={14} aria-hidden="true" /> Ouvrir le scan
                </a>
                {/* Option 2 : copie du chemin Windows, fonctionne sans extension */}
                <button
                  type="button"
                  onClick={copierChemin}
                  title={windowsPdfPath || 'Aucun dossier de scan configuré'}
                  className="btn btn-sm btn-on-dark"
                  disabled={!windowsPdfPath}
                >
                  <Copy size={14} aria-hidden="true" /> Copier le chemin
                </button>
                {canWrite && (
                  <button type="button" onClick={doDelete} disabled={deleting} className="btn btn-sm btn-on-dark-danger">
                    <Trash2 size={14} aria-hidden="true" /> {deleting ? 'Suppression…' : 'Supprimer'}
                  </button>
                )}
                {windowsPdfPath && (
                  <span className="dossier-header-path" title={windowsPdfPath}>
                    Scan attendu : {windowsPdfPath}
                  </span>
                )}
              </div>
            </section>
          )}
        </div>


        {isExisting && (
          <>

            <section className="animate-fade-in" style={{ maxWidth: '1200px', margin: '0 auto' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
                    <Fieldset title="PRISE EN COMPTE DE LA DEMANDE DE REMBOURSEMENT">
                        <div className="grid grid-cols-4">
                            <Field label="Type Remboursement">
                                <input type="text" name="type_remboursement" value="CAUTION" readOnly style={{ fontWeight: 700, background: 'var(--gray-50)' }} />
                            </Field>
                            <Field label="N° Facture Caution">
                                <input type="text" value={formData.num_facture_caution || ''} style={{ fontWeight: 700, background: 'var(--gray-50)' }} readOnly />
                            </Field>
                            <Field label="Date De Facture">
                                <input type={formData.date_facture ? "date" : "text"} name="date_facture" value={formData.date_facture || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_facture && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Montant Caution (Fcfa)">
                                <FormattedNumberInput
                                    name="montant_caution"
                                    value={formData.montant_caution ?? null}
                                    onChange={(val: number | null) => setFormData(prev => ({ ...prev, montant_caution: val }))}
                                    disabled={!canWrite}
                                />
                            </Field>
                            <Field label="Numéro Du Bl">
                                <input type="text" name="num_bl" value={formData.num_bl || ''} onChange={handleChange} disabled={!canWrite} />
                            </Field>
                            <Field label="Armateur">
                                <ArmateurSelect value={formData.armateur || ''} onChange={(val) => setFormData(prev => ({ ...prev, armateur: val }))} disabled={!canWrite} />
                            </Field>
                            <Field label="Date De Réception">
                                <input type={formData.date_reception ? "date" : "text"} name="date_reception" value={formData.date_reception || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_reception && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label={
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    Nom Transitaire
                                    <input type="checkbox" name="transitaire_actif" checked={formData.transitaire_actif === 1} onChange={handleCheck} style={{ width: '13px', height: '13px' }} disabled={!canWrite} />
                                </div>
                            }>
                                <PartenaireCombobox name="transitaire_nom" value={formData.transitaire_nom || ''} onChange={(v) => setFormData(prev => ({ ...prev, transitaire_nom: v }))} type="transitaire" onManage={(id) => setPartenaireModal({ open: true, id })} formData={formData} disabled={!canWrite} />
                            </Field>
                            <Field label={
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                                    Nom Client
                                    <input type="checkbox" name="client_actif" checked={formData.client_actif === 1} onChange={handleCheck} style={{ width: '13px', height: '13px' }} disabled={!canWrite} />
                                </div>
                            }>
                                <PartenaireCombobox name="client_nom" value={formData.client_nom || ''} onChange={(v) => setFormData(prev => ({ ...prev, client_nom: v }))} type="client" onManage={(id) => setPartenaireModal({ open: true, id })} formData={formData} disabled={!canWrite} />
                            </Field>
                            <Field label="Mandataire">
                                <input type="text" name="mandataire_nom" value={formData.mandataire_nom || ''} onChange={handleChange} disabled={!canWrite} />
                            </Field>
                            <Field label="N° Pièce Mandataire">
                                <input type="text" name="num_piece_mandataire" value={formData.num_piece_mandataire || ''} onChange={handleChange} disabled={!canWrite} />
                            </Field>
                        </div>
                    </Fieldset>

                    <Fieldset title="TRANSMISSION A LA LIGNE POUR TRAITEMENT">
                        <div className="grid grid-cols-4">
                            <Field label="Date Trans. Ligne">
                                <input ref={champTransLigne} type={formData.date_transmission_ligne || saisieTransLigne ? "date" : "text"} name="date_transmission_ligne" value={formData.date_transmission_ligne || ''} onChange={handleChange} onFocus={() => setSaisieTransLigne(true)} onBlur={() => setSaisieTransLigne(false)} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Retour Ligne">
                                <input type={formData.date_retour_ligne ? "date" : "text"} name="date_retour_ligne" value={formData.date_retour_ligne || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_retour_ligne && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                        </div>
                    </Fieldset>

                    <Fieldset title="FRANCHISE ET B.A.D">
                        <div className="grid grid-cols-6">
                            <Field label="Jours Franchise">
                                <input type="number" name="jours_franchise" value={formData.jours_franchise ?? ''} onChange={handleChange} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Bad">
                                <input type={formData.date_bad ? "date" : "text"} name="date_bad" value={formData.date_bad || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_bad && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date De Sortie">
                                <input type={formData.date_sortie ? "date" : "text"} name="date_sortie" value={formData.date_sortie || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_sortie && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date De Retour">
                                <input type={formData.date_retour ? "date" : "text"} name="date_retour" value={formData.date_retour || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_retour && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Nbre 20'">
                                <input type="number" name="nbre_20" value={formData.nbre_20 ?? ''} onChange={handleChange} disabled={!canWrite} />
                            </Field>
                            <Field label="Nbre 40'">
                                <input type="number" name="nbre_40" value={formData.nbre_40 ?? ''} onChange={handleChange} disabled={!canWrite} />
                            </Field>
                        </div>
                    </Fieldset>

                    <Fieldset title="MISE EN LITIGE (AVEC OU SANS DETENTION)">
                        <div className="grid grid-cols-4">
                            <Field label="Date Début Litige">
                                <input type={formData.date_mise_litige ? "date" : "text"} name="date_mise_litige" value={formData.date_mise_litige || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_mise_litige && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Fin Litige">
                                <input type={formData.date_fin_litige ? "date" : "text"} name="date_fin_litige" value={formData.date_fin_litige || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_fin_litige && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Trans Sce Détention">
                                <input type={formData.date_trans_sce_detention ? "date" : "text"} name="date_trans_sce_detention" value={formData.date_trans_sce_detention || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_trans_sce_detention && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <SectionAction
                                icon={<FileText size={16} />}
                                label="Détentions (DMDT)"
                                count={searchResult?.counts?.detentions}
                                onClick={() => setShowDetentionModal(true)}
                            />
                            <div style={{ gridColumn: 'span 4' }}>
                                <Field label="Commentaire Sce Détention">
                                    <textarea name="commentaire_sce_detention" value={formData.commentaire_sce_detention || ''} onChange={handleChange} placeholder="..." style={{ minHeight: '60px' }} disabled={!canWrite} />
                                </Field>
                            </div>
                        </div>
                    </Fieldset>

                    <Fieldset title="PIECE COMPTABLE (AVOIR)">
                        <div className="grid grid-cols-4">
                            <Field label="Date Début Avoir">
                                <input type={formData.date_mise_avoir ? "date" : "text"} name="date_mise_avoir" value={formData.date_mise_avoir || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_mise_avoir && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Fin Avoir">
                                <input type={formData.date_fin_avoir ? "date" : "text"} name="date_fin_avoir" value={formData.date_fin_avoir || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_fin_avoir && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="N° Pièce">
                                <input type="text" name="num_avoir" value={formData.num_avoir || ''} onChange={handleChange} disabled={!canWrite} />
                            </Field>
                            <SectionAction
                                icon={<Printer size={16} />}
                                label="Fiche gestion avoirs"
                                onClick={() => setShowFicheAvoir(true)}
                            />
                            <div style={{ gridColumn: 'span 4' }}>
                                <Field label="Commentaire Avoir">
                                    <textarea 
                                        name="commentaire_avoir" 
                                        value={formData.commentaire_avoir || 'ANNULATION DE LA CAUTION'} 
                                        onChange={handleChange} 
                                        placeholder="..." 
                                        style={{ minHeight: '40px' }} 
                                        disabled={!canWrite}
                                    />
                                </Field>
                            </div>
                        </div>
                    </Fieldset>

                    <Fieldset title="RECOUVREMENT">
                        <div className="grid grid-cols-5">
                            <Field label="Date Trans Rec">
                                <input type={formData.date_trans_rec ? "date" : "text"} name="date_trans_rec" value={formData.date_trans_rec || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_trans_rec && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Ret Rec">
                                <input type={formData.date_ret_rec ? "date" : "text"} name="date_ret_rec" value={formData.date_ret_rec || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_ret_rec && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Début Suspension">
                                <input type={formData.date_suspendu ? "date" : "text"} name="date_suspendu" value={formData.date_suspendu || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_suspendu && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Fin Suspension">
                                <input type={formData.date_fin_suspension ? "date" : "text"} name="date_fin_suspension" value={formData.date_fin_suspension || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_fin_suspension && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <SectionAction
                                icon={<FileText size={16} />}
                                label="Recouvrements"
                                count={searchResult?.counts?.recouvrements}
                                onClick={() => setShowRecouvrementModal(true)}
                            />
                            <div style={{ gridColumn: 'span 5' }}>
                                <Field label="Observations Rec.">
                                    <textarea name="observ_rec" value={formData.observ_rec || ''} onChange={handleChange} placeholder="..." style={{ minHeight: '60px' }} disabled={!canWrite} />
                                </Field>
                            </div>
                        </div>
                    </Fieldset>


                    <Fieldset title="SIGNATURE & PIECE DE CAISSE">
                        <div className="grid grid-cols-3">
                            <Field label="Date Pièce Caisse">
                                <input type={formData.date_piece_caisse ? "date" : "text"} name="date_piece_caisse" value={formData.date_piece_caisse || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_piece_caisse && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date 1ère Signature">
                                <input type={formData.date_1er_signature ? "date" : "text"} name="date_1er_signature" value={formData.date_1er_signature || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_1er_signature && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date 2ème Signature">
                                <input type={formData.date_2e_signature ? "date" : "text"} name="date_2e_signature" value={formData.date_2e_signature || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_2e_signature && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Montant Final (FCFA)">
                                <input type="text" name="montant_final" value={formData.montant_final != null ? formatNumber(formData.montant_final) : '0'} readOnly 
                                    style={{ background: 'var(--gray-50)', color: 'var(--gray-800)', fontWeight: 700, border: '1px solid var(--gray-300)' }}
                                    title="Calculé automatiquement : Caution - (Détentions + Recouvrements)" />
                            </Field>
                            <Field label="Date Retour 1ere Sig.">
                                <input type={formData.date_retour_1er_signature ? "date" : "text"} name="date_retour_1er_signature" value={formData.date_retour_1er_signature || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_retour_1er_signature && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Retour 2e Sig.">
                                <input type={formData.date_retour_2e_signature ? "date" : "text"} name="date_retour_2e_signature" value={formData.date_retour_2e_signature || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_retour_2e_signature && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                        </div>
                    </Fieldset>

                    <Fieldset title="TRANSMISSION COMPTA / EMISSION DE CHEQUE & CLOTURE DE DOSSIER">
                        <div className="grid grid-cols-5">
                            <Field label="Date Trans. Compta">
                                <input type={formData.date_transmission_compta ? "date" : "text"} name="date_transmission_compta" value={formData.date_transmission_compta || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_transmission_compta && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Retour Compta">
                                <input type={formData.date_retour_compta ? "date" : "text"} name="date_retour_compta" value={formData.date_retour_compta || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_retour_compta && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Date Chèque">
                                <input type={formData.date_cheque ? "date" : "text"} name="date_cheque" value={formData.date_cheque || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_cheque && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                            <Field label="Num. Chèque">
                                <input type="text" name="num_cheque" value={formData.num_cheque || ''} onChange={handleChange} placeholder="..." disabled={!canWrite} />
                            </Field>
                            <Field label="Date Clôture">
                                <input type={formData.date_cloture ? "date" : "text"} name="date_cloture" value={formData.date_cloture || ''} onChange={handleChange} onFocus={(e) => (e.target.type = "date")} onBlur={(e) => !formData.date_cloture && (e.target.type = "text")} disabled={!canWrite} />
                            </Field>
                        </div>
                        <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(3, 105, 161, 0.1)', paddingTop: '1rem', display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700, fontSize: 'var(--fs-xs)', color: 'var(--brand-600)', textTransform: 'uppercase', cursor: 'pointer', letterSpacing: '0.04em' }}>
                                <input 
                                    type="checkbox" 
                                    name="cloture_sans_cheque" 
                                    checked={formData.cloture_sans_cheque || false} 
                                    onChange={(e) => setFormData(prev => ({ ...prev, cloture_sans_cheque: e.target.checked }))} 
                                    style={{ width: '16px', height: '16px', cursor: !canWrite ? 'not-allowed' : 'pointer', accentColor: 'var(--brand-600)' }}
                                    disabled={!canWrite}
                                />
                                Clôturé sans chèque
                            </label>
                            
                            {formData.cloture_sans_cheque && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--brand-50)', padding: '0.5rem 0.8rem', borderRadius: 'var(--radius-control)', border: '1px solid var(--brand-200)' }}>
                                    <span style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--brand-600)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                                        Dossier clôturé à la date du
                                    </span>
                                    <input 
                                        type="date" 
                                        name="dateClotureSansCheque" 
                                        value={formData.dateClotureSansCheque || ''} 
                                        onChange={handleChange} 
                                        style={{ border: '1px solid var(--brand-200)', background: 'white', padding: '0.3rem 0.5rem', borderRadius: 'var(--radius-control)', fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--brand-800)', outline: 'none', cursor: !canWrite ? 'not-allowed' : 'text' }}
                                        disabled={!canWrite}
                                    />
                                </div>
                            )}
                        </div>
                    </Fieldset>
                </div>
            </section>
          </>
        )}
      </main>

      {isExisting && canWrite && <EnregistrerFlottant onEnregistrer={() => doSave({ retourRecherche: true })} estEnCours={saving} />}

      {showFicheAvoir && <FicheAvoir dossier={formData} onClose={() => setShowFicheAvoir(false)} />}
      
      {showDetentionModal && formData.num_facture_caution && (
        <DetentionModal numFacture={formData.num_facture_caution} onClose={(hasChanges) => {
          setShowDetentionModal(false);
          if (hasChanges && formData.num_facture_caution) doSearch(formData.num_facture_caution);
        }} />
      )}

      {showRecouvrementModal && formData.num_facture_caution && (
        <RecouvrementModal numFacture={formData.num_facture_caution} onClose={(hasChanges) => {
          setShowRecouvrementModal(false);
          if (hasChanges && formData.num_facture_caution) doSearch(formData.num_facture_caution);
        }} />
      )}

      <PartenaireModal isOpen={partenaireModal.open} onClose={() => setPartenaireModal({ open: false })} partenaireId={partenaireModal.id} onSaveSuccess={(p) => showNotif('success', `Partenaire ${p.nom_partenaire} enregistré.`)} />

    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>Chargement...</div>}>
      <HomePageInternal />
    </Suspense>
  );
}

/* ─── Helper Components ─────────────────────────────────────── */

function HomeQuickStat({ label, value, icon, color, bg }: { label: string; value: string | number; icon: React.ReactNode; color: string; bg?: string }) {
  return (
    <div style={{ 
      background: bg || 'rgba(255,255,255,0.1)', 
      backdropFilter: 'blur(10px)',
      padding: '1.25rem', 
      borderRadius: 'var(--radius-pill)', 
      border: '1px solid rgba(255,255,255,0.15)',
      display: 'flex',
      flexDirection: 'column',
      gap: '0.5rem',
      textAlign: 'left',
      boxShadow: 'var(--shadow-card)',
      transition: 'transform 0.2s ease',
      cursor: 'default'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: 'rgba(255,255,255,0.8)', fontSize: 'var(--fs-xs)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
        <div style={{ background: 'rgba(255,255,255,0.2)', padding: '0.4rem', borderRadius: 'var(--radius-control)', color: 'white' }}>{icon}</div> {label}
      </div>
      <div style={{ fontSize: 'var(--fs-xl)', fontWeight: 700, color: color, lineHeight: 1 }}>
        {value}
      </div>
    </div>
  );
}

function Field({ label, children, labelStyle, className }: { label: React.ReactNode; children: React.ReactNode; labelStyle?: React.CSSProperties; className?: string }) {
  return (
    <div className={className}>
      {label && (typeof label === 'string' ? label.trim() !== '' : true) && (
        <label style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', ...labelStyle }}>
          {label}
        </label>
      )}
      {children}
    </div>
  );
}

/**
 * Bouton d'action placé dans la grille d'une section, sans libellé au-dessus :
 * aligné en bas sur les champs voisins, teinté pour ne pas être confondu avec un champ.
 */
function SectionAction({ icon, label, count, onClick }: { icon: React.ReactNode; label: string; count?: number; onClick: () => void }) {
  return (
    <div style={{ alignSelf: 'end' }}>
      <button type="button" className="btn btn-tonal" onClick={onClick} title={label} style={{ width: '100%' }}>
        <span aria-hidden="true" style={{ display: 'flex', flexShrink: 0 }}>{icon}</span>
        <span className="btn-label">{label}</span>
        {count !== undefined && (
          <span className={`btn-count ${count === 0 ? 'btn-count-empty' : ''}`} aria-label={`${count} ligne(s)`}>
            {count}
          </span>
        )}
      </button>
    </div>
  );
}

/** Section du formulaire dossier : même traitement visuel pour toutes les sections. */
function Fieldset({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset style={{
      margin: 0,
      minInlineSize: 'auto',
      border: '1px solid var(--border)',
      borderRadius: 'var(--radius-card)',
      background: 'var(--surface)',
      padding: 'var(--space-4) var(--space-6) var(--space-6)',
    }}>
      <legend style={{
        padding: '0 var(--space-2)',
        marginLeft: 'calc(-1 * var(--space-2))',
        fontSize: 'var(--fs-sm)',
        fontWeight: 700,
        color: 'var(--text-strong)',
        textTransform: 'uppercase',
        letterSpacing: '0.04em',
      }}>
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

/** Section du modal « Nouveau dossier » : pastille d'icône, titre, sous-titre, corps encadré. */
const ModalSection = ({ title, subtitle, icon, children }: { title: string; subtitle?: string; icon: React.ReactNode; children: React.ReactNode }) => (
  <section className="nd-section">
    <div className="nd-section-titre">
      <span className="nd-section-numero" aria-hidden="true">{icon}</span>
      <div>
        <h3>{title}</h3>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
    <div className="nd-section-corps">{children}</div>
  </section>
);
