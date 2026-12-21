/// <reference types="node" />
import { existsSync } from 'node:fs';

if (!existsSync(new URL('../dist/index.d.ts', import.meta.url))) {
  console.error('dist/index.d.ts is missing: the reference reads the build. Run: npm run build');
  process.exit(1);
}
