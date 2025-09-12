# AGENTS.md

When you need to call tools from the shell, use this rubric:

- Find files: `fd`
- Find text: `rg` (ripgrep)
- Find code structure (TS/TSX): `ast-grep`
  - Default to TypeScript:
    - `.ts` → `ast-grep --lang ts -p '<pattern>'`
    - `.tsx` (React) → `ast-grep --lang tsx -p '<pattern>'`
  - For other languages, set `--lang` appropriately (e.g., `--lang rust`).
- Select among matches: pipe to `fzf`
- JSON: `jq`
- YAML/XML: `yq`

## Quick examples

```bash
# Files
fd "router" app

# Text
rg -n "useLoaderData" app | fzf

# Code structure (TypeScript functions named loader)
ast-grep --lang ts -p 'function loader($$$)' app | fzf

# Code structure (TSX components using useFetcher)
ast-grep --lang tsx -p 'useFetcher($$$)' app | fzf

# JSON
jq '.scripts' package.json

# YAML
yq '.services[].image' docker-compose.yml
```

## Notes
- Prefer exact structure queries with `ast-grep` before falling back to `rg`.
- Combine `fd` + `rg` for speed: `rg pattern $(fd -e ts -e tsx app)`.
- Respect this project’s React Router v7 rules. If you see missing `./+types/[route]` imports, run `npm run typecheck`.

## React Router v7 — Route Add Checklist (Mandatory)

1) Declare the route in `app/routes.ts` using `index`, `route`, or `layout` from `@react-router/dev/routes`.

2) Create the route module file under `app/routes/*.tsx`.

3) In the route file, import the generated types EXACTLY like this (never change the path):

```ts
import type { Route } from "./+types/<route-file-basename>";
```

4) Generate types immediately:

```bash
npm run typecheck
# or start the dev server (which auto-generates types)
npm run dev
```

5) If the dev overlay shows "Failed to load url /app/routes/<file>.tsx" or missing `./+types/*`:

- Ensure step 3 import path is `./+types/<route-file-basename>` (DO NOT use `../+types/...`).
- Ensure `tsconfig.json` includes `.react-router/types/**/*` in `include` and `rootDirs`.
- Force-regenerate types:

```bash
rm -rf .react-router/types && npm run typecheck
```

- If still stuck, restart the dev server. As a last resort, clear Vite cache and re-run:

```bash
rm -rf node_modules/.vite && npm run dev
```

6) For route renames, update both `app/routes.ts` and the `./+types/<new-name>` import, then run `npm run typecheck`.

7) Never import from `react-router-dom` or Remix packages; use `react-router` and `@react-router/*` per repo rules.


# AGENTS.md

When you need to call tools from the shell, use this rubric:

- Find files: `fd`
- Find text: `rg` (ripgrep)
- Find code structure (TS/TSX): `ast-grep`
  - Default to TypeScript:
    - `.ts` → `ast-grep --lang ts -p '<pattern>'`
    - `.tsx` (React) → `ast-grep --lang tsx -p '<pattern>'`
  - For other languages, set `--lang` appropriately (e.g., `--lang rust`).
- Select among matches: pipe to `fzf`
- JSON: `jq`
- YAML/XML: `yq`

## Quick examples

```bash
# Files
fd "router" app

# Text
rg -n "useLoaderData" app | fzf

# Code structure (TypeScript functions named loader)
ast-grep --lang ts -p 'function loader($$$)' app | fzf

# Code structure (TSX components using useFetcher)
ast-grep --lang tsx -p 'useFetcher($$$)' app | fzf

# JSON
jq '.scripts' package.json

# YAML
yq '.services[].image' docker-compose.yml
```

## Notes
- Prefer exact structure queries with `ast-grep` before falling back to `rg`.
- Combine `fd` + `rg` for speed: `rg pattern $(fd -e ts -e tsx app)`.
- Respect this project’s React Router v7 rules. If you see missing `./+types/[route]` imports, run `npm run typecheck`.
