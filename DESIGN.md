# Design System — Comunidad Kasaychi (Inti Churi)

## Visual Direction & Ethos

**Dark Andean Páramo Night, Living Community & Artisanal Tradition.**
The interface uses an atmospheric, low-glare dark palette inspired by the nocturnal páramo forest, fertile high-altitude earth, and sunlit harvest wheat of the Kasaychi territory (3,000–3,400 m.s.n.m. in Guaranda, Ecuador). It rejects multi-color rainbow strips and harsh white backgrounds in favor of a calm, tactile 4-tier dark surface elevation system.

---

## Dark Surface Elevation & Color Roles

| Semantic Token | Hex | Role & Usage | WCAG Contrast |
|---|---|---|---|
| `--color-paper` (`bg-paper`) | `#0E1712` | Level 0 — Base page canvas (Deep Páramo Night / Obsidian Forest) | 15.8:1 vs `#F2EFE9` |
| `--color-surface` (`bg-white` remapped) | `#15221A` | Level 1 — Elevated sections, drawers, and modals | 13.4:1 vs `#F2EFE9` |
| `--color-surface-card` (`bg-stone-100`) | `#1B2B21` | Level 2 — Interactive cards, form inputs, and secondary buttons | 11.8:1 vs `#F2EFE9` |
| `--color-institutional-blue` | `#1F3327` | Level 3 — Highlighted forest containers, hero backdrops, and footer | 10.9:1 vs `#F2EFE9` |
| `--color-ancestral-gold` | `#9A5527` | Primary solid CTA button fill (`text-white`) & active borders | 5.35:1 vs `#FFFFFF` |
| `--color-andean-wheat` | `#DFA960` | Primary accent text, icons, ratings, and section labels on dark surfaces | 8.9:1 on `#0E1712` |
| Primary Foreground | `#F2EFE9` | Warm raw-wool cream for headings and primary copy | 15.8:1 on `#0E1712` |
| Secondary Foreground | `#C8C2B6` | Warm stone for narrative paragraphs and product descriptions | 10.2:1 on `#0E1712` |
| Muted Foreground | `#9E9689` | Warm ash for captions, SKUs, and metadata | 5.9:1 on `#0E1712` |
| Structural Border | `#283A2F` | Subtle mossy-stone hairlines separating sections and cards | Structural |

### Color Restraint Rules
- **No multi-color rainbow bars**: Dividers and top borders use single-tone terracotta/ochre (`#9A5527`) or mossy-stone (`#283A2F`) hairlines.
- **Maximum 3 chromatic families per viewport**: Deep Páramo Night/Forest green surfaces + Warm Raw-Wool/Stone text + Terracotta/Golden-Wheat accents.

---

## Typography

- **Headings & UI Controls (`--font-family-sans`)**: `Source Sans 3` — warm humanist sans-serif for titles, navigation, filters, and data labels.
- **Narrative & Editorial Copy (`--font-family-serif`)**: `Lora` — warm editorial serif for historical narratives, community quotes, and product descriptions (65–75ch comfortable reading measure).
