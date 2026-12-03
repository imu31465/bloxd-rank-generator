# bloxd.io Store & Block Pass — Recreation & Customizer

An unofficial, fan-made recreation of the bloxd.io store and Block Pass menus,
with a customizer panel that lets you edit ranks, perks, colors, the 3D
character's skin, cosmetics, cape and pet, and the full Block Pass reward
track — then export the result as a PNG image.

## Usage

1. Open `index.html` in a browser (or serve the folder with any static file
   server).
2. The page opens on the HyperRank detail view — drag the 3D character to
   rotate it, just like the original. The editor panel sits on the left and
   the game view moves over, so the two never overlap.
3. Tabs:
   - **基本 (Basic)** — rank name, subscribe text, discount badge, price,
     wallet, nametag text and name color, Store tab "NEW" badge
   - **ランク (Ranks)** — add, duplicate, rename or delete ranks. Every rank
     gets its own tile on the store home page; click a tile to open its
     detail page
   - **配色 (Colors)** — page gradient and perk number colors (6 presets)
   - **スキン (Skin)** — all 11 cosmetic slots (skin, hair, eyebrows, eyes,
     hat, back, top, hands, bottom, shoes, cape) plus a pet tab
   - **特典 (Perks)** — perk groups, items, icons (225 Font Awesome icons),
     Free / Hyper values, the small perk tiles, the perk list shown on the
     store-home rank tile, and the Block Pass teaser tile on the detail page
   - **BlockPass** — the whole Block Pass screen: title, current tier, XP
     text and progress bar, time left, ticket names, HyperRank ownership
     (unlocks the Hyper rail), claimed tiers, unlock-all button, every
     tier's Hyper and Free rewards (cosmetics, layered character pieces,
     pack effects, XP boosts, game currencies, gem bonuses), and the bottom
     promo banner
4. The top menu tabs work like the game: **Block Pass** opens the Block Pass
   screen, **Store** opens the store home (gem bundles, rank tiles, packs,
   characters). The back button on a rank detail page returns to the store
   home.
5. "🎲 Random" generates a random configuration; "画像を保存 (PNG)" exports
   the currently visible screen as a 2x-resolution PNG.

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

The store home and Block Pass screens are built from the original DOM and
CSS (captured from the live game): the same section dividers, gem bundle
tiles, rank tile layout, reward track with its sticky final-reward column,
tickets, tier nodes and road progress.

While the editor panel is open, the game view is uniformly scaled so both
fit side by side; PNG export temporarily restores the full-size layout so
exports are pixel-faithful. The animated rainbow "Store" tab label is
flattened to a solid color during export because html2canvas cannot render
`background-clip: text`.

## Not affiliated

This is an unofficial fan project made for fun and is not affiliated with or
endorsed by bloxd.io. All game content, names and assets belong to their
respective owners.
