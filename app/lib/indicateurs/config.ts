/** Seuils des indicateurs du tableau de bord (valeurs validées le 2026-12-03). */

/** Délai cible de traitement, réception → transmission compta, en jours ouvrés. */
export const DELAI_CIBLE_JOURS_OUVRES = 30;

/** Un dossier ouvert sans aucune date d'étape nouvelle depuis ce nombre de jours est « dormant ». */
export const SEUIL_DORMANT_JOURS = 60;

/** Volume minimal pour classer un armateur ou un transitaire (sinon affiché « faible volume »). */
export const MIN_DOSSIERS_ARMATEUR = 5;
export const MIN_DOSSIERS_TRANSITAIRE = 10;

/** Bornes hautes des tranches d'ancienneté (jours ouvrés) : 0–14, 15–30, 31–60, plus de 60. */
export const TRANCHES_AGE = [14, 30, 60] as const;
export const LIBELLES_TRANCHES = ['≤ 14 j', '15–30 j', '31–60 j', '> 60 j'] as const;

/** Fenêtres d'observation. */
export const MOIS_HISTORIQUE = 12;
export const FENETRE_PORTAIL_JOURS = 30;

/** Écart toléré (FCFA) entre le chèque et la caution moins les retenues. */
export const TOLERANCE_RAPPROCHEMENT = 1;

/** Tailles des listes renvoyées au tableau de bord. */
export const TAILLE_CLASSEMENT = 10;
export const TAILLE_LISTE = 50;
export const TAILLE_EXEMPLES = 20;
