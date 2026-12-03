import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { centile, joursOuvresHorsSuspension, lireDate, mediane } from './dates.ts';
import { CHAMPS_DATE, fusionnerCheques } from './dossier.ts';
import type { DossierIndicateur, Retenue } from './dossier.ts';
import { calculerEncours, calculerRembourseDuMois, calculerTauxRetenue } from './argent.ts';
import { calculerRespectCible } from './delais.ts';
import { calculerDormants, calculerFlux, calculerPyramide } from './stock.ts';
import { calculerCloturesSansCheque, calculerLitiges } from './risques.ts';
import { calculerQualite } from './qualite.ts';
import { estEnAttente } from '../attente-regles.ts';

/** Mercredi 3 décembre 2026, date de référence de tous les tests. */
const AUJOURDHUI = new Date(2026, 11, 3);

function dossier(champs: Partial<DossierIndicateur> & { id: number }): DossierIndicateur {
    const dates = Object.fromEntries(CHAMPS_DATE.map(c => [c, null])) as Record<typeof CHAMPS_DATE[number], null>;
    return {
        ...dates,
        num_facture_caution: `FI${champs.id}`, num_avoir: null, montant_caution: 1_000_000,
        armateur: 'OOCL', client_nom: 'CLIENT', transitaire_nom: 'TRANSIT', raison_suspension: null,
        num_cheque: null, cloture_sans_cheque: null,
        ...champs,
    };
}

const sansRetenue = new Map<string, Retenue>();

describe('lireDate', () => {
    test('lit les formats ISO, ISO avec heure, français et série Excel', () => {
        assert.deepEqual(lireDate('2026-03-15'), new Date(2026, 2, 15));
        assert.deepEqual(lireDate('2026-03-15T00:00:00.000Z'), new Date(2026, 2, 15));
        assert.deepEqual(lireDate('15/03/2026'), new Date(2026, 2, 15));
        assert.deepEqual(lireDate('45658'), new Date(2025, 0, 1));
    });

    test('renvoie null pour une date impossible ou vide', () => {
        assert.equal(lireDate('31/02/2026'), null);
        assert.equal(lireDate(''), null);
        assert.equal(lireDate('—'), null);
    });
});

describe('calculs de base', () => {
    test('déduit seulement la partie de la suspension comprise dans la période', () => {
        const lundi = new Date(2026, 10, 30);
        const lundiSuivant = new Date(2026, 11, 7);
        assert.equal(joursOuvresHorsSuspension(lundi, lundiSuivant, null, null), 5);
        assert.equal(joursOuvresHorsSuspension(lundi, lundiSuivant, new Date(2026, 11, 2), new Date(2026, 11, 4)), 3);
        assert.equal(joursOuvresHorsSuspension(lundi, lundiSuivant, new Date(2026, 9, 1), null), 0);
    });

    test('médiane et 90e centile par interpolation', () => {
        assert.equal(mediane([1, 2, 3, 4, 100]), 3);
        assert.equal(centile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.9), 9);
        assert.equal(mediane([]), null);
    });

    test("un chèque Excel prime sur l'ancien Access et n'est compté qu'une fois", () => {
        const cheques = fusionnerCheques(
            [{ id: 2, num_facture_caution: 'fi1 ', montant: 900, date_cheque: '2026-12-01' }],
            [{ id: 1, num_fact_caution: 'FI1', montant_cheque: 500, date_cheque: new Date(2026, 10, 1) },
                { id: 3, num_fact_caution: 'FI2', montant_cheque: 700, date_cheque: null }],
        );
        assert.equal(cheques.size, 2);
        assert.equal(cheques.get('FI1')?.montant, 900);
        assert.equal(cheques.get('FI2')?.montant, 700);
    });
});

describe('files d’attente', () => {
    test('une date hors du périmètre de la page (BAD) ne sort pas le dossier de sa file', () => {
        const d = dossier({ id: 1, date_transmission_ligne: '2026-11-01', date_bad: '2026-11-10' });
        assert.equal(estEnAttente(d, 'armateur'), true);
    });

    test('la pyramide range chaque dossier dans sa tranche d’ancienneté', () => {
        const pyramide = calculerPyramide([
            dossier({ id: 1, date_transmission_ligne: '2026-12-01' }),
            dossier({ id: 2, date_transmission_ligne: '2026-06-01' }),
        ], AUJOURDHUI);
        const armateur = pyramide.find(l => l.file === 'armateur');
        assert.equal(armateur?.total, 2);
        assert.deepEqual(armateur?.tranches, [1, 0, 0, 1]);
    });
});

