// app.js — bloxd.io HyperRank / Block Pass ジェネレーター (本家DOMベース)
/* global BloxdCharPreview */
(function () {
  'use strict';

  // ============================= 定数 =============================
  const NAME_COLOUR_HEX = { default: '#dff8ff', yellow: '#ffff66', lime: '#b3ff66', green: '#66ff66', aqua: '#66ffb3', cyan: '#66ffff', blue: '#66bcff', purple: '#cc66ff', pink: '#ff80bb', red: '#ff6666', orange: '#ffaa66' };
  const RAINBOW = ['#ff66ff', '#66ff66', '#66ffb3', '#66bcff', '#cc66ff', '#ff6666'];

  // 本家 nameColour パレット (rnibpp.main から抽出) — applySkin 用
  // (上と同一)

  let ICONS = {};

  let state = null;
  let preview = null;
  let COSMETICS = null, ATLAS_MAP = null, PET_DEFS = null, BP_DEFAULT = null;
  let STORE_HOME_HTML = null;   // assets/store_home_static.html (fetchキャッシュ)
  let snapshotData = null;      // 3Dプレビューのスナップショット (dataURL)
  let snapshotTimer = null;
  let bpEditTier = 0;           // BlockPassエディタで編集中のティア (0始まり)

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  // ============================= デフォルトState =============================
  function defaultRank() {
    return {
      title: 'HyperRank',
      subscribe: 'Subscribe · $11.99/month',
      saveBadge: 'Save 32%',
      buyLabel: 'Buy 30 days',
      buyPrice: '1,600',
      colors: {
        grad0: '#1a1f2e', grad1: '#222a9f', grad2: '#2e80ee', grad3: '#2671d7',
        hyper: '#3fd2f2', tile: '#3c4b68', icon: '#85baff', free: '#cfcfcf'
      },
      // ストアトップのランクタイルに並ぶ特典リスト (本家ストアDOMと同一)
      tilePerks: [
        { icon: 'house', label: 'More homes & protectors', rainbow: false },
        { icon: 'crown', label: 'Block Pass Hyper track', rainbow: false },
        { icon: 'palette', label: 'Colourful names', rainbow: true },
        { icon: 'shirt', label: 'Unlock capes', rainbow: false },
        { icon: 'user', label: 'HyperRank nametag', rainbow: false },
        { icon: 'plus', label: 'No adverts & 6 more', rainbow: false }
      ],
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
      tiles: [
        { icon: 'palette', title: 'Colourful names', sub: "Pick your name's colour", rainbow: true },
        { icon: 'shirt', title: 'Unlock capes', sub: 'Wear any cape' },
        { icon: 'user', title: 'HyperRank nametag', sub: 'The logo by your name' },
        { icon: 'eye-slash', title: 'No adverts', sub: 'Play without breaks' }
      ],
      // 詳細ページ内の Block Pass 紹介タイル
      bp: {
        title: 'Block Pass · 🎅 Christmas: Hyper track',
        sub: '20 tiers · ends January 1',
        rewards: [
          { name: 'Reindeer Pet', img: 'pet_brown_reindeer_preview', aurora: false, hyper: true },
          { name: 'Aurora Borealis Profile Effect', img: '', aurora: true, hyper: true },
          { name: 'Skis', img: 'shoes_21_preview', aurora: false, hyper: true },
          { name: 'Chill Bill 4/4: Snow', img: 'character_snowman_preview', aurora: false, hyper: true }
        ],
        more: '+2',
        facts: [
          { icon: 'angles-up', text: '4× XP boosts, not 2×' },
          { icon: 'lock-open', text: "Hyper rewards from tiers you've already reached unlock at once" }
        ]
      }
    };
  }

  function defaultState() {
    return {
      wallet: '1,600',
      plus: true,
      storeNew: false,
      nametag: 'UnrulyPenguin77',
      nameColour: 'default',
      screen: 'store',        // 'store' | 'blockpass'
      storeView: 'detail',    // 'home' | 'detail'
      activeRank: 0,
      ranks: [defaultRank()],
      skin: {
        // 本家ストア表示中のキャラ (seasonPass1 Snowman セット) と同一
        skin: 'skin_7', head: 'head_22', eyebrows: 'eyebrows_0', eyes: 'eyes_11',
        hat: 'hat_37', back: 'back_none', body: 'body_48', legs: 'legs_32', shoes: 'shoes_21',
        hands: 'hands_0', cape: 'cape_none', pet: 'pet_brown_reindeer'
      },
      bp: null   // boot() で assets/bp_default.json から読み込み
    };
  }

  // ============================= 本家DOM抽出テンプレ =============================
  // Block Pass の報酬背景エフェクト (本家DOMからそのまま抽出)
  const PACK_EFFECTS = {
    candyCane: '<div class="CandyCanePackBackground PackBackground PackBackgroundSimple"><div class="CandyCanePackBackgroundInner"><div class="CandyCanePeppermint" style="left: 32%; top: 56%; width: 36cqh; height: 36cqh;"></div><div class="CandyCaneWrap" style="left: 20%; top: 6%; transform: rotate(-18deg) scaleX(-1);"><div class="CandyCane" style="height: 80cqh; animation-delay: 0s; animation-duration: 3.2s;"></div></div><div class="CandyCaneWrap" style="left: 50%; top: 6%; transform: rotate(18deg);"><div class="CandyCane" style="height: 80cqh; animation-delay: 0s; animation-duration: 3.2s;"></div></div></div></div>',
    snowflakes: '<div class="SnowflakesPackBackground PackBackground PackBackgroundSimple"><div class="SnowflakesPackBackgroundInner"><div class="SnowflakesSnowLayer SnowflakesSnowFar"></div><div class="SnowflakesCrystal" style="left: 13%; top: 13%; width: 74cqw;"><div class="SnowflakesCrystalSpin" style="animation-duration: 40s; animation-direction: normal;"></div></div><div class="SnowflakesGlint" style="left: 10%; top: 12%; width: 14cqh; height: 14cqh; animation-delay: 0s;"></div><div class="SnowflakesGlint" style="left: 78%; top: 76%; width: 11cqh; height: 11cqh; animation-delay: 0s;"></div><div class="SnowflakesSheen"></div></div></div>',
    jingleBells: '<div class="JingleBellsPackBackground PackBackground PackBackgroundSimple"><div class="JingleBellsPackBackgroundInner"><div class="JingleGarlands JingleGarlandsIcon"><div class="JingleGarland"><div class="JingleSwag"><div class="JingleSwagGarland"></div><div class="JingleBow"></div><div class="JingleBow JingleBowEnd"></div><div class="JingleSwagHang JingleBellPair"><div class="JingleBell"></div><div class="JingleBell"></div></div></div></div></div></div></div>',
    aurora: '<div class="AuroraPackBackground PackBackground PackBackgroundSimple"><div class="AuroraPackBackgroundInner"><div class="AuroraStar" style="left: 10%; top: 14%; width: 9cqh; height: 9cqh; animation-delay: 0s; animation-duration: 2.2s;"></div><div class="AuroraStar" style="left: 34%; top: 6%; width: 7cqh; height: 7cqh; animation-delay: 0s; animation-duration: 2.6s;"></div><div class="AuroraStar" style="left: 72%; top: 10%; width: 10cqh; height: 10cqh; animation-delay: 0s; animation-duration: 3s;"></div><div class="AuroraStar" style="left: 86%; top: 36%; width: 7cqh; height: 7cqh; animation-delay: 0s; animation-duration: 3.4s;"></div><div class="AuroraStar" style="left: 20%; top: 56%; width: 7cqh; height: 7cqh; animation-delay: 0s; animation-duration: 3.8s;"></div><div class="AuroraStar" style="left: 58%; top: 62%; width: 8cqh; height: 8cqh; animation-delay: 0s; animation-duration: 2.2s;"></div><div class="AuroraCurtain AuroraCurtainViolet"></div><div class="AuroraCurtain AuroraCurtainGreen"></div><div class="AuroraCurtain AuroraCurtainCyan"></div><div class="AuroraSparkle" style="left: 46%; top: 24%; width: 26cqh; height: 26cqh; animation-delay: 0s;"></div><div class="AuroraRidge"></div></div></div>'
  };

  // ============================= 初期化 =============================
  async function boot() {
    state = defaultState();

    // 本家 DOM から SVG アイコンを収集 + FAアイコンセット
    collectIcons();
    try {
      const fa = await fetch('assets/fa_icons.json').then(r => r.json());
      for (const [name, def] of Object.entries(fa)) {
        if (!ICONS[name]) ICONS[name] = { vb: '0 0 ' + def.w + ' ' + def.h, d: def.d };
      }
    } catch (e) { console.warn('fa icons load failed', e); }

    // データ読み込み
    const [cos, am, pets, bpDef] = await Promise.all([
      fetch('assets/cosmetics.json').then(r => r.json()),
      fetch('assets/atlas_map.json').then(r => r.json()),
      fetch('assets/pet_defs.json').then(r => r.json()).catch(() => ({})),
      fetch('assets/bp_default.json').then(r => r.json()).catch(() => null)
    ]);
    COSMETICS = cos; ATLAS_MAP = am; PET_DEFS = pets;
    BP_DEFAULT = bpDef;
    state.bp = bpDef ? JSON.parse(JSON.stringify(bpDef)) : fallbackBp();
    // プロモバナーの既定値 (bp_default.json に無い場合)
    state.bp.promo = Object.assign(
      { show: true, name: 'High Society', count: '16 Items', cta: 'View in Store',
        chars: ['character_jean_preview', 'character_jane_preview', 'character_john_preview', 'character_joe_preview'] },
      state.bp.promo || {});

    // プロモバナーのホスト (本家DOM位置: EverythingMenuBody の直後)
    const menuBody = document.querySelector('.EverythingMenuBody');
    if (menuBody && !document.getElementById('rankgenBanner')) {
      const banner = document.createElement('div');
      banner.className = 'EverythingMenuBannerDiv';
      banner.id = 'rankgenBanner';
      banner.style.display = 'none';
      menuBody.insertAdjacentElement('afterend', banner);
    }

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

    setScreen('store');
    applyAll();
    startClock();
    document.title = 'HyperRank - bloxd.io (Rank Generator)';
  }

  function fallbackBp() {
    // bp_default.json が取れない場合の最小フォールバック
    return {
      header: { title: 'Block Pass · 🎅 Christmas', tier: 0, barPct: 0, xpText: '0 / 1400 XP', nextTier: '1', timeLeft: 'Ends in 28d 21h', hint: 'Play any game to earn XP', guest: 'Log in to keep your pass progress', ticketHyper: 'Hyper', ticketFree: 'Free', unlockPrice: '5,500' },
      hyperOwned: false, claimedUpTo: 0, upsell: true, unlockAll: true,
      columns: [], promo: { show: true, name: 'High Society', count: '16 Items', cta: 'View in Store', chars: ['character_jean_preview', 'character_jane_preview', 'character_john_preview', 'character_joe_preview'] }
    };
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

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  // ============================= 画面切替 =============================
  function menuTabs() {
    return {
      store: [...document.querySelectorAll('.EverythingMenuTab')].find(t => t.querySelector('.EverythingMenuTabCosmeticShopText')),
      blockpass: [...document.querySelectorAll('.EverythingMenuTab')].find(t => /Block Pass/.test(t.textContent) && !t.querySelector('.EverythingMenuTabKey'))
    };
  }

  function setScreen(screen) {
    state.screen = screen;
    const bpScreen = $('#rankgenBpScreen');
    const tabs = menuTabs();
    if (screen === 'blockpass') {
      if (bpScreen) bpScreen.style.display = 'flex';
      showStoreViews(false);
      if (tabs.blockpass) { tabs.blockpass.classList.add('EverythingMenuTabActive'); tabs.blockpass.setAttribute('data-pad-selected', 'true'); }
      if (tabs.store) { tabs.store.classList.remove('EverythingMenuTabActive'); tabs.store.removeAttribute('data-pad-selected'); }
      renderBpScreen();
      setBanner(true);
    } else {
      if (bpScreen) bpScreen.style.display = 'none';
      showStoreViews(true);
      if (tabs.store) { tabs.store.classList.add('EverythingMenuTabActive'); tabs.store.setAttribute('data-pad-selected', 'true'); }
      if (tabs.blockpass) { tabs.blockpass.classList.remove('EverythingMenuTabActive'); tabs.blockpass.removeAttribute('data-pad-selected'); }
    }
  }

  function showStoreViews(show) {
    const home = $('#rankgenStoreHost');
    const detail = $('.Store.StoreDetailView');
    if (!show) {
      // 詳細/ホームを非表示 (Block Pass を表示中)
      if (detail) detail.style.display = 'none';
      hideStoreHome();
      return;
    }
    if (state.storeView === 'home') {
      if (detail) detail.style.display = 'none';
      showStoreHome();
      setBanner(true);
    } else {
      hideStoreHome();
      if (detail) detail.style.display = '';
      setBanner(false);
    }
  }

  function setStoreView(view) {
    state.storeView = view;
    showStoreViews(true);
  }

  function setBanner(show) {
    const b = $('#rankgenBanner');
    if (!b) return;
    if (show && state.bp && state.bp.promo && state.bp.promo.show) {
      b.innerHTML = promoBannerHtml();
      b.style.display = '';
      b.style.visibility = 'visible';
      b.style.opacity = '1';
    } else {
      b.style.display = 'none';
      b.innerHTML = '';
    }
  }

  function wirePage() {
    // メニュータブ (Store / Block Pass)
    const tabs = menuTabs();
    if (tabs.store) tabs.store.addEventListener('click', () => {
      if (state.screen !== 'store') setScreen('store');
      else setStoreView('home');
    });
    if (tabs.blockpass) tabs.blockpass.addEventListener('click', () => setScreen('blockpass'));

    // 詳細ページの戻るボタン → ストアトップへ
    const back = $('.StoreDetailBackButton');
    if (back) back.addEventListener('click', () => setStoreView('home'));

    // タイトル (logo の隣のテキスト)
    const titleEl = $('#rankgenTitle');
    if (titleEl) titleEl.textContent = state.ranks[0].title;
  }

  // ============================= 適用 (詳細ページ) =============================
  function activeRank() { return state.ranks[state.activeRank] || state.ranks[0]; }

  function applyAll() {
    applyText();
    applyColors();
    applyBenefits();
    applyBpFeatured();
    applyTiles();
    applySkin();
    renderRankTiles();
  }

  function applyText() {
    const r = activeRank();
    document.title = (r.title || 'HyperRank') + ' - bloxd.io';
    $('#rankgenTitle').textContent = r.title;
    $('#rankgenSubscribe').textContent = r.subscribe;
    $('#rankgenSave').textContent = r.saveBadge;
    $('#rankgenBuyLabel').textContent = r.buyLabel;
    $('#rankgenBuyPrice').textContent = r.buyPrice;
    $('#rankgenWallet').textContent = state.wallet;
    $('#rankgenPlus').style.display = state.plus ? '' : 'none';
    $('#rankgenBpTitle').textContent = r.bp.title;
    $('#rankgenBpSub').textContent = r.bp.sub;
    applyStoreNew();
  }

  function applyStoreNew() {
    const tab = menuTabs().store;
    if (!tab) return;
    let badge = tab.querySelector('.NewBadge');
    if (state.storeNew && !badge) {
      badge = document.createElement('span');
      badge.className = 'NewBadge';
      badge.textContent = 'NEW';
      tab.appendChild(badge);
    } else if (!state.storeNew && badge) {
      badge.remove();
    }
  }

  function applyColors() {
    const c = activeRank().colors;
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
    for (const g of activeRank().groups) {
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

  function applyBpFeatured() {
    const host = $('#rankgenBpRewards');
    if (!host) return;
    const rank = activeRank();
    host.style.setProperty('--rewardColumns', 5); // 本家DOM: 5列固定 (報酬4個+余白)
    let html = '';
    for (const r of rank.bp.rewards) {
      const auroraIcon = r.aurora
        ? `<span class="SeasonPassRewardIconPreview SeasonPassRewardIconEffect">${PACK_EFFECTS.aurora}</span>`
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
    if (rank.bp.more) html += `<span class="HyperRankBattlePassMore" id="rankgenBpMore">${esc(rank.bp.more)}</span>`;
    host.innerHTML = html;

    const facts = $('#rankgenBpFacts');
    if (facts) {
      facts.innerHTML = rank.bp.facts.map(f => `<li>${svgIcon(f.icon)}${esc(f.text)}</li>`).join('');
    }
  }

  function rainbowize(text) {
    let out = '';
    for (let i = 0; i < text.length; i++) {
      out += `<span style="color: ${RAINBOW[(i * 5) % RAINBOW.length]};">${esc(text[i])}</span>`;
    }
    return out;
  }

  function applyTiles() {
    const host = $('#rankgenTiles');
    if (!host) return;
    let html = '';
    for (const t of activeRank().tiles) {
      html += `<div class="HyperRankPerkTile">` +
        `<span class="HyperRankPerkIcon">${svgIcon(t.icon)}</span>` +
        `<div class="HyperRankPerkText"><b>${t.rainbow ? `<span class="StoreRainbowText">${rainbowize(t.title)}</span>` : esc(t.title)}</b>` +
        `${t.sub ? `<small>${esc(t.sub)}</small>` : ''}</div></div>`;
    }
    host.innerHTML = html;
  }

  async function applySkin() {
    if (!preview || !preview.ready) return;
    try {
      const skinState = Object.assign({}, state.skin, {
        nametag: state.nametag,
        nameColour: NAME_COLOUR_HEX[state.nameColour] || state.nameColour
      });
      await preview.setState(skinState, COSMETICS, ATLAS_MAP, PET_DEFS);
    } catch (e) { console.warn(e); }
    scheduleSnapshot();
  }

  function scheduleSnapshot() {
    clearTimeout(snapshotTimer);
    snapshotTimer = setTimeout(updateSnapshot, 350);
  }

  function updateSnapshot() {
    if (preview && preview.ready) {
      try { snapshotData = preview.snapshot(); } catch (e) { /* ignore */ }
    }
    $$('.RankGenTileSnapshot').forEach(img => {
      if (snapshotData) {
        img.src = snapshotData;
        const stage = img.closest('.HyperRankStage');
        if (stage) stage.classList.add('HyperRankStageDrawn');
      }
    });
  }

  // ============================= ストアトップ =============================
  async function ensureStoreHome() {
    if (STORE_HOME_HTML !== null) return STORE_HOME_HTML;
    try {
      STORE_HOME_HTML = await fetch('assets/store_home_static.html').then(r => r.text());
    } catch (e) {
      console.warn('store home template load failed', e);
      STORE_HOME_HTML = '<!--RG_RANK_TILES-->';
    }
    return STORE_HOME_HTML;
  }

  async function showStoreHome() {
    const host = $('#rankgenStoreHost');
    if (!host) return;
    if (!host.dataset.built) {
      const tpl = await ensureStoreHome();
      host.innerHTML = tpl.replace('<!--RG_RANK_TILES-->', '<div id="rankgenRankTiles"></div>');
      host.dataset.built = '1';
      // 新着セールのカウントダウン表示を開始
      host.querySelectorAll('.DaysClockCountdown').forEach(el => { el.dataset.clock = '1'; });
      renderRankTiles();
    }
    host.className = 'Store';
    host.style.cssText = '';
    host.style.display = '';
  }

  function hideStoreHome() {
    const host = $('#rankgenStoreHost');
    if (!host) return;
    host.className = 'Menu ShopBody HidableBannerWrapperHidden';
    host.style.cssText = 'position: absolute; visibility: hidden; opacity: 0; pointer-events: none;';
    host.style.display = 'none';
  }

  function rankTileHtml(rank, i) {
    const logoSrc = ($('#rankgenTitleBox img.HyperRankLogo') || {}).src || '';
    const perks = rank.tilePerks.map(p =>
      `<li><span class="HyperRankPerkIcon">${svgIcon(p.icon)}</span>${p.rainbow ? `<span class="StoreRainbowText">${rainbowize(p.label)}</span>` : esc(p.label)}</li>`
    ).join('');
    return `<div class="StoreTile StoreSuperRankTile StoreHyperRankTile" data-ranktile="${i}" aria-label="${esc(rank.title)}">` +
      `<div class="HyperRankStage StoreHyperRankTileStage">` +
      `<div class="HyperRankStageGlow"></div>` +
      `<img class="HyperRankLogo HyperRankStageStandIn" src="${logoSrc}" alt="">` +
      `<div class="HyperRankStageLive"><div class="CharCustomisationPreview"><img class="RankGenTileSnapshot" alt=""></div></div>` +
      `<div class="HyperRankStageFloor"></div></div>` +
      `<div class="StoreTileContent">` +
      `<div class="StoreTileTitle StoreSuperRankTitle"><img class="HyperRankLogo" src="${logoSrc}" alt=""> ${esc(rank.title)}</div>` +
      `<ul class="HyperRankTilePerks">${perks}</ul>` +
      `<div class="StoreTileActions"><div class="StoreSubscribe"><div class="StoreCta StoreSubscribeCta"><div class="NewButton HyperButton StoreSubscribeButton"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody"><span class="StoreCtaLabel">${esc(rank.subscribe)}</span></div></div><span class="StoreSubscribeSave">${esc(rank.saveBadge)}</span></div></div>` +
      `<div class="StoreCta StoreCtaLabelFirst"><div class="NewButton DarkBlueButton StoreCtaButton"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody"><span class="StoreCtaLabel" title="${esc(rank.buyLabel)}">${esc(rank.buyLabel)}</span><span class="StoreCtaPrice">·<span class="PremiumCurrencyAmount"><img class="PremiumCurrencyIcon" src="static/media/superGem.c1f678d63014e29926031a861d0a0671.svg" alt="" draggable="false">${esc(rank.buyPrice)}</span></span></div></div></div></div>` +
      `</div></div>`;
  }

  function renderRankTiles() {
    const host = $('#rankgenRankTiles');
    if (!host) return;
    host.innerHTML = state.ranks.map(rankTileHtml).join('');
    $$('.StoreTile[data-ranktile]', host).forEach(el => {
      el.addEventListener('click', () => {
        state.activeRank = +el.dataset.ranktile;
        if (state.storeView !== 'detail') setStoreView('detail');
        applyAll();
      });
    });
    updateSnapshot();
  }

  // 新着セールのカウントダウン (NewPlayerDealBanner の時計)
  function startClock() {
    setInterval(() => {
      $$('[data-clock]').forEach(el => {
        const m = /^(\d+)d\s*(\d+):(\d+):(\d+)$/.exec(el.textContent.trim());
        if (!m) return;
        let d = +m[1], h = +m[2], mi = +m[3], s = +m[4];
        s -= 1;
        if (s < 0) { s = 59; mi -= 1; }
        if (mi < 0) { mi = 59; h -= 1; }
        if (h < 0) { h = 23; d -= 1; }
        if (d < 0) { d = 0; h = 0; mi = 0; s = 0; }
        el.textContent = `${d}d ${String(h).padStart(2, '0')}:${String(mi).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      });
    }, 1000);
  }

  // ============================= Block Pass 画面 =============================
  function bpRewardIcon(r) {
    if (!r) return '';
    switch (r.type) {
      case 'xp':
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-xpBoost"><span class="SeasonPassRewardIconMultiplier"><span>${esc(r.mult || '2×')}</span><span class="SeasonPassRewardIconMultiplierXp">XP</span></span></span>`;
      case 'gems':
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-gameCurrency">${svgIcon('coins')}</span>`;
      case 'bonus':
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-superGemBonus"><img class="SeasonPassRewardIconPreview" src="static/media/${esc(r.img || 'tier2')}.webp" alt="" draggable="false"></span>`;
      case 'effect':
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-cosmetic SeasonPassRewardIconWithEffect"><span class="SeasonPassRewardIconPreview SeasonPassRewardIconEffect">${PACK_EFFECTS[r.effect] || PACK_EFFECTS.aurora}</span></span>`;
      case 'char': {
        const imgs = (Array.isArray(r.imgs) && r.imgs.length ? r.imgs : [r.img, r.img2, r.img3]).filter(Boolean);
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-cosmetic"><span class="SeasonPassRewardIconPreview SeasonPassRewardIconCharacter">${imgs.map(n => `<img src="textures/charSkins/previews/${esc(n)}.png" alt="" draggable="false">`).join('')}</span></span>`;
      }
      default: // cosmetic (単一画像) — 本家DOM: img自体に SeasonPassRewardIconPreview クラス
        return `<span class="SeasonPassRewardIcon SeasonPassRewardIcon-cosmetic">${r.img ? `<img class="SeasonPassRewardIconPreview" src="textures/charSkins/previews/${esc(r.img)}.png" alt="" draggable="false">` : ''}</span>`;
    }
  }

  function bpTileHtml(r, tier, rail, final) {
    if (!r) return '';
    const bp = state.bp;
    const reached = tier <= bp.header.tier;
    const claimed = tier <= (bp.claimedUpTo || 0);
    const hyper = rail === 'hyper';
    const owned = !hyper || bp.hyperOwned;
    const claimable = reached && owned && !claimed;
    const locked = !reached || !owned;
    let cls = 'SeasonPassRewardTile SeasonPassRewardTile-large';
    if (locked) cls += ' SeasonPassRewardTile-locked';
    if (claimable) cls += ' SeasonPassRewardTile-claimable';
    if (claimed) cls += ' SeasonPassRewardTile-claimed';
    if (hyper) cls += ' SeasonPassRewardTile-hyper';
    const padlock = (hyper && !bp.hyperOwned) ? `<span class="SeasonPassRewardTilePadlock" title="HyperRank reward">${svgIcon('lock')}</span>` : '';
    const claim = claimable ? '<span class="SeasonPassRewardTileClaim">Claim</span>' : '';
    const ribbon = final ? '<span class="SeasonPassTrackFinalRibbon">Final reward</span>' : '';
    let openTagExtra = '';
    if (r.gameArt && r.type === 'gems') {
      openTagExtra = ` SeasonPassRewardTile-gameArt" style="--tileGameArt: url('${esc(r.gameArt)}');`;
    }
    return `<div class="${cls}${openTagExtra}" title="${esc(r.name)}">` +
      `<button type="button" class="SeasonPassRewardTilePreview" aria-label="${esc(r.name)}"></button>` +
      bpRewardIcon(r) +
      `<span class="SeasonPassRewardTileName"><span class="SeasonPassRewardTileNameText SmallTextBold">${esc(r.name)}</span></span>` +
      padlock + claim +
      `<span class="SeasonPassRewardTileConfetti"></span>` + ribbon + `</div>`;
  }

  function renderBpScreen() {
    const host = $('#rankgenBpScreen');
    if (!host || !state.bp) return;
    const bp = state.bp;
    const h = bp.header;
    const logoSrc = ($('#rankgenTitleBox img.HyperRankLogo') || {}).src || '';
    const nTiers = bp.columns.length;
    let cols = '';
    bp.columns.forEach((c, i) => {
      const tier = i + 1;
      const last = i === nTiers - 1;
      let prog = 0;
      if (tier <= h.tier) prog = 100;
      else if (tier === h.tier + 1) prog = Math.max(0, Math.min(100, h.barPct || 0));
      const earning = tier === h.tier + 1;
      const nodeCls = earning ? ' SeasonPassTierNodeEarning' : (tier <= h.tier ? ' SeasonPassTierNodeReached' : '');
      cols += `<div class="SeasonPassTrackColumn${last ? ' SeasonPassTrackColumnFinal' : ''}" data-tier="${tier}">`;
      cols += `<div class="SeasonPassTrackSlot SeasonPassTrackSlot-hyper">${bpTileHtml(c.hyper, tier, 'hyper', last)}</div>`;
      cols += `<div class="SeasonPassTrackRoad"><span class="SeasonPassTrackRoadHalf SeasonPassTrackRoadLeft"><span class="SeasonPassTrackRoadProgress" style="--seasonPassRoadProgress: ${prog}%;"></span></span><span class="SeasonPassTrackRoadHalf SeasonPassTrackRoadRight"></span><span class="SeasonPassTierNode SeasonPassTierNodeLarge${nodeCls}"><span class="SeasonPassTierNodeNumber">${tier}</span></span></div>`;
      cols += `<div class="SeasonPassTrackSlot SeasonPassTrackSlot-free">${bpTileHtml(c.free, tier, 'free', last)}</div>`;
      cols += '</div>';
    });

    const unlockAll = (bp.unlockAll !== false)
      ? `<div class="SeasonPassTrackUnlockAll"><div class="NewButton GoldButton"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody"><span class="SeasonPassTrackUnlockAllLabel">Unlock all<span>·</span><span class="PremiumCurrencyAmount"><img class="PremiumCurrencyIcon" src="static/media/superGem.c1f678d63014e29926031a861d0a0671.svg" alt="" draggable="false">${esc(h.unlockPrice)}</span></span></div></div></div>`
      : '';

    const upsell = (!bp.hyperOwned && bp.upsell !== false)
      ? `<div class="SeasonPassHyperUpsell"><span class="SeasonPassHyperUpsellButtonWrapper"><div class="NewButton HyperButton SeasonPassHyperUpsellButton"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody"><img class="HyperRankLogo" src="${logoSrc}" alt=""> Get HyperRank</div></div></span></div>`
      : '';

    host.innerHTML = `<div class="SeasonPassScreenLoaded">` +
      `<header class="SeasonPassHeader">` +
      `<div class="SeasonPassHeaderTitleBlock"><h1 class="SeasonPassHeaderTitle">${esc(h.title)}</h1>${svgIcon('circle-question', 'CircleInfo SeasonPassHeaderInfo')}</div>` +
      `<div class="SeasonPassHeaderProgress"><div class="SeasonPassHeaderProgressRow">` +
      `<span class="SeasonPassHeaderTierBadge" title="Tier" aria-label="Tier ${esc(h.tier)}">${esc(h.tier)}</span>` +
      `<div class="SeasonPassHeaderBar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(h.barPct || 0)}"><div class="SeasonPassHeaderBarFill" style="width: ${h.barPct || 0}%;"></div><span class="SeasonPassHeaderBarText SmallTextBold">${esc(h.xpText)}</span></div>` +
      `${svgIcon('caret-right', 'SeasonPassHeaderNextArrow')}<span class="SeasonPassHeaderNextTier">${esc(h.nextTier)}</span></div>` +
      `<div class="SeasonPassHeaderFootnotes">` +
      `<span class="SeasonPassHeaderTimeLeft">${svgIcon('hourglass')} ${esc(h.timeLeft)}</span>` +
      (h.hint ? `<span class="SeasonPassHeaderHint">${esc(h.hint)}</span>` : '') +
      (h.guest ? `<span class="SeasonPassHeaderGuest">${esc(h.guest)}</span>` : '') +
      `</div></div></header>` +
      `<div class="SeasonPassTrack${bp.hyperOwned ? '' : ' SeasonPassTrackHyperLocked'}">` +
      `<div class="SeasonPassTrackLabels">` +
      `<div class="SeasonPassTrackLabel SeasonPassTrackLabelHyper SeasonPassTrackLabelWithUpsell">` +
      `<span class="SeasonPassTicket SeasonPassTicket-hyper"><span class="SeasonPassTicketStub"><img class="HyperRankLogo" src="${logoSrc}" alt=""></span><span class="SeasonPassTicketBody"><span class="SeasonPassTicketName">${esc(h.ticketHyper)}</span></span><span class="SeasonPassTicketLock" title="HyperRank reward">${svgIcon('lock')}</span></span>` +
      upsell +
      `</div>` +
      `<div class="SeasonPassTrackLabel SeasonPassTrackLabelFree"><span class="SeasonPassTicket SeasonPassTicket-free"><span class="SeasonPassTicketStub">${svgIcon('star')}</span><span class="SeasonPassTicketBody"><span class="SeasonPassTicketName">${esc(h.ticketFree)}</span></span></span></div>` +
      `</div>` +
      `<div class="SeasonPassTrackScroller"><div class="SeasonPassTrackRow">${cols}${unlockAll}</div></div>` +
      `</div></div>`;
  }

  function promoBannerHtml() {
    const p = state.bp.promo;
    const chars = [p.chars[0], p.chars[1], p.chars[2], p.chars[3]].map(c =>
      `<img alt="character preview" class="CosmeticPackAdCharacterPreview" src="textures/charSkins/previews/${esc(c || 'character_jean_preview')}.png">`).join('');
    return `<div class="AdBannerContainer" style="align-items: center; justify-content: center; --ad-banner-scale: 1; display: flex; --ad-slot-width: 970px; --ad-slot-height: 90px;">` +
      `<div class="BloxdAdContainer" style="left: 50%; top: 50%; transform: translate(-50%, -50%);">` +
      `<div class="AdBanner CosmeticPackAd CosmeticPackAd728x90" style="scale: 1; transform-origin: center center;">` +
      `<div class="HighSocietyPackBackground PackBackground"><div class="HighSocietyPackBackgroundInner">` +
      `<div class="HighSocietyBlob HighSocietyBlob1"></div><div class="HighSocietyBlob HighSocietyBlob2"></div><div class="HighSocietyBlob HighSocietyBlob3"></div><div class="HighSocietyBlob HighSocietyBlob4"></div><div class="HighSocietyBlob HighSocietyBlob5"></div><div class="HighSocietyBlob HighSocietyBlob6"></div></div></div>` +
      `<div class="CosmeticPackAdOverlay"><div class="CosmeticPackAdCharacters">${chars}</div>` +
      `<div class="CosmeticPackAdFooter"><div class="CosmeticPackAdTitle"><div class="CosmeticPackAdName">${esc(p.name)}</div>` +
      `<div class="CosmeticPackAdItemCount"><span class="CosmeticPackAdItemCountInner">${esc(p.count)}</span></div></div>` +
      `<span class="CosmeticPackAdCta">${esc(p.cta)} ${svgIcon('arrow-up')}</span></div></div></div></div></div>`;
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
    document.documentElement.classList.add('rgPanel');

    bindPanel();
    buildSkinPicker();
    updatePanelInputs();

    // パネル分の領域にゲーム画面が収まるよう縮小率を更新
    updateShift();
    window.addEventListener('resize', updateShift);
  }

  function updateShift() {
    const root = document.documentElement;
    const pw = parseFloat(getComputedStyle(root).getPropertyValue('--rgPanelW')) || 336;
    root.style.setProperty('--rgZoom', Math.max(0.4, (window.innerWidth - pw) / window.innerWidth));
  }

  function panelHtml() {
    return `
    <div class="rgHead"><svg viewBox="0 0 512 512" class="rgHeadIcon"><path fill="currentColor" d="M404.7 216.1c12.3-39.7-5.1-82.7-41-101.9L288 75.9V32c0-17.7-14.3-32-32-32s-32 14.3-32 32V67.1l-87.6 20.7c-37.3 8.8-58.9 46.9-47.7 83.4 5.8 18.9 5.5 39.1-.8 57.9L73.9 320.6c-10.2 32.7 3.2 68.1 32.6 83.7l82.9 43.9c21.8 11.5 45.4 18.9 69.7 21.8v8.2c0 17.7 14.3 32 32 32s32-14.3 32-32v-8.2c24.3-2.9 47.9-10.3 69.7-21.8l82.9-43.9c29.4-15.6 42.8-51 32.6-83.7l-14.1-91.5c-6.2-18.8-6.5-39-.7-57.9zM256 320c-44.2 0-80-35.8-80-80s35.8-80 80-80 80 35.8 80 80-35.8 80-80 80z"/></svg><div><b>Rank Generator</b><small>BLOXD.IO (非公式)</small></div></div>
    <div class="rgTabs">
      <button class="rgTab on" data-tab="basic">基本</button>
      <button class="rgTab" data-tab="ranks">ランク</button>
      <button class="rgTab" data-tab="colors">配色</button>
      <button class="rgTab" data-tab="skin">スキン</button>
      <button class="rgTab" data-tab="perks">特典</button>
      <button class="rgTab" data-tab="blockpass">BlockPass</button>
    </div>
    <div class="rgBody">
      <div class="rgPage" data-page="basic">
        <div class="rgBox">
          <div class="rgBoxTitle">ランク表示 (詳細ページ)</div>
          <label>ランク名</label><input type="text" id="rgTitle">
          <div class="rgRow">
            <div><label>サブスク文言</label><input type="text" id="rgSubscribe"></div>
            <div><label>割引バッジ</label><input type="text" id="rgSave"></div>
          </div>
          <div class="rgRow">
            <div><label>購入ボタン文言</label><input type="text" id="rgBuyLabel"></div>
            <div><label>価格 (ジェム)</label><input type="text" id="rgBuyPrice"></div>
          </div>
        </div>
        <div class="rgBox">
          <div class="rgBoxTitle">ウォレット / タブ</div>
          <div class="rgRow">
            <div><label>ウォレット残高</label><input type="text" id="rgWallet"></div>
            <div><label>PLUS表示</label><label class="rgCheck" style="margin-top:1.4rem"><input type="checkbox" id="rgPlus"><span>表示</span></label></div>
          </div>
          <label class="rgCheck"><input type="checkbox" id="rgStoreNew"><span>Storeタブに「NEW」バッジを表示</span></label>
        </div>
        <div class="rgBox">
          <div class="rgBoxTitle">プレイヤー</div>
          <div class="rgRow">
            <div><label>ネームタグ (名前)</label><input type="text" id="rgNametag" maxlength="24"></div>
            <div><label>名前の色</label><select id="rgNameColour"></select></div>
          </div>
        </div>
      </div>

      <div class="rgPage" data-page="ranks" style="display:none">
        <div class="rgBox">
          <div class="rgBoxTitle">ランク一覧 — ストアトップに並びます</div>
          <div id="rgRankList"></div>
          <button class="rgAdd" id="rgAddRank">＋ ランクを追加</button>
          <div class="rgNote">選択中のランクが「基本 / 配色 / 特典」タブの編集対象です。ストアトップのランクタイルをクリックすると詳細ページが開きます (戻るボタンでトップへ)。</div>
        </div>
      </div>

      <div class="rgPage" data-page="colors" style="display:none">
        <div class="rgBox">
          <div class="rgBoxTitle">グラデーション (詳細ページ)</div>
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
      </div>

      <div class="rgPage" data-page="skin" style="display:none">
        <div class="rgBox">
          <div class="rgBoxTitle">コスメ / ペット</div>
          <div class="rgSkinTabs" id="rgSkinTabs"></div>
          <div class="rgSkinGrid" id="rgSkinGrid"></div>
        </div>
      </div>

      <div class="rgPage" data-page="perks" style="display:none">
        <div class="rgBox">
          <div class="rgBoxTitle">ゲーム特典 (詳細ページ)</div>
          <div id="rgGroups"></div>
          <button class="rgAdd" id="rgAddGroup">＋ グループを追加</button>
        </div>
        <div class="rgBox">
          <div class="rgBoxTitle">小タイル (詳細ページ)</div>
          <div id="rgTilesEdit"></div>
          <button class="rgAdd" id="rgAddTile">＋ タイルを追加</button>
        </div>
        <div class="rgBox">
          <div class="rgBoxTitle">特典リスト (ストアトップのタイル)</div>
          <div id="rgTilePerks"></div>
          <button class="rgAdd" id="rgAddTilePerk">＋ 項目を追加</button>
        </div>
        <div class="rgBox">
          <div class="rgBoxTitle">Block Pass 紹介タイル (詳細ページ)</div>
          <label>タイトル</label><input type="text" id="rgBpTitle">
          <label>期間</label><input type="text" id="rgBpSub">
          <div id="rgFactsEdit"></div>
          <button class="rgAdd" id="rgAddFact">＋ 注記を追加</button>
          <div id="rgBpEdit"></div>
          <button class="rgAdd" id="rgAddBp">＋ 報酬を追加</button>
          <div class="rgRow" style="margin-top:.4rem">
            <div><label>+N 表示</label><input type="text" id="rgBpMore"></div>
          </div>
        </div>
      </div>

      <div class="rgPage" data-page="blockpass" style="display:none">
        <div class="rgBox">
          <div class="rgBoxTitle">ヘッダー</div>
          <label>タイトル</label><input type="text" id="rgBpHTitle">
          <div class="rgRow">
            <div><label>現在ティア</label><input type="number" id="rgBpHTier" min="0" step="1"></div>
            <div><label>次ティア</label><input type="text" id="rgBpHNext"></div>
          </div>
          <label>XP 表示</label><input type="text" id="rgBpHxp">
          <label>進捗バー (<span id="rgBpHPctLbl">0</span>%)</label><input type="range" id="rgBpHPct" min="0" max="100" step="1">
          <label>残り時間</label><input type="text" id="rgBpHTime">
          <label>ヒント</label><input type="text" id="rgBpHHint">
          <label>ゲスト注記 (空で非表示)</label><input type="text" id="rgBpHGuest">
        </div>
        <div class="rgBox">
          <div class="rgBoxTitle">チケット / 解放状態</div>
          <div class="rgRow">
            <div><label>Hyperチケット名</label><input type="text" id="rgBpTkHyper"></div>
            <div><label>Freeチケット名</label><input type="text" id="rgBpTkFree"></div>
          </div>
          <label class="rgCheck"><input type="checkbox" id="rgBpOwned"><span>HyperRank所持 (Hyper枠を解放)</span></label>
          <div class="rgRow">
            <div><label>クレーム済みティア (まで)</label><input type="number" id="rgBpClaimed" min="0" step="1"></div>
            <div><label>まとめて解放 価格</label><input type="text" id="rgBpUnlock"></div>
          </div>
          <label class="rgCheck"><input type="checkbox" id="rgBpUnlockShow"><span>「Unlock all」ボタンを表示</span></label>
          <label class="rgCheck"><input type="checkbox" id="rgBpUpsell"><span>「Get HyperRank」ボタンを表示 (未所持時)</span></label>
        </div>
        <div class="rgBox">
          <div class="rgBoxTitle">報酬トラック</div>
          <label>編集するティア</label><select id="rgBpTierSel"></select>
          <div class="rgSlotEdit">
            <div class="rgSlotTitle">Hyper枠</div>
            <label>種類</label><select id="rgBpRType-h"></select>
            <label>名前</label><input type="text" id="rgBpRName-h">
            <div class="rgBpRFields" id="rgBpRFields-h"></div>
          </div>
          <div class="rgSlotEdit">
            <div class="rgSlotTitle">Free枠</div>
            <label>種類</label><select id="rgBpRType-f"></select>
            <label>名前</label><input type="text" id="rgBpRName-f">
            <div class="rgBpRFields" id="rgBpRFields-f"></div>
          </div>
          <div class="rgRow">
            <button class="rgAdd" id="rgAddBpTier">＋ ティアを追加</button>
            <button class="rgDelTier" id="rgDelBpTier">－ 最後のティアを削除</button>
          </div>
        </div>
        <div class="rgBox">
          <div class="rgBoxTitle">プロモバナー (下部)</div>
          <label class="rgCheck"><input type="checkbox" id="rgBpPromoShow"><span>バナーを表示</span></label>
          <div class="rgRow">
            <div><label>パック名</label><input type="text" id="rgBpPromoName"></div>
            <div><label>アイテム数</label><input type="text" id="rgBpPromoCount"></div>
          </div>
          <label>CTA文言</label><input type="text" id="rgBpPromoCta">
          <div class="rgRow" id="rgBpPromoChars"></div>
        </div>
      </div>
    </div>
    <div class="rgActions">
      <div class="NewButton GoldButton rgBtn" id="rgSavePng"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody">画像を保存 (PNG)</div></div>
      <div class="NewButton BlueButton rgBtn" id="rgRandom"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody">🎲 ランダム</div></div>
      <div class="NewButton DarkBlueButton rgBtn" id="rgReset"><div class="ButtonBottomBorder"></div><div class="ButtonTopBorder"></div><div class="ButtonBody">リセット</div></div>
    </div>`;
  }

  // ---------------- パネル: スキン ----------------
  const SKIN_CATS = [
    ['skin', 'スキン'], ['head', 'ヘア'], ['eyebrows', 'まゆげ'], ['eyes', '目'],
    ['hat', '帽子'], ['back', '背中'], ['body', 'トップス'], ['hands', '手'],
    ['legs', 'ボトムス'], ['shoes', '靴'], ['cape', 'ケープ'], ['pet', 'ペット']
  ];
  let curSkinCat = 'skin';

  function cosmeticItems(cat) {
    if (cat === 'pet') {
      const pets = Object.keys(PET_DEFS || {});
      return [{ name: 'pet_none', def: { previewTex: petPreviewTex('pet_none') } }]
        .concat(pets.map(p => ({ name: p, def: { previewTex: petPreviewTex(p), clientIdx: 1 } })));
    }
    const m = COSMETICS[cat] || {};
    return Object.keys(m).map(name => ({ name, def: m[name] }))
      .filter(x => x.def.previewTex || x.name === cat + '_none')
      .sort((a, b) => {
        const an = a.name === cat + '_none' ? -1 : (a.def.clientIdx || 0);
        const bn = b.name === cat + '_none' ? -1 : (b.def.clientIdx || 0);
        return an - bn;
      });
  }

  function petPreviewTex(name) {
    if (name === 'pet_none') return '';
    if (COSMETICS.pet && COSMETICS.pet[name] && COSMETICS.pet[name].previewTex) return COSMETICS.pet[name].previewTex;
    // pet_defs → pet_x_preview (無い場合は同一モデルのプレビューへフォールバック)
    const direct = name + '_preview';
    return direct;
  }

  function buildSkinPicker() {
    const tabs = $('#rgSkinTabs');
    if (!tabs) return;
    tabs.innerHTML = SKIN_CATS.map(([id, label]) =>
      `<button class="rgSkinTab${id === curSkinCat ? ' on' : ''}" data-cat="${id}">${label}</button>`).join('');
    $$('.rgSkinTab', tabs).forEach(b => b.addEventListener('click', () => {
      curSkinCat = b.dataset.cat;
      $$('.rgSkinTab', tabs).forEach(x => x.classList.toggle('on', x === b));
      renderSkinGrid();
    }));
    renderSkinGrid();
  }

  function renderSkinGrid() {
    const grid = $('#rgSkinGrid');
    if (!grid) return;
    const items = cosmeticItems(curSkinCat);
    const sel = curSkinCat === 'pet' ? state.skin.pet : state.skin[curSkinCat];
    let html = '';
    for (const it of items) {
      const isSel = it.name === sel;
      const tex = curSkinCat === 'pet' ? petPreviewTex(it.name) : it.def.previewTex;
      const isNone = it.name === curSkinCat + '_none';
      const img = (!isNone && tex) ? `<img loading="lazy" src="textures/charSkins/previews/${tex}.png" alt="">` : '';
      html += `<button class="rgSkinCell${isSel ? ' on' : ''}${isNone ? ' none' : ''}" data-name="${esc(it.name)}" title="${esc(it.name)}">${img || '<span>なし</span>'}</button>`;
    }
    grid.innerHTML = html;
    $$('.rgSkinCell', grid).forEach(b => b.addEventListener('click', () => {
      if (curSkinCat === 'pet') state.skin.pet = b.dataset.name;
      else state.skin[curSkinCat] = b.dataset.name;
      $$('.rgSkinCell', grid).forEach(x => x.classList.toggle('on', x === b));
      applySkin();
    }));
  }

  // ---------------- パネル: ランク一覧 ----------------
  function renderRanksEdit() {
    const host = $('#rgRankList');
    if (!host) return;
    host.innerHTML = state.ranks.map((r, i) =>
      `<div class="rgRankRow${i === state.activeRank ? ' on' : ''}" data-i="${i}">` +
      `<span class="rgRankNo">${i + 1}</span>` +
      `<input class="rgRankName" data-i="${i}" value="${esc(r.title)}" placeholder="ランク名">` +
      `<button class="rgMiniBtn" data-dup="${i}" title="複製">⧉</button>` +
      `<button class="rgDel" data-rdel="${i}" title="削除">✕</button></div>`
    ).join('');
    $$('.rgRankRow', host).forEach(row => row.addEventListener('click', e => {
      if (e.target.closest('input,button')) return;
      state.activeRank = +row.dataset.i;
      renderRanksEdit();
      applyAll();
    }));
    $$('.rgRankName', host).forEach(el => el.addEventListener('input', () => {
      state.ranks[+el.dataset.i].title = el.value;
      if (+el.dataset.i === state.activeRank) { applyText(); renderRankTiles(); }
      else renderRankTiles();
    }));
    $$('[data-dup]', host).forEach(el => el.addEventListener('click', () => {
      const i = +el.dataset.dup;
      const copy = JSON.parse(JSON.stringify(state.ranks[i]));
      copy.title = uniqueRankTitle(copy.title);
      state.ranks.splice(i + 1, 0, copy);
      state.activeRank = i + 1;
      renderRanksEdit(); applyAll();
    }));
    $$('[data-rdel]', host).forEach(el => el.addEventListener('click', () => {
      if (state.ranks.length <= 1) { alert('最後のランクは削除できません'); return; }
      const i = +el.dataset.rdel;
      state.ranks.splice(i, 1);
      if (state.activeRank >= state.ranks.length) state.activeRank = state.ranks.length - 1;
      renderRanksEdit(); applyAll();
    }));
  }

  function uniqueRankTitle(base) {
    let t = base, n = 2;
    while (state.ranks.some(r => r.title === t)) { t = base + ' ' + n; n++; }
    return t;
  }

  // ---------------- パネル: 特典 ----------------
  function iconOptions(selected) {
    return Object.keys(ICONS).sort().map(n => `<option value="${n}"${n === selected ? ' selected' : ''}>${n}</option>`).join('');
  }

  function renderGroupsEdit() {
    const host = $('#rgGroups');
    if (!host) return;
    const rank = activeRank();
    let html = '';
    rank.groups.forEach((g, gi) => {
      html += `<div class="rgGroup">`;
      html += `<div class="rgGroupHead"><input class="rgGTitle" data-gi="${gi}" value="${esc(g.title)}" placeholder="グループ名">` +
        `<input class="rgGSub" data-gi="${gi}" value="${esc(g.sub)}" placeholder="補足">` +
        `<label class="rgCheck rgWide"><input type="checkbox" data-gwide="${gi}"${g.wide ? ' checked' : ''}>横幅</label>` +
        `<button class="rgDel" data-gdel="${gi}">✕</button></div>`;
      g.items.forEach((it, ii) => {
        html += `<div class="rgItem">` +
          `<div class="rgIconWrap">${svgIcon(it.icon)}<select class="rgIIcon" data-gi="${gi}" data-ii="${ii}">${iconOptions(it.icon)}</select></div>` +
          `<input class="rgILabel" data-gi="${gi}" data-ii="${ii}" value="${esc(it.label)}" placeholder="項目名">` +
          `<input class="rgISub" data-gi="${gi}" data-ii="${ii}" value="${esc(it.sub)}" placeholder="補足">` +
          `<input class="rgIFree rgNum" data-gi="${gi}" data-ii="${ii}" value="${esc(it.free)}" placeholder="Free">` +
          `<input class="rgIHyper rgNum" data-gi="${gi}" data-ii="${ii}" value="${esc(it.hyper)}" placeholder="Hyper">` +
          `<button class="rgDel" data-idel="${gi}:${ii}">✕</button></div>`;
      });
      html += `<button class="rgAdd rgAddItem" data-gadd="${gi}">＋ 項目</button></div>`;
    });
    host.innerHTML = html;

    $$('.rgGTitle', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].title = el.value; applyBenefits(); }));
    $$('.rgGSub', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].sub = el.value; applyBenefits(); }));
    $$('[data-gwide]', host).forEach(el => el.addEventListener('change', () => { rank.groups[+el.dataset.gwide].wide = el.checked; applyBenefits(); }));
    $$('[data-gdel]', host).forEach(el => el.addEventListener('click', () => { rank.groups.splice(+el.dataset.gdel, 1); renderGroupsEdit(); applyBenefits(); }));
    $$('.rgIIcon', host).forEach(el => el.addEventListener('change', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].icon = el.value; applyBenefits(); }));
    $$('.rgILabel', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].label = el.value; applyBenefits(); }));
    $$('.rgISub', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].sub = el.value; applyBenefits(); }));
    $$('.rgIFree', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].free = el.value; applyBenefits(); }));
    $$('.rgIHyper', host).forEach(el => el.addEventListener('input', () => { rank.groups[+el.dataset.gi].items[+el.dataset.ii].hyper = el.value; applyBenefits(); }));
    $$('[data-idel]', host).forEach(el => el.addEventListener('click', () => {
      const [gi, ii] = el.dataset.idel.split(':').map(Number);
      rank.groups[gi].items.splice(ii, 1); renderGroupsEdit(); applyBenefits();
    }));
    $$('[data-gadd]', host).forEach(el => el.addEventListener('click', () => {
      rank.groups[+el.dataset.gadd].items.push({ icon: 'star', label: 'New perk', sub: '', free: '0', hyper: '0' });
      renderGroupsEdit(); applyBenefits();
    }));
  }

  function renderTilesEdit() {
    const host = $('#rgTilesEdit');
    if (!host) return;
    const rank = activeRank();
    let html = '';
    rank.tiles.forEach((t, i) => {
      html += `<div class="rgTileEdit">` +
        `<div class="rgIconWrap">${svgIcon(t.icon)}<select class="rgTIcon" data-ti="${i}">${iconOptions(t.icon)}</select></div>` +
        `<input class="rgTTitle" data-ti="${i}" value="${esc(t.title)}" placeholder="タイトル">` +
        `<input class="rgTSub" data-ti="${i}" value="${esc(t.sub)}" placeholder="補足">` +
        `<label class="rgCheck"><input type="checkbox" data-train="${i}"${t.rainbow ? ' checked' : ''}>虹色</label>` +
        `<button class="rgDel" data-tdel="${i}">✕</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgTIcon', host).forEach(el => el.addEventListener('change', () => { rank.tiles[+el.dataset.ti].icon = el.value; applyTiles(); renderTilesEdit(); }));
    $$('.rgTTitle', host).forEach(el => el.addEventListener('input', () => { rank.tiles[+el.dataset.ti].title = el.value; applyTiles(); }));
    $$('.rgTSub', host).forEach(el => el.addEventListener('input', () => { rank.tiles[+el.dataset.ti].sub = el.value; applyTiles(); }));
    $$('[data-train]', host).forEach(el => el.addEventListener('change', () => { rank.tiles[+el.dataset.train].rainbow = el.checked; applyTiles(); }));
    $$('[data-tdel]', host).forEach(el => el.addEventListener('click', () => { rank.tiles.splice(+el.dataset.tdel, 1); renderTilesEdit(); applyTiles(); }));
  }

  function renderTilePerksEdit() {
    const host = $('#rgTilePerks');
    if (!host) return;
    const rank = activeRank();
    let html = '';
    rank.tilePerks.forEach((p, i) => {
      html += `<div class="rgTileEdit rgPerkEdit">` +
        `<div class="rgIconWrap">${svgIcon(p.icon)}<select class="rgPIcon" data-pi="${i}">${iconOptions(p.icon)}</select></div>` +
        `<input class="rgPLabel" data-pi="${i}" value="${esc(p.label)}" placeholder="項目名">` +
        `<label class="rgCheck"><input type="checkbox" data-prain="${i}"${p.rainbow ? ' checked' : ''}>虹色</label>` +
        `<button class="rgDel" data-pdel="${i}">✕</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgPIcon', host).forEach(el => el.addEventListener('change', () => { rank.tilePerks[+el.dataset.pi].icon = el.value; renderRankTiles(); renderTilePerksEdit(); }));
    $$('.rgPLabel', host).forEach(el => el.addEventListener('input', () => { rank.tilePerks[+el.dataset.pi].label = el.value; renderRankTiles(); }));
    $$('[data-prain]', host).forEach(el => el.addEventListener('change', () => { rank.tilePerks[+el.dataset.prain].rainbow = el.checked; renderRankTiles(); }));
    $$('[data-pdel]', host).forEach(el => el.addEventListener('click', () => { rank.tilePerks.splice(+el.dataset.pdel, 1); renderTilePerksEdit(); renderRankTiles(); }));
  }

  function renderBpFeaturedEdit() {
    const host = $('#rgBpEdit');
    if (!host) return;
    const rank = activeRank();
    const previewImgs = collectPreviewImages();
    let html = '';
    rank.bp.rewards.forEach((r, i) => {
      html += `<div class="rgBpEdit">` +
        `<input class="rgBName" data-bi="${i}" value="${esc(r.name)}" placeholder="報酬名">` +
        `<select class="rgBImg" data-bi="${i}"><option value="">(画像なし)</option>${previewImgs.map(p => `<option value="${p}"${p === r.img ? ' selected' : ''}>${p.replace('_preview', '')}</option>`).join('')}</select>` +
        `<label class="rgCheck"><input type="checkbox" data-baur="${i}"${r.aurora ? ' checked' : ''}>オーロラ</label>` +
        `<label class="rgCheck"><input type="checkbox" data-bhyp="${i}"${r.hyper ? ' checked' : ''}>Hyper枠</label>` +
        `<button class="rgDel" data-bdel="${i}">✕</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgBName', host).forEach(el => el.addEventListener('input', () => { rank.bp.rewards[+el.dataset.bi].name = el.value; applyBpFeatured(); }));
    $$('.rgBImg', host).forEach(el => el.addEventListener('change', () => { rank.bp.rewards[+el.dataset.bi].img = el.value; applyBpFeatured(); }));
    $$('[data-baur]', host).forEach(el => el.addEventListener('change', () => { rank.bp.rewards[+el.dataset.baur].aurora = el.checked; applyBpFeatured(); }));
    $$('[data-bhyp]', host).forEach(el => el.addEventListener('change', () => { rank.bp.rewards[+el.dataset.bhyp].hyper = el.checked; applyBpFeatured(); }));
    $$('[data-bdel]', host).forEach(el => el.addEventListener('click', () => { rank.bp.rewards.splice(+el.dataset.bdel, 1); renderBpFeaturedEdit(); applyBpFeatured(); }));
  }

  function renderFactsEdit() {
    const host = $('#rgFactsEdit');
    if (!host) return;
    const rank = activeRank();
    let html = '';
    rank.bp.facts.forEach((f, i) => {
      html += `<div class="rgItem rgFactEdit">` +
        `<div class="rgIconWrap">${svgIcon(f.icon)}<select class="rgFactIcon" data-fi="${i}">${iconOptions(f.icon)}</select></div>` +
        `<input class="rgFactText" data-fi="${i}" value="${esc(f.text)}" placeholder="注記">` +
        `<button class="rgDel" data-fdel="${i}">✕</button></div>`;
    });
    host.innerHTML = html;
    $$('.rgFactIcon', host).forEach(el => el.addEventListener('change', () => { rank.bp.facts[+el.dataset.fi].icon = el.value; applyBpFeatured(); renderFactsEdit(); }));
    $$('.rgFactText', host).forEach(el => el.addEventListener('input', () => { rank.bp.facts[+el.dataset.fi].text = el.value; applyBpFeatured(); }));
    $$('[data-fdel]', host).forEach(el => el.addEventListener('click', () => { rank.bp.facts.splice(+el.dataset.fdel, 1); renderFactsEdit(); applyBpFeatured(); }));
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

  // ---------------- パネル: Block Pass ----------------
  const BP_REWARD_TYPES = [
    ['cosmetic', 'コスメ画像'], ['char', 'キャラ重ね (ベース+パーツ)'], ['effect', 'エフェクト背景'],
    ['xp', 'XPブースト'], ['gems', 'ゲーム通貨'], ['bonus', 'SuperGemsボーナス']
  ];
  const BP_EFFECTS = [['candyCane', 'Candy Cane'], ['snowflakes', 'Snowflakes'], ['jingleBells', 'Jingle Bells'], ['aurora', 'Aurora']];
  const PIECE_IMGS = ['character_snowman_piece_base', 'character_snowman_piece_seasonPass1SnowmanFace', 'character_snowman_piece_seasonPass1SnowmanBody', 'character_snowman_piece_seasonPass1SnowmanHat', 'character_jolly_piece_base', 'character_jolly_piece_seasonPass1JollyTrousers', 'character_jolly_piece_seasonPass1JollyShoes', 'character_jolly_piece_seasonPass1JollyHat'];

  function bpImgOptions(selected, withEmpty) {
    const imgs = collectPreviewImages().concat(PIECE_IMGS.filter(p => !collectPreviewImages().includes(p)));
    return (withEmpty ? '<option value="">(なし)</option>' : '') + imgs.map(p => `<option value="${p}"${p === selected ? ' selected' : ''}>${p.replace('_preview', '')}</option>`).join('');
  }

  function bpRewardFields(r, rail) {
    let html = '';
    if (!r) return '';
    if (r.type === 'cosmetic' || r.type === 'char' || r.type === 'bonus') {
      html += `<label>画像</label><select class="rgBpRImg" data-rail="${rail}">${bpImgOptions(r.img || (r.type === 'bonus' ? 'tier2' : ''), true)}</select>`;
    }
    if (r.type === 'char') {
      html += `<label>パーツ画像 1</label><select class="rgBpRImg2" data-rail="${rail}">${bpImgOptions(r.img2, true)}</select>`;
      html += `<label>パーツ画像 2</label><select class="rgBpRImg3" data-rail="${rail}">${bpImgOptions(r.img3, true)}</select>`;
    }
    if (r.type === 'effect') {
      html += `<label>エフェクト</label><select class="rgBpREff" data-rail="${rail}">${BP_EFFECTS.map(([v, l]) => `<option value="${v}"${v === r.effect ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    }
    if (r.type === 'xp') {
      html += `<label>倍率</label><select class="rgBpRMult" data-rail="${rail}">${['2×', '3×', '4×', '5×', '10×'].map(v => `<option${v === r.mult ? ' selected' : ''}>${v}</option>`).join('')}</select>`;
    }
    return html;
  }

  function renderBpEdit() {
    if (!state.bp) return;
    const bp = state.bp;
    const h = bp.header;
    // ヘッダー入力
    $('#rgBpHTitle').value = h.title;
    $('#rgBpHTier').value = h.tier;
    $('#rgBpHNext').value = h.nextTier;
    $('#rgBpHxp').value = h.xpText;
    $('#rgBpHPct').value = h.barPct || 0;
    $('#rgBpHPctLbl').textContent = Math.round(h.barPct || 0);
    $('#rgBpHTime').value = h.timeLeft;
    $('#rgBpHHint').value = h.hint || '';
    $('#rgBpHGuest').value = h.guest || '';
    $('#rgBpTkHyper').value = h.ticketHyper;
    $('#rgBpTkFree').value = h.ticketFree;
    $('#rgBpOwned').checked = !!bp.hyperOwned;
    $('#rgBpClaimed').value = bp.claimedUpTo || 0;
    $('#rgBpUnlock').value = h.unlockPrice;
    $('#rgBpUnlockShow').checked = bp.unlockAll !== false;
    $('#rgBpUpsell').checked = bp.upsell !== false;
    // プロモ
    const p = bp.promo || (bp.promo = fallbackBp().promo);
    $('#rgBpPromoShow').checked = p.show !== false;
    $('#rgBpPromoName').value = p.name;
    $('#rgBpPromoCount').value = p.count;
    $('#rgBpPromoCta').value = p.cta;
    $('#rgBpPromoChars').innerHTML = [0, 1, 2, 3].map(i =>
      `<div><label>キャラ${i + 1}</label><select class="rgBpPromoChar" data-pi="${i}">${bpImgOptions(p.chars[i], false)}</select></div>`).join('');
    $$('.rgBpPromoChar').forEach(el => el.addEventListener('change', () => {
      p.chars[+el.dataset.pi] = el.value; setBanner(state.screen !== 'store' || state.storeView === 'home');
    }));
    // ティア
    if (bpEditTier >= bp.columns.length) bpEditTier = Math.max(0, bp.columns.length - 1);
    const sel = $('#rgBpTierSel');
    sel.innerHTML = bp.columns.map((c, i) => `<option value="${i}"${i === bpEditTier ? ' selected' : ''}>ティア ${i + 1}${c.hyper ? ' · ' + c.hyper.name : ''}</option>`).join('');
    renderBpRewardEditor();
  }

  function renderBpRewardEditor() {
    const bp = state.bp;
    const col = bp.columns[bpEditTier];
    if (!col) return;
    [['h', 'hyper'], ['f', 'free']].forEach(([sfx, rail]) => {
      const r = col[rail] || (col[rail] = { type: 'xp', name: 'New reward', mult: '2×' });
      $('#rgBpRType-' + sfx).innerHTML = BP_REWARD_TYPES.map(([v, l]) => `<option value="${v}"${v === r.type ? ' selected' : ''}>${l}</option>`).join('');
      $('#rgBpRName-' + sfx).value = r.name || '';
      $('#rgBpRFields-' + sfx).innerHTML = bpRewardFields(r, rail);
    });
    // fields listeners (rendered fresh each time)
    $$('.rgBpRImg,.rgBpRImg2,.rgBpRImg3,.rgBpREff,.rgBpRMult').forEach(el => {
      el.addEventListener('change', () => {
        const r = state.bp.columns[bpEditTier][el.dataset.rail];
        if (el.classList.contains('rgBpRImg')) r.img = el.value;
        if (el.classList.contains('rgBpRImg2')) r.img2 = el.value;
        if (el.classList.contains('rgBpRImg3')) r.img3 = el.value;
        if (el.classList.contains('rgBpREff')) r.effect = el.value;
        if (el.classList.contains('rgBpRMult')) r.mult = el.value;
        renderBpScreen();
      });
    });
  }

  // ---------------- パネル配線 ----------------
  function bindPanel() {
    // タブ
    $$('.rgTab').forEach(b => b.addEventListener('click', () => {
      $$('.rgTab').forEach(x => x.classList.toggle('on', x === b));
      $$('.rgPage').forEach(p => p.style.display = p.dataset.page === b.dataset.tab ? '' : 'none');
      if (b.dataset.tab === 'ranks') renderRanksEdit();
      if (b.dataset.tab === 'perks') { renderGroupsEdit(); renderTilesEdit(); renderTilePerksEdit(); renderBpFeaturedEdit(); renderFactsEdit(); }
      if (b.dataset.tab === 'blockpass') { renderBpEdit(); }
      if (b.dataset.tab === 'skin') renderSkinGrid();
    }));

    const bindTxt = (id, fn) => $(id).addEventListener('input', e => { fn(e.target.value); });
    bindTxt('#rgTitle', v => { activeRank().title = v; applyText(); renderRankTiles(); });
    bindTxt('#rgSubscribe', v => { activeRank().subscribe = v; applyText(); renderRankTiles(); });
    bindTxt('#rgSave', v => { activeRank().saveBadge = v; applyText(); renderRankTiles(); });
    bindTxt('#rgBuyLabel', v => { activeRank().buyLabel = v; applyText(); renderRankTiles(); });
    bindTxt('#rgBuyPrice', v => { activeRank().buyPrice = v; applyText(); renderRankTiles(); });
    bindTxt('#rgWallet', v => { state.wallet = v; applyText(); });
    $('#rgPlus').addEventListener('change', e => { state.plus = e.target.checked; applyText(); });
    $('#rgStoreNew').addEventListener('change', e => { state.storeNew = e.target.checked; applyStoreNew(); });

    // ネームタグ
    const ncSel = $('#rgNameColour');
    ncSel.innerHTML = Object.keys(NAME_COLOUR_HEX).map(k => `<option value="${k}"${k === state.nameColour ? ' selected' : ''}>${k}</option>`).join('');
    ncSel.addEventListener('change', () => { state.nameColour = ncSel.value; applySkin(); });
    $('#rgNametag').addEventListener('input', e => { state.nametag = e.target.value; applySkin(); });

    // 配色
    for (const k of ['grad0', 'grad1', 'grad2', 'grad3', 'hyper', 'free', 'icon', 'tile']) {
      $('#rgC-' + k).addEventListener('input', e => { activeRank().colors[k] = e.target.value; applyColors(); });
    }
    $$('.rgPresets .rgMini').forEach(b => b.addEventListener('click', () => {
      const p = PRESETS[b.dataset.preset];
      activeRank().colors = Object.assign({}, activeRank().colors, p);
      updatePanelInputs(); applyColors();
    }));

    // ランク
    $('#rgAddRank').addEventListener('click', () => {
      const r = defaultRank();
      r.title = uniqueRankTitle('NewRank');
      state.ranks.push(r);
      state.activeRank = state.ranks.length - 1;
      renderRanksEdit(); applyAll();
    });

    // 特典
    $('#rgAddGroup').addEventListener('click', () => {
      activeRank().groups.push({ title: 'New group', sub: '', wide: false, items: [{ icon: 'star', label: 'New perk', sub: '', free: '0', hyper: '0' }] });
      renderGroupsEdit(); applyBenefits();
    });
    $('#rgAddTile').addEventListener('click', () => {
      activeRank().tiles.push({ icon: 'star', title: 'New perk', sub: '' });
      renderTilesEdit(); applyTiles();
    });
    $('#rgAddTilePerk').addEventListener('click', () => {
      activeRank().tilePerks.push({ icon: 'star', label: 'New perk', rainbow: false });
      renderTilePerksEdit(); renderRankTiles();
    });
    $('#rgAddBp').addEventListener('click', () => {
      activeRank().bp.rewards.push({ name: 'New reward', img: collectPreviewImages()[0] || 'pet_brown_reindeer_preview', aurora: false, hyper: true });
      renderBpFeaturedEdit(); applyBpFeatured();
    });
    bindTxt('#rgBpTitle', v => { activeRank().bp.title = v; applyText(); });
    bindTxt('#rgBpSub', v => { activeRank().bp.sub = v; applyText(); });
    bindTxt('#rgBpMore', v => { activeRank().bp.more = v; applyBpFeatured(); });
    $('#rgAddFact').addEventListener('click', () => {
      activeRank().bp.facts.push({ icon: 'star', text: 'New note' });
      renderFactsEdit(); applyBpFeatured();
    });

    // Block Pass 画面
    const bpBind = (id, fn) => { const el = $(id); if (el) el.addEventListener('input', e => fn(e.target.value)); };
    bpBind('#rgBpHTitle', v => { state.bp.header.title = v; renderBpScreen(); });
    bpBind('#rgBpHTier', v => { state.bp.header.tier = Math.max(0, Math.min(state.bp.columns.length, parseInt(v || '0', 10) || 0)); renderBpScreen(); });
    bpBind('#rgBpHNext', v => { state.bp.header.nextTier = v; renderBpScreen(); });
    bpBind('#rgBpHxp', v => { state.bp.header.xpText = v; renderBpScreen(); });
    bpBind('#rgBpHPct', v => { state.bp.header.barPct = +v; $('#rgBpHPctLbl').textContent = v; renderBpScreen(); });
    bpBind('#rgBpHTime', v => { state.bp.header.timeLeft = v; renderBpScreen(); });
    bpBind('#rgBpHHint', v => { state.bp.header.hint = v; renderBpScreen(); });
    bpBind('#rgBpHGuest', v => { state.bp.header.guest = v; renderBpScreen(); });
    bpBind('#rgBpTkHyper', v => { state.bp.header.ticketHyper = v; renderBpScreen(); });
    bpBind('#rgBpTkFree', v => { state.bp.header.ticketFree = v; renderBpScreen(); });
    bpBind('#rgBpClaimed', v => { state.bp.claimedUpTo = Math.max(0, parseInt(v || '0', 10) || 0); renderBpScreen(); });
    bpBind('#rgBpUnlock', v => { state.bp.header.unlockPrice = v; renderBpScreen(); });
    bpBind('#rgBpPromoName', v => { state.bp.promo.name = v; setBanner(true); });
    bpBind('#rgBpPromoCount', v => { state.bp.promo.count = v; setBanner(true); });
    bpBind('#rgBpPromoCta', v => { state.bp.promo.cta = v; setBanner(true); });
    $('#rgBpOwned').addEventListener('change', e => { state.bp.hyperOwned = e.target.checked; renderBpScreen(); });
    $('#rgBpUnlockShow').addEventListener('change', e => { state.bp.unlockAll = e.target.checked; renderBpScreen(); });
    $('#rgBpUpsell').addEventListener('change', e => { state.bp.upsell = e.target.checked; renderBpScreen(); });
    $('#rgBpPromoShow').addEventListener('change', e => { state.bp.promo.show = e.target.checked; setBanner(true); });
    $('#rgBpTierSel').addEventListener('change', e => { bpEditTier = +e.target.value; renderBpRewardEditor(); });
    [['h', 'hyper'], ['f', 'free']].forEach(([sfx, rail]) => {
      $('#rgBpRType-' + sfx).addEventListener('change', e => {
        const r = state.bp.columns[bpEditTier][rail];
        r.type = e.target.value;
        if (r.type === 'bonus' && !r.img) r.img = 'tier2';
        if (r.type === 'effect' && !r.effect) r.effect = 'aurora';
        if (r.type === 'xp' && !r.mult) r.mult = '2×';
        renderBpRewardEditor(); renderBpScreen();
      });
      $('#rgBpRName-' + sfx).addEventListener('input', e => { state.bp.columns[bpEditTier][rail].name = e.target.value; renderBpScreen(); });
    });
    $('#rgAddBpTier').addEventListener('click', () => {
      state.bp.columns.push({
        hyper: { type: 'xp', name: '4× XP for 15 min', mult: '4×', hyper: true },
        free: { type: 'xp', name: '2× XP for 15 min', mult: '2×' }
      });
      if (state.bp.columns.length >= 2) {
        // 最後から2番目から Final フラグを外す (最後の列のみ Final)
      }
      renderBpEdit(); renderBpScreen();
    });
    $('#rgDelBpTier').addEventListener('click', () => {
      if (state.bp.columns.length <= 1) { alert('最後のティアは削除できません'); return; }
      state.bp.columns.pop();
      if (state.bp.header.tier >= state.bp.columns.length) state.bp.header.tier = state.bp.columns.length - 1;
      if (state.bp.claimedUpTo >= state.bp.columns.length) state.bp.claimedUpTo = state.bp.columns.length - 1;
      renderBpEdit(); renderBpScreen();
    });

    $('#rgRandom').addEventListener('click', randomize);
    $('#rgReset').addEventListener('click', () => {
      state = defaultState();
      state.bp = BP_DEFAULT ? JSON.parse(JSON.stringify(BP_DEFAULT)) : fallbackBp();
      state.bp.promo = Object.assign(
        { show: true, name: 'High Society', count: '16 Items', cta: 'View in Store',
          chars: ['character_jean_preview', 'character_jane_preview', 'character_john_preview', 'character_joe_preview'] },
        state.bp.promo || {});
      bpEditTier = 0;
      updatePanelInputs(); applyAll();
      setScreen('store');
      setStoreView(state.storeView);
    });
    $('#rgSavePng').addEventListener('click', exportPng);
  }

  function updatePanelInputs() {
    const r = activeRank();
    $('#rgTitle').value = r.title;
    $('#rgSubscribe').value = r.subscribe;
    $('#rgSave').value = r.saveBadge;
    $('#rgBuyLabel').value = r.buyLabel;
    $('#rgBuyPrice').value = r.buyPrice;
    $('#rgWallet').value = state.wallet;
    $('#rgPlus').checked = !!state.plus;
    $('#rgStoreNew').checked = !!state.storeNew;
    const _nc = $('#rgNametag'); if (_nc) _nc.value = state.nametag || '';
    const _ncs = $('#rgNameColour'); if (_ncs) _ncs.value = state.nameColour || 'default';
    $('#rgBpTitle').value = r.bp.title;
    $('#rgBpSub').value = r.bp.sub;
    $('#rgBpMore').value = r.bp.more;
    for (const k of ['grad0', 'grad1', 'grad2', 'grad3', 'hyper', 'free', 'icon', 'tile']) {
      const el = $('#rgC-' + k);
      if (el) el.value = r.colors[k];
    }
    renderSkinGrid();
  }

  // ---------------- ランダム ----------------
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function randomize() {
    const r = () => Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
    const rank = activeRank();
    rank.title = pick(['HyperRank', 'MegaRank', 'UltraRank', 'NetherRank', 'AquaRank', 'TurboRank', 'CrownRank', 'CosmicRank']);
    rank.subscribe = pick(['Subscribe', 'Subscribe · $9.99/month', 'Subscribe · $14.99/month', 'Subscribe · $19.99/month']);
    rank.saveBadge = pick(['Save 10%', 'Save 20%', 'Save 32%', 'Save 45%', 'Save 50%', 'Best value']);
    rank.buyPrice = pick(['800', '1,200', '1,600', '2,000', '2,400']);
    state.wallet = pick(['0', '500', '1,600', '9,999', '100,000']);
    state.nametag = pick(['UnrulyPenguin77', 'SneakyLlama42', 'CrazyWaffle9', 'TurboMelon21', 'FunkyNoodle8', 'SpicyPickle13', 'WobblyBadge55', 'JollyCarrot3']) + (Math.random() < 0.5 ? Math.floor(Math.random() * 100) : '');
    state.nameColour = pick(Object.keys(NAME_COLOUR_HEX));
    state.plus = Math.random() < 0.7;
    rank.colors = { grad0: '#1a1f2e', grad1: r(), grad2: r(), grad3: r(), hyper: pick(['#3fd2f2', '#ffd700', '#ff66cc', '#7dff9e', '#ff9c54']), tile: '#3c4b68', icon: '#85baff', free: '#cfcfcf' };
    for (const g of rank.groups) {
      for (const it of g.items) {
        if (Math.random() < 0.4) it.icon = pick(Object.keys(ICONS));
        it.free = pick(['0', '1', '3', '5', '8', '10', '30', '50', '100']);
        it.hyper = pick(['2', '7', '16', '12', '90', '120', '200', '500']);
      }
    }
    const cats = ['skin', 'head', 'eyebrows', 'eyes', 'hat', 'back', 'body', 'legs', 'shoes'];
    for (const cat of cats) {
      const items = cosmeticItems(cat);
      if (items.length) state.skin[cat] = pick(items).name;
    }
    const pets = cosmeticItems('pet');
    if (pets.length) state.skin.pet = pick(pets).name;
    updatePanelInputs(); applyAll(); renderRanksEdit();
  }

  // ---------------- PNG 書き出し ----------------
  async function exportPng() {
    const btn = $('#rgSavePng');
    const label = $('.ButtonBody', btn);
    btn.classList.add('rgBusy');
    if (label) label.textContent = '生成中...';
    const root = document.documentElement;
    try {
      // フォント確定 + レイアウト安定を待つ
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      root.classList.add('rgCapture');
      await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));

      const target = document.querySelector('.EverythingMenu');
      const rect = target.getBoundingClientRect();
      const canvas = await html2canvas(target, {
        scale: 2,
        useCORS: true,
        backgroundColor: null,
        width: Math.ceil(rect.width),
        height: Math.ceil(rect.height),
        logging: false
      });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      const base = state.screen === 'blockpass' ? 'blockpass' :
        (state.storeView === 'home' ? 'store' : (activeRank().title || 'rank'));
      a.download = String(base).replace(/[^\w-]+/g, '_') + '_' + Date.now() + '.png';
      a.click();
    } catch (e) {
      console.error(e);
      alert('保存に失敗しました: ' + e.message);
    } finally {
      root.classList.remove('rgCapture');
      btn.classList.remove('rgBusy');
      if (label) label.textContent = '画像を保存 (PNG)';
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
