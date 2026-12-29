import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dim, paint, underline } from '../src/style.ts';
import { configure, resolveTheme } from '../src/theme.ts';

delete process.env['NO_COLOR'];

test('defaults are unobtrusive', () => {
    const theme = resolveTheme();
    assert.equal(theme.primary, undefined);
    assert.equal(theme.secondary, 'cyan');
    assert.equal(theme.indent, 0);
    assert.equal(theme.symbols.prefix, '');
});

test('configure applies globally and calls override it', () => {
    configure({ secondary: 'red', symbols: { pointer: '>' } });
    assert.equal(resolveTheme().secondary, 'red');
    assert.equal(resolveTheme().symbols.pointer, '>');
    assert.equal(resolveTheme().symbols.checked, '■');
    assert.equal(resolveTheme({ secondary: 'blue' }).secondary, 'blue');
    assert.equal(resolveTheme().secondary, 'red');
});

test('styles never reset everything or set a background', () => {
    const styled = [paint('red', 'a'), paint('#ff8800', 'b'), dim('c'), underline('d')].join('');
    assert.doesNotMatch(styled, /\x1b\[0?m/);
    assert.doesNotMatch(styled, /\x1b\[(4[0-9]|10[0-7])[;m]/);
});

test('hex uses truecolor when available and 256 colors otherwise', () => {
    process.env['COLORTERM'] = 'truecolor';
    assert.equal(paint('#f80', 'x'), '\x1b[38;2;255;136;0mx\x1b[39m');
    delete process.env['COLORTERM'];
    assert.equal(paint('#ff8800', 'x'), '\x1b[38;5;214mx\x1b[39m');
    assert.throws(() => paint('#nope', 'x'), TypeError);
});

test('NO_COLOR removes color', () => {
    process.env['NO_COLOR'] = '1';
    assert.equal(paint('red', 'x'), 'x');
    delete process.env['NO_COLOR'];
});
