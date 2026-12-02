// Bloxd Rank Generator - app logic
'use strict';
const $ = (id) => document.getElementById(id);

// ---------- state ----------
const state = {
  rankName: 'HyperRank',
  skin: { skin: 'skin_0_6', eyes: 'eyes_0_1', eyebrows: 'eyebrows_2_2', head: 'head_2_4', hat: 'hat_none', body: 'body_0_4', legs: 'legs_0_1', shoes: 'shoes_0_1' },
  limitsTitle: 'Bigger limits',
  groups: [
    { title: 'Survival & Classic', sub: '', perks: [
      { icon: 'house', text: 'Homes', sub: '', free: '3', hyper: '7' },
      { icon: 'shield', text: 'Protectors', sub: '', free: '8', hyper: '16' },
      { icon: 'moon', text: 'Protector time', sub: 'Days while offline', free: '30', hyper: '90' }
    ]},
    { title: 'SMP', sub: 'also Skyblock & Worlds', perks: [
      { icon: 'market', text: 'Market listings', sub: '', free: '50', hyper: '120' },
      { icon: 'cart', text: 'Buy orders', sub: '', free: '30', hyper: '70' }
    ]},
    { title: '', sub: '', perks: [
      { icon: 'flag', text: 'Map vote power', sub: 'Session-based games, e.g. Bedwars', free: '×1', hyper: '×2' },
      { icon: 'grid', text: 'Plots', sub: '', free: '5', hyper: '12' },
      { icon: 'users', text: 'Friends', sub: '', free: '100', hyper: '200' }
    ]}
  ],
  tinyTiles: [
    { icon: 'palette', title: 'Colourful names', sub: "Pick your name's colour" },
    { icon: 'shirt', title: 'Unlock capes', sub: 'Wear any cape' },
    { icon: 'user', title: 'HyperRank nametag', sub: 'The logo by your name' },
    { icon: 'eyeslash', title: 'No adverts', sub: 'Play without breaks' }
  ],
  bpTitle: 'Block Pass · 🎅 Christmas: Hyper track',
  bpSub: '20 tiers · ends January 1',
  bpCount: '6 Hyper cosmetics',
  rewards: [
    { name: 'Reindeer Pet', url: PREV + 'pet_brown_reindeer_preview.png' },
    { name: 'Aurora Borealis Profile Effect', url: '', aurora: true },
    { name: 'Skis', url: PREV + 'shoes_21_preview.png' },
    { name: 'Chill Bill 4/4: Snow', url: PREV + 'character_snowman_preview.png' }
  ],
  rewardsMore: '+2',
  subPrice: '$11.99/month',
  save: 'Save 32%',
  buyLabel: 'Buy 30 days',
  buyPrice: '1,600',
  wallet: '1,600',
  rankTag: 'HyperRank',
  colors: { ...PRESETS.blue }
};

// ---------- svg helpers ----------
function iconSvg(name, size) {
  const p = ICONS[name] || ICONS.star;
  return '<svg viewBox="0 0 512 512" style="width:' + size + 'px;height:' + size + 'px"><path fill="currentColor" d="' + p + '"/></svg>';
}

