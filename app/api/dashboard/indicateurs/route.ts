import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { checkPermission } from '@/lib/auth-server';
import { calculerIndicateurs } from '@/app/lib/indicateurs/index.ts';
import { CHAMPS_DATE } from '@/app/lib/indicateurs/dossier.ts';
import type { DossierIndicateur } from '@/app/lib/indicateurs/dossier.ts';
import { FENETRE_PORTAIL_JOURS } from '@/app/lib/indicateurs/config.ts';

/** Champs lus sur chaque dossier : toutes les dates du parcours et les infos utiles aux classements. */
const SELECTION_DOSSIER = {
    id: true,
    num_facture_caution: true,
    num_avoir: true,
    montant_caution: true,
    armateur: true,
    client_nom: true,
    transitaire_nom: true,
    raison_suspension: true,
    num_cheque: true,
    cloture_sans_cheque: true,
    ...Object.fromEntries(CHAMPS_DATE.map(champ => [champ, true])),
};

const FILTRE_DATE = /^\d{4}-\d{2}-\d{2}$/;

function lireFiltre(valeur: string | null): string | null {
    return valeur && FILTRE_DATE.test(valeur) ? valeur : null;
}

/**
 * GET /api/dashboard/indicateurs?armateur=&startDate=AAAA-MM-JJ&endDate=AAAA-MM-JJ
 * Lecture seule : aucune écriture en base. Réservé aux utilisateurs ayant accès au tableau de bord.
 */
export async function GET(request: Request) {
    const userId = request.headers.get('x-user-id') ?? undefined;
    if (!await checkPermission(userId, 'DASHBOARD')) {
        return NextResponse.json({ error: 'Accès au tableau de bord refusé.' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const filtres = {
        armateur: searchParams.get('armateur')?.trim() || null,
        debut: lireFiltre(searchParams.get('startDate')),
        fin: lireFiltre(searchParams.get('endDate')),
    };
    const aujourdhui = new Date();
    const debutPortail = new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate() - FENETRE_PORTAIL_JOURS);

    try {
        const [dossiers, detentions, recouvrements, chequesExcel, chequesAccess, visites, consultations] = await Promise.all([
            prisma.dossiers_caution.findMany({ select: SELECTION_DOSSIER }),
            prisma.facture_dmdt.groupBy({ by: ['num_facture_caution'], _sum: { montant_facture: true }, _count: { _all: true } }),
            prisma.montant_recouvrer.groupBy({ by: ['num_facture_caution'], _sum: { montant: true } }),
            prisma.cheques_emis.findMany({ select: { id: true, num_facture_caution: true, montant: true, date_cheque: true } }),
            prisma.cheque_details.findMany({ select: { id: true, num_fact_caution: true, montant_cheque: true, date_cheque: true } }),
            prisma.page_visits.findMany({ where: { page_name: 'consultation' }, select: { visit_date: true, visit_count: true } }),
            prisma.recent_consultations.findMany({
                where: { consulted_at: { gte: debutPortail } },
                select: { num_facture_caution: true, consulted_at: true },
            }),
        ]);

        const indicateurs = calculerIndicateurs({
            dossiers: dossiers as unknown as DossierIndicateur[],
            detentions: detentions.map(l => ({ num_facture_caution: l.num_facture_caution, montant: l._sum.montant_facture ?? 0, nb: l._count._all })),
            recouvrements: recouvrements.map(l => ({ num_facture_caution: l.num_facture_caution, montant: l._sum.montant ?? 0 })),
            chequesExcel,
            chequesAccess,
            visites,
            consultations,
        }, filtres, aujourdhui);

        return NextResponse.json(indicateurs);
    } catch (error) {
        console.error('Calcul des indicateurs impossible :', error);
        return NextResponse.json({ error: 'Les indicateurs ne peuvent pas être calculés pour le moment.' }, { status: 500 });
    }
}
