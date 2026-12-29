import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CURSOR, sanitize, textWidth, width, wrap } from '../src/text.ts';

test('width counts wide, combining and emoji graphemes', () => {
    assert.equal(width('a'), 1);
    assert.equal(width('漢'), 2);
    assert.equal(width('👍'), 2);
    assert.equal(width('\u0301'), 0);
    assert.equal(textWidth('\x1b[36mab漢\x1b[39m'), 4);
});

test('sanitize strips escapes and control characters', () => {
    assert.equal(sanitize('a\x1b[31mb\x07c\td'), 'abc d');
    assert.equal(sanitize('a\r\nb'), 'a b');
    assert.equal(sanitize('a\r\nb', true), 'a\nb');
});

test('wrap splits by column and reports the cursor', () => {
    assert.deepEqual(wrap([`abcde${CURSOR}f`], 4), { rows: ['abcd', 'ef'], cursor: { row: 1, col: 1 } });
    assert.deepEqual(wrap([`abcd${CURSOR}`], 4), { rows: ['abcd', ''], cursor: { row: 1, col: 0 } });
    assert.deepEqual(wrap(['ab漢'], 3).rows, ['ab', '漢']);
});

test('wrap treats escape sequences as zero width', () => {
    assert.deepEqual(wrap(['\x1b[36mabcd\x1b[39m'], 4).rows, ['\x1b[36mabcd\x1b[39m']);
});
