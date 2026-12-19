# Axis Commons Male Base Walk Cycle

User-supplied transparent male base character spritesheet, organized by character and animation:

```text
walk/
  axis-commons-male-base-walk.png
  axis-commons-male-base-walk.json
  frames/       Individual transparent frame images
  previews/     Direction GIFs and contact sheet
```

## Atlas layout

- Frame size: 128 x 128 px
- Grid: 6 columns x 8 rows
- Rows: south, south-west, west, north-west, north, north-east, east, south-east
- Columns: walk frames 0-5
- Foot pivot: x 0.5, y 0.92
- Playback: 8 fps, loop while walking

The male atlas is retained for future character customization. The current game uses the matching female base walk cycle for every player and does not expose a character picker. Both bases share the same frame layout, anchor, and feet baseline.

Frames are named `male-base-south-0` through `male-base-south-5`, and similarly for each direction.

`previews/contact-sheet.png` shows the full sheet. Direction GIF previews are alongside it.

The supplied pack does not include separate license or attribution terms. Cosmetics shown in the original reference are not aligned animation layers and are not included as equipable sprites.
