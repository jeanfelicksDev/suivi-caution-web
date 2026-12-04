'use client';

import React, { useState, useEffect, useRef } from 'react';
import { User, ChevronDown, Check } from 'lucide-react';

interface Partenaire {
    id_partenaire: number;
    nom_partenaire: string;
    num_fne?: string | null;
    email?: string | null;
}

interface PartenaireComboboxProps {
    value: string;
    onChange: (val: string) => void;
    type: 'client' | 'transitaire';
    onManage?: (id?: number) => void;
    onPartnerSelect?: (partner: Partenaire) => void;
    placeholder?: string;
    name: string;
    formData: any;
    required?: boolean;
    disabled?: boolean;
}

export default function PartenaireCombobox({
    value,
    onChange,
    type,
    onManage,
    onPartnerSelect,
    placeholder = "Sélectionner...",
    name,
    required = false,
    disabled = false
}: PartenaireComboboxProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState(value || '');
    const [options, setOptions] = useState<Partenaire[]>([]);
    const [loading, setLoading] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    // Initialiser la requête quand la valeur change (ex: chargement dossier)
    useEffect(() => {
        setQuery(value || '');
    }, [value]);

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
                if (query !== value) {
                    const exactMatch = options.find(p => p.nom_partenaire === query);
                    if (exactMatch) {
                        onChange(exactMatch.nom_partenaire);
                    } else {
                        setQuery(value || '');
                    }
                }
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [query, value, options, onChange]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (open) {
                fetchOptions();
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [query, open]);

    const fetchOptions = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/partenaires?type=${type}&query=${encodeURIComponent(query)}`);
            if (res.ok) {
                const data = await res.json();
                setOptions(data);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleSelect = (p: Partenaire) => {
        onChange(p.nom_partenaire);
        setQuery(p.nom_partenaire);
        setOpen(false);
        if (onPartnerSelect) onPartnerSelect(p);
    };

    return (
        <div ref={containerRef} style={{ position: 'relative', width: '100%' }}>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <input
                    type="text"
                    name={name}
                    autoComplete="off"
                    value={query}
                    onChange={(e) => {
                        const val = e.target.value.toUpperCase();
                        setQuery(val);
                        if (val === '') {
                            onChange('');
                        }
                        setOpen(true);
                    }}
                    onFocus={() => !disabled && setOpen(true)}
                    placeholder={placeholder}
                    style={{ width: '100%', paddingRight: '45px', cursor: disabled ? 'not-allowed' : 'text', background: disabled ? 'var(--gray-50)' : 'white' }}
                    required={required}
                    disabled={disabled}
                />
                <div style={{ position: 'absolute', right: '5px', display: 'flex', gap: '2px', alignItems: 'center' }}>
                    {!disabled && (
                        <>
                            <button
                                type="button"
                                onClick={() => setOpen(!open)}
                                style={{ background: 'none', border: 'none', padding: '4px', cursor: 'pointer', color: 'var(--gray-400)' }}
                            >
                                <ChevronDown size={14} style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }} />
                            </button>
                            {onManage && (
                                <button
                                    type="button"
                                    onClick={async () => {
                                        if (!query) {
                                            onManage(undefined);
                                            return;
                                        }
                                        const exactMatch = options.find(p => p.nom_partenaire === query);
                                        if (exactMatch) {
                                            onManage(exactMatch.id_partenaire);
                                        } else {
                                            setLoading(true);
                                            try {
                                                const res = await fetch(`/api/partenaires?type=${type}&query=${encodeURIComponent(query)}`);
                                                if (res.ok) {
                                                    const data = await res.json();
                                                    const match = data.find((p: Partenaire) => p.nom_partenaire === query);
                                                    onManage(match ? match.id_partenaire : undefined);
                                                } else {
                                                    onManage(undefined);
                                                }
                                            } catch {
                                                onManage(undefined);
                                            } finally {
                                                setLoading(false);
                                            }
                                        }
                                    }}
                                    style={{ background: 'none', border: 'none', padding: '4px', cursor: 'pointer', color: 'var(--btn-chaud-texte)' }}
                                    title="Gérer partenaires"
                                >
                                    <User size={14} />
                                </button>
                            )}
                        </>
                    )}
                </div>
            </div>

            {open && (
                <div style={{
                    position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 1000,
                    background: 'white', borderRadius: 'var(--radius-control)', marginTop: '4px',
                    boxShadow: 'var(--shadow-overlay)',
                    border: '1px solid var(--gray-200)', maxHeight: '250px', overflowY: 'auto'
                }}>
                    {loading && <div style={{ padding: '8px 12px', fontSize: 'var(--fs-xs)', color: 'var(--gray-400)' }}>Recherche...</div>}
                    {!loading && options.length === 0 && (
                        <div style={{ padding: '8px 12px', fontSize: 'var(--fs-xs)', color: 'var(--gray-400)' }}>Aucun résultat</div>
                    )}
                    {options.map((p) => (
                        <div
                            key={p.id_partenaire}
                            onClick={() => handleSelect(p)}
                            style={{
                                padding: '8px 12px', cursor: 'pointer', fontSize: 'var(--fs-sm)',
                                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                background: query === p.nom_partenaire ? 'var(--gray-100)' : 'transparent',
                                borderBottom: '1px solid var(--gray-100)'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = 'var(--gray-50)'}
                            onMouseLeave={(e) => e.currentTarget.style.background = query === p.nom_partenaire ? 'var(--gray-100)' : 'transparent'}
                        >
                            <div>
                                <div style={{ fontWeight: 600 }}>{p.nom_partenaire}</div>
                                {p.num_fne && <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--gray-500)' }}>FNE: {p.num_fne}</div>}
                            </div>
                            {query === p.nom_partenaire && <Check size={14} color="var(--success)" />}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