// ---------- render preview ----------
function render() {
  // texts
  $('rankName').textContent = state.rankName;
  $('rankTag').textContent = state.rankTag;
  $('tabPass').textContent = '🎁 Block Pass';
  $('subLabel').textContent = 'Subscribe · ' + state.subPrice;
  $('saveBadge').textContent = state.save;
  $('buyLabel').textContent = state.buyLabel;
  $('buyPrice').textContent = state.buyPrice;
  $('walletVal').textContent = state.wallet;
  $('walletVal2').textContent = state.wallet;
  $('bpTitle').textContent = state.bpTitle;
  $('bpSub').textContent = state.bpSub;
  $('bpCount').textContent = state.bpCount;
  $('limitsTitle').textContent = state.limitsTitle;

  // colors
  const c = state.colors;
  const rp = $('rankPage');
  rp.style.setProperty('--grad0', c.grad0);
  rp.style.setProperty('--grad1', c.grad1);
  rp.style.setProperty('--grad2', c.grad2);
  rp.style.setProperty('--grad3', c.grad3);
  rp.style.setProperty('--hyper', c.hyper);
  rp.style.setProperty('--icon', c.icon);
  rp.style.setProperty('--tile', c.tile);
  // rank tag uses hyper color
  $('rankTag').style.color = c.hyper;

  // 3D stage repaint (falls back to 2D flat image if 3D fails)
  window.__getSkinState = () => ({ ...state.skin });
  if (window.__repaint3d) window.__repaint3d(state.skin);

  // benefit groups
  const bg = $('benefitGroups');
  bg.innerHTML = '';
  state.groups.forEach((g, gi) => {
    if (!g.title && !g.perks.length) return;
    const sec = document.createElement('section');
    sec.className = 'benefit-group';
    let html = '';
    if (g.title) html += '<h4>' + esc(g.title) + (g.sub ? ' <small>' + esc(g.sub) + '</small>' : '') + '</h4>';
    const ul = document.createElement('ul');
    ul.style.cssText = 'display:flex;flex-direction:column;gap:2.8px;list-style:none';
    g.perks.forEach((p, pi) => {
      ul.innerHTML += '<li class="benefit">' +
        '<span class="ic">' + iconSvg(p.icon, 22) + '</span>' +
        '<span class="tx"><b>' + esc(p.text) + '</b>' + (p.sub ? '<small>' + esc(p.sub) + '</small>' : '') + '</span>' +
        '<span class="fr">' + esc(p.free) + '</span>' +
        '<span class="ar">➜</span>' +
        '<span class="hy">' + esc(p.hyper) + '</span>' +
        '</li>';
    });
    sec.innerHTML = html;
    sec.appendChild(ul);
    bg.appendChild(sec);
  });

  // tiny tiles
  const tt = $('tinyTiles');
  tt.innerHTML = '';
  state.tinyTiles.forEach(t => {
    const d = document.createElement('div');
    d.className = 'perk-tile';
    d.innerHTML = '<span class="ic">' + iconSvg(t.icon, 26) + '</span><span><b>' + esc(t.title) + '</b><small>' + esc(t.sub) + '</small></span>';
    tt.appendChild(d);
  });

  // rewards
  const rw = $('bpRewards');
  rw.innerHTML = '';
  state.rewards.forEach(r => {
    const s = document.createElement('span');
    s.className = 'reward' + (r.aurora ? ' aurora' : '');
    s.title = r.name;
    if (r.aurora) {
      s.innerHTML = '<div class="aurora-bk"></div><div class="aurora-layers"><div class="curtain c1"></div><div class="curtain c2"></div><div class="curtain c3"></div></div><span class="aurora-sil">' + iconSvg('star', 26) + '</span>';
    } else if (r.url) {
      s.innerHTML = '<img src="' + esc(r.url) + '" alt="">';
    }
    rw.appendChild(s);
  });
  if (state.rewardsMore) {
    const m = document.createElement('span');
    m.className = 'reward more';
    m.textContent = state.rewardsMore;
    rw.appendChild(m);
  }
}

function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }

// ---------- fit preview to pane width ----------
function fitPreview() {
  const frame = document.querySelector('.preview-frame');
  const pw = frame.clientWidth;
  const scale = Math.min(1, pw / 1280);
  const rp = $('rankPage');
  rp.style.transform = 'scale(' + scale + ')';
  rp.style.height = (900 * scale) + 900 * (1 - scale) * 0 + 'px'; // placeholder, actual below
  frame.style.height = (900 * scale) + 'px';
}

