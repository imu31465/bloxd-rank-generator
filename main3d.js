// Bridges the 3D preview module into the classic (non-module) app.js world.
const { initStage } = await import('./preview3d.js?v=21');

window.__init3D = async function (container) {
  try {
    const stage = await initStage(container, ATLAS_ENTRIES, 'textures/pfp/');
    window.__stage3d = stage;
    // start render loop
    const loop = () => { stage.frame(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    // initial paint with current skin state
    if (window.__getSkinState) stage.paintAtlas(window.__getSkinState());
    window.__repaint3d = (s) => stage.paintAtlas(s);
    window.__snap3d = () => stage.snapshot();
    return true;
  } catch (e) {
    console.warn('3D init failed, fallback to flat view', e);
    const img = document.createElement('img');
    img.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain';
    container.appendChild(img);
    window.__repaint3d = (s) => { img.src = 'textures/pfp/' + s.skin + '_preview.png'; };
    if (window.__getSkinState) window.__repaint3d(window.__getSkinState());
    return false;
  }
};
