<!-- intent-skills:start -->
## Skill Loading

Use the repository’s installed Intent. If it is unavailable, report the missing dependency instead of downloading a replacement.
Before editing files for a substantial task:
- Run `pnpm exec intent list` from the workspace root to see available local skills.
- If a listed skill matches the task, run `pnpm exec intent load <package>#<skill>` before changing files.
- Use the loaded `SKILL.md` guidance while making the change.
- Monorepos: when working across packages, run the skill check from the workspace root and prefer the local skill for the package being changed.
- Multiple matches: prefer the most specific local skill for the package or concern you are changing; load additional skills only when the task spans multiple packages or concerns.
<!-- intent-skills:end -->

# noteit

A personal task tracker built for agents first, on Alchemy v2 and Cloudflare. See `docs/design.md` for the design and `GLOSSARY.md` for the vocabulary. The research and history behind them are in the wiki at `docs/wiki/index.md`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues on `clakr/noteit` (public), managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and one `docs/adr/` at the root, shared by every package. See `docs/agents/domain.md`.

## Implementing tickets

Work in this checkout. Don't create git worktrees or new folders under `~/projects`. Branch off `main`, commit there, push, and open a PR that closes the ticket.

## Local dev

`pnpm run dev` runs the whole stack on local workerd at `http://localhost:1337`, with its own empty data, under the `dev` stage. It reads `.env.dev` (gitignored) instead of `.env`. That file needs `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`, plus `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` from a separate GitHub OAuth App whose callback URL is `http://localhost:1337/callback`. The web app is built when the stack starts, so restart it to see web changes. Stop it before `pnpm run plan` or `pnpm run deploy`: both build into `packages/web/dist`.

## Deploy

Deploy with the root scripts, which pin the Alchemy stage to `prod`: `pnpm run plan`, `pnpm run deploy`, `pnpm run destroy` (plain `pnpm deploy` is a pnpm built-in, not the script). `.env` is gitignored. Add `ALCHEMY_STAGE=prod` to it in each checkout so a bare `alchemy deploy` uses `prod` too; without it, a bare deploy uses `live_$USER`. Alchemy state is local, in `.alchemy/` (gitignored), so destroy from the checkout that deployed. Prod holds real data, so never run `pnpm run destroy` without the owner's explicit approval ([data plan](docs/wiki/data-wipe-2026-12-19.md)).

The deploy reads the GitHub login provider's OAuth App from `.env`: `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET`. The app's callback URL is the Worker's URL plus `/callback`.

It also reads the S3 keys that sign attachment upload URLs from `.env`: `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY`. Create them as an R2 API token in the Cloudflare dashboard (R2, Manage API tokens) with Object Read & Write permission, applied only to the attachments bucket, whose name starts with `noteit-attachments-prod-` in the dashboard's bucket list ([ADR 0006](docs/adr/0006-attachments-uploaded-to-r2-through-presigned-urls.md)). The deploy fails if either is missing. R2 must be enabled on the account.

# Learning more about Effect

This repository uses the Effect Typescript library.

Before writing any Effect code, first read `node_modules/effect/AGENTS.md`
**completely**, and follow the links in the file when required.

If you need to learn more about particular Effect apis and concepts that the
guide doesn't cover, search through the source code in `node_modules/effect/src`.
