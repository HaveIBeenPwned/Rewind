---
name: rewind-storytelling
description: Use for Rewind HIBP metadata, audience privacy, breach aggregation, insight eligibility, narrative selection, copy and regression cases.
---

# Select a story from evidence

## Establish scope first

Use synthetic fixtures offline. Keep private histories outside source control, production imports, screenshots, logs and external requests.
Do not collect an email, put keys in the browser, perform account searches or issue live links in the prototype.
Simulate recipients with independent approved inputs. Rebuild facts, DOM, accessible detail and assets from that scope alone.
If only an aggregate is approved, never deliver the underlying events. Hiding elements is not filtering.

Consult [HIBP API v3](https://haveibeenpwned.com/API/v3) for the separate public metadata mode.
Fetch `GET https://haveibeenpwned.com/api/v3/breaches` once and join trusted public IDs by `Name`, never by `Title`.
The catalogue does not identify anyone's matches. Avoid selection-specific asset requests.
Use `BreachDate`, not `AddedDate`; treat titles as plain text and never inject description HTML.
Validate responses, support cancellation, respect `Retry-After` when supplied and offer retry.
Report unresolved IDs locally. Partial, unavailable and valid empty selections are different states.
Require explicit inclusion rules for flagged datasets before release.
Visibly credit and link [Have I Been Pwned](https://haveibeenpwned.com/) wherever its data appears under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Compute before writing

- Deduplicate eligible IDs, flag conflicting duplicates and count each `DataClasses` value once per breach.
  Breadth is the union size. Include email in totals but not surprise rankings.
  Unknown dates, classes or sizes suppress dependent claims. Never sum `PwnCount` as unique people.
- Group tied months. Use `12 * year + month - 1` for month indices.
  Span is the endpoint difference; a completed gap excludes both endpoints.
  Count consecutive distinct calendar years inclusively, preserving ties. Label partial years to date using an explicit snapshot month.
- Compare equal disjoint windows without splitting tied months. Distinguish a draw from a strict overtake.
  Require a dated baseline and denominator for percentiles. Never invent a risk score.

## Edit and verify

Record eligibility, reason, evidence, denominator, conflicts and time cost for every candidate.
Select distinct supported facts under a duration budget, breaking editorial ties by stable ID.
The same scope, snapshot, as-of month and rules version must yield the same sequence at every viewport.
Keep questions and answers together and avoid spoilers in labels.

Use plain Australian English, personal language only for owners and neutral wording for recipients.
Say "breaches included passwords", not "your passwords leaked".
Show "Counts describe breaches. Individual records vary."
Avoid blame, jokes about exposure and guarantees of safety.
Close with a static breakdown, replay and a route to HIBP.

Exercise synthetic histories of 0, 1, 2, 10, 35, 100 and 250 events.
Only a complete empty result warrants a scoped no-match message. Spotlight one match without ranking it.
Shuffle tied months, repeat classes, remove metadata and switch audiences. Check that unsupported facts disappear and private details never persist.
