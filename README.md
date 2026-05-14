# Candied YAML

Interactive, browser-only explorer for YAML structures—built for demos (for example Ansible plays and inventories). Paste YAML, move through the tree with Miller columns, and see gentle structure-based hints. No data leaves your machine.

## Prerequisites

- Node.js 20+ (or current LTS)

## Commands

```bash
npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). Edit YAML on the left; the right side updates after a short debounce, or use **Visualize** for an immediate parse.

```bash
npm run build    # production bundle to dist/
npm run preview  # serve dist locally
npm run test     # Vitest (hints + tree helpers)
npm run lint     # ESLint
```

## Notes

- Parsing uses the [`yaml`](https://eemeli.org/yaml/) package (YAML 1.2). Anchors and merges are resolved to a single navigable tree.
- Hints are best-effort UX labels, not Ansible validation.
