# HumanBrain: A Man's Code

A life simulator in a cutaway apartment building. A person (or two) decides what to do by
scoring every possible action with a JavaScript function, `score()`. You can watch *why*,
meddle with orders and dilemmas, and rewrite the brain itself.

- TypeScript, Preact, Vite, SVG. No backend; saves in IndexedDB, JSON export/import.
- English and Greek built in.
- Works offline.

```
npm install
npm run dev
npm test && npm run test:e2e
```

Docs:
- [docs/GUIDE.md](docs/GUIDE.md): user guide, brain API and manual test cases (Greek).
- [CLAUDE.md](CLAUDE.md): architecture rules and decisions (Greek).
- [docs/PROMPT.md](docs/PROMPT.md): the original brief.
- `prototype.html`: the original single-file prototype (reference, never changed).
