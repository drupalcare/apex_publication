# APEX Publication

Editorial / magazine sub-theme for [APEX](https://www.drupal.org/project/apex). Featured-story hero + secondary 3-up grid + section-curated columns homepage with three landing layouts (article long-form, author bio, section index). Targets newspapers, online magazines, long-form publications, and blogs that think they're magazines.

## Overview

apex_publication is the catalog's editorial gravitas sub-theme. Per the [APEX Sub-Theme Catalog](../../docs/planning/APEX-SUBTHEME-CATALOG.md):

- **Audience**: newspapers, online magazines, long-form publications
- **Visual identity**: serif body + display (Source Serif Pro / Charter / Georgia), sans UI (Inter), high-contrast monochrome + editorial-red accent (`#dc2626`), dense indices, generous reading
- **Homepage archetype**: Editorial / Magazine (featured story + 3-up secondary + section columns)
- **Landing layouts**: article long-form, author bio, section / issue index
- **Content emphasis**: article, person (author), announcement (issue / breaking), case_study (long-form features)

apex_publication is the W5 Phase C validation sub-theme — the maximally-distinct second example after apex_studio. If the [sub-theme contract](../../docs/architecture/sub-theme-contract.md) handles editorial/magazine layout cleanly after handling Hero+Features+CTA (apex_studio), the contract is generalizable to the remaining 10 verticals.

## Audience

Sites that need APEX's design-token rigor *and* editorial gravitas. Drupal already powers BBC, The Economist, Reuters, Al Jazeera, and Hindustan Times — the audience research backs editorial verticals as the highest credibility-per-effort segment of the catalog. Subscription/paywall workflows, AI summary slots, audio-version slots, and reader-retention chrome are first-class concerns.

## Visual identity

| Aspect | Choice |
|---|---|
| Body / display font | Serif (Source Serif Pro; Charter / Georgia / Times fallback) |
| UI / utility font | Sans-serif (Inter; system fallback) |
| Type scale | Reading-first (66ch reading column, fluid display sizes via `clamp()`) |
| Palette | High-contrast monochrome with editorial red accent (`#dc2626`; overridable via `apex_schemes`) |
| Density | Dense in indices, generous in articles (line-height 1.7 reading, 1.4 indices) |
| Layout direction | LTR + RTL via logical properties |

## Layouts

### Homepage — Editorial / Magazine

Region map per the catalog:

```
[apex_top_bar — date + section quick-nav]
[apex_header — masthead]
[apex_main_navigation — section-led]
[apex_hero — featured story (large image + headline + dek)]
[apex_content_pre — secondary stories (3-up grid)]
[apex_content — section-curated stories, by-column]
[apex_content_post — most-read + opinion]
[apex_sidebar — newsletter signup + podcast strip]
[apex_footer — sections + about + advertise]
```

### Landing layouts

| Archetype | Drupal template | Content type |
|---|---|---|
| Article / long-form | `node--apex-article--full.html.twig` | apex_article |
| Author bio | `node--apex-person--full.html.twig` | apex_person |
| Section / issue index | `views-view--apex-section.html.twig` | apex_article (filtered) |

## SDC components

Per the catalog spec — 5 components ship with apex_publication:

- `apex-publication-masthead` — three-row editorial header (utility / brand / nav) with sticky-on-scroll-up
- `apex-publication-feature-card` — lead-story card in three sizes (large hero / medium grid / small most-read)
- `apex-publication-byline` — author + role + section + date + reading-time chrome
- `apex-publication-pull-quote` — typography-forward break-out with inline / side placement
- `apex-publication-section-strip` — curated section header for homepage and section-index pages

Components live in `components/<name>/` per the [sub-theme contract](../../docs/architecture/sub-theme-contract.md#sdc-components-contract). Each ships a `.component.yml` schema, `.twig` template, and component-scoped `.css`.

## Demo content

apex_publication's demo content pack (`content/`) imports ~50 nodes via `drush apex:import-demo apex_publication` once the manifest is finalized:

| Content type | Count |
|---|---|
| apex_article | 25 (across 5 sections) |
| apex_person (authors) | 8 |
| apex_announcement | 5 |
| apex_case_study (long-form features) | 7 |
| apex_page (about / advertise / etc.) | 5 |

## Installation

```bash
composer require drupal/apex_publication
drush theme:enable apex_publication
drush config:set system.theme default apex_publication
drush cr
```

The sub-theme **automatically enables every APEX module** the parent theme depends on.

To install the demo content pack:

```bash
drush apex:import-demo apex_publication   # Drush command shipped by W5 Phase A scaffolding
```

## Customization

Per the [APEX cascade-layer contract](../../docs/architecture/css-cascade-layers.md):

- **Plain CSS** in this sub-theme beats every `@layer apex.*` rule. Brand assertions (typography pair, accent color, reading measure) go here.
- **Layered CSS** (`@layer apex.base`, `@layer apex.components`, etc.) opts into a default that admin Live Editor / modules can override.

apex_publication's typography and accent live as plain CSS in `css/base/variables.css`; element baselines (link underlines, blockquote prominence, drop-cap) live in `@layer apex.base` so admin overrides can soften them per editorial line.

## Dependencies

- Drupal core `^11.1`
- `apex_theme` (parent theme — auto-pulls every APEX module the parent depends on)

## Screenshots

_Pending Phase 5 docs polish per [W2 v1-readiness](../../docs/planning/workstreams/2-apex-v1-readiness.md)._

## Changelog

See [CHANGELOG.md](./CHANGELOG.md).

## Troubleshooting

_Pending Phase 5 docs polish. For now, see [APEX-KNOWLEDGE-BASE.md](../../docs/APEX-KNOWLEDGE-BASE.md) and the [APEX briefing](../../docs/APEX-BRIEFING.md)._

## License

GPL-2.0-or-later. Part of the [APEX](https://www.drupal.org/project/apex) design system. Sub-themes are FREE per the [APEX commercial structure](../../docs/planning/workstreams/INDEX.md#commercial-structure-locked-expanded-2026-04-26) — more sub-themes = stronger sales funnel for the paid `apex_builder`.
