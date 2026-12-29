/**
 * The emitted heading ids and demo ids of every documentation page, read from the site at baseline 8900e86, before
 * the redesign. Readers have bookmarked these addresses. Per locale and slug; headings in page order.
 */
export const baseline: Record<'en' | 'ru', Record<string, { ids: string[]; widgets: string[] }>> = {
  en: {
    'getting-started': {
      ids: [
        'create-a-project',
        'add-it-to-an-existing-project',
        'your-first-elements',
        'what-you-get',
        'requirements',
        'stability',
      ],
      widgets: [],
    },
    comparison: {
      ids: [
        'the-same-widget-in-four-libraries',
        'compared-with-vanjs',
        'compared-with-lit',
        'compared-with-solid',
        'when-to-pick-ecmact',
      ],
      widgets: [],
    },
    components: {
      ids: [
        'children',
        'props',
        'attributes',
        'reactive-props',
        'events',
        'refs',
        'custom-tags',
        'components',
        'lists',
        'mounting',
      ],
      widgets: [],
    },
    signals: {
      ids: ['the-api', 'signals-in-markup', 'rules', 'equality-for-derived-values'],
      widgets: ['slot-picker'],
    },
    styling: {
      ids: [
        'the-style-prop',
        'the-class-prop',
        'the-css-of-a-component',
        'shared-stylesheets',
        'custom-properties-cross-the-boundary',
        'tailwind-css',
        'light-dom',
      ],
      widgets: [],
    },
    styled: {
      ids: [
        'what-a-template-can-contain',
        'where-the-styles-go',
        'attributes-extending-and-as',
        'animations',
        'themes',
        'what-is-different-from-styled-components',
      ],
      widgets: [],
    },
    lifecycle: {
      ids: [
        'effects-and-resources-clean-up-themselves',
        'leaving-and-coming-back',
        'handling-errors',
        'warnings',
      ],
      widgets: [],
    },
    context: {
      ids: ['creating-and-providing', 'reading', 'reactive-values'],
      widgets: [],
    },
    forms: {
      ids: ['two-way-binding', 'live-values', 'fields-inside-a-component'],
      widgets: [],
    },
    routing: {
      ids: ['routes', 'the-outlet-links-and-navigation', 'nested-routes', 'guards'],
      widgets: [],
    },
    state: {
      ids: ['the-store', 'persistence-and-devtools'],
      widgets: [],
    },
    http: {
      ids: ['calls', 'config', 'errors', 'interceptors', 'cancelling-timeouts-and-retries'],
      widgets: [],
    },
    data: {
      ids: ['from-the-http-client', 'from-any-async-function', 'the-resource'],
      widgets: [],
    },
    widgets: {
      ids: ['the-contract', 'attributes', 'how-a-widget-behaves', 'building-the-script'],
      widgets: [],
    },
    tooling: {
      ids: ['create-ecmact', 'what-the-generated-project-has', 'testing', 'build'],
      widgets: [],
    },
    typescript: {
      ids: ['what-is-typed', 'your-own-functions', 'inferred-types'],
      widgets: [],
    },
    security: {
      ids: ['safe-by-default', 'yours-to-handle'],
      widgets: [],
    },
    limitations: {
      ids: [
        'where-it-fits',
        'when-it-is-not-the-right-tool',
        'design-limits',
        'limits-described-on-other-pages',
      ],
      widgets: [],
    },
    api: {
      ids: [
        'components',
        'signals',
        'styling',
        'routing',
        'state',
        'data',
        'delivery',
        'exported-types',
      ],
      widgets: [],
    },
  },
  ru: {
    'getting-started': {
      ids: ['section', 'section-2', 'section-3', 'section-4', 'section-5', 'section-6'],
      widgets: [],
    },
    comparison: {
      ids: ['section', 'vanjs', 'lit', 'solid', 'ecmact'],
      widgets: [],
    },
    components: {
      ids: [
        'section',
        'section-2',
        'section-3',
        'section-4',
        'section-5',
        'refs',
        'section-6',
        'section-7',
        'section-8',
        'section-9',
      ],
      widgets: [],
    },
    signals: {
      ids: ['api', 'section', 'section-2', 'section-3'],
      widgets: ['slot-picker'],
    },
    styling: {
      ids: ['style', 'class', 'css', 'section', 'section-2', 'tailwind-css', 'light-dom'],
      widgets: [],
    },
    styled: {
      ids: ['section', 'section-2', 'as', 'section-3', 'section-4', 'styled-components'],
      widgets: [],
    },
    lifecycle: {
      ids: ['section', 'section-2', 'section-3', 'section-4'],
      widgets: [],
    },
    context: {
      ids: ['section', 'section-2', 'section-3'],
      widgets: [],
    },
    forms: {
      ids: ['section', 'section-2', 'section-3'],
      widgets: [],
    },
    routing: {
      ids: ['section', 'outlet', 'section-2', 'section-3'],
      widgets: [],
    },
    state: {
      ids: ['section', 'devtools'],
      widgets: [],
    },
    http: {
      ids: ['section', 'section-2', 'section-3', 'section-4', 'section-5'],
      widgets: [],
    },
    data: {
      ids: ['http', 'section', 'section-2'],
      widgets: [],
    },
    widgets: {
      ids: ['section', 'section-2', 'section-3', 'section-4'],
      widgets: [],
    },
    tooling: {
      ids: ['create-ecmact', 'section', 'section-2', 'section-3'],
      widgets: [],
    },
    typescript: {
      ids: ['section', 'section-2', 'section-3'],
      widgets: [],
    },
    security: {
      ids: ['section', 'section-2'],
      widgets: [],
    },
    limitations: {
      ids: ['section', 'section-2', 'section-3', 'section-4'],
      widgets: [],
    },
    api: {
      ids: [
        'section',
        'section-2',
        'section-3',
        'section-4',
        'section-5',
        'section-6',
        'section-7',
        'section-8',
      ],
      widgets: [],
    },
  },
};
