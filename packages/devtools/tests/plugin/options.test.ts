import { describe, expect, it } from 'vitest';
import { resolveOptions, type DevtoolsPluginOptions } from '@dev/plugin/options';

const alt = { alt: true, shift: true, ctrl: false, meta: false, key: 'E' };

describe('resolveOptions', () => {
  it('has a corner and a shortcut by default', () => {
    expect(resolveOptions()).toEqual({ corner: 'bottom-left', shortcut: alt });
  });

  it.each(['bottom-left', 'bottom-right', 'top-left', 'top-right'] as const)(
    'takes the corner %s',
    (corner) => {
      expect(resolveOptions({ corner }).corner).toBe(corner);
    },
  );

  it('takes a shortcut of its own and `false` for none', () => {
    expect(resolveOptions({ shortcut: 'ctrl+9' }).shortcut).toMatchObject({ ctrl: true, key: '9' });
    expect(resolveOptions({ shortcut: false }).shortcut).toBe(false);
  });

  it.each(['Alt+Shift', 'E', 'Alt+Shift+F1'])('stops on the shortcut %j', (shortcut) => {
    expect(() => resolveOptions({ shortcut })).toThrow(
      `[ecmact-devtools] invalid shortcut "${shortcut}"`,
    );
  });

  it('stops on a shortcut that is not a string or `false`', () => {
    expect(() => resolveOptions({ shortcut: true } as unknown as DevtoolsPluginOptions)).toThrow(
      'invalid shortcut',
    );
  });

  it('stops on an unknown corner', () => {
    expect(() => resolveOptions({ corner: 'middle' } as unknown as DevtoolsPluginOptions)).toThrow(
      '[ecmact-devtools] invalid corner "middle"',
    );
  });
});
