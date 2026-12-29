import { PassThrough } from 'node:stream';
import { setTimeout as sleep } from 'node:timers/promises';

export const keys = {
    enter: '\r',
    escape: '\x1b',
    interrupt: '\x03',
    backspace: '\x7f',
    delete: '\x1b[3~',
    up: '\x1b[A',
    down: '\x1b[B',
    right: '\x1b[C',
    left: '\x1b[D',
    home: '\x1b[H',
    end: '\x1b[F',
    tab: '\t',
    space: ' ',
    ctrlU: '\x15',
    ctrlW: '\x17',
    pasteStart: '\x1b[200~',
    pasteEnd: '\x1b[201~',
};

export const plain = (text: string) => text.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');

export const fakeTerminal = ({ tty = true, columns = 80, rows = 24 } = {}) => {
    let output = '';
    const stdin = Object.assign(new PassThrough(), {
        isTTY: tty,
        isRaw: false,
        setRawMode: (raw: boolean) => {
            stdin.isRaw = raw;
            return stdin;
        },
    });
    const stdout = Object.assign(new PassThrough(), { isTTY: tty, columns, rows });
    stdout.on('data', (chunk) => (output += String(chunk)));

    const originals = (['stdin', 'stdout'] as const).map((name) => [name, Object.getOwnPropertyDescriptor(process, name)!] as const);
    Object.defineProperty(process, 'stdin', { configurable: true, get: () => stdin });
    Object.defineProperty(process, 'stdout', { configurable: true, get: () => stdout });

    return {
        stdin,
        stdout,
        raw: () => output,
        text: () => plain(output),
        screen: () => plain(output.split('\x1b[J').at(-1) ?? ''),
        press: async (...sequences: string[]) => {
            for (const sequence of sequences) {
                stdin.write(sequence);
                await sleep(sequence === keys.escape ? 80 : 5);
            }
        },
        restore: () => originals.forEach(([name, descriptor]) => Object.defineProperty(process, name, descriptor)),
    };
};

export type Terminal = ReturnType<typeof fakeTerminal>;

export const run = async <T>(start: () => Promise<T>, sequences: string[], options?: Parameters<typeof fakeTerminal>[0]) => {
    const terminal = fakeTerminal(options);
    try {
        const pending = start();
        await terminal.press(...sequences);
        const result = await Promise.race([pending, sleep(500).then(() => Promise.reject(new Error(`prompt never finished:\n${terminal.screen()}`)))]);
        return { result, terminal };
    } finally {
        terminal.restore();
    }
};
