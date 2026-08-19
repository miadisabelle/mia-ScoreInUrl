# @miadi/ava8-score-editor demo app

A minimal, standalone consumer app that installs the **published**
`@miadi/ava8-score-editor` npm package and proves it works end-to-end,
outside of any other project (including Ava8).

It includes a tiny Express server (`server.mjs`) so the editor's "Save"
button persists the current ABC notation to a real file (`tune.abc`) on
disk, and reloads it on page load — a real save/load round trip, not just
in-memory React state.

## Run it

```bash
npm install
npm run start   # builds the production bundle and serves it + the API on :4174
```

Then open http://localhost:4174, edit the notation, and click
"Save to tune.abc". The file will appear at `examples/demoapp/tune.abc`
(gitignored).

## Dev mode

```bash
npm run dev   # Vite dev server on :5173, proxies /api to :4174
```

Run `node server.mjs` in another terminal first if you want the API
available in dev mode too.

## What this validates

- The package installs and builds cleanly as a **production** bundle
  (`vite build`) in a fresh project with its own `react`/`react-dom`
  (independent versions, no shared node_modules with the main repo).
- No dev-only JSX runtime leakage (`jsxDEV`) breaking production builds.
- Styles (`@miadi/ava8-score-editor/styles.css`) import correctly.
- CodeMirror editing, ABC rendering, and abcjs audio transport controls
  all work together in a real browser.
