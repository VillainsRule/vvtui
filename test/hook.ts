import { registerHooks } from 'node:module';

const source = new URL('../src/', import.meta.url).href;

registerHooks({
    resolve: (specifier, context, next) => {
        const internal = context.parentURL?.startsWith(source) && specifier.startsWith('.');
        return next(internal ? specifier.replace(/\.js$/, '.ts') : specifier, context);
    },
});
