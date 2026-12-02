// 3D character preview - bloxd.io game-exact renderer (Babylon.js)
// 游戏同一仕様: Babylon.js + Player_Reconstructed.glb(生UV) + Player_Atlas(64pxタイル)
//   カメラ yaw 0.61π / pitch π/2.05 / radius 30 / scale 8.33
//   hemiライト (-0.1,1,-0.3) diffuse(1,1,1) specular(1,1,1) ground(0.5)
//   各パーツ=スロットタイルの重ね合わせ合成テクスチャ (ゲームの7層ミックスと同一)
import * as BABYLON from './assets/3d/babylon.module.js';

const GLB = 'assets/3d/Player_Reconstructed.e6c661d420c9b3c44d7e.glb';
const ATLAS = 'assets/3d/Player_Atlas.cc2db4f4314c772db971.png';
const SCALE = 8.33;

// atlas_entries.json: cosmetic name -> [flatIdx, col, row]
export async function initStage(container, atlasEntries, pfpUrl, onError) {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none';
  container.appendChild(canvas);

  const engine = new BABYLON.Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, true);
  const scene = new BABYLON.Scene(engine);
  scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);

  const camera = new BABYLON.ArcRotateCamera('BZ', 0.61 * Math.PI + Math.PI, Math.PI / 2.05, 30, new BABYLON.Vector3(0, 0, 0), scene);
  camera.attachControl(canvas, true);
  camera.panningSensibility = 0;
  camera.lowerRadiusLimit = 15; camera.upperRadiusLimit = 60;

  const hemi = new BABYLON.HemisphericLight('light', new BABYLON.Vector3(-0.1, 1, -0.3), scene);
  hemi.diffuse = new BABYLON.Color3(1, 1, 1);
  hemi.specular = new BABYLON.Color3(1, 1, 1);
  hemi.groundColor = new BABYLON.Color3(0.5, 0.5, 0.5);

  const res = await BABYLON.SceneLoader.ImportMeshAsync('', '', GLB, scene);
  const root = res.meshes[0];
  const nodes = res.meshes.filter(m => m.name && !m.name.includes('|Armour'));
  for (const m of scene.meshes) if (m.name && m.name.includes('|Armour')) m.setEnabled(false);

  const img = await new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = ATLAS; });



  // state: {skin, head, eyebrows, eyes, body, legs, shoes, hat} cosmetic names
  const tileOf = (name) => { const e = atlasEntries[name]; return e ? e[0] : 0; };
  const MESH_STACKS = {
    'BodyMesh': ['skin', 'body'],
    'HeadMesh': ['skin', 'head', 'eyes', 'eyebrows', 'hat'],
    'ArmLeftMesh': ['skin'], 'ArmRightMesh': ['skin'],
    'LegLeftMesh': ['skin', 'legs', 'shoes'], 'LegRightMesh': ['skin', 'legs', 'shoes'],
  };
  const texCache = {};
  function compositeTex(state, slots) {
    const key = slots.map(x => state[x] || (x + '_none')).join('|');
    if (texCache[key]) return texCache[key];
    const tex = new BABYLON.DynamicTexture('t_' + key.replace(/[^a-z0-9]/gi, '_'), { width: 64, height: 64 }, scene, false);
    const cx = tex.getContext();
    cx.imageSmoothingEnabled = false;
    for (const slotName of slots) {
      const idx = tileOf(state[slotName] || (slotName + '_none'));
      if (!idx) continue;
      const col = idx % 32, row = Math.floor(idx / 32);
      cx.drawImage(img, col * 64, row * 64, 64, 64, 0, 0, 64, 64);
    }
    tex.update(false);
    tex.hasAlpha = true;
    texCache[key] = tex;
    return tex;
  }

  const mats = {};
  for (const mesh of nodes) {
    const mat = new BABYLON.StandardMaterial('m_' + mesh.name, scene);
    mat.specularColor = new BABYLON.Color3(0, 0, 0);
    mat.ambientColor = new BABYLON.Color3(1, 1, 1);
    mat.useAlphaFromDiffuseTexture = true;
    mat.backFaceCulling = false;
    mesh.material = mat;
    mats[mesh.name] = mat;
  }

  root.scaling.set(SCALE, SCALE, SCALE);
  root.position.set(0, -SCALE, 0);

  function paintAtlas(state) {
    for (const mesh of nodes) {
      const slots = MESH_STACKS[mesh.name];
      if (!slots) continue;
      mesh.material.diffuseTexture = compositeTex(state, slots);
      mesh.material.diffuseColor = new BABYLON.Color3(1, 1, 1);
    }
    scene.render();
  }

  engine.runRenderLoop(() => scene.render());

  return {
    frame() { scene.render(); },
    paintAtlas,
    snapshot() { scene.render(); return canvas.toDataURL('image/png'); },
    dispose() { engine.stopRenderLoop(); scene.dispose(); engine.dispose(); canvas.remove(); },
    camera,
    engine, scene,
  };
}
