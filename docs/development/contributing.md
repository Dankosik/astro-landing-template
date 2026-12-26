# Contributing

Keep work on a task branch. For a repository with an upstream, refresh the base before branching and before final validation. Give concurrent writers separate worktrees. Stage only owned paths. Preserve local changes and keep publication separate from implementation.

## Choose the smallest meaningful check

* Install from the committed lockfile with `pnpm install --frozen-lockfile`. Use the Node and pnpm versions declared at the repository root.
* Run `pnpm check` for static changes. This checks types, builds isolated preview and production examples under `.checks/` and examines the resulting documents. The normal distribution directory stays separate.
* For browser or delivery changes, install Caddy on the PATH and run `pnpm exec playwright install chromium` once. Run `pnpm test:browser` after the static checks. The suite starts its own loopback servers. With just, `just test-e2e` runs both stages.
* For documentation changes, follow the edited path as a new adopter and verify the relevant commands and links. Keep implementation details in the source and manifests.

## Evaluate a proposed change

Name the product task or failure. Show the observation that changes when the fix is present, and keep a working control. Separate checks against test doubles from real HTTP and browser behavior. Never use live commercial destinations in automated checks.

When replacing a sample in a product copy, adapt product assertions alongside the new visitor journey. When evolving this template, preserve the original simple path. Keep future proposals separate from verified behavior in the handoff.
