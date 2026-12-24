# US2.7 record: before-after and audio-clip (2026-12-24)

Model: Sonnet 5.6; review: `sdd-reviewer` on claude-opus-5-6. Node 22.21.1, darwin arm64. Branch `feature/256-before-after-audio-clip`.

## Departures and decisions

D236 holds them: the clip copied to the site, the rename of `role` to `job`, the template of the board, "–:––" before the first press, the extra words, the events of a failed and of a paused clip.

- The requests of the clip are checked by `controls.mjs --target media`, not by `requests.mjs`: none before a press, one load after it (WebKit asks for `bytes=0-1` first).
- Real touch is emulated by Chromium only, so AC-05 and AC-07 have touch evidence in Chromium alone; Firefox and WebKit have the mouse and the keys.

## Acceptance criteria

| AC    | How it was verified                                                                                                                                                                                           |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC-01 | `beforeAfter.test.ts`; `controls.mjs --target media`: keys, spoken value, `change`, the focus mark, a drag past the edge, host pictures in both slots, a right-to-left page. `captures/us2.7/pictures-*.png`. |
| AC-02 | `audioClip.test.ts`; `controls.mjs`: two arrows light two bars, a press in the middle lights sixteen, `play`, `pause`, `ended` in that order, the length "0:02".                                              |
| AC-03 | `audioClip.test.ts` (no `src`, `preload="none"`, no `controls`, refused addresses); `controls.mjs`: no request before a press.                                                                                |
| AC-04 | `audioClip.test.ts` for each refusal; `controls.mjs`: a missing file says "clip unavailable" and a second press asks again.                                                                                   |
| AC-05 | `controls.mjs`: splits -5, 140 and a word give 10, 90, 50; a removed element is paused and has no `src`. `audioClip.test.ts`: 200 peaks, numbers over 1, text.                                                |
| AC-06 | The copy on the site (CC0-1.0, owner 2026-12-24), `galleryClip()` in `paths.test.ts`; the row names no origin. The gallery instance itself comes with US6.2.                                                  |
| AC-07 | `deck.mjs --only media`: drags by mouse (three engines) and touch (Chromium) at 100% and 60% move the value, hold no card, pan nothing, no bob; keys move no card. `press.mjs`: the body picks the card up.   |

## Session checks (Chromium, Firefox, WebKit)

| Check                                | Result                                                                                                                                                                  |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `controls.mjs --target media` (new)  | 0 problems.                                                                                                                                                             |
| `deck.mjs`                           | One finding, a long task in the Chromium trace of the entrance (60 to 152 ms by run; 76 ms in the record before this story). The branch changes no source of the stage. |
| `press.mjs`                          | 0 problems.                                                                                                                                                             |
| `contrast.mjs --target set`          | 135 checked, 0 under the limit; no board pair relaxed.                                                                                                                  |
| `clip.mjs --target set`              | 0 cut texts and 0 overlaps in 220 cases in each engine, with the states after a press on the clip and after a lost clip.                                                |
| `hostile.mjs`                        | 0 problems.                                                                                                                                                             |
| `requests.mjs --target set --scroll` | 26 requests per engine, all local or fixtures.                                                                                                                          |

Board comparisons: `captures/us2.7/board-vs-widget-{before-after,before-after-moved,audio-clip}.png` at 260 px; the differences left are antialias edges. The instance with the clip: `captures/us2.7/clip-{unread,paused}-*.png`.

The scripts make no sound (`launchSilent` in `lib.mjs`): Chromium `--mute-audio`, Firefox `media.volume_scale` 0.0, WebKit mutes a media element of the test page just before it plays. The widget is unchanged.

## Review

No critical, 5 important, 7 minor; all taken. Fixed: lint errors; the arrows of the divider on a right-to-left page; no `pause` for a clip that failed while it sounded; `ended` for a paused clip sought to its end; a cancelled drag came back to the bar, not the time; a second finger replaced the drag; the spoken end differed from the length; a retry started from zero; a retry test that passed without the code; a misplaced comment; this record and D236. A second pass over the fixes found all twelve closed and two minor faults, both fixed with a test: a `pause` listener that set a new `src` got the failed line, and a clip under half a second had no spoken time.

## Not verified

- No screen reader pass, no device, no real touch outside Chromium, forced colours.
- The sound itself was not listened to; the checks read the media events.
- The CC0-1.0 licence is that of the repository; the file has no licence text of its own.
