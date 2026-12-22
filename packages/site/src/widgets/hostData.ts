import { computed, effect, signal, untracked, type ReadonlySignal } from 'ecmact';
import {
  createFeed,
  netWords,
  requestHostJson,
  type Feed,
  type NetFailure,
  type NetState,
  type NetWords,
} from '@site/widgets/net';

/** What `hostData` returns. */
export interface HostData<T> {
  /** `sample` without data, `live` with data of the right shape, `unavailable` when it cannot be read. */
  state: ReadonlySignal<NetState>;
  /** The data, in the state `live` only. */
  data: ReadonlySignal<T | undefined>;
  /** Why the data cannot be read, in the state `unavailable` only. */
  failure: ReadonlySignal<NetFailure | undefined>;
  /** Asks the address again, after a failure of a request. */
  retry: () => void;
}

/**
 * Reads the data that a widget takes from its host page (B02): a JSON text in an attribute, or else the JSON at the
 * address of `src`. The address is asked only when the widget is near the window and the tab is visible, and the
 * request is aborted when the widget leaves. A change of either attribute is followed. Every failure leaves the
 * caller without data, with its reason (B08): nothing is thrown and nothing is logged. It is called while the widget
 * renders, so that what it starts ends with the widget.
 *
 * @param host - The element of the widget.
 * @param inline - Reads the attribute that holds the data; a text in it wins over the address.
 * @param src - Reads the address.
 * @param parse - Checks the shape of the JSON and returns what the widget uses, or `undefined` for another shape.
 * @returns The state, the data, the reason of a failure and the retry.
 */
export const hostData = <T>(
  host: Element,
  inline: () => string,
  src: () => string,
  parse: (raw: unknown) => T | undefined,
): HostData<T> => {
  const feed = signal<Feed<T> | undefined>(undefined);
  const reason = signal<NetFailure | undefined>(undefined);
  /** What the attribute holds: `undefined` without a text, and no data for a text that cannot be used. */
  const own = computed(() => {
    const text = inline().trim();
    if (text === '') return undefined;
    try {
      return { data: parse(JSON.parse(text)) };
    } catch {
      return { data: undefined };
    }
  });
  const state = computed<NetState>(() => {
    if (own.value) return own.value.data === undefined ? 'unavailable' : 'live';
    return feed.value?.state.value ?? 'sample';
  });
  const data = computed(() => (own.value ? own.value.data : feed.value?.data.value));
  const failure = computed(() => {
    if (state.value !== 'unavailable') return undefined;
    return own.value ? 'shape' : reason.value;
  });

  effect(() => {
    const address = src().trim();
    if (own.value || address === '') return undefined;
    const next = untracked(() =>
      createFeed<T>(host, async (cancel) => {
        reason.value = undefined;
        try {
          return await requestHostJson(address, parse, cancel);
        } catch (error) {
          // A request that was aborted must not name the failure of the one that replaced it.
          if (!cancel.aborted) reason.value = (error as Error).message as NetFailure;
          throw error;
        }
      }),
    );
    feed.value = next;
    untracked(() => {
      next.start();
    });
    return () => {
      next.stop();
      feed.value = undefined;
    };
  });

  /** Asks again after a failure of a request. */
  const retry = () => {
    feed.peek()?.retry();
  };

  return { state, data, failure, retry };
};

/**
 * The attributes of the three shared words (S08), to spread into the `attributes` of a widget that reads host data.
 * Each is empty: the default of a shared word follows the language of the page (D203), so it is not a literal of the
 * widget and has no place in its record of words.
 */
export const sharedWordAttributes = { sampleText: '', unavailableText: '', retryLabel: '' };

/**
 * Says the three shared words of a widget that may not import `net.ts` (D203): the text that the host page set in
 * `sample-text`, `unavailable-text` or `retry-label`, or else the word of the language of the page.
 *
 * @param props - The three props of the widget.
 * @returns The sample word, the line of the unavailable state and the label of the retry.
 */
export const sharedWords = (props: {
  sampleText: string;
  unavailableText: string;
  retryLabel: string;
}): NetWords => {
  const own = netWords();
  return {
    sample: props.sampleText.trim() || own.sample,
    unavailable: props.unavailableText.trim() || own.unavailable,
    retry: props.retryLabel.trim() || own.retry,
  };
};
