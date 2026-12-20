// Little pictures of the pets for the pet shop's card (game/town-ui.js): each pet's own model (art/pets.js), drawn
// once with the game's renderer into a small picture, three-quarters from the front, on a clear background.
//
//   const portrait = makePetPortraits(renderer);   portrait('firefly') -> 'data:image/png;base64,...' (made the first
//                                                  time it is asked for, then kept), or null if it can't be drawn
import * as THREE from 'three';
import { makePet } from '../art/pets.js';

export function makePetPortraits(renderer, size = 128) {
  const cache = new Map();
  let rt = null, scene = null, cam = null, px = null, cv = null;
  function setup() {
    rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: true });
    scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(30, 1, 0.05, 20);
    px = new Uint8Array(size * size * 4); cv = document.createElement('canvas'); cv.width = cv.height = size;
  }
  return function portrait(id) {
    if (cache.has(id)) return cache.get(id);
    let url = null;
    try {
      if (!rt) setup();
      const pet = makePet(id); scene.add(pet.root);
      pet.root.rotation.y = -0.55;   // three-quarters, looking a little to the left
      pet.set({}, 0.4, 0);
      pet.root.traverse(o => { if (o.isHalo) o.visible = false; });   // (a tissue halo would show as a dark disc on a clear picture)
      const box = new THREE.Box3().setFromObject(pet.root), c = box.getCenter(new THREE.Vector3()), r = Math.max(0.12, box.getSize(new THREE.Vector3()).length() / 2);
      const d = r / Math.sin(THREE.MathUtils.degToRad(cam.fov / 2)) * 0.8;
      cam.position.set(c.x, c.y + d * 0.32, c.z + d * 0.95); cam.lookAt(c);
      const before = renderer.getRenderTarget(), clear = renderer.getClearColor(new THREE.Color()), alpha = renderer.getClearAlpha(), auto = renderer.autoClear;
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.autoClear = true; renderer.clear(); renderer.render(scene, cam);
      renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
      renderer.setRenderTarget(before); renderer.setClearColor(clear, alpha); renderer.autoClear = auto;
      pet.dispose();
      const g = cv.getContext('2d'), img = g.createImageData(size, size);
      for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4);   // (the picture comes back upside down)
      g.putImageData(img, 0, 0); url = cv.toDataURL('image/png');
    } catch { url = null; }
    cache.set(id, url); return url;
  };
}
