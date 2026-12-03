const frNumberFormat = new Intl.NumberFormat('fr-FR');

/**
 * Formate un nombre à la française (1 500 000).
 * Intl utilise l'espace fine insécable (U+202F) comme séparateur de milliers ;
 * la police Outfit ne la dessine pas, les chiffres apparaissaient donc collés.
 * On la remplace par l'espace insécable classique (U+00A0), présente dans toutes les polices.
 */
export function formatNumber(value: number): string {
    return frNumberFormat.format(value).replace(/ /g, ' ');
}
