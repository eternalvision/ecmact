#!/bin/bash
# Compiles six candidate shapes of the TrustedHTML type of ECMact against four consumer setups (specification
# 2026-12-03-release-3-1-spec.md, section 2). Downloads the declarations of @types/trusted-types from unpkg.
# Prints OK, or the compiler errors, for each pair. Run: bash docs/sessions/03122026-Release31/trusted-html-shapes.sh
set -u
W=${TMPDIR:-/tmp}/ecmact-trusted-html-shapes
TSC="$(cd "$(dirname "$0")/../../.." && pwd)/node_modules/.bin/tsc"
mkdir -p "$W" && cd "$W" || exit 1
mkdir -p tt/lib lib-m lib-m0 lib-s lib-g lib-b lib-c
[ -s tt/lib/index.d.ts ] || curl -sL --max-time 60 https://unpkg.com/@types/trusted-types/lib/index.d.ts -o tt/lib/index.d.ts
[ -s tt/index.d.ts ] || curl -sL --max-time 60 https://unpkg.com/@types/trusted-types/index.d.ts -o tt/index.d.ts

TAIL='export type Html = string | TrustedHTML;
export declare const el: (p: { html?: Html | (() => Html) }) => void;'

printf 'declare global { interface TrustedHTML { toString(): string; toJSON(): string } }\n%s\n' "$TAIL" > lib-m/index.d.ts
printf 'declare global { interface TrustedHTML {} }\n%s\n' "$TAIL" > lib-m0/index.d.ts
printf 'export interface TrustedHTML { toString(): string; toJSON(): string }\n%s\n' "$TAIL" > lib-s/index.d.ts
printf 'declare const brand: unique symbol;\nexport interface TrustedHTML { toString(): string; readonly [brand]: true }\n%s\n' "$TAIL" > lib-b/index.d.ts
printf 'declare global { interface TrustedHTML {} }\nexport type TrustedMarkup = {} extends TrustedHTML ? never : TrustedHTML;\nexport type Html = string | TrustedMarkup;\nexport declare const el: (p: { html?: Html | (() => Html) }) => void;\n' > lib-c/index.d.ts
printf 'export interface TrustedHTMLLike { toString(): string; toJSON(): string }\nexport type TrustedHTML = typeof globalThis extends { TrustedHTML: { prototype: infer T } } ? T : TrustedHTMLLike;\n%s\n' "$TAIL" > lib-g/index.d.ts

echo 'export {};' > env-none.d.ts
echo "import './tt/index';" > env-types.d.ts
cat > env-futuredom.d.ts <<'EOF'
interface TrustedHTML { toJSON(): string; toString(): string }
declare var TrustedHTML: { prototype: TrustedHTML; new(): TrustedHTML };
interface TrustedTypePolicy { createHTML(input: string): TrustedHTML }
declare var policy0: TrustedTypePolicy;
EOF
echo 'declare class TrustedHTML { private constructor(); toString(): string; toJSON(): string }' > env-class.d.ts

COMMON="el({ html: 'x' }); el({ html: () => 'x' });"
NEG='// @ts-expect-error a number is not markup
el({ html: 42 });
// @ts-expect-error a plain object is not markup
el({ html: { a: 1 } });
// @ts-expect-error an array is not markup
el({ html: ["x"] });
// @ts-expect-error a date is not markup
el({ html: new Date() });'

for L in b s g m0 m c; do
  for E in none types futuredom class; do
    {
      echo "import { el } from './lib-$L/index';"
      case $E in
        types) echo "import type { TrustedHTML as T } from './tt/lib/index';
declare const real: T; declare const glob: TrustedHTML;
el({ html: real }); el({ html: glob }); el({ html: () => real });" ;;
        futuredom) echo "el({ html: policy0.createHTML('x') }); el({ html: () => policy0.createHTML('x') });" ;;
        class) echo "declare const real: TrustedHTML; el({ html: real });" ;;
      esac
      echo "$COMMON"
      echo "$NEG"
    } > use.ts
    for SK in true false; do
      printf '{"compilerOptions":{"strict":true,"noEmit":true,"skipLibCheck":%s,"lib":["es2022","dom"],"types":[],"module":"preserve","moduleResolution":"bundler"},"files":["env-%s.d.ts","use.ts"]}' "$SK" "$E" > tsconfig.json
      OUT=$("$TSC" -p tsconfig.json 2>&1 | grep 'error TS' | sed -E 's/^([^:]*): error (TS[0-9]+): (.{0,95}).*/\1 \2 \3/' | tr '\n' '|')
      echo "[$L env=$E skip=$SK] ${OUT:-OK}"
    done
  done
done
