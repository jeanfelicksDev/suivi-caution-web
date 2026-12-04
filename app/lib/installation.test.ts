import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { DELAI_RAPPEL_MS, doitProposerInstallation, estAppareilIos } from './installation.ts';

describe('doitProposerInstallation', () => {
    const maintenant = Date.UTC(2026, 11, 4, 10, 0, 0);

    test('propose quand rien n’a été refusé et que l’appli n’est pas installée', () => {
        assert.equal(doitProposerInstallation({ estInstallee: false, refusLe: null, maintenant }), true);
    });

    test('ne propose jamais quand l’appli tourne déjà en mode installé', () => {
        assert.equal(doitProposerInstallation({ estInstallee: true, refusLe: null, maintenant }), false);
    });

    test('se tait pendant le délai de rappel après un refus', () => {
        const refusLe = maintenant - DELAI_RAPPEL_MS + 60_000;
        assert.equal(doitProposerInstallation({ estInstallee: false, refusLe, maintenant }), false);
    });

    test('repropose une fois le délai de rappel écoulé', () => {
        const refusLe = maintenant - DELAI_RAPPEL_MS - 1;
        assert.equal(doitProposerInstallation({ estInstallee: false, refusLe, maintenant }), true);
    });

    test('ignore une date de refus illisible', () => {
        assert.equal(doitProposerInstallation({ estInstallee: false, refusLe: Number.NaN, maintenant }), true);
    });
});

describe('estAppareilIos', () => {
    test('reconnaît un iPhone', () => {
        const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1';
        assert.equal(estAppareilIos(ua, 5), true);
    });

    test('reconnaît un iPad qui se présente comme un Mac tactile', () => {
        const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
        assert.equal(estAppareilIos(ua, 5), true);
    });

    test('ne confond pas un vrai Mac sans écran tactile', () => {
        const ua = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15';
        assert.equal(estAppareilIos(ua, 0), false);
    });

    test('ne confond pas Android ou Windows', () => {
        assert.equal(estAppareilIos('Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36', 5), false);
        assert.equal(estAppareilIos('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0 Safari/537.36', 0), false);
    });
});