// ---------- PNG export ----------
// Rebuilds the rank page as a canvas at 1:1 (1280 x H), mirroring the DOM layout.
// All skin textures are local (same-origin), so drawImage() keeps the canvas untainted.
async function exportPng() {
  const c = state.colors;
  const W = 1280;
  const totalH = $('rankPage').scrollHeight || 900;
  const H = Math.max(900, totalH);
  const canvas = document.createElement('canvas');
  canvas.width = W * 2; canvas.height = H * 2; // 2x for sharpness
  const x = canvas.getContext('2d');
  x.scale(2, 2);
  const FONT = '"Segoe UI", Verdana, "Trebuchet MS", "Helvetica Neue", sans-serif';
  x.textBaseline = 'middle';
  const imgCache = {};
  const loadImg = src => imgCache[src] || (imgCache[src] = new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('img ' + src)); i.src = src; }));
  const grad = (gx0, gy0, gx1, gy1, stops) => { const g = x.createLinearGradient(gx0, gy0, gx1, gy1); stops.forEach(s => g.addColorStop(s[0], s[1])); return g; };

  let y = 0;
  // --- tab bar (h 54) ---
  x.fillStyle = '#22283b'; x.fillRect(0, 0, W, 54);
  x.font = '600 18.2px ' + FONT;
  let tx = 10;
  x.fillStyle = '#fff';
  x.fillText('0', tx, 27); tx += 34;
  x.fillText('Settings', tx, 27); tx += 80;
  x.fillStyle = '#fff'; x.fillText('O', tx + 2, 27); tx += 24;
  x.fillText('Player', tx, 27); tx += 70;
  x.fillText('N', tx + 2, 27); tx += 24;
  x.fillText('Social', tx, 27); tx += 62;
  x.fillText('🎁 Block Pass', tx, 27); tx += 120;
  x.fillStyle = '#3c4b68'; x.fillRect(tx - 8, 0, 76, 54);
  x.fillStyle = '#ffb914'; x.fillText('Store', tx, 27); tx += 84;
  // wallet right
  try { const gem = await loadImg(GEM); x.drawImage(gem, W - 150, 16, 22, 22); } catch(e){}
  x.fillStyle = '#fff'; x.font = '600 16px ' + FONT;
  x.fillText(state.wallet, W - 124, 27);

  y = 54;
  // --- detail header (h 43.7) ---
  x.fillStyle = 'rgba(48,58,89,.35)'; x.fillRect(0, y, W, 43.7);
  x.fillStyle = '#f2f2f2'; x.font = '400 28px ' + FONT;
  x.fillText('←', 20, y + 22);
  x.fillStyle = '#fff'; x.font = '900 33.6px ' + FONT;
  x.fillText(state.rankName, 140, y + 22);
  try { const gem = await loadImg(GEM); x.drawImage(gem, W - 140, y + 12, 20, 20); } catch(e){}
  x.fillStyle = '#fff'; x.font = '600 16px ' + FONT;
  x.fillText(state.wallet, W - 114, y + 22);
  y += 43.7;

  // --- body background gradient over remaining height ---
  const bh = H - y;
  x.fillStyle = grad(0, y, W, H, [[0, c.grad0], [.58, c.grad1], [1, c.grad3]]);
  x.fillRect(0, y, W, bh);
  // radial gloss at 78% 42% of full page
  const cxp = W * .78, cyp = y + bh * .42;
  const rad = x.createRadialGradient(cxp, cyp, 0, cxp, cyp, W * .5);
  rad.addColorStop(0, c.grad2); rad.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = rad; x.fillRect(0, y, W, bh);

  // --- skin stage (left 485 x bh): draw the live 3D render snapshot if available ---
  const stageX = 22.4, stageY = y + 16.8, stageW = 485, stageH = 750;
  let drawn = false;
  if (window.__snap3d) {
    try {
      const dataUrl = window.__snap3d();
      if (dataUrl && dataUrl.length > 100) {
        const im = await loadImg(dataUrl);
        x.drawImage(im, stageX, stageY, stageW, stageH);
        drawn = true;
      }
    } catch (e) {}
  }
  if (!drawn) {
    // fallback: 2D layered pfp previews
    const layers = [state.skin.skin, state.skin.eyes, state.skin.eyebrows, state.skin.head, state.skin.hat];
    for (const name of layers) {
      try {
        const im = await loadImg(PFP + name + '_preview.png');
        x.drawImage(im, stageX, stageY, stageW, stageH);
      } catch(e) {}
    }
  }
  // rank tag
  x.font = '900 24px ' + FONT;
  const tagW = x.measureText(state.rankTag).width + 36;
  x.fillStyle = 'rgba(0,0,0,.45)';
  x.fillRect(stageX + stageW / 2 - tagW / 2, stageY + stageH - 54, tagW, 40);
  x.fillStyle = c.hyper;
  x.fillText(state.rankTag, stageX + stageW / 2 - tagW / 2 + 18, stageY + stageH - 34);

  // --- right column ---
  const rx0 = 22.4 + 485 + 16.8; // 524
  const rw = W - rx0 - 22.4; // 733
  let ry = stageY;
  const tileH = 9.8; // padding

  // 1) Bigger limits tile
  const groupsH = (heightOfGroups => {
    // measure: each group = title 19 + rows(each 35.6 or 37 if sub) + gaps
    let h = 0;
    const rows = [];
    state.groups.forEach((g, gi) => {
      if (g.title) h += 19 + 6;
      g.perks.forEach(p => { h += (p.sub ? 47 : 35.6); });
    });
    return h + 28;
  })();
  const bigTileH = tileH * 2 + 33 + groupsH; // approx: title 21 + groups
  x.fillStyle = c.tile;
  x.fillRect(rx0, ry, rw, bigTileH);
  x.fillStyle = '#fff'; x.font = '900 21px ' + FONT;
  x.fillText(state.limitsTitle, rx0 + tileH + 4.2, ry + tileH + 14);
  let gy = ry + tileH + 33;
  // two columns
  const colW = (rw - tileH * 2 - 16.8) / 2;
  const cols = [[], []];
  let colHeights = [0, 0];
  state.groups.forEach(g => {
    const gh = (g.title ? 25 : 0) + g.perks.reduce((s, p) => s + (p.sub ? 47 : 35.6) + 2.8, 0);
    const ci = colHeights[0] <= colHeights[1] ? 0 : 1;
    cols[ci].push(g);
    colHeights[ci] += gh;
  });
  for (let ci = 0; ci < 2; ci++) {
    let cyy = gy;
    const cxx = rx0 + tileH + ci * (colW + 16.8);
    cols[ci].forEach(g => {
      if (g.title) {
        x.fillStyle = '#fff'; x.font = '900 16.1px ' + FONT;
        x.fillText(g.title, cxx + 4.2, cyy + 10);
        if (g.sub) { x.fillStyle = '#cfcfcf'; x.font = '800 14px ' + FONT; x.fillText(g.sub, cxx + 4.2 + x.measureText(g.title).width + 10, cyy + 10); }
        cyy += 25;
      }
      g.perks.forEach(p => {
        // icon
        x.fillStyle = c.icon;
        drawIcon(x, p.icon, cxx + 4, cyy + 8, 22);
        // text
        x.fillStyle = '#fff'; x.font = '900 18.2px ' + FONT;
        x.fillText(p.text, cxx + 45, cyy + 12);
        if (p.sub) { x.fillStyle = '#cfcfcf'; x.font = '800 14.7px ' + FONT; x.fillText(p.sub, cxx + 45, cyy + 34); }
        // free value right-aligned before arrow
        const hyTxt = p.hyper, frTxt = p.free;
        x.font = '900 22.4px ' + FONT;
        const hyW = x.measureText(hyTxt).width;
        x.font = '800 16.8px ' + FONT;
        const frW = x.measureText(frTxt).width;
        const right = cxx + colW - 4;
        x.fillStyle = '#cfcfcf';
        x.fillText(frTxt, right - hyW - frW - 34, cyy + 12);
        x.fillStyle = '#cfcfcf'; x.font = '600 12.6px ' + FONT;
        x.fillText('➜', right - hyW - 20, cyy + 12);
        x.fillStyle = c.hyper; x.font = '900 22.4px ' + FONT;
        x.fillText(hyTxt, right - hyW, cyy + 12);
        cyy += (p.sub ? 47 : 35.6) + 2.8;
      });
    });
  }
  ry += bigTileH + 8.4;

  // 2) Battle Pass tile (h 123.6)
  const bpH = 123.6;
  x.fillStyle = '#463bd9';
  x.fillRect(rx0, ry, rw, bpH);
  x.fillStyle = c.icon;
  drawIcon(x, 'crown', rx0 + 12, ry + 24, 28);
  x.fillStyle = '#fff'; x.font = '900 21px ' + FONT;
  x.fillText(state.bpTitle, rx0 + 60, ry + 36);
  x.fillStyle = '#cfcfcf'; x.font = '600 16.8px ' + FONT;
  x.fillText(state.bpSub, rx0 + 60, ry + 58);
  x.fillStyle = c.icon; x.font = '900 16.8px ' + FONT;
  x.fillText(state.bpCount, rx0 + rw - x.measureText(state.bpCount).width - 10, ry + 36);
  // rewards row
  let rxx = rx0 + 12;
  const ryy = ry + bpH - 54;
  for (const r of state.rewards) {
    if (r.aurora) {
      x.fillStyle = '#0a0a1e'; x.fillRect(rxx, ryy, 44.8, 44.8);
      const au = x.createLinearGradient(rxx, ryy, rxx, ryy + 44.8);
      au.addColorStop(0, 'rgba(196,92,255,0)'); au.addColorStop(1, 'rgba(196,92,255,.75)');
      x.fillStyle = au; x.fillRect(rxx, ryy + 10, 44.8, 24);
      const au2 = x.createLinearGradient(rxx, ryy, rxx, ryy + 44.8);
      au2.addColorStop(0, 'rgba(43,255,160,0)'); au2.addColorStop(1, 'rgba(43,255,160,.7)');
      x.fillStyle = au2; x.fillRect(rxx, ryy + 18, 44.8, 22);
      const au3 = x.createLinearGradient(rxx, ryy, rxx, ryy + 44.8);
      au3.addColorStop(0, 'rgba(31,216,255,0)'); au3.addColorStop(1, 'rgba(31,216,255,.6)');
      x.fillStyle = au3; x.fillRect(rxx, ryy + 28, 44.8, 16);
      x.fillStyle = '#fff';
      drawIcon(x, 'star', rxx + 11, ryy + 11, 22);
    } else if (r.url) {
      x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(rxx, ryy, 44.8, 44.8);
      try { const im = await loadImg(r.url); x.drawImage(im, rxx, ryy, 44.8, 44.8); } catch(e) {}
    }
    rxx += 44.8 + 8.4;
  }
  if (state.rewardsMore) {
    x.fillStyle = '#1a1f2e'; x.fillRect(rxx, ryy, 44.8, 44.8);
    x.fillStyle = '#fff'; x.font = '800 18.2px ' + FONT;
    x.fillText(state.rewardsMore, rxx + (44.8 - x.measureText(state.rewardsMore).width) / 2, ryy + 22);
  }
  ry += bpH + 8.4;

  // 3) tiny tiles grid 2 cols
  const tileW2 = (rw - 8.4) / 2;
  for (let i = 0; i < state.tinyTiles.length; i += 2) {
    for (let j = 0; j < 2 && i + j < state.tinyTiles.length; j++) {
      const t = state.tinyTiles[i + j];
      const txx = rx0 + j * (tileW2 + 8.4);
      x.fillStyle = c.tile; x.fillRect(txx, ry, tileW2, 61.6);
      x.fillStyle = c.icon;
      drawIcon(x, t.icon, txx + 12, ry + 18, 26);
      x.fillStyle = '#fff'; x.font = '900 21px ' + FONT;
      x.fillText(t.title, txx + 50, ry + 22);
      x.fillStyle = '#cfcfcf'; x.font = '600 16.8px ' + FONT;
      x.fillText(t.sub, txx + 50, ry + 44);
    }
    ry += 61.6 + 8.4;
  }

  // 4) action buttons
  ry += 8;
  const btnH = 43;
  const subW = (rw - 8.4) * .53, buyW = rw - 8.4 - subW;
  x.fillStyle = '#1a1f2e'; x.fillRect(rx0 - 2, ry - 8, rw + 4, btnH + 16);
  const subX = rx0;
  // subscribe button
  x.fillStyle = c.grad2; x.fillRect(subX, ry, subW, btnH);
  const sg = x.createLinearGradient(0, ry + btnH / 2, 0, ry + btnH);
  sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(70,59,217,.75)');
  x.fillStyle = sg; x.fillRect(subX, ry, subW, btnH);
  x.fillStyle = c.hyper; x.fillRect(subX, ry, subW, 4.4);
  x.fillStyle = c.grad1; x.fillRect(subX, ry + btnH - 4.4, subW, 4.4);
  x.strokeStyle = '#0f0f0f'; x.lineWidth = 1; x.strokeRect(subX + .5, ry + .5, subW - 1, btnH - 1);
  x.fillStyle = '#fff'; x.font = '800 21px ' + FONT;
  x.fillText('Subscribe · ' + state.subPrice, subX + (subW - x.measureText('Subscribe · ' + state.subPrice).width) / 2, ry + btnH / 2);
  // save badge
  x.fillStyle = '#1dd06d'; x.fillRect(subX + subW - 74, ry - 7, 70, 15);
  x.fillStyle = '#1a1f2e'; x.font = '800 11.2px ' + FONT;
  x.fillText(state.save, subX + subW - 70, ry + 1);
  // buy button
  const buyX = subX + subW + 8.4;
  x.fillStyle = c.tile; x.fillRect(buyX, ry, buyW, btnH);
  x.fillStyle = '#394980'; x.fillRect(buyX, ry, buyW, 4.4);
  x.fillStyle = '#22283b'; x.fillRect(buyX, ry + btnH - 4.4, buyW, 4.4);
  x.strokeStyle = '#0f0f0f'; x.strokeRect(buyX + .5, ry + .5, buyW - 1, btnH - 1);
  x.fillStyle = '#fff'; x.font = '800 21px ' + FONT;
  const buyTxt = state.buyLabel + '  ·';
  try { const gem = await loadImg(GEM); x.drawImage(gem, buyX + (buyW - x.measureText(buyTxt + state.buyPrice).width) / 2 - 2, ry + btnH / 2 - 12, 24, 24); } catch(e) {}
  const buyAllW = x.measureText(buyTxt).width + 30 + x.measureText(state.buyPrice).width;
  const bx = buyX + (buyW - buyAllW) / 2 + 24;
  x.fillText(buyTxt, bx, ry + btnH / 2);
  x.fillText(state.buyPrice, bx + x.measureText(buyTxt).width + 30, ry + btnH / 2);

  // download
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = (state.rankName || 'rank').replace(/[^\w-]+/g, '_') + '_' + Date.now() + '.png';
  a.click();
  showToast('PNGを保存しました (' + W + '×' + H + ', 2x)');
}

