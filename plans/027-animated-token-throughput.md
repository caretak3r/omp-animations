# Plan 027: Add animated token throughput to the Audit Box

## Status

- Status: DONE — implemented and verified, uncommitted.
- Baseline: `907c99a`, 2026-11-18.
- Bead: `omp-animations-djw`.
- Priority: P2. Effort: M. Risk: MED. Dependencies: none.
- Companion: `/Users/rohit/Documents/omp-animations/plans/028-session-local-services.md` integrates after this plan.
- Automated gate: `bun run fix && bun run check && bun test` — 1,329 pass, zero failures, 10,624 assertions across 54 files.
- Live full motion: `/Users/rohit/Documents/omp-animations/.frames/run-2026-11-19T04-06-40-697Z-YHqQVC` — 51 frames, zero lint violations; changing graph and `~tok/s`, then `avg 110 tok/s` matching the host's `110.2/s`.
- Live off: `/Users/rohit/Documents/omp-animations/.frames/run-2026-11-19T04-09-36-831Z-gEfcQa` — 98 frames, zero violations; historical-sample labels, idle dots and no bold activity pulse.
- Live tools: `/Users/rohit/Documents/omp-animations/.frames/run-2026-11-19T04-12-27-466Z-jSe291` — 16 frames, zero violations; idle `avg 40 tok/s` while `sleep 4` runs, then `avg 7 tok/s` for the next response.
- Independent review reported no findings. `omp-animations-djw` is closed. Main OMP needs a restart to load the linked source.

## Goal and boundaries

Show a bounded live sparkline and an explicitly estimated output rate inside the existing Audit Box.
After the response ends, show its provider-reported average when valid usage and duration exist.
Keep real values separate from decorative motion. Do not animate invented throughput or ease the number toward a target.

Plan 007 deliberately removed duplicate standalone token displays. This request deliberately adds throughput inside the current box.
Do not restore the old widgets, add dependencies, construct another tokenizer, or change omp core.
Keep the five core rows unchanged. Use one default-on optional signal, `tokenThroughput`.
Do not add a second widget, clock, or per-effect timer.

## Current state and reusable code

| Source | Verified fact |
|---|---|
| `/Users/rohit/Documents/omp-animations/src/registrar.ts:542-543` | Subscribes to message start/end, not streaming updates. |
| `/Users/rohit/Documents/omp-animations/src/animations-box/controller.ts:517-550` | Reads final assistant usage, duration and TTFT. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/extensibility/extensions/types.ts:767-771` | `MessageUpdateEvent` exposes `assistantMessageEvent`. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/session/agent-session.ts:3208-3224,4326-4332` | Host rate handling consumes text, thinking and tool-call deltas. Extensions receive streaming updates. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/utils/token-rate.ts:48-72` | `calculateTokensPerSecond` calculates the final average and rejects invalid data or durations below 100ms. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/extensibility/extensions/types.ts:428-521` | Extension context exposes neither the initialized native token meter nor its tokenizer. |
| `/Users/rohit/Documents/omp-animations/src/signal-extras/state.ts:98-108` | Existing estimate uses characters divided by four. Rounding each delta separately would overcount. |
| `/Users/rohit/Documents/omp-animations/src/render-sparkline.ts:66-88` | Pure braille renderer encodes two samples per cell and guards a zero scale. |
| `/Users/rohit/Documents/omp-animations/src/animations-box/status-line.ts:40-83,102-107` | Existing spans support `flash`, `neverTruncate`, priorities and an activity pulse. Reuse these controls. |
| `/Users/rohit/Documents/omp-animations/src/signal-extras/segments.ts:18-61,595-623` | Optional signal order and sample construction already exist. |
| `/Users/rohit/Documents/omp-animations/src/kit/animation-host.ts:14-27,109-125` | One scheduler supplies wall-clock time. Effective motion tier and decorative time already exist. |
| `/Users/rohit/Documents/omp-animations/src/animations-box/widget.ts:370-416` | Readable/detailed modes show optional rows. Simple mode can drop optional segments to fit. |

Route host imports through `/Users/rohit/Documents/omp-animations/src/host/types.ts` and `/Users/rohit/Documents/omp-animations/src/host/runtime.ts`.
Match the controller-owned state pattern used by `ProviderHealthState`. Keep state and rendering pure outside controller event adapters.

## Numerical contract

The live number estimates locally received visible output, not billed tokens or instantaneous model decoding speed.
Count `text_delta`, `thinking_delta`, and `toolcall_delta` string lengths once. Ignore other event variants.
Never rescan the accumulated message on each update. Never count events as tokens.

Use these named constants:

| Constant | Value |
|---|---|
| Characters per estimated token | 4 |
| Bucket duration | 250ms |
| Rate window | 2,000ms |
| History | 16 buckets, rendered in 8 cells |
| Minimum evidence | One completed bucket and 8 estimated tokens in the rate window |
| Fresh-output interval | 2,000ms since the latest nonempty delta |

