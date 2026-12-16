import { tags } from 'ecmact';
import { Counter } from '../components/counter';

const { code, h1, p, section } = tags;

/**
 * The home page: a heading, a hint about where to start and the counter.
 *
 * @returns The page.
 */
export const Home = () =>
  section(
    { class: 'grid gap-4' },
    h1(
      { class: 'text-[clamp(1.8rem,5.5vw,2.6rem)] leading-[1.05] font-bold tracking-[-0.05em]' },
      'Your app is running.',
    ),
    p('Edit ', code('src/pages/home.ts'), ' and save to see your changes.'),
    p('The counter below is a signal and one text that follows it.'),
    p(Counter()),
  );
