<p align="center">
  <img src="src/assets/candied_yaml.png" alt="" height="88" style="vertical-align: middle; margin-right: 14px; width: auto;" />
  <img src="src/assets/candied_yaml_text.png" alt="Candied YAML" height="88" style="vertical-align: middle; width: auto;" />
</p>

Interactive, browser-only explorer for YAML structures—built for demos (for example Ansible plays and inventories). Paste YAML, move through the tree with Miller columns, and see gentle structure-based hints. No data leaves your machine.

<p align="center">
  <img src=".attachments/site_landing.png" alt="Candied YAML interface: YAML input, path filter, and focus panels" width="920" />
</p>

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

## Container image

A public OCI image is published as `quay.io/zleblanc/candied-yaml` on [Quay.io (tags)](https://quay.io/repository/zleblanc/candied-yaml?tab=tags). The app listens on port 80 inside the container:

```bash
podman run --rm -p 8080:80 quay.io/zleblanc/candied-yaml:latest
```

Open `http://localhost:8080`. Use `docker` instead of `podman` if you prefer.

### Build and push (maintainers)

[`scripts/push-quay-container.sh`](scripts/push-quay-container.sh) builds the same multi-arch manifest Podman expects for this `Containerfile` (`linux/amd64` and `linux/arm64` with `--manifest …`), reads the semver from `package.json`, then pushes it to Quay as **both** that version tag and **`latest`**. That flow matches what already worked in this repo (for example `podman build --platform linux/amd64,linux/arm64 -f Containerfile --manifest quay.io/zleblanc/candied-yaml:0.0.0 .` exiting successfully).

Prerequisites: `podman` and `node` on your `PATH`, and a Quay login (`podman login quay.io`). Bump `"version"` in `package.json` when you want a new release tag on the registry.

```bash
podman login quay.io
npm run container:push-quay
# same as: ./scripts/push-quay-container.sh
```

To push to a different repository name, set `CONTAINER_IMAGE` (for example `CONTAINER_IMAGE=quay.io/myorg/candied-yaml ./scripts/push-quay-container.sh`). Building a foreign architecture may require extra setup (for example QEMU/binfmt) depending on your machine.

## Notes

- Parsing uses the [`yaml`](https://eemeli.org/yaml/) package (YAML 1.2). Anchors and merges are resolved to a single navigable tree.
- Hints are best-effort UX labels, not Ansible validation.