For each response, retain cumulative character count and its previous cumulative `floor(chars / 4)`.
Assign the difference between cumulative estimates to the current bucket. Preserve the remainder across deltas.
Thus 100 one-character deltas yield 25 estimated tokens, not 100.

Anchor buckets at the first nonempty delta. Use half-open intervals.
The live rate uses only completed buckets within the trailing 2,000ms.
Divide their estimated token sum by their represented elapsed time. Include empty completed buckets in that time.
Before the evidence threshold, show activity without a numeric rate. Do not display a fake zero.
The graph uses completed bucket rates, padded on the left to 16 samples. Its scale is the maximum retained rate.
Missing historical samples are blanks, not invented pre-request measurements.

A backward clock step invalidates the live window. Clear its buckets and counters, then establish a new anchor.
Do not subtract future timestamps, fold new output into future buckets, or assert monotonic time.
A long forward gap discards expired history without a loop proportional to elapsed wall time.

At assistant message end, reuse `calculateTokensPerSecond([message], false)` through the host runtime adapter.
This average uses provider output tokens over the whole reported response duration, including any first-token wait.
Render it as `avg N tok/s`, not as a live rate. No valid duration or output means no average.
Reject error responses as successful averages. An aborted response with valid provider usage can show an explicitly labelled partial average.
Never carry a previous response's average into the current response.

## Lifecycle and motion

Assistant start clears response state. The row remains absent until a counted delta or a valid final average exists.
Only events for the current assistant response can update it. Non-assistant events must not change the rate.
Message end stops live activity. Agent end, abort and session switch also clear transient activity.
Session switch clears the entire state. Disposal must leave no subscriptions or timers.

Readable/detailed output uses label `tokens`, an 8-cell graph, and `~N tok/s` while sufficient fresh output exists.
After silence exceeds 2,000ms, remove the live number and activity marker. Retain a dim history or a valid labelled average.
Freeze the history at completion or the silence cutoff. Do not scroll empty buckets forever after output stops.
During tool execution, do not keep the streaming pulse active.

Reuse `/Users/rohit/Documents/omp-animations/src/render-sparkline.ts` for Unicode.
For ASCII, map each sample pair to one narrow character using the maximum of its two heights, from 0 through 4.
Keep graph width fixed. Give the graph `neverTruncate: true` and `flash: false`.
Preserve the numeric label when the graph does not fit.

The graph advances when real completed samples change. Reuse the existing activity pulse during fresh output.
This gives continuous motion at `full` and data-driven graph movement at `subtle`, without a second animation system.
Do not borrow the model-chip pressure exception. Respect the effective tier and reduced-motion policy.
At `off` or under reduced motion, use a static presentation. Data can still update on events.

Off-tier silence has no animation tick. Do not leave a claim of current activity that requires a future tick to expire.
Label an event-updated estimate `sample ~N tok/s` in this mode, with no live dot or pulse.
The label means the last observed sample. At the next event or render, derive freshness from the shared clock.
This avoids adding a timer merely to animate or expire the number.

Place the optional signal after `ttftSplit`. In simple mode it follows existing width priorities and can disappear at narrow widths.
Do not promise visibility in every simple-mode frame. Default readable mode retains its own row.

## Implementation phases

Before each phase, re-read its source. Compare it with baseline `907c99a` and adapt only to confirmed changes.
Do not refactor large controller files. If structural cleanup becomes necessary, obtain a separate scoped decision.
Use at most five files per implementation batch. Run the named tests and type check after each batch.

### A — Pure state and numerical tests

Create `/Users/rohit/Documents/omp-animations/src/signal-extras/token-throughput.ts` and `/Users/rohit/Documents/omp-animations/test/token-throughput.test.ts`.
Implement bounded state and a readonly snapshot. Accept timestamps as inputs.
Keep host subscriptions, terminal rendering and the host average helper out of the pure state class.

Verify: `bun test /Users/rohit/Documents/omp-animations/test/token-throughput.test.ts` and `bun run check` from the repository root must pass.

### B — Host adaptation and controller lifecycle

Change these five files:

- `/Users/rohit/Documents/omp-animations/src/host/types.ts` — re-export `MessageUpdateEvent`.
- `/Users/rohit/Documents/omp-animations/src/host/runtime.ts` — re-export the pure final-average helper.
- `/Users/rohit/Documents/omp-animations/src/registrar.ts` — add one streaming subscription beside message start/end.
- `/Users/rohit/Documents/omp-animations/src/animations-box/controller.ts` — own state, adapt events and reset lifecycle.
- `/Users/rohit/Documents/omp-animations/test/animations-box-controller.test.ts` — cover message filtering, response boundaries, abort and session reset.

