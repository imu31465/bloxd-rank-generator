// char3d.js — bloxd.io 本家ストアプレビュー完全再現レンダラー
// 仕様 (本家 rnibpp.184 / 153 / 303 / 267 / 2516 チャンクから抽出 — そのまま実装):
//   Engine: Babylon.js, antialias, preserveDrawingBuffer, transparent clear color
//   Camera: ArcRotateCamera (showcase framing yaw=0.61π, pitch=π/2.05, radius=33, target=(0,1.9,0))
//           ドラッグ回転は本家同様ラッパー要素の pointer イベントで yaw のみ回転
//           (本家は attachControl を使わず canvas は pointer-events:none)
//   Model:  Player GLB, scale 8.33, root position y=-8.33
//   Rise:   本家 iU カメラコントローラの式 (装備高/64 + 0.1 - 2.15)
//           radius += riseWorld / (q(fov/2)-q(-fov/2)), target.y -= dR*q(-fov/2)
//   Cape:   本家式 (最初の非退化メッシュ, scaling*0.12, BodyMesh へ,
//           y=((24-maxY+minY)/2-1/32)/8.33+(maxY/8.33)(1-cos(π/18)), z=-1/8.33-(maxY/8.33)sin(π/18), rot.x=π/18)
//   Pet:    本家式 (階層保持, scene ルート, pos=[fx,fy+bob-1,fz]*8.33, scale=0.45*8.33, fly クリップ再生)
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

  // ---- 本家ネームタグ定数 (モジュール 38686) ----
  const NT = {
    FONT_SIZE: 47,
    H_PADDING: 30,
    V_PADDING: 22,
    SHADOW: 2,
    PLANE_RATIO: 0.2 / 64,
    RANK_ICON_H: 41,          // 通常ランクのアイコン高
    BG: '#22283b'
  };
  // ---- HyperRank バッジ (本家モジュール 2516) ----
  const HYPER = {
    vb: { x: -40, width: 1570, height: 1886 },
    bolt: 'M884 71C950 10 1065 90 1030 190L800 838H1228C1290 838 1321 890 1321 943C1321 975 1310 1003 1288 1024L440 1814C400 1852 340 1850 310 1810C285 1775 280 1730 290 1696L521 1049H92C40 1049 0 1002 0 943C0 912 12 883 33 863Z',
    spark: 'M1297 258C1320 258 1340 272 1345 298L1354 350C1358 372 1373 387 1395 391L1447 399C1473 404 1487 424 1487 448C1487 472 1473 492 1447 497L1395 505C1373 509 1358 524 1354 546L1345 598C1340 624 1320 638 1297 638C1274 638 1254 624 1249 598L1240 546C1236 524 1221 509 1199 505L1147 497C1121 492 1106 472 1106 448C1106 424 1121 404 1147 399L1199 391C1221 387 1236 372 1240 350L1249 298C1254 272 1274 258 1297 258Z',
    iconH: 50,                              // バッジ内アイコン高
    top: '#62a8ff', bottom: '#3550e6',
    edgeLight: '#a8d0ff', edgeDark: '#2a2fae', edgeW: 4,
    icon: '#ffffff', iconShadow: '#1d2386'
  };
  HYPER.iconW = HYPER.iconH * (HYPER.vb.width / HYPER.vb.height);   // ≈41.62 (= 本家 DU.b)
  HYPER.badgeW = HYPER.iconW + NT.H_PADDING;                        // ≈71.62 (バッジ幅)

  // ---- ネームタグフォント (本家は 'Jetbrains Mono' 家族名でロード) ----
  let _jbFontPromise = null;
  function ensureNametagFont() {
    if (_jbFontPromise) return _jbFontPromise;
    _jbFontPromise = new Promise((res) => {
      const done = () => res();
      if (document.fonts && document.fonts.check('47px "Jetbrains Mono"')) return done();
      const f = new FontFace('Jetbrains Mono', 'url(static/media/JetBrainsMonoNL-ExtraBold-latin.68689f5c710b4650e4b8.woff2)', { weight: '800' });
      f.load().then((ff) => { document.fonts.add(ff); done(); }).catch(done);
      // 安全弁: フォールバックと共に続行
      setTimeout(done, 3000);
    });
    return _jbFontPromise;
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
      this.attachmentCache = new Map();
      this.attached = [];
      this._readyPromise = null;
      this._turnYaw = 0;
      this._rise = 0;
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

      // 本家マテリアル (StandardMaterial, specular 0, 裏面カリング)
      this.mat = new BABYLON.StandardMaterial('playerMat', scene);
      this.mat.specularColor = new BABYLON.Color3(0, 0, 0);
      this.mat.diffuseColor = new BABYLON.Color3(1, 1, 1);
      this.mat.ambientColor = new BABYLON.Color3(1, 1, 1);
      this.mat.backFaceCulling = true;
      this.mat.useAlphaFromDiffuseTexture = true;
      this.mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATESTANDBLEND_MODE;
      this.mat.alphaCutOff = 0.05;
      for (const m of this.bodyMeshes) m.material = this.mat;

      this.capeMesh = null;
      this.petRoot = null;

      this._wireDrag(canvas);

      this.engine.runRenderLoop(() => {
        try { this._animTick(); } catch (e) { /* アニメ不良でシーン全体が止まらないように */ }
        scene.render();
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

    clearAttachments() {
      const meshes = new Set();
      const roots = new Set();
      for (const a of this.attached) {
        for (const m of a.meshes) if (m.name !== '__root__') meshes.add(m);
        roots.add(a.root);
      }
      for (const m of meshes) { if (!m.isDisposed()) m.dispose(); }
      for (const r of roots) { if (!r.isDisposed()) r.dispose(false, false); }
      this.attached = [];
      this.attachmentCache.clear();
    }

    async loadAttachment(modelGlb, textureName, overlayColour) {
      const key = modelGlb + '|' + (textureName || '') + '|' + ((overlayColour || []).join(','));
      if (this.attachmentCache.has(key)) return this.attachmentCache.get(key);
      const p = (async () => {
        const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/' + modelGlb + '.glb', this.scene);
        const root = new BABYLON.TransformNode('att|' + modelGlb, this.scene);
        const importedRoot = res.meshes[0];
        if (importedRoot) importedRoot.parent = root;
        for (const m of res.meshes) m.isPickable = false;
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
          mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATESTANDBLEND_MODE;
          mat.alphaCutOff = 0.05;
        } else if (overlayColour) {
          mat.diffuseColor = new BABYLON.Color3(overlayColour[0] / 255, overlayColour[1] / 255, overlayColour[2] / 255);
        }
        for (const m of res.meshes) {
          if (m !== importedRoot && m.getVerticesData('uv')) m.material = mat;
        }
        root.setEnabled(false);
        return { root, meshes: res.meshes, nodes: res.transformNodes };
      })();
      this.attachmentCache.set(key, p);
      return p;
    }

    async _tintedTexture(texName, overlayColour) {
      const key = 'tex|' + texName + '|' + ((overlayColour || []).join(','));
      if (!this._texCache) this._texCache = {};
      if (this._texCache[key]) return this._texCache[key];
      const img = await this._loadImage('assets/textures/' + texName + '.png');
      let src = img;
      if (overlayColour) {
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        const cx = c.getContext('2d');
        cx.drawImage(img, 0, 0);
        cx.globalCompositeOperation = 'multiply';
        cx.fillStyle = 'rgb(' + overlayColour.join(',') + ')';
        cx.fillRect(0, 0, c.width, c.height);
        cx.globalCompositeOperation = 'destination-in';
        cx.drawImage(img, 0, 0);
        src = c;
      }
      const t = new BABYLON.Texture('assets/textures/' + texName + '.png', this.scene, false, false, BABYLON.Texture.NEAREST_NEAREST_MIPLINEAR);
      if (src !== img) {
        const dt = new BABYLON.DynamicTexture('tint|' + key, { width: img.width, height: img.height }, this.scene, false);
        const dc = dt.getContext();
        dc.imageSmoothingEnabled = false;
        dc.drawImage(src, 0, 0);
        dt.update(false);
        dt.hasAlpha = true;
        dt.updateSamplingMode(BABYLON.Texture.NEAREST_NEAREST_MIPLINEAR);
        this._texCache[key] = dt;
        return dt;
      }
      t.hasAlpha = true;
      this._texCache[key] = t;
      return t;
    }

    // 本家 attachTransformNode と同様: プレイヤー側ノードへ local transform を保持して装着。
    // 索引はプレイヤーインポート時のもの (_playerNodes/_playerMeshes) を使用する。
    attachNode(att, modelNodeName, destNodeName) {
      const target = this._playerNodes[destNodeName] || this._playerMeshes[destNodeName];
      if (!target || target.isDisposed()) { console.warn('[char3d] destNode missing:', destNodeName); return; }
      const node = (att.nodes || []).find(n => n.name === modelNodeName) || att.meshes.find(m => m.name === modelNodeName);
      if (!node) { console.warn('[char3d] modelNode missing:', modelNodeName); return; }
      // 安全弁: 自分自身 / 自分の子孫への親付けは親子ループになるので拒否
      let a = target;
      while (a) {
        if (a === node) { console.warn('[char3d] cyclic attach rejected:', modelNodeName, '->', destNodeName); return; }
        a = a.parent;
      }
      node.parent = target;
      if (!this.attached.includes(att)) this.attached.push(att);
    }

    // ---- ケープ (本家モジュール 41039/44542 の式をそのまま実装) ----
    async setCape(capeName) {
      if (this.capeMesh) { this.capeMesh.dispose(); this.capeMesh = null; }
      if (!capeName || capeName === 'cape_none') return;
      const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/cape_cuboid_18_12.glb', this.scene);
      // 最初の非退化 AABB メッシュを選び 'Cape' として装着
      let mesh = null;
      for (const m of res.meshes) {
        if (m === res.meshes[0] && !m.getBoundingInfo) continue;
        try {
          const bb = m.getBoundingInfo().boundingBox;
          if (BABYLON.Vector3.DistanceSquared(bb.minimum, bb.maximum) > 0) { mesh = m; break; }
        } catch (e) { /* skip */ }
      }
      if (!mesh) { console.warn('[char3d] cape mesh not found'); return; }
      mesh.name = 'Cape';
      mesh.scaling.scaleInPlace(0.12);
      mesh.isPickable = false;
      const bodyMesh = this._playerMeshes['BodyMesh'] || this._playerNodes['BodyMesh'];
      if (!bodyMesh) { console.warn('[char3d] BodyMesh missing'); return; }
      mesh.parent = bodyMesh;

      const tex = await this._tintedTexture('capeTextures/cape_' + capeName.replace(/^cape_/, ''), null);
      const mat = new BABYLON.StandardMaterial('capeMaterial', this.scene);
      mat.diffuseColor = new BABYLON.Color3(0.43, 0.43, 0.43);
      mat.ambientColor = new BABYLON.Color3(1.75, 1.75, 1.75);
      mat.specularColor = new BABYLON.Color3(0, 0, 0);
      mat.emissiveColor = new BABYLON.Color3(0, 0, 0);
      mat.diffuseTexture = tex;
      mat.backFaceCulling = false;
      mesh.material = mat;

      // 本家の位置決め (ko.position.y/z 計算)
      mesh.computeWorldMatrix(true);
      const bb = mesh.getBoundingInfo().boundingBox;
      const maxY = bb.maximum.y, minY = bb.minimum.y;
      const ang = Math.PI / 18;
      const cosA = Math.cos(ang), sinA = Math.sin(ang);
      mesh.rotationQuaternion = null;
      mesh.rotation.x = ang;
      const local = (v) => v / SCALE;
      mesh.position.y = local((24 - maxY + minY) / 2 - 1 / 32) + local(maxY) * (1 - cosA);
      mesh.position.z = local(-1) - local(maxY) * sinA;
      this.capeMesh = mesh;
    }

    // ---- ペット (本家 HU クラス writePose と同一) ----
    async setPet(petName, petDefs) {
      if (this.petRoot) { this.petRoot.dispose(false, false); this.petRoot = null; }
      this.petClip = null; this._petNodes = null;
      const def = petDefs && petDefs[petName];
      if (!def) return;
      const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/' + def.model + '.glb', this.scene);
      const root = new BABYLON.TransformNode('pet|' + def.model, this.scene);
      // ★ 階層を保ったまま GLB ルートのみを親替え (フラット化すると中間ノードの
      //   transform が失われてペットが崩れる)
      const importedRoot = res.meshes[0];
      if (importedRoot) importedRoot.parent = root;
      for (const m of res.meshes) m.isPickable = false;
      const tex = await this._tintedTexture(def.model, null).catch(() => null);
      const mat = new BABYLON.StandardMaterial('petMat', this.scene);
      mat.specularColor = new BABYLON.Color3(0, 0, 0);
      mat.ambientColor = new BABYLON.Color3(1, 1, 1);
      mat.diffuseColor = new BABYLON.Color3(1, 1, 1);
      // 本家は backFaceCulling 時に sideOrientation を反転しているため、
      // こちらは両面描画で同等の見た目にする
      mat.backFaceCulling = false;
      if (tex) {
        mat.diffuseTexture = tex;
        mat.useAlphaFromDiffuseTexture = true;
        mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATESTANDBLEND_MODE;
        mat.alphaCutOff = 0.05;
      }
      for (const m of res.meshes) {
        if (m !== importedRoot && m.getVerticesData('uv')) m.material = mat;
      }
      const sc = (def.scale || 0.45) * SCALE;
      root.scaling.set(sc, sc, sc);
      const off = def.followOffset || [0.9, 1.7, -0.2];
      root.position.set(off[0] * SCALE, (off[1] - 1) * SCALE, off[2] * SCALE);
      root.rotation.y = def.yawOffset || 0;
      this.petRoot = root;
      this.petDef = def;
      // アニメーション (fly クリップ) のためのボーン索引
      const clips = (window.PET_ANIMS || {});
      const flyName = (def.clips && def.clips.fly) || ('animation.cosmetic.' + def.model + '_fly');
      this.petClip = clips[flyName] || null;
      if (this.petClip) {
        this._petNodes = {};
        for (const n of res.transformNodes) if (n.name) this._petNodes[n.name] = n;
        this._petRest = {};
        for (const b of Object.keys(this.petClip.bones)) {
          const n = this._petNodes[b];
          if (n) this._petRest[b] = { p: n.position.clone(), r: n.rotation.clone() };
        }
      }
    }

    _animTick() {
      const t = performance.now() / 1000;
      // ペット: 本家 writePose (bob + fly クリップ)
      if (this.petRoot && this.petDef) {
        const cfg = this.petDef;
        const bob = (cfg.bobAmplitude || 0) * Math.sin(2 * Math.PI * (cfg.bobHz || 0) * t);
        const off = cfg.followOffset || [0.9, 1.7, -0.2];
        this.petRoot.position.set(off[0] * SCALE, (off[1] + bob - 1) * SCALE, off[2] * SCALE);
        if (this.petClip) this._applyPetClip(t);
      }
      // ネームタグ: カメラに応じて毎フレーム更新 (本家は render loop 内で update)
      if (this.nametagPlane && this._ntW) this._updateNametagPlane();
    }

    _applyPetClip(t) {
      const clip = this.petClip;
      const len = clip.animation_length || 2;
      const tt = ((t % len) + len) % len;
      const rad = (d) => d * Math.PI / 180;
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
          node.position.set(rest.p.x + v[0], rest.p.y + v[1], rest.p.z + v[2]);
        }
      }
    }

    // ---- ネームタグ (本家 38696 buildNameTag + XU クラスと同一構成) ----
    async setNametag(name, colour) {
      await ensureNametagFont();
      this._ntSpec = { name: String(name || ''), colour: colour || '#dff8ff' };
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
      // ---- 本家レイアウト: parts = [rank(hyper), text(name)] ----
      const name = (this._ntSpec && this._ntSpec.name) || 'Player';
      const colour = (this._ntSpec && this._ntSpec.colour) || '#dff8ff';
      const font = 'bolder ' + NT.FONT_SIZE + "px 'Jetbrains Mono'";
      const meas = document.createElement('canvas').getContext('2d');
      meas.font = font;
      const textW = meas.measureText(name).width;
      const gap = 0.5 * NT.H_PADDING;                     // rank→text 間 15px
      const rowH = NT.FONT_SIZE + NT.V_PADDING;           // 69
      const leading = 0, trailing = gap;                  // 先頭 rank の前 0 / 末尾 text の後 15
      const contentW = HYPER.badgeW + gap + textW + trailing;
      const canvasW = contentW, canvasH = rowH;

      const c = document.createElement('canvas');
      c.width = Math.ceil(2 * canvasW); c.height = Math.ceil(2 * canvasH);
      const cx = c.getContext('2d');
      cx.scale(2, 2);

      // 背景ボックス: 本家は fillRect(-15, 0, contentW+30, 69) → 可視域で全面を覆う
      cx.fillStyle = NT.BG;
      cx.fillRect(0, 0, canvasW, canvasH);

      // HyperRank バッジ (本家モジュール 2516 mU): グラデ + 上下エッジ + 稲妻×スパークル
      const bx = leading, by = 0, bw = HYPER.badgeW, bh = rowH;
      const grad = cx.createLinearGradient(0, by, 0, by + bh);
      grad.addColorStop(0, HYPER.top);
      grad.addColorStop(1, HYPER.bottom);
      cx.fillStyle = grad;
      cx.fillRect(bx, by, bw, bh);
      cx.fillStyle = HYPER.edgeLight;
      cx.fillRect(bx, by, bw, HYPER.edgeW);
      cx.fillStyle = HYPER.edgeDark;
      cx.fillRect(bx, by + bh - HYPER.edgeW, bw, HYPER.edgeW);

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

      // 名前 (bolder 47px JetBrains Mono, 影 黒 4方向 + 本体)
      const tx = leading + HYPER.badgeW + gap;
      const ty = rowH - NT.V_PADDING + 5;                 // 本家: y + 69 - 22 + 5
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

    // ---- 統合 API ----
    async setState(state, cosmetics, atlasMap, petDefs) {
      await this.init();
      this.state = state;
      this.mat.diffuseTexture = this.compositeTexture(state, atlasMap);
      this.clearAttachments();
      // 全スロットのアタッチメント (hat/back/hands に加え head/body/legs/shoes の
      // GLBオーバーレイ型コスメ (スノーマンやセット衣装等) にも対応)
      for (const slot of ['hat', 'back', 'hands', 'head', 'body', 'legs', 'shoes']) {
        const name = state[slot] || slot + '_none';
        const def = cosmetics[slot] && cosmetics[slot][name];
        if (!def || !def.attachments) continue;
        for (const a of def.attachments) {
          try {
            const att = await this.loadAttachment(a.modelGlb, a.texture, a.overlayColour);
            this.attachNode(att, a.modelNode, a.destNode);
          } catch (e) { console.warn('[char3d] attach fail', slot, name, e); }
        }
      }
      try { await this.setCape(state.cape); } catch (e) { console.warn('[char3d] cape fail', e); }
      try { await this.setPet(state.pet, petDefs); } catch (e) { console.warn('[char3d] pet fail', e); }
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
          state.nameColour || '#dff8ff'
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
})();
