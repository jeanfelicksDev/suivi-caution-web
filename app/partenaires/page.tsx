'use client';

import React, { useState, useEffect } from 'react';
import { Search, Plus, Edit2, ShieldCheck, User, Building, Trash2, Eye } from 'lucide-react';
import PartenaireModal from '../components/PartenaireModal';
import { useAuth } from '../components/AuthProvider';

interface Partenaire {
    id_partenaire: number;
    nom_partenaire: string;
    est_client: number;
    est_transitaire: number;
    num_fne: string | null;
    telephone: string | null;
}

export default function PartenairesPage() {
    const [partenaires, setPartenaires] = useState<Partenaire[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterType, setFilterType] = useState('all'); // 'all', 'client', 'transitaire'

    const [modalOpen, setModalOpen] = useState(false);
    const [selectedId, setSelectedId] = useState<number | undefined>(undefined);
    const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);
    const { user } = useAuth();
    const perms = Array.isArray(user?.permissions) ? user?.permissions : [];
    const isAdmin = user?.role === 'ADMIN';
    const canWritePartenaire = isAdmin || perms.includes('PARTENAIRE_WRITE');

    const loadPartenaires = async () => {
        setLoading(true);
        try {
            const url = `/api/partenaires?query=${encodeURIComponent(searchQuery)}${filterType !== 'all' ? `&type=${filterType}` : ''}`;
            const res = await fetch(url);
            if (res.ok) {
                const data = await res.json();
                setPartenaires(data);
            }
        } catch (error) {
            console.error(error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        const timer = setTimeout(() => {
            loadPartenaires();
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery, filterType]);

    const handleCreate = () => {
        setSelectedId(undefined);
        setModalOpen(true);
    };

    const handleEdit = (id: number) => {
        setSelectedId(id);
        setModalOpen(true);
    };

    const handleModalSuccess = () => { loadPartenaires(); };

    const handleDelete = async (id: number) => {
        if (deleteConfirmId !== id) {
            setDeleteConfirmId(id);
            setTimeout(() => setDeleteConfirmId(null), 3000);
            return;
        }
        setDeleteConfirmId(null);
        setDeleting(true);
        try {
            const res = await fetch(`/api/partenaires/${id}`, { 
                method: 'DELETE',
                headers: { 'x-user-id': user?.id.toString() || '' }
            });
            if (res.ok) {
                setPartenaires(prev => prev.filter(p => p.id_partenaire !== id));
            }
        } catch (e) { console.error(e); }
        finally { setDeleting(false); }
    };

    return (
        <div className="container" style={{ padding: '2rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
                <div>
                    <h1 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: 'var(--fs-xl)', fontWeight: 700, margin: 0, color: 'var(--primary)' }}>
                        <ShieldCheck size={28} color="var(--accent)" />
                        Gestion des Partenaires
                        {!loading && (
                            <span style={{ fontSize: 'var(--fs-sm)', fontWeight: 700, background: 'var(--accent)', color: 'white', borderRadius: 'var(--radius-pill)', padding: '0.2rem 0.75rem', marginLeft: '0.25rem' }}>
                                {partenaires.length} partenaire{partenaires.length > 1 ? 's' : ''}
                            </span>
                        )}
                    </h1>
                    <p style={{ color: 'var(--text-muted)', margin: '0.25rem 0 0 0' }}>Gérez la liste de vos clients et transitaires</p>
                </div>
                {canWritePartenaire && (
                    <button onClick={handleCreate} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Plus size={18} />
                        Nouveau Partenaire
                    </button>
                )}
            </div>

            <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem', display: 'flex', gap: '1rem', alignItems: 'center', background: 'white' }}>
                <div style={{ flex: 1, position: 'relative' }}>
                    <Search size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                        type="text"
                        placeholder="Rechercher par nom..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        style={{ paddingLeft: '2.5rem', width: '100%' }}
                    />
                </div>
                <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    style={{ width: '200px' }}
                >
                    <option value="all">—</option>
                    <option value="client">Clients uniquement</option>
                    <option value="transitaire">Transitaires uniquement</option>
                </select>
            </div>

            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div style={{ overflowX: 'auto', overflowY: 'auto', maxHeight: 'calc(100vh - 260px)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                        <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                            <tr style={{ background: 'var(--gray-50)', borderBottom: '2px solid var(--gray-200)' }}>
                                <th style={{ padding: '0.75rem 0.5rem 0.75rem 1rem', fontSize: 'var(--fs-xs)', textTransform: 'uppercase', color: 'var(--gray-400)', width: 48, textAlign: 'center' }}>#</th>
                                <th style={{ padding: '1rem', fontSize: 'var(--fs-xs)', textTransform: 'uppercase', color: 'var(--gray-500)' }}>Nom Partenaire</th>
                                <th style={{ padding: '1rem', fontSize: 'var(--fs-xs)', textTransform: 'uppercase', color: 'var(--gray-500)' }}>Type</th>
                                <th style={{ padding: '1rem', fontSize: 'var(--fs-xs)', textTransform: 'uppercase', color: 'var(--gray-500)' }}>Numéro FNE</th>
                                <th style={{ padding: '1rem', fontSize: 'var(--fs-xs)', textTransform: 'uppercase', color: 'var(--gray-500)' }}>Contact</th>
                                <th style={{ padding: '1rem', fontSize: 'var(--fs-xs)', textTransform: 'uppercase', color: 'var(--gray-500)', textAlign: 'right' }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {loading ? (
                                <tr>
                                    <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--gray-400)' }}>Chargement...</td>
                                </tr>
                            ) : partenaires.length === 0 ? (
                                <tr>
                                    <td colSpan={5} style={{ padding: '2rem', textAlign: 'center', color: 'var(--gray-400)' }}>Aucun partenaire trouvé.</td>
                                </tr>
                            ) : (
                                partenaires.map((p, index) => (
                                    <tr key={p.id_partenaire} style={{ borderBottom: '1px solid var(--gray-100)' }}>
                                        <td style={{ padding: '0.75rem 0.5rem', textAlign: 'center', color: 'var(--gray-400)', fontSize: 'var(--fs-xs)', fontWeight: 600 }}>{index + 1}</td>
                                        <td style={{ padding: '1rem', fontWeight: 600 }}>{p.nom_partenaire}</td>
                                        <td style={{ padding: '1rem' }}>
                                            <div style={{ display: 'flex', gap: '0.4rem' }}>
                                                {p.est_client === 1 && (
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', padding: '0.2rem 0.5rem', background: 'var(--success-bg)', color: 'var(--success)', borderRadius: 'var(--radius-control)', fontSize: 'var(--fs-xs)', fontWeight: 700 }}>
                                                        <User size={12} /> Client
                                                    </span>
                                                )}
                                                {p.est_transitaire === 1 && (
                                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.2rem', padding: '0.2rem 0.5rem', background: 'var(--brand-50)', color: 'var(--brand-600)', borderRadius: 'var(--radius-control)', fontSize: 'var(--fs-xs)', fontWeight: 700 }}>
                                                        <Building size={12} /> Transitaire
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td style={{ padding: '1rem', color: 'var(--gray-500)' }}>{p.num_fne || '—'}</td>
                                        <td style={{ padding: '1rem', fontSize: 'var(--fs-sm)', color: 'var(--gray-500)' }}>
                                            {p.telephone ? <div>📞 {p.telephone}</div> : '—'}
                                        </td>
                                        <td style={{ padding: '0.75rem', textAlign: 'right' }}>
                                            <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                                                <button
                                                    onClick={() => handleEdit(p.id_partenaire)}
                                                    className="btn btn-secondary"
                                                    style={{ padding: '0.4rem', display: 'inline-flex' }}
                                                    title={canWritePartenaire ? "Modifier" : "Consulter"}
                                                >
                                                    {canWritePartenaire ? <Edit2 size={15} color="var(--accent)" /> : <Eye size={15} color="var(--gray-400)" />}
                                                </button>
                                                {canWritePartenaire && (
                                                    <button
                                                        onClick={() => handleDelete(p.id_partenaire)}
                                                        disabled={deleting}
                                                        style={{
                                                            padding: deleteConfirmId === p.id_partenaire ? '0.4rem 0.6rem' : '0.4rem',
                                                            display: 'inline-flex', alignItems: 'center', gap: '0.3rem',
                                                            borderRadius: 'var(--radius-control)', border: '1px solid var(--danger-border)', cursor: 'pointer',
                                                            background: deleteConfirmId === p.id_partenaire ? 'var(--danger)' : 'var(--danger-bg)',
                                                            color: deleteConfirmId === p.id_partenaire ? 'white' : 'var(--danger-fg)',
                                                            fontWeight: 700, fontSize: 'var(--fs-xs)',
                                                            transition: 'all 0.2s', whiteSpace: 'nowrap'
                                                        }}
                                                        title="Supprimer"
                                                    >
                                                        <Trash2 size={14} />
                                                        {deleteConfirmId === p.id_partenaire && <span>Confirmer ?</span>}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <PartenaireModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                partenaireId={selectedId}
                onSaveSuccess={handleModalSuccess}
            />
        </div>
    );
}
