# Firefox build instructions

Requirements: Node.js 24.16.0 and npm 11.13.0.

From the project root, install dependencies and build the extension:

```sh
npm ci
npm run build:firefox
```

The release workflow uses the same production build with `--zip` on Ubuntu.
It submits the Firefox package and the source archive from the same Git tag to
the existing public AMO listing. Submission can finish before Mozilla publishes
the update.

The built extension is in `dist/firefox`. To run it, open Firefox's
`about:debugging`, select **This Firefox** → **Load Temporary Add-on**, and
choose `dist/firefox/manifest.json`.
