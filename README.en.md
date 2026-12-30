<p align="center">
  <img src="icon.svg" width="88" height="88" alt="TaskPulse icon" />
</p>

<h1 align="center">TaskPulse</h1>
<p align="center"><strong>Every task leaves a trace.</strong><br/>Fold todos, reasoning, tool calls and live output into one task cockpit above the composer and a floating bottom progress capsule — while the native duplicate trace is tucked away.</p>

<p align="center">
  <a href="README.md">简体中文</a> · <a href="docs/demo.html">Offline interactive demo</a> · <a href="https://github.com/hexiaotan/dsh-task-pulse">GitHub</a>
</p>

![TaskPulse — running state with todos, automatic process timeline and bottom capsule](docs/preview.png)

<p align="center"><sub>v0.2.0 gallery render from the real controller, components and stylesheet, 1440×1000.</sub></p>

<p align="center"><img src="docs/preview-dark.png" width="880" alt="TaskPulse dark running state" /></p>

## What it solves

Long agent runs usually show a spinner that only says “thinking” while a wall of “Thinking… / Updating todo list… / Running command…” rows scrolls past. TaskPulse turns that same live data into one coherent view:

- **Task cockpit** replacing the native `todo` seat at `conversation.input.dock`: overall progress, focused task, per-item status, elapsed time and total clock.
- **Automatic process timeline** inside the same card: reasoning, tool calls and replies appear live. Tool rows show the tool name, raw arguments and current status; completed rows keep result, error and duration and can be expanded or collapsed individually.
- **Bottom progress capsule** that keeps `Running · n/N · 00:00` visible when the card is collapsed or scrolled away. Click to expand again.
- **Visible before work begins**: a short preparing card and capsule appear on submission, then switch seamlessly to real data.

## Features

- **Lights up automatically on every task** — no extra interaction required. Covers preparing, running, waiting for confirmation, done, partially complete and error.
- **Todos + automatic process in one place** — todos come from the `todo_write` projection; reasoning, tools and outputs come from the host projection `taskPulseProcess` (`sessionProjections.register`). Both update live without extra model calls.
- **Native duplicate rows hidden** — replaces the native todo dock via its public slot; a narrow, reversible style hides native `call:` tool rows and `data-variant="think"` reasoning rows while keeping your prompts, final answers, usage and timestamps. Disabling or uninstalling removes the filter and restores the native transcript immediately.
- **Real timings** — active step and run clock tick every second; durations come from recorded `startedAt / endedAt` values and show `—` when unavailable.
- **Inspectable process details** — expand any row for raw reasoning, tool arguments, result or error. Running tools show a spinner and live elapsed time.
- **Bilingual, accessible, light/dark** — follows host locale, exposes `progressbar` / `aria-live`, keyboard controls and honours `prefers-reduced-motion`; theming uses real `light-dark()` tokens.
- **Quiet by design** — zero network requests, telemetry, background polling threads, extra model calls or additional tool injections.

## Install

### From the release tarball (recommended today)

