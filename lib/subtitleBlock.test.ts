import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickSubtitleBlock } from './subtitleBlock.ts';

test('un subtítulo solo queda igual', () => {
    const r = pickSubtitleBlock("I can't believe you did that.");
    assert.equal(r.text, "I can't believe you did that.");
    assert.equal(r.isolated, false);
});

test('dos líneas del mismo subtítulo se unen', () => {
    assert.equal(pickSubtitleBlock('I told you\nnot to open the door.').text, 'I told you not to open the door.');
});

test('quita menú, reloj y marca y deja el subtítulo', () => {
    const r = pickSubtitleBlock('NETFLIX\nSKIP INTRO\n\n12:04 / 45:30\n\nWe need to get out of here\nbefore they find us.\n\nwww.canal.com');
    assert.equal(r.text, 'We need to get out of here before they find us.');
    assert.equal(r.isolated, true);
});

test('con varios bloques de frase elige el de abajo', () => {
    const r = pickSubtitleBlock('Next episode starts soon\n\nDon\'t look at me like that.');
    assert.equal(r.text, "Don't look at me like that.");
    assert.equal(r.isolated, true);
});

test('si nada parece frase devuelve todo el texto', () => {
    const r = pickSubtitleBlock('Okay\nHD');
    assert.equal(r.isolated, false);
    assert.equal(r.text, 'Okay HD');
});

test('vacío', () => {
    assert.deepEqual(pickSubtitleBlock('  '), { text: '', isolated: false });
});
