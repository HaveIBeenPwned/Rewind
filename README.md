# Rewind

Rewind is a local interactive prototype of a breach history for one email address, using [Have I Been Pwned](https://haveibeenpwned.com/) metadata.
It doesn't collect an address or perform account lookups.

## Public repository

**Treat this repository and its entire Git history as public. Never commit secrets.**
Keep API keys, tokens, passwords, private histories and personal Rewind links out of code, examples, screenshots, issues and pull requests.
Rewind needs no API key. Store deployment credentials in the deployment provider's secret store, never in `VITE_*` variables or browser assets.

## Licence

Rewind's original application code and documentation are licensed under the [MIT Licence](LICENSE).
This grant excludes branding, logos, music, fonts, breach metadata and third-party materials, including vendored skills.
Those remain subject to their respective rights and terms. See the asset and skill credits below.

## Shared links

Use `#v1.` followed by concatenated six-character IDs, e.g. `#v1.cv064HR1DQoS` for Adobe and Dropbox.
For each exact, case-sensitive HIBP `Name`, hash its UTF-8 bytes with SHA-256, Base64URL-encode the raw digest and take the first six characters.
`storyFragment` in `src/links.ts` implements this for an already approved selection.
This replaces the proposed four-character database identifier. No API or database change is needed.

Links require HTTPS or localhost and access to the public HIBP catalogue.
Rewind resolves the fragment locally against the entire catalogue, never fetching individual logos.
Personalised links omit sensitive and retired breaches from the story and its URL. No other breach flags exclude entries.
If none remain, Rewind shows an unavailable message. The full public catalogue view includes all entries.
Malformed, duplicate, missing or ambiguous IDs invalidate the entire link.
The current catalogue determines the story; name changes or new collisions can invalidate old links.
These IDs are not secret. Anyone with a link can reconstruct its selection. Share only explicitly approved public examples.

Share displays the full list for review before opening a social composer, invoking device sharing or copying a link.
The chosen service receives the full URL. Only the public example and successfully resolved links offer sharing.
All stories use the same public example image (`public/rewind-og.png`).
The absolute `og:image` URL points to `https://rewind.haveibeenpwned.com/rewind-og.png`.

## Run locally

Use Node 22.12+ and npm. Run `npm ci`, then `npm run dev` and open <http://127.0.0.1:5173/>.
The default story uses the same offline public example as production. Choose **Play with sound** to start the music and story together, or mute before starting.
Choose **View summary** to skip playback.
The waveform menu selects one of three locally hosted Suno instrumentals: Packet Rush (drum & bass), Cache Money (cyber funk) or Iron Signal (cinematic rock).
Switch during playback to crossfade without restarting the story. The sound toggle mutes both music and reveal effects.
Arrow keys change scene, Space pauses outside controls, and dragging the progress bar pauses at that point.
The question reveals its answer automatically. Stories aim for about a minute when the data supports enough distinct facts.
Sparse histories finish sooner. Reduced motion settles each scene immediately and waits for manual navigation.

For a logo-led public example, open <http://127.0.0.1:5173/?demo=logos>.
`npm run logos` refreshes the fixed public HIBP records and PNGs in `src/public-example.json`.
`npm run logos:catalogue` uses Playwright Chromium to refresh `public/catalogue-logos.json` from the full public HIBP catalogue.
The 60-second catalogue and linked stories load the same local pack, never individual logo URLs.
New breaches use initials until the next refresh.
These examples are unrelated to any individual. The marks belong to their respective owners.
The browser makes no company-specific requests.

`npm run icons` refreshes the offline data class icons from the [HIBP descriptions catalogue](https://haveibeenpwned.com/api/v3/dataClasses/descriptions).
The generated snapshot uses `icons.bi` with Bootstrap Icons (MIT, see `public/bootstrap-icons-LICENSE.txt`).

Run `npm test` for story logic, `npm run typecheck` for TypeScript and `npm run test:e2e` for Chromium and WebKit after `npx playwright install chromium webkit`.
`npm run build` then `npm run preview` serves the public example at `/` and `/?demo=logos`.

The compact wordmark is from [HIBP Branding](https://github.com/HaveIBeenPwned/Branding) under [BSD 3-Clause](public/brand/LICENSE.txt).
The standalone [Rewind wordmark](public/brand/Rewind.svg) uses outlined Switzer Bold Italic lettering. Switzer copyright and trademarks belong to Indian Type Foundry.
Local Switzer files are not redistributed in Git. For matching typography, obtain the webfonts from [Fontshare](https://www.fontshare.com/fonts/switzer) under its terms.
Place `Switzer-400-normal.woff2`, `Switzer-500-normal.woff2`, `Switzer-700-normal.woff2` and `Switzer-700-italic.woff2` in `public/fonts` for local use.
Without these the browser uses its sans-serif fallback. Review rights before deploying any fonts from that folder.
Public breach metadata: [Have I Been Pwned](https://haveibeenpwned.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), aggregated by month and data type.

## Working here

New Copilot CLI sessions in a trusted checkout default to [GPT-6.3 Astra](.github/copilot/settings.json).

Use the [design](.agents/skills/rewind-design/SKILL.md), [motion](.agents/skills/rewind-motion/SKILL.md) and [storytelling](.agents/skills/rewind-storytelling/SKILL.md) skills together for a new scene.
The HIBP brand guide, API contract and Rewind privacy rules take precedence over generic skill suggestions.
Use synthetic data for all committed examples, screenshots and tests.
Keep private handoffs and histories out of Git, public assets, build inputs and external tools.

The prototype uses strict TypeScript, Vite, semantic HTML, CSS, SVG and GSAP.
The future Cloudflare Pages configuration is production branch `main`, repository root, build command `npm run build`, output directory `dist`.
Publish only inspected production output, never the repository root.
Before enabling previews or production, check for private data, development fixtures, inspectors, credentials and unintended network requests.

## Vendored skills

- [GreenSock](https://github.com/greensock/gsap-skills/tree/aed9cfd3277740755f6bfc1155c7aa645403b760/skills) ([MIT](.agents/skills/LICENSE-GSAP)): start with core, timeline and performance.
  Core covers responsive motion. Use utilities and plugins selectively; React, frameworks and ScrollTrigger are references, not stack choices.
- [Anthropic frontend design](https://github.com/anthropics/skills/tree/c82f95bc9d46711013adb11f692bcd915f559ce0/skills/frontend-design) ([Apache 2.0](.agents/skills/frontend-design/LICENSE.txt)): critique typography, hierarchy and composition within HIBP's identity.
- OpenAI [frontend app builder](https://github.com/openai/plugins/tree/31d70cc1dabdeb08f4e12e9b2209de4d262e7f96/plugins/build-web-apps) and [D3 data visualisation](https://github.com/openai/plugins/tree/31d70cc1dabdeb08f4e12e9b2209de4d262e7f96/plugins/build-web-data-visualization) ([MIT per plugin manifests](.agents/LICENSE-OpenAI)): use the former for visual review, not automatic image generation or framework selection.
  Use D3 only for justified geometry or scales, not a second animation clock.
  Shared foundations are included; optional sibling skills for diagrams and scroll narratives are not required.

These licences cover the skill material, not runtime libraries, fonts or brand assets.
