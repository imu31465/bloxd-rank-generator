# HyperRank Store Page — Recreation & Customizer

An unofficial, fan-made recreation of the bloxd.io HyperRank store page, with a
customizer panel that lets you edit the rank name, perks, colors, the 3D
character's skin, cosmetics, cape and pet — then export the result as a PNG
image.

## Usage

1. Open `index.html` in a browser (or serve the folder with any static file
   server).
2. The page shows the HyperRank store layout with a 3D character on the left —
   drag it to rotate, just like the original.
3. Use the "◀" button to open or hide the customizer panel.
4. Tabs:
   - **Basic** — rank name, subscribe text, discount badge, price, wallet,
     nametag text and name color
   - **Colors** — page gradient and perk number colors (6 presets)
   - **Skin** — all 11 cosmetic slots (skin, hair, eyebrows, eyes, hat, back,
     top, hands, bottom, shoes, cape) plus pets
   - **Perks** — edit perk groups, items, icons (225 Font Awesome icons) and
     Free / Hyper values
   - **Block Pass** — edit reward tiles and the "+N" badge
5. "🎲 Random" generates a random configuration; "Save PNG" exports the page
   as a 2x-resolution PNG.

## Rendering details

The 3D character preview reproduces the original renderer closely:

- Babylon.js scene with the same camera framing (yaw 0.61π, pitch π/2.05,
  radius 33) and the same worn-height-based camera rise
- The player model with its atlas-based skin compositing, in the original
  tile order
- Cosmetic attachments (hats, full-body sets like the snowman, skis, capes,
  pets) placed on the matching player nodes, using the original definitions
  and positioning math
- The HyperRank nametag drawn to the original spec: gradient lightning badge,
  JetBrains Mono ExtraBold name with 4-direction text shadow, and the original
  plane sizing formula
- Pets bob and play their fly animation

## Not affiliated

This is an unofficial fan project made for fun and is not affiliated with or
endorsed by bloxd.io. All game content, names and assets belong to their
respective owners.
