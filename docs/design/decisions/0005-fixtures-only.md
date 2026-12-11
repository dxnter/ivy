# Fixtures only

Everything in this repository is written to be public, history included. Every
screen, story, example and test renders invented data, and the repository
describes consuming apps only in design terms.

The packages will be public, and the reference screens are rebuilt from real
apps whose data and implementation are private. Rebuilding them with fixtures
keeps the design honest without carrying any of that across.

## Consequences

- Audit captures of the real apps stay outside the repository; only findings
  about patterns are committed.
- Fixtures are written from scratch, never adapted from real records.
- The rules are in `AGENTS.md`.