Request a paint after a relevant delta. Do not refresh the terminal title or process unrelated telemetry on every delta.
Retain the existing fan-out order. Do not use context-window growth as an output-token counter.

Verify: `bun test /Users/rohit/Documents/omp-animations/test/animations-box-controller.test.ts /Users/rohit/Documents/omp-animations/test/registrar.test.ts` and `bun run check` must pass.

### C — Optional row, settings and rendering tests

Change these five files:

- `/Users/rohit/Documents/omp-animations/src/signal-extras/settings.ts` — add the default-on `tokenThroughput` ID.
- `/Users/rohit/Documents/omp-animations/src/signal-extras/segments.ts` — consume the controller snapshot and motion capabilities through the existing builder.
- `/Users/rohit/Documents/omp-animations/package.json` — add the flat setting and `OMP_ANIMATIONS_TOKEN_THROUGHPUT` fallback.
- `/Users/rohit/Documents/omp-animations/test/signal-extras.test.ts` — cover enablement, numeric labels, graph, silence and ASCII.
- `/Users/rohit/Documents/omp-animations/test/animations-box-widget.test.ts` — cover all detail modes and widths 45, 69 and 120.

Use existing `PhraseSpan` controls. Do not insert precolored strings into plain spans or create another state store.
Thread the effective motion capability through the existing build seam. Do not read a second clock.
The row must remain absent in old fixtures that supply no throughput evidence.

Verify the two named test files and `bun run check`. Investigate unexpected golden changes instead of accepting them automatically.

### D — Documentation and final verification

Change `/Users/rohit/Documents/omp-animations/AGENTS.md`, `/Users/rohit/Documents/omp-animations/README.md`, `/Users/rohit/Documents/omp-animations/CHANGELOG.md`, and `/Users/rohit/Documents/omp-animations/plans/README.md`.
Use the protected-file workflow before editing the agent contract.
Document estimate versus average, output categories, motion tiers, and simple-mode degradation.
Correct the README's separate-sidecar claim at line 82. Its same-box statement at line 117 is the current contract.
Correct the host-17 requirement at line 163 to match the package's supported host-18 major. Do not invent v17 compatibility.
Write the changelog entry only when implementation lands.

## Behavioral acceptance

- 100 one-character deltas produce 25 estimated tokens.
- Four characters every 10ms from time 0 through 1,990ms produce 100 tok/s at the 2,000ms boundary.
- A chunk at a bucket boundary belongs to the next bucket. Count it once within each applicable rolling window.
- Insufficient evidence produces no numeric rate. Empty deltas do not extend freshness.
- Silence removes the live number and pulse after the fresh-output interval in animated modes.
- Provider output 500 with duration 2,000ms produces `avg 250 tok/s`. Invalid, zero or sub-100ms durations produce no average.
- New-response, error, abort and session-switch paths cannot display an unrelated old average.
- Backward time resets the live window. A long forward gap does not retain old throughput.
- State retains at most 16 buckets. Chunk partitioning does not change the cumulative estimate.
- Unicode and ASCII graphs keep the same width. Numeric labels survive graph removal.
- Full, subtle, reduced-motion and off behavior preserve the same facts. Off uses a historical sample label, not a false live claim.
- No pre-signal row, duplicate widget, new effect timer, or title refresh per delta exists.

## Final verification

The audit baseline ran `bun run check && bun test`: 1,297 pass, zero failures. Do not fabricate a future test total.
From `/Users/rohit/Documents/omp-animations`, run:

```bash
bun run fix && bun run check && bun test
./scripts/sandbox-omp.sh prepare
./scripts/sandbox-omp.sh start
readlink /tmp/omp-anim-sandbox/home/.omp/plugins/node_modules/@oh-my-pi/animations
bun run probe -- --session omp-anim-sandbox --interval 2 --duration 30
bun run probe:lint
```

If the sandbox already runs, restart only its omp process before the scenario.
Require HOME `/tmp/omp-anim-sandbox/home` and cwd `/tmp/omp-anim-sandbox/project`.
The plugin link must resolve to the current worktree.

Request a sufficiently long response in the sandbox. Capture several frames during output, silence, tool work and completion.
Require a changing data-backed graph, an estimated live label, a final average when supplied, and no idle pulse.
Repeat in `off` mode. Require a static historical-sample label with event-driven updates.
Inspect colored frames as well as text captures. Frame lint alone cannot prove motion or color behavior.
Require zero lint/type errors, zero failing tests, and zero frame-lint violations.

## STOP and delivery

Stop if streaming events or the final-average helper differ from the installed contract.
Stop if this design needs a second clock, a new dependency, a core-row change, or host edits.
Investigate failing assertions rather than weakening the numerical contract or repinning broken frames.
Before delivery, update the plan index and reconcile `omp-animations-djw` to implemented reality.
Do not close the feature bead after planning alone. Do not commit or push without separate authorization.
