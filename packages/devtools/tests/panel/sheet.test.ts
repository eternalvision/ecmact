// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Grip, sheetStyles } from '@dev/panel/sheet';

afterEach(() => {
  vi.useRealTimers();
});

const setUp = () => {
  const close = vi.fn();
  const sheet = document.createElement('section');
  const grip = sheet.appendChild(Grip(close));
  document.body.replaceChildren(sheet);
  grip.setPointerCapture = vi.fn();
  const pointer = (type: string, y: number, more: PointerEventInit = {}) =>
    grip.dispatchEvent(
      new PointerEvent(type, { clientY: y, pointerId: 1, button: 0, buttons: 1, ...more }),
    );
  return { close, sheet, grip, pointer };
};

describe('the grip of the sheet', () => {
  it('is a button named as the specification names it', () => {
    const { grip } = setUp();
    expect(grip.type).toBe('button');
    expect(grip.getAttribute('aria-label')).toBe('Close dev tools');
  });

  it('closes on a click, which a tap and the keyboard give', () => {
    const { close, pointer, grip } = setUp();
    pointer('pointerdown', 100);
    pointer('pointermove', 102);
    pointer('pointerup', 102);
    grip.click();
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('follows a drag down and closes once on a release 40 px lower', () => {
    vi.useFakeTimers();
    const { close, sheet, grip, pointer } = setUp();
    pointer('pointerdown', 100);
    expect(grip.setPointerCapture).toHaveBeenCalledWith(1);
    pointer('pointermove', 130);
    expect(sheet.style.transform).toBe('translateY(30px)');
    pointer('pointerup', 140);
    // the click that follows the release belongs to the drag
    grip.click();
    expect(close).toHaveBeenCalledTimes(1);
    vi.runAllTimers();
    grip.click();
    expect(close).toHaveBeenCalledTimes(2);
  });

  it('springs back from a short drag and from a drag up', () => {
    vi.useFakeTimers();
    const { close, sheet, grip, pointer } = setUp();
    for (const to of [120, 40]) {
      pointer('pointerdown', 100);
      pointer('pointermove', to);
      pointer('pointerup', to);
      grip.click();
      expect(sheet.style.transform).toBe('');
      expect(close).not.toHaveBeenCalled();
      vi.runAllTimers();
    }
  });

  it('takes a drag to the side for no tap', () => {
    const { close, grip, pointer } = setUp();
    pointer('pointerdown', 100);
    pointer('pointerup', 100, { clientX: 200 });
    grip.click();
    expect(close).not.toHaveBeenCalled();
  });

  it('forgets a drag the browser takes away, another pointer and another button', () => {
    const { close, sheet, pointer } = setUp();
    pointer('pointerdown', 100, { button: 2 });
    pointer('pointermove', 200);
    expect(sheet.style.transform).toBe('');

    pointer('pointerdown', 100);
    pointer('pointerdown', 0, { pointerId: 2 });
    pointer('pointermove', 200, { pointerId: 2 });
    pointer('pointerup', 200, { pointerId: 2 });
    expect(sheet.style.transform).toBe('');
    pointer('pointermove', 130);
    pointer('pointercancel', 130);
    expect(sheet.style.transform).toBe('');
    pointer('pointerup', 200);
    expect(close).not.toHaveBeenCalled();

    // a release that never arrived: nothing is pressed any more
    pointer('pointerdown', 100);
    pointer('pointermove', 130);
    pointer('pointermove', 200, { buttons: 0 });
    expect(sheet.style.transform).toBe('');
  });

  it('is drawn only below 600 px, where the sheet takes the place of the box', () => {
    expect(sheetStyles).toContain('@media not all and (min-width: 600px)');
    expect(sheetStyles).toContain('height: min(380px, 60%)');
    // the bar in a colour that is seen, not the line colour of the board (N06)
    expect(sheetStyles).toMatch(/\.grip::before \{[^}]*background: var\(--muted\);/);
  });
});
