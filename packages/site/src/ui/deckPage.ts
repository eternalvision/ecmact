import { tags } from 'ecmact';
import type { Messages } from '@site/content/messages';
import type { WidgetRow } from '@site/content/widgets';
import { parseInline } from '@site/lib/inline';
import { whileConnected } from '@site/lib/whileConnected';
import { renderTable } from '@site/ui/blocks';
import { CodeBlock } from '@site/ui/codeBlock';
import { Stage, type StageSlot } from '@site/ui/stage';

const { a, b, button, code, dialog, div, h2, h3, li, main, p, section, span, ul } = tags;

/** What a page knows about a visit, for the attributes of the gallery that depend on it. */
export interface DeckVisit {
  /** The moment of the visit, in milliseconds. */
  now: number;
  /** The address of the page, without its query and anchor. */
  address: string;
  /** The address of the clip that the gallery instance of `audio-clip` plays. */
  clip: string;
}

/** What `DeckPage` is built from: the builder reads no registry and no route of its own. */
export interface DeckPageInput {
  /** The widgets, in the order of the gallery. */
  rows: readonly WidgetRow[];
  /** The tags of the first gallery without a successor. */
  retired: readonly string[];
  /** The texts, in the language of the page. */
  copy: Messages['deck'];
  /** The visit, for the attributes that depend on it. */
  visit: DeckVisit;
  /** The longest address that `qr-share` turns into a code. */
  longestAddress: number;
}

/**
 * Gives the date that the gallery instance of `launch-countdown` counts to: 29 May of this year where the visitor is,
 * or of the next year once that day is over.
 *
 * @param now - The moment of the visit, in milliseconds.
 * @returns A date such as `2027-05-29`.
 */
const nextBirthday = (now: number) => {
  const year = new Date(now).getFullYear();
  return `${now < new Date(year, 4, 30).getTime() ? year : year + 1}-05-29`;
};

/** The element that stands in a slot until the widget of the slot is mounted: it is never defined, so it is a plain box. */
const placeholder = 'deck-box';

/**
 * Runs a part of the page in a task of its own, so that no one task builds the whole page (Q21, D263).
 *
 * @param task - The part.
 */
const later = (task: () => void) => {
  setTimeout(task, 0);
};

/** The sections that the embed block shows as an example of the tags of a host page. */
const embedTags = ['price-toggle', 'cart-chip'];

/**
 * Writes the text of an attribute of a tag, with the quotes that its value leaves free.
 *
 * @param name - The name.
 * @param value - The value.
 * @returns The attribute, such as `days="90"`.
 */
const attribute = (name: string, value: string) =>
  value.includes('"') ? `${name}='${value}'` : `${name}="${value}"`;

/**
 * Puts the place-holders of the gallery attributes of a row in terms of the visit.
 *
 * @param value - The value in the registry.
 * @param visit - The visit.
 * @returns The value.
 */
const fill = (value: string, visit: DeckVisit) =>
  value
    .replace('{birthday}', nextBirthday(visit.now))
    .replace('{address}', visit.address)
    .replace('{clip}', visit.clip);

/**
 * Makes the instance of a widget that the gallery shows.
 *
 * @param row - The widget.
 * @param visit - The visit.
 * @returns The element.
 */
export const galleryElement = (row: WidgetRow, visit: DeckVisit) => {
  const element = document.createElement(row.tag);
  element.setAttribute('data-tag', row.tag);
  Object.entries(row.gallery).forEach(([name, value]) => {
    element.setAttribute(name, fill(value, visit));
  });
  return element;
};

/**
 * Names the ground of the tile that a family stands on; the four other families stand on a card.
 *
 * @param row - The widget.
 * @returns The ground, or nothing for a card.
 */
export const tileOf = (row: WidgetRow) =>
  row.family === 'liquid' || row.family === 'editorial' ? row.family : undefined;

/**
 * Puts on the two tiles what belongs to the page and not to their widgets (E14): the sample article behind
 * `reader-controls` and the button that adds a sample notice to `toast-stack`.
 *
 * @param tag - The widget of the tile.
 * @param element - Its element, already on its tile.
 * @param copy - The texts.
 */
const furnish = (tag: string, element: Element, copy: Messages['deck']) => {
  if (tag === 'reader-controls') {
    element.before(p({ id: 'deck-article', class: 'deck-article' }, copy.tiles.article));
  }
  if (tag === 'toast-stack') {
    let count = 0;
    element.after(
      button(
        {
          type: 'button',
          class: 'deck-notify',
          // until the widget is in its slot there is nothing to add a notice to.
          disabled: true,
          /**
           * Puts a sample notice in front of the others.
           *
           * @param event - The press.
           */
          onclick: (event: Event) => {
            // the widget before the button: the box of the slot is replaced by it when it is mounted.
            const stack = (event.currentTarget as Element).previousElementSibling as Element;
            count += 1;
            const items = JSON.parse(stack.getAttribute('items') ?? '[]') as unknown[];
            const notice = {
              id: `sample-${count}`,
              title: 'Saved',
              body: 'Your draft is safe in this browser.',
              kind: 'ok',
            };
            stack.setAttribute('items', JSON.stringify([notice, ...items]));
          },
        },
        copy.tiles.notify,
      ),
    );
  }
};

