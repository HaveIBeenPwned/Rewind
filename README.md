# Rewind

Rewind is a local interactive prototype of a breach history for one email address, using [Have I Been Pwned](https://haveibeenpwned.com/) metadata.
It doesn't collect an address, perform account lookups or issue share links.

## Run locally

Use Node 22.12+ and npm. Run `npm ci`, then `npm run dev` and open <http://127.0.0.1:5173/>.
The default story is synthetic and works offline. Choose **Play with sound** to start the music and story together, or mute before starting.
Choose **View summary** to skip playback.
The waveform menu selects one of three locally hosted Suno instrumentals: Packet Rush (drum & bass), Cache Money (cyber funk) or Iron Signal (cinematic rock).
Switch during playback to crossfade without restarting the story. The sound toggle mutes both music and reveal effects.
Arrow keys change scene, Space pauses outside controls, and dragging the progress bar pauses at that point.
The question reveals its answer automatically. Stories aim for about a minute when the data supports enough distinct facts.
Sparse histories finish sooner. Reduced motion settles each scene immediately and waits for manual navigation.

**Demo · Settings** selects a synthetic history, an independent recipient preview, playback speed or a scene.
Expand Story evidence to inspect the selection. Public catalogue mode fetches the full HIBP catalogue and joins two fixed public examples by `Name`, not an individual's matches.
Live data is separate from deterministic tests.

For a logo-led public example, run `npm run logos` once before starting Vite, then open <http://127.0.0.1:5173/?demo=logos>.

`npm run icons` refreshes the offline data class icons from the [HIBP descriptions catalogue](https://haveibeenpwned.com/api/v3/dataClasses/descriptions).
The generated snapshot uses `icons.bi` with Bootstrap Icons (MIT, see `public/bootstrap-icons-LICENSE.txt`).
The command caches a fixed set of public HIBP records and PNGs in an ignored development-only file.
These examples are unrelated to any individual. The marks belong to their respective owners; check permissions before distributing them.
The browser makes no company-specific requests.

To try a local history, use the private file picker with a JSON array of `{ "id": "demo-1", "month": "2020-06", "classes": ["Email addresses"] }` objects.
Dates and class arrays can be `null` for unknowns. The snapshot month comes from the browser's UTC clock.
Use only approved inputs: the local picker assumes the owner has authorised the entire selection.
Files are read into memory, not uploaded or persisted. Refresh to return to the demo.
Only include an optional `approvedName` when you have explicitly authorised display of that company's logo and verified its exact HIBP `Name`.
It must exist in the local public pack. Anonymous rows remain unbranded; never infer a company from its date or data types.

Run `npm test` for story logic, `npm run typecheck` for TypeScript and `npm run test:e2e` for Chromium and WebKit after `npx playwright install chromium webkit`.
`npm run build` then `npm run preview` serves the production shell only. It intentionally has no story provider or demo controls.

The compact wordmark is from [HIBP Branding](https://github.com/HaveIBeenPwned/Branding) under [BSD 3-Clause](public/brand/LICENSE.txt).
Local Switzer files are not redistributed in Git. For matching typography, obtain the webfonts from [Fontshare](https://www.fontshare.com/fonts/switzer) under its terms.
Place `Switzer-400-normal.woff2`, `Switzer-500-normal.woff2`, `Switzer-700-normal.woff2` and `Switzer-700-italic.woff2` in `public/fonts` for local use.
Without these the browser uses its sans-serif fallback. Review rights before deploying any fonts from that folder.
Public breach metadata: [Have I Been Pwned](https://haveibeenpwned.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), aggregated by month and data type.

## Working here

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
