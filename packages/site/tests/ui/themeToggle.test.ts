import { afterEach, describe, expect, it } from 'vitest';
import { themeStore } from '@site/app/theme';
import { ThemeToggle } from '@site/ui/themeToggle';
import { resetLocale, useLocale } from '@tests/helpers';

afterEach(() => {
  themeStore.setState({ mode: 'system' });
  document.body.replaceChildren();
});

describe('ThemeToggle', () => {
  it('is an icon button with a drawing for each of the three states', () => {
    const button = ThemeToggle();
    document.body.append(button);
    expect(button.tagName).toBe('BUTTON');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.classList.contains('icon-btn')).toBe(true);
    expect(button.textContent).toBe('');
    const icons = [...button.querySelectorAll('svg')];
    expect(icons.map((icon) => icon.getAttribute('class'))).toEqual([
      'icon-system',
      'icon-light',
      'icon-dark',
    ]);
    icons.forEach((icon) => expect(icon.getAttribute('aria-hidden')).toBe('true'));
  });

  it('names what it changes and the current state, and cycles on click', () => {
    const button = ThemeToggle();
    document.body.append(button);
    expect(button.dataset.mode).toBe('system');
    expect(button.getAttribute('aria-label')).toBe('Change the color theme: Auto');
    button.click();
    expect(button.dataset.mode).toBe('light');
    expect(button.getAttribute('aria-label')).toBe('Change the color theme: Light');
    button.click();
    expect(button.dataset.mode).toBe('dark');
    expect(button.getAttribute('aria-label')).toBe('Change the color theme: Dark');
    button.click();
    expect(button.dataset.mode).toBe('system');
  });

  it('follows a change made elsewhere', () => {
    const button = ThemeToggle();
    document.body.append(button);
    themeStore.setState({ mode: 'dark' });
    expect(button.dataset.mode).toBe('dark');
  });
});

describe('ThemeToggle in Russian', () => {
  it('names the states in Russian', async () => {
    await useLocale('ru');
    const button = ThemeToggle();
    document.body.append(button);
    expect(button.getAttribute('aria-label')).toBe('Сменить цветовую тему: Авто');
    button.click();
    expect(button.getAttribute('aria-label')).toBe('Сменить цветовую тему: Светлая');
    button.click();
    expect(button.getAttribute('aria-label')).toBe('Сменить цветовую тему: Тёмная');
    await resetLocale();
  });
});