/**
 * Puts the widget of a slot in the place of its box once its element is defined, each in a task of its own: the public
 * script defines every widget at once, and twenty-eight upgrades in that one task would hold the page (D263).
 *
 * @param row - The widget.
 * @param box - The box of its slot.
 * @param visit - The visit.
 * @returns A promise of the moment the widget is in its slot.
 */
const mount = (row: WidgetRow, box: Element, visit: DeckVisit) =>
  customElements.whenDefined(row.tag).then(
    () =>
      new Promise<void>((done) => {
        later(() => {
          // a page that was left builds nothing.
          if (box.isConnected) {
            const widget = galleryElement(row, visit);
            box.replaceWith(widget);
            widget.parentElement?.querySelector('.deck-notify')?.removeAttribute('disabled');
          }
          done();
        });
      }),
  );

/**
 * Builds the stage of the gallery, with one slot per widget.
 *
 * @param input - The widgets, the texts and the visit.
 * @param open - Opens the reference of a widget, or the list of all.
 * @returns The stage.
 */
const stage = ({ rows, copy, visit }: DeckPageInput, open: (id: string) => void) => {
  const slots: StageSlot[] = rows.map((row) => ({
    tag: row.tag,
    element: document.createElement(placeholder),
    background: row.background,
    tile: tileOf(row),
  }));
  const element = Stage(slots, {
    ...copy.widgets,
    columnLine: copy.column.line,
    columnLead: copy.column.lead,
    all: copy.chip.widgets,
    /**
     * Names the button of the reference of a card.
     *
     * @param tag - The tag of the card.
     * @returns The name.
     */
    about: (tag) => copy.about.replace('{tag}', tag),
    open,
    listName: copy.slots.widgets,
    toolbar: copy.toolbar,
    hold: copy.hold,
    tidy: copy.tidy,
    replay: copy.replay,
    zoomOut: copy.zoomOut,
    zoomIn: copy.zoomIn,
    /**
     * Names the grip of a card.
     *
     * @param tag - The tag of the card.
     * @returns The name.
     */
    grip: (tag) => copy.grip.replace('{tag}', tag),
    /**
     * Says where a card went.
     *
     * @param tag - The tag of the card.
     * @param direction - Where it went.
     * @returns The sentence.
     */
    moved: (tag, direction) =>
      copy.moved.replace('{tag}', tag).replace('{direction}', copy.directions[direction]),
    /**
     * Says that a card is at the edge of the field.
     *
     * @param tag - The tag of the card.
     * @returns The sentence.
     */
    edge: (tag) => copy.edge.replace('{tag}', tag),
  });
  slots.forEach((slot, index) => {
    furnish(slot.tag, slot.element, copy);
    void mount(rows[index] as WidgetRow, slot.element, visit);
  });
  return element;
};

/**
 * Builds the list under the stage (W24): the widgets by section, each with its sentence.
 *
 * @param input - The widgets and the texts.
 * @returns The section.
 */
const list = ({ rows, copy }: DeckPageInput) =>
  section(
    { id: 'list', class: 'deck-list', tabindex: -1, 'aria-labelledby': 'deck-list-title' },
    h2({ id: 'deck-list-title' }, copy.listTitle),
    Object.entries(copy.sections).map(([id, head]) =>
      div(
        { class: 'deck-group' },
        p({ class: 'deck-label' }, head.label),
        h3(head.heading),
        head.lead === undefined ? null : p(head.lead),
        ul(
          rows
            .filter((row) => row.section === id)
            .map((row) =>
              li(
                a({ href: `#${row.tag}` }, row.tag),
                ' ',
                parseInline(copy.descriptions[row.tag] as string),
              ),
            ),
        ),
      ),
    ),
  );

/**
 * Builds the note that says which widgets contact which service (N07).
 *
 * @param input - The widgets and the texts.
 * @returns The note.
 */
const note = ({ rows, copy }: DeckPageInput) =>
  div(
    { class: 'privacy' },
    p(b(copy.note.title), ' ', copy.note.text),
    ul(
      rows
        .filter((row) => row.origins.length > 0)
        .map((row) => li(code(`<${row.tag}>`), ' ', parseInline(copy.services[row.tag] as string))),
    ),
  );

/**
 * Writes the two lines of a host page and a theme, with tags of the set.
 *
 * @param rows - The widgets.
 * @returns The source.
 */
