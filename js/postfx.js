import * as THREE from '../vendor/three.module.min.js';

export class BluffPostFX {
  constructor(renderer, width, height) {
    this.renderer = renderer;
    this.orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = new THREE.PlaneGeometry(2, 2);

    this.sceneRT = new THREE.WebGLRenderTarget(width, height, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      type: THREE.HalfFloatType,
    });
    const bw = Math.max(2, Math.floor(width / 2));
    const bh = Math.max(2, Math.floor(height / 2));
    this.bloomA = new THREE.WebGLRenderTarget(bw, bh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType });
    this.bloomB = new THREE.WebGLRenderTarget(bw, bh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType });

    const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

    this.brightMat = new THREE.ShaderMaterial({
      uniforms: { tScene: { value: null }, uThresh: { value: 0.80 } },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform float uThresh;
        varying vec2 vUv;
        void main() {
          vec3 c = texture2D(tScene, vUv).rgb;
          float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
          float w = smoothstep(uThresh, uThresh + 0.36, lum);
          gl_FragColor = vec4(c * w, 1.0);
        }
      `,
    });

    this.blurMat = new THREE.ShaderMaterial({
      uniforms: { tInput: { value: null }, uDir: { value: new THREE.Vector2(1 / bw, 0) } },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tInput;
        uniform vec2 uDir;
        varying vec2 vUv;
        void main() {
          vec3 sum = texture2D(tInput, vUv).rgb * 0.227027;
          sum += texture2D(tInput, vUv + uDir * 1.3846).rgb * 0.316216;
          sum += texture2D(tInput, vUv - uDir * 1.3846).rgb * 0.316216;
          sum += texture2D(tInput, vUv + uDir * 3.2307).rgb * 0.070270;
          sum += texture2D(tInput, vUv - uDir * 3.2307).rgb * 0.070270;
          gl_FragColor = vec4(sum, 1.0);
        }
      `,
    });

    this.compMat = new THREE.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        tBloom: { value: null },
        uBloomStr: { value: 0.46 },
        uGoldFlash: { value: 0 },
        uSootFlash: { value: 0 },
        uFrostFlash: { value: 0 },
      },
      vertexShader: vs,
      fragmentShader: `
        uniform sampler2D tScene;
        uniform sampler2D tBloom;
        uniform float uBloomStr;
        uniform float uGoldFlash;
        uniform float uSootFlash;
        uniform float uFrostFlash;
        varying vec2 vUv;

        vec3 acesFilm(vec3 x) {
          float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
          return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
        }

        void main() {
          vec3 col = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * uBloomStr;
          vec2 d = vUv - 0.5;
          float edge = smoothstep(0.18, 0.72, length(d));

          // Golden win/nice glow, comic coal-soot blast flash, crystalline frost flash!
          col += vec3(0.48, 0.34, 0.08) * uGoldFlash * (0.35 + edge * 0.65);
          col = mix(col, vec3(0.06, 0.04, 0.04), uSootFlash * edge * 0.85);
          col += vec3(0.85, 0.24, 0.05) * uSootFlash * (1.0 - edge) * 0.45;
          col += vec3(0.24, 0.62, 0.92) * uFrostFlash * (0.28 + edge * 0.72);

          // Moody candlelit Victorian parlor vignette
          float vig = 1.0 - dot(d * 1.18, d * 1.18) * 0.44;
          col *= vig;
          col = acesFilm(col * 1.08);
          col = pow(col, vec3(1.0 / 2.2));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.quadMesh = new THREE.Mesh(this.quadGeo, this.brightMat);
    this.postScene = new THREE.Scene();
    this.postScene.add(this.quadMesh);
  }

  resize(width, height) {
    this.sceneRT.setSize(width, height);
    const bw = Math.max(2, Math.floor(width / 2));
    const bh = Math.max(2, Math.floor(height / 2));
    this.bloomA.setSize(bw, bh);
    this.bloomB.setSize(bw, bh);
  }

  render(scene, camera, goldFlash = 0, sootFlash = 0, frostFlash = 0, reduced = false) {
    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.render(scene, camera);

    if (!reduced) {
      this.quadMesh.material = this.brightMat;
      this.brightMat.uniforms.tScene.value = this.sceneRT.texture;
      this.renderer.setRenderTarget(this.bloomA);
      this.renderer.render(this.postScene, this.orthoCam);

      const bw = this.bloomA.width;
      const bh = this.bloomA.height;
      this.quadMesh.material = this.blurMat;
      this.blurMat.uniforms.tInput.value = this.bloomA.texture;
      this.blurMat.uniforms.uDir.value.set(1.35 / bw, 0);
      this.renderer.setRenderTarget(this.bloomB);
      this.renderer.render(this.postScene, this.orthoCam);

      this.blurMat.uniforms.tInput.value = this.bloomB.texture;
      this.blurMat.uniforms.uDir.value.set(0, 1.35 / bh);
      this.renderer.setRenderTarget(this.bloomA);
      this.renderer.render(this.postScene, this.orthoCam);
    }

    this.quadMesh.material = this.compMat;
    this.compMat.uniforms.tScene.value = this.sceneRT.texture;
    this.compMat.uniforms.tBloom.value = this.bloomA.texture;
    this.compMat.uniforms.uBloomStr.value = reduced ? 0.0 : 0.46;
    this.compMat.uniforms.uGoldFlash.value = goldFlash;
    this.compMat.uniforms.uSootFlash.value = sootFlash;
    this.compMat.uniforms.uFrostFlash.value = frostFlash;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.orthoCam);
  }
}
