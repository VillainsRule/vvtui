import assert from 'node:assert/strict';
import { test } from 'node:test';
import { input, isCancel } from '../src/index.ts';
import { keys, run } from './terminal.ts';

const message = 'Name:';

test('returns typed text and leaves one summary line', async () => {
    const { result, terminal } = await run(() => input({ message }), ['abc', keys.enter]);
    assert.equal(result, 'abc');
    assert.equal(terminal.screen(), 'Name: abc\r\n');
    assert.equal(terminal.stdin.isRaw, false);
});

test('edits in the middle of the line', async () => {
    const { result } = await run(() => input({ message }), ['abcd', keys.left, keys.left, keys.backspace, 'X', keys.delete, keys.home, '>', keys.end, '<', keys.enter]);
    assert.equal(result, '>aXd<');
});

test('deletes words and lines', async () => {
    const { result } = await run(() => input({ message }), ['junk', keys.ctrlU, 'one two', keys.ctrlW, 'three', keys.enter]);
    assert.equal(result, 'one three');
});

test('empty enter returns the default', async () => {
    const { result } = await run(() => input({ message, default: 'app' }), [keys.enter]);
    assert.equal(result, 'app');
});

test('minLength keeps the prompt open with an error', async () => {
    const { result, terminal } = await run(() => input({ message, minLength: 3 }), ['ab', keys.enter, 'c', keys.enter]);
    assert.equal(result, 'abc');
    assert.match(terminal.text(), /at least 3 characters/);
});

test('maxLength stops extra typing', async () => {
    const { result } = await run(() => input({ message, maxLength: 3 }), ['abcdef', keys.enter]);
    assert.equal(result, 'abc');
});

test('allow blocks characters and shows its message', async () => {
    const { result, terminal } = await run(() => input({ message, allow: /\d/g, allowMessage: 'digits only' }), ['3', 'x', '0', keys.enter]);
    assert.equal(result, '30');
    assert.match(terminal.text(), /digits only/);
});

test('validate blocks until the value passes', async () => {
    const validate = (value: string) => (value.includes(' ') ? 'no spaces' : undefined);
    const { result, terminal } = await run(() => input({ message, validate }), ['a b', keys.enter, keys.ctrlU, 'ab', keys.enter]);
    assert.equal(result, 'ab');
    assert.match(terminal.text(), /no spaces/);
});

test('validate can return true for a passing value', async () => {
    const validate = (value: string) => value.length > 1 || 'too short';
    const { result, terminal } = await run(() => input({ message, validate }), ['a', keys.enter, 'b', keys.enter]);
    assert.equal(result, 'ab');
    assert.match(terminal.text(), /too short/);
});

test('mask never prints the value', async () => {
    const { result, terminal } = await run(() => input({ message, mask: '*' }), ['secret', keys.enter]);
    assert.equal(result, 'secret');
    assert.doesNotMatch(terminal.text(), /[secrt]{2}/);
    assert.match(terminal.screen(), /\*{6}/);
});

test('summary changes what is shown, not what is returned', async () => {
    const { result, terminal } = await run(() => input({ message, summary: (value) => `~/${value}` }), ['app', keys.enter]);
    assert.equal(result, 'app');
    assert.match(terminal.screen(), /~\/app/);
});

test('multiline submits on a double enter and shows the default hint', async () => {
    const { result, terminal } = await run(() => input({ message, multiline: true }), ['one', keys.enter, 'two', keys.enter, keys.enter]);
    assert.equal(result, 'one\ntwo');
    assert.match(terminal.text(), /enter twice to finish/);
});

test('pasted line breaks become spaces on a single line', async () => {
    const { result } = await run(() => input({ message }), [keys.pasteStart, 'a\rb\r\nc', keys.pasteEnd, keys.enter]);
    assert.equal(result, 'a b c');
});

test('pasted blank lines do not submit multiline input', async () => {
    const { result } = await run(() => input({ message, multiline: true }), [keys.pasteStart, 'a\r\rb', keys.pasteEnd, keys.enter, keys.enter]);
    assert.equal(result, 'a\n\nb');
});

for (const [name, key] of [['escape', keys.escape], ['ctrl+c', keys.interrupt]] as const)
    test(`${name} cancels`, async () => {
        const { result, terminal } = await run(() => input({ message }), ['a', key]);
        assert.ok(isCancel(result));
        assert.match(terminal.screen(), /cancelled/);
        assert.equal(terminal.stdin.isRaw, false);
    });

test('rejects without a terminal', async () => {
    await assert.rejects(run(() => input({ message }), [], { tty: false }), /needs an interactive terminal/);
});

test('long input wraps and still redraws from the first row', async () => {
    const { result, terminal } = await run(() => input({ message }), ['abcdefgh', 'ij', keys.enter], { columns: 10 });
    assert.equal(result, 'abcdefghij');
    assert.match(terminal.raw(), /\x1b\[1A\r\x1b\[J/);
});

test('isCancel rejects a promise', () => {
    const pending = Promise.resolve('hi');
    // @ts-expect-error
    assert.throws(() => isCancel(pending), /did you forget to await/);
});
