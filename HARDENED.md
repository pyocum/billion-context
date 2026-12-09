# pyocum hardened fork of billion-context 0.1.219

Pinned at upstream tag v0.1.219 (commit 9c4e7d4b). Do not merge upstream without re-reviewing.

What is different from upstream:

- The auto-mode classifier forge is always off. Claude Code's real safety check is never answered locally (`src/knobs.ts`).
- The self-update, advisory force-install, release-notes and announcement lanes are not started, and the web panel's update actions are not registered (`src/cli.ts`). Defaults for those settings are also off (`src/config.ts`).
- `globalThis.fetch` refuses npm, GitHub and models.dev hosts for the whole proxy process (`src/hardened.ts`). This also blocks the blog/changelog panel fetches and the models.dev catalog (the bundled snapshot is used).
- MITM/TLS interception defaults to off. Use plain `ANTHROPIC_BASE_URL` with an API key. Claude subscription (OAuth) logins need MITM and are not supported by this fork.

Not changed: local transcript storage (SQLite, unencrypted), the unauthenticated local `/__bili` panel, plugin install commands, the Hermes plugin, the sqlite engine download when `node:sqlite` is missing (sha512-pinned).
