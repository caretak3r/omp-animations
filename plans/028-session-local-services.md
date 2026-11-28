# Plan 028: Show localhost services owned by the current session

## Status

- Status: PLANNED. Capability investigation first. Product implementation is not authorized by this document alone.
- Baseline: `907c99a`, 2026-11-18.
- Bead: `omp-animations-08w`.
- Priority: P2. Effort: L, subject to the capability result. Risk: MED.
- Dependency: discovery is independent. Integrate after `/Users/rohit/Documents/omp-animations/plans/027-animated-token-throughput.md` because both plans change shared files.

## Goal and boundaries

Show every localhost UI or service that the current session starts, including services started by subagents.
Include ordinary background bash, silent servers, and detached children in the capability investigation.
Do not replace this requirement with a named-daemon-only implementation.

Keep one Audit Box and the existing five core rows. Use a conditional services row, not a second widget.
Do not change omp core, add dependencies, scan unrelated machine ports, or issue arbitrary HTTP requests.
Do not show command arguments, environment values, URL credentials, queries, fragments, or raw output.
Telemetry must not start, restart, stop, or keep an unrelated process alive.

If a launch path lacks sufficient evidence, record the gap and stop integration.
Obtain an explicit scope decision or approval for separate host work. Do not call incomplete coverage complete.

## Current state and evidence

All paths refer to the installed source at the baseline. Re-read them before implementation.

| Source | Verified fact |
|---|---|
| `/Users/rohit/Documents/omp-animations/src/signal-extras/segments.ts:93-140` | The jobs row shows counts. Its `ready` count means completed results awaiting delivery, not listening services. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/session/agent-session-types.ts:69-76` | Job snapshots expose ID, type, status, label, start time, and agent ID. No PID, endpoint, readiness, or output. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/extensibility/extensions/types.ts:428-521` | There is no `ctx.launchBroker` or `ctx.getDaemonSnapshot`. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-tui/src/tools/hub.ts:206-247,302-315` | `DaemonSpec.ready` carries host/port. `DaemonSnapshot` carries identity, owner, lifecycle and PID, but no endpoint. `LaunchToolDetails` carries snapshots and sometimes a spec. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/tools/hub/launch.ts:289-350` | Start results contain a daemon snapshot. Describe results also contain the spec. Capture start arguments by tool-call ID instead of requiring a later describe. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/tools/bash.ts:688-717,746-764` | Background results include a text preview and `details.async.jobId`. Background progress retains text. Extension delivery of that progress needs live proof. |
| `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/launch/client.ts:40-61,67-94,274-311,473-487` | An exported socket client exists. Creation can write authentication metadata. A request can start a missing broker. There is no no-spawn option in this installed interface. |
| `/Users/rohit/Documents/omp-animations/src/registrar.ts:408-437` | The roster fan-out forwards tool IDs, names, arguments and errors. It does not forward result details. |
| `/Users/rohit/Documents/omp-animations/src/activity-roster/bus.ts:573-643,655-695` | Root and child registrations provide a session-scoped bridge. Unmatched children receive a no-op probe. This does not prove restricted-agent coverage. |
| `/Users/rohit/Documents/omp-animations/src/animations-box/widget.ts:370-416` | Readable/detailed modes show optional rows. Simple mode compresses optional segments and can drop them. |

The installed host is 18.2.9. Its source uses hub launch operations.
The current interactive tool facade also exposes named bash services with `ready` parameters.
Do not assume these facades produce identical extension events.

## Truth and display contract

- **Reported endpoint:** a process printed a local URL. Prefix it with `reported`; this is not proof of readiness or continuing ownership.
- **Configured endpoint:** a session-owned launch supplied a host and port. Show `host:port` without an invented scheme.
- **Launch-ready:** authoritative lifecycle evidence says the owned launch satisfied its readiness conditions. This is not continuous application-health proof.
- **Starting, exited, failed, stale:** show the observed state. If observation stops, show last-known state and age, not an indefinitely live badge.

A port check does not establish HTTP, process ownership, or application health.
A log-only readiness match does not establish an endpoint.
An agent ending does not establish that its service exited.
A job ending does not establish that a detached child exited.

Use structured URL parsing after control-character sanitization.
Admit only loopback or explicitly observed wildcard-bind endpoints. Bracket IPv6 addresses.
Keep wildcard binds distinct from usable loopback URLs. Do not invent HTTPS/HTTP for a bare port.
Never retain raw credentials or raw command text in the tracker.

## Phase A: Finite capability investigation

Create only:

- `/Users/rohit/Documents/omp-animations/scripts/service-contract-probe.ts` — temporary extension with a default extension factory.
- `/Users/rohit/Documents/omp-animations/plans/028-spike-findings.md` — sanitized observations, coverage matrix and decision.

Model event registration on `/Users/rohit/Documents/omp-animations/src/registrar.ts`.
Subscribe to tool execution start/update/end and relevant session/message lifecycle events.
Record event names, key paths, whitelisted fixture IDs, owner session IDs, endpoints and lifecycle fields.
Do not record raw commands, arguments, environment, output bodies, authentication values, or user messages.
Do not import or call the broker client merely to observe it. Its startup side effects are already established by source.

Prepare the sandbox with `/Users/rohit/Documents/omp-animations/scripts/sandbox-omp.sh prepare` from the worktree.
Load the probe into a fresh sandbox process with this verified extension flag:

```bash
HOME=/tmp/omp-anim-sandbox/home OMP_ANIMATIONS=full \
  omp --cwd /tmp/omp-anim-sandbox/project \
  --extension /Users/rohit/Documents/omp-animations/scripts/service-contract-probe.ts
