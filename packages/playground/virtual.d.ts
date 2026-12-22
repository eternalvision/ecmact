declare module 'virtual:examples' {
  import type { Playable, PlayableGroup } from '@site/demos/playable';
  import type { Titled } from '@site/demos/titles';

  /** The examples of the gallery and the titles of their groups, made at build time (PG9). */
  const data: { examples: Playable[]; groupTitles: Record<PlayableGroup, Titled> };
  export default data;
}
