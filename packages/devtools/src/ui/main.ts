import { atTop } from '@dev/shared/top';
import { startOverlay } from '@dev/ui/host';

atTop(
  () =>
    void startOverlay(
      window,
      import.meta.url,
      (address) => import(/* @vite-ignore */ address) as Promise<unknown>,
    ),
);
