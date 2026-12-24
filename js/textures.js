import * as THREE from '../vendor/three.module.min.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function createCandleParlorEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#090507');

  // Rich candlelit dark Victorian parlor envMap — zero pale overhead sky washout!
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        varying vec3 vDir;
        void main() {
          vec3 top = vec3(0.03, 0.04, 0.08);
          vec3 mid = vec3(0.14, 0.06, 0.04);
          vec3 bot = vec3(0.03, 0.06, 0.04);
          float h = vDir.y * 0.5 + 0.5;
          vec3 col = mix(bot, mid, smoothstep(0.12, 0.48, h));
          col = mix(col, top, smoothstep(0.52, 0.94, h));
          float c1 = pow(max(0.0, dot(vDir, normalize(vec3(0.68, 0.25, 0.68)))), 18.0);
          float c2 = pow(max(0.0, dot(vDir, normalize(vec3(-0.68, 0.25, 0.68)))), 18.0);
          col += vec3(2.4, 1.35, 0.52) * (c1 + c2 * 0.85);
          float moon = pow(max(0.0, dot(vDir, normalize(vec3(0.0, 0.45, -0.88)))), 22.0);
          col += vec3(0.55, 0.95, 1.65) * moon;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    })
  );
  envScene.add(dome);

  // Warm fireplace/chandelier brass glint panels (rich gold reflections, zero flat glare!)
  const keyPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 3.0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd084').multiplyScalar(1.95), side: THREE.DoubleSide })
  );
  keyPanel.position.set(6.5, 6.2, 7.5);
  keyPanel.lookAt(0, 0, 0);
  envScene.add(keyPanel);

  const warmSidePanel = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 3.0),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffaa50').multiplyScalar(1.35), side: THREE.DoubleSide })
  );
  warmSidePanel.position.set(-7.2, 4.2, 5.5);
  warmSidePanel.lookAt(0, 0, 0);
  envScene.add(warmSidePanel);

  const coolRimPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(3.6, 4.2),
    new THREE.MeshBasicMaterial({ color: new THREE.Color('#5a98e6').multiplyScalar(0.75), side: THREE.DoubleSide })
  );
  coolRimPanel.position.set(-3.5, 4.5, -8.0);
  coolRimPanel.lookAt(0, 0, 0);
  envScene.add(coolRimPanel);

  const rt = pmrem.fromScene(envScene, 0.03);
  pmrem.dispose();
  return rt.texture;
}

function createBaizeTex() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  const b = makeCanvas(512, 512);
  const bg = b.getContext('2d');

  const rad = g.createRadialGradient(256, 256, 25, 256, 256, 355);
  rad.addColorStop(0, '#195a3f');
  rad.addColorStop(0.58, '#0e3a27');
  rad.addColorStop(1, '#061a11');
  g.fillStyle = rad;
  g.fillRect(0, 0, 512, 512);

  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4800; i++) {
    const px = Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1) * 512;
    const py = Math.abs((Math.sin(i * 78.233) * 43758.5453) % 1) * 512;
    g.fillStyle = i % 2 === 0 ? 'rgba(255,245,215,0.032)' : 'rgba(0,0,0,0.065)';
    g.fillRect(px, py, 2, 2);
    bg.fillStyle = i % 2 === 0 ? '#989898' : '#686868';
    bg.fillRect(px, py, 2, 2);
  }

  // Ornate Victorian gilded felt double-frame & corner rosettes!
  g.strokeStyle = 'rgba(238, 198, 102, 0.48)';
  g.lineWidth = 4;
  g.strokeRect(20, 20, 472, 472);
  g.strokeStyle = 'rgba(238, 198, 102, 0.24)';
  g.lineWidth = 2;
  g.strokeRect(32, 32, 448, 448);

  // Corner fleur-diamonds
  [[32, 32], [480, 32], [32, 480], [480, 480]].forEach(([cx, cy]) => {
    g.fillStyle = 'rgba(244, 208, 114, 0.55)';
    g.beginPath();
    g.arc(cx, cy, 8, 0, Math.PI * 2);
    g.fill();
  });

  // Central gilded sunburst compass ring framing the carousel!
  g.save();
  g.translate(256, 256);
  g.strokeStyle = 'rgba(244, 208, 114, 0.36)';
  g.lineWidth = 3;
  g.beginPath(); g.arc(0, 0, 174, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.5;
  g.beginPath(); g.arc(0, 0, 184, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath();
    g.moveTo(Math.cos(a) * 174, Math.sin(a) * 174);
    g.lineTo(Math.cos(a) * 184, Math.sin(a) * 184);
    g.stroke();
  }
  g.restore();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  return { map, bumpMap };
}

