// app.js — HyperRank ランクページ・ジェネレーター (本家DOMベース)
/* global BloxdCharPreview */
(function () {
  'use strict';

  // ============================= 状態 =============================
  const DEFAULT_STATE = {
    title: 'HyperRank',
    subscribe: 'Subscribe · $11.99/month',
    saveBadge: 'Save 32%',
    buyLabel: 'Buy 30 days',
    buyPrice: '1,600',
    wallet: '1,600',
    plus: true,
    // ネームタグ (本家表示はゲストランダム名; デフォルトは任意のデモ名)
    nametag: 'UnrulyPenguin77',
    nameColour: 'default',
    bpTitle: 'Block Pass · 🎅 Christmas: Hyper track',
    bpSub: '20 tiers · ends January 1',
    colors: {
      grad0: '#1a1f2e', grad1: '#222a9f', grad2: '#2e80ee', grad3: '#2671d7',
      hyper: '#3fd2f2', tile: '#3c4b68', icon: '#85baff', free: '#cfcfcf'
    },
    groups: [
      { title: 'Survival & Classic', sub: '', wide: false, items: [
        { icon: 'house', label: 'Homes', sub: '', free: '3', hyper: '7' },
        { icon: 'shield-halved', label: 'Protectors', sub: '', free: '8', hyper: '16' },
        { icon: 'moon', label: 'Protector time', sub: 'Days while offline', free: '30', hyper: '90' }
      ] },
      { title: 'SMP', sub: 'also Skyblock & Worlds', wide: false, items: [
        { icon: 'hand-holding-box', label: 'Market listings', sub: '', free: '50', hyper: '120' },
        { icon: 'cart-shopping', label: 'Buy orders', sub: '', free: '30', hyper: '70' }
      ] },
      { title: '', sub: '', wide: true, items: [
        { icon: 'flag', label: 'Map vote power', sub: 'Session-based games, e.g.\u00a0Bedwars', free: '×1', hyper: '×2' },
        { icon: 'grid-2', label: 'Plots', sub: '', free: '5', hyper: '12' },
        { icon: 'user-group', label: 'Friends', sub: '', free: '100', hyper: '200' }
      ] }
    ],
    bpRewards: [
      { name: 'Reindeer Pet', img: 'pet_brown_reindeer_preview', aurora: false, hyper: true },
      { name: 'Aurora Borealis Profile Effect', img: '', aurora: true, hyper: true },
      { name: 'Skis', img: 'shoes_21_preview', aurora: false, hyper: true },
      { name: 'Chill Bill 4/4: Snow', img: 'character_snowman_preview', aurora: false, hyper: true }
    ],
    bpMore: '+2',
    tiles: [
      { icon: 'palette', title: 'Colourful names', sub: "Pick your name's colour", rainbow: true },
      { icon: 'shirt', title: 'Unlock capes', sub: 'Wear any cape' },
      { icon: 'user', title: 'HyperRank nametag', sub: 'The logo by your name' },
      { icon: 'eye-slash', title: 'No adverts', sub: 'Play without breaks' }
    ],
    skin: {
      // 本家ストア表示中のキャラ (seasonPass1 Snowman セット) と同一
      skin: 'skin_7', head: 'head_22', eyebrows: 'eyebrows_0', eyes: 'eyes_11',
      hat: 'hat_37', back: 'back_none', body: 'body_48', legs: 'legs_32', shoes: 'shoes_21',
      hands: 'hands_0', cape: 'cape_none', pet: 'pet_brown_reindeer' // 本家ストアは Block Pass 報酬のトナカイペットを同伴表示
    }
  };

  // アイコン定義 (本家DOMから収集した FontAwesome パス)
  let ICONS = {};

  let state = null;
  let preview = null;
  let COSMETICS = null, ATLAS_MAP = null, PET_DEFS = null;

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // ============================= 初期化 =============================
  async function boot() {
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));

    // 本家 DOM から SVG アイコンを収集 + FAアイコンセット
    collectIcons();
    try {
      const fa = await fetch('assets/fa_icons.json').then(r => r.json());
      for (const [name, def] of Object.entries(fa)) {
        if (!ICONS[name]) ICONS[name] = { vb: '0 0 ' + def.w + ' ' + def.h, d: def.d };
      }
    } catch (e) { console.warn('fa icons load failed', e); }

    // データ読み込み
    const [cos, am, pets] = await Promise.all([
      fetch('assets/cosmetics.json').then(r => r.json()),
      fetch('assets/atlas_map.json').then(r => r.json()),
      fetch('assets/pet_defs.json').then(r => r.json()).catch(() => ({}))
    ]);
    COSMETICS = cos; ATLAS_MAP = am; PET_DEFS = pets;

    buildPanel();
    wirePage();

    // 3D プレビュー
    const holder = $('#rankgenStage3d');
    if (holder) {
      const canvas = document.createElement('canvas');
      holder.appendChild(canvas);
      preview = new BloxdCharPreview(canvas, {});
      window.__rankgenPreview = preview;
      preview.init().then(() => applySkin()).catch(e => {
        console.warn('3D init failed', e);
        holder.innerHTML = '<div class="RankGen3dError">3Dプレビューを初期化できませんでした</div>';
      });
    }

    applyAll();
    document.title = state.title + ' - bloxd.io (Rank Generator)';
  }

  function collectIcons() {
    const svgs = document.querySelectorAll('svg[data-icon]');
    const seen = {};
    for (const s of svgs) {
      const name = s.getAttribute('data-icon');
      if (!name || seen[name]) continue;
      const vb = s.getAttribute('viewBox') || '0 0 512 512';
      const path = s.querySelector('path');
      if (!path) continue;
      seen[name] = 1;
      ICONS[name] = { vb, d: path.getAttribute('d') };
    }
  }

  function svgIcon(name, extra) {
    const ic = ICONS[name] || ICONS['star'] || { vb: '0 0 512 512', d: '' };
    return '<svg data-icon="' + name + '" class="svg-inline--fa ' + (extra || '') + '" role="img" viewBox="' + ic.vb + '" aria-hidden="true"><path fill="currentColor" d="' + ic.d + '"></path></svg>';
  }

  // ============================= ページ要素への配線 =============================
  function wirePage() {
    // タイトル (logo の隣のテキスト)
    const titleEl = $('#rankgenTitle');
    if (titleEl) titleEl.textContent = state.title;
  }

  // ============================= 適用 =============================
  function applyAll() {
    applyText();
    applyColors();
    applyBenefits();
    applyBp();
    applyTiles();
    applySkin();
  }

  function applyText() {
    document.title = (state.title || 'HyperRank') + ' - bloxd.io';
    $('#rankgenTitle').textContent = state.title;
    $('#rankgenSubscribe').textContent = state.subscribe;
    $('#rankgenSave').textContent = state.saveBadge;
    $('#rankgenBuyLabel').textContent = state.buyLabel;
    $('#rankgenBuyPrice').textContent = state.buyPrice;
    $('#rankgenWallet').textContent = state.wallet;
    $('#rankgenPlus').style.display = state.plus ? '' : 'none';
    $('#rankgenBpTitle').textContent = state.bpTitle;
    $('#rankgenBpSub').textContent = state.bpSub;
  }

  function applyColors() {
    const c = state.colors;
    let css = '';
    css += `.StoreHyperRankDetail{background:radial-gradient(circle at 78% 42%,${c.grad2},transparent 50%),linear-gradient(135deg,${c.grad0},${c.grad1} 58%,${c.grad3}) !important;}`;
    css += `.HyperRankPerkTile{background-color:${c.tile} !important;}`;
    css += `.HyperRankGameBenefitHyper{color:${c.hyper} !important;}`;
    css += `.HyperRankGameBenefitFree{color:${c.free} !important;}`;
    css += `.HyperRankGameBenefitArrow{color:${c.free} !important;}`;
    css += `.HyperRankPerkIcon{color:${c.icon} !important;}`;
    css += `.StoreSuperRankTitle{--hyper1:${c.hyper} !important;}`;
    let st = $('#rankgenColors');
    if (!st) { st = document.createElement('style'); st.id = 'rankgenColors'; document.head.appendChild(st); }
    st.textContent = css;
  }

  function applyBenefits() {
    const host = $('#rankgenBenefitGroups');
    if (!host) return;
    let html = '';
    for (const g of state.groups) {
      html += `<section data-group="survival" class="HyperRankGameBenefitGroup${g.wide ? ' HyperRankGameBenefitGroupWide' : ''}">`;
      if (g.title || g.sub) {
        html += `<h4 class="HyperRankGameBenefitGroupTitle">${esc(g.title)}`;
        if (g.sub) html += `<small>${esc(g.sub)}</small>`;
        html += `</h4>`;
      }
      html += '<ul>';
      for (const it of g.items) {
        html += `<li class="HyperRankGameBenefit">` +
          `<span class="HyperRankPerkIcon">${svgIcon(it.icon)}</span>` +
          `<span class="HyperRankGameBenefitText"><b>${esc(it.label)}</b>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</span>` +
          `<span class="HyperRankGameBenefitFree">${esc(it.free)}</span>` +
          `<svg data-prefix="fas" data-icon="arrow-right" class="svg-inline--fa fa-arrow-right HyperRankGameBenefitArrow" role="img" viewBox="0 0 512 512" aria-hidden="true"><path fill="currentColor" d="M502.6 278.6c12.5-12.5 12.5-32.8 0-45.3l-160-160c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3L402.7 224 32 224c-17.7 0-32 14.3-32 32s14.3 32 32 32l370.7 0-105.4 105.4c-12.5 12.5-12.5 32.8 0 45.3s32.8 12.5 45.3 0l160-160z"></path></svg>` +
          `<span class="HyperRankGameBenefitHyper">${esc(it.hyper)}</span></li>`;
      }
      html += '</ul></section>';
    }
    host.innerHTML = html;
  }

  function auroraHtml() {
    const stars = [
      [10, 14, 9, 0, 2.2], [34, 6, 7, 0, 2.6], [72, 10, 10, 0, 3.0],
      [86, 36, 7, 0, 3.4], [20, 56, 7, 0, 3.8], [58, 62, 8, 0, 2.2]
    ].map(s => `<div class="AuroraStar" style="left: ${s[0]}%; top: ${s[1]}%; width: ${s[2]}cqh; height: ${s[2]}cqh; animation-delay: ${s[3]}s; animation-duration: ${s[4]}s;"></div>`).join('');
    return `<div class="AuroraPackBackground PackBackground PackBackgroundSimple"><div class="AuroraPackBackgroundInner">${stars}` +
      `<div class="AuroraCurtain AuroraCurtainViolet"></div><div class="AuroraCurtain AuroraCurtainGreen"></div><div class="AuroraCurtain AuroraCurtainCyan"></div>` +
      `<div class="AuroraSparkle" style="left: 46%; top: 24%; width: 26cqh; height: 26cqh; animation-delay: 0s;"></div>` +
      `<div class="AuroraRidge"></div></div></div>`;
  }

  function applyBp() {
    const host = $('#rankgenBpRewards');
    if (host) {
      host.style.setProperty('--rewardColumns', 5); // 本家DOM: 5列固定 (報酬4個+余白)
      let html = '';
      for (const r of state.bpRewards) {
        const auroraIcon = r.aurora
          ? `<span class="SeasonPassRewardIconPreview SeasonPassRewardIconEffect">${auroraHtml()}</span>`
          : '';
        const img = r.img
          ? `<img class="SeasonPassRewardIconPreview" src="textures/charSkins/previews/${esc(r.img)}.png" alt="" draggable="false">`
          : '';
        html += `<div class="SeasonPassRewardTile SeasonPassRewardTile-large${r.hyper ? ' SeasonPassRewardTile-needsHyper SeasonPassRewardTile-hyper' : ''}" title="${esc(r.name)}">` +
          `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-cosmetic${r.aurora ? ' SeasonPassRewardIconWithEffect' : ''}">` +
          img + auroraIcon + `</span>` +
          `<span class="SeasonPassRewardTileName"><span class="SeasonPassRewardTileNameText SmallTextBold">${esc(r.name)}</span></span>` +
          `<span class="SeasonPassRewardTileConfetti"></span></div>`;
      }
      // 本家DOM構造: 報酬タイル群 + +N タイル (Featured 内)
      if (state.bpMore) html += `<span class="HyperRankBattlePassMore" id="rankgenBpMore">${esc(state.bpMore)}</span>`;
      host.innerHTML = html;
    }
  }

  const RAINBOW = ['#ff66ff', '#66ff66', '#66ffb3', '#66bcff', '#cc66ff', '#ff6666'];
  function rainbowize(text) {
    let out = '';
    for (let i = 0; i < text.length; i++) {
      out += `<span style="color: ${RAINBOW[i % RAINBOW.length].replace('#', 'rgb(').length ? RAINBOW[(i * 5) % RAINBOW.length] : ''};">${esc(text[i])}</span>`;
    }
    return out;
  }

  function applyTiles() {
    const host = $('#rankgenTiles');
    if (!host) return;
    let html = '';
    for (const t of state.tiles) {
      html += `<div class="HyperRankPerkTile">` +
        `<span class="HyperRankPerkIcon">${svgIcon(t.icon)}</span>` +
        `<div class="HyperRankPerkText"><b>${t.rainbow ? `<span class="StoreRainbowText">${rainbowize(t.title)}</span>` : esc(t.title)}</b>` +
        `${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</div></div>`;
    }
    host.innerHTML = html;
  }

  // 本家 nameColour パレット (rnibpp.main から抽出)
  const NAME_COLOUR_HEX = { default: '#dff8ff', yellow: '#ffff66', lime: '#b3ff66', green: '#66ff66', aqua: '#66ffb3', cyan: '#66ffff', blue: '#66bcff', purple: '#cc66ff', pink: '#ff80bb', red: '#ff6666', orange: '#ffaa66' };

  async function applySkin() {
    if (!preview || !preview.ready) return;
    try {
      const skinState = Object.assign({}, state.skin, {
        nametag: state.nametag,
        nameColour: NAME_COLOUR_HEX[state.nameColour] || state.nameColour
      });
      await preview.setState(skinState, COSMETICS, ATLAS_MAP, PET_DEFS);
    } catch (e) { console.warn(e); }
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ============================= パネル =============================
  function buildPanel() {
    // 小タイルのホストを BattlePass タイルの後ろに挿入
    const bpTile = document.querySelector('.HyperRankPerkTile.HyperRankBattlePassPerk');
    if (bpTile && bpTile.parentElement && !$('#rankgenTiles')) {
      const host = document.createElement('div');
      host.id = 'rankgenTiles';
      host.style.display = 'contents';
      bpTile.parentElement.insertBefore(host, bpTile.nextSibling);
    }

    const panel = document.createElement('div');
    panel.id = 'rankgenPanel';
    panel.innerHTML = panelHtml();
    document.body.appendChild(panel);

    const toggle = document.createElement('button');
    toggle.id = 'rankgenPanelToggle';
    toggle.textContent = '◀';
    toggle.title = 'パネル開閉 (パネルを隠すと本家同様の表示になります)';
    const positionToggle = () => {
      const p = $('#rankgenPanel');
      toggle.style.left = (p && !p.classList.contains('closed')) ? p.offsetWidth + 'px' : '0';
    };
    positionToggle(); // パネルは初期状態で開 = トグルも右端に
    window.addEventListener('resize', positionToggle);
    toggle.addEventListener('click', () => {
      $('#rankgenPanel').classList.toggle('closed');
      toggle.textContent = $('#rankgenPanel').classList.contains('closed') ? '▶' : '◀';
      positionToggle();
    });
    document.body.appendChild(toggle);

    bindPanel();
    buildSkinPicker();
    updatePanelInputs();
  }

  function panelHtml() {
    return `
    <div class="rgTabs">
      <button class="rgTab on" data-tab="basic">基本</button>
      <button class="rgTab" data-tab="colors">配色</button>
      <button class="rgTab" data-tab="skin">スキン</button>
      <button class="rgTab" data-tab="perks">特典</button>
      <button class="rgTab" data-tab="pass">BlockPass</button>
    </div>
    <div class="rgBody">
      <div class="rgPage" data-page="basic">
        <label>ランク名</label><input type="text" id="rgTitle">
        <div class="rgRow">
          <div><label>サブスク文言</label><input type="text" id="rgSubscribe"></div>
          <div><label>割引バッジ</label><input type="text" id="rgSave"></div>
        </div>
        <div class="rgRow">
          <div><label>購入ボタン文言</label><input type="text" id="rgBuyLabel"></div>
          <div><label>価格 (ジェム)</label><input type="text" id="rgBuyPrice"></div>
        </div>
        <div class="rgRow">
          <div><label>ウォレット残高</label><input type="text" id="rgWallet"></div>
          <div class="rgCheck"><label>PLUS表示</label><input type="checkbox" id="rgPlus"></div>
        </div>
        <div class="rgRow">
          <div><label>ネームタグ (名前)</label><input type="text" id="rgNametag" maxlength="24"></div>
          <div><label>名前の色</label><select id="rgNameColour"></select></div>
        </div>
        <label>Block Pass タイトル</label><input type="text" id="rgBpTitle">
        <label>Block Pass 期間</label><input type="text" id="rgBpSub">
      </div>

      <div class="rgPage" data-page="colors" style="display:none">
        <div class="rgRow">
          <div><label>グラデ左下</label><input type="color" id="rgC-grad0"></div>
          <div><label>グラデ中間</label><input type="color" id="rgC-grad1"></div>
        </div>
        <div class="rgRow">
          <div><label>右上グラデ</label><input type="color" id="rgC-grad2"></div>
          <div><label>グラデ右下</label><input type="color" id="rgC-grad3"></div>
        </div>
        <div class="rgRow">
          <div><label>特典数値色</label><input type="color" id="rgC-hyper"></div>
          <div><label>無料枠の色</label><input type="color" id="rgC-free"></div>
        </div>
        <div class="rgRow">
          <div><label>アイコン色</label><input type="color" id="rgC-icon"></div>
          <div><label>タイル背景色</label><input type="color" id="rgC-tile"></div>
        </div>
        <div class="rgPresets">
          <button class="rgMini" data-preset="default">本家(青)</button>
          <button class="rgMini" data-preset="purple">紫</button>
          <button class="rgMini" data-preset="red">赤</button>
          <button class="rgMini" data-preset="green">緑</button>
          <button class="rgMini" data-preset="gold">金</button>
          <button class="rgMini" data-preset="pink">ピンク</button>
        </div>
      </div>

      <div class="rgPage" data-page="skin" style="display:none">
        <div class="rgSkinTabs" id="rgSkinTabs"></div>
        <div class="rgSkinGrid" id="rgSkinGrid"></div>
        <div class="rgRow rgSkinExtra">
          <div><label>ペット</label><select id="rgPet"></select></div>
        </div>
      </div>

      <div class="rgPage" data-page="perks" style="display:none">
        <div id="rgGroups"></div>
        <button class="rgAdd" id="rgAddGroup">＋ グループを追加</button>
        <div class="rgSep"></div>
        <label>小タイル</label>
        <div id="rgTilesEdit"></div>
        <button class="rgAdd" id="rgAddTile">＋ タイルを追加</button>
      </div>

      <div class="rgPage" data-page="pass" style="display:none">
        <div id="rgBpEdit"></div>
        <button class="rgAdd" id="rgAddBp">＋ 報酬を追加</button>
        <div class="rgRow">
          <div><label>+N 表示</label><input type="text" id="rgBpMore"></div>
        </div>
      </div>
    </div>
    <div class="rgActions">
      <button class="rgBtn rgBtnGold" id="rgSavePng">画像を保存 (PNG)</button>
      <button class="rgBtn" id="rgRandom">🎲 ランダム</button>
      <button class="rgBtn" id="rgReset">リセット</button>
    </div>`;
  }

  // ---------------- パネル: スキン ----------------
  const SKIN_CATS = [
    ['skin', 'スキン'], ['head', 'ヘア'], ['eyebrows', 'まゆげ'], ['eyes', '目'],
    ['hat', '帽子'], ['back', '背中'], ['body', 'トップス'], ['hands', '手'],
    ['legs', 'ボトムス'], ['shoes', '靴'], ['cape', 'ケープ']
  ];
  let curSkinCat = 'skin';

  function cosmeticItems(cat) {
    const m = COSMETICS[cat] || {};
    return Object.keys(m).map(name => ({ name, def: m[name] }))
      .filter(x => x.def.previewTex || x.name === cat + '_none')
      .sort((a, b) => {
        const an = a.name === cat + '_none' ? -1 : (a.def.clientIdx || 0);
        const bn = b.name === cat + '_none' ? -1 : (b.def.clientIdx || 0);
        return an - bn;
      });
  }

  function buildSkinPicker() {
    const tabs = $('#rgSkinTabs');
    tabs.innerHTML = SKIN_CATS.map(([id, label]) =>
      `<button class="rgSkinTab${id === curSkinCat ? ' on' : ''}" data-cat="${id}">${label}</button>`).join('');
    $$('.rgSkinTab', tabs).forEach(b => b.addEventListener('click', () => {
      curSkinCat = b.dataset.cat;
      $$('.rgSkinTab', tabs).forEach(x => x.classList.toggle('on', x === b));
      renderSkinGrid();
    }));
    // pets
    const petSel = $('#rgPet');
    const pets = Object.keys(PET_DEFS || {});
    petSel.innerHTML = '<option value="pet_none">なし</option>' + pets.map(p => `<option value="${p}">${esc(p)}</option>`).join('');
    petSel.value = state.skin.pet || 'pet_none';
    petSel.addEventListener('change', () => { state.skin.pet = petSel.value; applySkin(); });
    renderSkinGrid();
  }

  function renderSkinGrid() {
    const grid = $('#rgSkinGrid');
    const items = cosmeticItems(curSkinCat);
    const sel = state.skin[curSkinCat];
    let html = '';
    for (const it of items) {
      const isSel = it.name === sel;
      const img = it.name === curSkinCat + '_none' ? '' : `<img loading="lazy" src="textures/charSkins/previews/${it.def.previewTex}.png" alt="">`;
      html += `<button class="rgSkinCell${isSel ? ' on' : ''}${it.name === curSkinCat + '_none' ? ' none' : ''}" data-name="${it.name}" title="${it.name}">${img || '<span>なし</span>'}</button>`;
    }
    grid.innerHTML = html;
    $$('.rgSkinCell', grid).forEach(b => b.addEventListener('click', () => {
      state.skin[curSkinCat] = b.dataset.name;
      $$('.rgSkinCell', grid).forEach(x => x.classList.toggle('on', x === b));
      applySkin();
    }));
  }

  // ---------------- パネル: 特典 ----------------
  const GROUP_PRESETS = []; // placeholder

  function iconSelect(selected) {
    const names = Object.keys(ICONS).sort();
    return `<select class="rgIconSel">${names.map(n => `<option value="${n}"${n === selected ? ' selected' : ''}>${n}</option>`).join('')}</select>`;
  }

  function renderGroupsEdit() {
    const host = $('#rgGroups');
    let html = '';
    state.groups.forEach((g, gi) => {
      html += `<div class="rgGroup">`;
      html += `<div class="rgGroupHead"><input class="rgGTitle" data-gi="${gi}" value="${esc(g.title)}" placeholder="グループ名">` +
        `<input class="rgGSub" data-gi="${gi}" value="${esc(g.sub)}" placeholder="補足">` +
        `<label class="rgWide"><input type="checkbox" data-gwide="${gi}"${g.wide ? ' checked' : ''}>横幅</label>` +
        `<button class="rgDel" data-gdel="${gi}">✕</button></div>`;
      g.items.forEach((it, ii) => {
        html += `<div class="rgItem">` +
          `<div class="rgIconWrap">${svgIcon(it.icon)}<select class="rgIIcon" data-gi="${gi}" data-ii="${ii}">${Object.keys(ICONS).sort().map(n => `<option value="${n}"${n === it.icon ? ' selected' : ''}>${n}</option>`).join('')}</select></div>` +
          `<input class="rgILabel" data-gi="${gi}" data-ii="${ii}" value="${esc(it.label)}" placeholder="項目名">` +
          `<input class="rgISub" data-gi="${gi}" data-ii="${ii}" value="${esc(it.sub)}" placeholder="補足">` +
          `<input class="rgIFree rgNum" data-gi="${gi}" data-ii="${ii}" value="${esc(it.free)}" placeholder="Free">` +
          `<input class="rgIHyper rgNum" data-gi="${gi}" data-ii="${ii}" value="${esc(it.hyper)}" placeholder="Hyper">` +
          `<button class="rgDel" data-idel="${gi}:${ii}">✕</button></div>`;
      });
      html += `<button class="rgAdd rgAddItem" data-gadd="${gi}">＋ 項目</button></div>`;
    });
    host.innerHTML = html;

    $$('.rgGTitle', host).forEach(el => el.addEventListener('input', e => { state.groups[+el.dataset.gi].title = el.value; applyBenefits(); }));
    $$('.rgGSub', host).forEach(el => el.addEventListener('input', e => { state.groups[+el.dataset.gi].sub = el.value; applyBenefits(); }));
    $$('[data-gwide]', host).forEach(el => el.addEventListener('change', e => { state.groups[+el.dataset.gwide].wide = el.checked; applyBenefits(); }));
    $$('[data-gdel]', host).forEach(el => el.addEventListener('click', () => { state.groups.splice(+el.dataset.gdel, 1); renderGroupsEdit(); applyBenefits(); }));
    $$('.rgIIcon', host).forEach(el => el.addEventListener('change', () => { state.groups[+el.dataset.gi].items[+el.dataset.ii].icon = el.value; applyBenefits(); }));
    $$('.rgILabel', host).forEach(el => el.addEventListener('input', () => { state.groups[+el.dataset.gi].items[+el.dataset.ii].label = el.value; applyBenefits(); }));
    $$('.rgISub', host).forEach(el => el.addEventListener('input', () => { state.groups[+el.dataset.gi].items[+el.dataset.ii].sub = el.value; applyBenefits(); }));
    $$('.rgIFree', host).forEach(el => el.addEventListener('input', () => { state.groups[+el.dataset.gi].items[+el.dataset.ii].free = el.value; applyBenefits(); }));
    $$('.rgIHyper', host).forEach(el => el.addEventListener('input', () => { state.groups[+el.dataset.gi].items[+el.dataset.ii].hyper = el.value; applyBenefits(); }));
    $$('[data-idel]', host).forEach(el => el.addEventListener('click', () => {
      const [gi, ii] = el.dataset.idel.split(':').map(Number);
      state.groups[gi].items.splice(ii, 1); renderGroupsEdit(); applyBenefits();
    }));
    $$('[data-gadd]', host).forEach(el => el.addEventListener('click', () => {
      state.groups[+el.dataset.gadd].items.push({ icon: 'star', label: 'New perk', sub: '', free: '0', hyper: '0' });
      renderGroupsEdit(); applyBenefits();
    }));
  }

  function renderTilesEdit() {
    const host = $('#rgTilesEdit');
    let html = '';
    state.tiles.forEach((t, i) => {
      html += `<div class="rgTileEdit">` +
        `<div class="rgIconWrap">${svgIcon(t.icon)}<select class="rgTIcon" data-ti="${i}">${Object.keys(ICONS).sort().map(n => `<option value="${n}"${n === t.icon ? ' selected' : ''}>${n}</option>`).join('')}</select></div>` +
        `<input class="rgTTitle" data-ti="${i}" value="${esc(t.title)}" placeholder="タイトル">` +
        `<input class="rgTSub" data-ti="${i}" value="${esc(t.sub)}" placeholder="補足">` +
        `<label class="rgCheck"><input type="checkbox" data-train="${i}"${t.rainbow ? ' checked' : ''}>虹色</label>` +
        `<button class="rgDel" data-tdel="${i}">✕</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgTIcon', host).forEach(el => el.addEventListener('change', () => { state.tiles[+el.dataset.ti].icon = el.value; applyTiles(); renderTilesEdit(); }));
    $$('.rgTTitle', host).forEach(el => el.addEventListener('input', () => { state.tiles[+el.dataset.ti].title = el.value; applyTiles(); }));
    $$('.rgTSub', host).forEach(el => el.addEventListener('input', () => { state.tiles[+el.dataset.ti].sub = el.value; applyTiles(); }));
    $$('[data-train]', host).forEach(el => el.addEventListener('change', () => { state.tiles[+el.dataset.train].rainbow = el.checked; applyTiles(); }));
    $$('[data-tdel]', host).forEach(el => el.addEventListener('click', () => { state.tiles.splice(+el.dataset.tdel, 1); renderTilesEdit(); applyTiles(); }));
  }

  function renderBpEdit() {
    const host = $('#rgBpEdit');
    const previewImgs = collectPreviewImages();
    let html = '';
    state.bpRewards.forEach((r, i) => {
      html += `<div class="rgBpEdit">` +
        `<input class="rgBName" data-bi="${i}" value="${esc(r.name)}" placeholder="報酬名">` +
        `<select class="rgBImg" data-bi="${i}">${previewImgs.map(p => `<option value="${p}"${p === r.img ? ' selected' : ''}>${p.replace('_preview', '')}</option>`).join('')}</select>` +
        `<label class="rgCheck"><input type="checkbox" data-baur="${i}"${r.aurora ? ' checked' : ''}>オーロラ</label>` +
        `<label class="rgCheck"><input type="checkbox" data-bhyp="${i}"${r.hyper ? ' checked' : ''}>Hyper枠</label>` +
        `<button class="rgDel" data-bdel="${i}">✕</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgBName', host).forEach(el => el.addEventListener('input', () => { state.bpRewards[+el.dataset.bi].name = el.value; applyBp(); }));
    $$('.rgBImg', host).forEach(el => el.addEventListener('change', () => { state.bpRewards[+el.dataset.bi].img = el.value; applyBp(); }));
    $$('[data-baur]', host).forEach(el => el.addEventListener('change', () => { state.bpRewards[+el.dataset.baur].aurora = el.checked; applyBp(); }));
    $$('[data-bhyp]', host).forEach(el => el.addEventListener('change', () => { state.bpRewards[+el.dataset.bhyp].hyper = el.checked; applyBp(); }));
    $$('[data-bdel]', host).forEach(el => el.addEventListener('click', () => { state.bpRewards.splice(+el.dataset.bdel, 1); renderBpEdit(); applyBp(); }));
  }

  let _previewImgCache = null;
  function collectPreviewImages() {
    if (_previewImgCache) return _previewImgCache;
    _previewImgCache = [];
    for (const cat of Object.keys(COSMETICS)) {
      for (const [name, def] of Object.entries(COSMETICS[cat])) {
        if (def.previewTex) _previewImgCache.push(def.previewTex);
      }
    }
    _previewImgCache.sort();
    return _previewImgCache;
  }

  // ---------------- パネル配線 ----------------
  function bindPanel() {
    // タブ
    $$('.rgTab').forEach(b => b.addEventListener('click', () => {
      $$('.rgTab').forEach(x => x.classList.toggle('on', x === b));
      $$('.rgPage').forEach(p => p.style.display = p.dataset.page === b.dataset.tab ? '' : 'none');
      if (b.dataset.tab === 'perks') renderGroupsEdit();
      if (b.dataset.tab === 'pass') renderBpEdit();
    }));

    const bindTxt = (id, fn) => $(id).addEventListener('input', e => { fn(e.target.value); });
    bindTxt('#rgTitle', v => { state.title = v; applyText(); });
    bindTxt('#rgSubscribe', v => { state.subscribe = v; applyText(); });
    bindTxt('#rgSave', v => { state.saveBadge = v; applyText(); });
    bindTxt('#rgBuyLabel', v => { state.buyLabel = v; applyText(); });
    bindTxt('#rgBuyPrice', v => { state.buyPrice = v; applyText(); });
    bindTxt('#rgWallet', v => { state.wallet = v; applyText(); });
    $('#rgPlus').addEventListener('change', e => { state.plus = e.target.checked; applyText(); });
    // ネームタグ
    const NAME_COLOURS = { default: '#dff8ff', yellow: '#ffff66', lime: '#b3ff66', green: '#66ff66', aqua: '#66ffb3', cyan: '#66ffff', blue: '#66bcff', purple: '#cc66ff', pink: '#ff80bb', red: '#ff6666', orange: '#ffaa66' };
    const ncSel = $('#rgNameColour');
    ncSel.innerHTML = Object.keys(NAME_COLOURS).map(k => `<option value="${k}"${k === state.nameColour ? ' selected' : ''}>${k}</option>`).join('');
    ncSel.addEventListener('change', () => { state.nameColour = ncSel.value; applySkin(); });
    $('#rgNametag').addEventListener('input', e => { state.nametag = e.target.value; applySkin(); });
    bindTxt('#rgBpTitle', v => { state.bpTitle = v; applyText(); });
    bindTxt('#rgBpSub', v => { state.bpSub = v; applyText(); });
    bindTxt('#rgBpMore', v => { state.bpMore = v; applyBp(); });

    for (const k of ['grad0', 'grad1', 'grad2', 'grad3', 'hyper', 'free', 'icon', 'tile']) {
      $('#rgC-' + k).addEventListener('input', e => { state.colors[k] = e.target.value; applyColors(); });
    }

    $$('.rgPresets .rgMini').forEach(b => b.addEventListener('click', () => {
      const p = PRESETS[b.dataset.preset];
      state.colors = { ...state.colors, ...p };
      updatePanelInputs(); applyColors();
    }));

    $('#rgAddGroup').addEventListener('click', () => {
      state.groups.push({ title: 'New group', sub: '', wide: false, items: [{ icon: 'star', label: 'New perk', sub: '', free: '0', hyper: '0' }] });
      renderGroupsEdit(); applyBenefits();
    });
    $('#rgAddTile').addEventListener('click', () => {
      state.tiles.push({ icon: 'star', title: 'New perk', sub: '' });
      renderTilesEdit(); applyTiles();
    });
    $('#rgAddBp').addEventListener('click', () => {
      state.bpRewards.push({ name: 'New reward', img: collectPreviewImages()[0] || 'pet_brown_reindeer_preview', aurora: false, hyper: true });
      renderBpEdit(); applyBp();
    });

    $('#rgRandom').addEventListener('click', randomize);
    $('#rgReset').addEventListener('click', () => {
      state = JSON.parse(JSON.stringify(DEFAULT_STATE));
      updatePanelInputs(); applyAll(); buildSkinPicker();
    });
    $('#rgSavePng').addEventListener('click', exportPng);
  }

  function updatePanelInputs() {
    $('#rgTitle').value = state.title;
    $('#rgSubscribe').value = state.subscribe;
    $('#rgSave').value = state.saveBadge;
    $('#rgBuyLabel').value = state.buyLabel;
    $('#rgBuyPrice').value = state.buyPrice;
    $('#rgWallet').value = state.wallet;
    $('#rgPlus').checked = !!state.plus;
    const _nc = $('#rgNametag'); if (_nc) _nc.value = state.nametag || '';
    const _ncs = $('#rgNameColour'); if (_ncs) _ncs.value = state.nameColour || 'default';
    $('#rgBpTitle').value = state.bpTitle;
    $('#rgBpSub').value = state.bpSub;
    $('#rgBpMore').value = state.bpMore;
    for (const k of ['grad0', 'grad1', 'grad2', 'grad3', 'hyper', 'free', 'icon', 'tile']) {
      const el = $('#rgC-' + k);
      if (el) el.value = state.colors[k];
    }
  }

  // ---------------- ランダム ----------------
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function randomize() {
    const r = () => Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
    state.title = pick(['HyperRank', 'MegaRank', 'UltraRank', 'NetherRank', 'AquaRank', 'TurboRank', 'CrownRank', 'CosmicRank']);
    state.subscribe = pick(['Subscribe', 'Subscribe · $9.99/month', 'Subscribe · $14.99/month', 'Subscribe · $19.99/month']);
    state.saveBadge = pick(['Save 10%', 'Save 20%', 'Save 32%', 'Save 45%', 'Save 50%', 'Best value']);
    state.buyPrice = pick(['800', '1,200', '1,600', '2,000', '2,400']);
    state.wallet = pick(['0', '500', '1,600', '9,999', '100,000']);
    state.nametag = pick(['UnrulyPenguin77', 'SneakyLlama42', 'CrazyWaffle9', 'TurboMelon21', 'FunkyNoodle8', 'SpicyPickle13', 'WobblyBadge55', 'JollyCarrot3']) + (Math.random() < 0.5 ? Math.floor(Math.random() * 100) : '');
    state.nameColour = pick(Object.keys(NAME_COLOUR_HEX));
    state.plus = Math.random() < 0.7;
    state.colors = { grad0: '#1a1f2e', grad1: r(), grad2: r(), grad3: r(), hyper: pick(['#3fd2f2', '#ffd700', '#ff66cc', '#7dff9e', '#ff9c54']), tile: '#3c4b68', icon: '#85baff', free: '#cfcfcf' };
    for (const g of state.groups) {
      for (const it of g.items) {
        if (Math.random() < 0.4) it.icon = pick(Object.keys(ICONS));
        it.free = pick(['0', '1', '3', '5', '8', '10', '30', '50', '100']);
        it.hyper = pick(['2', '7', '16', '12', '90', '120', '200', '500']);
      }
    }
    const cats = ['skin', 'head', 'eyebrows', 'eyes', 'hat', 'back', 'body', 'legs', 'shoes'];
    for (const cat of cats) {
      const items = cosmeticItems(cat);
      state.skin[cat] = pick(items).name;
    }
    updatePanelInputs(); applyAll(); buildSkinPicker();
  }

  // ---------------- PNG 書き出し ----------------
  async function exportPng() {
    const btn = $('#rgSavePng');
    btn.disabled = true; btn.textContent = '生成中...';
    try {
      const target = document.querySelector('.EverythingMenu');
      const canvas = await html2canvas(target, {
        scale: 2,
        useCORS: true,
        backgroundColor: null,
        windowWidth: 1280,
        windowHeight: 900,
        width: 1280,
        height: 900,
        logging: false
      });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = (state.title || 'rank').replace(/[^\w-]+/g, '_') + '_' + Date.now() + '.png';
      a.click();
    } catch (e) {
      console.error(e);
      alert('保存に失敗しました: ' + e.message);
    } finally {
      btn.disabled = false; btn.textContent = '画像を保存 (PNG)';
    }
  }

  // ============================= パレット =============================
  const PRESETS = {
    default: {},
    purple: { grad1: '#5a1e9f', grad2: '#a04df0', grad3: '#7a2fd7', hyper: '#d98fff' },
    red: { grad1: '#9f1e2e', grad2: '#f05a4d', grad3: '#d72f3f', hyper: '#ff9c8f' },
    green: { grad1: '#1e7f3f', grad2: '#4df07d', grad3: '#2fd75f', hyper: '#8fff9e' },
    gold: { grad1: '#8f6a1e', grad2: '#f0c44d', grad3: '#d7a52f', hyper: '#ffd700' },
    pink: { grad1: '#9f1e6e', grad2: '#f04da4', grad3: '#d72f8f', hyper: '#ff9cd9' }
  };

  document.addEventListener('DOMContentLoaded', boot);
})();
