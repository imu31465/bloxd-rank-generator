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
3. The panel is split into two top-level tabs that follow the game screen:
   - **Store** — 基本 (rank name, subscribe text, discount badge, price,
     wallet, NEW badge — each with the colours of that exact part right
     next to its text input: rank-name text, subscribe/buy buttons, SAVE
     badge background & text), ランク (add, duplicate, rename or delete
     ranks — every rank gets its own tile on the store home page — plus
     the selected rank's gradient, tile border and 6 colour presets),
     ネームタグ (name text, the original 11-colour palette plus a custom
     H/S/L-slider colour picker, HyperRank badge on/off, badge gradient
     colours, nametag background colour), 画面 (whole-screen background
     colours — top/bottom for a vertical gradient — the top menu bar and
     the store-wide decorations: gold accents, bonus badge, sale banner,
     close button), スキン (all 11 cosmetic
     slots and pets), 特典 (the game perk comparison groups and their
     colours: group headings, rank values, free-tier values), タイル (the
     small perk tiles on the detail page and their colours: tile
     background, icon, icon frame, label and sub-text), タイル特典 (the
     perk list inside each rank tile on the store home), BP紹介 (the
     Block Pass teaser tile: title, notes, rewards)
   - **BlockPass** — 進捗 (title, tier, XP, progress bar — all linked
     bidirectionally: XP fills the bar, a full bar rolls into the next
     tier up to tier 20, total XP jumps anywhere, and the XP text stays
     in sync in the `123 / 1400 XP` format), 報酬 (every tier's Hyper and
     Free rewards, also selectable by clicking a column in the game),
     チケット (ticket names, HyperRank ownership, claimed tiers,
     unlock-all price), プロモ (the bottom banner: High Society pack ad
     or the HyperRank SuperRank ad, with editable texts)
4. Canva-style editing: hover an editable area in the game view and it gets
   a dashed highlight with a label (the nametag highlight tracks the real
   3D nametag, even while rotating); click it and the left panel jumps to
   (and flashes) the matching input. The wheel scrolls the Block Pass
   reward track horizontally, like the game. The highlight box follows its
   element through scrolls and re-renders instead of getting stuck, and
   clears when the screen changes. Editable down to small parts: top menu
   tabs (name + Block Pass emoji), everything inside each rank tile
   (title, subscribe label, discount badge, price, perk list, character
   preview), every Block Pass header part (tier badge, XP bar text, next
   tier, time left, hint, guest note), ticket names, single tier rewards
   (Hyper or Free rail) and tier numbers.
5. Direct manipulation: fields that hold several items — perk tiles, rank
   tiles, perk groups, Block Pass teaser rewards and Block Pass track
   columns, plus every list row in the panel — can be reordered by
   dragging (drag the ⠿ grip in panel rows; drag the item itself in the
   game view, while 編集 mode is on), and right-clicking an item
   duplicates it. Right-clicking also offers ランダム生成 scoped to the
   smallest part under the cursor (a single tier reward, one tab name,
   one perk row, …).
6. Every dropdown is a custom menu with previews — images for cosmetic
   and character choices, icon previews for icon/type pickers, colour
   swatches for styles, effects and XP multipliers — so you can see what
   you are picking before you pick it.
7. 日本語 / English: the JA/EN switch in the panel header flips the whole
   editor UI. The choice is stored in a cookie (and localStorage) and
   restored on the next visit.
8. Saving: the bottom-right dock expands on hover with 画像を保存 (PNG) and
   画像をクリップボードにコピー. Exports are rendered from an offscreen copy
   of the game view, so the page never jumps or rescales while saving.
   Ctrl/Cmd+S also saves.
9. Every edit is auto-saved to localStorage and restored on reload — close
   the tab mid-edit and nothing is lost. リセット clears it and restores
   the defaults.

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
tickets, tier nodes and road progress. The rank tiles on the store home
match the current live game: both the SuperRank and HyperRank tiles show
the 3D character preview on the right with its nametag, and the two tiles
share the same height.

While the editor panel is open, the game view is uniformly scaled so both
fit side by side; PNG export temporarily restores the full-size layout so
exports are pixel-faithful. The animated rainbow "Store" tab label is
flattened to a solid color during export because html2canvas cannot render
`background-clip: text`.

## Not affiliated

This is an unofficial fan project made for fun and is not affiliated with or
endorsed by bloxd.io. All game content, names and assets belong to their
respective owners.