function createRouletteDialTex() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  const cx = 256, cy = 256;

  // Deep heirloom lacquered walnut & burgundy starburst roulette dial (zero washed-out glare!)
  const rad = g.createRadialGradient(cx, cy, 18, cx, cy, 252);
  rad.addColorStop(0, '#46180d');
  rad.addColorStop(0.50, '#2a0d07');
  rad.addColorStop(0.86, '#1a0704');
  rad.addColorStop(1, '#100402');
  g.fillStyle = rad;
  g.fillRect(0, 0, 512, 512);

  // Alternating classic crimson-mahogany & deep emerald-walnut inlaid casino wedges!
  for (let i = 0; i < 12; i++) {
    const a0 = (i / 12) * Math.PI * 2;
    const a1 = ((i + 1) / 12) * Math.PI * 2;
    g.fillStyle = i % 2 === 0 ? 'rgba(168, 22, 34, 0.56)' : 'rgba(14, 82, 52, 0.58)';
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, 240, a0, a1);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(252, 212, 108, 0.85)';
    g.lineWidth = 2.8;
    g.beginPath();
    g.moveTo(cx + Math.cos(a0) * 58, cy + Math.sin(a0) * 58);
    g.lineTo(cx + Math.cos(a0) * 238, cy + Math.sin(a0) * 238);
    g.stroke();
  }

  // Concentric burnished gold rings + 60 roulette degree ticks!
  [64, 152, 220, 238].forEach((r, idx) => {
    g.strokeStyle = idx >= 2 ? 'rgba(252, 218, 120, 0.90)' : 'rgba(238, 194, 92, 0.54)';
    g.lineWidth = idx === 3 ? 4.5 : 2.2;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
  });

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const inner = i % 5 === 0 ? 214 : 226;
    g.strokeStyle = 'rgba(255, 226, 134, 0.82)';
    g.lineWidth = i % 5 === 0 ? 2.6 : 1.3;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
    g.lineTo(cx + Math.cos(a) * 236, cy + Math.sin(a) * 236);
    g.stroke();
  }

  // Bold Engraved 24k Gold Roman Numerals I..VI with crisp dark inlaid bevels!
  const romans = ['I', 'II', 'III', 'IV', 'V', 'VI'];
  g.fillStyle = '#ffdf6c';
  g.strokeStyle = 'rgba(26, 8, 4, 0.90)';
  g.lineWidth = 4;
  g.font = '900 28px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 2;
    g.save();
    g.translate(cx + Math.cos(a) * 116, cy + Math.sin(a) * 116);
    g.rotate(a + Math.PI / 2);
    g.strokeText(romans[i], 0, 0);
    g.fillText(romans[i], 0, 0);
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHussarTunicTex() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');

  // Rich crimson velvet Royal Hussar jacket gradient with sculpted waist AO
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#c6182c');
  grad.addColorStop(0.45, '#a21122');
  grad.addColorStop(0.75, '#760a16');
  grad.addColorStop(1, '#580710');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  // Subtle vertical woven velvet ribs
  for (let x = 0; x < 512; x += 6) {
    g.fillStyle = x % 12 === 0 ? 'rgba(255,180,170,0.04)' : 'rgba(0,0,0,0.08)';
    g.fillRect(x, 0, 3, 512);
  }

  // Central gold embroidered placket & diagonal Hussar frogging braids (centered around u = 0.5 / front!)
  // Note: LatheGeometry default UV wraps u=0..1; front (+Z) sits around u = 0.25 or 0.75 depending on rotation -> we align rotation.y = -Math.PI/2 so u=0.5 faces +Z!
  const midX = 256;
  g.fillStyle = '#24070c';
  g.fillRect(midX - 58, 30, 116, 360);
  g.strokeStyle = '#f2cb6c';
  g.lineWidth = 6;
  g.strokeRect(midX - 58, 30, 116, 360);

  // Horizontal golden Hussar frog braids + brass button rosettes
  for (let r = 0; r < 5; r++) {
    const y = 78 + r * 54;
    const w = 52 - r * 3;
    g.strokeStyle = '#f7d87c';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(midX - w, y);
    g.lineTo(midX + w, y);
    g.stroke();

    // Looped gold braid ends
    [-w, w].forEach((ox) => {
      g.beginPath();
      g.arc(midX + ox, y, 8, 0, Math.PI * 2);
      g.fillStyle = '#ffea9e';
      g.fill();
      g.strokeStyle = '#805212';
      g.lineWidth = 2;
      g.stroke();
    });
  }

  // Diagonal emerald royal ceremonial sash!
  g.strokeStyle = '#156e45';
  g.lineWidth = 26;
  g.beginPath();
  g.moveTo(midX - 96, 20);
  g.lineTo(midX + 90, 360);
  g.stroke();
  g.strokeStyle = '#f6d578';
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(midX - 108, 20);
  g.lineTo(midX + 78, 360);
  g.moveTo(midX - 84, 20);
  g.lineTo(midX + 102, 360);
  g.stroke();

  // Wide black velvet belt + ornate gilded hem trim
  g.fillStyle = '#18141a';
  g.fillRect(0, 344, 512, 48);
  g.fillStyle = '#f4d06e';
  g.fillRect(0, 340, 512, 5);
  g.fillRect(0, 392, 512, 5);
  g.fillRect(0, 474, 512, 16);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNutcrackerFaceTex() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');

  // Rich warm antique carved-maple toy wood skin with deep chiaroscuro shading!
  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#dfa572');
  grad.addColorStop(0.55, '#d69763');
  grad.addColorStop(1, '#ba7946');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);

  for (let x = 0; x < 512; x += 4) {
    g.fillStyle = x % 8 === 0 ? 'rgba(92,42,12,0.065)' : 'rgba(255,232,198,0.035)';
    g.fillRect(x, 0, 2, 512);
  }

  // Rich vintage crimson painted cheek medallions
  [-62, 62].forEach((ox) => {
    const r = g.createRadialGradient(256 + ox, 275, 4, 256 + ox, 275, 40);
    r.addColorStop(0, 'rgba(208, 42, 56, 0.78)');
    r.addColorStop(0.58, 'rgba(208, 42, 56, 0.34)');
    r.addColorStop(1, 'rgba(208, 42, 56, 0)');
    g.fillStyle = r;
    g.beginPath(); g.arc(256 + ox, 275, 40, 0, Math.PI * 2); g.fill();
  });

  // Dramatic carved walnut eye-socket shadows (Inscryption intensity!)
  [-36, 36].forEach((ox) => {
    const r = g.createRadialGradient(256 + ox, 212, 8, 256 + ox, 212, 34);
    r.addColorStop(0, 'rgba(64, 24, 10, 0.56)');
    r.addColorStop(1, 'rgba(64, 24, 10, 0)');
    g.fillStyle = r;
    g.beginPath(); g.arc(256 + ox, 212, 34, 0, Math.PI * 2); g.fill();
  });

  // Vintage carved white sideburns on temples
  g.fillStyle = 'rgba(255, 248, 236, 0.90)';
  g.fillRect(138, 120, 32, 210);
  g.fillRect(342, 120, 32, 210);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWainscotWallTex() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  // Rich deep Georgian burgundy-espresso library wallpaper + lower mahogany wood wainscot panels!
  g.fillStyle = '#241013';
  g.fillRect(0, 0, 512, 512);

  // Subtle damask vertical stripes on upper parlor wall
  for (let x = 0; x < 512; x += 32) {
    g.fillStyle = x % 64 === 0 ? 'rgba(92, 24, 30, 0.32)' : 'rgba(18, 6, 8, 0.25)';
    g.fillRect(x, 0, 16, 340);
  }
  // Golden chair-rail molding
  g.fillStyle = '#4a2013';
  g.fillRect(0, 336, 512, 176);
  g.fillStyle = '#c8963e';
  g.fillRect(0, 332, 512, 6);

  // Carved recessed mahogany wainscot boxes along bottom
  for (let x = 18; x < 500; x += 124) {
    g.strokeStyle = '#260d07';
    g.lineWidth = 6;
    g.strokeRect(x, 356, 98, 134);
    g.strokeStyle = 'rgba(210, 150, 75, 0.26)';
    g.lineWidth = 2;
    g.strokeRect(x + 6, 362, 86, 122);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createMahoganyTex() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  const b = makeCanvas(512, 512);
  const bg = b.getContext('2d');

  const grad = g.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#4a1d10');
  grad.addColorStop(0.5, '#331209');
  grad.addColorStop(1, '#441a0e');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  bg.fillStyle = '#808080';
  bg.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 160; i++) {
    const y = (i / 160) * 512;
    g.strokeStyle = i % 3 === 0 ? 'rgba(18, 6, 3, 0.36)' : 'rgba(128, 56, 26, 0.22)';
    g.lineWidth = 1.4 + (i % 4) * 0.6;
    g.beginPath();
    bg.strokeStyle = i % 2 === 0 ? 'rgba(105,105,105,0.4)' : 'rgba(155,155,155,0.4)';
    bg.lineWidth = 1.4;
    bg.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const py = y + Math.sin(x * 0.015 + i) * 3.5;
      if (x === 0) { g.moveTo(x, py); bg.moveTo(x, py); }
      else { g.lineTo(x, py); bg.lineTo(x, py); }
    }
    g.stroke();
    bg.stroke();
  }
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  return { map, bumpMap };
}

