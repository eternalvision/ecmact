import { signal, tags } from 'ecmact';
import { text } from '@site/content/messages';
import { cleanSource } from '@site/demos/clean';
import { parseInline } from '@site/lib/inline';
import { withBase } from '@site/lib/paths';
import { loadWidgetScript } from '@site/lib/widgetScript';
import { CodeBlock } from '@site/ui/codeBlock';
import slotPickerSource from '@site/widgets/slotPicker.ts?raw';

const { a, button, div, h3, header, p, section, span } = tags;

/** The widgets that a guide may show, by tag, each with the text of its file. */
const sources: Partial<Record<string, { file: string; source: string }>> = {
  'slot-picker': { file: 'slotPicker.ts', source: cleanSource(slotPickerSource) },
};

/**
 * A live widget of the gallery with its source. The tabs switch between the stage, where the widget runs, and the file
 * that makes it. The widget comes from the public script, which is added to the document with the first frame.
 *
 * @param tag - The tag of the widget.
 * @returns The `section` element, or `undefined` for a tag that has no source to show.
 */
export const WidgetFrame = (tag: string) => {
  const shown = sources[tag];
  if (!shown) return undefined;
  const m = text();
  const source = signal(false);
  loadWidgetScript();

  /**
   * Makes a tab button that selects its panel.
   *
   * @param selects - Whether it selects the source.
   * @param label - Its text.
   * @returns The button.
   */
  const tabButton = (selects: boolean, label: string) =>
    button(
      {
        type: 'button',
        class: 'tab',
        role: 'tab',
        /**
         * Tells whether the panel of this tab is the one shown.
         *
         * @returns `true` or `false`, as text.
         */
        'aria-selected': () => String(source.value === selects),
        /**
         * Shows the panel of this tab.
         */
        onclick: () => {
          source.value = selects;
        },
      },
      label,
    );

  /**
   * Makes a panel that is shown while its tab is selected.
   *
   * @param selected - Whether it is the panel of the source.
   * @param className - The class of the panel.
   * @param content - What the panel holds.
   * @returns The panel.
   */
  const panel = (selected: boolean, className: string, ...content: Node[]) =>
    div(
      {
        class: className,
        role: 'tabpanel',
        /**
         * Hides the panel while the other tab is selected.
         *
         * @returns `true` to hide it.
         */
        hidden: () => source.value !== selected,
      },
      ...content,
    );

  const path = `/widgets#${tag}`;
  return section(
    { class: 'demo', 'aria-label': `<${tag}>` },
    header(
      { class: 'demo-head' },
      h3(`<${tag}>`),
      div(
        { class: 'tabs', role: 'tablist' },
        tabButton(false, m.code.run),
        tabButton(true, shown.file),
      ),
    ),
    div(
      { class: 'demo-notes' },
      p({ class: 'demo-note' }, parseInline(m.deck.descriptions[tag] as string)),
      p(
        { class: 'demo-note demo-guide' },
        a({ href: withBase(path), 'data-internal': path }, m.code.gallery),
      ),
    ),
    panel(
      false,
      'demo-run',
      div({ class: 'stage-bar' }, span(m.code.stage)),
      div({ class: 'stage' }, document.createElement(tag)),
    ),
    panel(
      true,
      'demo-source',
      CodeBlock({ code: shown.source, language: 'ts', title: shown.file }),
    ),
  );
};