```

Use only the `omp-anim-sandbox` tmux session. Restart only that session when required.
The extension flag exists in `/Users/rohit/Documents/omp-animations/node_modules/@oh-my-pi/pi-coding-agent/src/cli/flag-tables.ts:216-217`.
Run controlled fixture services from `/tmp/omp-anim-sandbox/project`. Use distinct names and available ports.
Start and stop only those fixtures through the normal session tool facade. Retain their exact ownership evidence.

Answer these five questions with observed event shapes and timestamps:

1. Which facade and semantic tool names reach extensions for managed services?
2. Which output, job-ID and lifecycle observations reach extensions after ordinary bash backgrounds?
3. Which observations reach the parent from normal and restricted subagents? How do session IDs map to roster identities?
4. Is there an existing passive lifecycle source that needs neither broker creation nor interception of another consumer's notifications?
5. Do exit, failure, restart and session-switch observations repaint the box while idle and with animations off?

Run every scenario in the acceptance matrix, not only the easy managed-service case.
A silent or detached server must not be classified from its command name alone.
Source availability is not runtime proof. A type declaration is not a usable live API.

### Capability gate

Each matrix row needs an observed attribution, endpoint and lifecycle route, or an explicit unsupported result.
A reported-URL-only route cannot pass a row that requires silent-server discovery or continuous lifecycle truth.
If any required row remains unsupported, keep implementation blocked and request a scope decision.
If only a side-effecting broker route exists, do not introduce a default-off polling escape hatch.
Document the missing passive host contract instead. Do not weaken this gate to obtain a successful demo.

Before Phase B, append the exact validated observation schema, subscription path, ownership mapping, freshness rules and complete file scope to the findings.
Review that contract with the maintainer. Phases B–E cannot start before this gate passes.

## Phases B–E: Conditional implementation

These steps are a bounded outline, not permission to invent the missing observation contract.
Keep each verified batch to five files. Preserve the host-import fence and one shared clock.

**B — Pure state and tests.** Create `/Users/rohit/Documents/omp-animations/src/session-services/state.ts` and `/Users/rohit/Documents/omp-animations/test/session-services.test.ts`.
Use source identity plus owning session identity as the record key. Do not key by port, display name, or agent label.
Accept only starts observed within this root scope or an authoritative owner that maps to its registered descendant session IDs.
Do not compare a host session ID with a friendly roster display ID.
Keep current lifecycle, endpoint provenance, display name, owner, and observation times. Preserve active records through agent completion.
Bound terminal history and retained endpoints. Do not silently discard active services at a display cap.
Handle backward time, ID reuse, restarts and duplicate observations deterministically.

**C — Observation adapters and bridge.** Update `/Users/rohit/Documents/omp-animations/src/registrar.ts`, `/Users/rohit/Documents/omp-animations/src/activity-roster/bus.ts`, `/Users/rohit/Documents/omp-animations/src/host/types.ts`, and their behavioral tests.
Normalize observations once at the trust boundary. The bridge carries service key, owner session ID, safe label, endpoint provenance and lifecycle.
Do not carry raw arguments or results. If a child has no valid scope, preserve an explicit coverage limitation instead of fabricating ownership.
Update state on authoritative events. If an idle/off-tier invalidation route is absent, the capability gate has not passed.

**D — Row and settings.** Update `/Users/rohit/Documents/omp-animations/src/signal-extras/settings.ts`, `/Users/rohit/Documents/omp-animations/src/signal-extras/segments.ts`, `/Users/rohit/Documents/omp-animations/src/animations-box/controller.ts`, `/Users/rohit/Documents/omp-animations/src/animations-box/widget.ts`, and `/Users/rohit/Documents/omp-animations/package.json`.
Add `localServices`, default true, through the existing flat settings resolver.
Render the canonical service snapshot once. Do not copy facts into a second state store.
Keep a conditional service line visible in simple mode rather than passing it only to the lossy segment composer.
Show a primary service name and endpoint, then an explicit additional-service count when space is limited.
Use stable ordering. Keep all active services in state even when only a summary fits.
Keep jobs and services distinct. Do not duplicate the same services row inside the box.

**E — Integration tests and documentation.** Extend `/Users/rohit/Documents/omp-animations/test/signal-extras.test.ts`, `/Users/rohit/Documents/omp-animations/test/animations-box-widget.test.ts`, `/Users/rohit/Documents/omp-animations/test/activity-roster-bus.test.ts`, and `/Users/rohit/Documents/omp-animations/test/animations-box-controller.test.ts`.
In a separate documentation batch, update `/Users/rohit/Documents/omp-animations/AGENTS.md`, `/Users/rohit/Documents/omp-animations/README.md`, `/Users/rohit/Documents/omp-animations/CHANGELOG.md`, and `/Users/rohit/Documents/omp-animations/plans/README.md`.
Do not claim this feature in the changelog before implementation. Plan 027 owns the existing README placement/version corrections.
Remove the temporary probe after it supplies the accepted evidence. Preserve durable behavioral tests and sanitized findings.

## Acceptance matrix

| Scenario | Required evidence and behavior |
|---|---|
| Main managed service | Correct owner, endpoint and launch readiness. No inferred HTTP. |
| Normal/restricted subagent | Parent receives attributable service identity or the capability gate blocks. |
| Ordinary background bash | Correct job association and endpoint provenance. URL text alone is not `ready`. |
| Silent server | Attributable discovery without command-name guessing, or a blocking gap. |
| Detached/eval child | Continuing ownership and lifecycle evidence, or a blocking gap. |
| Non-HTTP service | Bare host:port, never a fabricated web link. |
| Exit/failure/restart | Old readiness clears. A new process cannot inherit stale readiness. |
| Foreign session, same cwd/port | Never attributed to this session. |
| IPv6/wildcard bind | Correct address syntax and honest bind semantics. |
| Credentials/control characters | No secret or terminal-control bytes in state, output or hyperlinks. |
| Multiple services/endpoints | Bounded presentation with explicit overflow, no active-record loss. |
| Session switch/resume | Scope rebind/reset works. Reconciliation needs authoritative ownership. |
| Off/reduced motion/idle | Static row remains visible and receives lifecycle updates without motion. |
| Widths 45/69/120 and ASCII | Service presence remains visible in every detail mode. No border overflow. |

## Verification and delivery

The audit baseline ran `bun run check && bun test`: 1,297 pass, zero failures.
Run targeted tests after each implementation batch. Run the complete gate after the integrated change:

```bash
cd /Users/rohit/Documents/omp-animations
bun run fix && bun run check && bun test
./scripts/sandbox-omp.sh prepare
./scripts/sandbox-omp.sh start
readlink /tmp/omp-anim-sandbox/home/.omp/plugins/node_modules/@oh-my-pi/animations
bun run probe -- --session omp-anim-sandbox --interval 2 --duration 30
bun run probe:lint
```

If the sandbox already exists, restart only its omp process before the live scenario.
The link must resolve to the current worktree. The process HOME and cwd must remain in the sandbox.
Capture startup, ready, exit, failure and restart frames while fixture services run. Require zero frame-lint violations.
Do not write runtime state to the real `/Users/rohit/.omp` tree.

Completion requires the capability gate, all approved matrix rows, automated tests and live evidence.
Do not replace unsupported rows with passing mock-only tests.
Update the plan index and close `omp-animations-08w` only when the approved behavior exists end to end.
Do not commit, push or change host code without separate authorization.

## STOP conditions and maintenance

Stop for an unproved owner mapping, missing exit delivery, a side-effecting observation route, or required host edits.
After plan 027 lands, re-read changed interfaces before this integration.
Future host endpoint/lifecycle APIs can replace adapters only after the same matrix passes.
A blocked capability is an explicit result of Phase A, not completion of the service feature.
