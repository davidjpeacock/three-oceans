# Self-hosted typeface

Three Oceans uses **Mulish**, a variable sans-serif family self-hosted as a
Latin-subset WOFF2 file. It is served from the app’s own origin, so there are no
third-party font requests.

- Source: https://fonts.google.com/specimen/Mulish
- License: SIL Open Font License 1.1
- License text: `licenses/mulish-OFL.txt`

The file is declared once in `src/fonts.css` with `font-display: swap`. The
`--font-sans` and `--font-display` tokens in `src/styles.css` both resolve to
Mulish with system-sans fallbacks.
