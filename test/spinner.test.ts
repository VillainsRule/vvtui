import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { spinner } from '../src/index.ts';
import { fakeTerminal } from './terminal.ts';

test('animates, updates and ends on one line', async () => {
    const terminal = fakeTerminal();
    try {
        const loader = spinner({ message: 'Installing' });
        await sleep(200);
        loader.update('Linking');
        loader.stop();
        loader.stop('again');
        assert.match(terminal.text(), /⠋ Installing/);
        assert.match(terminal.text(), /⠙ Installing/);
        assert.match(terminal.screen(), /^Linking done \d+\.\ds\r\n$/);
        assert.doesNotMatch(terminal.text(), /again/);
        assert.equal(process.listenerCount('SIGINT'), 0);
    } finally {
        terminal.restore();
    }
});

test('prints only the final line without a terminal', () => {
    const terminal = fakeTerminal({ tty: false });
    try {
        spinner({ message: 'Installing' }).fail();
        assert.doesNotMatch(terminal.raw(), /\x1b\[\?25/);
        assert.match(terminal.text(), /^Installing failed\n$/);
    } finally {
        terminal.restore();
    }
});
