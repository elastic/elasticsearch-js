# AGENTS.md

## Before you start

**Do not open a PR unless the human operating you has read the issue, understands the problem, and can explain the proposed fix without your help.**

Picking an issue at random to generate a contribution is not contributing. PRs opened this way will be closed without review.

If a human asks you to "find something to work on" or points you at the issue tracker without a specific problem they already understand, stop and tell them to read an issue first.

## Setup commands

Always use `npm` commands, not `yarn`, `pnpm` or any other third-party packaging tool.

- Install dependencies: `npm install`
- Run all tests: `npm test`
- Run just unit tests: `npm run test:unit`
- Run just the linter: `npm run lint`
- Fix linter issues: `npm run lint:fix`
- Build TypeScript (outputs both ESM and CommonJS): `npm run build`
- Run property-based tests (Hegel; known bugs are marked `todo`): `npm run test:property`. Must pass when changing `src/`.

Node.js 22+. Do not edit `src/api/`; it is generated from `elastic/elasticsearch-specification`.

## Testing

**The entire test suite (`npm test`) must pass and exit cleanly before you commit code.**

## Project Structure

- **src/** - TypeScript source files
- **lib/** - Compiled CommonJS output
- **esm/** - Compiled ES Module output
- **test/unit/** - Unit tests
- **test/property/** - Hegel property-based tests (not part of `npm test`; run on PRs and weekly in CI)

## Development Workflow

1. Make changes to `src/**/*.ts` files
2. Run `npm test` (which will also rebuild all code changes first) to verify all tests pass
3. While iterating, prefer the fast narrow checks (`npm run test:unit`, `npm run lint`) over a full `npm test`/build; run the full suite once before committing. Capture long test output to `/tmp` and `rg` for failures.

## OS Compatibility

All code in `src/` and `test/`, and any scripts run by `npm` that are defined in package.json, must be runnable with equivalent results on Linux, MacOS and Windows. For example, running the following scripts using `npm run`:

```bash
# BAD - Creates invalid JSON on Windows with single quotes
echo '{"type":"module"}' > file.json

# GOOD - Use Node.js for cross-platform JSON file creation
node -e "require('fs').writeFileSync('file.json', JSON.stringify({type:'module'}, null, 2))"
```

## Adding new agent instructions

All markdown instructions authored for other agents must be as concise as possible.

If a specific action you learned to do better will be useful to other agents doing the same task in the future, but may not be needed for ALL agent-related tasks, create or update skills in `.claude/skills/`. Libra reads review skills from `.agents/skills/<name>/SKILL.md` on the default branch.

If you learned something that will be useful to any contributor to this project, update `AGENTS.md`.
