// char3d.js — bloxd.io 本家ストアプレビュー完全再現レンダラー
// 仕様 (本家 rnibpp.184 / 153 チャンクから抽出):
//   Engine: Babylon.js, antialias, preserveDrawingBuffer, transparent clear color
//   Camera: ArcRotateCamera yaw=0.61π, pitch=π/2.05, radius=33, target=[0,3.9,0]
//   Model:  Player_Model.glb (Dracoを事前復号), scale 8.33, root position y=-8.33
//   Light:  HemisphericLight dir(-0.1,1,-0.3), diffuse(1,1,1), specular(1,1,1), ground(0.5)
//   Scene ambientColor = (1,1,1)
//   スキン: Player_Atlas.png (2048x2048 / 64pxタイル 32x32) をスロット順にアルファ合成した
//          1枚のテクスチャをモデル全体に適用 (本家シェーダーと同一結果)
//   アタッチメント (帽子/背中/コスメGLB/ケープ/ペット): cosmetics.json 定義に従ってモデルを装着
/* global BABYLON */
(function () {
  'use strict';

  const SCALE = 8.33;
  const TILE = 64; // atlas tile px
  const COLS = 32; // atlas columns

  // 本家シェーダー (LifeformMaterial) と同一の合成順: レイヤー1=head...7=skin、下から skin→eyes→eyebrows→legs→shoes→body→head の重ね描き
  const TILE_SLOTS = ['skin', 'eyes', 'eyebrows', 'legs', 'shoes', 'body', 'head'];

  function tileRect(atlasMap, name) {
    const e = atlasMap[name];
    if (!e) return null;
    const idx = e.atlasIdx;
    return { col: idx % COLS, row: Math.floor(idx / COLS) };
  }

  // ---- ネームタグ (本家仕様: rnibpp.main の HyperRank ロゴ + ネームタグ描画コードから) ----
  // ランク: hyper = { icon: hyper-rank-logo(稲妻), mainRGB: #4f94f1, nameTag: { iconShadowRGB: #222a9f } }
  // 背景 #22283b / フォント JetBrains Mono ExtraBold 47px / 影: 黒を4方向に±2 / 名前色: nameColour
  const HYPER_BOLT = 'M884 71C950 10 1065 90 1030 190L800 838H1228C1290 838 1321 890 1321 943C1321 975 1310 1003 1288 1024L440 1814C400 1852 340 1850 310 1810C285 1775 280 1730 290 1696L521 1049H92C40 1049 0 1002 0 943C0 912 12 883 33 863Z';
  const BOLT_VB = { x: 0, y: 0, w: 1321, h: 1886 };
  const NAME_TAG_BG = '#22283b';
  const NAME_TAG_COLours = {}; // (palette handled by caller)
  let _jbFontPromise = null;
  function ensureNametagFont() {
    if (_jbFontPromise) return _jbFontPromise;
    _jbFontPromise = new Promise((res) => {
      if (document.fonts && document.fonts.check('31px "JetBrainsMonoNL-ExtraBold-latin"')) return res();
      const tryLoad = (url, fb) => {
        const f = new FontFace('JetBrains Mono XBold', 'url(' + url + ')', { weight: '800' });
        f.load().then((ff) => { document.fonts.add(ff); res(); }).catch(() => { fb && fb(); });
      };
      // ビルド内の本家フォント (HAR抽出)
      tryLoad('static/media/JetBrainsMonoNL-ExtraBold-latin.68689f5c710b4650e4b8.woff2');
    });
    return _jbFontPromise;
  }

  class CharPreview {
    constructor(canvas, opts) {
      this.canvas = canvas;
      this.opts = opts || {};
      this.attachmentCache = new Map();
      this.attached = [];
      this._readyPromise = null;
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

      // 本家ストア (HyperRankStageShowcase): showcase フレーミング yaw=0.61π pitch=π/2.05 radius=33 target=(0,1.9,0)
      // + 装備高さに応じる rise (setState で調整)
      const cam = (this.camera = new BABYLON.ArcRotateCamera('mw', 0.61 * Math.PI, Math.PI / 2.05, 33, new BABYLON.Vector3(0, 1.9, 0), scene));
      cam.attachControl(canvas, true);
      cam.panningSensibility = 0;
      cam.lowerRadiusLimit = 18;
      cam.upperRadiusLimit = 60;
      cam.wheelDeltaPercentage = 0.01;

      const hemi = new BABYLON.HemisphericLight('light', new BABYLON.Vector3(-0.1, 1, -0.3), scene);
      hemi.diffuse = new BABYLON.Color3(1, 1, 1);
      hemi.specular = new BABYLON.Color3(1, 1, 1);
      hemi.groundColor = new BABYLON.Color3(0.5, 0.5, 0.5);

      // アトラス画像
      this.atlasImg = await this._loadImage(this.opts.atlasUrl || 'assets/atlas.png');

      // プレイヤーモデル (事前復号済み GLB)
      const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', this.opts.modelUrl || 'assets/player.glb', scene);
      this.root = res.meshes[0];
      const allMeshes = this.root.getChildMeshes();
      this.bodyMeshes = [];
      for (const m of allMeshes) {
        if (/\|Armour/.test(m.name)) { m.setEnabled(false); continue; }
        this.bodyMeshes.push(m);
      }
      // ルート TransformNode (名前 'Root')
      for (const n of res.transformNodes) {
        if (n.name === 'Root') this.rootNode = n;
      }
      this.rootNode.scaling.set(SCALE, SCALE, SCALE);
      this.rootNode.position.set(0, -SCALE, 0);

      // 本家マテリアル (StandardMaterial, specular 0, 二面描画)
      this.mat = new BABYLON.StandardMaterial('playerMat', scene);
      this.mat.specularColor = new BABYLON.Color3(0, 0, 0);
      this.mat.diffuseColor = new BABYLON.Color3(1, 1, 1);
      this.mat.ambientColor = new BABYLON.Color3(1, 1, 1);
      this.mat.backFaceCulling = true; // 本家同様: 裏面をカリング (ドロドロの裏面フィラー三角形を除去)
      this.mat.useAlphaFromDiffuseTexture = true;
      this.mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATESTANDBLEND_MODE;
      this.mat.alphaCutOff = 0.05;
      for (const m of this.bodyMeshes) m.material = this.mat;

      this.capeMesh = null;
      this.petRoot = null;

      this.engine.runRenderLoop(() => {
        this._animTick();
        scene.render();
      });
      window.addEventListener('resize', () => this.engine.resize());
      this.ready = true;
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
    // 本家仕様: UV v=0 = タイル上端 (invertY=false 相当) → DynamicTexture へは縦反転して描画
    compositeTexture(state, atlasMap) {
      const c = document.createElement('canvas');
      c.width = TILE; c.height = TILE;
      const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = false;
      for (const slot of TILE_SLOTS) {
        let name = state[slot] || slot + '_none';
        let r = tileRect(atlasMap, name);
        if (!r) {
          // 本家と同様に _none タイルへフォールバック (アタッチメント専用コスメ等)
          r = tileRect(atlasMap, slot + '_none');
        }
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

    _reindexNodes() {
      // プレイヤーモデル階層のみ検索 (アタッチメント自身のノードを誤採用しない)
      this._nodeIndex = {};
      this._meshIndex = {};
      const walk = (n) => {
        for (const c of n.getChildren()) {
          if (c.name) {
            if (c.getClassName && c.getClassName() === 'TransformNode') this._nodeIndex[c.name] = c;
            else this._meshIndex[c.name] = c;
          }
          walk(c);
        }
      };
      if (this.rootNode) walk(this.rootNode);
    }

    clearAttachments() {
      // 装着済みメッシュ (player 側へ親替え済みで root 破棄では消えない) を確実に破棄
      const meshes = new Set();
      const roots = new Set();
      for (const a of this.attached) {
        for (const m of a.meshes) if (m.name !== '__root__') meshes.add(m);
        roots.add(a.root);
      }
      for (const m of meshes) { if (!m.isDisposed()) m.dispose(); }
      for (const r of roots) { if (!r.isDisposed()) r.dispose(false, false); }
      this.attached = [];
      this.attachmentCache.clear(); // 破棄済みアタッチメントの再利用を防止
    }

    async loadAttachment(modelGlb, textureName, overlayColour) {
      const key = modelGlb + '|' + (textureName || '') + '|' + ((overlayColour || []).join(','));
      if (this.attachmentCache.has(key)) return this.attachmentCache.get(key);
      const p = (async () => {
        const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/' + modelGlb + '.glb', this.scene);
        // 本家の内部階層 (Head/TorsoNode 等) を温存したまま管理ルートに格納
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
          if (m !== importedRoot) m.material = mat;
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
        // 着色済みCanvasから DynamicTexture を作る (本家同様 v=0=上端 → 縦反転)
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

    // 本家 attachTransformNode: destNode の下に local transform を保って装着
    // (アタッチメントの GLB はプレイヤーと同じ blockbench 座標系で作られており、
    //  modelNode の local transform がそのまま正しい位置になる)
    attachNode(att, modelNodeName, destNodeName) {
      this._reindexNodes();
      const target = this._nodeIndex[destNodeName] || this._meshIndex[destNodeName];
      if (!target) { console.warn('[char3d] destNode missing:', destNodeName); return; }
      const node = att.nodes.find(n => n.name === modelNodeName) || att.meshes.find(m => m.name === modelNodeName);
      if (!node) { console.warn('[char3d] modelNode missing:', modelNodeName); return; }
      // root は無効のまま: 装着した node (player 側へ親替え) のみ描画される
      node.parent = target; // local transform 保持で親変更
      this.attached.push(att);
    }

    async setCape(capeName) {
      if (this.capeMesh) { this.capeMesh.dispose(); this.capeMesh = null; }
      if (!capeName || capeName === 'cape_none') return;
      const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/cape_cuboid_18_12.glb', this.scene);
      const mesh = res.meshes[0];
      this._reindexNodes();
      const bodyMesh = this._meshIndex['BodyMesh'];
      if (bodyMesh) mesh.parent = bodyMesh;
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
      const maxY = bb.maximum.y - bb.minimum.y;
      const mnY = bb.minimum.y;
      const ang = Math.PI / 18;
      const cosA = Math.cos(ang), sinA = Math.sin(ang);
      mesh.rotationQuaternion = null;
      mesh.rotation.x = ang;
      const local = (v) => v / SCALE;
      mesh.position.y = local((24 - maxY * SCALE + mnY * SCALE) / 2 - 1 / 32) + local(maxY) * (1 - cosA);
      mesh.position.z = local(-1) - local(maxY) * sinA;
      this.capeMesh = mesh;
    }

    async setPet(petName, petDefs) {
      if (this.petRoot) { this.petRoot.dispose(false, false); this.petRoot = null; }
      const def = petDefs && petDefs[petName];
      if (!def) return;
      const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', 'assets/models/' + def.model + '.glb', this.scene);
      const root = new BABYLON.TransformNode('pet', this.scene);
      for (const m of res.meshes) { m.parent = root; m.isPickable = false; }
      const tex = await this._tintedTexture(def.model, null).catch(() => null);
      const mat = new BABYLON.StandardMaterial('petMat', this.scene);
      mat.specularColor = new BABYLON.Color3(0, 0, 0);
      mat.ambientColor = new BABYLON.Color3(1, 1, 1);
      mat.backFaceCulling = false;
      if (tex) { mat.diffuseTexture = tex; mat.useAlphaFromDiffuseTexture = true; mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATESTANDBLEND_MODE; mat.alphaCutOff = 0.05; }
      for (const m of res.meshes) m.material = mat;
      const sc = (def.scale || 0.45) * SCALE;
      root.scaling.set(sc, sc, sc);
      const off = def.followOffset || [0.9, 1.7, -0.2];
      root.position.set(off[0] * SCALE, (off[1] - 1) * SCALE, off[2] * SCALE);
      root.rotation.y = def.yawOffset || 0;
      this.petRoot = root;
      this.petDef = def;
    }

    _animTick() {
      if (this.petRoot && this.petDef) {
        const t = performance.now() / 1000;
        const bob = this.petDef.bobAmplitude * Math.sin(2 * Math.PI * this.petDef.bobHz * t);
        const off = this.petDef.followOffset || [0.9, 1.7, -0.2];
        this.petRoot.position.y = (off[1] - 1 + bob) * SCALE;
      }
    }

    // ---- ネームタグ (本家ストア表示と同一構成: [HyperRankバッジ][名前]) ----
    async setNametag(name, colour) {
      await ensureNametagFont();
      this._nametagSpec = { name: String(name || ''), colour: colour || '#dff8ff' };
      const spec = this._nametagSpec;
      if (!this.nametagPlane) {
        const plane = BABYLON.MeshBuilder.CreatePlane('nametag', { size: 1 }, this.scene);
        const mat = new BABYLON.StandardMaterial('nametagMat', this.scene);
        mat.specularColor = new BABYLON.Color3(0, 0, 0);
        mat.diffuseColor = new BABYLON.Color3(1, 1, 1);
        mat.emissiveColor = new BABYLON.Color3(1, 1, 1);
        mat.emissiveTexture = mat.diffuseTexture; // テクスチャ発光で常に明るく (本家同様にライティング無視)
        mat.disableLighting = true;
        mat.backFaceCulling = false;
        mat.alphaCutOff = 0.05;
        mat.transparencyMode = BABYLON.Material.MATERIAL_ALPHATESTANDBLEND_MODE;
        plane.material = mat;
        plane.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
        plane.isPickable = false;
        plane.renderingGroupId = 1; // 常にキャラの手前に
        this.nametagPlane = plane;
        this.nametagMat = mat;
      }
      this._drawNametagTexture();
      this._placeNametag();
    }

    _drawNametagTexture() {
      // 本家計測値 (キャンバス485px基準): 枠高50 / バッジ50x42 / バッジ→名前13 / 右余白6 / 大文字高23
      const S = 4; // 高解像度化
      const FONT_PX = 31.5; // 大文字高23px相当
      const name = (this._nametagSpec && this._nametagSpec.name) || 'Player';
      const colour = (this._nametagSpec && this._nametagSpec.colour) || '#dff8ff';
      const font = '800 ' + FONT_PX + 'px "JetBrains Mono XBold", "JetBrains Mono", monospace';

      const meas = document.createElement('canvas').getContext('2d');
      meas.font = font;
      const textW = meas.measureText(name).width;

      const boxH = 50, badgeW = 50, badgeH = 42, gap = 13, padR = 6, padB = 2;
      const boxW = badgeW + gap + textW + padR;

      const c = document.createElement('canvas');
      c.width = Math.ceil(boxW * S); c.height = Math.ceil(boxH * S);
      const cx = c.getContext('2d');
      cx.scale(S, S);

      // 背景枠
      cx.fillStyle = NAME_TAG_BG;
      cx.fillRect(0, 0, boxW, boxH - padB);

      // HyperRank バッジ (mainRGB #4f94f1)
      cx.fillStyle = '#4f94f1';
      cx.fillRect(0, 0, badgeW, badgeH);

      // 稲妻アイコン (白 + 影 #222a9f) - 本家アイコンパスをバッジ内にフィット
      const bolt = new Path2D(HYPER_BOLT);
      const iconH = 33, iconW = iconH * (BOLT_VB.w / BOLT_VB.h);
      const iconX = (badgeW - iconW) / 2;
      const iconY = badgeH - iconH; // 本家同様バッジ下端に合わせる
      const k = iconH / BOLT_VB.h;
      const drawBolt = (dx, dy, fill) => {
        cx.save();
        cx.translate(iconX + dx, iconY + dy);
        cx.scale(k, k);
        cx.translate(-BOLT_VB.x, -BOLT_VB.y);
        cx.fillStyle = fill;
        cx.fill(bolt);
        cx.restore();
      };
      // 本家: 影を4方向オフセット描画してから本体 (TEXT_SHADOW_WIDTH=2)
      for (const dx of [-2, 2]) for (const dy of [-2, 2]) drawBolt(dx, dy, '#222a9f');
      drawBolt(0, 0, '#ffffff');

      // 名前 (影 黒 4方向 + 本体)
      const textY = (boxH - padB) / 2; // 枠中央
      cx.font = font;
      cx.textBaseline = 'middle';
      cx.textAlign = 'left';
      for (const dx of [-2, 2]) for (const dy of [-2, 2]) {
        cx.fillStyle = 'black';
        cx.fillText(name, badgeW + gap + dx, textY + dy);
      }
      cx.fillStyle = colour;
      cx.fillText(name, badgeW + gap, textY);

      if (this.nametagTex) this.nametagTex.dispose();
      const tex = new BABYLON.DynamicTexture('nametagTex', { width: c.width, height: c.height }, this.scene, true);
      const tctx = tex.getContext();
      tctx.drawImage(c, 0, 0);
      tex.update();
      tex.hasAlpha = true;
      this.nametagTex = tex;
      this.nametagMat.diffuseTexture = tex;
      this.nametagMat.emissiveTexture = tex;
      tex.updateSamplingMode(BABYLON.Texture.NEAREST_LINEAR);
      this._nametagBoxW = boxW; this._nametagBoxH = boxH;
    }

    _placeNametag() {
      const plane = this.nametagPlane;
      if (!plane) return;
      // キャラクタ全体 (本体+アタッチメント+帽子) のバウンディングボックス上端を求める
      this.rootNode.computeWorldMatrix(true);
      let top = -Infinity, minY = Infinity;
      const consider = (m) => {
        if (!m.isEnabled() || !m.getBoundingInfo) return;
        try {
          m.computeWorldMatrix(true);
          const bb = m.getBoundingInfo().boundingBox;
          if (bb.minimumWorld.y < minY) minY = bb.minimumWorld.y;
          if (bb.maximumWorld.y > top) top = bb.maximumWorld.y;
        } catch (e) { /* skip */ }
      };
      for (const m of this.bodyMeshes) consider(m);
      for (const att of this.attached) for (const m of att.meshes) { if (m.isEnabled()) consider(m); }
      if (!isFinite(top)) top = this.rootNode.position.y + 2;
      const charH = Math.max(0.1, top - (isFinite(minY) ? minY : this.rootNode.position.y));

      // ---- サイズ: 本家 fit 数式 (rnibpp.303/267 チャンク) ----
      //   VU = カメラ→ネームタグ中心距離 (モデル単位)
      //   表示幅(モデル単位) = 2*VU*tan(fov/2)*aspect
      //   MU = min(1.4, 0.9*表示幅 / (0.2/64 * レイアウト幅px))
      //   高さ(ワールド) = MU * 0.2/64 * 高さpx(69) * 8.33
      const anchor = new BABYLON.Vector3(0, top + charH * 0.11 + 1.2, 0);
      const dist = BABYLON.Vector3.Distance(this.camera.position, anchor) / SCALE;
      const aspect = this.engine.getRenderWidth() / Math.max(1, this.engine.getRenderHeight());
      const viewW = 2 * dist * Math.tan(this.camera.fov / 2) * aspect;
      const layoutW = this._nametagBoxW * (47 / 31.5); // レイアウトpx (フォント47px基準)
      const MU = Math.min(1.4, (0.9 * viewW) / ((0.2 / 64) * layoutW));
      const planeH = MU * (0.2 / 64) * 69 * SCALE;
      const planeW = planeH * (this._nametagBoxW / this._nametagBoxH);
      plane.scaling.set(planeW, planeH, 1);

      // ---- 位置: 本家計測 (頭上端 + わずかな隙間 + 高さの半分) ----
      const gap = charH * (3 / 596);
      plane.position.set(0, top + gap + planeH * 0.5, 0);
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
      // rise = max(0, 装備高/64 + 0.1 - 2.15)、装備高は hat/head/back スロットのマップ値
      // radius = 33 + rise*8.33/0.8477, target.y = 1.9 + rise*1.068 (本家計測較正)
      try {
        let worn = 0;
        for (const slot of ['hat', 'head', 'back']) {
          const m = (window.WORN_HEIGHTS || {})[slot] || {};
          const h = m[state[slot]] || 0;
          if (h > worn) worn = h;
        }
        const rise = Math.max(0, worn / 64 + 0.1 - 2.15);
        const wasRise = this._rise || 0;
        if (Math.abs(rise - wasRise) > 1e-4) {
          this._rise = rise;
          this.camera.radius = 33 + (rise * SCALE) / 0.8477;
          this.camera.target.y = 1.9 + rise * 1.068;
        }
      } catch (e) { console.warn('[char3d] camera rise fail', e); }

      // ネームタグ (名前・色は state.nametag / state.nameColour、未指定ならデフォルト)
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

  window.BloxdCharPreview = CharPreview;
})();