describe('argent', () => {
    const retenues = new Map<string, Retenue>([['FI2', { detentions: 200_000, nbDetentions: 1, recouvrements: 50_000 }]]);
    const dossiers = [
        dossier({ id: 1, date_reception: '2026-10-01', date_transmission_ligne: '2026-10-05' }),
        dossier({ id: 2, date_reception: '2026-11-01', date_cheque: '2026-12-02' }),
        dossier({ id: 3, date_reception: '2026-11-20', montant_caution: null }),
    ];

    test("l'encours ne compte que les dossiers ouverts et isole ceux sans montant", () => {
        const encours = calculerEncours(dossiers, retenues, AUJOURDHUI);
        assert.equal(encours.brut, 1_000_000);
        assert.equal(encours.nbDossiers, 2);
        assert.equal(encours.nbSansMontant, 1);
        assert.equal(encours.parFile.find(f => f.file === 'armateur')?.montant, 1_000_000);
        assert.equal(encours.finMoisPrecedent, 2_000_000);
    });

    test('le taux de retenue porte sur les dossiers clos', () => {
        const retenue = calculerTauxRetenue(dossiers, retenues);
        assert.equal(retenue.nb, 1);
        assert.equal(retenue.montantRetenu, 250_000);
        assert.equal(retenue.taux, 25);
    });

    test("les chèques du mois respectent le filtre armateur", () => {
        const cheques = fusionnerCheques([
            { id: 1, num_facture_caution: 'FI2', montant: 750_000, date_cheque: '02/12/2026' },
            { id: 2, num_facture_caution: 'FI9', montant: 100_000, date_cheque: '2026-12-01' },
        ], []);
        assert.equal(calculerRembourseDuMois(cheques, dossiers, null, AUJOURDHUI).montant, 850_000);
        assert.equal(calculerRembourseDuMois(cheques, dossiers, 'OOCL', AUJOURDHUI).montant, 750_000);
    });
});

describe('délais et stock', () => {
    test('le respect du délai cible compte les dossiers transmis à la compta', () => {
        const respect = calculerRespectCible([
            dossier({ id: 1, date_reception: '2026-11-02', date_transmission_compta: '2026-11-16' }),
            dossier({ id: 2, date_reception: '2026-06-01', date_transmission_compta: '2026-11-16' }),
        ], AUJOURDHUI);
        assert.equal(respect.taux, 50);
        assert.equal(respect.horsDelai[0].num, 'FI2');
    });

    test('un dossier ouvert sans mouvement depuis plus de 60 jours est dormant', () => {
        const dormants = calculerDormants([
            dossier({ id: 1, date_reception: '2026-01-10', date_trans_sce_detention: '2026-02-01' }),
            dossier({ id: 2, date_reception: '2026-11-20' }),
            dossier({ id: 3, date_reception: '2026-01-10', date_cloture: '2026-02-01' }),
        ], AUJOURDHUI);
        assert.equal(dormants.nb, 1);
        assert.equal(dormants.liste[0].derniereEtape, 'Transmission détention');
    });

    test('le flux compte entrées, sorties et stock en fin de mois', () => {
        const flux = calculerFlux([
            dossier({ id: 1, date_reception: '2026-11-05', date_cheque: '2026-12-01' }),
            dossier({ id: 2, date_reception: '2026-11-10' }),
        ], AUJOURDHUI);
        const novembre = flux.find(m => m.mois === '2026-11');
        const decembre = flux.find(m => m.mois === '2026-12');
        assert.deepEqual(novembre, { mois: '2026-11', entrees: 2, sorties: 0, stockFin: 2 });
        assert.deepEqual(decembre, { mois: '2026-12', entrees: 0, sorties: 1, stockFin: 1 });
    });
});

describe('risques et qualité', () => {
    test('les frais de détention ne comptent pas comme litiges', () => {
        const retenues = new Map<string, Retenue>([
            ['FI1', { detentions: 300_000, nbDetentions: 1, recouvrements: 0 }],
            ['FI2', { detentions: 100_000, nbDetentions: 1, recouvrements: 0 }],
        ]);
        const litiges = calculerLitiges([
            dossier({ id: 1 }),
            dossier({ id: 2, date_mise_litige: '2026-11-01' }),
            dossier({ id: 3 }),
            dossier({ id: 4 }),
        ], retenues);
        assert.equal(litiges.nbLitiges, 1);
        assert.equal(litiges.detention.nbAvecDetention, 2);
        assert.equal(litiges.detention.montantMoyen, 200_000);
    });

    test("une clôture n'est « sans chèque » que si aucune liste importée n'a de chèque", () => {
        const cheques = fusionnerCheques([{ id: 1, num_facture_caution: 'FI2', montant: 1, date_cheque: null }], []);
        const resultat = calculerCloturesSansCheque([
            dossier({ id: 1, date_cloture: '2026-11-01' }),
            dossier({ id: 2, date_cloture: '2026-11-01' }),
        ], cheques);
        assert.equal(resultat.nb, 1);
        assert.equal(resultat.liste[0].num, 'FI1');
    });

    test('détecte désordre de dates, doublon et écart de rapprochement', () => {
        const cheques = fusionnerCheques([{ id: 1, num_facture_caution: 'FI3', montant: 900_000, date_cheque: '2026-11-01' }], []);
        const controles = calculerQualite([
            dossier({ id: 1, date_transmission_ligne: '2026-11-10', date_retour_ligne: '2026-11-01', date_reception: '2026-11-01' }),
            dossier({ id: 2, num_facture_caution: 'FI1', date_reception: '2026-11-01' }),
            dossier({ id: 3, date_reception: '2026-10-01', date_cheque: '2026-11-01' }),
        ], sansRetenue, cheques, AUJOURDHUI);
        const nb = (code: string) => controles.find(c => c.code === code)?.nb;
        assert.equal(nb('ordre'), 1);
        assert.equal(nb('doublons'), 1);
        assert.equal(nb('rapprochement'), 1);
    });
});
