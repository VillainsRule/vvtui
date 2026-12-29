import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autocomplete, confirm, multiselect, select, toggle } from '../src/index.ts';
import { keys, run } from './terminal.ts';

const message = 'Pick';
const choices = ['react', 'redux', 'vue'];

test('confirm defaults to no and follows letters and arrows', async () => {
    assert.equal((await run(() => confirm({ message }), [keys.enter])).result, false);
    assert.equal((await run(() => confirm({ message }), ['y', keys.enter])).result, true);
    assert.equal((await run(() => confirm({ message }), ['y', 'n', keys.enter])).result, false);
    assert.equal((await run(() => confirm({ message }), [keys.left, keys.enter])).result, true);
});

test('toggle flips and ignores letters', async () => {
    assert.equal((await run(() => toggle({ message }), [keys.space, keys.enter])).result, true);
    assert.equal((await run(() => toggle({ message }), ['y', keys.enter])).result, false);
    const { terminal } = await run(() => toggle({ message, labels: ['dark', 'light'] }), [keys.enter]);
    assert.match(terminal.screen(), /Pick light/);
});

test('select moves, wraps and skips disabled choices', async () => {
    const list = [{ value: 1, label: 'one' }, { value: 2, label: 'two', disabled: true }, { value: 3, label: 'three' }];
    assert.equal((await run(() => select({ message, options: list }), [keys.down, keys.enter])).result, 3);
    assert.equal((await run(() => select({ message, options: list }), [keys.up, keys.enter])).result, 3);
    assert.equal((await run(() => select({ message, options: choices, default: 'vue' }), [keys.enter])).result, 'vue');
});

test('select scrolls long lists', async () => {
    const many = Array.from({ length: 20 }, (_, i) => `item${i}`);
    const { terminal } = await run(() => select({ message, options: many, limit: 5 }), [keys.enter]);
    assert.match(terminal.text(), /↓ 15 more/);
});

test('select rejects a list with nothing enabled', async () => {
    await assert.rejects(run(() => select({ message, options: [] }), []), /at least one enabled choice/);
});

test('multiselect returns values in list order', async () => {
    const { result } = await run(() => multiselect({ message, options: choices }), [keys.down, keys.down, keys.space, keys.up, keys.up, keys.space, keys.enter]);
    assert.deepEqual(result, ['react', 'vue']);
});

test('multiselect enforces min and max', async () => {
    const { result, terminal } = await run(() => multiselect({ message, options: choices, min: 1, max: 1 }), [keys.enter, keys.space, keys.down, keys.space, keys.enter]);
    assert.deepEqual(result, ['react']);
    assert.match(terminal.text(), /pick at least 1/);
    assert.match(terminal.text(), /pick at most 1/);
});

test('multiselect toggles all with a', async () => {
    assert.deepEqual((await run(() => multiselect({ message, options: choices }), ['a', keys.enter])).result, choices);
    assert.deepEqual((await run(() => multiselect({ message, options: choices }), ['a', 'a', keys.enter])).result, []);
});

test('multiselect draws squares by default and brackets on request', async () => {
    const squares = await run(() => multiselect({ message, options: choices }), [keys.enter]);
    const brackets = await run(() => multiselect({ message, options: choices, brackets: true }), [keys.enter]);
    assert.match(squares.terminal.text(), /□ react/);
    assert.match(brackets.terminal.text(), /\[ \] react/);
});

test('autocomplete filters and picks a match', async () => {
    const { result, terminal } = await run(() => autocomplete({ message, options: choices }), ['re', keys.down, keys.enter]);
    assert.equal(result, 'redux');
    assert.match(terminal.text(), /2 of 3/);
});

test('autocomplete ignores enter with no matches', async () => {
    const { result, terminal } = await run(() => autocomplete({ message, options: choices }), ['zz', keys.enter, keys.ctrlU, keys.enter]);
    assert.equal(result, 'react');
    assert.match(terminal.text(), /no matches/);
});

test('autocomplete reads an async source', async () => {
    const source = async (query: string) => ['alpha', 'beta'].filter((name) => name.includes(query));
    const { result } = await run(() => autocomplete({ message, source }), ['be', keys.enter]);
    assert.equal(result, 'beta');
});

test('autocomplete shows source errors', async () => {
    const source = async (): Promise<string[]> => Promise.reject(new Error('offline'));
    const { terminal } = await run(() => autocomplete({ message, source }), ['', keys.escape]);
    assert.match(terminal.text(), /offline/);
});

test('select fills the terminal without overflowing it', async () => {
    const many = Array.from({ length: 50 }, (_, i) => `item${i}`);
    const { terminal } = await run(() => select({ message, options: many }), [keys.enter], { rows: 20 });
    const drawn = terminal.text();
    assert.match(drawn, /item16/);
    assert.doesNotMatch(drawn, /item17/);
    assert.match(drawn, /↓ 33 more/);
});