function createBrushedBrassTex() {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#f7da84');
  grad.addColorStop(0.5, '#d4a340');
  grad.addColorStop(1, '#fce7a2');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 2) {
    g.fillStyle = y % 4 === 0 ? 'rgba(255,250,220,0.16)' : 'rgba(84,48,12,0.14)';
    g.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createGiftWrapTex() {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = '#881220';
  g.fillRect(0, 0, 512, 512);

  const stripes = 12;
  const step = 512 / stripes;
  for (let i = -stripes; i < stripes * 2; i++) {
    g.fillStyle = i % 2 === 0 ? '#a8192a' : '#6c0c18';
    g.beginPath();
    g.moveTo(i * step, 0);
    g.lineTo(i * step + step, 0);
    g.lineTo(i * step + step + 512, 512);
    g.lineTo(i * step + 512, 512);
    g.closePath();
    g.fill();

    g.strokeStyle = 'rgba(250, 218, 120, 0.72)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(i * step, 0);
    g.lineTo(i * step + 512, 512);
    g.stroke();
  }

  g.fillStyle = 'rgba(255, 232, 140, 0.78)';
  for (let y = 24; y < 512; y += 64) {
    for (let x = 24; x < 512; x += 64) {
      g.beginPath();
      g.moveTo(x, y - 8); g.lineTo(x + 6, y); g.lineTo(x, y + 8); g.lineTo(x - 6, y);
      g.closePath();
      g.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createCandyCaneTex() {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  g.fillStyle = '#fff9f0';
  g.fillRect(0, 0, 256, 256);
  for (let i = -8; i < 16; i++) {
    g.fillStyle = i % 2 === 0 ? '#d81b2e' : '#fffaf2';
    g.beginPath();
    g.moveTo(i * 32, 0);
    g.lineTo(i * 32 + 18, 0);
    g.lineTo(i * 32 + 18 + 256, 256);
    g.lineTo(i * 32 + 256, 256);
    g.closePath();
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createStarSparkTex() {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(64, 64, 2, 64, 64, 60);
  rad.addColorStop(0, 'rgba(255,255,255,1)');
  rad.addColorStop(0.32, 'rgba(255,235,160,0.85)');
  rad.addColorStop(1, 'rgba(255,190,80,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(255,255,255,0.95)';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? 54 : 11;
    const px = 64 + Math.cos(a) * r;
    const py = 64 + Math.sin(a) * r;
    if (i === 0) g.moveTo(px, py); else g.lineTo(px, py);
  }
  g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSoftCircleTex() {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  const rad = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  rad.addColorStop(0, 'rgba(255,255,255,1)');
  rad.addColorStop(0.5, 'rgba(255,255,255,0.52)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBluffTextures(renderer) {
  return {
    envMap: createCandleParlorEnvMap(renderer),
    baize: createBaizeTex(),
    rouletteDial: createRouletteDialTex(),
    hussarTunic: createHussarTunicTex(),
    nutcrackerFace: createNutcrackerFaceTex(),
    wainscotWall: createWainscotWallTex(),
    mahogany: createMahoganyTex(),
    brass: createBrushedBrassTex(),
    giftWrap: createGiftWrapTex(),
    candyCane: createCandyCaneTex(),
    starSpark: createStarSparkTex(),
    softCircle: createSoftCircleTex(),
  };
}
