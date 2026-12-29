import { em } from 'ecmact';
import { loadFonts } from '@dev/panel/fonts';
import { Shell, type PanelModel } from '@dev/panel/shell';
import { panelStyles } from '@dev/panel/styles';

/**
 * The panel, which the interface loads when it first opens (PO11). It is an element of its own, so its styles stay
 * out of the script of the indicator; the palette comes from the host around it. The fonts of the board come with it.
 *
 * @param model - What it shows and does.
 * @returns The element.
 */
export const Panel = (model: PanelModel): HTMLElement => {
  loadFonts(document, import.meta.url);
  return em.Panel({ css: panelStyles }, Shell(model));
};
