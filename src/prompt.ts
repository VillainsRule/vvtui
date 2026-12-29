import { emitKeypressEvents, type Interface, type Key } from 'node:readline';
import { createScreen } from './screen.js';
import { dim, paint } from './style.js';
import { wrap } from './text.js';
import { resolveTheme, type Theme, type ThemeOptions } from './theme.js';

export const cancelled: unique symbol = Symbol('vvtui.cancel');

export type Cancel = typeof cancelled;

// oxlint-disable-next-line no-unused-vars
export const isCancel = <T>(value: T, ..._: T extends PromiseLike<unknown> ? ['did you forget to await?'] : []): value is T & Cancel => {
    if (value instanceof Promise) throw new Error('vvtui: isCancel got a promise, did you forget to await?');
    return value === cancelled;
};

export interface BaseOptions<T> extends ThemeOptions {
    message: string;
    hint?: string;
    default?: T;
    validate?: (value: T) => string | true | undefined;
    summary?: (value: T) => string;
}

export interface InlineOptions<T> extends BaseOptions<T> {
    newline?: boolean;
}

export interface View {
    value?: string;
    rows?: string[] | ((space: number) => string[]);
    hint?: string;
}

export interface Controller<T> {
    view: () => View;
    key: (str: string, key: Key) => 'submit' | 'render' | 'ignore';
    result: () => { value: T } | { error: string } | undefined;
    display: (value: T) => string;
    dispose?: () => void;
}

export const prompt = <T>(options: InlineOptions<T>, setup: (theme: Theme, refresh: () => void) => Controller<T>) =>
    new Promise<T | Cancel>((resolve, reject) => {
        const { stdin, stdout } = process;
        if (!stdin.isTTY || !stdout.isTTY) throw new Error(`vvtui: "${options.message}" needs an interactive terminal`);

        const theme = resolveTheme(options);
        const screen = createScreen(theme.indent, theme.spacing);
        const { prefix, error: errorSymbol } = theme.symbols;
        const title = `${prefix ? `${paint(theme.secondary, prefix)} ` : ''}${paint(theme.primary, options.message)}`;
        let error = '';
        let done = false;

        const render = () => {
            if (done) return;
            const { value, rows = [], hint = options.hint } = controller.view();
            const head = value === undefined ? [title] : options.newline ? [title, value] : [`${title} ${value}`];
            const notes = [
                ...(hint ? [`  ${dim(hint)}`] : []),
                ...(error ? [`  ${paint('red', errorSymbol ? `${errorSymbol} ${error}` : error)}`] : []),
            ];
            const columns = Math.max(1, (stdout.columns || 80) - theme.indent);
            const space = (stdout.rows || 24) - 1 - theme.spacing * 2 - wrap([...head, ...notes], columns).rows.length;
            screen.draw([...head, ...(typeof rows === 'function' ? rows(space) : rows), ...notes]);
        };

        const controller = setup(theme, render);
        const wasRaw = stdin.isRaw;
        const restore = () => stdout.write('\x1b[?2004l\x1b[?25h');

        const stop = () => {
            done = true;
            stdin.off('keypress', onKey);
            stdout.off('resize', render);
            process.off('exit', restore);
            controller.dispose?.();
            restore();
            stdin.setRawMode(wasRaw);
            stdin.pause();
        };

        const finish = (result: T | Cancel, shown: string) => {
            const [first = '', ...rest] = shown.split('\n');
            screen.draw(rest.length ? [title, ...[first, ...rest].map((line) => `  ${line}`)] : [`${title} ${first}`]);
            screen.close();
            stop();
            resolve(result);
        };

        const fail = (reason: unknown) => {
            screen.close();
            stop();
            reject(reason);
        };

        const onKey = (str: string | undefined, key: Key) => {
            try {
                if (key.name === 'escape' || (key.ctrl && key.name === 'c')) return finish(cancelled, dim('cancelled'));
                const action = controller.key(str ?? '', key);
                if (action === 'ignore') return;
                error = '';
                if (action === 'submit') {
                    const result = controller.result();
                    if (!result) return;
                    if ('value' in result) {
                        const invalid = options.validate?.(result.value);
                        if (invalid === true || !invalid) {
                            const shown = options.summary?.(result.value) ?? controller.display(result.value);
                            return finish(result.value, shown.split('\n').map((line) => paint(theme.secondary, line)).join('\n'));
                        }
                        error = invalid;
                    } else error = result.error;
                }
                render();
            } catch (reason) {
                fail(reason);
            }
        };

        emitKeypressEvents(stdin, { escapeCodeTimeout: 50 } as unknown as Interface);
        stdin.setRawMode(true);
        stdin.on('keypress', onKey);
        stdout.on('resize', render);
        process.on('exit', restore);
        stdout.write('\x1b[?2004h');
        stdin.resume();
        try {
            render();
        } catch (reason) {
            fail(reason);
        }
    });
