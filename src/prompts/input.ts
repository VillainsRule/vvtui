import { prompt, type InlineOptions } from '../prompt.js';
import { dim, paint } from '../style.js';
import { CURSOR, graphemes, sanitize } from '../text.js';

export interface InputOptions extends InlineOptions<string> {
    placeholder?: string;
    mask?: string;
    allow?: RegExp;
    allowMessage?: string;
    minLength?: number;
    maxLength?: number;
    multiline?: boolean;
}

export const input = (options: InputOptions) =>
    prompt<string>(options, (theme) => {
        const { mask, multiline = false, minLength = 0, maxLength = Infinity } = options;
        const allow = options.allow && new RegExp(options.allow.source, options.allow.flags.replace(/[gy]/g, ''));
        let chars: string[] = [];
        let at = 0;
        let pasted: string | undefined;
        let entered = false;
        let blocked = false;

        const insert = (text: string) => {
            const incoming = graphemes(sanitize(text, multiline));
            const allowed = incoming.filter((c) => c === '\n' || !allow || allow.test(c));
            const fitting = allowed.slice(0, Math.max(0, maxLength - chars.length));
            blocked = allowed.length < incoming.length;
            chars = [...chars.slice(0, at), ...fitting, ...chars.slice(at)];
            at += fitting.length;
        };

        const lineStart = (from: number) => chars.lastIndexOf('\n', from - 1) + 1;
        const lineEnd = (from: number) => {
            const end = chars.indexOf('\n', from);
            return end === -1 ? chars.length : end;
        };

        const remove = (from: number, to: number) => {
            chars.splice(from, to - from);
            at = from;
        };

        const shown = (list: string[]) => (mask === undefined ? list.join('') : list.map((c) => (c === '\n' ? c : mask)).join(''));

        return {
            view: () => {
                const text = chars.length
                    ? `${paint(theme.primary, shown(chars.slice(0, at)))}${CURSOR}${paint(theme.primary, shown(chars.slice(at)))}`
                    : `${options.default && mask === undefined && !multiline ? `${dim(`(${options.default})`)} ` : ''}${CURSOR}${dim(options.placeholder ?? '')}`;
                const note = blocked ? options.allowMessage : undefined;
                const hint = note ?? options.hint ?? (multiline ? 'enter twice to finish' : undefined);
                return {
                    ...(multiline ? { rows: text.split('\n').map((line) => `  ${line}`) } : { value: text }),
                    ...(hint === undefined ? {} : { hint }),
                };
            },
            key: (str, key) => {
                blocked = false;
                if (key.name === 'paste-start') {
                    pasted = '';
                    entered = false;
                    return 'ignore';
                }
                if (key.name === 'paste-end') {
                    insert(pasted ?? '');
                    pasted = undefined;
                    return 'render';
                }
                if (pasted !== undefined) {
                    pasted += str || key.sequence || '';
                    return 'ignore';
                }
                const enter = key.name === 'return' || key.name === 'enter';
                const twice = enter && entered;
                entered = enter;
                if (enter) {
                    if (!multiline) return 'submit';
                    if (!twice) insert('\n');
                    else {
                        if (chars[at - 1] === '\n') remove(at - 1, at);
                        entered = false;
                        return 'submit';
                    }
                } else if (key.name === 'left') at = Math.max(0, at - 1);
                else if (key.name === 'right') at = Math.min(chars.length, at + 1);
                else if (key.name === 'home' || (key.ctrl && key.name === 'a')) at = lineStart(at);
                else if (key.name === 'end' || (key.ctrl && key.name === 'e')) at = lineEnd(at);
                else if (key.name === 'up' && multiline) {
                    const start = lineStart(at);
                    if (start) at = Math.min(lineStart(start - 1) + at - start, start - 1);
                } else if (key.name === 'down' && multiline) {
                    const end = lineEnd(at);
                    if (end < chars.length) at = Math.min(end + 1 + at - lineStart(at), lineEnd(end + 1));
                } else if (key.ctrl && key.name === 'u') remove(lineStart(at), at);
                else if (key.ctrl && key.name === 'k') remove(at, lineEnd(at));
                else if ((key.ctrl && key.name === 'w') || (key.meta && key.name === 'backspace')) {
                    let from = at;
                    while (from && /\s/.test(chars[from - 1] ?? '')) from--;
                    while (from && !/\s/.test(chars[from - 1] ?? '')) from--;
                    remove(from, at);
                } else if (key.name === 'backspace') {
                    if (at) remove(at - 1, at);
                } else if (key.name === 'delete') chars.splice(at, 1);
                else if (str && !key.ctrl && !key.meta) insert(str);
                else return 'ignore';
                return 'render';
            },
            result: () => {
                const value = chars.join('') || (options.default ?? '');
                const length = graphemes(value).length;
                if (length < minLength) return { error: `at least ${minLength} characters` };
                if (length > maxLength) return { error: `at most ${maxLength} characters` };
                return { value };
            },
            display: (value) => shown(graphemes(value)),
        };
    });
