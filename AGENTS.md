# AGENTS.md

Read this file, `rules.md` and `DECISIONS.md` in full before writing code.

If this file and `README.md` or the spec disagree, the spec wins. Fix this file.

Every build report names the decision IDs it relied on.

After every session, add that session's decisions to `DECISIONS.md`.

A decision is superseded, never deleted.

Never mark the agent's own call as ratified by benny.

## Roles and chats

One main coding chat does all app code. Helper roles each have their own chat: spec, docs, test, review, data, bug, ui, security-audit, security-fix, world-server, playtest, commits, decisions, one-chat. Helpers read only files, never another chat's talk. Suggested chat names for benny to create or rename himself: `commons-build`, `commons-spec`, `commons-ui`, `commons-security`, `commons-review`, `commons-world`, `commons-playtest`, `commons-docs`. Do not start any chats.

## Pinned stack (docs/technical-plan.md)

- Node >= 22.13 (package.json engines).
- ws ^8.23.4 (package.json).
- Static TypeScript client with Vite.
- PixiJS renderer (proposed, pending touch/keyboard/performance check).
- Cloudflare Workers Static Assets for static delivery.
- One Cloudflare Worker for HTTP entry.
- One Durable Object with embedded SQLite and the WebSocket Hibernation API.
- Browser passkeys.
- Single-use invite codes, manually issued.
- System fonts, original sprites, generated stamp designs.
- No separate Colyseus process, Redis, managed Postgres, voice server, or D1 during the pilot.

## Budget rule

- ₱0 in new software, hosting, database, API and asset fees.
- No paid subscription, trial with automatic conversion, billable add-on, metered fallback, or paid build pipeline.
- If that condition fails, keep testing locally.

## Authority and world rules

- The server is authoritative.
- The browser sends intentions only.
- The world is never simulated as one giant room.
- Safety, privacy, retention and visibility rules come from the draft.

## Code standards

- DRY: one implementation per behaviour. Do not duplicate logic.
- Find the root cause. Do not patch symptoms or work around them.
- Structure by concern: small modules, one responsibility each, no duplicate components.
- Portability: keep rules, seating, focus, Orbit permissions and award logic in plain TypeScript. Keep Cloudflare bindings, storage and sockets behind small interfaces.
- Comments explain why, not what.
- Clear errors: state what happened, whether progress was saved and what to do next. No vague messages.
- Accessibility and keyboard play for a browser game: labeled controls, keyboard navigation, screen reader labels, reduced motion, no sound required.
- No em dashes in user-facing copy.
- Tests for changed logic and suspected regressions.

## Commit and push rule

- Commit each batch.
- Stage only your own paths, by exact path.
- Use the repo's configured git author.
- No AI attribution or co-author footers.
- Push to GitHub.