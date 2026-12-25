/// <reference types="vite/client" />
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  inject,
  it,
  vi,
} from 'vitest';
import type { DevtoolsCopy, DevtoolsTap } from '@em/types/devtools';
import { tick } from '@tests/helpers';

/**
 * A development copy with a tool attached. A mock of the flag cannot give one: in an engine it would stand in the import
 * circle of the flag (D238). Under `dom-dev` the alias supplies the switched flag; in an engine a query makes a copy of its
 * own, with the switched flag too. Under `dom` there is no development copy, and the file is skipped.
 */
const engine = inject('engine') !== undefined;
const development = engine || inject('copy') === 'development';

const modules = {
  index: import.meta.glob<typeof import('@em')>('/src/index.ts'),
  signals: import.meta.glob<typeof import('@em/signals/signals')>('/src/signals/signals.ts'),
  bindings: import.meta.glob<typeof import('@em/render/bindings')>('/src/render/bindings.ts'),
  warn: import.meta.glob<typeof import('@em/utils/warn')>('/src/utils/warn.ts'),
};
const engineModules = {
  index: import.meta.glob<typeof import('@em')>('/src/index.ts', { query: '?ecmact-copy=records' }),
  signals: import.meta.glob<typeof import('@em/signals/signals')>('/src/signals/signals.ts', {
    query: '?ecmact-copy=records',
  }),
  bindings: import.meta.glob<typeof import('@em/render/bindings')>('/src/render/bindings.ts', {
    query: '?ecmact-copy=records',
  }),
  warn: import.meta.glob<typeof import('@em/utils/warn')>('/src/utils/warn.ts', {
    query: '?ecmact-copy=records',
  }),
  quiet: import.meta.glob<typeof import('@em')>('/src/index.ts', { query: '?ecmact-copy=quiet' }),
  early: import.meta.glob<typeof import('@em')>('/src/index.ts', { query: '?ecmact-copy=early' }),
};
const source = engine ? engineModules : modules;

/** Loads the one module of a glob. */
const load = <T>(glob: Record<string, () => Promise<T>>) => Object.values(glob)[0]!();

let library: typeof import('@em');
let graph: typeof import('@em/signals/signals');
let bindings: typeof import('@em/render/bindings');
let warnings: typeof import('@em/utils/warn');
let copy: DevtoolsCopy;
let tap: Record<string, (...args: unknown[]) => void> = {};

/** The members of the tap that the tool of this file has. */
const members = [
  'signal',
  'component',
  'connected',
  'disconnected',
  'mount',
] as const satisfies (keyof DevtoolsTap)[];

/** Puts a tool on the global whose `attach` hands each copy to `attached`. */
const install = (attached: (next: DevtoolsCopy) => DevtoolsTap | undefined) =>
  vi.stubGlobal('__ECMACT_DEVTOOLS__', { protocol: 1, attach: attached });

/** What the tool was told about elements, as `[member, ...arguments]`. */
let records: unknown[][] = [];

/** Records the element members of the tap. */
const record = () => {
  tap = Object.fromEntries(
    ['component', 'connected', 'disconnected', 'mount'].map((name) => [
      name,
      (...args: unknown[]) => void records.push([name, ...args]),
    ]),
  );
};

/** The names of the members that were recorded for an element. */
const told = (element: unknown) =>
  records.filter((entry) => entry[1] === element).map((entry) => entry[0]);

const inspect = () => copy.inspect;

beforeAll(async () => {
  if (!development) return;
  install((next) => {
    copy = next;
    return Object.fromEntries(
      members.map((name) => [name, (...args: unknown[]) => tap[name]?.(...args)]),
    );
  });
  if (!engine) vi.resetModules();
  library = await load(source.index);
  graph = await load(source.signals);
  bindings = await load(source.bindings);
  warnings = await load(source.warn);
});

beforeEach(() => {
  records = [];
  record();
  warnings?.resetWarnings();
});

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

afterAll(() => vi.unstubAllGlobals());

