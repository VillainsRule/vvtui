export type NamedColor = 'black' | 'red' | 'green' | 'yellow' | 'blue' | 'magenta' | 'cyan' | 'white' | 'gray';

export type Color = NamedColor | `#${string}`;

export interface Symbols {
    prefix: string;
    error: string;
    pointer: string;
    checked: string;
    unchecked: string;
}

export interface Theme {
    primary: Color | undefined;
    secondary: Color;
    symbols: Symbols;
    indent: number;
    spacing: number;
}

export interface ThemeOptions {
    primary?: Color;
    secondary?: Color;
    symbols?: Partial<Symbols>;
    indent?: number;
    spacing?: number;
}

const defaults: Theme = {
    primary: undefined,
    secondary: 'cyan',
    symbols: { prefix: '', error: '', pointer: '›', checked: '■', unchecked: '□' },
    indent: 0,
    spacing: 0,
};

const merge = (base: Theme, options: ThemeOptions): Theme => ({
    primary: options.primary ?? base.primary,
    secondary: options.secondary ?? base.secondary,
    symbols: { ...base.symbols, ...options.symbols },
    indent: options.indent ?? base.indent,
    spacing: options.spacing ?? base.spacing,
});

let current = defaults;

export const configure = (options: ThemeOptions) => {
    current = merge(current, options);
};

export const resolveTheme = (options: ThemeOptions = {}) => merge(current, options);
