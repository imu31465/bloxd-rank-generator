// UMD babylon.js loaded as classic script, then re-exported as ES module bridge.
// (auto-generated; UMD attaches window.BABYLON)
const W = (typeof window !== 'undefined') ? window : globalThis;
if (!W.BABYLON) {
  // synchronous embedded? no: the page's <script src> for babylon must load before module use.
  // main3d.js loads babylon via classic script tag first (see index.html).
}
export const BABYLON = W.BABYLON;
export default W.BABYLON;
export const Engine = W.BABYLON ? W.BABYLON.Engine : undefined;
export const Scene = W.BABYLON ? W.BABYLON.Scene : undefined;
export const ArcRotateCamera = W.BABYLON ? W.BABYLON.ArcRotateCamera : undefined;
export const Vector3 = W.BABYLON ? W.BABYLON.Vector3 : undefined;
export const Color3 = W.BABYLON ? W.BABYLON.Color3 : undefined;
export const Color4 = W.BABYLON ? W.BABYLON.Color4 : undefined;
export const HemisphericLight = W.BABYLON ? W.BABYLON.HemisphericLight : undefined;
export const Texture = W.BABYLON ? W.BABYLON.Texture : undefined;
export const DynamicTexture = W.BABYLON ? W.BABYLON.DynamicTexture : undefined;
export const StandardMaterial = W.BABYLON ? W.BABYLON.StandardMaterial : undefined;
export const VertexBuffer = W.BABYLON ? W.BABYLON.VertexBuffer : undefined;
export const SceneLoader = W.BABYLON ? W.BABYLON.SceneLoader : undefined;
