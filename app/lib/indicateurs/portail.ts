import { FENETRE_PORTAIL_JOURS, TAILLE_CLASSEMENT } from './config.ts';
import { joursCalendaires, lireDate, moyenne } from './dates.ts';
import { estClos, etapeDuDossier, normaliserNumero, presentationEtape } from './dossier.ts';
import type { DossierIndicateur } from './dossier.ts';

export type VisiteJour = { date: string; nombre: number };
export type DossierConsulte = { num: string; consultations: number; ouvert: boolean | null; ageJours: number | null; etape: string };
export type Portail = { jours: VisiteJour[]; total: number; moyenneJour: number | null; plusConsultes: DossierConsulte[] };

function cleJour(date: Date): string {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function etapeLisible(d: DossierIndicateur): string {
    return estClos(d) ? 'Clôturé' : presentationEtape(etapeDuDossier(d)).libelle;
}

/**
 * 13. Visites quotidiennes de la page de consultation sur 30 jours, et dossiers
 * les plus consultés avec leur état (un dossier très consulté = un client qui s'inquiète).
 */
export function calculerPortail(
    visites: readonly { visit_date: string; visit_count: number }[],
    consultations: readonly { num_facture_caution: string; consulted_at: Date | string }[],
    tousDossiers: readonly DossierIndicateur[],
    aujourdhui: Date,
): Portail {
    const parJour = new Map<string, number>();
    for (const v of visites) {
        const date = lireDate(v.visit_date);
        if (date) parJour.set(cleJour(date), (parJour.get(cleJour(date)) ?? 0) + v.visit_count);
    }
    const jours = Array.from({ length: FENETRE_PORTAIL_JOURS }, (_, i) => {
        const date = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate() - (FENETRE_PORTAIL_JOURS - 1 - i));
        return { date: cleJour(date), nombre: parJour.get(cleJour(date)) ?? 0 };
    });

    const debutFenetre = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate() - (FENETRE_PORTAIL_JOURS - 1));
    const compteur = new Map<string, number>();
    for (const c of consultations) {
        const date = lireDate(c.consulted_at);
        const num = normaliserNumero(c.num_facture_caution);
        if (date && date >= debutFenetre && num) compteur.set(num, (compteur.get(num) ?? 0) + 1);
    }

    const dossiersParNum = new Map(tousDossiers.map(d => [normaliserNumero(d.num_facture_caution), d]));
    const plusConsultes = [...compteur.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, TAILLE_CLASSEMENT)
        .map(([num, nb]) => {
            const d = dossiersParNum.get(num);
            const reception = d ? lireDate(d.date_reception) : null;
            return {
                num,
                consultations: nb,
                ouvert: d ? !estClos(d) : null,
                ageJours: reception ? joursCalendaires(reception, aujourdhui) : null,
                etape: d ? etapeLisible(d) : 'Dossier introuvable',
            };
        });

    const total = jours.reduce((s, j) => s + j.nombre, 0);
    return { jours, total, moyenneJour: moyenne(jours.map(j => j.nombre)), plusConsultes };
}