describe.runIf(development)('the element records', () => {
  // AC-01
  it('tells of a component once, with the props of the call, then of each connection', () => {
    const props = { id: 'card' };
    const card = library.em.RecordCard(props, 'text');
    expect(records).toEqual([]);
    document.body.append(card);
    expect(records).toEqual([
      ['component', card, { kind: 'component', props }],
      ['connected', card],
    ]);
    expect((records[0]![2] as { props: object }).props).toBe(props);
    card.remove();
    document.body.append(card);
    expect(told(card)).toEqual(['component', 'connected', 'disconnected', 'connected']);
  });

  it('gives a component without props an empty object', () => {
    const card = library.em.RecordPlain('text');
    document.body.append(card);
    expect(records[0]).toEqual(['component', card, { kind: 'component', props: {} }]);
  });

  it('gives a component that the page made itself an empty object', () => {
    library.em.RecordClone('text');
    const card = document.createElement('record-clone');
    document.body.append(card);
    expect(records[0]).toEqual(['component', card, { kind: 'component', props: {} }]);
  });

  it('tells a component is connected before its `mounted` runs', () => {
    let seen: unknown[] = [];
    const card = library.em.RecordMounted({ mounted: (element) => void (seen = told(element)) });
    document.body.append(card);
    expect(seen).toEqual(['component', 'connected']);
  });

  // the report comes first, so a binding that fails while the component comes back does not hide it
  it('tells of a component whose connection throws', () => {
    const broken = library.signal(false);
    const card = library.em.RecordFails(
      library.tags.p(() => {
        if (broken.value) throw new Error('broken binding');
        return 'x';
      }),
    ) as unknown as HTMLElement & { connectedCallback(): void; disconnectedCallback(): void };
    document.body.append(card);
    card.remove();
    return tick().then(() => {
      broken.value = true;
      records = [];
      expect(() => card.connectedCallback()).toThrow('broken binding');
      expect(told(card)).toEqual(['connected']);
    });
  });

  it('tells nothing about a component that `disconnected` without having connected', () => {
    const card = library.em.RecordNever() as unknown as { disconnectedCallback(): void };
    card.disconnectedCallback();
    expect(records).toEqual([]);
  });

  // AC-01, AC-64
  it('tells of a widget after its nodes are placed, and of its content being dropped', async () => {
    let placed: number | undefined;
    tap.connected = (element) => void (placed = (element as Element).shadowRoot!.childNodes.length);
    library.defineWidget('record-widget', () => library.tags.p('x'), {
      attributes: { maxItems: 1 },
    });
    const widget = document.createElement('record-widget');
    document.body.append(widget);
    expect(placed).toBe(1);

    record();
    records = [];
    const other = document.createElement('record-widget');
    document.body.append(other);
    expect(records).toEqual([
      ['component', other, { kind: 'widget', attributes: ['max-items'] }],
      ['connected', other],
    ]);

    // moved in one task: nothing
    records = [];
    document.body.prepend(other);
    await tick();
    expect(records).toEqual([]);

    // taken out, left for a microtask, put back
    other.remove();
    await tick();
    document.body.append(other);
    expect(records.map((entry) => entry[0])).toEqual(['disconnected', 'connected']);
  });

  it('tells nothing about a widget whose `render` throws', () => {
    library.defineWidget('record-broken', () => {
      throw new Error('broken render');
    });
    const widget = new (customElements.get('record-broken')!)() as HTMLElement & {
      connectedCallback(): void;
    };
    expect(() => widget.connectedCallback()).toThrow('broken render');
    expect(records).toEqual([]);
  });

  // AC-01
  it('tells of `mount` with its container and target', () => {
    const container = library.tags.div();
    container.id = 'record-root';
    document.body.append(container);
    library.mount('#record-root', 'x');
    library.mount(container, 'y');
    expect(records.filter((entry) => entry[0] === 'mount')).toEqual([
      ['mount', container, { target: '#record-root' }],
      ['mount', container, { target: container }],
    ]);
  });

  it('tells nothing of a `mount` that throws', () => {
    expect(() => library.mount('#missing')).toThrow('not found');
    expect(records).toEqual([]);
  });

  // AC-03
  it('keeps the application working when the element members throw, and warns once a member', () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const broken = () => {
      throw new Error('broken tool');
    };
    tap = { component: broken, connected: broken, disconnected: broken, mount: broken };
    const card = library.em.RecordThrows('x');
    library.mount(document.body, card);
    card.remove();
    library.mount(document.body, card);
    card.remove();
    expect(card.shadowRoot!.textContent).toBe('x');
    expect(card.isConnected).toBe(false);
    expect(log).toHaveBeenCalledTimes(4);
  });
});

