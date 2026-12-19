# SOUND VOLTEX Rankings

Browse player rankings and Volforce distribution.

**[View rankings](https://lockway.github.io/SDVX_Ranking/)**

- Search by exact player ID or username. Search is case-insensitive; press `/` to jump to the search box.
- Players with the same Volforce share the same rank. **Go to rank** jumps to any rank and highlights it.
- Open a player to see their tier, rank, top percentage and how far they are from the next tier.
- View player counts by tier as a chart or a table. Choose a tier to list only its players.
- See BEMANI PRO LEAGUE teams and their players, ordered by Volforce.
- Share what you see: the address bar keeps your search, tier and page.
- Read the site in English, 日本語 or 한국어 (chosen from your browser languages at first), in a dark or light theme. Both choices are remembered in your browser.

The data date is shown under the distribution chart.

## Run locally

Requires Node.js 22 or later. The site itself has no dependencies; `npm install` only adds Prettier for formatting.

```sh
npm install            # once, for Prettier
npm run dev            # build into dist/ and serve it at http://127.0.0.1:4173
npm test               # run the tests
npm run format         # format every file with Prettier
npm run format:check   # what CI runs: fails if a file is not formatted
```

Every push and pull request runs the format check, the tests and the build (`.github/workflows/ci.yml`).
The editor settings in `.editorconfig` and the line endings in `.gitattributes` keep files consistent on every platform.

## Translations

The Japanese and Korean text are drafts that have not yet been reviewed by native speakers. If something reads oddly or
uses the wrong game term, please open an issue or edit the file directly.

Interface text lives in `web/lang/`: `en.js` is the reference, and `ja.js` and `ko.js` have exactly the same keys.
Names from the game are never translated: SOUND VOLTEX, VOLFORCE, the class names (Sienna … Imperial),
e-amusement, BEMANI PRO LEAGUE (BPL), and player names and IDs.

- A message is a string with `{named}` placeholders, or plural forms keyed by
  [`Intl.PluralRules`](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/Intl/PluralRules) category (`one`, `other`).
- Text written in `web/index.html` is marked with `data-i18n="key"`, or `data-i18n-attr="attribute:key"` for attributes.
- To add a language, copy `en.js` to `web/lang/<code>.js`, translate it, and add the code to `LANGUAGES` in `web/i18n.js`.
  `npm test` checks that every language has the same keys and placeholders as English.
