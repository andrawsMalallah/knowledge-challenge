// Vite resolves extensionless imports between source files ('./rules'); Node does not.
// Preloaded by `npm test` so every test can import application code directly.
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    const fromSource = context.parentURL?.includes('/src/');
    const relativeWithoutExtension = specifier.startsWith('.') && !/\.[^/]+$/.test(specifier);
    if (fromSource && relativeWithoutExtension) return nextResolve(`${specifier}.ts`, context);
    return nextResolve(specifier, context);
  }
});