describe.runIf(development)('the inspect functions', () => {
  // AC-02: a computed value that never ran, one that is stale and one that is fresh
  it('reads a value without computing it', () => {
    const source = library.signal<number | undefined>(1);
    const compute = vi.fn(() => (source.value === 2 ? undefined : source.value));
    const derived = graph.silentComputed(compute);
    expect(inspect().read(derived)).toEqual({ value: undefined, state: 'never' });
    expect(compute).not.toHaveBeenCalled();
    expect(derived.value).toBe(1);
    expect(inspect().read(derived)).toEqual({ value: 1, state: 'fresh' });
    source.value = 3;
    expect(inspect().read(derived)).toEqual({ value: 1, state: 'stale' });
    source.value = 2;
    expect(derived.value).toBeUndefined();
    source.value = 4;
    expect(inspect().read(derived)).toEqual({ value: undefined, state: 'stale' });
    expect(compute).toHaveBeenCalledTimes(2);
  });

  it('reads a signal as fresh and answers nothing for what is no source', () => {
    expect(inspect().read(library.signal(5))).toEqual({ value: 5, state: 'fresh' });
    expect(inspect().read({})).toEqual({ value: undefined, state: 'never' });
    expect(inspect().readers({})).toEqual({ nodes: [], sources: [], effects: 0 });
  });

  it('does not subscribe the effect that asks', () => {
    const source = library.signal(0);
    const derived = graph.silentComputed(() => source.value);
    void derived.value;
    let runs = 0;
    const stop = library.effect(() => {
      runs++;
      inspect().read(source);
      inspect().read(derived);
      inspect().readers(source);
      inspect().sources(document.body);
    });
    source.value = 1;
    expect(runs).toBe(1);
    stop();
  });

  it('answers who reads a source: nodes, computed values and effects of no node', () => {
    const source = library.signal(0);
    const node = document.createTextNode('');
    bindings.bind(node, () => void (node.data = String(source.value)));
    bindings.bind(node, () => void source.value);
    const doubled = library.effect(() => void source.value);
    const derived = graph.silentComputed(() => source.value * 2);
    const stop = library.effect(() => void derived.value);
    const answer = inspect().readers(source);
    expect(answer.nodes).toEqual([node]);
    expect(answer.effects).toBe(2);
    expect(answer.sources).toEqual([]);
    doubled();
    stop();
    expect(inspect().readers(source).effects).toBe(0);
  });

  it('looks through the computed values of the library and leaves its plain signals out', () => {
    const tone = library.signal('red');
    const hidden = graph.silentSignal(1);
    const inner = graph.silentComputed(() => `${tone.value}${hidden.value}`);
    const outer = graph.silentComputed(() => `${inner.value}${tone.value}`);
    const node = document.createTextNode('');
    bindings.bind(node, () => void (node.data = outer.value));
    bindings.bind(node, () => void tone.value);
    expect(inspect().sources(node)).toEqual([tone]);
    expect(inspect().readers(tone)).toEqual({ nodes: [node], sources: [], effects: 0 });
  });

  it('returns a computed value of the application as it is', () => {
    const source = library.signal(1);
    const told: object[] = [];
    tap.signal = (made) => void told.push(made as object);
    const derived = library.computed(() => source.value);
    const node = document.createTextNode('');
    bindings.bind(node, () => void (node.data = String(derived.value)));
    expect(inspect().sources(node)).toEqual([derived]);
    expect(inspect().readers(source)).toEqual({ nodes: [], sources: [derived], effects: 0 });
    expect(told).toEqual([derived]);
  });

  it('walks a computed value of the library once, however many paths lead to it', () => {
    const tone = library.signal('red');
    const left = graph.silentComputed(() => tone.value);
    const right = graph.silentComputed(() => tone.value);
    const top = graph.silentComputed(() => left.value + right.value);
    const node = document.createTextNode('');
    bindings.bind(node, () => void (node.data = top.value + top.value));
    expect(inspect().sources(node)).toEqual([tone]);
    expect(inspect().readers(tone)).toEqual({ nodes: [node], sources: [], effects: 0 });
  });

  it('gives no readers for what is no source of this copy', () => {
    const foreign = { subs: new Set([{}]) };
    expect(inspect().readers(foreign)).toEqual({ nodes: [], sources: [], effects: 0 });
  });

  it('follows a binding through a pause and a resume', async () => {
    const tone = library.signal('red');
    const text = library.tags.p(() => tone.value);
    const card = library.em.RecordPause(text);
    document.body.append(card);
    const node = text.firstChild!;
    expect(inspect().sources(node)).toEqual([tone]);
    card.remove();
    await tick();
    expect(inspect().sources(node)).toEqual([]);
    expect(inspect().readers(tone).nodes).toEqual([]);
    document.body.append(card);
    expect(inspect().sources(node)).toEqual([tone]);
    expect(inspect().readers(tone).nodes).toEqual([node]);
  });

  it('adds nothing for a computed value that never ran and for a node without bindings', () => {
    const node = document.createTextNode('');
    expect(inspect().sources(node)).toEqual([]);
    const lazy = graph.silentComputed(() => library.signal(0).value);
    bindings.bind(node, () => void lazy.peek());
    expect(inspect().sources(node)).toEqual([]);
  });
});

