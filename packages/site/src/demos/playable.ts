import { cleanSource } from '@site/demos/clean';
import exposureSource from '@site/demos/exposure.ts?raw';
import setlistSource from '@site/demos/setlist.ts?raw';
import fieldbookSource from '@site/demos/fieldbook.ts?raw';
import typecaseSource from '@site/demos/typecase.ts?raw';
import customsSource from '@site/demos/customs.ts?raw';
import gelsSource from '@site/demos/gels.ts?raw';
import switchboardSource from '@site/demos/switchboard.ts?raw';
import catalogSource from '@site/demos/catalog.ts?raw';
import departuresSource from '@site/demos/departures.ts?raw';
import darkroomSource from '@site/demos/darkroom.ts?raw';
import seedpacketSource from '@site/demos/seedpacket.ts?raw';
import atlasSource from '@site/demos/atlas.ts?raw';
import { source as estimateText } from '@site/demos/estimateSource';
import { demoTitles, groupTitles, type Titled } from '@site/demos/titles';

/** The group of an example in the menu of the playground: the four tasks of the gallery, and `start` for `estimate`. */
export type PlayableGroup = keyof typeof groupTitles;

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
  /** The text that the gallery shows. */
  source: string;
}

/**
 * Makes the entry of a demo of the gallery.
 *
 * @param id - The id of the demo.
 * @param group - The group of the menu.
 * @param answers - The ids of earlier demos it answers for.
 * @param raw - The text of the file, as the bundler reads it.
 * @returns The entry.
 */
const entry = (
  id: keyof typeof demoTitles,
  group: PlayableGroup,
  answers: string[],
  raw: string,
): Playable => ({ id, group, answers, title: demoTitles[id], source: cleanSource(raw) });

/** The examples of the playground: `estimate` first, then the twelve demos in the order of the registry. */
export const playable: Playable[] = [
  {
    id: 'estimate',
    group: 'start',
    answers: [],
    title: demoTitles.estimate,
    source: estimateText,
  },
  entry('exposure', 'state', ['counter'], exposureSource),
  entry('setlist', 'state', ['todo'], setlistSource),
  entry('fieldbook', 'state', ['store'], fieldbookSource),
  entry('typecase', 'interface', ['styled'], typecaseSource),
  entry('customs', 'interface', ['form'], customsSource),
  entry('gels', 'interface', ['context'], gelsSource),
  entry('switchboard', 'requests', ['http'], switchboardSource),
  entry('catalog', 'requests', ['github', 'posts'], catalogSource),
  entry('departures', 'requests', ['weather'], departuresSource),
  entry('darkroom', 'lifecycle', ['lifecycle'], darkroomSource),
  entry('seedpacket', 'lifecycle', ['widget'], seedpacketSource),
  entry('atlas', 'lifecycle', [], atlasSource),
];

/** The titles of the groups of the menu in both languages, `start` first. */
export { groupTitles };