const hostSource = (rows: readonly WidgetRow[]) => {
  const shown = rows.filter((row) => embedTags.includes(row.tag));
  const examples: Record<string, string> = {
    'price-toggle': '<price-toggle monthly="12" yearly="120" currency="EUR"></price-toggle>',
    'cart-chip': '<cart-chip qty="2" free-at="4"></cart-chip>',
  };
  return [
    '<script src="https://example.com/ecmact-widgets.js"></script>',
    '',
    ...shown.map((row) => examples[row.tag]),
    '',
    '<style>',
    '  price-toggle { --w-bg: #0b6b4f; --w-fg: #ffffff; --w-accent: #ffe94a; }',
    '</style>',
  ].join('\n');
};

/**
 * Builds the block that shows how a host page loads the script and themes a widget.
 *
 * @param input - The widgets and the texts.
 * @returns The block.
 */
const embed = ({ rows, copy }: DeckPageInput) =>
  div(
    { class: 'embed' },
    div(h2(copy.embed.title), p({ class: 'muted' }, copy.embed.lead)),
    CodeBlock({ code: hostSource(rows), language: 'html', title: copy.embed.caption }),
  );

/**
 * Writes the sentence of a data attribute or of a word attribute.
 *
 * @param row - The widget.
 * @param name - The attribute.
 * @param copy - The texts.
 * @returns The sentence.
 */
const attributeText = (row: WidgetRow, name: string, copy: Messages['deck']) =>
  copy.shared[name] ?? (copy.attributes[`${row.tag}.${name}`] as string);

/**
 * Writes the sentence of a word attribute from the kind that its name says (PL8).
 *
 * @param tag - The widget.
 * @param name - The attribute.
 * @param copy - The texts.
 * @returns The sentence.
 */
const wordText = (tag: string, name: string, copy: Messages['deck']) =>
  copy.words[`${tag}.${name}`] ??
  copy.words[name] ??
  (copy.words[name.slice(name.lastIndexOf('-') + 1)] as string);

/**
 * Builds the table of one widget: its data attributes, its words, its events and its custom properties.
 *
 * @param row - The widget.
 * @param copy - The texts.
 * @returns The table.
 */
const table = (row: WidgetRow, copy: Messages['deck']) => {
  /**
   * Writes a value as inline code, or the word for an empty one.
   *
   * @param text - The value.
   * @returns The cell.
   */
  const value = (text: string) => (text === '' ? copy.empty : `\`${text}\``);
  return renderTable(
    {
      type: 'table',
      head: [copy.columns.kind, copy.columns.name, copy.columns.default, copy.columns.description],
      rows: [
        ...row.attributes.map((item) => [
          copy.kinds.attribute,
          `\`${item.name}\``,
          value(item.default),
          attributeText(row, item.name, copy),
        ]),
        ...row.words.map((item) => [
          copy.kinds.word,
          `\`${item.name}\``,
          value(item.default),
          wordText(row.tag, item.name, copy),
        ]),
        ...row.events.map((name) => [
          copy.kinds.event,
          `\`${name}\``,
          '',
          copy.events[`${row.tag}.${name}`] as string,
        ]),
        ...row.properties.map((name) => [
          copy.kinds.property,
          `\`${name}\``,
          '',
          copy.properties[name] as string,
        ]),
      ],
    },
    row.tag,
  );
};

/**
 * Builds the entry of a widget in the reference (W08): its anchors, its sentence, the tag to copy, what a host policy
 * has to allow and the table.
 *
 * @param row - The widget.
 * @param input - The texts and the longest address.
 * @returns The section.
 */
const entry = (row: WidgetRow, { copy, longestAddress }: DeckPageInput) => {
  const shown = row.attributes
    .filter((item) => item.default !== '' && item.default !== 'false')
    .map((item) => ` ${attribute(item.name, item.default)}`)
    .join('');
  const remark = copy.notes[row.tag];
  return section(
    { class: 'widget-reference' },
    row.former.map((id) => span({ id, class: 'anchor', 'aria-hidden': 'true' })),
    h3({ id: row.tag, tabindex: -1 }, code(`<${row.tag}>`)),
    p(parseInline(copy.descriptions[row.tag] as string)),
    remark === undefined ? null : p(parseInline(remark.replace('{n}', String(longestAddress)))),
    CodeBlock({ code: `<${row.tag}${shown}></${row.tag}>`, language: 'html', title: row.tag }),
    row.origins.length === 0
      ? null
      : div(
          { class: 'policy' },
          p(copy.policyLead),
          p(
            { class: 'policy-list' },
            row.origins.map((origin) => code(`connect-src ${origin}`)),
          ),
          p({ class: 'muted' }, copy.unavailable[row.tag] as string),
        ),
    table(row, copy),
  );
};