function drawIcon(x, name, dx, dy, size) {
  const p = ICONS[name] || ICONS.star;
  x.save();
  x.translate(dx, dy);
  x.scale(size / 512, size / 512);
  x.beginPath();
  // Path2D renders SVG path data directly
  x.fill(new Path2D(p));
  x.restore();
}

function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}

// ---------- controls ----------
function bind() {
  const bindTxt = (id, key) => $(id).addEventListener('input', e => { state[key] = e.target.value; render(); });
  bindTxt('inRankName', 'rankName');
  bindTxt('inSubPrice', 'subPrice');
  bindTxt('inSave', 'save');
  bindTxt('inBuyPrice', 'buyPrice');
  bindTxt('inBuyLabel', 'buyLabel');
  bindTxt('inBpTitle', 'bpTitle');
  bindTxt('inBpSub', 'bpSub');
  bindTxt('inBpCount', 'bpCount');
  bindTxt('inWallet', 'wallet');
  bindTxt('inRankTag', 'rankTag');

  const bindCol = (id, key) => $(id).addEventListener('input', e => { state.colors[key] = e.target.value; render(); });
  bindCol('colGrad0', 'grad0'); bindCol('colGrad1', 'grad1'); bindCol('colGrad2', 'grad2'); bindCol('colGrad3', 'grad3');
  bindCol('colHyper', 'hyper'); bindCol('colIcon', 'icon'); bindCol('colTile', 'tile');

  document.querySelectorAll('[data-preset]').forEach(b => b.addEventListener('click', () => {
    const p = PRESETS[b.dataset.preset];
    state.colors = { ...p };
    $('colGrad0').value = p.grad0; $('colGrad1').value = p.grad1; $('colGrad2').value = p.grad2; $('colGrad3').value = p.grad3;
    $('colHyper').value = p.hyper; $('colIcon').value = p.icon; $('colTile').value = p.tile;
    render();
  }));

  $('btnSavePng').addEventListener('click', () => exportPng().catch(err => {
    showToast('エラー: ' + err.message);
  }));

  $('btnRandom').addEventListener('click', randomize);
}

