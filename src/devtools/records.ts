import { tap } from '@em/devtools/hook';
import type { DevtoolsTap } from '@em/types/devtools';

// What a development copy tells a tool about elements (K13). Every call of this module stands behind `dev`, so a
// production build drops it.

/** What `component` says about an element. */
type ComponentInfo = Parameters<NonNullable<DevtoolsTap['component']>>[1];

/** The props each component was made with, from the `em` call, until a tool was told of the component. */
const propsOf = new WeakMap<Element, object>();
/** The elements a tool was told of, once each. */
const reported = new WeakSet<Element>();
/** The elements that are connected as far as a tool knows. */
const connected = new WeakSet<Element>();

/**
 * Keeps the props of a component until it connects for the first time.
 *
 * @param element - The component.
 * @param props - The object the `em` call received.
 */
export const keepProps = (element: Element, props: object) => {
  if (tap) propsOf.set(element, props);
};

/**
 * Tells of an element that is in a document and has its content: of the element once, then of the connection.
 *
 * @param element - The element.
 * @param info - What `component` says about it.
 */
const report = (element: Element, info: ComponentInfo) => {
  if (!tap) return;
  if (!reported.has(element)) {
    reported.add(element);
    tap.component?.(element, info);
    propsOf.delete(element);
  }
  connected.add(element);
  tap.connected?.(element);
};

/**
 * Tells of a component that connected.
 *
 * @param element - The component.
 */
export const reportComponent = (element: Element) => {
  report(element, { kind: 'component', props: propsOf.get(element) ?? {} });
};

/**
 * Tells of a widget that placed its content.
 *
 * @param element - The widget.
 * @param attributes - The names of its observed attributes.
 */
export const reportWidget = (element: Element, attributes: readonly string[]) => {
  report(element, { kind: 'widget', attributes });
};

/**
 * Tells of an element that left the document or dropped its content, only if a connection was told before.
 *
 * @param element - The element.
 */
export const reportDisconnected = (element: Element) => {
  if (connected.delete(element)) tap?.disconnected?.(element);
};
