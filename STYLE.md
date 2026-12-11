# Style

Editorial-restraint, quiet-luxury personal travel notebook & mobile-app aesthetic — designed to replace Apple Notes for trip planning without visual clutter or accidental edits. A cool PORCELAIN off-white `#f5f4f2` ground (a calm near-neutral with a faint cool undertone, NOT warm ivory) carries near-black `#17161a` ink, muted `#6b6a72` secondary text, a `#e3e1dd` hairline, and white `#ffffff` surfaces.

Because itinerary items use subtle pale category pills and optional highlighter tints, keeping the app chrome strictly neutral lets the trip schedule and place previews read like a calm editorial pocket guide. The single saturated brand accent is deep CLARET / OXBLOOD `#8a2233`, reserved strictly for active section tab underlines, active day chip indicator, primary CTAs, and the edit-mode pill; everything else stays neutral.

Type is a three-face system where hierarchy comes from FAMILY CONTRAST, size, and weight: a high-contrast DISPLAY SERIF (`Newsreader`) for trip titles and empty-state headers, a grotesk sans (`Inter` + system `PingFang TC`) for itinerary entries, notes, and checklists, and a MONOSPACE (`Space Mono`) reserved ONLY for 4-digit times (`0605–0713`), uppercase eyebrow micro-labels, dates, and packing progress counters.

Shape language is flat and refined: `8px`-radius pill buttons, `12px`-radius cards, and a floating "embedded UI" card lifted on a multi-layer soft shadow (soft drop + `0.5px` hairline ring + inset top highlight, NO hard border). No gradients anywhere, no second brand accent color, no glow, no ads — whitespace-heavy, calm, legible, and phone-first.

## Spec

- **Ground & Surfaces**: `#f5f4f2` cool porcelain ground, `#ffffff` cards / bottom sheet / header controls, `#efefec` note quote blocks.
- **Ink & Hairlines**: `#17161a` primary ink, `#6b6a72` muted secondary text, `#e3e1dd` hairline dividers.
- **Single Brand Accent**: `#8a2233` deep oxblood only (active section underline, active day indicator, primary CTA, edit toggle).
- **Category Pills (Itinerary Only)**: Pale tinted backgrounds with dark ink and small monochrome-matching Lucide icons — Transport (blue), Flight (indigo), Food (orange), Activity (green), Stay (purple), Confirmed (teal), Wishlist (pink). No gray background, no colorful emoji.
- **Highlighter Tints**: Subtle Apple Notes–style background tints (`none`, `yellow`, `pink`, `green`, `blue`) selectable only in Edit mode.
- **Typography**:
  - Display Serif: `Newsreader` (500 weight, `-0.02em` tracking) for trip titles.
  - UI Sans: `Inter` + `PingFang TC` / system sans for all itinerary text, notes, checklists, and forms.
  - Monospace: `Space Mono` strictly for 4-digit times (`0605–0713`), eyebrow labels, dates, and counters (`4/12`).
- **Elevation**:
  - `box-shadow: 0 2px 3px -1px rgba(0, 0, 0, 0.08), 0 0 0 0.5px rgba(23, 22, 26, 0.10), inset 0 1px 0 rgba(255, 255, 255, 0.9);`
- **Prohibitions**: No gradients, no second brand accent color, no neon/glow effects, no decorative stock photos, no colorful emojis in UI chrome.
