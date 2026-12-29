import type { Color, NamedColor } from './theme.js';

const named: Record<NamedColor, number> = { black: 30, red: 31, green: 32, yellow: 33, blue: 34, magenta: 35, cyan: 36, white: 37, gray: 90 };

const rgb = (hex: string) => {
    const digits = hex.slice(1);
    const full = digits.length === 3 ? [...digits].map((d) => d + d).join('') : digits;
    if (!/^[0-9a-f]{6}$/i.test(full)) throw new TypeError(`vvtui: invalid hex color "${hex}"`);
    const n = parseInt(full, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
};

const open = (color: Color) => {
    if (!color.startsWith('#')) return `\x1b[${named[color as NamedColor]}m`;
    const [r, g, b] = rgb(color);
    if (/truecolor|24bit/i.test(process.env['COLORTERM'] ?? '')) return `\x1b[38;2;${r};${g};${b}m`;
    const step = (v: number) => Math.round((v / 255) * 5);
    return `\x1b[38;5;${16 + 36 * step(r) + 6 * step(g) + step(b)}m`;
};

export const paint = (color: Color | undefined, text: string) => {
    if (!color || !text || process.env['NO_COLOR']) return text;
    return `${open(color)}${text}\x1b[39m`;
};

export const dim = (text: string) => (text ? `\x1b[2m${text}\x1b[22m` : text);

export const underline = (text: string) => (text ? `\x1b[4m${text}\x1b[24m` : text);