// ---------- randomize ----------
function randomize() {
  state.rankName = pick(['HyperRank', 'MegaRank', 'UltraRank', 'NovaRank', 'TurboRank', 'CosmoRank', 'AquaRank']);
  const presetNames = Object.keys(PRESETS);
  const p = PRESETS[pick(presetNames)];
  state.colors = { ...p };
  $('colGrad0').value = p.grad0; $('colGrad1').value = p.grad1; $('colGrad2').value = p.grad2; $('colGrad3').value = p.grad3;
  $('colHyper').value = p.hyper; $('colIcon').value = p.icon; $('colTile').value = p.tile;
  state.skin.skin = pick(SKINS); state.skin.eyes = pick(EYES); state.skin.eyebrows = pick(EYEBROWS);
  state.skin.head = pick(HEADS); state.skin.hat = pick(HATS);
  state.subPrice = '$' + (Math.floor(Math.random() * 15) + 3) + '.99/month';
  state.save = 'Save ' + (Math.floor(Math.random() * 40) + 10) + '%';
  state.buyPrice = String(Math.floor(Math.random() * 2000) + 200);
  syncInputs();
  render();
  buildSkinPicker();
}
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function syncInputs() {
  $('inRankName').value = state.rankName;
  $('inSubPrice').value = state.subPrice;
  $('inSave').value = state.save;
  $('inBuyPrice').value = state.buyPrice;
  $('inBuyLabel').value = state.buyLabel;
  $('inBpTitle').value = state.bpTitle;
  $('inBpSub').value = state.bpSub;
  $('inBpCount').value = state.bpCount;
  $('inWallet').value = state.wallet;
  $('inRankTag').value = state.rankTag;
}

