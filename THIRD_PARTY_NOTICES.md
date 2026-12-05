# Third-Party Notices

Three Oceans is licensed under **GPL-3.0-only**; see [LICENSE](LICENSE) and
[NOTICE](NOTICE). This file records the third-party software and fonts that the
project uses, together with their licenses and attribution.

The dependency license audit is reproducible with `npm run verify:licenses`,
which checks every direct and transitive package recorded in
`package-lock.json` against the allowlist in `scripts/verify-licenses.mjs`.

## Runtime dependencies

These packages are bundled into the built site. All are MIT-licensed.

- **React** and **React DOM** — <https://react.dev/> — MIT —
  Copyright (c) Meta Platforms, Inc. and affiliates.
- **Recharts** — <https://github.com/recharts/recharts> — MIT —
  Copyright (c) 2015-present recharts contributors.
- **Zod** — <https://zod.dev> — MIT — Copyright (c) 2020 Colin McDonnell.

Recharts depends on `victory-vendor`, D3 subpackages, and `react-smooth`. Those
packages are MIT, ISC, or BSD-3-Clause and are covered by the audit allowlist.

## Build and test dependencies

These packages are used only to develop, test, build, or verify the site. They
are not shipped in the built artifact.

MIT:

- `@eslint/js`, `eslint`, `eslint-plugin-react-hooks`,
  `eslint-plugin-react-refresh`, `typescript-eslint`
- `@testing-library/dom`, `@testing-library/jest-dom`,
  `@testing-library/react`, `react-is`
- `@types/node`, `@types/react`, `@types/react-dom`
- `@vitejs/plugin-react`, `vite`, `vitest`, `jsdom`, `globals`, `fast-check`

Apache-2.0:

- **Playwright** (`@playwright/test`, `playwright`, `playwright-core`) —
  <https://playwright.dev> — Copyright Microsoft Corporation.
- **TypeScript** — <https://www.typescriptlang.org/> — Copyright Microsoft
  Corporation.

MPL-2.0:

- **axe-core** and **@axe-core/playwright** —
  <https://github.com/dequelabs/axe-core> — Copyright Deque Systems, Inc.

The Apache-2.0 license text is available at
<https://www.apache.org/licenses/LICENSE-2.0> and in each package's
`node_modules` directory. The MPL-2.0 text is available at
<https://www.mozilla.org/MPL/2.0/> and in each package's `node_modules`
directory. Build-only packages are not distributed with the site, so their
notices are not embedded in the built artifact.

## Fonts

**Mulish** by the Mulish Project Authors
(<https://github.com/googlefonts/mulish>) is self-hosted as a Latin-subset WOFF2
file. It is licensed under the **SIL Open Font License, Version 1.1**.

- License text:
  [src/assets/fonts/licenses/mulish-OFL.txt](src/assets/fonts/licenses/mulish-OFL.txt)
- The built site ships a copy of the license as `mulish-OFL.txt` next to
  `LICENSE`, `NOTICE`, `DISCLAIMER.md`, and this file.

No third-party fonts, scripts, styles, analytics, or other network resources are
loaded at runtime.

## Transitive dependencies

Transitive packages are not listed individually here because the lockfile is the
authoritative record of what is installed. `npm run verify:licenses` reads every
package in `package-lock.json` and fails if a package declares a license outside
this allowlist:

- Runtime: MIT, ISC, BSD-3-Clause, and the `MIT AND ISC AND BSD-3-Clause`
  compound expression.
- Build and test only: the runtime set plus BSD-2-Clause, Apache-2.0, MPL-2.0,
  Python-2.0, CC-BY-4.0, BlueOak-1.0.0, and MIT-0.

MPL-2.0 applies to `lightningcss`, a build-time CSS transformer, and to the
test-only `axe-core` accessibility engine; neither is distributed with the site.
CC-BY-4.0 applies to `caniuse-lite` browser data, which is embedded in build
tooling metadata, not in the shipped bundle.

## Trademarks

GitHub® and the GitHub mark are trademarks of GitHub, Inc. The footer uses the
mark only to link to this project's repository. Three Oceans is not affiliated
with or endorsed by GitHub.

## MIT license text

The MIT-licensed packages listed above are used under the following terms:

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