Download `dsh-taskpulse-0.2.0.tgz` from [GitHub Releases](https://github.com/hexiaotan/dsh-task-pulse/releases), choose it through DSH's local plugin install entry, restart DSH and enable **TaskPulse**.

> **Package name:** `dsh-task-pulse` on npm belongs to another author's sidebar plugin. This project publishes as **`dsh-taskpulse`**; the GitHub repository remains `hexiaotan/dsh-task-pulse`. Marketplace metadata is in [`market/listing.json`](market/listing.json); publishing steps are in [`docs/market-submission.md`](docs/market-submission.md).

### Requirements

| Item | Requirement |
| --- | --- |
| DSH | `>=0.3.0-rc.5 <0.4.0` (verified on 0.3.0-rc.5) |
| Build | Node.js ≥ 20, npm |
| Runtime dependencies | None beyond the host (zod is bundled into the host entry; React 18/19 is provided by the host) |

## Quick start

1. Install, enable and restart DSH. Open a conversation: TaskPulse replaces the native todo panel above the composer.
2. Ask the agent for a multi-step task, e.g. “create 3 todos and complete them one by one; during step 2 print three lines in the terminal and wait 3 seconds”.
3. The preparing card appears on submit; once todos and steps arrive the card updates live with progress, step durations and the same reasoning/tool process DSH records.
4. Native “Thinking / Updating todo list / Running command” rows disappear from the transcript; only your messages, final reply, usage and timestamp stay. Expand rows inside TaskPulse whenever you want the raw details.
5. After completion the card lingers briefly and the bottom capsule keeps the final state and duration. Hide the capsule with `···` or dismiss this run from the card; the next task lights it up again automatically.

> **Do not uninstall DSH's built-in `todo_write` tool.** It remains the data source for the checklist. TaskPulse replaces the native UI and hides duplicate rows only; disabling the plugin restores the native view. No DSH core files are modified.

## Offline preview

Open [`docs/demo.html`](docs/demo.html) — one self-contained, network-free file. Switch between preparing, running, waiting, done and partial states from the top-right. Sample data uses the real projection field shapes, controller, components and stylesheet.

## Verified in a real host (v0.2.0)

- **Automated:** `npx tsc --noEmit` passes; `npm test` passes **70 / 70** tests across 6 files (projection folding, controller, UI, bundle contract, native filter).
- **Real host:** the final `dsh-taskpulse-0.2.0.tgz` was installed into a fresh isolated profile `pulse-smoke3` on DSH `0.3.0-rc.5` web host and driven by real model conversations, without changing dependencies of the daily profile.
- **Live process:** one run completed in 28 s: the card first showed a generic running state with a reasoning row; todos moved `0/3 → 1/3 → 2/3 → 3/3`; the active `pwsh` row auto-expanded raw arguments and “waiting for result…”, then recorded result and duration; final `Task complete 3/3 00:27` with 22 process steps.
- **Native filter:** on a refreshed real session the DOM contained 14 native reasoning blocks and 16 native tool call rows; visible counts after filtering were **0**. User prompts, final replies, usage and timestamps stayed visible; console reported zero errors.
- **Another real run after filtering:** completed in 23 s, `3/3 00:22`, process header “Recorded” with 22 steps available by scrolling/expanding; native rows stayed hidden and the TaskPulse card and capsule appeared normally.
- **Final packaged build re-check:** after repacking (`zod/mini`, minified bundles, palette-optimized previews; about 331 KB packed), a run in `pulse-smoke3` finished in 19 s at `3/3 00:19` with 22 recorded steps and zero console errors (verification record §6.1).

Full evidence and reproduction commands are in [`docs/verification.md`](docs/verification.md) (Chinese).

## Development

```bash
npm install
npm run build          # lib/index.js (host projection) + lib/client.js (browser bundle)
npm run typecheck
npm test               # build, then 6 files / 70 tests
npm run build:preview  # regenerate docs/demo.html
npm run listing:build  # regenerate market/listing.json
npm run pack:check     # release guard: exports, metadata, tarball contents and size
npm pack               # dsh-taskpulse-0.2.0.tgz
```

Regenerate the gallery screenshots with Playwright (Chrome, 1440×1000) from `docs/demo.html?state=running`; the two commands are in the Chinese README. `screenshots.json` lists `docs/preview.png`.

## Layout

```text
src/index.ts              Host entry: registers the taskPulseProcess session projection (Zod schema + fold)
src/client/index.ts       apply(): installs native feed filter, replaces the todo dock slot
src/client/filter.ts      Reversible CSS filter + disposer for native reasoning/tool rows
src/client/TaskPulse.tsx  PulseSurface, cockpit, process timeline, capsule, keyboard and ARIA
src/client/model.ts       Pure derivation: todo/session/process projections → phases, focus, timings, steps
src/client/controller.ts  PulseController: ticker, subscriptions, local persisted UI state
src/client/storage.ts     Failure-tolerant localStorage / sessionStorage helpers
src/client/styles.ts      CSS: light-dark(), reduced motion, responsive layout, process rows
src/client/locale.ts      zh / en copy
src/client/preview.tsx    Offline demo shell only, not part of the client bundle
scripts/                  build, preview, listing generator, release guard
tests/                    model, projection, controller, UI, filter and bundle tests
market/listing.json       Format-1 marketplace entry
market/description.md     Marketplace detail copy
docs/market-submission.md Publishing and indexing steps
docs/verification.md      Real-host smoke evidence and reproduction (Chinese)
```

## Privacy and permissions

| Access | Purpose |
| --- | --- |
| Session events already recorded by the host (reasoning, tool calls, output, replies) | Fold the current turn's automatic process in memory; no extra recording, no files written |
| DSH client todo, session, status and process projections already loaded in the page | Render cockpit, process timeline and capsule |
| `localStorage` | Remember collapsed/dismissed card per session and capsule visibility |
| `sessionStorage` | Tab-scoped 24-hour run anchor to restore overall clock after refresh in the same tab |
| Network / filesystem / subprocess / credentials | **Not accessed** |
| Model calls / additional tools | **None** |

Reasoning text and tool arguments are shown in the TaskPulse card, matching information DSH itself records and displays. Text lives only in host/client memory; no upload, telemetry or external assets. The offline demo also performs no network requests.

## Known boundaries

- **Native filtering relies on host DOM markers:** currently `data-chat-anchor-key^="call:"` and `data-variant="think"`. If a future DSH major version renames them, native duplicate rows may return while TaskPulse keeps working; update `src/client/filter.ts`. The filter owns a single style element and is removed on disable/uninstall.
- **Process covers the current turn:** the host projection records reasoning, tools, errors and final reply from start to finish and resets on a new turn; earlier turns remain available through DSH's own trajectory/session records. A pure Q&A turn with none of these events only shows the generic running card briefly.
- **Process list is scrollable:** the timeline has a bounded height; all rows for the turn are kept and can be scrolled or expanded, with the newest area auto-scrolled into view while running.
- **Timing source:** the projection stores real `startedAt / endedAt`; rows without timestamps show `—`. Overall clock can resume after a same-tab refresh from the session anchor for up to 24 hours.
- **Read-only:** TaskPulse never edits todos, executes tools or changes model behaviour; it only presents host-provided state.
- Styling uses modern `light-dark()`; very old browsers may only receive the light theme.

## Contributing

Issues and PRs are welcome. Include DSH version, theme, a minimal task sequence and `npm test` results, plus any other plugin that alters the conversation view. Add `tests/projection.test.ts` for projection changes, `tests/ui.test.tsx` for UI changes and `tests/filter.test.ts` / `tests/bundle.test.ts` for native filtering. Before submitting:

```bash
npm run typecheck && npm test && npm run pack:check
```

## License

[MIT](LICENSE) © hexiaotan
