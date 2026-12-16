# Produce a wordless identity

Work in the Runes checkout. Keep each project's inputs in `.local/artwork/<slug>/`.
Use a unique lowercase slug with digits and hyphens. Never overwrite another concept.
A draft needs no catalog entry. Keep private work out of the public tree.

## Draw the sources

Create the mark by hand with SVG paths after the art study.
Reduce it to a silhouette with deliberate counters, spacing and optical weight.
Align its center of mass with the icon, even if the bounding box disagrees.
Compare the silhouette with the chosen artwork. Correct any drift before exporting.
Do not embed a bitmap in an SVG or mechanically trace its glints and shadows.

Only `mark.svg` is required. Use a square canvas with a transparent background.
Start the SVG with a root element and a double-quoted `viewBox="0 0 800 800"` or another square size.
Draw a single compound path with a six-digit dark fill. Use one self-closing path and no transform.
The following example illustrates the file format only.

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800"><path fill="#101018" fill-rule="evenodd" d="M400 48L752 400L400 752L48 400Z M400 216L216 400L400 584L584 400Z"/></svg>
```

Add sources where they improve the actual result.

| File | Purpose |
| --- | --- |
| `micro.svg` | Redraw the same symbol for 16 and 32 pixels. Open the gaps or remove a secondary element. Use the same format as the master. |
| `color.svg` | Draw a transparent vector edition that reads on paper, using paths, groups or local gradients. Use an explicit square viewBox. |
| `art.png` | Use the image generator with the selected image as a reference. Request an isolated square transparent mark, including any holes. Inspect the edges on light and dark fields. |
| `field.txt` | Set the background to a six-digit hex color with a leading #. The default is dark. |
| `cover.png` | Create a wide, wordless scene with the same reference and silhouette for presentation and social use. |
| `github.png`, `x.png` | Supply approved square compositions at 500 and 400 pixels if the automatic framing needs correction. |
| `repository.png`, `header.png` | Supply custom 1280×640 and 1500×500 compositions if the widescreen crop needs art direction. |

Use a memorable physical setting for the cover when it strengthens the idea.
Keep the clean symbol separate. Inspect foreground, texture and scene for extra text and inconsistent contours.
Use artwork that the owner can share. The Recall sources in `brand/artwork/recall/` demonstrate the formats.
They are not starting artwork for other projects.

## Render and revise

Run `pnpm install --frozen-lockfile` if the checkout lacks dependencies.
Run `pnpm logo .local/artwork/<slug> --native` with Xcode and Icon Composer on macOS.
On other hosts, omit `--native`. If the native tool fails, report the failure and render the portable pack.
The command processes only that directory. It writes `preview.png` and `<slug>.zip` in `.local/logos/<slug>/`.
Use the files from a successful run only.

Open the preview. Look at the actual pixels, then view the small sizes at 100%.
Compare the large mark, reversed ink, square, circular crop, presentation, and the tiny symbol.
Find the feature you named during selection in each version.
If it disappears at 16 or 32 pixels, redraw it in `micro.svg` and render those sizes again.
Inspect the app on default, dark and tinted backgrounds when native previews are available.
If tint erases highlights, use the contour layer in the Icon Composer document.

If the icon shows different states, name the feature that stays fixed and the detail that changes.
For example, the headband keeps its shape while the ear pads switch from hollow to solid.
Inspect each state on its own at the displayed size on light and dark backgrounds.
Switch between states. Make sure that the changing detail remains clear and the mark stays recognizable.
A count of changed pixels across the whole image cannot tell you whether that detail survived.

Check the design in context before choosing a background.
Start with transparent artwork on a light page. On a saturated slide, try the inverse silhouette beside light type.
Give standalone icons their own field when the crop or system mask needs it.
Use a single-color mark on paper when only a silhouette is available.
Inspect the full layout with the surrounding text on both desktop and phone.
When access to the actual page is unavailable, show a representative mockup and identify it as such.
The preview shows a simulated circular crop. It cannot establish how a live profile renders.
Use the owner's approved source files for corrections. Never patch the ZIP by hand.

## Adopt a selected mark

Only after the owner approves catalog inclusion, copy the source files to `brand/artwork/<slug>/`.
Preserve the project's slug and source. Set `artwork` to true and omit `grid` and `signal`.
Use the metadata fields from the Recall entry. Show the owner any proposed public wording.
Run `pnpm check` and inspect the catalog and downloads.
Use `$apply-rune-brand` for authorized changes in a consumer repository.
Keep publication, external account settings and release decisions separate from concept approval.
