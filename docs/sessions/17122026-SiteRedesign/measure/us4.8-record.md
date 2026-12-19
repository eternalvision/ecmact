# US4.8 record: the gallery complete, the bundle measured

Measured on 2026-12-19, Node v22.21.1 (macOS, Apple M5), `npm run size` on `origin/main` (`8fb5386`, an exported copy) and on this branch (`redesign` `e80a241` plus the story), in one session. Written on Sonnet 5.5.

| script                                                               | main min / gzip / brotli | branch min / gzip / brotli |
| -------------------------------------------------------------------- | ------------------------ | -------------------------- |
| a counter widget                                                     | 10.82 / 4.54 / 4.09      | 10.82 / 4.54 / 4.09        |
| the widget of the starter template                                   | 13.36 / 5.46 / 4.89      | 13.36 / 5.46 / 4.89        |
| the eight widgets (main) / the one bundle of the 22 widgets (branch) | 70.54 / 23.41 / 20.87    | 178.64 / 52.59 / 44.32     |
| the whole library                                                    | 44.85 / 17.28 / 15.68    | 44.85 / 17.28 / 15.68      |
| a router app                                                         | 24.56 / 9.72 / 8.80      | 24.56 / 9.72 / 8.80        |
| conditions                                                           | 8.52 / 3.63 / 3.28       | 8.52 / 3.63 / 3.28         |
| a virtual list                                                       | 10.08 / 4.29 / 3.88      | 10.08 / 4.29 / 3.88        |

The shipped file, `vite build --config vite.widgets.config.ts`: `ecmact-widgets.js` 182.92 kB, 54.17 kB gzip (the library alias and the site config differ a little from the size script). The limit of D115 is 80 kB gzip: held.

Fonts, beside the bundle and not counted: 56 woff2 files in `packages/site/widget-public/fonts/`, 1,396,456 bytes (1363.7 kB): latin 1233.9 kB, cyrillic the rest. A page loads only the files of the families its widgets use.

## Browser check (`build/us4.8.mjs`, Chromium, built site)

- Sideways scroll at 1280 and 360 px, both themes: none on the gallery and on the seven host pages (32 measures, all 0).
- Requests of `/widgets` and of the seven pages: `localhost`, `api.exchange.coinbase.com`, `public.api.bsky.app`, `cdn.bsky.app`; nothing else.
- Under a policy that forbids the four origins (`default-src 'self'`, `connect-src 'self'`, `img-src 'self' data:`, `frame-src 'self'`, `media-src 'self'`): `market-chart`, `sky-feed` and `film-strip` show their sample and "Live data is unavailable" with Try again; `now-playing` shows "Player from Spotify" and its "Not playing" panel (D121); the other widgets of the pages render; no request leaves the site.
- Captures: `captures/us4.8/` (gallery top, the reference of `sky-feed`, the seven host pages, the policy pages), light and dark, 1280 and 360.
