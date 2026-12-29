import { source as estimateText } from '@site/demos/estimateSource';
import { demoTitles, groupTitles, type Titled } from '@site/demos/titles';

/** The group of an example in the menu of the playground: the id of a group of `groupTitles`. */
export type PlayableGroup = string;

/** One example that the playground can open. */
export interface Playable {
  /** The id used by `?example=`. */
  id: string;
  /** The group of the menu. */
  group: PlayableGroup;
  /** The ids of earlier examples that this one answers for. */
  answers: string[];
  /** The title in both languages. */
  title: Titled;
  /** The text that the editor opens. */
  source: string;
}

/** The examples of the playground: `estimate`. */
export const playable: Playable[] = [
  {
    id: 'estimate',
    group: 'start',
    answers: [],
    title: demoTitles.estimate,
    source: estimateText,
  },
];

/** The titles of the groups of the menu in both languages. */
export { groupTitles };
