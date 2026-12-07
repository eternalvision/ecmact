import { docs } from '@site/content/docs/index';
import { russian } from '@site/content/docs/ru/index';
import { localize, texts } from '@site/content/localize';
import type { DocPage } from '@site/content/types';
import { validatePage } from '@tests/content/validate';

const allowed = new Set(
  [
    'ECMact',
    'create',
    'ecmact',
    'Shadow',
    'TypeScript',
    'JavaScript',
    'Vite',
    'Prettier',
    'ESLint',
    'Tailwind',
    'Chromium',
    'Firefox',
    'Safari',
    'Chrome',
    'GitHub',
    'DevTools',
    'Redux',
    'React',
    'Webflow',
    'WordPress',
    'DOMPurify',
    'Pages',
    'Node',
    'Vitest',
    'happy',
    'zustand',
    'axios',
    'styled',
    'components',
    'Middleware',
    'Refs',
    'Content',
    'children',
    'Layout',
    'layout',
    'Custom',
    'Elements',
    'Components',
    'CSS',
    'HTML',
    'JSON',
    'DOM',
    'URL',
    'API',
    'IIFE',
    'CMS',
    'Web',
    'Light',
    'light',
    'outlet',
    'Attrs',
    'attrs',
    'hook',
    'popup',
    'script',
    'props',
    'runtime',
    'tree',
    'shaking',
    'push',
    'fetch',
    'Basic',
    'cookie',
    'origin',
    'idempotent',
    'Map',
    'Set',
    'Promise',
    'Safe',
    'bundle',
    'Bundle',
    'happy',
    'dom',
    'Hello',
    'router',
    'store',
    'span',
    'Object',
    'Signals',
    'Signal',
  ].map((word) => word.toLowerCase()),
);

export const proseWords = (text: string) =>
  text
    .replace(/`[^`]*`/g, '')
    .replace(/\]\([^)]*\)/g, ']')
    .match(/[A-Za-z]{4,}/g)
    ?.filter((word) => !allowed.has(word.toLowerCase())) ?? [];

/**
 * Lists what a string must keep in every language: its code spans and the addresses of its links. The words around
 * them are free, these are facts.
 *
 * @param text - A string of a page.
 * @returns The code spans and the link targets, sorted.
 */
export const facts = (text: string): string[] =>
  [
    ...(text.match(/`[^`]*`/g) ?? []),
    ...[...text.matchAll(/\]\(([^)]*)\)/g)].map((match) => `](${match[1]})`),
  ].sort();

/**
 * Compares a string of the translation with its original. Every code span of the original must be in the
 * translation as many times as in the original (a label may also be quoted in the translation), and the links must be
 * the same, no more and no fewer.
 *
 * @param original - The string in English.
 * @param translated - The string in the other language, already with the original in place of an empty one.
 * @returns What is missing or extra, as words; an empty array when the facts agree.
 */
export const factProblems = (original: string, translated: string): string[] => {
  const left = facts(translated);
  const problems: string[] = [];
  for (const fact of facts(original)) {
    const at = left.indexOf(fact);
    if (at === -1) problems.push(`lacks ${fact}`);
    else left.splice(at, 1);
  }
  for (const fact of left) {
    if (fact.startsWith('](')) problems.push(`has an extra link ${fact}`);
  }
  return problems;
};

/** The pages rewritten in the plain voice of `CONTRIBUTING.md`; each batch of issue #120 adds its pages here. */
export const rewritten = new Set<string>([
  'api',
  'comparison',
  'components',
  'context',
  'data',
  'forms',
  'getting-started',
  'http',
  'lifecycle',
  'routing',
  'signals',
  'state',
  'styled',
  'styling',
  'tooling',
  'typescript',
  'security',
  'limitations',
  'widgets',
]);

/**
 * Builds a pattern for Russian text, where `\\b` does not work: `<` is the start of a word and `>` its end.
 *
 * @param source - The pattern.
 * @param flags - `u` to match the case as written (the default also ignores it).
 * @returns The expression.
 */
const ru = (source: string, flags = 'iu') =>
  new RegExp(
    source.replaceAll('<', '(?<!\\p{L})').replaceAll('>', '(?!\\p{L})'),
    flags.replace('u', '') + 'u',
  );

const banned: [string, RegExp][] = [
  ['"you will"', /\byou will\b/i],
  ['"follow" for a relation', /\bfollow(s|ed|ing)?\b/i],
  ['British spelling', /\b(colour|behaviour)/i],
  [
    'a word the site does not use',
    /\b(simply|just|easy|easily|obviously|please|currently|in order to|note that)\b/i,
  ],
  ['a narrated step', /\b(try it:|open the console|as you can see)/i],
  [
    '"below" as a pointer',
    /\b(code|example|snippet|table|list|file|files|section|page) below\b|\bbelow:/i,
  ],
  ['"Вы" with a capital letter', ru('<Вы>', 'u')],
  ['"ваш"', ru('<ваш')],
  [
    '"вы" and the future',
    ru(
      '<вы (будете|сможете|увидите|получите|создадите|свяжете|сохраните|предложите|сделаете|добавите|напишете|подключите|заставите)>',
    ),
  ],
  ['"следует за" or "следит за"', ru('<след(ует|ят|ит|ить) за>')],
  [
    'a word the site does not use',
    ru(
      '<(данный|данная|данное|осуществляет|производит|является|в случае если|для того чтобы|при помощи|в настоящее время|пожалуйста)>',
    ),
  ],
  ['"сниппет"', ru('сниппет')],
  ['"Откройте консоль"', ru('откройте консоль')],
  ['two "который" in a sentence', ru('который[^.!?]*который')],
];

/**
 * Lists what a page of the plain voice must not contain: a banned pattern in a string of the text, a summary of
 * more than 25 words, more than two callouts, and two callouts in a row. Code spans and link targets are not read.
 *
 * @param page - The page.
 * @returns A line for every fault, with the string it is in.
 */
export const voiceProblems = (page: DocPage): string[] => {
  const problems: string[] = [];
  texts(page).forEach((text, index) => {
    const prose = text.replace(/`[^`]*`/g, '').replace(/\]\([^)]*\)/g, ']');
    for (const [name, pattern] of banned) {
      if (pattern.test(prose))
        problems.push(`${page.slug} ${index}: ${name}: ${text.slice(0, 60)}`);
    }
  });
  if (page.summary.split(/\s+/).length > 25)
    problems.push(`${page.slug}: the summary is over 25 words`);
  const kinds = page.blocks.map((block) => block.type);
  if (kinds.filter((kind) => kind === 'callout').length > 2)
    problems.push(`${page.slug}: over two callouts`);
  if (kinds.some((kind, at) => kind === 'callout' && kinds[at + 1] === 'callout')) {
    problems.push(`${page.slug}: two callouts in a row`);
  }
  return problems;
};

export const checkTranslation = (slug: string) => {
  const page = docs.find((candidate) => candidate.slug === slug)!;
  const translation = russian[slug]!;
  const translated = localize(page, translation);
  const original = texts(page);
  const leftovers: string[] = [];
  texts(translated).forEach((text, index) => {
    const broken = factProblems(original[index] as string, text);
    if (broken.length > 0) leftovers.push(`${index}: ${broken.join(', ')}`);
    const words = proseWords(text);
    if (words.length > 0 && text === original[index])
      leftovers.push(`${index}: ${text.slice(0, 60)}`);
  });
  const voice = rewritten.has(slug) ? [...voiceProblems(page), ...voiceProblems(translated)] : [];
  return {
    page,
    translated,
    problems: [...validatePage(translated, slug), ...leftovers, ...voice],
  };
};