/**
 * Builds the head of the reference, with an anchor before it for every retired tag.
 *
 * @param input - The retired tags and the texts.
 * @returns The nodes.
 */
const referenceHead = ({ retired, copy }: DeckPageInput) => [
  ...retired.map((id) => span({ id, class: 'anchor', 'aria-hidden': 'true' })),
  h2({ id: 'reference', tabindex: -1 }, copy.reference.title),
  p({ class: 'muted' }, copy.reference.lead),
];

/**
 * Builds what the dialog shows for an anchor: the list with the note, the embed block and the head of the reference,
 * or the entry of one widget.
 *
 * @param id - `list`, `reference` or a tag.
 * @param input - The widgets and the texts.
 * @returns The nodes.
 */
const sheet = (id: string, input: DeckPageInput) => {
  const row = input.rows.find((item) => item.tag === id);
  if (row) return [entry(row, input)];
  return [list(input), note(input), embed(input), referenceHead(input)].flat();
};

/**
 * Makes the dialog of the page. It is filled on each opening and keeps the hash of the address at what it shows, so an
 * address can be copied from it.
 *
 * @param input - The widgets and the texts.
 * @returns The dialog and the functions that open it on an anchor and close it.
 */
const reference = (input: DeckPageInput) => {
  const body = div({ class: 'deck-under' });
  const close = button(
    { type: 'button', class: 'deck-close', 'aria-label': input.copy.close },
    '✕',
  );
  const root = dialog(
    { class: 'deck-dialog', 'aria-label': input.copy.reference.title },
    close,
    body,
  );
  /** Takes the dialog out of the address. */
  const forget = () => {
    const { pathname, search } = window.location;
    window.history.replaceState(window.history.state, '', `${pathname}${search}`);
  };
  /** Closes the dialog. */
  const shut = () => {
    if (typeof root.close === 'function') root.close();
    else {
      root.removeAttribute('open');
      forget();
    }
  };
  /**
   * Shows an anchor in the dialog.
   *
   * @param id - `list`, `reference` or a tag.
   */
  const open = (id: string) => {
    body.replaceChildren(...sheet(id, input));
    window.history.replaceState(window.history.state, '', `#${id}`);
    if (!root.open) {
      if (typeof root.showModal === 'function') root.showModal();
      else root.setAttribute('open', '');
    }
    root.scrollTop = 0;
    close.focus();
  };
  root.addEventListener('close', forget);
  close.addEventListener('click', shut);
  root.addEventListener('click', (event: MouseEvent) => {
    // a press on the backdrop is a press on the dialog itself.
    if (event.target === root) {
      shut();
      return;
    }
    const link = (event.target as Element).closest('.deck-list a');
    if (!link) return;
    event.preventDefault();
    open((link.getAttribute('href') as string).slice(1));
  });
  return { root, open, shut };
};

/**
 * Says what an anchor of the gallery shows: the list, the reference of a widget, of the widget that succeeded an old tag,
 * or the head of the reference for a retired one.
 *
 * @param hash - The hash of the address, with or without its `#`.
 * @param rows - The widgets.
 * @param retired - The retired tags.
 * @returns The id to show, or nothing for an unknown anchor.
 */
export const anchorTarget = (
  hash: string,
  rows: readonly WidgetRow[],
  retired: readonly string[],
) => {
  const id = hash.replace(/^#/, '');
  if (id === 'list') return 'list';
  if (id === 'reference' || retired.includes(id)) return 'reference';
  return rows.find((row) => row.tag === id || row.former.includes(id))?.tag;
};

/**
 * The gallery page of the widgets (D269): the stage with all of them and a dialog with the list and the reference. The
 * page is returned with the stage and its boxes; the widgets follow, one a task.
 *
 * @param input - The widgets, the texts, the visit and the longest address.
 * @param hash - The hash of the address of the visit, which opens the dialog on what it names.
 * @returns The page.
 */
export const DeckPage = (input: DeckPageInput, hash = '') => {
  const { root, open, shut } = reference(input);
  const element = stage(input, open);
  const id = anchorTarget(hash, input.rows, input.retired);
  // the router puts the page in the document after this returns, and a dialog opens only there.
  if (id !== undefined) later(() => (root.isConnected ? open(id) : undefined));
  const anchors = whileConnected(() => {
    /**
     * Opens the dialog at an anchor that the address got while the page is open, such as an old one typed into it,
     * and closes it when the address loses the anchor, as going back does.
     */
    const follow = () => {
      const target = anchorTarget(window.location.hash, input.rows, input.retired);
      if (target !== undefined) open(target);
      else if (!window.location.hash && root.open) shut();
    };
    window.addEventListener('hashchange', follow);
    return () => {
      window.removeEventListener('hashchange', follow);
    };
  });
  return main({ class: 'deck-page' }, element, root, anchors);
};