// AC-73: the styles of a styled element are a computed value that the library made for itself
describe.runIf(development)('a styled element', () => {
  it('names the signal of the application behind the styles, without running them again', () => {
    const tone = library.signal('red');
    const styles = vi.fn(({ $tone }: { $tone: string }) => $tone);
    const Box = library.styled.div<{ $tone: string }>`
      color: ${styles};
    `;
    const box = Box({ $tone: tone }, 'box');
    library.mount(document.body, box);
    expect(inspect().sources(box)).toEqual([tone]);
    expect(inspect().readers(tone)).toEqual({ nodes: [box], sources: [], effects: 0 });
    const runs = styles.mock.calls.length;
    library.batch(() => {
      tone.value = 'blue';
      expect(inspect().sources(box)).toEqual([tone]);
      expect(styles).toHaveBeenCalledTimes(runs);
    });
  });
});

// A tool that stays silent is told of nothing, so its copy keeps no record for the inspect functions
describe.runIf(development)('a silent tool', () => {
  it('gets a copy that names no source and no node', async () => {
    const copies: DevtoolsCopy[] = [];
    install((next) => void copies.push(next));
    if (!engine) vi.resetModules();
    const quiet = await load(engine ? engineModules.quiet : modules.index);
    const tone = quiet.signal('red');
    const text = quiet.tags.p(() => tone.value);
    const card = quiet.em.RecordQuiet(text);
    quiet.mount(document.body, card);
    card.remove();
    expect(copies[0]!.inspect.sources(text.firstChild!)).toEqual([]);
  });
});

// The inspect functions answer only after `attach` returned: the two modules they stand in are still being evaluated
describe.runIf(development)('a tool that asks inside `attach`', () => {
  it('leaves the copy unobserved and the library loaded, and the copy says so once', async () => {
    const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const seen: unknown[] = [];
    install((next) => {
      next.inspect.sources(document.body);
      return { mount: (...args: unknown[]) => void seen.push(args) };
    });
    if (!engine) vi.resetModules();
    const early = await load(engine ? engineModules.early : modules.index);
    early.mount(document.body, 'x');
    expect(document.body.textContent).toBe('x');
    expect(seen).toEqual([]);
    expect(log).toHaveBeenCalledTimes(1);
  });
});