// ---------- skin picker ----------
let skinTab = 'skin';
function buildSkinTabs() {
  const tabs = [['skin', 'Skin'], ['eyes', 'Eyes'], ['eyebrows', 'Eyebrows'], ['head', 'Head'], ['hat', 'Hat'], ['body', 'Body'], ['legs', 'Legs'], ['shoes', 'Shoes']];
  const el = $('skinTabs');
  el.innerHTML = '';
  tabs.forEach(([k, label]) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.className = k === skinTab ? 'on' : '';
    b.addEventListener('click', () => { skinTab = k; buildSkinTabs(); buildSkinPicker(); });
    el.appendChild(b);
  });
}
function listFor(tab) {
  return tab === 'skin' ? SKINS : tab === 'eyes' ? EYES : tab === 'eyebrows' ? EYEBROWS : tab === 'head' ? HEADS : tab === 'hat' ? HATS : tab === 'body' ? BODY : tab === 'legs' ? LEGS : SHOES;
}
function buildSkinPicker() {
  const el = $('skinPicker');
  el.innerHTML = '';
  listFor(skinTab).forEach(name => {
    const cell = document.createElement('div');
    cell.className = 'cell' + (state.skin[skinTab] === name ? ' sel' : '');
    if (name === 'hat_none') {
      cell.classList.add('none');
      cell.addEventListener('click', () => { state.skin[skinTab] = name; buildSkinPicker(); render(); });
    } else {
      const img = document.createElement('img');
      img.src = PFP + name + '_preview.png';
      img.loading = 'lazy';
      cell.appendChild(img);
      cell.addEventListener('click', () => { state.skin[skinTab] = name; buildSkinPicker(); render(); });
    }
    el.appendChild(cell);
  });
}

