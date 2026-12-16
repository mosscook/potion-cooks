// Light pools: a pass over the main view's low-res frame that leaves lit only what is near a light, and darkens
// everything else to black (Moss, 2026-12-16: the Kite makes only a little light, so you stay near the cafe's).
// It reads the frame's depth to find where in the world each pixel is. Lights: the cafe's pool (a soft-edged cylinder:
// distance along the ground) and the kite's (a soft-edged ball round it). Pixels with nothing drawn behind them (the
// black sky, a far light's halo against it) pass through untouched.
//
//   const pools = makeLightPools();   rtMain.depthTexture = new THREE.DepthTexture(...)
//   const tex = pools.render(renderer, rtMain, camera, { cafe: {x,y,z}, cafeR: [in, out], kite: {x,y,z}, kiteR: [in, out] })
import * as THREE from 'three';

export function makeLightPools() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, projInv: { value: new THREE.Matrix4() }, camWorld: { value: new THREE.Matrix4() },
      cafe: { value: new THREE.Vector3() }, cafeR: { value: new THREE.Vector2(14, 24) }, kite: { value: new THREE.Vector3() }, kiteR: { value: new THREE.Vector2(4, 10) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse, tDepth; uniform mat4 projInv, camWorld; uniform vec3 cafe, kite; uniform vec2 cafeR, kiteR; varying vec2 vUv;
      void main(){
        vec4 c = texture2D(tDiffuse, vUv); float d = texture2D(tDepth, vUv).x;
        if (d >= 1.0) { gl_FragColor = c; return; }
        vec4 v = projInv * vec4(vUv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0); v /= v.w;
        vec3 w = (camWorld * v).xyz;
        float lc = 1.0 - smoothstep(cafeR.x, cafeR.y, length(w.xz - cafe.xz));
        float lk = 1.0 - smoothstep(kiteR.x, kiteR.y, length(w - kite));
        gl_FragColor = vec4(c.rgb * max(lc, lk), c.a); }`,
    depthTest: false, depthWrite: false,
  });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false; scene.add(quad);
  const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  const U = mat.uniforms;
  return {
    render(renderer, src, camera, p) {
      if (rt.width !== src.width || rt.height !== src.height) rt.setSize(src.width, src.height);
      U.tDiffuse.value = src.texture; U.tDepth.value = src.depthTexture;
      U.projInv.value.copy(camera.projectionMatrixInverse); U.camWorld.value.copy(camera.matrixWorld);
      U.cafe.value.set(p.cafe.x, p.cafe.y, p.cafe.z); U.cafeR.value.set(...p.cafeR);
      U.kite.value.set(p.kite.x, p.kite.y, p.kite.z); U.kiteR.value.set(...p.kiteR);
      renderer.setRenderTarget(rt); renderer.render(scene, cam);
      return rt.texture;
    },
  };
}
