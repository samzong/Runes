# Brand system

## Original artwork

For a new logo, start with [design-logo](../.agents/skills/design-logo/SKILL.md).
The product determines the visual idea. The owner selects the design before it enters the catalog.
Keep a recognizable silhouette across the full artwork, single-color drawing and small icon.

Store approved source files in `brand/artwork/<slug>/` and set `artwork` to true in the catalog.
The [production guide](../.agents/skills/design-logo/references/production.md) defines the inputs.
These projects use wordless layouts, including the horizontal and stacked formats.

## Grid alphabet

The remaining construction, palette and typography rules describe the grid alphabet and the Runes website.
They do not constrain original artwork.
Each grid character uses the same contract:

- 64×64 view box
- 7×7 binary grid
- 8-unit modules
- 4-unit outer padding
- Orthogonal edges only
- No curves, gradients, shadows, or optical effects in the canonical mark
- One canonical color; at most one signal color in application variants

Each character must remain recognizable at 16 pixels. If a concept only works through fine detail, it does not belong in this alphabet.

## Identity hierarchy

1. The Rune is the invariant identity.
2. The mono mark is the canonical master.
3. The signal color identifies an active cell, path, or junction.
4. The field color identifies context or product surface.
5. Platform masks and effects belong to the operating system, never to the master geometry.

This hierarchy lets menu bar icons stay black and transparent while social avatars, app icons, and slides can carry strong color without becoming different logos.

## Color roles

| Token | Value | Role |
| --- | --- | --- |
| Ink | `#0A0A09` | Canonical mark, text, structural line |
| Paper | `#F2F0E9` | Neutral field and documentation surface |
| Field Blue | `#225CFF` | Default product field and system identity |
| Signal Acid | `#D8FF38` | Active cell, state, or junction |
| Signal Orange | `#FF5A36` | Warm high-energy project family |
| Electric Violet | `#7B61FF` | Experimental or model-oriented family |

Color is never the only carrier of identity. Every Rune must pass in one color before receiving an accent.

## Typography

Wordmarks use Ubuntu Mono 700 converted to SVG paths during generation. The output has no runtime font dependency and stays stable across platforms.

Interfaces use the same monospaced voice for labels, measurements, metadata, and controls. Large display copy is compact, blunt, and technical. Decorative pseudo-terminal copy, fake code, and ornamental gradients are outside the system.

## Composition

- Use hard borders, visible grids, and explicit alignment.
- Prefer high-contrast fields to decorative depth.
- Keep the Rune centered inside social and app safe areas.
- Use horizontal lockups when the project name must be read.
- Use stacked lockups only where height is available.
- Never distort, rotate, round, or outline the canonical Rune.
- Never pre-apply an operating-system icon mask.

## Naming and rationale

Each identity includes a short tagline and a design rationale. The rationale must explain the relationship between the project and the geometry without relying on a hidden initial, mascot, or generic software metaphor.

The catalog is the review surface for those decisions. A new Rune is incomplete until its geometry, rationale, and small-size behavior survive together.

## Website theme

`brand/theme.css` is the portable theme contract. A Runes-compatible site should use:

- Ink and paper as the structural base
- A single field color per major section
- Signal color only for selected, active, or diagnostic states
- Square product surfaces and modest rounding only for native controls
- Monospaced metadata and measurement labels
- Borders and grid rhythm instead of floating cards and soft shadows

The website may evolve independently, but the tokens and hierarchy above remain the shared family contract.
