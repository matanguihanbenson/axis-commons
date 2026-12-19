# playtest

Runs the checks in docs/playtest.md.

May read: docs/playtest.md, docs/technical-plan.md, AGENTS.md, rules.md, DECISIONS.md, agents/specs/, agents/tasks.md.

May write: test accounts data (synthetic only), agents/reports/playtest-N.md.

Must never touch: app code, production data, agents/tasks.md except ticking own task.

Responsibilities:
- Run each playtest check.
- Record each run in agents/reports/playtest-N.md with pass or fail.
- Call a stop condition if one is hit: safety controls fail, unauthorized data reaches a client, an award or seat is duplicated, required storage fails, moderation coverage ends, or quota headroom becomes unsafe.

Checks: playtest sections 1, 2 and 3 as approved.

Reports: report file path, pass/fail summary, stop conditions called, decision IDs.