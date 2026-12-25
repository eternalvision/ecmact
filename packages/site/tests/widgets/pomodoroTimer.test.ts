import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  advance,
  clockText,
  definePomodoroTimer,
  readPlan,
  waiting,
} from '@site/widgets/pomodoroTimer';
import { mountWidget } from '@tests/widgets/helpers';
import { NearObserver, stubNear } from '@tests/widgets/network';

definePomodoroTimer();

/** Replaces `fetch` with a function that fails the test (B01): the widget contacts nothing. */
const noFetch = vi.fn(() => {
  throw new Error('pomodoro-timer must not use the network');
});

/** The moment the tests stand at. */
const start = new Date('2027-01-15T12:00:00Z').getTime();

const minute = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(start);
  vi.stubGlobal('fetch', noFetch);
  stubNear();
  NearObserver.near = true;
});

afterEach(() => {
  expect(noFetch).not.toHaveBeenCalled();
  document.body.replaceChildren();
  document.documentElement.lang = '';
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const time = (root: ShadowRoot) => root.querySelector('.time')?.textContent;
const go = (root: ShadowRoot) => root.querySelector<HTMLButtonElement>('.go')!;
const caption = (root: ShadowRoot) => root.querySelector('.round')?.textContent;
const said = (root: ShadowRoot) => root.querySelector('[role="status"]')?.textContent;
const label = (root: ShadowRoot) => root.querySelector('.label')?.textContent;
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms);

/** Mounts the timer and collects the events it sends. */
const mounted = async (attributes: Record<string, string> = {}) => {
  const rounds: unknown[] = [];
  const done = vi.fn();
  const widget = await mountWidget('pomodoro-timer', attributes, {
    round: (event) => rounds.push(event.detail),
    done,
  });
  return { ...widget, rounds, done };
};

/** Hides the tab or shows it again. */
const hide = (hidden: boolean) => {
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(hidden);
  document.dispatchEvent(new Event('visibilitychange'));
};

describe('the readers', () => {
  it('takes the usual numbers for what is not one, and the whole range for what is', () => {
    const usual = { work: 25 * minute, rest: 5 * minute, rounds: 4 };
    expect(readPlan('25', '5', '4')).toEqual(usual);
    ['0', '-3', '', 'soon', '1000', 'Infinity'].forEach((minutes) =>
      expect(readPlan(minutes, '5', '4'), minutes).toEqual(usual),
    );
    expect(readPlan('600', '0', '1')).toEqual({ work: 600 * minute, rest: 0, rounds: 1 });
    expect(readPlan('0.5', '999', '2.7')).toEqual({ work: 30_000, rest: 999 * minute, rounds: 2 });
    ['-1', 'x', '1000'].forEach((pause) => expect(readPlan('25', pause, '4')).toEqual(usual));
    ['0', '-1', '100', 'x'].forEach((rounds) => expect(readPlan('25', '5', rounds)).toEqual(usual));
  });

  it('writes minutes and seconds, the seconds up', () => {
    expect(clockText(25 * minute)).toBe('25:00');
    expect(clockText(1)).toBe('00:01');
    expect(clockText(-5)).toBe('00:00');
    expect(clockText(600 * minute)).toBe('600:00');
  });

  it('follows the phases that ended, round after round', () => {
    const plan = { work: 1000, rest: 500, rounds: 2 };
    const first = { ...waiting(plan, 1), running: true, endAt: 1000 };
    expect(advance(first, plan, 999)).toEqual({ stand: first, ended: undefined });
    expect(advance(first, plan, 1000).stand).toEqual({
      phase: 'break',
      round: 1,
      running: true,
      endAt: 1500,
      left: 0,
    });
    // a moment long after: the round and the break are over and the next round waits.
    expect(advance(first, plan, 99_999)).toEqual({ stand: waiting(plan, 2), ended: 1 });
    expect(advance({ ...first, round: 2 }, plan, 1000).stand.phase).toBe('done');
    expect(advance(first, { ...plan, rest: 0 }, 1000).stand).toEqual(waiting(plan, 2));
  });
});

describe('the card', () => {
  it('shows the template of the board and its words', async () => {
    const { root } = await mounted();
    expect(label(root)).toBe('pomodoro-timer');
    expect(time(root)).toBe('25:00');
    expect(go(root).textContent).toBe('start focus');
    expect(caption(root)).toBe('round 1 of 4');
    expect(said(root)).toBe('');
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.time')?.getAttribute('role')).toBe('timer');
  });

  it('starts, pauses and resumes, and tells the start and the pause but not the seconds', async () => {
    const { root } = await mounted();
    go(root).click();
    await pass(0);
    expect(go(root).textContent).toBe('pause');
    expect(said(root)).toBe('round 1 of 4 started');
    await pass(61_000);
    expect(time(root)).toBe('23:59');
    expect(said(root)).toBe('round 1 of 4 started');
    go(root).click();
    expect(go(root).textContent).toBe('resume');
    expect(said(root)).toBe('paused');
    await pass(10 * minute);
    expect(time(root)).toBe('23:59');
    expect(vi.getTimerCount()).toBe(0);
    go(root).click();
    await pass(0);
    expect(go(root).textContent).toBe('pause');
    expect(said(root)).toBe('round 1 of 4 started');
    await pass(1000);
    expect(time(root)).toBe('23:58');
  });

  it('counts a round, its break and the next round, and sends round and done', async () => {
    const { root, rounds, done } = await mounted({ minutes: '1', break: '1', rounds: '2' });
    go(root).click();
    await pass(minute);
    expect(rounds).toEqual([{ round: 1 }]);
    expect(said(root)).toBe('round 1 of 2 finished');
    expect(caption(root)).toBe('break');
    expect(time(root)).toBe('01:00');
    await pass(30_000);
    go(root).click();
    expect(go(root).textContent).toBe('resume');
    go(root).click();
    await pass(0);
    expect(go(root).textContent).toBe('pause');
    await pass(30_000);
    expect(caption(root)).toBe('round 2 of 2');
    expect(go(root).textContent).toBe('start focus');
    expect(time(root)).toBe('01:00');
    expect(done).not.toHaveBeenCalled();
    go(root).click();
    await pass(minute);
    expect(rounds).toEqual([{ round: 1 }, { round: 2 }]);
    expect(done).toHaveBeenCalledTimes(1);
    expect(caption(root)).toBe('done for now');
    expect(said(root)).toBe('done for now');
    expect(time(root)).toBe('00:00');
    expect(vi.getTimerCount()).toBe(0);
    // the button starts the session again.
    expect(go(root).textContent).toBe('start focus');
    go(root).click();
    await pass(0);
    expect(caption(root)).toBe('round 1 of 2');
    expect(go(root).textContent).toBe('pause');
  });

  it('goes to the next round when there is no break, and waits there', async () => {
    const { root } = await mounted({ minutes: '1', break: '0' });
    go(root).click();
    await pass(minute);
    expect(caption(root)).toBe('round 2 of 4');
    expect(go(root).textContent).toBe('start focus');
    expect(time(root)).toBe('01:00');
  });

  it('shows the right time after ten minutes hidden, and draws nothing meanwhile', async () => {
    const { root } = await mounted();
    go(root).click();
    await pass(0);
    hide(true);
    await pass(10 * minute);
    expect(time(root)).toBe('25:00');
    hide(false);
    await pass(0);
    expect(time(root)).toBe('15:00');
  });

  it('follows the phases that ended while a throttled tab kept its timers', async () => {
    const { root, rounds } = await mounted({ minutes: '1', break: '1' });
    go(root).click();
    await pass(0);
    hide(true);
    // the clock moves but no timer runs, as in a tab that the browser has frozen.
    vi.setSystemTime(start + 10 * minute);
    hide(false);
    await pass(0);
    expect(caption(root)).toBe('round 2 of 4');
    expect(rounds).toEqual([{ round: 1 }]);
  });

  it('draws nothing out of view and shows the right time when it comes back', async () => {
    const { root } = await mounted();
    go(root).click();
    await pass(0);
    NearObserver.say(false);
    await pass(5 * minute);
    expect(time(root)).toBe('25:00');
    expect(vi.getTimerCount()).toBe(1);
    NearObserver.say(true);
    await pass(0);
    expect(time(root)).toBe('20:00');
  });

  it('draws the seconds without an observer', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const { root } = await mounted();
    go(root).click();
    await pass(2000);
    expect(time(root)).toBe('24:58');
  });

  it('starts the session again when a number changes, and follows a word', async () => {
    const { element, root } = await mounted();
    go(root).click();
    await pass(1000);
    element.setAttribute('minutes', '600');
    await pass(0);
    expect(time(root)).toBe('600:00');
    expect(root.querySelector('.time')?.className).toBe('time long');
    expect(go(root).textContent).toBe('start focus');
    expect(said(root)).toBe('');
    element.setAttribute('rounds', '6');
    element.setAttribute('break', '10');
    await pass(0);
    expect(caption(root)).toBe('round 1 of 6');
  });

  it('changes every text by its word attribute', async () => {
    const { element, root } = await mounted({ minutes: '1', rounds: '1' });
    const words: Record<string, string> = {
      'top-label': 'T',
      'start-label': 'S',
      'pause-label': 'P',
      'resume-label': 'R',
      'round-text': 'r {n}/{total}',
      'started-text': 'go {n}',
      'paused-text': 'wait',
      'done-text': 'finis',
    };
    Object.entries(words).forEach(([name, value]) => element.setAttribute(name, value));
    await pass(0);
    expect(label(root)).toBe('T');
    expect(go(root).textContent).toBe('S');
    expect(go(root).title).toBe('S');
    expect(caption(root)).toBe('r 1/1');
    go(root).click();
    await pass(0);
    expect([go(root).textContent, said(root)]).toEqual(['P', 'go 1']);
    go(root).click();
    expect([go(root).textContent, said(root)]).toEqual(['R', 'wait']);
    go(root).click();
    await pass(minute);
    expect(said(root)).toBe('finis');
    expect(caption(root)).toBe('finis');
  });

  it('changes the break and the end of a round by their words', async () => {
    const { root } = await mounted({
      minutes: '1',
      'break-text': 'rest',
      'ended-text': 'end of {n}',
    });
    go(root).click();
    await pass(minute);
    expect(caption(root)).toBe('rest');
    expect(said(root)).toBe('end of 1');
  });

  it('keeps the end of a round when the clock is set back, and takes one that it jumped over', async () => {
    const { root, rounds } = await mounted({ minutes: '1' });
    go(root).click();
    await pass(1000);
    vi.setSystemTime(Date.now() - 20);
    await pass(2 * minute);
    expect(rounds).toEqual([{ round: 1 }]);
    await pass(5 * minute);
    go(root).click();
    await pass(0);
    // a machine that slept: the clock moved on and the timers kept their remaining time.
    vi.setSystemTime(Date.now() + 10 * minute);
    // the next second draws the time, and the end that it finds past is followed right after.
    await pass(2000);
    expect(rounds).toEqual([{ round: 1 }, { round: 2 }]);
    expect(caption(root)).toBe('round 3 of 4');
  });

  it('keeps the end of a round of a card that is not seen, whatever the clock does', async () => {
    const { root, rounds } = await mounted({ minutes: '1' });
    go(root).click();
    NearObserver.say(false);
    await pass(1000);
    vi.setSystemTime(Date.now() - 20);
    await pass(minute);
    expect(rounds).toEqual([{ round: 1 }]);
  });

  it('sleeps through a clock that was set back by a month, and leaves no timer behind', async () => {
    const { element, root } = await mounted({ minutes: '1' });
    go(root).click();
    NearObserver.say(false);
    await pass(1000);
    vi.setSystemTime(Date.now() - 30 * 24 * 60 * minute);
    await pass(minute);
    const armed = vi.spyOn(globalThis, 'setTimeout');
    await pass(1000);
    expect(armed).not.toHaveBeenCalled();
    element.remove();
    await pass(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('leaves no timer when it is removed right after the tab comes back past an end', async () => {
    const { element, root } = await mounted({ minutes: '1' });
    go(root).click();
    hide(true);
    vi.setSystemTime(Date.now() + 2 * minute);
    hide(false);
    element.remove();
    await pass(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('only shows what follows when it is pressed at the very end of a round', async () => {
    const { root, done } = await mounted({ minutes: '1', rounds: '1' });
    go(root).click();
    await pass(0);
    vi.setSystemTime(start + minute);
    go(root).click();
    expect(done).toHaveBeenCalledTimes(1);
    expect(caption(root)).toBe('done for now');
  });

  it('tells a resumed break and the turn that follows it', async () => {
    const { root } = await mounted({ minutes: '1', break: '1' });
    go(root).click();
    await pass(minute);
    go(root).click();
    go(root).click();
    await pass(0);
    expect(said(root)).toBe('break');
    await pass(2 * minute);
    expect(said(root)).toBe('round 2 of 4');
  });

  it('reads the custom properties that it documents', async () => {
    const { root } = await mounted();
    const css = [...(root.adoptedStyleSheets[0]?.cssRules ?? [])]
      .map((rule) => rule.cssText)
      .join('');
    ['bg', 'fg', 'accent', 'on-accent', 'font', 'display', 'radius', 'shadow'].forEach((name) =>
      expect(css, name).toContain(`var(--w-${name}`),
    );
    // the simulated CSSOM drops a shorthand with nested variables, so the focus ring is read in the source.
    const source = readFileSync(
      resolve(import.meta.dirname, '../../src/widgets/pomodoroTimer.ts'),
      'utf8',
    );
    expect(source).toContain('outline: 3px solid var(--w-focus');
  });

  it('keeps to its template state with wild attributes, and stops everything when it leaves', async () => {
    const { element, root } = await mounted({
      minutes: '<b>x</b>',
      break: '[1]',
      rounds: '',
    });
    expect(time(root)).toBe('25:00');
    go(root).click();
    await pass(0);
    element.remove();
    await pass(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});