// ---------- load skin by username ----------
// bloxd.io's player page renders the skin client-side from an authenticated API, so a
// third-party page cannot scrape the component names. What we CAN use from the redirect:
// /player/NAME -> /player/ID/NAME resolves the username (and the page shows the skin
// visually in the browser). The tool opens that page next to the picker so the user can
// copy the parts they like; direct extraction is blocked by the site's auth.
async function loadByName() {
  const name = $('inPlayerName').value.trim();
  const msg = $('loadMsg');
  if (!name) { msg.textContent = 'ユーザー名を入力してください'; return; }
  msg.textContent = name + ' のプレイヤーページを開きます… (スキンを確認してパーツを選択してください)';
  // Resolve the username through the public redirect: /player/NAME -> /player/ID/NAME
  window.open('https://bloxd.io/player/' + encodeURIComponent(name), '_blank', 'width=900,height=950');
  msg.textContent = name + ' のページを開きました。表示されたスキンを見ながら、下のパーツ選択で同じ組み合わせを選んでください。';
  showToast(name + ' のプレイヤーページを開きました');
}

// ---------- perk editors ----------
function buildPerkEditor() {
  const list = $('perkList');
  list.innerHTML = '';
  state.groups.forEach((g, gi) => {
    const box = document.createElement('div');
    box.style.cssText = 'border:1px solid #2c3245;border-radius:4px;padding:8px;margin-bottom:6px';
    const titleRow = document.createElement('div');
    titleRow.style.cssText = 'display:grid;grid-template-columns:1fr 1fr auto;gap:6px;margin-bottom:6px';
    titleRow.innerHTML =
      '<input type="text" value="' + esc(g.title) + '" placeholder="グループ名">' +
      '<input type="text" value="' + esc(g.sub) + '" placeholder="補足">' +
      '<button>削除</button>';
    const [tIn, sIn, tBtn] = titleRow.querySelectorAll('input,button');
    tIn.addEventListener('input', e => { state.groups[gi].title = e.target.value; render(); });
    sIn.addEventListener('input', e => { state.groups[gi].sub = e.target.value; render(); });
    tBtn.className = 'del'; tBtn.style.cssText = 'background:#40223a;color:#ff8dc6;border:1px solid #5c2c4f;font-size:11px;padding:6px 8px;cursor:pointer;border-radius:3px;font-family:inherit;font-weight:800';
    tBtn.addEventListener('click', () => { state.groups.splice(gi, 1); buildPerkEditor(); render(); });
    box.appendChild(titleRow);
    g.perks.forEach((p, pi) => {
      const row = document.createElement('div');
      row.className = 'perk-item';
      row.innerHTML =
        '<input type="text" value="' + esc(p.text) + '" placeholder="特典名">' +
        '<input type="text" class="num" value="' + esc(p.free) + '" placeholder="無料">' +
        '<input type="text" class="hyp" value="' + esc(p.hyper) + '" placeholder="Hyper">' +
        '<button>✕</button>';
      const [txt, fr, hy, del] = row.querySelectorAll('input,button');
      txt.addEventListener('input', e => { state.groups[gi].perks[pi].text = e.target.value; render(); });
      fr.addEventListener('input', e => { state.groups[gi].perks[pi].free = e.target.value; render(); });
      hy.addEventListener('input', e => { state.groups[gi].perks[pi].hyper = e.target.value; render(); });
      del.style.cssText = 'background:#40223a;color:#ff8dc6;border:1px solid #5c2c4f;font-size:11px;padding:6px 8px;cursor:pointer;border-radius:3px;font-family:inherit;font-weight:800';
      del.addEventListener('click', () => { state.groups[gi].perks.splice(pi, 1); buildPerkEditor(); render(); });
      box.appendChild(row);
    });
    const addP = document.createElement('button');
    addP.className = 'add-btn';
    addP.textContent = '＋ 行を追加';
    addP.addEventListener('click', () => { state.groups[gi].perks.push({ icon: pick(Object.keys(ICONS)), text: 'New perk', sub: '', free: '1', hyper: '2' }); buildPerkEditor(); render(); });
    box.appendChild(addP);
    list.appendChild(box);
  });
}
function buildTTEditor() {
  const list = $('ttList');
  list.innerHTML = '';
  state.tinyTiles.forEach((t, i) => {
    const row = document.createElement('div');
    row.className = 'tt-item';
    row.innerHTML =
      '<div class="row3" style="gap:5px">' +
      '<input type="text" value="' + esc(t.title) + '" placeholder="タイトル">' +
      '<input type="text" value="' + esc(t.sub) + '" placeholder="説明">' +
      '<select>' + Object.keys(ICONS).map(k => '<option value="' + k + '"' + (k === t.icon ? ' selected' : '') + '>' + k + '</option>').join('') + '</select>' +
      '</div><button>✕</button>';
    const [ti, si, sel] = row.querySelectorAll('input');
    const [selEl] = row.querySelectorAll('select');
    const del = row.querySelector('button');
    ti.addEventListener('input', e => { state.tinyTiles[i].title = e.target.value; render(); });
    si.addEventListener('input', e => { state.tinyTiles[i].sub = e.target.value; render(); });
    selEl.addEventListener('change', e => { state.tinyTiles[i].icon = e.target.value; render(); });
    del.style.cssText = 'background:#40223a;color:#ff8dc6;border:1px solid #5c2c4f;font-size:11px;padding:6px 8px;cursor:pointer;border-radius:3px;font-family:inherit;font-weight:800';
    del.addEventListener('click', () => { state.tinyTiles.splice(i, 1); buildTTEditor(); render(); });
    list.appendChild(row);
  });
}
function buildRwEditor() {
  const list = $('rwList');
  list.innerHTML = '';
  state.rewards.forEach((r, i) => {
    const row = document.createElement('div');
    row.className = 'rw-item';
    row.innerHTML =
      '<input type="text" class="url-in" value="' + esc(r.url) + '" placeholder="画像URL (空=aurora)">' +
      '<input type="text" value="' + esc(r.name) + '" placeholder="名前">' +
      '<button>✕</button>';
    const [url, nm] = row.querySelectorAll('input');
    const del = row.querySelector('button');
    url.addEventListener('input', e => { state.rewards[i].url = e.target.value; state.rewards[i].aurora = !e.target.value; render(); });
    nm.addEventListener('input', e => { state.rewards[i].name = e.target.value; render(); });
    del.style.cssText = 'background:#40223a;color:#ff8dc6;border:1px solid #5c2c4f;font-size:11px;padding:6px 8px;cursor:pointer;border-radius:3px;font-family:inherit;font-weight:800';
    del.addEventListener('click', () => { state.rewards.splice(i, 1); buildRwEditor(); render(); });
    list.appendChild(row);
  });
}

