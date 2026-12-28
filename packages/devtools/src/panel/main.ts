import { em } from 'ecmact';
import { Shell, type PanelModel } from '@dev/panel/shell';
import { panelStyles } from '@dev/panel/styles';

/**
 * The panel, which the interface loads when it first opens (PO11). It is an element of its own, so its styles stay
 * out of the script of the indicator; the palette comes from the host around it.
 *
 * @param model - What it shows and does.
 * @returns The element.
 */
export const Panel = (model: PanelModel): HTMLElement =>
  em.Panel({ css: panelStyles }, Shell(model));
