'use client';

import React, { useState, useEffect } from 'react';
import { X, Save, Phone, User, ShieldCheck } from 'lucide-react';
import { useAuth } from './AuthProvider';

interface Partenaire {
    id_partenaire?: number;
    nom_partenaire: string;
    est_client: number;
    est_transitaire: number;
    num_fne: string | null;
    telephone: string | null;
}

interface PartenaireModalProps {
    isOpen: boolean;
    onClose: () => void;
    partenaireId?: number;
    onSaveSuccess: (p: Partenaire) => void;
}

export default function PartenaireModal({
    isOpen,
    onClose,
    partenaireId,
    onSaveSuccess
}: PartenaireModalProps) {
    const [form, setForm] = useState<Partenaire>({
        nom_partenaire: '',
        est_client: 0,
        est_transitaire: 0,
        num_fne: '',
        telephone: '',
    });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const { user } = useAuth();
    const perms = Array.isArray(user?.permissions) ? user?.permissions : [];
    const isAdmin = user?.role === 'ADMIN';
    const canWrite = isAdmin || perms.includes('PARTENAIRE_WRITE') || perms.includes('DOSSIER_WRITE');

    useEffect(() => {
        if (isOpen && partenaireId) {
            fetch(`/api/partenaires/${partenaireId}`)
                .then(res => res.json())
                .then(data => setForm(data))
                .catch(err => console.error(err));
        } else if (isOpen) {
            setForm({
                nom_partenaire: '',
                est_client: 0,
                est_transitaire: 0,
                num_fne: '',
                telephone: '',
            });
        }
    }, [isOpen, partenaireId]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (form.est_client === 0 && form.est_transitaire === 0) {
            setError('Veuillez cocher Client ou Transitaire.');
            return;
        }
        setLoading(true);
        setError(null);
        try {
            const method = partenaireId ? 'PATCH' : 'POST';
            const url = partenaireId ? `/api/partenaires/${partenaireId}` : '/api/partenaires';
            const res = await fetch(url, {
                method,
                headers: { 
                    'Content-Type': 'application/json',
                    'x-user-id': user?.id.toString() || ''
                },
                body: JSON.stringify(form)
            });
            if (!res.ok) throw new Error('Erreur lors de la sauvegarde');
            const saved = await res.json();
            onSaveSuccess(saved);
            onClose();
        } catch (err: any) {
            setError(err.message);
        } finally {
            setLoading(false);
        }
    };

    if (!isOpen) return null;

    return (
        <div style={{
            position: 'fixed', inset: 0, zIndex: 1000,
            background: 'rgba(15,23,42,0.6)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem'
        }}>
            <div style={{
                background: 'white', borderRadius: 'var(--radius-card)', width: '100%', maxWidth: '450px',
                boxShadow: 'var(--shadow-overlay)',
                border: '2px solid var(--accent)',
            }}>
                <div style={{
                    padding: '1.25rem', borderBottom: '1px solid var(--gray-200)',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    background: 'linear-gradient(135deg, var(--primary), var(--accent))',
                    borderRadius: '0.9rem 0.9rem 0 0', color: 'white'
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <ShieldCheck size={20} />
                        <h3 style={{ margin: 0, color: 'white' }}>Gérer Partenaire</h3>
                    </div>
                    <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'white', cursor: 'pointer' }}>
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit} style={{ padding: '1.5rem' }}>
                    {error && <div style={{ color: 'var(--danger)', marginBottom: '1rem', fontSize: 'var(--fs-sm)' }}>{error}</div>}

                    <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.25rem' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: 'var(--fs-base)', fontWeight: 600, cursor: 'pointer' }}>
                            <input 
                                type="checkbox" 
                                checked={form.est_client === 1} 
                                onChange={e => setForm({ 
                                    ...form, 
                                    est_client: e.target.checked ? 1 : 0, 
                                    est_transitaire: e.target.checked ? 0 : form.est_transitaire 
                                })} 
                                disabled={!canWrite}
                                style={{ cursor: !canWrite ? 'not-allowed' : 'pointer' }}
                            />
                            Client
                        </label>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: 'var(--fs-base)', fontWeight: 600, cursor: !canWrite ? 'not-allowed' : 'pointer' }}>
                            <input 
                                type="checkbox" 
                                checked={form.est_transitaire === 1} 
                                onChange={e => setForm({ 
                                    ...form, 
                                    est_transitaire: e.target.checked ? 1 : 0, 
                                    est_client: e.target.checked ? 0 : form.est_client 
                                })} 
                                disabled={!canWrite}
                                style={{ cursor: !canWrite ? 'not-allowed' : 'pointer' }}
                            />
                            Transitaire
                        </label>
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                        <label style={{ display: 'block', fontSize: 'var(--fs-xs)', fontWeight: 700, marginBottom: '0.25rem', textTransform: 'uppercase' }}>
                            Nom Partenaire <span style={{ color: 'var(--danger)' }}>*</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                            <User size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                            <input type="text" value={form.nom_partenaire} onChange={e => setForm({ ...form, nom_partenaire: e.target.value.toUpperCase() })}
                                style={{ paddingLeft: '2.5rem', width: '100%', cursor: !canWrite ? 'not-allowed' : 'text', background: !canWrite ? 'var(--gray-50)' : 'white' }} 
                                placeholder="—" required disabled={!canWrite} />
                        </div>
                    </div>

                    <div style={{ marginBottom: '1rem' }}>
                        <label style={{ display: 'block', fontSize: 'var(--fs-xs)', fontWeight: 700, marginBottom: '0.25rem', textTransform: 'uppercase' }}>
                            Numéro FNE
                        </label>
                        <input type="text" value={form.num_fne || ''} onChange={e => setForm({ ...form, num_fne: e.target.value.toUpperCase() })}
                            style={{ width: '100%', cursor: !canWrite ? 'not-allowed' : 'text', background: !canWrite ? 'var(--gray-50)' : 'white' }} 
                            placeholder="Ex: FNE-001" disabled={!canWrite} />
                    </div>

                    <div style={{ marginBottom: '1.5rem' }}>
                        <label style={{ display: 'block', fontSize: 'var(--fs-xs)', fontWeight: 700, marginBottom: '0.25rem', textTransform: 'uppercase' }}>
                            Téléphone <span style={{ color: 'var(--danger)' }}>*</span>
                        </label>
                        <div style={{ position: 'relative' }}>
                            <Phone size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--gray-400)' }} />
                            <input type="text" value={form.telephone || ''} onChange={e => setForm({ ...form, telephone: e.target.value.toUpperCase() })}
                                style={{ paddingLeft: '2.5rem', width: '100%', cursor: !canWrite ? 'not-allowed' : 'text', background: !canWrite ? 'var(--gray-50)' : 'white' }} 
                                placeholder="—" required disabled={!canWrite} />
                        </div>
                    </div>



                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                        <button type="button" onClick={onClose} className="btn btn-secondary" style={{ flex: 1 }}>{canWrite ? 'Annuler' : 'Fermer'}</button>
                        {canWrite && (
                            <button type="submit" className="btn btn-primary" style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }} disabled={loading}>
                                <Save size={16} />
                                {loading ? 'Soumission...' : 'Enregistrer'}
                            </button>
                        )}
                    </div>
                </form>
            </div>
        </div>
    );
}