// ---------- init ----------
document.addEventListener('DOMContentLoaded', () => {
  // gem icons
  ['gemIcon', 'gemIcon2', 'gemIcon3'].forEach(id => { $(id).src = GEM; });
  bind();
  buildSkinTabs();
  buildSkinPicker();
  buildPerkEditor();
  buildTTEditor();
  buildRwEditor();
  render();
  fitPreview();
  window.addEventListener('resize', fitPreview);
  // 3D stage boot (module script defines window.__init3D)
  const boot3d = () => {
    if (window.__init3D) {
      window.__init3D($('stage3dHost')).then(ok => { if (ok) { /* repainted by init */ } });
    } else setTimeout(boot3d, 120);
  };
  boot3d();
  $('btnLoadName').addEventListener('click', loadByName);
  $('inPlayerName').addEventListener('keydown', e => { if (e.key === 'Enter') loadByName(); });
  $('btnAddPerk').addEventListener('click', () => { state.groups.push({ title: 'New group', sub: '', perks: [{ icon: 'star', text: 'New perk', sub: '', free: '1', hyper: '2' }] }); buildPerkEditor(); render(); });
  $('btnAddTT').addEventListener('click', () => { state.tinyTiles.push({ icon: 'star', title: 'New perk', sub: 'Description' }); buildTTEditor(); render(); });
  $('btnAddRw').addEventListener('click', () => { state.rewards.push({ name: 'New reward', url: PREV + 'pet_reindeer_preview.png' }); buildRwEditor(); render(); });
});
