// UMD babylonjs.loaders loaded as classic script (see index.html); this module just declares availability.
const W = (typeof window !== 'undefined') ? window : globalThis;
export const LoadersReady = () => !!(W.BABYLON && W.BABYLON.SceneLoader);
export default LoadersReady;
