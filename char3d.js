// char3d.js — bloxd.io 本家ストアプレビュー完全再現レンダラー
// 仕様 (本家 rnibpp.184 / 153 / 303 / 267 / 2516 チャンクから抽出 — そのまま実装):
//   Engine: Babylon.js, antialias, preserveDrawingBuffer, transparent clear color
//   Camera: ArcRotateCamera (showcase framing yaw=0.61π, pitch=π/2.05, radius=33, target=(0,1.9,0))
//           ドラッグ回転は本家同様ラッパー要素の pointer イベントで yaw のみ回転
//           (本家は attachControl を使わず canvas は pointer-events:none)
//   Model:  Player GLB, scale 8.33, root position y=-8.33
//   Rise:   本家 iU カメラコントローラの式 (装備高/64 + 0.1 - 2.15)
//           radius += riseWorld / (q(fov/2)-q(-fov/2)), target.y -= dR*q(-fov/2)
//   Attach: 本家 module 44475 (PreviewCosmetics) と同一構成 —
//           モデルは modelGlb 毎に一度だけ import してキャッシュ (dispose しない)、
//           装着は isVisible 切替 + プレイヤーノードへの親付け、
//           await 後は cosmeticNames[slot] が変わっていれば中断 (レースガード)。
//           マテリアルは本家 module 40062 どおり transparencyMode=MATERIAL_ALPHATEST
//           (純粋アルファテスト = 不透明パスで深度順が常に正確 → 描画順問題の解決)。
//   Cape:   本家式 (最初の非退化メッシュ, scaling*0.12, BodyMesh へ,
//           y=((24-maxY+minY)/2-1/32)/8.33+(maxY/8.33)(1-cos(π/18)), z=-1/8.33-(maxY/8.33)sin(π/18), rot.x=π/18)
//           本家は Player_Reconstructed (BodyMesh が脚元原点) 基準の式のため、
//           raw Player GLB (BodyMesh が TorsoNode 下 +0.75/+0.125) ではオフセット補正する。
//           メッシュは一度だけ生成し、以降はテクスチャ差し替え (本家 eo と同一)。
//   Pet:    本家式 (階層保持, scene ルート, pos=[fx,fy+bob-1,fz]*8.33, scale=0.45*8.33,
//           fly クリップは Blockbench 仕様で delta 適用: rotation は rest+delta(度),
//           position は rest+delta/16, scale は rest×delta。ペットもモデル単位キャッシュ +
//           petName レースガードでゴースト化しない)
//   Nametag: 本家 38696/38686/2516 モジュールと同一のキャンバスレイアウト + プレーン数式
/* global BABYLON */
(function () {
  'use strict';

  const SCALE = 8.33;
  const TILE = 64; // atlas tile px
  const COLS = 32; // atlas columns

  // 本家シェーダー (LifeformMaterial) と同一の合成順
  const TILE_SLOTS = ['skin', 'eyes', 'eyebrows', 'legs', 'shoes', 'body', 'head'];

  // ---- 本家 showcase フレーミング (rnibpp.153 チャンク) ----
  const FRAMING = { yaw: 0.61 * Math.PI, pitch: Math.PI / 2.05, radius: 33, target: [0, 1.9, 0] };
  // 本家モジュール 41869: e = 2.2 (ネームタグ基準高), rise カットオフ 2.15 (= e - 0.05)
  const NAMETAG_BASE_Y = 2.2;
  const RISE_CUTOFF = 2.15;

  // アタッチメントを持てるスロット (本家 eo/update と同一)
  const ATTACH_SLOTS = ['hat', 'back', 'hands', 'head', 'body', 'legs', 'shoes'];

  // ---- 本家パックアトラス対応 (2026-12 追加キャラ) ----
  // rin / infernal / cherry ponytail のテクスチャは本家のテクスチャパックパイプラインで
  //   横 2 倍化 (左半分 = 実コンテンツ, 右半分 = 黒い「未適用」プレースホルダ)
  //   かつ縦に同一バンド (64px / 128px) の繰り返しとして配信されている。
  // 本家のメッシュワーカーは 1 バンドのみをサンプルするため、ここでも
  //   Babylon の texture uScale/vScale で同様に 1 バンドへ射影する。
  //   texName -> [uScale, uOffset, vScale, vOffset]
  const PACKED_ATLAS_UV = {
    rin_attachables: [0.5, 0, 0.0625, 0],       // 256x1024: 内容 128x64 を 16 バンドで
    infernal_attachables: [0.5, 0, 0.0625, 0], // 256x2048: 内容 128x128 を 16 バンドで
    infernal_wings: [0.5, 0, 0.0625, 0],       // 128x1024: 内容 64x64 を 16 バンドで
    cherry_ponytail: [1, 0, 0.0625, 0]        //  64x1024: 内容 64x64 を 16 バンドで
  };

  // ---- 本家オーラ定義 (チャンク 40284 の設定と同一。単位はプレイヤールート単位) ----
  //   offset はエミッター位置 (y-1 はプレイヤールート補正)、emitRate/minSize 等は
  //   スケール倍 (gs) してから使用 — 本家 showAura と同一式。
  const AURA_DEFS = {
    aura_rising_embers: {
      offset: [0, -0.51, 0],
      particles: {
        blendMode: 1, capacity: 64,
        colorGradients: [
          { timeFraction: 0.06, minColor: [254, 11, 11, 1] },
          { timeFraction: 1, minColor: [254, 192, 57, 0] }
        ],
        depth: 0.5, dir1: [-0.2, -1, -0.2], dir2: [0.2, 1, 0.2],
        emitRate: 12, gravity: [0, 1.5, 0], height: 0.5,
        maxEmitPower: 0.35, maxLifeTime: 2.5, maxSize: 0.08,
        minEmitPower: 0.3, minLifeTime: 1.5, minSize: 0.08,
        texture: 'square_particle', width: 2
      }
    },
    aura_snowfall: {
      offset: [0, 2.6, 0],
      particles: {
        blendMode: 1, capacity: 64,
        colorGradients: [
          { timeFraction: 0, minColor: [255, 255, 255, 0.9] },
          { timeFraction: 1, minColor: [255, 255, 255, 0] }
        ],
        depth: 3, dir1: [-0.2, -1, -0.2], dir2: [0.2, -1, 0.2],
        emitRate: 12, gravity: [0, -1.5, 0], height: 0.2,
        maxEmitPower: 0.6, maxLifeTime: 2.5, maxSize: 0.15,
        minEmitPower: 0.3, minLifeTime: 1.5, minSize: 0.08,
        texture: 'snowflake', width: 3
      }
    }
  };

  // ---- 本家ネームタグ定数 (モジュール 39129 nU と同一) ----
  const NT = {
    FONT_SIZE: 47,
    H_PADDING: 30,
    V_PADDING: 22,
    SHADOW: 2,
    PLANE_RATIO: 0.2 / 64,
    RANK_ICON_H: 41,          // 通常ランクのアイコン高 (本家 NU=41)
    BG: '#22283b'
  };
  // ---- HyperRank バッジ (本家ストア版モジュール 2565 LU と同一:
  //      グラデのみ・上下エッジ縁なし / バッジ高は行高と同一) ----
  const HYPER = {
    vb: { x: -40, width: 1570, height: 1886 },
    bolt: 'M884 71C950 10 1065 90 1030 190L800 838H1228C1290 838 1321 890 1321 943C1321 975 1310 1003 1288 1024L440 1814C400 1852 340 1850 310 1810C285 1775 280 1730 290 1696L521 1049H92C40 1049 0 1002 0 943C0 912 12 883 33 863Z',
    spark: 'M1297 258C1320 258 1340 272 1345 298L1354 350C1358 372 1373 387 1395 391L1447 399C1473 404 1487 424 1487 448C1487 472 1473 492 1447 497L1395 505C1373 509 1358 524 1354 546L1345 598C1340 624 1320 638 1297 638C1274 638 1254 624 1249 598L1240 546C1236 524 1221 509 1199 505L1147 497C1121 492 1106 472 1106 448C1106 424 1121 404 1147 399L1199 391C1221 387 1236 372 1240 350L1249 298C1254 272 1274 258 1297 258Z',
    iconH: 50,                              // バッジ内アイコン高
    top: '#62a8ff', bottom: '#3550e6',
    icon: '#ffffff', iconShadow: '#1d2386'
  };
  HYPER.iconW = HYPER.iconH * (HYPER.vb.width / HYPER.vb.height);   // ≈41.62 (= 本家 KU)
  HYPER.badgeW = HYPER.iconW + NT.H_PADDING;                        // ≈71.62 (バッジ幅)

  // ---- ネームタグランク定義 (本家モジュール 703 ZU と同一) ----
  //   通常ランク: 単色ボックス + FAアイコン41px (白 + 各ランクの影色)
  //   hyper:      青グラデバッジ (稲妻ロゴ / ストア版は縁なし)
  const NT_RANKS = {
    developer:     { icon: 'wrench',  main: '#a4a4a4', iconShadow: '#838383', label: 'Developer' },
    admin:         { icon: 'soldier', main: '#556c7d', iconShadow: '#435562', label: 'Admin' },
    super:         { icon: 'zap',     main: '#ffcc00', iconShadow: '#eea020', label: 'Super' },
    hyper:         { hyper: true,     main: '#4f94f1', iconShadow: '#222a9f', label: 'Hyper' },
    youtuber:      { icon: 'youtube', main: '#fe0000', iconShadow: '#000000', label: 'YouTuber' },
    creatorLevel1: { icon: 'sparkle', main: '#ff7a30', iconShadow: '#a83c00', label: 'Creator I' },
    creatorLevel2: { icon: 'sparkle', main: '#ff307a', iconShadow: '#52002c', label: 'Creator II' },
    creatorLevel3: { icon: 'sparkle', main: '#ce63ff', iconShadow: '#470070', label: 'Creator III' }
  };
  // 通常ランクのアイコンパス (本家 faZap/faWrench/faSparkle/faYoutube/faPersonMilitaryPointing)
  const RANK_ICONS = {
    zap:     { d: 'M338.8-9.9c11.9 8.6 16.3 24.2 10.9 37.8L271.3 224 416 224c13.5 0 25.5 8.4 30.1 21.1s.7 26.9-9.6 35.5l-288 240c-11.3 9.4-27.4 9.9-39.3 1.3s-16.3-24.2-10.9-37.8L176.7 288 32 288c-13.5 0-25.5-8.4-30.1-21.1s-.7-26.9 9.6-35.5l288-240c11.3-9.4 27.4-9.9 39.3-1.3z', w: 448, h: 512 },
    wrench:  { d: 'M509.4 98.6c7.6-7.6 20.3-5.7 24.1 4.3 6.8 17.7 10.5 37 10.5 57.1 0 88.4-71.6 160-160 160-17.5 0-34.4-2.8-50.2-8L146.9 498.9c-28.1 28.1-73.7 28.1-101.8 0s-28.1-73.7 0-101.8L232 210.2c-5.2-15.8-8-32.6-8-50.2 0-88.4 71.6-160 160-160 20.1 0 39.4 3.7 57.1 10.5 10 3.8 11.8 16.5 4.3 24.1l-88.7 88.7c-3 3-4.7 7.1-4.7 11.3l0 41.4c0 8.8 7.2 16 16 16l41.4 0c4.2 0 8.3-1.7 11.3-4.7l88.7-88.7z', w: 576, h: 512 },
    sparkle: { d: 'M278.5 15.6C275 6.2 266 0 256 0s-19 6.2-22.5 15.6L174.2 174.2 15.6 233.5C6.2 237 0 246 0 256s6.2 19 15.6 22.5l158.6 59.4 59.4 158.6C237 505.8 246 512 256 512s19-6.2 22.5-15.6l59.4-158.6 158.6-59.4C505.8 275 512 266 512 256s-6.2-19-15.6-22.5L337.8 174.2 278.5 15.6z', w: 512, h: 512 },
    youtube: { d: 'M549.7 124.1C543.5 100.4 524.9 81.8 501.4 75.5 458.9 64 288.1 64 288.1 64S117.3 64 74.7 75.5C51.2 81.8 32.7 100.4 26.4 124.1 15 167 15 256.4 15 256.4s0 89.4 11.4 132.3c6.3 23.6 24.8 41.5 48.3 47.8 42.6 11.5 213.4 11.5 213.4 11.5s170.8 0 213.4-11.5c23.5-6.3 42-24.2 48.3-47.8 11.4-42.9 11.4-132.3 11.4-132.3s0-89.4-11.4-132.3zM232.2 337.6l0-162.4 142.7 81.2-142.7 81.2z', w: 576, h: 512 },
    soldier: { d: 'M214.9 14.1C202 15.2 192 26 192 39 192 52.8 203.2 64 217 64l151 0c8.8 0 16-7.2 16-16l0-30.6C384 8 376 .7 366.7 1.4L214.9 14.1zM208 112c0 44.2 35.8 80 80 80s80-35.8 80-80c0-5.5-.6-10.8-1.6-16L209.6 96c-1 5.2-1.6 10.5-1.6 16zM40 224c-22.1 0-40 17.9-40 40s17.9 40 40 40l152 0 0 89.4 162.8-162.8c-13.3-4.3-27.3-6.5-41.6-6.5L40 224zm345.7 20.9l-171.1 171.1 169.4 0 0-46.3 53.6 90.6c11.2 19 35.8 25.3 54.8 14.1s25.3-35.8 14.1-54.8L430.3 290.8c-11.2-19-26.6-34.5-44.6-45.9zM192 448l0 32c0 17.7 14.3 32 32 32l128 0c17.7 0 32-14.3 32-32l0-32-192 0z', w: 512, h: 512 }
  };

  // ---- ネームタグフォント (本家は 'Jetbrains Mono' 家族名でロード) ----
  let _jbFontPromise = null;
  function ensureNametagFont() {
    if (_jbFontPromise) return _jbFontPromise;
    _jbFontPromise = (async () => {
      const FAMILY = 'Jetbrains Mono';
      const FONT = "bolder 47px '" + FAMILY + "'";
      // 登録済み FontFace があるか (document.fonts.check は未登録ファミリで
      // 偽陽性を返すため信用しない — serif フォールバック描画の原因)
      const registered = [...document.fonts].some(f => f.family === FAMILY);
      if (!registered) {
        try {
          const f = new FontFace(FAMILY, 'url(static/media/JetBrainsMonoNL-ExtraBold-latin.68689f5c710b4650e4b8.woff2)', { weight: '800' });
          const ff = await f.load();
          document.fonts.add(ff);
        } catch (e) { /* フォールバックと共に続行 */ }
      }
      // 実際に使える状態 (loaded) になるまで待つ
      try { await document.fonts.load(FONT, 'HyperRank 0123'); } catch (e) { /* ignore */ }
      try { await document.fonts.ready; } catch (e) { /* ignore */ }
    })();
    // 安全弁: 3秒経っても解決しなければ描画に進む
    return Promise.race([_jbFontPromise, new Promise(res => setTimeout(res, 3000))]);
  }

  // ---- ペットアニメーション (assets/pet_anims.js: window.PET_ANIMS) ----
  function sampleChannel(ch, t) {
    // キーは "0.0" 等の文字列 — 数値化した時刻でソートしつつ文字列キーで参照する
    const pairs = Object.keys(ch).map(k => ({ k: k, t: Number(k) })).sort((a, b) => a.t - b.t);
    if (!pairs.length) return [0, 0, 0];
    const val = (p) => { const v = ch[p.k]; return (v && v.post) ? v.post : v; };
    if (t <= pairs[0].t) return val(pairs[0]);
    if (t >= pairs[pairs.length - 1].t) return val(pairs[pairs.length - 1]);
    let i = 0;
    while (i < pairs.length - 1 && pairs[i + 1].t < t) i++;
    const a = val(pairs[i]), b = val(pairs[i + 1]);
    const t0 = pairs[i].t, t1 = pairs[i + 1].t;
    const k = t1 === t0 ? 0 : (t - t0) / (t1 - t0);
    return [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * k);
  }

  class CharPreview {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.opts = opts || {};
      this._readyPromise = null;
      this._turnYaw = 0;
      this._rise = 0;
      // アタッチメント (本家 module 44475 class PU 相当)
      this.attachmentModels = new Map();   // 'modelGlb|texture' → Promise<{nodesByName, meshes}>
      this.attachmentsByType = {};         // slot → [node, ...]
      this.cosmeticNames = {};             // slot → 適用中コスメ名 (レースガード)
      // ペット (本家 class HU 相当)
      this.petWraps = new Map();           // model → Promise<wrap>
      this.petName = 'pet_none';
      this.shownPet = null;
      this.petDef = null;
      this.petClip = null;
      // ケープ
      this._cape = null;                   // { mesh, mat }
      this._capeSeq = 0;
    }

    init() {
      if (this._readyPromise) return this._readyPromise;
      this._readyPromise = this._init();
      return this._readyPromise;
    }

    async _init() {
      const canvas = this.canvas;
      canvas.className = 'CharCustomisationPreviewCanvas';
      canvas.style.touchAction = 'none';
      this.engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, true);
      const scene = (this.scene = new BABYLON.Scene(this.engine));
      scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);
      scene.ambientColor = new BABYLON.Color3(1, 1, 1);

      // 本家ストア (showcase) カメラ。attachControl は使わない (本家も未使用) —
      // ドラッグは HyperRankStageTurnable ラッパーでハンドリング
      const cam = (this.camera = new BABYLON.ArcRotateCamera('mw', FRAMING.yaw, FRAMING.pitch, FRAMING.radius, new BABYLON.Vector3(FRAMING.target[0], FRAMING.target[1], FRAMING.target[2]), scene));
      cam.panningSensibility = 0;
      this.setOrbit(0);

      const hemi = new BABYLON.HemisphericLight('light', new BABYLON.Vector3(-0.1, 1, -0.3), scene);
      hemi.diffuse = new BABYLON.Color3(1, 1, 1);
      hemi.specular = new BABYLON.Color3(1, 1, 1);
      hemi.groundColor = new BABYLON.Color3(0.5, 0.5, 0.5);

      // アトラス画像
      this.atlasImg = await this._loadImage(this.opts.atlasUrl || 'assets/atlas.png');

      // プレイヤーモデル
      const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', this.opts.modelUrl || 'assets/player.glb', scene);
      this.root = res.meshes[0];
      this.bodyMeshes = [];
      for (const m of res.meshes) {
        if (m.name && m.name.split('|')[1] === 'Armour') { m.setEnabled(false); continue; }
        if (m !== this.root) this.bodyMeshes.push(m);
      }
      // ルート TransformNode (名前 'Root')
      for (const n of res.transformNodes) {
        if (n.name === 'Root') this.rootNode = n;
      }
      this.rootNode.scaling.set(SCALE, SCALE, SCALE);
      this.rootNode.position.set(0, -SCALE, 0);

      // ★ プレイヤーノード索引: 本家と同様に「プレイヤーのインポート結果」のみから構築。
      //   (走査ベースだと装着済みアタッチメントが混ざり、同名ノード (HeadMesh 等が
      //    6重複している) の解決先がアタッチメント自身になり、
      //    誤親付け (雪だるまが帽子より上に描画) / 親子ループ (Maximum call stack) の原因)
      this._playerNodes = {};
      this._playerMeshes = {};
      for (const n of res.transformNodes) {
        if (n.name && n.name !== '__root__') this._playerNodes[n.name] = n;
      }
      for (const m of res.meshes) {
        if (m !== this.root && m.name && !this._playerMeshes[m.name]) this._playerMeshes[m.name] = m;
      }

      // 本家マテリアル (module 40062: StandardMaterial, specular 0, 裏面カリング,
      // transparencyMode=MATERIAL_ALPHATEST — 純粋アルファテストで深度順が正確)
      this.mat = new BABYLON.StandardMaterial('playerMat', scene);
      this.mat.specularColor = new BABYLON.Color3(0, 0, 0);
      this.mat.diffuseColor = new BABYLON.Color3(1, 1, 1);
      this.mat.ambientColor = new BABYLON.Color3(1, 1, 1);
      this.mat.backFaceCulling = true;
      this.mat.useAlphaFromDiffuseTexture = true;
      this.mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST;
      for (const m of this.bodyMeshes) m.material = this.mat;

      this._wireDrag(canvas);

      this.engine.runRenderLoop(() => {
        try { this._animTick(); } catch (e) { /* アニメ不良でシーン全体が止まらないように */ }
        scene.render();
        // 毎フレーム後のフック (ネームタグ編集ホット領域の追従など)
        if (typeof this.onAfterRender === 'function') {
          try { this.onAfterRender(); } catch (e) { /* hook 不良でシーンを止めない */ }
        }
      });
      window.addEventListener('resize', () => this.engine.resize());
      this.ready = true;
    }

    // ---- 本家ドラッグ (HyperRankStageTurnable: pointer capture + yaw のみ回転) ----
    _wireDrag(canvas) {
      const stage = (canvas.closest && canvas.closest('.HyperRankStageLive')) || canvas.parentElement;
      if (!stage) return;
      let pid = null, lastX = 0;
      const RATE = Math.PI / 180; // 1px あたり 1° (本家 DailyDrop と同係数)
      stage.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        pid = e.pointerId; lastX = e.clientX;
        try { stage.setPointerCapture(pid); } catch (err) { /* noop */ }
      });
      stage.addEventListener('pointermove', (e) => {
        if (pid === null || e.pointerId !== pid) return;
        this._turnYaw -= (e.clientX - lastX) * RATE;
        lastX = e.clientX;
        this.setOrbit(this._turnYaw);
      });
      const end = (e) => {
        if (pid === null) return;
        try { stage.releasePointerCapture(pid); } catch (err) { /* noop */ }
        pid = null;
      };
      stage.addEventListener('pointerup', end);
      stage.addEventListener('pointercancel', end);
      stage.addEventListener('lostpointercapture', end);
    }

    // ---- カメラ: 本家 setOrbit (フレーミング + 累積yaw) + iU.raiseTo ----
    _q(phi) {
      const p = FRAMING.pitch;
      return Math.cos(p) + Math.sin(p) * Math.tan(p - Math.PI / 2 + phi);
    }
    setOrbit(extraYaw) {
      const cam = this.camera;
      cam.alpha = FRAMING.yaw + (extraYaw || 0);
      cam.beta = FRAMING.pitch;
      cam.radius = FRAMING.radius;
      cam.target.set(FRAMING.target[0], FRAMING.target[1], FRAMING.target[2]);
      this._applyRise();
    }
    _applyRise() {
      // 本家 iU.raiseTo: dR = riseWorld / (q(fov/2)-q(-fov/2)); target.y -= dR*q(-fov/2)
      const fov = this.camera.fov || 0.8;
      const denom = this._q(fov / 2) - this._q(-fov / 2);
      const riseWorld = this._rise * SCALE;
      const dR = riseWorld / denom;
      this.camera.radius += dR;
      this.camera.target.y -= dR * this._q(-fov / 2);
    }

    _loadImage(url) {
      return new Promise((res, rej) => {
        const i = new Image();
        i.onload = () => res(i);
        i.onerror = () => rej(new Error('img fail: ' + url));
        i.src = url;
      });
    }

    // ---- スキン合成 (本家シェーダーの CPU 版) ----
    compositeTexture(state, atlasMap) {
      const c = document.createElement('canvas');
      c.width = TILE; c.height = TILE;
      const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = false;
      for (const slot of TILE_SLOTS) {
        let name = state[slot] || slot + '_none';
        let r = tileRect(atlasMap, name);
        if (!r) r = tileRect(atlasMap, slot + '_none');
        if (!r) continue;
        cx.drawImage(this.atlasImg, r.col * TILE, r.row * TILE, TILE, TILE, 0, 0, TILE, TILE);
      }
      if (!this._compTex) {
        this._compTex = new BABYLON.DynamicTexture('skin', { width: TILE, height: TILE }, this.scene, false);
        this._compTex.hasAlpha = true;
      }
      const tc = this._compTex.getContext();
      tc.imageSmoothingEnabled = false;
      tc.clearRect(0, 0, TILE, TILE);
      tc.drawImage(c, 0, 0);
      this._compTex.update(false);
      this._compTex.updateSamplingMode(BABYLON.Texture.NEAREST_NEAREST);
      return this._compTex;
    }

    // =====================================================================
    // アタッチメント (本家 module 44475 PreviewCosmetics と同一構成)
    //   - モデルは modelGlb 毎 1 回 import のみ (キャッシュ。dispose しない)
    //   - 装着 = 対象ノードの isVisible を true にしてプレイヤーへ親付け
    //   - await 後に slot のコスメ名が変わっていたら中断 (ゴースト防止)
    // =====================================================================
    _attachmentModel(modelGlb) {
      if (this.attachmentModels.has(modelGlb)) return this.attachmentModels.get(modelGlb);
      const p = (async () => {
        const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/' + modelGlb + '.glb', this.scene);
        // 本家 TU(): 全ノードを名前 → ノードの Map に (glTF の transform ノード + メッシュ)
        const nodesByName = new Map();
        for (const n of res.transformNodes) if (n.name && n.name !== '__root__') nodesByName.set(n.name, n);
        for (const m of res.meshes) if (m.name && m.name !== '__root__' && !nodesByName.has(m.name)) nodesByName.set(m.name, m);
        // 本家どおりロード直後は非表示 (装着時に nU(node, true) する)
        for (const m of res.meshes) { m.isPickable = false; m.isVisible = false; }
        return { nodesByName, meshes: res.meshes };
      })();
      this.attachmentModels.set(modelGlb, p);
      return p;
    }

    // 本家 module 40062 eU(): ALPHATEST カットアウト + 裏面カリングなし
    async _attachmentMaterial(modelGlb, textureName, overlayColour) {
      const key = 'att|' + modelGlb + '|' + (textureName || '') + '|' + ((overlayColour || []).join(','));
      if (this._attMatCache && this._attMatCache[key]) return this._attMatCache[key];
      if (!this._attMatCache) this._attMatCache = {};
      const texName = textureName || modelGlb;
      let tex = null;
      try { tex = await this._tintedTexture(texName, overlayColour); }
      catch (e) { console.warn('[char3d] attach texture missing:', texName); }
      const mat = new BABYLON.StandardMaterial('att|' + texName, this.scene);
      mat.specularColor = new BABYLON.Color3(0, 0, 0);
      mat.ambientColor = new BABYLON.Color3(1, 1, 1);
      mat.diffuseColor = new BABYLON.Color3(1, 1, 1);
      mat.backFaceCulling = false;
      if (tex) {
        mat.diffuseTexture = tex;
        mat.useAlphaFromDiffuseTexture = true;
        mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST;
      } else if (overlayColour) {
        mat.diffuseColor = new BABYLON.Color3(overlayColour[0] / 255, overlayColour[1] / 255, overlayColour[2] / 255);
      }
      this._attMatCache[key] = mat;
      return mat;
    }

    // 本家 nU(): ノード + 全子メッシュの表示切替
    _setVisible(node, flag) {
      if (!node) return;
      node.setEnabled(flag);
      for (const m of [node, ...node.getChildMeshes()]) {
        if ('isVisible' in m) m.isVisible = flag;
      }
    }

    // 本家 attachTransformNode 相当 (簡易版: プレイヤー側ノードへローカル transform のまま親付け)
    _attachNodeToPlayer(node, destNodeName) {
      const target = this._playerNodes[destNodeName] || this._playerMeshes[destNodeName];
      if (!target || (target.isDisposed && target.isDisposed())) { console.warn('[char3d] destNode missing:', destNodeName); return false; }
      // 安全弁: 自分自身 / 自分の子孫への親付けは親子ループになるので拒否
      let a = target;
      while (a) {
        if (a === node) { console.warn('[char3d] cyclic attach rejected:', node.name, '->', destNodeName); return false; }
        a = a.parent;
      }
      node.parent = target;
      return true;
    }

    // 本家 PU.update(slot, name) と同一フロー
    async updateAttachments(slot, cosmeticName, cosmetics) {
      this.cosmeticNames[slot] = cosmeticName;
      const stale = () => this.cosmeticNames[slot] !== cosmeticName;
      // 1) このスロットの旧アタッチメントを外して非表示 (本家: detachTransformNodeIfFound + isVisible false)
      for (const node of this.attachmentsByType[slot] || []) {
        this._setVisible(node, false);
        if (node.parent) node.parent = null;
      }
      this.attachmentsByType[slot] = [];
      // 2) 新コスメの定義
      const def = cosmetics && cosmetics[slot] && cosmetics[slot][cosmeticName];
      const atts = def && def.attachments;
      if (!atts || !atts.length) return;
      for (const a of atts) {
        let model;
        try { model = await this._attachmentModel(a.modelGlb); }
        catch (e) { console.warn('[char3d] attach model fail', a.modelGlb, e); continue; }
        if (stale()) return;   // await 中にスロットが変わった → 中断 (本家と同一)
        const node = model.nodesByName.get(a.modelNode);
        if (!node) { console.warn('[char3d] modelNode missing:', a.modelNode, 'in', a.modelGlb); continue; }
        let mat = null;
        try { mat = await this._attachmentMaterial(a.modelGlb, a.texture, a.overlayColour); }
        catch (e) { console.warn('[char3d] attach material fail', a.modelGlb, e); }
        if (stale()) return;
        // 本家 lU(): UV 持ちメッシュへマテリアル適用 (ノード以下のみ)
        if (mat) {
          for (const m of [node, ...node.getChildMeshes()]) {
            if (m.getVerticesData && m.getVerticesData('uv')) m.material = mat;
          }
        }
        this._setVisible(node, true);
        if (this._attachNodeToPlayer(node, a.destNode)) {
          this.attachmentsByType[slot].push(node);
        }
      }
    }

    // ---- 本家 HueTintMaterialPlugin (バンドル module 40520/40539) と同一の数式 ----
    //   シェーダー: vHueColour.a > 0.5 のとき
    //     greyHSV = rgb2hsv(baseColor); greyValue = greyHSV.z (V)
    //     if (0.01 < greyValue < 0.99) {
    //       t = greyValue - 0.5; abst = |t|
    //       targetHue = t > 0 ? 0.125 : 0.625          // 明部は黄寄り / 暗部は青寄りへ
    //       hue = shiftHue(overlayHSV.x, targetHue, abst * 0.5)   // sin 重み付き回転
    //       sat = overlayHSV.y ± 0.5*abst   val = overlayHSV.z ∓ 0.5*abst
    //       baseColor = hsv2rgb(hue, sat, val)
    //     } else → 無変更 (V≈1 の白ピクセル・V≈0 の黒ピクセルは色が付かない)
    static _rgb2hsv(r, g, b) {
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
      let h = 0;
      if (d > 0) {
        if (mx === r) h = ((g - b) / d) % 6;
        else if (mx === g) h = (b - r) / d + 2;
        else h = (r - g) / d + 4;
        h /= 6; if (h < 0) h += 1;
      }
      return [h, mx === 0 ? 0 : d / mx, mx];
    }
    static _hsv2rgb(h, s, v) {
      // 本家 GLSL (module 40539) をそのまま移植:
      //   vec4 K = vec4(1, 2/3, 1/3, 3);
      //   vec3 p = abs(fract(c.xxx + K.xyz) * 6 - K.w);
      //   return c.z * mix(K.xxx, clamp(p - K.xxx, 0, 1), c.y);
      //   (c.y < 0 の外挿も含め完全一致 — 最終的に 0..255 クランプ)
      const Kx = [1, 2 / 3, 1 / 3], out = [0, 0, 0];
      for (let j = 0; j < 3; j++) {
        const t = h + Kx[j];
        const fr = t - Math.floor(t);
        const p = Math.abs(fr * 6 - 3);
        const x = Math.min(1, Math.max(0, p - 1));
        out[j] = v * (1 + s * (x - 1));
      }
      return out;
    }
    static _hueTintPixel(rgbc, ovc) {
      // rgbc / ovc: 0..255 → 0..1 にして本家シェーダーどおり計算して 0..255 で返す
      const r = rgbc[0] / 255, g = rgbc[1] / 255, b = rgbc[2] / 255;
      const ohs = CharPreview._rgb2hsv(ovc[0] / 255, ovc[1] / 255, ovc[2] / 255);
      const ghs = CharPreview._rgb2hsv(r, g, b);
      const gv = ghs[2];                            // greyValue = V
      if (gv <= 0.01 || gv >= 0.99) return [rgbc[0], rgbc[1], rgbc[2]];
      const t = gv - 0.5, abst = Math.abs(t);
      const targetHue = t > 0 ? 0.125 : 0.625;
      // hueTintShiftHue(hue, targetHue, factor): delta を [-0.5,0.5] に折返し sin 重み
      let hd = targetHue - ohs[0];
      hd = hd - Math.floor(hd + 0.5);
      const weight = Math.sin(Math.PI * Math.abs(hd) * 2.0);
      const hue = ohs[0] + hd * (abst * 0.5) * weight;   // 最後に fract
      const satSign = t > 0 ? -1 : 1;
      const sat = ohs[1] + satSign * 0.5 * abst;
      const val = ohs[2] - satSign * 0.5 * abst;
      const out = CharPreview._hsv2rgb(hue, sat, val);
      return out.map(c => Math.min(255, Math.max(0, Math.round(c * 255))));
    }

    async _tintedTexture(texName, overlayColour) {
      const key = 'tex|' + texName + '|' + ((overlayColour || []).join(','));
      if (!this._texCache) this._texCache = {};
      if (this._texCache[key]) return this._texCache[key];
      const img = await this._loadImage('assets/textures/' + texName + '.png');
      let src = img;
      if (overlayColour) {
        // 本家 HueTint シェーダーと同一のピクセル単位処理 (multiply ではない)
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const cx = c.getContext('2d');
        cx.drawImage(img, 0, 0);
        const id = cx.getImageData(0, 0, c.width, c.height);
        const d = id.data;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue;
          const o = CharPreview._hueTintPixel([d[i], d[i + 1], d[i + 2]], overlayColour);
          d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2];
        }
        cx.putImageData(id, 0, 0);
        src = c;
      }
      const t = new BABYLON.Texture('assets/textures/' + texName + '.png', this.scene, false, false, BABYLON.Texture.NEAREST_NEAREST_MIPLINEAR);
      const auv = PACKED_ATLAS_UV[texName];
      if (auv) { t.uScale = auv[0]; t.uOffset = auv[1]; t.vScale = auv[2]; t.vOffset = auv[3]; }
      if (src !== img) {
        const dt = new BABYLON.DynamicTexture('tint|' + key, { width: img.width, height: img.height }, this.scene, false);
        const dc = dt.getContext();
        dc.imageSmoothingEnabled = false;
        dc.drawImage(src, 0, 0);
        dt.update(false);
        dt.hasAlpha = true;
        dt.updateSamplingMode(BABYLON.Texture.NEAREST_NEAREST_MIPLINEAR);
        if (auv) { dt.uScale = auv[0]; dt.uOffset = auv[1]; dt.vScale = auv[2]; dt.vOffset = auv[3]; }
        this._texCache[key] = dt;
        return dt;
      }
      t.hasAlpha = true;
      this._texCache[key] = t;
      return t;
    }

    // =====================================================================
    // ケープ (本家: Jo 内で 1 度だけ生成し、eo() でテクスチャ差し替え)
    // =====================================================================
    async _ensureCape() {
      if (this._cape) return this._cape;
      if (this._capePromise) return this._capePromise;
      // 連続する setCape が同時に走っても import は一度だけ (完了前に再代入されないよう Promise を共有)
      this._capePromise = this._createCape();
      return this._capePromise;
    }

    async _createCape() {
      const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/cape_cuboid_18_12.glb', this.scene);
      // 最初の非退化 AABB メッシュを選び 'Cape' として装着 (本家 41039 と同一)
      let mesh = null;
      for (const m of res.meshes) {
        try {
          const bb = m.getBoundingInfo().boundingBox;
          if (BABYLON.Vector3.DistanceSquared(bb.minimum, bb.maximum) > 0) { mesh = m; break; }
        } catch (e) { /* skip */ }
      }
      if (!mesh) { console.warn('[char3d] cape mesh not found'); return null; }
      mesh.name = 'Cape';
      mesh.scaling.scaleInPlace(0.12);
      mesh.isPickable = false;
      const bodyMesh = this._playerMeshes['BodyMesh'] || this._playerNodes['BodyMesh'];
      if (!bodyMesh) { console.warn('[char3d] BodyMesh missing'); return null; }
      mesh.parent = bodyMesh;

      // 本家の位置決め (Jo: ko.position.y/z 計算)。本家は Player_Reconstructed
      // (BodyMesh が脚元原点) で算出しているため、raw Player GLB では
      // BodyMesh の Root 相対移動量 (TorsoNode +0.75, BodyMesh +0.125 等) を差し引く
      const bb = mesh.getBoundingInfo().boundingBox;
      const maxY = bb.maximum.y, minY = bb.minimum.y;
      const ang = Math.PI / 18;
      const cosA = Math.cos(ang), sinA = Math.sin(ang);
      mesh.rotationQuaternion = null;
      mesh.rotation.x = ang;
      const local = (v) => v / SCALE;
      let fx = 0;
      let fy = local((24 - maxY + minY) / 2 - 1 / 32) + local(maxY) * (1 - cosA);
      let fz = local(-1) - local(maxY) * sinA;
      // BodyMesh からプレイヤー Root までの translation 累積 (raw GLB は回転なしのため加算のみ)
      const off = new BABYLON.Vector3(0, 0, 0);
      let n = bodyMesh;
      while (n && n !== this.rootNode) {
        off.addInPlace(n.position);
        n = n.parent;
      }
      mesh.position.set(fx - off.x, fy - off.y, fz - off.z);

      const mat = new BABYLON.StandardMaterial('capeMaterial', this.scene);
      mat.diffuseColor = new BABYLON.Color3(0.43, 0.43, 0.43);
      mat.ambientColor = new BABYLON.Color3(1.75, 1.75, 1.75);
      mat.specularColor = new BABYLON.Color3(0, 0, 0);
      mat.emissiveColor = new BABYLON.Color3(0, 0, 0);
      mat.backFaceCulling = false;
      mesh.material = mat;
      mesh.isVisible = false;
      const cape = { mesh, mat };
      this._cape = cape;
      return cape;
    }

    // 本家 eo("cape", name): テクスチャ差し替え + 表示切替
    async setCape(capeName) {
      const seq = ++this._capeSeq;
      const show = capeName && capeName !== 'cape_none';
      const cape = this._cape || (show ? await this._ensureCape() : null);
      if (!cape) return;
      if (this._capeSeq !== seq) return;   // await 中に別の setCape が走った
      if (!show) { this._setVisible(cape.mesh, false); return; }
      let tex = null;
      try {
        tex = await this._tintedTexture('capeTextures/cape_' + capeName.replace(/^cape_/, ''), null);
      } catch (e) { console.warn('[char3d] cape texture missing:', capeName); }
      if (this._capeSeq !== seq) return;
      if (tex) cape.mat.diffuseTexture = tex;
      this._setVisible(cape.mesh, true);
    }

    // =====================================================================
    // ペット (本家 class HU: キャッシュ + 表示切替 + レースガード)
    // =====================================================================
    _petWrap(model) {
      if (this.petWraps.has(model)) return this.petWraps.get(model);
      const p = (async () => {
        const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/' + model + '.glb', this.scene);
        const root = new BABYLON.TransformNode('pet|' + model, this.scene);
        // ★ 階層を保ったまま GLB ルートのみを親替え (フラット化すると中間ノードの
        //   transform が失われてペットが崩れる)
        const importedRoot = res.meshes[0];
        if (importedRoot) importedRoot.parent = root;
        for (const m of res.meshes) { m.isPickable = false; }
        // 本家 QU(): ペットラッパー配下の全 transform ノードを名前 → ノードに
        const nodesByName = new Map();
        for (const n of res.transformNodes) if (n.name && n.name !== '__root__') nodesByName.set(n.name, n);
        for (const m of res.meshes) if (m.name && m.name !== '__root__' && !nodesByName.has(m.name)) nodesByName.set(m.name, m);
        // ★ rest pose はロード時に 1 回だけ記録する。
        //   (再装着のたびに現在値から rest を取り直すと、fly アニメーションの
        //    delta が rest に混入してドリフト=描画崩れの原因になる)
        const rest = {};
        for (const [name, node] of nodesByName) {
          rest[name] = { p: node.position.clone(), r: node.rotation.clone(), s: node.scaling.clone() };
        }
        this._setVisible(root, false);   // ロード直後は非表示
        return { node: root, nodesByName, rest };
      })();
      this.petWraps.set(model, p);
      return p;
    }

    // ペットマテリアル (モデル毎に一度だけ生成)。本家 module 40062 どおり ALPHATEST。
    async _petMaterial(model) {
      if (this._petMats && this._petMats[model]) return this._petMats[model];
      if (!this._petMats) this._petMats = {};
      const tex = await this._tintedTexture(model, null);
      const mat = new BABYLON.StandardMaterial('petMat|' + model, this.scene);
      mat.specularColor = new BABYLON.Color3(0, 0, 0);
      mat.ambientColor = new BABYLON.Color3(1, 1, 1);
      mat.diffuseColor = new BABYLON.Color3(1, 1, 1);
      // 本家は backFaceCulling 時に sideOrientation を反転しているため、
      // こちらは両面描画で同等の見た目にする
      mat.backFaceCulling = false;
      if (tex) {
        mat.diffuseTexture = tex;
        mat.useAlphaFromDiffuseTexture = true;
        mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATEST;
      }
      this._petMats[model] = mat;
      return mat;
    }

    // 本家 HU.setPet: petName 更新 → 旧ペット非表示 → await → まだ同じ名前なら表示
    async setPet(petName, petDefs) {
      this.petName = petName;
      if (this.shownPet) { this._setVisible(this.shownPet.node, false); this.shownPet = null; }
      this.petDef = null;
      this.petClip = null;
      this._petNodes = null;
      this._petRest = null;
      const def = petDefs && petDefs[petName];
      if (!def) return;
      let wrap;
      try { wrap = await this._petWrap(def.model); }
      catch (e) { console.warn('[char3d] pet fail', e); return; }
      if (this.petName !== petName) return;   // await 中に変更された (本家と同一)
      // マテリアル (テクスチャは assets/textures/<model>.png)
      try {
        const mat = await this._petMaterial(def.model);
        if (this.petName !== petName) return;
        for (const m of wrap.node.getChildMeshes()) {
          if (m.getVerticesData && m.getVerticesData('uv')) m.material = mat;
        }
      } catch (e) { console.warn('[char3d] pet texture missing:', def.model); }
      if (this.petName !== petName) return;
      const sc = (def.scale || 0.45) * SCALE;
      wrap.node.scaling.set(sc, sc, sc);
      const off = def.followOffset || [0.9, 1.7, -0.2];
      wrap.node.position.set(off[0] * SCALE, (off[1] - 1) * SCALE, off[2] * SCALE);
      wrap.node.rotation.y = def.yawOffset || 0;
      this._setVisible(wrap.node, true);
      this.shownPet = wrap;
      this.petDef = def;
      // アニメーション (fly クリップ) のためのボーン索引 + rest pose
      const clips = (window.PET_ANIMS || {});
      const flyName = (def.clips && def.clips.fly) || ('animation.cosmetic.' + def.model + '_fly');
      this.petClip = clips[flyName] || null;
      if (this.petClip) {
        this._petNodes = {};
        this._petRest = {};
        for (const b of Object.keys(this.petClip.bones)) {
          const n = wrap.nodesByName.get(b);
          // rest はロード時に記録したものを使う (現在値から再取得しない)
          if (n) {
            this._petNodes[b] = n;
            this._petRest[b] = wrap.rest[b] || { p: n.position.clone(), r: n.rotation.clone(), s: n.scaling.clone() };
          }
        }
      }
    }

    // 本家 HU.setAura: オーラ (パーティクル) の切替。
    //   本家は「旧オーラ破棄 → 新オーラ生成」で、emitter = offset*gs、
    //   box emitter = ±half*gs、サイズ/初速/重力 = ×gs。blendMode 1 = STANDARD。
    setAura(auraName) {
      // dispose(false): テクスチャは _auraTexCache で共有再利用するため
      // 破棄しない (既定の dispose() は particleTexture ごと dispose してしまい、
      // 2回目以降のオーラが破棄済みテクスチャを掴んで無音で描画されなくなる)。
      if (this._auraPS) { try { this._auraPS.dispose(false); } catch (e) { /* noop */ } this._auraPS = null; }
      const def = AURA_DEFS[auraName];
      if (!def) return;
      const p = def.particles, S = SCALE;
      const ps = new BABYLON.ParticleSystem('aura|' + auraName, p.capacity, this.scene);
      ps.particleTexture = this._auraTexture(p.texture);
      ps.blendMode = p.blendMode;   // 1 = BLENDMODE_STANDARD (本家の設定値をそのまま使用)
      ps.minLifeTime = p.minLifeTime;
      ps.maxLifeTime = p.maxLifeTime;
      ps.minSize = p.minSize * S;
      ps.maxSize = p.maxSize * S;
      ps.minEmitPower = p.minEmitPower * S;
      ps.maxEmitPower = p.maxEmitPower * S;
      const g = p.gravity || [0, 0, 0];
      ps.gravity = new BABYLON.Vector3(g[0] * S, g[1] * S, g[2] * S);
      ps.emitRate = p.emitRate;
      for (const cg of p.colorGradients) {
        ps.addColorGradient(
          cg.timeFraction,
          new BABYLON.Color4(cg.minColor[0] / 255, cg.minColor[1] / 255, cg.minColor[2] / 255, cg.minColor[3])
        );
      }
      const half = [p.width / 2, p.height / 2, p.depth / 2];
      ps.createBoxEmitter(
        new BABYLON.Vector3(p.dir1[0] * S, p.dir1[1] * S, p.dir1[2] * S),
        new BABYLON.Vector3(p.dir2[0] * S, p.dir2[1] * S, p.dir2[2] * S),
        new BABYLON.Vector3(-half[0] * S, -half[1] * S, -half[2] * S),
        new BABYLON.Vector3(half[0] * S, half[1] * S, half[2] * S)
      );
      const o = def.offset;
      ps.emitter = new BABYLON.Vector3(o[0] * S, (o[1] - 1) * S, o[2] * S);
      ps.start();
      this._auraPS = ps;
    }

    // オーラ用パーティクルテクスチャ (本家エンジン内蔵テクスチャ相当をキャンバスで生成)
    _auraTexture(kind) {
      if (this._auraTexCache && this._auraTexCache[kind]) return this._auraTexCache[kind];
      const size = kind === 'snowflake' ? 16 : 8;
      const tex = new BABYLON.DynamicTexture('auraTex_' + kind, { width: size, height: size }, this.scene, false);
      const ctx = tex.getContext();
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#ffffff';
      if (kind === 'snowflake') {
        // ピクセルアートの雪の結晶 (中心から 8 方向の腕 + 先端の枝)
        const px = (x, y) => ctx.fillRect(x, y, 1, 1);
        const c = 7;
        for (let i = -6; i <= 6; i++) { px(c + i, c); px(c, c + i); }                          // 十字
        for (let i = -5; i <= 5; i++) { px(c + i, c + i); px(c + i, c - i); }                  // 斜め
        for (const [dx, dy] of [[6, 0], [-6, 0], [0, 6], [0, -6], [5, 5], [-5, -5], [5, -5], [-5, 5]]) {
          px(c + dx, c + dy - 1); px(c + dx, c + dy + 1);                                       // 先端の枝
        }
      } else {
        // square_particle: 素朴な正方形 (本家エンジンと同様)
        ctx.fillRect(0, 0, size, size);
      }
      tex.update(false);
      tex.hasAlpha = true;
      if (!this._auraTexCache) this._auraTexCache = {};
      this._auraTexCache[kind] = tex;
      return tex;
    }

    _animTick() {
      const t = performance.now() / 1000;
      // ペット: 本家 writePose (bob + fly クリップ)
      if (this.shownPet && this.petDef) {
        const cfg = this.petDef;
        const bob = (cfg.bobAmplitude || 0) * Math.sin(2 * Math.PI * (cfg.bobHz || 0) * t);
        const off = cfg.followOffset || [0.9, 1.7, -0.2];
        this.shownPet.node.position.set(off[0] * SCALE, (off[1] + bob - 1) * SCALE, off[2] * SCALE);
        if (this.petClip) this._applyPetClip(t);
      }
      // ネームタグ: カメラに応じて毎フレーム更新 (本家は render loop 内で update)
      if (this.nametagPlane && this._ntW) this._updateNametagPlane();
    }

    // 本家 module 40425 ZU.pose() と同一: Blockbench の delta 適用
    //   rotation = rest + delta(度) → オイラー合成
    //   position = rest + delta/16 (MU = 1/16: Bedrock の 16px = 1ブロック)
    //   scale    = rest × delta
    _applyPetClip(t) {
      const clip = this.petClip;
      const len = clip.animation_length || 2;
      const tt = ((t % len) + len) % len;
      const rad = (d) => d * Math.PI / 180;
      const BONE_SCALE = 1 / 16;
      for (const bone in clip.bones) {
        const node = this._petNodes[bone];
        const rest = this._petRest[bone];
        if (!node || !rest) continue;
        const ch = clip.bones[bone];
        if (ch.rotation) {
          const v = sampleChannel(ch.rotation, tt);
          node.rotation.set(rest.r.x + rad(v[0]), rest.r.y + rad(v[1]), rest.r.z + rad(v[2]));
        }
        if (ch.position) {
          const v = sampleChannel(ch.position, tt);
          node.position.set(rest.p.x + v[0] * BONE_SCALE, rest.p.y + v[1] * BONE_SCALE, rest.p.z + v[2] * BONE_SCALE);
        }
        if (ch.scale) {
          const v = sampleChannel(ch.scale, tt);
          node.scaling.set(rest.s.x * v[0], rest.s.y * v[1], rest.s.z * v[2]);
        }
      }
    }

    // ---- ネームタグ (本家 38696 buildNameTag + XU クラスと同一構成) ----
    async setNametag(name, colour, opts) {
      await ensureNametagFont();
      const prev = this._ntSpec || {};
      this._ntSpec = Object.assign({
        name: String(name || ''),
        colour: colour || '#dff8ff',
        ranks: [],                         // ネームタグ ランクリスト (本家 ranks 配列)
        bg: NT.BG                          // ネームタグ背景色
      }, prev, opts || {}, { name: String(name || ''), colour: colour || '#dff8ff' });
      if (!this.nametagPlane) {
        const plane = BABYLON.MeshBuilder.CreatePlane('previewNametag', { size: 1 }, this.scene);
        const mat = new BABYLON.StandardMaterial('previewNametag', this.scene);
        mat.diffuseTexture = null;
        mat.emissiveColor = new BABYLON.Color3(1, 1, 1);
        mat.disableLighting = true;
        mat.useAlphaFromDiffuseTexture = true;
        mat.backFaceCulling = false;
        plane.material = mat;
        plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
        plane.isPickable = false;
        plane.renderingGroupId = 1; // 常にキャラの手前に
        this.nametagPlane = plane;
        this.nametagMat = mat;
      }
      this._drawNametagTexture();
      this._updateNametagPlane();
    }

    _drawNametagTexture() {
      // ---- 本家 39137 iU (buildNameTag) + 39129 (要素測定/描画) と同一 ----
      //   要素: [ranks...] + [name text] / rank→rank は隣接 (gap 0)
      //   rank→text は 15px / テキスト先頭・末尾も 15px
      const spec = this._ntSpec || {};
      // 色は必ず #rrggbb 形式に正規化 ('#' 抜き等の不良データで addColorStop が
      // 例外を投げてネームタグごと消えるのを防ぐ)
      const normColor = (v, fallback) => {
        if (typeof v !== 'string') return fallback;
        const s = v.trim().replace(/^#/, '');
        if (/^[0-9a-fA-F]{6}$/.test(s)) return '#' + s.toLowerCase();
        return fallback;
      };
      const name = spec.name || 'Player';
      const colour = normColor(spec.colour, '#dff8ff');
      const bgCol = normColor(spec.bg, NT.BG);
      const font = 'bolder ' + NT.FONT_SIZE + "px 'Jetbrains Mono'";
      const meas = document.createElement('canvas').getContext('2d');
      meas.font = font;
      const textW = meas.measureText(name).width;

      // ---- ランクリスト (本家: ranks 配列をネームタグ左からこの順に並べる) ----
      // 旧呼び出し (badge/badgeTop/badgeBottom) との互換もここで吸収
      let rawRanks = Array.isArray(spec.ranks) ? spec.ranks : null;
      if (!rawRanks && spec.badge !== false && 'badge' in spec) {
        rawRanks = [{ id: 'hyper', top: spec.badgeTop, bottom: spec.badgeBottom }];
      }
      const rankEls = [];
      for (const entry of (rawRanks || [])) {
        const def = entry && NT_RANKS[entry.id];
        if (!def) continue;
        if (def.hyper) {
          rankEls.push({
            def, id: entry.id,
            top: normColor(entry.top, HYPER.top),
            bottom: normColor(entry.bottom, HYPER.bottom),
            w: HYPER.iconW + NT.H_PADDING                       // ≈71.62
          });
        } else {
          const ic = RANK_ICONS[def.icon] || null;
          rankEls.push({
            def, id: entry.id, ic,
            main: normColor(entry.main, def.main),
            shadow: normColor(entry.shadow, def.iconShadow),
            iconW: ic ? NT.RANK_ICON_H * (ic.w / ic.h) : NT.RANK_ICON_H,
            w: (ic ? NT.RANK_ICON_H * (ic.w / ic.h) : NT.RANK_ICON_H) + NT.H_PADDING
          });
        }
      }

      const gap = 0.5 * NT.H_PADDING;                     // rank→text 間 15px (本家 bU)
      const rowH = NT.FONT_SIZE + NT.V_PADDING;           // 69
      const leading = rankEls.length ? 0 : gap;            // ランク先頭は左端ぴったり
      const ranksW = rankEls.reduce((s, r) => s + r.w, 0);
      const contentW = leading + ranksW + (rankEls.length ? gap : 0) + textW + gap;
      const canvasW = contentW, canvasH = rowH;

      const c = document.createElement('canvas');
      c.width = Math.ceil(2 * canvasW); c.height = Math.ceil(2 * canvasH);
      const cx = c.getContext('2d');
      cx.scale(2, 2);

      // 背景ボックス: 本家は fillRect(-15, 0, contentW+30, 69) → 可視域で全面を覆う
      cx.fillStyle = bgCol;
      cx.fillRect(0, 0, canvasW, canvasH);

      // ---- ランク描画 (左から隣接して並ぶ / 本家 sU "rank" 分岐) ----
      let x = leading;
      for (const r of rankEls) {
        if (r.def.hyper) {
          // HyperRankバッジ (本家モジュール 2565 LU: グラデのみ・縁なし)
          const bx = x, by = 0, bw = r.w, bh = rowH;
          const grad = cx.createLinearGradient(0, by, 0, by + bh);
          grad.addColorStop(0, r.top);
          grad.addColorStop(1, r.bottom);
          cx.fillStyle = grad;
          cx.fillRect(bx, by, bw, bh);

          const bolt = new Path2D(HYPER.bolt + HYPER.spark);
          const k = HYPER.iconH / HYPER.vb.height;
          const iconX = bx + (bw - HYPER.iconW) / 2 - HYPER.vb.x * k;
          const iconY = by + (bh - HYPER.iconH) / 2;
          const drawIcon = (dx, dy, fill) => {
            cx.save();
            cx.translate(dx, dy);
            cx.scale(k, k);
            cx.fillStyle = fill;
            cx.fill(bolt);
            cx.restore();
          };
          // 影 (4方向 ±2px) → 本体
          for (const dx of [-NT.SHADOW, NT.SHADOW]) for (const dy of [-NT.SHADOW, NT.SHADOW]) drawIcon(iconX + dx, iconY + dy, HYPER.iconShadow);
          drawIcon(iconX, iconY, HYPER.icon);
        } else {
          // 通常ランク (本家: 単色ボックス + FAアイコン 41px を中央に、影は4方向±2px)
          cx.fillStyle = r.main;
          cx.fillRect(x, 0, r.w, rowH);
          if (r.ic) {
            const path = new Path2D(r.ic.d);
            const k = NT.RANK_ICON_H / r.ic.h;
            const iw = NT.RANK_ICON_H * (r.ic.w / r.ic.h);
            const iconX = x + (r.w - iw) / 2;
            const iconY = (rowH - NT.RANK_ICON_H) / 2;
            const drawIcon = (dx, dy, fill) => {
              cx.save();
              cx.translate(dx, dy);
              cx.scale(k, k);
              cx.fillStyle = fill;
              cx.fill(path);
              cx.restore();
            };
            for (const dx of [-NT.SHADOW, NT.SHADOW]) for (const dy of [-NT.SHADOW, NT.SHADOW]) drawIcon(iconX + dx, iconY + dy, r.shadow);
            drawIcon(iconX, iconY, '#ffffff');
          }
        }
        x += r.w;
      }

      let textX = leading + ranksW + (rankEls.length ? gap : 0);

      // 名前 (bolder 47px JetBrains Mono, 影 黒 4方向 + 本体)
      const tx = textX;
      const ty = rowH - NT.V_PADDING + 5;                 // 本家: y + 69 - 22 + 5
      // (rankEls 内で textX を組み立て済み)
      cx.font = font;
      cx.textBaseline = 'alphabetic';
      cx.textAlign = 'left';
      for (const dx of [-NT.SHADOW, NT.SHADOW]) for (const dy of [-NT.SHADOW, NT.SHADOW]) {
        cx.fillStyle = 'black';
        cx.fillText(name, tx + dx, ty + dy);
      }
      cx.fillStyle = colour;
      cx.fillText(name, tx, ty);

      // ---- テクスチャ (本家: DynamicTexture + scaleTo(2x)) ----
      if (this.nametagTex) this.nametagTex.dispose();
      const tex = new BABYLON.DynamicTexture('previewNametagTex', { width: c.width, height: c.height }, this.scene, false, BABYLON.Texture.BILINEAR_SAMPLINGMODE);
      const tctx = tex.getContext();
      tctx.drawImage(c, 0, 0);
      tex.update();
      tex.hasAlpha = true;
      this.nametagTex = tex;
      this.nametagMat.diffuseTexture = tex;
      this.nametagMat.emissiveTexture = tex; // 常に明るく (ライティング無視)
      this._ntW = canvasW;  // レイアウト px
      this._ntH = canvasH;
      this.nametagPlane.setEnabled(true);
    }

    // 本家 XU.update: プレーンのサイズ・位置をカメラと rise から毎フレーム計算
    _updateNametagPlane() {
      const plane = this.nametagPlane;
      if (!plane || !this._ntW) return;
      const rise = this._rise;
      const anchorP = NAMETAG_BASE_Y + rise;              // 2.2 + rise (プレイヤー単位)
      const anchorW = anchorP * SCALE - SCALE;
      const cam = this.camera;
      const dist = Math.hypot(cam.position.x, cam.position.y - anchorW, cam.position.z) / SCALE;
      const aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight());
      const viewW = 2 * dist * Math.tan(cam.fov / 2) * aspect;
      // 本家 41869 g(dist): 距離による最大スケール
      let g = 1.4;
      if (dist > 5) {
        g += 0.12 * Math.min(dist - 5, 15);
        if (dist > 20) g += 0.01 * (dist - 20);
      }
      const MU = Math.min(g, (0.9 * viewW) / (NT.PLANE_RATIO * this._ntW));
      const planeHp = MU * NT.PLANE_RATIO * this._ntH;   // プレイヤー単位の高さ
      const pxToW = MU * NT.PLANE_RATIO * SCALE;
      plane.scaling.set(pxToW * this._ntW, pxToW * this._ntH, 1);
      // 本家: y = -8.33 + (2.2 + rise + 0.5*planeH - 0.05) * 8.33
      plane.position.set(0, -SCALE + (anchorP + 0.5 * planeHp - 0.05) * SCALE, 0);
    }

    // ネームタグ plane のスクリーン矩形 (canvas 内割合 0..1) — 編集ホット領域用
    nametagScreenRect() {
      const plane = this.nametagPlane;
      if (!plane || !plane.isEnabled() || !this.scene || !this.camera) return null;
      try {
        const engine = this.engine;
        const cw = engine.getRenderWidth(), chh = engine.getRenderHeight();
        if (!cw || !chh) return null;
        const vp = { x: 0, y: 0, width: cw, height: chh };
        const tm = this.scene.getTransformMatrix();
        const cam = this.camera;
        const fwd = cam.getForwardRay().direction;
        const up = cam.upVector.clone().normalize();
        const right = BABYLON.Vector3.Cross(up, fwd).normalize();
        const c = plane.position;
        const hw = plane.scaling.x / 2, hh = plane.scaling.y / 2;
        const xs = [], ys = [];
        for (const su of [-1, 1]) for (const sv of [-1, 1]) {
          const p = BABYLON.Vector3.Project(
            new BABYLON.Vector3(
              c.x + right.x * su * hw + up.x * sv * hh,
              c.y + right.y * su * hw + up.y * sv * hh,
              c.z + right.z * su * hw + up.z * sv * hh),
            BABYLON.Matrix.Identity(), tm, vp);
          xs.push(p.x); ys.push(p.y);
        }
        const x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs);
        const y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
        if (!isFinite(x0) || !isFinite(y0)) return null;
        return { x: x0 / cw, y: y0 / chh, w: (x1 - x0) / cw, h: (y1 - y0) / chh };
      } catch (e) { return null; }
    }

    // ---- 統合 API ----
    async setState(state, cosmetics, atlasMap, petDefs) {
      await this.init();
      this.state = state;
      this.mat.diffuseTexture = this.compositeTexture(state, atlasMap);
      // 全スロットのアタッチメント (hat/back/hands に加え head/body/legs/shoes の
      // GLBオーバーレイ型コスメ (スノーマンやセット衣装等) にも対応)。
      // スロット単位でレースガード付き更新するため、連続 setState が交差しても
      // ゴースト (旧装備が残る) は発生しない (本家と同一方式)。
      for (const slot of ATTACH_SLOTS) {
        this.updateAttachments(slot, state[slot] || slot + '_none', cosmetics);
      }
      this.setCape(state.cape);
      this.setPet(state.pet || 'pet_none', petDefs);
      this.setAura(state.aura || 'aura_none');
      // ---- カメラ rise (本家 iU カメラコントローラと同一式) ----
      try {
        let worn = 0;
        for (const slot of ['hat', 'head', 'back']) {
          const m = (window.WORN_HEIGHTS || {})[slot] || {};
          const h = m[state[slot]] || 0;
          if (h > worn) worn = h;
        }
        this._rise = Math.max(0, worn / 64 + 0.1 - RISE_CUTOFF);
        this.setOrbit(this._turnYaw);
      } catch (e) { console.warn('[char3d] camera rise fail', e); }

      // ネームタグ
      try {
        await this.setNametag(
          state.nametag !== undefined ? state.nametag : 'UnrulyPenguin77',
          state.nameColour || '#dff8ff',
          state.nametagOpts || null
        );
      } catch (e) { console.warn('[char3d] nametag fail', e); }
    }

    snapshot() {
      this.scene.render();
      return this.canvas.toDataURL('image/png');
    }
  }

  function tileRect(atlasMap, name) {
    const e = atlasMap[name];
    if (!e) return null;
    const idx = e.atlasIdx;
    return { col: idx % COLS, row: Math.floor(idx / COLS) };
  }

  window.BloxdCharPreview = CharPreview;
  // app.js 側の UI から参照する定義 (ランク編集パネル用)
  window.BloxdCharPreview.NT_RANKS = NT_RANKS;
  window.BloxdCharPreview.RANK_ICONS = RANK_ICONS;
  window.BloxdCharPreview.HYPER = HYPER;
})();
