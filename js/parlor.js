import * as THREE from '../vendor/three.module.min.js';

export const GADGET_DEFS = {
  xray:   { id: 'xray',   name: 'X-RAY',  short: 'Peek Box' },
  bow:    { id: 'bow',    name: '2x BOW', short: '2x / Heal' },
  freeze: { id: 'freeze', name: 'FREEZE', short: 'Skip Him' },
  eject:  { id: 'eject',  name: 'EJECT',  short: 'Trash Box' },
  invert: { id: 'invert', name: 'INVERT', short: 'Flip Box' },
};

function createGothicWindowSkyMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float snowLayer(vec2 uv, float scale, float speed, float size) {
        vec2 p = vec2(uv.x * scale + sin(uv.y * 4.5 + uTime * 0.9) * 0.35, uv.y * scale * 1.25 + uTime * speed);
        vec2 id = floor(p);
        vec2 f = fract(p) - 0.5;
        float h = hash(id);
        if (h < 0.72) return 0.0;
        vec2 jitter = (vec2(hash(id + 3.1), hash(id + 7.7)) - 0.5) * 0.45;
        return smoothstep(size, size * 0.25, length(f - jitter));
      }
      void main() {
        vec2 uv = vUv;
        // Deep frosty Christmas Eve midnight indigo sky gradient
        vec3 bot = vec3(0.06, 0.13, 0.28);
        vec3 top = vec3(0.015, 0.032, 0.095);
        vec3 col = mix(bot, top, smoothstep(0.04, 0.92, uv.y));

        // Silvery glowing crescent moon tucked cleanly inside upper-left Gothic arch!
        vec2 mp = (uv - vec2(0.27, 0.64)) * vec2(1.0, 1.32);
        float moonHalo = exp(-length(mp) * 5.5);
        float moonDisc = smoothstep(0.088, 0.072, length(mp)) * (1.0 - smoothstep(0.080, 0.066, length(mp - vec2(0.036, 0.022))));
        col += vec3(0.36, 0.62, 0.98) * moonHalo * 0.72 + vec3(1.0, 0.98, 0.92) * moonDisc * 1.45;

        // Crisp bright circular twinkling Christmas Eve stars (ZERO square pixels!)
        vec2 sGrid = uv * vec2(16.0, 22.0);
        vec2 sId = floor(sGrid);
        vec2 sF = fract(sGrid) - 0.5;
        float st = hash(sId);
        if (st > 0.84 && uv.y > 0.24) {
          vec2 off = (vec2(hash(sId + 1.3), hash(sId + 5.9)) - 0.5) * 0.42;
          float starDot = smoothstep(0.18, 0.02, length(sF - off));
          float tw = 0.52 + 0.48 * sin(uTime * 3.4 + st * 80.0);
          col += vec3(1.0, 0.96, 0.84) * starDot * tw * 1.75;
        }

        // Distant snowy frosted alpine pine treeline silhouette along window bottom!
        float ridge = 0.14 + 0.065 * abs(sin(uv.x * 16.0)) + 0.04 * abs(sin(uv.x * 35.0 + 1.2));
        float isTree = smoothstep(ridge + 0.012, ridge - 0.008, uv.y);
        col = mix(col, vec3(0.025, 0.065, 0.11), isTree * 0.95);

        // Two smooth parallax layers of soft circular falling snowflakes!
        float sn1 = snowLayer(uv, 11.0, 1.05, 0.16);
        float sn2 = snowLayer(uv + vec2(0.37, 0.19), 18.0, 0.68, 0.12);
        col += vec3(0.86, 0.94, 1.0) * (sn1 * 0.82 + sn2 * 0.52);

        // Subtle frosted glass corner rime
        float edge = smoothstep(0.34, 0.74, length(uv - 0.5));
        col += vec3(0.12, 0.22, 0.40) * edge * 0.22;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

function createVolumetricBeamMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      void main() {
        float edgeFade = pow(abs(dot(normalize(vNormalW), normalize(vViewDir))), 1.8);
        float vertFade = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
        float a = edgeFade * vertFade * 0.055;
        gl_FragColor = vec4(1.0, 0.84, 0.52, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

function createXRayShellMat() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalP;
      void main() {
        vLocalP = position;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalP;
      uniform float uTime;
      uniform float uAlpha;
      void main() {
        if (uAlpha < 0.02) discard;
        float ndv = abs(dot(normalize(vNormalW), normalize(vViewDir)));
        float fresnel = pow(1.0 - ndv, 2.0);
        float scan = 0.55 + 0.45 * sin(vLocalP.y * 46.0 - uTime * 9.0);
        vec3 col = mix(vec3(0.32, 0.90, 1.0), vec3(1.0, 0.88, 0.46), scan * 0.55);
        float a = clamp((fresnel * 0.88 + 0.10 * scan) * uAlpha, 0.0, 0.85);
        gl_FragColor = vec4(col * 1.45, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
}

export class BluffParlor {
  constructor(scene, textures) {
    this.scene = scene;
    this.t = textures;
    this.time = 0;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.particles = [];
    this.shards3D = [];
    this.candleFlames = [];
    this.bokehOrbs = [];
    this.dustMotes = null;
    this.windowSkyMat = null;

    // Carousel & Box State
    this.carouselGroup = new THREE.Group();
    this.carouselAngle = 0;
    this.targetCarouselAngle = 0;
    this.boxSlots = [];

    // Dealer Animation & Eye-Tell State
    this.dealerMood = 'idle'; // 'idle' | 'thinking' | 'smug' | 'shocked' | 'blasted' | 'defeated'
    this.dealerMoodTimer = 0;
    this.dealerFrozen = false;
    this.hatBlastAnim = 0;
    this.jawClackTimer = 0;
    this.dealerGazeTarget = { x: 0, y: 0 };
    this.dealerPropGroup = new THREE.Group();
    this.playerPropGroup = new THREE.Group();
    this.spentTrayGroup = new THREE.Group();
    this.spentCount = 0;
    this.finalHeartTension = false;
    this.victoryChestVisible = false;
    this.victoryChestT = 0;

    // Active 3D Gadget Prop Animations
    this.monocleAnim = { active: false, t: 0, isDealer: false };
    this.hookAnim = { active: false, t: 0, targetBox: null, onDone: null };
    this.bellAnim = { active: false, t: 0 };
    this.slideBoxAnim = null;

    this._initMaterials();
    this._buildLighting();
    this._buildVictorianParlorAndTable();
    this._buildHeirloomNutcrackerDealer();
    this._buildBrassRouletteCarousel();
    this._buildHeartOrnaments();
    this._build3DGadgetProps();
    this._buildFloatingDustMotes();
  }

  _initMaterials() {
    const t = this.t;
    this.mats = {
      baize: new THREE.MeshStandardMaterial({
        map: t.baize.map,
        bumpMap: t.baize.bumpMap,
        bumpScale: 0.025,
        roughness: 0.90,
        envMapIntensity: 0.22,
      }),
      rouletteDial: new THREE.MeshStandardMaterial({
        map: t.rouletteDial,
        roughness: 0.56,
        metalness: 0.06,
        envMapIntensity: 0.22,
      }),
      wainscot: new THREE.MeshStandardMaterial({
        map: t.wainscotWall,
        roughness: 0.84,
        envMapIntensity: 0.25,
      }),
      mahogany: new THREE.MeshStandardMaterial({
        map: t.mahogany.map,
        bumpMap: t.mahogany.bumpMap,
        bumpScale: 0.032,
        roughness: 0.42,
        metalness: 0.06,
        envMapIntensity: 0.34,
      }),
      brass: new THREE.MeshPhysicalMaterial({
        map: t.brass,
        color: '#f8da80',
        roughness: 0.18,
        metalness: 0.92,
        clearcoat: 0.45,
        envMapIntensity: 1.25,
      }),
      hussarTunic: new THREE.MeshPhysicalMaterial({
        map: t.hussarTunic,
        roughness: 0.42,
        metalness: 0.08,
        clearcoat: 0.22,
        envMapIntensity: 0.32,
      }),
      nutcrackerFace: new THREE.MeshStandardMaterial({
        map: t.nutcrackerFace,
        roughness: 0.50,
        metalness: 0.02,
        envMapIntensity: 0.26,
      }),
      crimsonLacquer: new THREE.MeshPhysicalMaterial({
        color: '#b61425',
        roughness: 0.28,
        metalness: 0.06,
        clearcoat: 0.48,
        clearcoatRoughness: 0.22,
        envMapIntensity: 0.40,
      }),
      velvetBurgundy: new THREE.MeshStandardMaterial({
        color: '#4e0d18',
        roughness: 0.90,
        envMapIntensity: 0.22,
      }),
      velvetBlack: new THREE.MeshStandardMaterial({
        color: '#07050b',
        roughness: 0.96,
        metalness: 0.0,
        envMapIntensity: 0.10,
      }),
      whiteWood: new THREE.MeshPhysicalMaterial({
        color: '#fbf5ea',
        roughness: 0.28,
        clearcoat: 0.45,
      }),
      eyeObsidian: new THREE.MeshPhysicalMaterial({
        color: '#0e0c12',
        roughness: 0.05,
        clearcoat: 1.0,
      }),
      goldGlow: new THREE.MeshPhysicalMaterial({
        color: '#ffe680',
        emissive: '#f0a418',
        emissiveIntensity: 1.0,
        roughness: 0.14,
        metalness: 0.86,
        clearcoat: 0.85,
      }),
      coalBlack: new THREE.MeshStandardMaterial({
        color: '#1c1a1f',
        roughness: 0.68,
        metalness: 0.32,
      }),
      fuseGlow: new THREE.MeshBasicMaterial({
        color: new THREE.Color('#ff551a').multiplyScalar(2.4),
      }),
      rubyHeart: new THREE.MeshPhysicalMaterial({
        color: '#e81c36',
        emissive: '#760816',
        emissiveIntensity: 0.72,
        roughness: 0.08,
        metalness: 0.14,
        clearcoat: 1.0,
      }),
      emeraldHeart: new THREE.MeshPhysicalMaterial({
        color: '#1cd880',
        emissive: '#085c34',
        emissiveIntensity: 0.72,
        roughness: 0.08,
        metalness: 0.14,
        clearcoat: 1.0,
      }),
      iceCrystal: new THREE.MeshPhysicalMaterial({
        color: '#a8e8ff',
        emissive: '#22689c',
        emissiveIntensity: 0.40,
        roughness: 0.06,
        transparent: true,
        opacity: 0.54,
        clearcoat: 1.0,
      }),
      candyCane: new THREE.MeshPhysicalMaterial({
        map: t.candyCane,
        roughness: 0.14,
        clearcoat: 0.92,
      }),
      xrayGlass: new THREE.MeshPhysicalMaterial({
        color: '#78ecff',
        emissive: '#1d88bc',
        emissiveIntensity: 0.72,
        roughness: 0.06,
        transparent: true,
        opacity: 0.34,
        clearcoat: 1.0,
      }),
      violetMagic: new THREE.MeshPhysicalMaterial({
        color: '#d48cff',
        emissive: '#882be8',
        emissiveIntensity: 1.15,
        roughness: 0.15,
        metalness: 0.55,
      }),
    };
  }

  _buildLighting() {
    this.hemi = new THREE.HemisphereLight('#ffd8a8', '#1e0b08', 0.24);
    this.scene.add(this.hemi);

    // Dramatic warm chandelier spotlight pouring down onto the Brass Carousel & Nutcracker!
    this.spot = new THREE.SpotLight('#ffdfb4', 2.45, 24, Math.PI * 0.30, 0.58, 1.15);
    this.spot.position.set(0.5, 9.6, 4.0);
    this.spot.target.position.set(0, 0.4, -0.3);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.spot.shadow.bias = -0.0005;
    this.scene.add(this.spot);
    this.scene.add(this.spot.target);

    // Twin warm flickering candlelight points
    this.candleLightL = new THREE.PointLight('#ff9634', 2.35, 11, 1.7);
    this.candleLightL.position.set(-1.92, 1.45, -1.78);
    this.scene.add(this.candleLightL);

    this.candleLightR = new THREE.PointLight('#ff9634', 2.35, 11, 1.7);
    this.candleLightR.position.set(1.92, 1.45, -1.78);
    this.scene.add(this.candleLightR);

    // Side-angled sapphire moonlight rim (off horizontal mirror vector so gift lids & dial stay pure rich ruby/walnut!)
    this.moonRim = new THREE.DirectionalLight('#6cb2ff', 0.42);
    this.moonRim.position.set(-5.6, 3.2, -5.2);
    this.scene.add(this.moonRim);
  }

  _buildVictorianParlorAndTable() {
    // 1. Georgian Burgundy-Damask & Mahogany Wainscot Back Wall
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(18, 13), this.mats.wainscot);
    wall.position.set(0, 4.1, -5.0);
    this.root.add(wall);

    // 2. GRAND POINTED GOTHIC ARCHED SNOW-WINDOW directly behind the Nutcracker!
    const winGroup = new THREE.Group();
    winGroup.position.set(0, 2.58, -4.85);
    this.windowSkyMat = createGothicWindowSkyMat();

    // True Pointed Gothic Lancet Arch Shape (base -1.80 -> spring +0.55 -> pointed crest +1.96!)
    const archW = 1.62;
    const archBot = -1.80;
    const archSpring = 0.55;
    const archTop = 1.96;
    const archShape = new THREE.Shape();
    archShape.moveTo(-archW, archBot);
    archShape.lineTo(archW, archBot);
    archShape.lineTo(archW, archSpring);
    archShape.quadraticCurveTo(archW * 0.92, archTop - 0.30, 0, archTop);
    archShape.quadraticCurveTo(-archW * 0.92, archTop - 0.30, -archW, archSpring);
    archShape.closePath();

    const paneGeo = new THREE.ShapeGeometry(archShape, 24);
    const uvAttr = paneGeo.attributes.uv;
    const posAttr = paneGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      uvAttr.setXY(i, (px + archW) / (archW * 2), (py - archBot) / (archTop - archBot));
    }
    uvAttr.needsUpdate = true;
    const winPane = new THREE.Mesh(paneGeo, this.windowSkyMat);
    winGroup.add(winPane);

    // Sculpted Mahogany & Gilded Brass Gothic Arch Frame Tubing along exact lancet outline!
    const leftArchCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-archW, archSpring, 0.08),
      new THREE.Vector3(-archW * 0.92, archTop - 0.30, 0.08),
      new THREE.Vector3(0, archTop, 0.08)
    );
    const rightArchCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(archW, archSpring, 0.08),
      new THREE.Vector3(archW * 0.92, archTop - 0.30, 0.08),
      new THREE.Vector3(0, archTop, 0.08)
    );
    [leftArchCurve, rightArchCurve].forEach((crv) => {
      winGroup.add(new THREE.Mesh(new THREE.TubeGeometry(crv, 18, 0.11, 8, false), this.mats.mahogany));
      const goldTrim = new THREE.Mesh(new THREE.TubeGeometry(crv, 18, 0.045, 8, false), this.mats.brass);
      goldTrim.position.z = 0.06;
      winGroup.add(goldTrim);
    });
    // Gothic Spire Finial at the pointed crest!
    const crestGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), this.mats.brass);
    crestGem.position.set(0, archTop + 0.04, 0.10);
    winGroup.add(crestGem);

    // Carved dark-mahogany side jambs, sill, and Gothic cross-mullions
    const frameBars = [
      [0, archBot - 0.08, 3.55, 0.22],
      [-archW, (archBot + archSpring) * 0.5, 0.18, archSpring - archBot + 0.10],
      [archW, (archBot + archSpring) * 0.5, 0.18, archSpring - archBot + 0.10],
      [0, (archBot + archTop) * 0.5, 0.09, archTop - archBot - 0.12],
      [0, archSpring, 3.24, 0.10],
      [0, -0.58, 3.24, 0.09],
    ];
    frameBars.forEach(([bx, by, bw, bh]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.18), this.mats.mahogany);
      m.position.set(bx, by, 0.06);
      winGroup.add(m);
    });
    this.root.add(winGroup);

    // 3. Flanking Pleated Burgundy Velvet Curtains with Gold Tassels!
    [-2.05, 2.05].forEach((cx, side) => {
      for (let p = 0; p < 3; p++) {
        const pleat = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.30, 5.4, 12), this.mats.velvetBurgundy);
        pleat.position.set(cx + (side === 0 ? -1 : 1) * p * 0.28, 3.2, -4.55 + p * 0.04);
        this.root.add(pleat);
      }
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16), this.mats.brass);
      tie.rotation.x = Math.PI / 2;
      tie.position.set(cx + (side === 0 ? -0.18 : 0.18), 2.25, -4.35);
      this.root.add(tie);
    });

    // 4. Frosted Parlor Christmas Tree peeking warmly on Left-Rear + Bokeh Fairy Orbs!
    const pineMat = new THREE.MeshStandardMaterial({ color: '#103c24', roughness: 0.84 });
    const treeX = -3.45;
    for (let t = 0; t < 4; t++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.45 - t * 0.22, 1.75, 12), pineMat);
      cone.position.set(treeX, 1.0 + t * 1.15, -3.75);
      this.root.add(cone);
    }
    const bokehCols = ['#ffe084', '#ff5448', '#7ce0ff', '#ffbe55'];
    for (let i = 0; i < 12; i++) {
      const side = i < 7 ? -1 : 1;
      const idx = i % 7;
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.t.softCircle,
          color: bokehCols[i % bokehCols.length],
          transparent: true,
          opacity: 0.62,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.position.set(side * (2.35 + (idx % 3) * 0.55), 1.3 + idx * 0.62, -3.55);
      const s = 0.32 + (idx % 3) * 0.14;
      sp.scale.set(s, s, 1);
      this.root.add(sp);
      this.bokehOrbs.push({ sprite: sp, phase: i * 0.9, baseScale: s });
    }

    // 5. Soft Volumetric Chandelier Light Beam Cone descending warmly onto the Carousel!
    const beam = new THREE.Mesh(new THREE.ConeGeometry(2.65, 6.8, 28, 1, true), createVolumetricBeamMat());
    beam.position.set(0, 3.6, 0.15);
    beam.renderOrder = 10;
    this.root.add(beam);

    // 6. Luxury Carved Mahogany Game Table + Gilded Emerald Baize Felt!
    const tableBody = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.58, 6.4), this.mats.mahogany);
    tableBody.position.set(0, -0.30, 0.15);
    tableBody.receiveShadow = true;
    this.root.add(tableBody);

    const felt = new THREE.Mesh(new THREE.PlaneGeometry(5.95, 5.55), this.mats.baize);
    felt.rotation.x = -Math.PI / 2;
    felt.position.set(0, 0.002, 0.15);
    felt.receiveShadow = true;
    this.root.add(felt);

    // Molded Mahogany & Brass Table Rails
    const railF = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.11, 0.16), this.mats.brass);
    railF.position.set(0, 0.04, 2.94);
    this.root.add(railF);
    const railB = railF.clone();
    railB.position.z = -2.64;
    this.root.add(railB);

    // 7. Twin Antique Brass Candlesticks with Wax Drips & Flickering Flames framing the Nutcracker!
    const waxMat = new THREE.MeshStandardMaterial({ color: '#fff3da', roughness: 0.44 });
    const flameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffdc6e').multiplyScalar(2.2) });
    [-1.92, 1.92].forEach((cx, side) => {
      const cg = new THREE.Group();
      cg.position.set(cx, 0, -1.78);
      const pedPts = [
        new THREE.Vector2(0.32, 0.0),
        new THREE.Vector2(0.28, 0.10),
        new THREE.Vector2(0.11, 0.18),
        new THREE.Vector2(0.08, 0.46),
        new THREE.Vector2(0.22, 0.56),
        new THREE.Vector2(0.18, 0.62),
      ];
      const stick = new THREE.Mesh(new THREE.LatheGeometry(pedPts, 20), this.mats.brass);
      stick.castShadow = true;
      cg.add(stick);

      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.145, 0.72, 16), waxMat);
      wax.position.y = 0.96;
      cg.add(wax);
      // Melted wax drip bead
      const drip = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.14, 4, 8), waxMat);
      drip.position.set(side === 0 ? 0.12 : -0.12, 1.16, 0.06);
      cg.add(drip);

      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), flameMat);
      flame.scale.set(0.66, 1.55, 0.66);
      flame.position.y = 1.44;
      cg.add(flame);
      this.candleFlames.push({ mesh: flame, phase: side * 2.4, baseY: 1.44 });
      this.root.add(cg);
    });

    // 8. Storytelling Tabletop Details: Subtle Antique Gold Coins tucked near Rear-Right Corner
    [[1.65, -0.82], [1.82, -0.62]].forEach(([cx, cz]) => {
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.032, 16), this.mats.brass);
      coin.position.set(cx, 0.02, cz);
      this.root.add(coin);
    });
  }

  _createCurledMustacheGeo() {
    // Genuine Victorian Extruded Curled Handlebar Mustache (ZERO pill capsules!)
    const s = new THREE.Shape();
    s.moveTo(0, 0.05);
    s.bezierCurveTo(0.14, 0.11, 0.34, 0.04, 0.44, 0.12);
    s.bezierCurveTo(0.50, 0.17, 0.44, 0.25, 0.38, 0.20);
    s.bezierCurveTo(0.35, 0.17, 0.39, 0.14, 0.36, 0.11);
    s.bezierCurveTo(0.28, 0.03, 0.14, -0.09, 0, -0.05);
    s.bezierCurveTo(-0.14, -0.09, -0.28, 0.03, -0.36, 0.11);
    s.bezierCurveTo(-0.39, 0.14, -0.35, 0.17, -0.38, 0.20);
    s.bezierCurveTo(-0.44, 0.25, -0.50, 0.17, -0.44, 0.12);
    s.bezierCurveTo(-0.34, 0.04, -0.14, 0.11, 0, 0.05);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.06,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    geo.center();
    return geo;
  }

  _buildHeirloomNutcrackerDealer() {
    this.dealerGroup = new THREE.Group();
    this.dealerGroup.position.set(0, 0.0, -2.60);
    this.dealerGroup.scale.setScalar(0.88);
    this.root.add(this.dealerGroup);

    // 1. Contoured LatheGeometry Royal Hussar Tunic (Broad Chest -> Nipped Waist -> Flared Coat Tails!)
    const coatPts = [
      new THREE.Vector2(0.92, 0.0),
      new THREE.Vector2(0.86, 0.32),
      new THREE.Vector2(0.68, 0.62), // nipped waist
      new THREE.Vector2(0.82, 1.24), // proud broad chest
      new THREE.Vector2(0.76, 1.54), // shoulder taper
      new THREE.Vector2(0.46, 1.62), // collar base
    ];
    const torso = new THREE.Mesh(new THREE.LatheGeometry(coatPts, 32), this.mats.hussarTunic);
    torso.rotation.y = -Math.PI / 2; // Align u=0.5 painted gold frogging directly forward (+Z)!
    torso.castShadow = true;
    this.dealerGroup.add(torso);

    // Sculpted Brass Belt Buckle & Pleated White Lace Neck Collar
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.12), this.mats.brass);
    buckle.position.set(0, 0.56, 0.72);
    this.dealerGroup.add(buckle);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.50, 0.11, 10, 26), this.mats.whiteWood);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, 1.60, 0.02);
    this.dealerGroup.add(collar);

    // Sculpted Multi-Tiered Gold Fringe Epaulets + Articulated Tailored Arms!
    [-1, 1].forEach((s) => {
      const epGroup = new THREE.Group();
      epGroup.position.set(s * 0.84, 1.48, 0.04);
      const pad = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10), this.mats.brass);
      pad.scale.set(1.25, 0.50, 0.88);
      epGroup.add(pad);
      // Hanging gold bullion fringe tassels!
      for (let f = -2; f <= 2; f++) {
        const tas = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.22, 6), this.mats.brass);
        tas.position.set(s * 0.20, -0.14, f * 0.075);
        epGroup.add(tas);
      }
      this.dealerGroup.add(epGroup);

      // Sculpted Upper Arm + Brass Elbow Ball + Forearm + Brass Cuff!
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.82, 8, 14), this.mats.crimsonLacquer);
      arm.position.set(s * 0.96, 0.90, 0.42);
      arm.rotation.x = 0.62;
      arm.rotation.z = s * -0.16;
      arm.castShadow = true;
      this.dealerGroup.add(arm);

      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 16), this.mats.brass);
      cuff.position.set(s * 1.04, 0.40, 0.84);
      cuff.rotation.x = 0.62;
      this.dealerGroup.add(cuff);
    });

    // Spinning Brass Clockwork Wind-Up Key behind his shoulder
    this.windKey = new THREE.Group();
    this.windKey.position.set(0.76, 1.38, -0.34);
    this.windKey.rotation.y = 0.55;
    const keyShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.35, 8), this.mats.brass);
    keyShaft.rotation.z = Math.PI / 2;
    this.windKey.add(keyShaft);
    [-0.14, 0.14].forEach((ky) => {
      const ear = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.042, 8, 16), this.mats.brass);
      ear.position.set(0.24, ky, 0);
      this.windKey.add(ear);
    });
    this.dealerGroup.add(this.windKey);

    // 2. Contoured LatheGeometry Hand-Painted Carved Wooden Head!
    this.dealerHead = new THREE.Group();
    this.dealerHead.position.set(0, 2.12, 0.04);
    this.dealerGroup.add(this.dealerHead);

    const headPts = [
      new THREE.Vector2(0.46, -0.46),
      new THREE.Vector2(0.58, -0.30),
      new THREE.Vector2(0.61, 0.04),  // sculpted cheeks
      new THREE.Vector2(0.58, 0.36),  // brow ridge
      new THREE.Vector2(0.50, 0.48),
      new THREE.Vector2(0.01, 0.52),
    ];
    const headMesh = new THREE.Mesh(new THREE.LatheGeometry(headPts, 32), this.mats.nutcrackerFace);
    headMesh.rotation.y = -Math.PI / 2; // Align u=0.5 painted cheek blush & sockets to +Z!
    headMesh.castShadow = true;
    this.dealerHead.add(headMesh);

    // Sculpted Curly White Grandfather Wig + Spinning Brass Clockwork Skull-Gears (revealed when hat flies off!)
    for (let wi = 0; wi < 7; wi++) {
      const wa = -Math.PI * 0.72 + (wi / 6) * Math.PI * 1.44;
      const curl = new THREE.Mesh(new THREE.SphereGeometry(0.20, 12, 10), this.mats.whiteWood);
      curl.position.set(Math.sin(wa) * 0.56, 0.24 + (wi % 2) * 0.08, Math.cos(wa) * 0.52 - 0.12);
      this.dealerHead.add(curl);
    }
    this.skullGear = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 6, 8), this.mats.brass);
    this.skullGear.rotation.x = Math.PI / 2;
    this.skullGear.position.set(0, 0.55, 0);
    this.dealerHead.add(this.skullGear);

    // Articulated Hinged Clacking Nutcracker Jaw + Recessed Mouth + 3 Ivory Teeth + Fluted Beard!
    this.dealerJaw = new THREE.Group();
    this.dealerJaw.position.set(0, -0.24, 0.38);
    const chinBlock = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.26, 0.32), this.mats.nutcrackerFace);
    chinBlock.position.y = -0.10;
    this.dealerJaw.add(chinBlock);
    const mouthSlot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.15, 0.14), this.mats.velvetBlack);
    mouthSlot.position.set(0, 0.02, 0.13);
    this.dealerJaw.add(mouthSlot);
    for (let ti = -1; ti <= 1; ti++) {
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.14), this.mats.whiteWood);
      tooth.position.set(ti * 0.105, 0.02, 0.14);
      this.dealerJaw.add(tooth);
    }
    const goatee = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.38, 12), this.mats.whiteWood);
    goatee.rotation.x = Math.PI;
    goatee.position.set(0, -0.34, 0.08);
    this.dealerJaw.add(goatee);
    this.dealerHead.add(this.dealerJaw);

    // Sculpted Carved Wooden Nose + Extruded Victorian Handlebar Mustache!
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.28, 14), this.mats.nutcrackerFace);
    nose.rotation.x = Math.PI / 2 + 0.08;
    nose.position.set(0, 0.05, 0.66);
    this.dealerHead.add(nose);

    const stache = new THREE.Mesh(this._createCurledMustacheGeo(), this.mats.whiteWood);
    stache.position.set(0, -0.09, 0.59);
    this.dealerHead.add(stache);

    // Recessed Porcelain Eyes with Brass Rims & REAL MOVING PUPILS (Readable Dealer Tells!) + Curved Eyebrows!
    this.brows = [];
    this.pupils = [];
    const browGeo = new THREE.ExtrudeGeometry((() => {
      const s = new THREE.Shape();
      s.moveTo(-0.14, 0);
      s.quadraticCurveTo(0, 0.08, 0.14, 0.01);
      s.quadraticCurveTo(0, 0.02, -0.14, -0.05);
      s.closePath();
      return s;
    })(), { depth: 0.04, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.01, bevelSegments: 2 });
    browGeo.center();

    [-1, 1].forEach((s) => {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 8, 18), this.mats.brass);
      rim.position.set(s * 0.22, 0.19, 0.56);
      this.dealerHead.add(rim);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), this.mats.whiteWood);
      sclera.position.set(s * 0.22, 0.19, 0.52);
      this.dealerHead.add(sclera);

      const pupilGroup = new THREE.Group();
      pupilGroup.position.set(s * 0.22, 0.19, 0.52);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), this.mats.eyeObsidian);
      pupil.position.set(0, 0, 0.075);
      pupilGroup.add(pupil);
      const glint = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
      glint.position.set(0.02, 0.024, 0.125);
      pupilGroup.add(glint);
      this.dealerHead.add(pupilGroup);
      this.pupils.push(pupilGroup);

      const brow = new THREE.Mesh(browGeo, this.mats.whiteWood);
      brow.position.set(s * 0.23, 0.36, 0.58);
      if (s === -1) brow.scale.x = -1;
      this.dealerHead.add(brow);
      this.brows.push(brow);
    });

    // 3. Sculpted Bell-Curved Royal Hussar Shako Hat (LatheGeometry + Visor + Gold Chain + Layered Feather Plume!)
    this.dealerHat = new THREE.Group();
    this.dealerHat.position.set(0, 0.44, 0);
    const shakoPts = [
      new THREE.Vector2(0.56, 0.0),
      new THREE.Vector2(0.59, 0.14),
      new THREE.Vector2(0.62, 0.48),
      new THREE.Vector2(0.71, 0.84),
      new THREE.Vector2(0.66, 0.88),
      new THREE.Vector2(0.01, 0.86),
    ];
    const hatBody = new THREE.Mesh(new THREE.LatheGeometry(shakoPts, 28), this.mats.velvetBlack);
    hatBody.castShadow = true;
    this.dealerHat.add(hatBody);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.68, 0.07, 24, 1, false, -0.9, 1.8), this.mats.velvetBlack);
    visor.position.set(0, 0.02, 0.06);
    visor.rotation.x = 0.22;
    this.dealerHat.add(visor);

    const hatBand = new THREE.Mesh(new THREE.TorusGeometry(0.60, 0.045, 10, 28), this.mats.brass);
    hatBand.rotation.x = Math.PI / 2;
    hatBand.position.y = 0.14;
    this.dealerHat.add(hatBand);

    const topRim = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.036, 8, 28), this.mats.brass);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.84;
    this.dealerHat.add(topRim);

    const cockade = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), this.mats.goldGlow);
    cockade.position.set(0, 0.54, 0.65);
    this.dealerHat.add(cockade);

    // Gleaming Royal Braided Golden Shako Chin-Chain + Brass Side Rosettes!
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.030, 8, 22, Math.PI), this.mats.brass);
    chain.position.set(0, 0.44, 0.54);
    chain.rotation.z = Math.PI;
    chain.rotation.x = 0.24;
    this.dealerHat.add(chain);
    [-0.45, 0.45].forEach((rx) => {
      const ros = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), this.mats.brass);
      ros.position.set(rx, 0.44, 0.51);
      this.dealerHat.add(ros);
    });

    // Layered Crimson Feather Plume!
    for (let fp = 0; fp < 3; fp++) {
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.14 - fp * 0.025, 12, 10), this.mats.crimsonLacquer);
      f.scale.set(0.75, 1.35, 0.75);
      f.position.set(0, 0.94 + fp * 0.14, 0.12 - fp * 0.05);
      this.dealerHat.add(f);
    }
    this.dealerHead.add(this.dealerHat);

    // Articulated White-Gloved Hands resting cleanly on the felt!
    this.handL = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), this.mats.whiteWood);
    this.handL.scale.set(1.1, 0.72, 1.25);
    this.handL.position.set(-1.05, 0.20, 1.05);
    this.dealerGroup.add(this.handL);

    this.handR = this.handL.clone();
    this.handR.position.x = 1.05;
    this.dealerGroup.add(this.handR);

    // 4. Sculpted Wide Faceted 3D Crystal Ice Formation (Fully covers elbows & shako!)
    this.iceBlock = new THREE.Group();
    this.iceBlock.position.set(0, 1.58, 0.22);
    const iceCore = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.56, 3.20, 7), this.mats.iceCrystal);
    iceCore.renderOrder = 12;
    this.iceBlock.add(iceCore);
    for (let ci = 0; ci < 7; ci++) {
      const a = (ci / 7) * Math.PI * 2 + 0.25;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.25, 5), this.mats.iceCrystal);
      shard.position.set(Math.cos(a) * 1.15, -0.95 + (ci % 2) * 1.45, Math.sin(a) * 0.85);
      shard.rotation.set((ci % 2 === 0 ? 0.30 : -0.26), a, (ci % 3 - 1) * 0.22);
      shard.renderOrder = 12;
      this.iceBlock.add(shard);
    }
    this.iceBlock.visible = false;
    this.dealerGroup.add(this.iceBlock);

    this.root.add(this.dealerPropGroup);
    this.root.add(this.playerPropGroup);

    // Physical Brass-Trimmed Spent Chamber Tally Tray tucked 100% INSIDE 9:16 portrait view on the back-left flank!
    this.trayAnchor = new THREE.Group();
    this.trayAnchor.position.set(-1.68, 0.03, -0.82);
    this.trayAnchor.rotation.y = 0.26;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 1.12), this.mats.mahogany);
    this.trayAnchor.add(tray);
    const trayRim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 1.18), this.mats.brass);
    trayRim.position.y = -0.014;
    this.trayAnchor.add(trayRim);
    this.trayAnchor.add(this.spentTrayGroup);
    this.root.add(this.trayAnchor);

    // 3D Victory Golden Christmas Treasure Chest (Pops open from center hub when Player Wins!)
    this.victoryChestGroup = new THREE.Group();
    this.victoryChestGroup.position.set(0, 0.32, 0.15);
    const chBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.52, 0.64), this.mats.mahogany);
    chBase.position.y = 0.26;
    this.victoryChestGroup.add(chBase);
    const chBand = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.12, 0.68), this.mats.brass);
    chBand.position.y = 0.26;
    this.victoryChestGroup.add(chBand);
    const chLock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.20, 0.08), this.mats.goldGlow);
    chLock.position.set(0, 0.44, 0.34);
    this.victoryChestGroup.add(chLock);

    this.victoryChestLid = new THREE.Group();
    this.victoryChestLid.position.set(0, 0.52, -0.32);
    const lidCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.92, 16, 1, false, 0, Math.PI), this.mats.crimsonLacquer);
    lidCyl.rotation.z = Math.PI / 2;
    lidCyl.position.set(0, 0, 0.32);
    this.victoryChestLid.add(lidCyl);
    this.victoryChestGroup.add(this.victoryChestLid);

    // Heap of gleaming gold stars & emerald jewels overflowing inside the chest!
    for (let gi = 0; gi < 7; gi++) {
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), gi % 2 === 0 ? this.mats.goldGlow : this.mats.emeraldHeart);
      gem.position.set(-0.26 + (gi % 4) * 0.17, 0.54 + (gi % 2) * 0.08, -0.10 + Math.floor(gi / 4) * 0.18);
      this.victoryChestGroup.add(gem);
    }
    this.victoryChestGroup.visible = false;
    this.root.add(this.victoryChestGroup);
  }

  _buildBrassRouletteCarousel() {
    this.carouselBase = new THREE.Group();
    this.carouselBase.position.set(0, 0.02, 0.15);
    this.root.add(this.carouselBase);

    // Carved Brushed-Brass Roulette Bowl Rim (proportioned cleanly for 9:16 portrait side breathing room!)
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(1.58, 0.10, 14, 48), this.mats.brass);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.08;
    this.carouselBase.add(outerRing);

    // Rotating Turntable with Engraved Brass & Marquetry Roulette Dial Texture!
    this.carouselGroup.position.set(0, 0.10, 0);
    this.carouselBase.add(this.carouselGroup);

    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(1.50, 1.56, 0.14, 44),
      [this.mats.brass, this.mats.rouletteDial, this.mats.mahogany]
    );
    disc.receiveShadow = true;
    this.carouselGroup.add(disc);

    // Center Finial Brass Hub Spire
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.32, 0.34, 20), this.mats.brass);
    hub.position.y = 0.20;
    this.carouselGroup.add(hub);
    const hubStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), this.mats.goldGlow);
    hubStar.position.y = 0.50;
    this.carouselGroup.add(hubStar);
    this.hubStar = hubStar;

    // Exact Centered Active-Slot Golden Spotlight Ring directly beneath Front Box (x=0, z=1.08)!
    this.activeRingMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#ffe884').multiplyScalar(1.65),
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.activeSlotRing = new THREE.Mesh(new THREE.RingGeometry(0.38, 0.45, 32), this.activeRingMat);
    this.activeSlotRing.rotation.x = -Math.PI / 2;
    this.activeSlotRing.position.set(0, 0.18, 1.08);
    this.carouselBase.add(this.activeSlotRing);

    // Sculpted Golden Pointer Arrow fixed at Front Rim pointing directly at Active Box!
    const pointer = new THREE.Group();
    pointer.position.set(0, 0.22, 1.80);
    const arrowCone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.36, 4), this.mats.goldGlow);
    arrowCone.rotation.x = -Math.PI / 2;
    arrowCone.rotation.y = Math.PI / 4;
    pointer.add(arrowCone);
    const arrowPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.11, 0.20, 12), this.mats.brass);
    arrowPost.position.set(0, -0.11, 0.10);
    pointer.add(arrowPost);
    this.carouselBase.add(pointer);
    this.pointerArrow = pointer;
  }

  _buildHeartOrnaments() {
    this.dealerHearts = [];
    this.playerHearts = [];

    const makeOrnament = (mat, x, y, z, tallPedestal = false) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      const pedH = tallPedestal ? 0.50 : 0.12;
      const cradle = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.18, pedH, 16), this.mats.brass);
      cradle.position.y = -0.16 - pedH * 0.5;
      g.add(cradle);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.175, 18, 14), mat);
      orb.castShadow = true;
      g.add(orb);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.07, 10), this.mats.brass);
      cap.position.y = 0.175;
      g.add(cap);
      this.root.add(g);
      return { group: g, orb, cap, alive: true };
    };

    for (let i = 0; i < 3; i++) {
      const dx = -0.60 + i * 0.60;
      this.dealerHearts.push(makeOrnament(this.mats.rubyHeart, dx, 0.66, -1.78, true));
      this.playerHearts.push(makeOrnament(this.mats.emeraldHeart, dx, 0.22, 2.34, false));
    }
  }

  _build3DGadgetProps() {
    // 1. Gleaming Brass X-Ray Monocle Prop
    this.monocleGroup = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.055, 12, 28), this.mats.brass);
    this.monocleGroup.add(rim);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.44, 24), this.mats.xrayGlass);
    this.monocleGroup.add(lens);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.56, 10), this.mats.mahogany);
    handle.position.set(0.38, -0.52, 0);
    handle.rotation.z = 0.62;
    this.monocleGroup.add(handle);
    this.monocleGroup.visible = false;
    this.root.add(this.monocleGroup);

    // 2. Glossy Peppermint Candy-Cane Eject Hook Prop
    this.hookGroup = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.3, 12), this.mats.candyCane);
    shaft.rotation.z = Math.PI / 2;
    this.hookGroup.add(shaft);
    const crook = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.055, 10, 18, Math.PI), this.mats.candyCane);
    crook.position.set(-0.65, 0, 0.22);
    crook.rotation.x = Math.PI / 2;
    crook.rotation.z = Math.PI / 2;
    this.hookGroup.add(crook);
    this.hookGroup.visible = false;
    this.root.add(this.hookGroup);

    // 3. Golden Magic Polarity Handbell Prop (5th Gadget: INVERT!)
    this.invertBellGroup = new THREE.Group();
    const bellPts = [
      new THREE.Vector2(0.30, 0.0),
      new THREE.Vector2(0.22, 0.14),
      new THREE.Vector2(0.18, 0.36),
      new THREE.Vector2(0.05, 0.44),
    ];
    const bellDome = new THREE.Mesh(new THREE.LatheGeometry(bellPts, 20), this.mats.goldGlow);
    this.invertBellGroup.add(bellDome);
    const bellHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.30, 10), this.mats.violetMagic);
    bellHandle.position.y = 0.58;
    this.invertBellGroup.add(bellHandle);
    this.invertBellGroup.visible = false;
    this.root.add(this.invertBellGroup);
  }

  _buildFloatingDustMotes() {
    const count = 65;
    const pos = new Float32Array(count * 3);
    this.dustData = [];
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 5.2;
      const y = 0.4 + Math.random() * 4.8;
      const z = -1.8 + Math.random() * 4.2;
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      this.dustData.push({ x, y, z, phase: Math.random() * 6.28, spd: 0.14 + Math.random() * 0.20 });
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.dustMotes = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        map: this.t.softCircle,
        color: '#ffebb0',
        size: 0.08,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.root.add(this.dustMotes);
  }

  _createBowMesh(mat, scale = 1) {
    const g = new THREE.Group();
    const earGeo = new THREE.TorusGeometry(0.14 * scale, 0.046 * scale, 8, 16);
    [-1, 1].forEach((s) => {
      const ear = new THREE.Mesh(earGeo, mat);
      ear.scale.set(1.22, 0.74, 0.54);
      ear.position.set(s * 0.13 * scale, 0.03 * scale, 0);
      ear.rotation.z = s * -0.22;
      g.add(ear);
    });
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.065 * scale, 8, 8), mat);
    g.add(knot);
    return g;
  }

  _buildInnerPayload(type) {
    const innerGroup = new THREE.Group();
    innerGroup.position.set(0, 0.26, 0);
    if (type === 'nice') {
      // Ornate Royal Golden Star & Emerald Jeweled Crown!
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.mats.goldGlow);
      innerGroup.add(star);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.036, 8, 18), this.mats.emeraldHeart);
      ring.rotation.x = Math.PI / 2;
      innerGroup.add(ring);
    } else {
      // Mischievous Cast-Iron Googly-Eyed Coal Prank-Bomb with Sparking Red Fuse!
      const bomb = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 14), this.mats.coalBlack);
      innerGroup.add(bomb);
      const ironBand = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.018, 6, 20), this.mats.brass);
      ironBand.rotation.x = Math.PI / 2;
      innerGroup.add(ironBand);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.08, 10), this.mats.brass);
      collar.position.y = 0.21;
      innerGroup.add(collar);
      const spark = new THREE.Mesh(new THREE.OctahedronGeometry(0.095, 0), this.mats.fuseGlow);
      spark.position.set(0.04, 0.32, 0);
      innerGroup.add(spark);
      innerGroup.userData.spark = spark;
      [-0.08, 0.08].forEach((ex) => {
        const w = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), this.mats.whiteWood);
        w.position.set(ex, 0.04, 0.18);
        innerGroup.add(w);
        const p = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), this.mats.eyeObsidian);
        p.position.set(ex, 0.04, 0.225);
        innerGroup.add(p);
      });
    }
    return innerGroup;
  }

  _createSealedMysteryBox(type) {
    const g = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      map: this.t.giftWrap,
      roughness: 0.44,
      metalness: 0.05,
      envMapIntensity: 0.22,
      transparent: true,
      opacity: 1.0,
    });
    const ribMat = new THREE.MeshPhysicalMaterial({
      map: this.t.brass,
      color: '#fae08c',
      roughness: 0.22,
      metalness: 0.88,
      transparent: true,
      opacity: 1.0,
    });

    const baseMesh = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.48, 0.58), bodyMat);
    baseMesh.position.y = 0.24;
    baseMesh.castShadow = true;
    g.add(baseMesh);

    // Custom GLSL Fresnel X-Ray Scanline Outer Shell + Crisp Blueprint Wireframe Edges!
    const xrayShellMat = createXRayShellMat();
    const xrayShell = new THREE.Mesh(new THREE.BoxGeometry(0.61, 0.51, 0.61), xrayShellMat);
    xrayShell.position.y = 0.25;
    xrayShell.renderOrder = 11;
    g.add(xrayShell);

    const xrayWireMat = new THREE.LineBasicMaterial({ color: '#82f6ff', transparent: true, opacity: 0 });
    const xrayWire = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.615, 0.515, 0.615)), xrayWireMat);
    xrayWire.position.y = 0.25;
    g.add(xrayWire);

    const rib1 = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.49, 0.11), ribMat);
    rib1.position.y = 0.24;
    g.add(rib1);
    const rib2 = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.49, 0.60), ribMat);
    rib2.position.y = 0.24;
    g.add(rib2);

    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, 0.48, -0.30);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.12, 0.64), bodyMat);
    lidMesh.position.set(0, 0.06, 0.30);
    lidMesh.castShadow = true;
    lidGroup.add(lidMesh);

    // Sculpted brushed-brass corner studs on each mystery gift box lid!
    [[-0.29, 0.02], [0.29, 0.02], [-0.29, 0.58], [0.29, 0.58]].forEach(([sx, sz]) => {
      const stud = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), ribMat);
      stud.position.set(sx, 0.11, sz);
      lidGroup.add(stud);
    });

    const stdBow = this._createBowMesh(ribMat, 0.85);
    stdBow.position.set(0, 0.17, 0.30);
    lidGroup.add(stdBow);

    // Oversized Perched 2x DOUBLE BOW (sleek horizontal rosette perched cleanly on top, never obscures X-Ray interior!)
    const dblBow = new THREE.Group();
    dblBow.position.set(0, 0.27, 0.30);
    const b1 = this._createBowMesh(this.mats.crimsonLacquer, 1.48);
    b1.rotation.x = 0.14;
    const b2 = this._createBowMesh(this.mats.goldGlow, 1.24);
    b2.rotation.y = Math.PI / 4;
    b2.position.y = 0.04;
    dblBow.add(b1, b2);
    dblBow.visible = false;
    lidGroup.add(dblBow);

    g.add(lidGroup);

    const innerGroup = this._buildInnerPayload(type);
    innerGroup.visible = false;
    g.add(innerGroup);

    return { group: g, bodyMat, ribMat, xrayShellMat, xrayWireMat, lidGroup, innerGroup, stdBow, dblBow };
  }

  loadCarousel(chambers) {
    this.boxSlots.forEach((slot) => {
      if (slot.group.parent) slot.group.parent.remove(slot.group);
    });
    this.boxSlots = [];
    this.slideBoxAnim = null;

    this.dealerHat.position.set(0, 0.44, 0);
    this.dealerHat.rotation.set(0, 0, 0);

    const count = chambers.length;
    const rad = 1.08;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const built = this._createSealedMysteryBox(chambers[i]);
      built.group.position.set(Math.sin(ang) * rad, 0.07, Math.cos(ang) * rad);
      built.group.rotation.y = ang;
      this.carouselGroup.add(built.group);

      this.boxSlots.push({
        index: i,
        angle: ang,
        type: chambers[i],
        ...built,
        lidAngle: 0,
        targetLidAngle: 0,
        targetInnerY: 0.26,
        xrayAlpha: 0,
        targetXrayAlpha: 0,
        opened: false,
        ejected: false,
      });
    }
    this.carouselAngle = 0;
    this.targetCarouselAngle = 0;
    this.carouselGroup.rotation.y = 0;
  }

  invertSlotPayload(slotIdx, newType) {
    const slot = this.boxSlots[slotIdx];
    if (!slot) return;
    const wasVisible = slot.innerGroup.visible;
    slot.group.remove(slot.innerGroup);
    slot.type = newType;
    slot.innerGroup = this._buildInnerPayload(newType);
    slot.innerGroup.visible = wasVisible;
    slot.group.add(slot.innerGroup);

    this.bellAnim = { active: true, t: 0 };
    this.invertBellGroup.visible = true;
    this._spawnBurst(new THREE.Vector3(0, 0.72, 1.33), 24, '#d88cff', false);
  }

  showAllBoxesOpen(open) {
    for (const s of this.boxSlots) {
      if (s.opened || s.ejected) continue;
      s.targetLidAngle = open ? -1.95 : 0;
      s.targetInnerY = open ? 0.56 : 0.26;
      s.innerGroup.visible = open;
    }
  }

  spinCarouselToSlot(slotIdx, extraTurns = 0) {
    const slot = this.boxSlots[slotIdx];
    if (!slot) return;
    // Exact shortest-arc rotation for single-slot step (dead-center over 6 o'clock ring!), or full spin on round start!
    const twoPi = Math.PI * 2;
    const desired = -slot.angle;
    const curMod = ((this.targetCarouselAngle % twoPi) + twoPi) % twoPi;
    const desMod = ((desired % twoPi) + twoPi) % twoPi;
    let delta = desMod - curMod;
    if (extraTurns === 0) {
      if (delta > Math.PI) delta -= twoPi;
      if (delta < -Math.PI) delta += twoPi;
    } else {
      if (delta < 0) delta += twoPi;
      delta += extraTurns * twoPi;
    }
    this.targetCarouselAngle += delta;
  }

  setActiveBoxDoubleBow(slotIdx, enabled) {
    const slot = this.boxSlots[slotIdx];
    if (slot) {
      slot.dblBow.visible = enabled;
      if (slot.stdBow) slot.stdBow.visible = !enabled;
    }
  }

  setXRayReveal(slotIdx, revealForPlayer, isDealer = false) {
    const slot = this.boxSlots[slotIdx];
    if (slot && revealForPlayer) {
      slot.targetXrayAlpha = 1;
      slot.innerGroup.visible = true;
    }
    this.monocleAnim = { active: true, t: 0, isDealer };
    this.monocleGroup.visible = true;
  }

  triggerEjectBox(slotIdx, onRevealDone) {
    const slot = this.boxSlots[slotIdx];
    if (!slot) return;
    slot.ejected = true;
    slot.targetXrayAlpha = 0;
    slot.innerGroup.visible = true;
    slot.targetLidAngle = -2.0;

    const wp = new THREE.Vector3();
    slot.group.getWorldPosition(wp);
    this.carouselGroup.remove(slot.group);
    slot.group.position.copy(wp);
    slot.group.rotation.set(0, 0, 0);
    this.root.add(slot.group);

    this.hookAnim = { active: true, t: 0, targetBox: slot, onDone: onRevealDone };
    this.hookGroup.visible = true;
  }

  triggerOpenBox(slotIdx, recipient, isDouble, onImpact) {
    const slot = this.boxSlots[slotIdx];
    if (!slot) return;
    slot.opened = true;
    slot.targetXrayAlpha = 0;

    const wp = new THREE.Vector3();
    slot.group.getWorldPosition(wp);
    this.carouselGroup.remove(slot.group);
    slot.group.position.copy(wp);
    slot.group.rotation.set(0, 0, 0);
    this.root.add(slot.group);

    const endPos = recipient === 'player'
      ? new THREE.Vector3(0, 0.55, 2.35)
      : new THREE.Vector3(0, 0.85, -1.55);

    this.slideBoxAnim = {
      slot,
      recipient,
      isDouble,
      startPos: wp.clone(),
      endPos,
      t: 0,
      popped: false,
      onImpact,
    };
  }

  syncDealerGadgetProps(dealerGadgets) {
    while (this.dealerPropGroup.children.length) {
      this.dealerPropGroup.remove(this.dealerPropGroup.children[0]);
    }
    const xs = [-1.62, -1.24, 1.24, 1.62];
    dealerGadgets.slice(0, 4).forEach((gid, idx) => {
      const g = new THREE.Group();
      g.position.set(xs[idx], 0.14, -1.48);
      if (gid === 'xray') {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 16), this.mats.brass);
        r.rotation.x = Math.PI / 2;
        g.add(r);
      } else if (gid === 'bow') {
        g.add(this._createBowMesh(this.mats.crimsonLacquer, 0.80));
      } else if (gid === 'invert') {
        g.add(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 10), this.mats.violetMagic));
      } else if (gid === 'freeze') {
        g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), this.mats.iceCrystal));
      } else {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), this.mats.candyCane);
        c.rotation.z = Math.PI / 2;
        g.add(c);
      }
    this.dealerPropGroup.add(g);
    });
  }

  syncPlayerGadgetProps(playerGadgets) {
    while (this.playerPropGroup.children.length) {
      this.playerPropGroup.remove(this.playerPropGroup.children[0]);
    }
    // Framed 100% INSIDE 390x844 mobile portrait viewport flanking the 3 Emerald Hearts with zero overlap or glare!
    const coords = [
      [-1.24, 2.38], [1.24, 2.38], [-1.44, 1.66], [1.44, 1.66],
    ];
    playerGadgets.slice(0, 4).forEach((gid, idx) => {
      const g = new THREE.Group();
      g.position.set(coords[idx][0], 0.14, coords[idx][1]);
      // Carved matte mahogany coaster with subtle brass edge ring (ZERO spotlight bloom blowout!)
      const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.042, 16), this.mats.mahogany);
      coaster.position.y = -0.11;
      g.add(coaster);
      const coasterRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.018, 6, 18), this.mats.brass);
      coasterRim.rotation.x = Math.PI / 2;
      coasterRim.position.y = -0.10;
      g.add(coasterRim);
      if (gid === 'xray') {
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.03, 8, 16), this.mats.brass);
        r.rotation.x = Math.PI / 2;
        g.add(r);
      } else if (gid === 'bow') {
        g.add(this._createBowMesh(this.mats.crimsonLacquer, 0.80));
      } else if (gid === 'invert') {
        g.add(new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 10), this.mats.violetMagic));
      } else if (gid === 'freeze') {
        g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), this.mats.iceCrystal));
      } else {
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), this.mats.candyCane);
        c.rotation.z = Math.PI / 2;
        g.add(c);
      }
      this.playerPropGroup.add(g);
    });
  }

  clearSpentTokens() {
    while (this.spentTrayGroup.children.length) {
      this.spentTrayGroup.remove(this.spentTrayGroup.children[0]);
    }
    this.spentCount = 0;
  }

  addSpentToken(type) {
    const idx = this.spentCount++;
    const z = -0.42 + idx * 0.17;
    const mesh = type === 'nice'
      ? new THREE.Mesh(new THREE.OctahedronGeometry(0.085, 0), this.mats.goldGlow)
      : new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), this.mats.coalBlack);
    mesh.position.set(0, 0.11, z);
    this.spentTrayGroup.add(mesh);
  }

  setFinalHeartTension(active) {
    this.finalHeartTension = active;
  }

  showVictoryChest(show) {
    this.victoryChestVisible = show;
    this.victoryChestGroup.visible = show;
    this.victoryChestT = 0;
    if (show) {
      this.victoryChestGroup.scale.setScalar(0.01);
      this.victoryChestLid.rotation.x = 0;
      this.spawnGoldBurst(new THREE.Vector3(0, 0.85, 0.15));
    }
  }

  pokeDealer() {
    if (this.dealerFrozen || this.dealerMood === 'defeated') return false;
    this.jawClackTimer = 0.45;
    this.dealerMood = 'smug';
    this.dealerMoodTimer = 1.1;
    this.dealerGazeTarget.x = 0;
    this.dealerGazeTarget.y = 0.12;
    return true;
  }

  syncHearts(playerHp, dealerHp, shatterSide = null) {
    const updateRow = (arr, hp, isShatter) => {
      arr.forEach((h, idx) => {
        const shouldLive = idx < hp;
        if (h.alive && !shouldLive && isShatter) {
          this._spawnShards(h.group.position.clone().add(new THREE.Vector3(0, 0.1, 0)), h.orb.material, 14);
        }
        h.alive = shouldLive;
        h.orb.visible = shouldLive;
        h.cap.visible = shouldLive;
      });
    };
    updateRow(this.playerHearts, playerHp, shatterSide === 'player');
    updateRow(this.dealerHearts, dealerHp, shatterSide === 'dealer');
  }

  setDealerFrozen(frozen) {
    this.dealerFrozen = frozen;
    this.iceBlock.visible = frozen;
    if (frozen) {
      this._spawnBurst(new THREE.Vector3(0, 1.7, -2.2), 20, '#9ae6ff', false);
    }
  }

  setDealerMood(mood, dur = 1.4, gazeX = 0, gazeY = 0) {
    this.dealerMood = mood;
    this.dealerMoodTimer = dur;
    this.dealerGazeTarget.x = gazeX;
    this.dealerGazeTarget.y = gazeY;
    if (mood === 'blasted') {
      this.hatBlastAnim = 1.0;
      this._spawnBurst(new THREE.Vector3(0, 2.0, -1.9), 26, '#262022', true);
      this._spawnBurst(new THREE.Vector3(0, 1.9, -1.8), 18, '#ff8830', false);
    } else if (mood === 'smug') {
      this.jawClackTimer = 0.72;
    } else if (mood === 'defeated') {
      this.hatBlastAnim = 1.0;
      this._spawnBurst(new THREE.Vector3(0, 2.0, -1.9), 38, '#ffe678', false);
      this._spawnShards(new THREE.Vector3(0, 1.6, -1.8), this.mats.goldGlow, 24);
    }
  }

  spawnPlayerExplosion() {
    this._spawnBurst(new THREE.Vector3(0, 0.9, 2.3), 24, '#241d1f', true);
    this._spawnBurst(new THREE.Vector3(0, 0.85, 2.4), 18, '#ff7726', false);
  }

  spawnGoldBurst(pos) {
    this._spawnBurst(pos, 26, '#ffe87c', false);
    this._spawnShards(pos, this.mats.goldGlow, 14);
  }

  _spawnBurst(origin, count, colorHex, isSmoke = false) {
    for (let i = 0; i < count; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: isSmoke ? this.t.softCircle : this.t.starSpark,
          color: colorHex,
          transparent: true,
          opacity: isSmoke ? 0.88 : 1.0,
          blending: isSmoke ? THREE.NormalBlending : THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sp.position.copy(origin);
      const s = isSmoke ? (0.45 + Math.random() * 0.65) : (0.24 + Math.random() * 0.34);
      sp.scale.set(s, s, 1);
      this.root.add(sp);
      const a = Math.random() * Math.PI * 2;
      const spd = (isSmoke ? 1.0 : 2.2) + Math.random() * (isSmoke ? 2.4 : 4.2);
      this.particles.push({
        sprite: sp,
        vel: new THREE.Vector3(Math.cos(a) * spd, (isSmoke ? 1.5 : 2.2) + Math.random() * 3.0, Math.sin(a) * spd),
        t: 0,
        ttl: isSmoke ? 0.85 + Math.random() * 0.4 : 0.55 + Math.random() * 0.35,
        isSmoke,
      });
    }
  }

  _spawnShards(origin, mat, count) {
    const geo = new THREE.OctahedronGeometry(0.085, 0);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      this.root.add(m);
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.6;
      this.shards3D.push({
        mesh: m,
        vel: new THREE.Vector3(Math.cos(a) * spd, 2.2 + Math.random() * 3.4, Math.sin(a) * spd),
        spin: new THREE.Vector3(Math.random() * 14, Math.random() * 14, Math.random() * 14),
        t: 0,
        ttl: 0.9 + Math.random() * 0.4,
      });
    }
  }

  update(dt, audioRef = null) {
    this.time += dt;

    // 1. Living Parlor Atmosphere (Snow Window, Candlelight Tension Flicker, Victory Chest, Dust Motes, Bokeh)
    if (this.windowSkyMat) this.windowSkyMat.uniforms.uTime.value = this.time;
    const candleBase = this.finalHeartTension ? 3.5 : 2.3;
    const spotTarget = this.finalHeartTension ? 1.55 : 2.45;
    this.spot.intensity = THREE.MathUtils.lerp(this.spot.intensity, spotTarget, Math.min(1, dt * 3));
    this.candleLightL.intensity = candleBase + Math.sin(this.time * 8.4) * 0.38 + Math.sin(this.time * 15.1) * 0.18;
    this.candleLightR.intensity = candleBase + Math.cos(this.time * 7.6) * 0.38 + Math.sin(this.time * 13.7) * 0.18;
    for (const cf of this.candleFlames) {
      const boost = this.finalHeartTension ? 1.24 : 1.0;
      const s = (0.92 + Math.sin(this.time * 12.2 + cf.phase) * 0.14) * boost;
      cf.mesh.scale.set(0.66 * s, 1.55 * s, 0.66 * s);
      cf.mesh.position.y = cf.baseY + (s - 1) * 0.08;
    }
    if (this.victoryChestVisible) {
      this.victoryChestT = Math.min(1, this.victoryChestT + dt * 2.2);
      const pop = 1 + Math.sin(this.victoryChestT * Math.PI) * 0.22;
      this.victoryChestGroup.scale.setScalar(this.victoryChestT * pop);
      this.victoryChestLid.rotation.x = -Math.max(0, (this.victoryChestT - 0.35) / 0.65) * 1.65;
      if (Math.random() < dt * 8) {
        this._spawnBurst(new THREE.Vector3((Math.random() - 0.5) * 0.5, 0.95, 0.15), 2, '#ffe884', false);
      }
    }
    for (const bo of this.bokehOrbs) {
      const tw = 0.85 + Math.sin(this.time * 2.1 + bo.phase) * 0.22;
      bo.sprite.scale.set(bo.baseScale * tw, bo.baseScale * tw, 1);
    }
    if (this.dustMotes) {
      const arr = this.dustMotes.geometry.attributes.position.array;
      for (let i = 0; i < this.dustData.length; i++) {
        const d = this.dustData[i];
        d.y += dt * d.spd * 0.35;
        if (d.y > 5.0) d.y = 0.4;
        arr[i * 3] = d.x + Math.sin(this.time * 0.8 + d.phase) * 0.18;
        arr[i * 3 + 1] = d.y;
        arr[i * 3 + 2] = d.z + Math.cos(this.time * 0.7 + d.phase) * 0.14;
      }
      this.dustMotes.geometry.attributes.position.needsUpdate = true;
    }

    // 2. Smooth Snappy Brass Roulette Carousel Rotation + Exact Center Snap + Ratchet Audio Ticks
    const prevAngle = this.carouselAngle;
    const remAng = this.targetCarouselAngle - this.carouselAngle;
    if (Math.abs(remAng) < 0.004) {
      this.carouselAngle = this.targetCarouselAngle;
    } else {
      this.carouselAngle = THREE.MathUtils.lerp(this.carouselAngle, this.targetCarouselAngle, Math.min(1, dt * 8.6));
    }
    this.carouselGroup.rotation.y = this.carouselAngle;
    if (audioRef && Math.abs(this.targetCarouselAngle - this.carouselAngle) > 0.08) {
      const prevStep = Math.floor(prevAngle / (Math.PI / 3));
      const nextStep = Math.floor(this.carouselAngle / (Math.PI / 3));
      if (prevStep !== nextStep) audioRef.playCarouselTick(1 + Math.min(0.4, Math.abs(this.targetCarouselAngle - this.carouselAngle) * 0.08));
    }
    if (this.hubStar) this.hubStar.rotation.y += dt * 1.4;
    if (this.pointerArrow) this.pointerArrow.position.y = 0.22 + Math.sin(this.time * 5.2) * 0.032;
    if (this.activeSlotRing) this.activeSlotRing.scale.setScalar(0.97 + Math.sin(this.time * 5.6) * 0.06);

    // 3. Mystery Boxes (Hinged Lids, Payload Lift, Real GLSL X-Ray Scanline Shell!)
    for (const s of this.boxSlots) {
      s.lidAngle = THREE.MathUtils.lerp(s.lidAngle, s.targetLidAngle, Math.min(1, dt * 11));
      s.lidGroup.rotation.x = s.lidAngle;

      if (!s.opened) {
        s.innerGroup.position.y = THREE.MathUtils.lerp(s.innerGroup.position.y, s.targetInnerY, Math.min(1, dt * 10));
      }

      s.xrayAlpha = THREE.MathUtils.lerp(s.xrayAlpha, s.targetXrayAlpha, Math.min(1, dt * 8));
      const op = 1.0 - s.xrayAlpha * 0.84;
      s.bodyMat.opacity = op;
      s.ribMat.opacity = op;
      s.xrayShellMat.uniforms.uTime.value = this.time;
      s.xrayShellMat.uniforms.uAlpha.value = s.xrayAlpha;
      if (s.xrayWireMat) s.xrayWireMat.opacity = s.xrayAlpha * 0.92;

      if (s.innerGroup.visible) {
        s.innerGroup.rotation.y += dt * 2.3;
        if (s.innerGroup.userData.spark) {
          s.innerGroup.userData.spark.scale.setScalar(0.85 + Math.sin(this.time * 28) * 0.35);
        }
      }
      if (s.dblBow.visible) {
        s.dblBow.scale.setScalar(1 + Math.sin(this.time * 8) * 0.07);
      }
    }

    // 4. Nutcracker Dealer Personality, Moving Pupils & Clockwork Skull Gears!
    if (this.dealerMoodTimer > 0 && this.dealerMood !== 'defeated') {
      this.dealerMoodTimer -= dt;
      if (this.dealerMoodTimer <= 0) {
        this.dealerMood = 'idle';
        this.dealerGazeTarget.x = 0;
        this.dealerGazeTarget.y = 0;
      }
    }
    if (this.jawClackTimer > 0) {
      this.jawClackTimer = Math.max(0, this.jawClackTimer - dt);
      this.dealerJaw.position.y = -0.24 - Math.abs(Math.sin(this.time * 24)) * 0.15;
    } else {
      this.dealerJaw.position.y = THREE.MathUtils.lerp(this.dealerJaw.position.y, -0.24, Math.min(1, dt * 10));
    }
    if (this.skullGear) this.skullGear.rotation.z += dt * (this.hatBlastAnim > 0 ? 12.0 : 2.2);

    if (!this.dealerFrozen) {
      this.windKey.rotation.x += dt * (this.dealerMood === 'thinking' ? 6.0 : 1.5);
      const targetHeadRotX = this.dealerMood === 'thinking' ? 0.16 : (this.dealerMood === 'blasted' ? -0.30 : (this.dealerMood === 'defeated' ? 0.42 : Math.sin(this.time * 1.4) * 0.04));
      const targetHeadRotY = this.dealerMood === 'thinking' ? Math.sin(this.time * 3.4) * 0.20 : (this.dealerMood === 'blasted' ? Math.sin(this.time * 22) * 0.18 : Math.sin(this.time * 0.9) * 0.08);
      this.dealerHead.rotation.x = THREE.MathUtils.lerp(this.dealerHead.rotation.x, targetHeadRotX, Math.min(1, dt * 7));
      this.dealerHead.rotation.y = THREE.MathUtils.lerp(this.dealerHead.rotation.y, targetHeadRotY, Math.min(1, dt * 7));
      this.dealerGroup.rotation.z = this.dealerMood === 'defeated' ? THREE.MathUtils.lerp(this.dealerGroup.rotation.z, 0.28, Math.min(1, dt * 5)) : THREE.MathUtils.lerp(this.dealerGroup.rotation.z, 0, Math.min(1, dt * 6));

      // Expressive eyebrow angles & live moving eyes!
      const browTilt = this.dealerMood === 'thinking' || this.dealerMood === 'smug' ? -0.28 : (this.dealerMood === 'blasted' || this.dealerMood === 'shocked' ? 0.34 : -0.06);
      this.brows[0].rotation.z = browTilt;
      this.brows[1].rotation.z = -browTilt;

      const gx = this.dealerMood === 'thinking' ? Math.sin(this.time * 4.2) * 0.24 : this.dealerGazeTarget.x;
      const gy = this.dealerMood === 'thinking' ? -0.22 : this.dealerGazeTarget.y;
      for (const pg of this.pupils) {
        pg.rotation.y = THREE.MathUtils.lerp(pg.rotation.y, gx, Math.min(1, dt * 9));
        pg.rotation.x = THREE.MathUtils.lerp(pg.rotation.x, -gy, Math.min(1, dt * 9));
      }

      this.handL.position.y = 0.20 + (this.dealerMood === 'thinking' ? Math.abs(Math.sin(this.time * 9)) * 0.10 : 0);
      this.handR.position.y = 0.20 + (this.dealerMood === 'thinking' ? Math.abs(Math.cos(this.time * 9)) * 0.10 : 0);
    }

    if (this.hatBlastAnim > 0) {
      this.hatBlastAnim = Math.max(0, this.hatBlastAnim - dt * 1.15);
      const u = 1 - this.hatBlastAnim;
      if (this.dealerMood === 'defeated') {
        this.dealerHat.position.set(u * 1.4, 0.44 + Math.sin(u * Math.PI) * 1.8 - u * 1.6, -u * 0.8);
        this.dealerHat.rotation.z = u * -3.8;
      } else {
        this.dealerHat.position.set(Math.sin(u * Math.PI) * 0.22, 0.44 + Math.sin(u * Math.PI) * 1.55, 0);
        this.dealerHat.rotation.z = Math.sin(u * Math.PI * 2) * 0.95;
        if (this.hatBlastAnim === 0) {
          this.dealerHat.position.set(0, 0.44, 0);
          this.dealerHat.rotation.z = 0.10;
        }
      }
    }

    // 5. X-Ray Monocle, Candy Hook & Golden Polarity Bell Animations
    if (this.monocleAnim.active) {
      this.monocleAnim.t += dt;
      const t = this.monocleAnim.t;
      const fromZ = this.monocleAnim.isDealer ? -1.4 : 2.9;
      const holdPos = new THREE.Vector3(0, 0.56, this.monocleAnim.isDealer ? 0.58 : 1.78);
      if (t < 0.35) {
        const u = t / 0.35;
        this.monocleGroup.position.lerpVectors(new THREE.Vector3(0.9, 1.3, fromZ), holdPos, 1 - Math.pow(1 - u, 3));
      } else if (t < 1.25) {
        this.monocleGroup.position.set(Math.sin(t * 7) * 0.05, holdPos.y + Math.cos(t * 5) * 0.03, holdPos.z);
      } else if (t < 1.55) {
        const u = (t - 1.25) / 0.30;
        this.monocleGroup.position.lerpVectors(holdPos, new THREE.Vector3(1.2, 1.6, fromZ), u * u);
      } else {
        this.monocleAnim.active = false;
        this.monocleGroup.visible = false;
      }
    }

    if (this.bellAnim.active) {
      this.bellAnim.t += dt;
      const t = this.bellAnim.t;
      if (t < 0.85) {
        this.invertBellGroup.position.set(0, 1.05 + Math.sin(t * 8) * 0.08, 1.33);
        this.invertBellGroup.rotation.z = Math.sin(t * 34) * 0.42;
      } else {
        this.bellAnim.active = false;
        this.invertBellGroup.visible = false;
      }
    }

    if (this.hookAnim.active) {
      this.hookAnim.t += dt;
      const t = this.hookAnim.t;
      const box = this.hookAnim.targetBox;
      if (t < 0.28) {
        const u = t / 0.28;
        this.hookGroup.position.set(2.4 - u * 1.75, 0.55, 1.35);
      } else if (t < 0.95) {
        const u = (t - 0.28) / 0.67;
        this.hookGroup.position.set(0.65 + u * 2.8, 0.55 + u * 1.4, 1.35);
        if (box) {
          box.group.position.set(u * 2.5, 0.17 + Math.sin(u * Math.PI) * 1.65, 1.35 + u * 0.3);
          box.group.rotation.z = -u * 2.2;
        }
      } else {
        this.hookAnim.active = false;
        this.hookGroup.visible = false;
        if (box && box.group.parent) box.group.parent.remove(box.group);
        if (this.hookAnim.onDone) this.hookAnim.onDone();
      }
    }

    if (this.slideBoxAnim) {
      const a = this.slideBoxAnim;
      a.t += dt;
      if (a.t < 0.42) {
        const u = a.t / 0.42;
        const ease = 1 - Math.pow(1 - u, 3);
        a.slot.group.position.lerpVectors(a.startPos, a.endPos, ease);
        a.slot.group.position.y += Math.sin(u * Math.PI) * 0.45;
      } else if (a.t < 0.84) {
        a.slot.group.position.copy(a.endPos);
        a.slot.group.position.x += Math.sin(a.t * 58) * 0.045;
        a.slot.targetLidAngle = -0.18;
      } else if (!a.popped) {
        a.popped = true;
        a.slot.group.position.copy(a.endPos);
        a.slot.targetLidAngle = -2.05;
        a.slot.innerGroup.visible = true;
        if (a.slot.type === 'nice') {
          this.spawnGoldBurst(a.endPos.clone().add(new THREE.Vector3(0, 0.45, 0)));
        }
        if (a.onImpact) a.onImpact();
      } else if (a.t < 1.55) {
        if (a.slot.type === 'nice') {
          a.slot.innerGroup.position.y = Math.min(1.05, a.slot.innerGroup.position.y + dt * 1.2);
        }
      } else {
        if (a.slot.group.parent) a.slot.group.parent.remove(a.slot.group);
        this.slideBoxAnim = null;
      }
    }

    // 6. Particles & 3D Shards
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.t += dt;
      if (p.t >= p.ttl) {
        this.root.remove(p.sprite);
        this.particles.splice(i, 1);
        continue;
      }
      if (!p.isSmoke) p.vel.y -= 7.2 * dt;
      else p.vel.multiplyScalar(Math.pow(0.25, dt));
      p.sprite.position.addScaledVector(p.vel, dt);
      p.sprite.material.opacity = (p.isSmoke ? 0.85 : 1.0) * (1 - p.t / p.ttl);
    }

    for (let i = this.shards3D.length - 1; i >= 0; i--) {
      const s = this.shards3D[i];
      s.t += dt;
      if (s.t >= s.ttl) {
        this.root.remove(s.mesh);
        this.shards3D.splice(i, 1);
        continue;
      }
      s.vel.y -= 9.5 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      if (s.mesh.position.y < 0.06) {
        s.mesh.position.y = 0.06;
        s.vel.y *= -0.35;
        s.vel.x *= 0.72;
        s.vel.z *= 0.72;
      }
      s.mesh.rotation.x += s.spin.x * dt;
      s.mesh.rotation.y += s.spin.y * dt;
      s.mesh.scale.setScalar(Math.max(0.01, 1 - s.t / s.ttl));
    }
  }
}
