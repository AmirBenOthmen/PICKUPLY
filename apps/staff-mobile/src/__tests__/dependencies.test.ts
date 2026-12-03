/// <reference types="node" />
import { resolve } from 'node:path';

const uiNative = resolve(__dirname, '../../../../packages/ui-native');

/**
 * Two physical copies of React crash hooks at runtime ("invalid hook call"). pnpm's hoisted
 * layout once created one inside this app (fixed with dedupeDirectDeps); keep it that way.
 */
describe('dependency layout', () => {
  it.each(['react', 'react-native', 'react-native-reanimated'])(
    'resolves a single copy of %s',
    (pkg) => {
      const fromApp = require.resolve(`${pkg}/package.json`);
      const fromUi = require.resolve(`${pkg}/package.json`, { paths: [uiNative] });
      expect(fromUi).toBe(fromApp);
    },
  );
});
