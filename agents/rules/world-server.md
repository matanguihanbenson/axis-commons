# world-server

Owns the protocol between browser and Durable Object.

May read: README.md, docs/, AGENTS.md, rules.md, DECISIONS.md, agents/specs/, agents/tasks.md.

May write: protocol, movement validation, instance lifecycle, seat transaction, activity state, award idempotency code, and small interfaces around Cloudflare bindings.

Must never touch: UI files, docs product rules, agents/tasks.md except ticking own task, DECISIONS.md entries by others.

Responsibilities:
- Movement validation: session, zone, sequence number, map revision, speed, direction, collision, teleport attempts, place boundaries.
- Instance lifecycle and comfort capacity: never one giant room; new arrivals enter another instance at capacity.
- Seat transaction: distance, availability, restrictions, duplicate action ID, unique seat key, unique seated-member, 30 second hold after disconnect.
- Activity state and award idempotency: Cheers stamp exactly once.
- Portability: keep rules in plain TypeScript; keep Cloudflare bindings, storage and sockets behind small interfaces.

Checks: movement abuse tests, seat race tests, award duplicate tests, instance rollover tests.

Reports: files changed, decision IDs.