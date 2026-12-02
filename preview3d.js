// 3D character preview for the Rank Generator.
// Loads the game's own Player_Reconstructed.glb and renders it with per-part canvas
// textures: the head's front shows the composed face portrait (pfp layers), the rest shows
// the skin/shirt tones sampled from the same portrait. The GLB itself is already a complete
// star-pose character (verified against the game's own stage framing).
// Draggable rotation + wheel zoom, like the game's turnable stage.
//
// Verified recipe (do not "simplify"):
//  - pivot group at char center + model.position.y = -center.y (BOTH required)
//  - no UV remap on non-head meshes (remap breaks three.js rendering of these meshes)
//  - head front-face mapped via its UV rect to the portrait texture
import * as THREE from './assets/3d/three.module.min.js';
import { GLTFLoader } from './assets/3d/GLTFLoader.js';

const MODEL_URL = 'assets/3d/Player_Reconstructed.e6c661d420c9b3c44d7e.glb';

export async function initStage(container, atlasEntries, pfpUrl, onError) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, container.clientWidth / container.clientHeight, .1, 50);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1.0));
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x99bbff, .5);
  rim.position.set(-2, 2, -3);
  scene.add(rim);

  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(MODEL_URL);
  const model = gltf.scene;

  const KIND_BY_NODE = {
    HeadMesh: 'head', BodyMesh: 'body', ArmLeftMesh: 'arms', ArmRightMesh: 'arms',
    LegLeftMesh: 'legs', LegRightMesh: 'legs'
  };
  const coreMeshes = [];
  const parts = [];
  model.traverse(o => {
    if (o.isMesh) {
      const kind = KIND_BY_NODE[o.name] || 'other';
      if (kind === 'other') { o.visible = false; return; } // armour shells off
      const canvas = document.createElement('canvas');
      canvas.width = 128; canvas.height = 128;
      const ctx = canvas.getContext('2d');
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.flipY = false;
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: .62, metalness: 0, side: THREE.FrontSide });
      o.material = mat;
      coreMeshes.push(o);
      parts.push({ mesh: o, kind, canvas, ctx, tex, origUV: Float32Array.from(o.geometry.getAttribute('uv').array) });
    }
  });
  // Stand the char up: the GLB stores limbs horizontally (star pose); rotate them down.
  model.traverse(o => {
    if (o.name === 'ArmLeftMesh') { o.rotation.z = -Math.PI / 2 + .18; o.position.y -= .45; }
    if (o.name === 'ArmRightMesh') { o.rotation.z = -Math.PI / 2 - .18; o.position.y -= .45; }
    if (o.name === 'LegLeftMesh' || o.name === 'LegRightMesh') { o.rotation.z = -Math.PI / 2; o.position.y += .25; }
  });
  model.updateMatrixWorld(true);
  const bbox = new THREE.Box3();
  coreMeshes.forEach(m => bbox.expandByObject(m));
  const size = bbox.getSize(new THREE.Vector3());
  const center = bbox.getCenter(new THREE.Vector3());
  const modelH = size.y;

  // Turntable pivot at the char's center (modelShift is REQUIRED — verified)
  const pivot = new THREE.Group();
  pivot.position.y = center.y;
  model.position.y = -center.y;
  pivot.add(model);
  scene.add(pivot);

  const imgCache = {};
  const loadImg = src => new Promise((res, rej) => {
    if (imgCache[src]) return res(imgCache[src]);
    const i = new Image();
    i.onload = () => { imgCache[src] = i; res(i); };
    i.onerror = () => rej(new Error('img ' + src));
    i.src = src;
  });


  function paintPartTexture(p, mode, faceCanvas, skinRGB, shirtRGB) {
    const ctx = p.ctx;
    ctx.clearRect(0, 0, 128, 128);
    if (mode === 'face') {
      ctx.fillStyle = `rgb(${skinRGB[0]},${skinRGB[1]},${skinRGB[2]})`;
      ctx.fillRect(0, 0, 128, 128);
      // portrait into the upper area (the remapped face subface)
      ctx.drawImage(faceCanvas, 100, 228, 270, 258, 0, 0, 128, 128);

    } else {
      const rgb = mode === 'shirt' ? shirtRGB : mode === 'arms' ? skinRGB.map(c => Math.round(c * .92)) : mode === 'legs' ? shirtRGB.map(c => Math.round(c * .74)) : shirtRGB;
      ctx.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      ctx.fillRect(0, 0, 128, 128);
      const grad = ctx.createLinearGradient(0, 0, 0, 128);
      grad.addColorStop(0, 'rgba(255,255,255,0.10)');
      grad.addColorStop(.5, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.16)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    p.tex.needsUpdate = true;
  }

  async function paintAtlas(skinState) {
    const layers = [];
    for (const k of ['skin', 'eyes', 'eyebrows', 'head', 'hat']) {
      if (skinState[k]) { try { layers.push(await loadImg(pfpUrl + skinState[k] + '_preview.png')); } catch (e) {} }
    }
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 470; faceCanvas.height = 855;
    const fc = faceCanvas.getContext('2d');
    layers.forEach(l => fc.drawImage(l, 0, 0, 470, 855));

    const d = fc.getImageData(180, 300, 120, 120).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) { if (d[i + 3] > 100) { r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; } }
    const skinRGB = n ? [Math.round(r / n), Math.round(g / n), Math.round(b / n)] : [212, 165, 130];
    let shirtRGB = [70, 124, 66];
    try {
      const sd = fc.getImageData(140, 430, 190, 40).data;
      let r2 = 0, g2 = 0, b2 = 0, n2 = 0;
      for (let i = 0; i < sd.length; i += 16) { if (sd[i + 3] > 100) { r2 += sd[i]; g2 += sd[i + 1]; b2 += sd[i + 2]; n2++; } }
      if (n2 > 10) shirtRGB = [Math.round(r2 / n2), Math.round(g2 / n2), Math.round(b2 / n2)];
    } catch (e) {}

    for (const p of parts) {
      const mode = p.kind === 'head' ? 'face' : p.kind === 'body' ? 'shirt' : p.kind === 'arms' ? 'arms' : 'legs';
      paintPartTexture(p, mode, faceCanvas, skinRGB, shirtRGB);
    }
  }

  // --- interaction ---
  let rotY = .45, rotX = 0, dist = 2.6, dragging = false, lastX = 0, lastY = 0;
  const dom = renderer.domElement;
  dom.style.touchAction = 'none';
  dom.style.cursor = 'grab';
  dom.addEventListener('pointerdown', e => { dragging = true; lastX = e.clientX; lastY = e.clientY; dom.style.cursor = 'grabbing'; });
  window.addEventListener('pointermove', e => {
    if (!dragging) return;
    rotY += (e.clientX - lastX) * .012;
    rotX += (e.clientY - lastY) * .006;
    rotX = Math.max(-.6, Math.min(.6, rotX));
    lastX = e.clientX; lastY = e.clientY;
  });
  window.addEventListener('pointerup', () => { dragging = false; dom.style.cursor = 'grab'; });
  dom.addEventListener('wheel', e => { e.preventDefault(); dist = Math.max(1.6, Math.min(4.5, dist + e.deltaY * .002)); }, { passive: false });

  let autoSpin = .3;
  function frame() {
    if (!dragging) rotY += autoSpin * .008;
    pivot.rotation.set(rotX, rotY, 0);
    camera.aspect = container.clientWidth / container.clientHeight;
    const viewH = modelH / .82;
    const fovRad = camera.fov * Math.PI / 180;
    const dd = ((viewH / 2) / Math.tan(fovRad / 2)) * (dist / 2.6);
    camera.position.set(0, center.y, dd);
    camera.lookAt(0, center.y, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }

  function resize() {
    renderer.setSize(container.clientWidth, container.clientHeight);
  }
  window.addEventListener('resize', resize);

  return {
    paintAtlas,
    frame,
    resize,
    parts,
    setAutoSpin(v) { autoSpin = v; },
    snapshot() {
      frame();
      return renderer.domElement.toDataURL('image/png');
    }
  };
}
