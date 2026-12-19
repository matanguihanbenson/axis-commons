# Agent workflow

One main coding chat does all app code. Helper roles each have their own chat. Helpers never read another chat's talk. They read only files. A spec, a finding or a decision a helper needs must be written in `agents/tasks.md`, `agents/specs/` or `DECISIONS.md`.

## Roles

- spec: writes phase specs and adds tasks.
- docs: docs and help text.
- test: tests and checks.
- review: reads the diff since the last review and never edits. Findings go back to the main coding chat.
- data: data and storage work.
- bug: bug fixes.
- ui: UI and world rendering.
- security-audit: security audit.
- security-fix: security fixes.
- world-server: owns the protocol between browser and Durable Object.
- playtest: runs playtest checks and records reports.
- commits: commit rules.
- decisions: decision log rules.
- one-chat: one chat per role rules.

## Loop

1. spec writes the phase spec and adds tasks to `agents/tasks.md`.
2. An agent takes one task, sets its own status line in `agents/status.md`, writes only its files, runs its checks, ticks the task in `agents/tasks.md`, and adds its decision entry to `DECISIONS.md`.
3. review reads the diff since the last review and never edits. Findings go back to the main coding chat.

## One writer per shared file

Only one named owner writes each shared file at a time: `agents/tasks.md`, `agents/status.md`, `DECISIONS.md`, `package.json`, `docs/technical-plan.md` and `README.md`.

## Suggested chat names

Create or rename these yourself. Do not start any chats from here.

- commons-build (main coding)
- commons-spec
- commons-ui
- commons-security (audit and fix)
- commons-review (code review)
- commons-world
- commons-playtest
- commons-docs (docs and help)