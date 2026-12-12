# Rewind

Rewind is a planned interactive history of breaches for one email address, using [Have I Been Pwned](https://haveibeenpwned.com/) data.
This repository contains agent skills only. There is no application to run yet.

## Working here

Use the [design](.agents/skills/rewind-design/SKILL.md), [motion](.agents/skills/rewind-motion/SKILL.md) and [storytelling](.agents/skills/rewind-storytelling/SKILL.md) skills together for a new scene.
The HIBP brand guide, API contract and Rewind privacy rules take precedence over generic skill suggestions.
Use synthetic data for all committed examples, screenshots and tests.
Keep private handoffs and histories out of Git, public assets, build inputs and external tools.

The intended stack is strict TypeScript, Vite, semantic HTML, CSS, SVG and GSAP.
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
