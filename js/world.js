// BATIK DOSYA — Nova Pelagos 3D Su Altı Dünyası, GLSL Kostik + Sonar Shader, Enkazlar ve ROV Dronları
import * as THREE from '../vendor/three.module.min.js';

export function getTerrainHeight(x, z) {
  const dist = Math.hypot(x, z);
  // Keep central plaza relatively flat for colony hub
  const flatMask = Math.min(1, Math.max(0, (dist - 12) / 18));
  const h =
    Math.sin(x * 0.055) * Math.cos(z * 0.055) * 2.4 +
    Math.sin(x * 0.13 + z * 0.09) * 0.85 +
    Math.max(0, (dist - 58) * 0.18);
  return h * flatMask;
}

export class UnderwaterWorld {
  constructor(scene) {
    this.scene = scene;
    this.vents = [
      { x: 14, z: 12 },
      { x: -18, z: -12 },
      { x: 26, z: -30 },
      { x: -34, z: 16 },
      { x: 6, z: 34 }
    ];
    this.evidenceMarkers = new Map();
    this.rovs = [];
    this.godRays = [];
    this.sonarUniforms = {
      uTime: { value: 0 },
      uSonarOrigin: { value: new THREE.Vector3(0, 0, 0) },
      uSonarRadius: { value: -10 },
      uSonarAlpha: { value: 0 }
    };

    this._setupAtmosphere();
    this._createSeabed();
    this._createGodRays();
    this._createParticles();
    this._createSunkenRuins();
    this._createHydrothermalVents();
    this._createROVs();
  }

  _setupAtmosphere() {
    this.scene.background = new THREE.Color(0x03111c);
    this.scene.fog = new THREE.FogExp2(0x041826, 0.0125);

    // Deep abyssal ambient + hemisphere lighting
    const hemi = new THREE.HemisphereLight(0x1e607a, 0x050e17, 1.05);
    this.scene.add(hemi);

    // Filtered sunlight from ocean surface above (shadowMap disabled for high WebGL FPS)
    const sun = new THREE.DirectionalLight(0x5eead4, 1.45);
    sun.position.set(28, 75, 22);
    this.scene.add(sun);

    // Subtle abyssal rim light from opposite canyon
    const rim = new THREE.DirectionalLight(0x0284c7, 0.6);
    rim.position.set(-40, 30, -35);
    this.scene.add(rim);
  }

  _createSeabed() {
    const geom = new THREE.PlaneGeometry(190, 190, 58, 58);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, getTerrainHeight(x, z));
    }
    geom.computeVertexNormals();

    // Custom GLSL Seabed with animated underwater caustics + live 3D Sonar shockwave ring
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        ...this.sonarUniforms,
        uFogColor: { value: new THREE.Color(0x041826) },
        uFogDensity: { value: 0.0125 }
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSonarOrigin;
        uniform float uSonarRadius;
        uniform float uSonarAlpha;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        float causticPattern(vec2 uv, float t) {
          vec2 p = uv * 0.14;
          float c1 = sin(p.x * 3.1 + t * 0.9 + cos(p.y * 2.7 - t * 0.7));
          float c2 = cos(p.x * 2.3 - t * 0.6 + sin(p.y * 3.5 + t * 1.1));
          float v = pow(abs(c1 + c2) * 0.5, 3.2);
          return smoothstep(0.18, 0.92, v);
        }

        void main() {
          // Base abyssal silt & basalt rock blend
          vec3 lightDir = normalize(vec3(0.35, 0.88, 0.28));
          float diff = max(dot(vNormal, lightDir), 0.15);

          float slope = 1.0 - clamp(vNormal.y, 0.0, 1.0);
          vec3 silt = vec3(0.035, 0.095, 0.135);
          vec3 rock = vec3(0.055, 0.075, 0.095);
          vec3 baseColor = mix(silt, rock, smoothstep(0.08, 0.35, slope)) * (0.55 + diff * 0.9);

          // Subtle submerged Art-Deco plaza grid near center
          float centerDist = length(vWorldPos.xz);
          if (centerDist < 16.0) {
            vec2 g = abs(fract(vWorldPos.xz * 0.25 - 0.5) - 0.5) / 0.04;
            float line = 1.0 - min(min(g.x, g.y), 1.0);
            float fade = 1.0 - smoothstep(10.0, 16.0, centerDist);
            baseColor += vec3(0.04, 0.12, 0.16) * line * fade;
          }

          // Animated underwater caustics
          float caust = causticPattern(vWorldPos.xz, uTime) * max(vNormal.y, 0.0);
          baseColor += vec3(0.06, 0.24, 0.30) * caust * 0.75;

          // Live 3D Sonar Shockwave Ring
          if (uSonarAlpha > 0.001) {
            float d = length(vWorldPos.xz - uSonarOrigin.xz);
            float ring = exp(-pow((d - uSonarRadius) * 0.42, 2.0));
            float trail = smoothstep(uSonarRadius - 12.0, uSonarRadius, d) * step(d, uSonarRadius);
            vec3 sonarCol = vec3(0.15, 0.95, 0.92);
            baseColor += sonarCol * (ring * 1.45 + trail * 0.18) * uSonarAlpha;
          }

          // Exponential underwater fog
          float distCam = length(cameraPosition - vWorldPos);
          float fogFactor = 1.0 - exp(-pow(distCam * uFogDensity, 2.0));
          vec3 finalCol = mix(baseColor, uFogColor, clamp(fogFactor, 0.0, 1.0));

          gl_FragColor = vec4(finalCol, 1.0);
        }
      `
    });

    this.seabed = new THREE.Mesh(geom, mat);
    this.seabed.receiveShadow = true;
    this.seabed.name = 'seabed';
    this.scene.add(this.seabed);
  }

  _createGodRays() {
    const rayMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.032,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    const positions = [
      [18, 22, -12], [-22, 25, 10], [4, 28, -28], [-12, 24, -22], [30, 22, 18], [-28, 26, -18]
    ];
    positions.forEach(([x, y, z], idx) => {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(7 + idx * 0.8, 56, 12, 1, true), rayMat.clone());
      cone.position.set(x, y, z);
      cone.rotation.z = -0.18;
      cone.rotation.x = 0.08;
      cone.userData.phase = idx * 1.3;
      this.scene.add(cone);
      this.godRays.push(cone);
    });
  }

  _createParticles() {
    const count = 420;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const cCyan = new THREE.Color(0x67e8f9);
    const cAmber = new THREE.Color(0xfde68a);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 140;
      positions[i * 3 + 1] = Math.random() * 34 + 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 140;
      const col = Math.random() < 0.78 ? cCyan : cAmber;
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.34,
      vertexColors: true,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.particles = new THREE.Points(geom, mat);
    this.scene.add(this.particles);
  }

  _createSunkenRuins() {
    const stoneMat = new THREE.MeshStandardMaterial({
      color: 0x152330,
      roughness: 0.86,
      metalness: 0.22
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x6e5c3e,
      roughness: 0.45,
      metalness: 0.68
    });
    const darkWinMat = new THREE.MeshStandardMaterial({
      color: 0x07121c,
      roughness: 0.25,
      metalness: 0.8
    });
    const faintLitWinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 1.25,
      roughness: 0.2
    });

    // 1. Iconic Sunken Art-Deco Clocktower (frozen at 02:14)
    const clockGroup = new THREE.Group();
    const cx = 22, cz = -18;
    clockGroup.position.set(cx, getTerrainHeight(cx, cz) - 0.5, cz);
    clockGroup.rotation.z = 0.2;
    clockGroup.rotation.x = -0.1;

    const towerBase = new THREE.Mesh(new THREE.BoxGeometry(5.6, 4.5, 5.6), stoneMat);
    towerBase.position.y = 2.2;
    clockGroup.add(towerBase);

    const towerBody = new THREE.Mesh(new THREE.BoxGeometry(4.4, 12.5, 4.4), stoneMat);
    towerBody.position.y = 9.5;
    clockGroup.add(towerBody);

    // Brass Art-Deco vertical corner ribs
    [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]].forEach(([rx, rz]) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.32, 12.6, 0.32), trimMat);
      rib.position.set(rx, 9.5, rz);
      clockGroup.add(rib);
    });

    const crown = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 3.2), trimMat);
    crown.position.y = 16.8;
    clockGroup.add(crown);

    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 6.2, 4), trimMat);
    spire.rotation.y = Math.PI / 4;
    spire.position.y = 21.0;
    clockGroup.add(spire);

    // Glowing clockface with actual frozen hands at 02:14
    const face = new THREE.Mesh(
      new THREE.CircleGeometry(1.55, 24),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    face.position.set(0, 12.8, 2.25);
    clockGroup.add(face);

    const handMat = new THREE.MeshBasicMaterial({ color: 0x04111c });
    const hourHand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.08), handMat);
    hourHand.position.set(0.32, 13.0, 2.3);
    hourHand.rotation.z = -1.1; // ~2 o'clock
    clockGroup.add(hourHand);

    const minHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.25, 0.08), handMat);
    minHand.position.set(0.55, 12.85, 2.32);
    minHand.rotation.z = -1.46; // ~14 minutes
    clockGroup.add(minHand);

    this.scene.add(clockGroup);

    // 2. Stepped Art-Deco Ziggurat Skyscrapers with recessed window strips
    const ruins = [
      { x: -28, z: -26, w: 7.2, h: 15, d: 6.2, rx: 0.16, rz: -0.22 },
      { x: -34, z: 24, w: 8.2, h: 13.5, d: 7.2, rx: -0.14, rz: 0.15 },
      { x: 35, z: 20, w: 6.8, h: 17, d: 6.8, rx: 0.18, rz: 0.2 },
      { x: 40, z: -8, w: 7.2, h: 12, d: 5.5, rx: -0.2, rz: -0.1 },
      { x: 6, z: -42, w: 9.2, h: 9.5, d: 5.2, rx: 0.14, rz: 0.1 },
      { x: -16, z: 38, w: 6.4, h: 14, d: 6.4, rx: -0.16, rz: -0.18 },
      { x: 24, z: 40, w: 8.2, h: 11.5, d: 6.2, rx: 0.1, rz: 0.22 }
    ];

    ruins.forEach((r, rIdx) => {
      const bGrp = new THREE.Group();
      bGrp.position.set(r.x, getTerrainHeight(r.x, r.z) + r.h * 0.28, r.z);
      bGrp.rotation.set(r.rx, rIdx * 0.65, r.rz);

      const main = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, r.d), stoneMat);
      main.castShadow = true;
      main.receiveShadow = true;
      bGrp.add(main);

      // Stepped ziggurat upper tier + brass cornice
      const tier2 = new THREE.Mesh(new THREE.BoxGeometry(r.w * 0.72, r.h * 0.28, r.d * 0.72), stoneMat);
      tier2.position.y = r.h * 0.62;
      bGrp.add(tier2);

      const band = new THREE.Mesh(new THREE.BoxGeometry(r.w + 0.55, 0.55, r.d + 0.55), trimMat);
      band.position.y = r.h * 0.46;
      bGrp.add(band);

      // Recessed Art-Deco window rows (some faintly glowing emergency amber)
      for (let row = 0; row < 3; row++) {
        for (let col = -1; col <= 1; col++) {
          const isLit = (rIdx + row + col) % 5 === 0;
          const win = new THREE.Mesh(
            new THREE.BoxGeometry(1.1, 1.8, 0.14),
            isLit ? faintLitWinMat : darkWinMat
          );
          win.position.set(col * (r.w * 0.26), (row - 1) * (r.h * 0.24), r.d * 0.5 + 0.04);
          bGrp.add(win);
        }
      }

      // Roof radio antenna
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 4.2, 6), trimMat);
      ant.position.y = r.h * 0.76 + 2.0;
      bGrp.add(ant);

      this.scene.add(bGrp);
    });

    // 3. Old Harbor Dam Wall with Sluice Gates & Sabotaged Valve #4
    const damGrp = new THREE.Group();
    damGrp.position.set(-46, getTerrainHeight(-46, 2) + 4.2, 2);
    damGrp.rotation.set(0.06, 0.12, -0.1);
    const damWall = new THREE.Mesh(new THREE.BoxGeometry(5.2, 10.5, 22), stoneMat);
    damGrp.add(damWall);
    [-6, 0, 6].forEach((oz, i) => {
      const gate = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.4, 3.2), i === 1 ? trimMat : darkWinMat);
      gate.position.set(0, -1.5, oz);
      damGrp.add(gate);
    });
    this.scene.add(damGrp);

    // 4. Collapsed Grand Viaduct Bridge (pillars + slanted broken roadway deck)
    for (let i = 0; i < 4; i++) {
      const ax = -22 + i * 7.5;
      const az = -32 + i * 2.5;
      const py = getTerrainHeight(ax, az);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.35, 9.0, 8), stoneMat);
      pillar.position.set(ax, py + 3.8, az);
      pillar.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.1;
      this.scene.add(pillar);

      if (i < 3) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.85, 3.6), stoneMat);
        deck.position.set(ax + 3.6, py + 7.8 - (i === 1 ? 1.8 : 0), az + 1.2);
        deck.rotation.set(0.08, -0.32, i === 1 ? -0.28 : 0.05);
        this.scene.add(deck);
      }
    }

    // 5. Submerged Art-Deco Streetlamps along the sunken avenue
    const lampCoords = [
      [11, -9], [16, -13], [-11, -10], [-16, -14], [-12, 12], [13, 13]
    ];
    lampCoords.forEach(([lx, lz], idx) => {
      const ly = getTerrainHeight(lx, lz);
      const lamp = new THREE.Group();
      lamp.position.set(lx, ly, lz);
      lamp.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.14;

      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 4.4, 6), trimMat);
      post.position.y = 2.2;
      lamp.add(post);

      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 8),
        new THREE.MeshBasicMaterial({ color: idx % 2 === 0 ? 0x38bdf8 : 0xfbbf24 })
      );
      bulb.position.y = 4.55;
      lamp.add(bulb);
      this.scene.add(lamp);
    });

    // 6. Tilted Sunken Cargo Shipwreck near North Pier
    const ship = new THREE.Group();
    ship.position.set(10, getTerrainHeight(10, -36) + 1.2, -36);
    ship.rotation.set(0.14, 0.72, 0.34);
    const shipHull = new THREE.Mesh(new THREE.BoxGeometry(13.5, 3.2, 4.4), stoneMat);
    ship.add(shipHull);
    const shipBridge = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.4, 3.4), trimMat);
    shipBridge.position.set(-2.5, 2.8, 0);
    ship.add(shipBridge);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 2.8, 8), darkWinMat);
    funnel.position.set(1.2, 2.9, 0);
    ship.add(funnel);
    this.scene.add(ship);
  }

  _createHydrothermalVents() {
    this.ventMeshes = [];
    this.vents.forEach((v) => {
      const y = getTerrainHeight(v.x, v.z);
      const grp = new THREE.Group();
      grp.position.set(v.x, y, v.z);

      // Rocky chimney mound
      const mound = new THREE.Mesh(
        new THREE.ConeGeometry(2.6, 2.2, 9, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.95 })
      );
      mound.position.y = 0.9;
      grp.add(mound);

      // Glowing magma vent core
      const glow = new THREE.Mesh(
        new THREE.CircleGeometry(1.3, 12),
        new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.85 })
      );
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.45;
      grp.add(glow);

      // Zero-cost emissive vent halo instead of per-vent PointLight
      this.scene.add(grp);
      this.ventMeshes.push({ grp, glow });
    });
  }

  _createROVs() {
    for (let i = 0; i < 2; i++) {
      const rov = new THREE.Group();
      const hull = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.45, 1.0, 6, 10),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.65, roughness: 0.3 })
      );
      hull.rotation.x = Math.PI / 2;
      rov.add(hull);

      // Glowing forward cockpit dome
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.4, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0x67e8f9 })
      );
      dome.position.z = 0.68;
      rov.add(dome);

      // Volumetric headlight cone
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(1.5, 5.5, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xbae6fd,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.z = 3.4;
      rov.add(beam);

      rov.position.set(i === 0 ? 8 : -8, 6.5, i === 0 ? 6 : -6);
      rov.userData = {
        angle: i * Math.PI,
        orbitRadius: 11 + i * 5,
        target: null
      };
      this.scene.add(rov);
      this.rovs.push(rov);
    }
  }

  registerEvidenceSites(sites) {
    sites.forEach((site) => {
      const y = getTerrainHeight(site.pos.x, site.pos.z);
      const grp = new THREE.Group();
      grp.position.set(site.pos.x, y, site.pos.z);
      grp.userData.evidenceId = site.id;

      // Buried artifact wreckage mound (always subtly there, lights up when scanned)
      const wreck = new THREE.Mesh(
        new THREE.DodecahedronGeometry(1.6, 0),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85, metalness: 0.3 })
      );
      wreck.scale.set(1.3, 0.55, 1.1);
      wreck.position.y = 0.35;
      grp.add(wreck);

      // Forensic holographic beacon ring (hidden until Sonar reveals it)
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(2.6, 0.14, 8, 28),
        new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.0 })
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.7;
      grp.add(ring);

      // Vertical sonar signal beam
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.18, 0.55, 12, 10, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0x22d3ee,
          transparent: true,
          opacity: 0.0,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        })
      );
      pillar.position.y = 6.2;
      grp.add(pillar);

      this.scene.add(grp);
      this.evidenceMarkers.set(site.id, { grp, ring, pillar, state: 'hidden' });
    });
  }

  setEvidenceVisualState(id, state) {
    const m = this.evidenceMarkers.get(id);
    if (!m) return;
    m.state = state;
    if (state === 'revealed') {
      m.ring.material.color.setHex(0x22d3ee);
      m.pillar.material.color.setHex(0x22d3ee);
    } else if (state === 'excavating') {
      m.ring.material.color.setHex(0xc084fc);
      m.pillar.material.color.setHex(0xc084fc);
    } else if (state === 'recovered') {
      m.ring.material.color.setHex(0x34d399);
      m.pillar.material.opacity = 0.0;
      m.ring.material.opacity = 0.45;
    }
  }

  triggerSonarPulse(origin, maxRadius) {
    this.sonarUniforms.uSonarOrigin.value.copy(origin);
    this.sonarUniforms.uSonarRadius.value = 0.5;
    this.sonarUniforms.uSonarAlpha.value = 1.0;
    this._sonarMaxRadius = maxRadius;
    this._sonarActive = true;
  }

  update(dt, elapsed, activeExcavationTargets = []) {
    this.sonarUniforms.uTime.value = elapsed;

    // Update sonar shockwave
    if (this._sonarActive) {
      this.sonarUniforms.uSonarRadius.value += dt * 36;
      const prog = this.sonarUniforms.uSonarRadius.value / this._sonarMaxRadius;
      this.sonarUniforms.uSonarAlpha.value = Math.max(0, 1.0 - prog);
      if (prog >= 1.0) {
        this._sonarActive = false;
        this.sonarUniforms.uSonarAlpha.value = 0;
      }
    }

    // Drift god rays softly
    this.godRays.forEach((ray) => {
      ray.material.opacity = 0.025 + Math.sin(elapsed * 0.65 + ray.userData.phase) * 0.014;
    });

    // Rise micro-bubbles & drift bioluminescent plankton
    const pArr = this.particles.geometry.attributes.position.array;
    for (let i = 0; i < pArr.length; i += 3) {
      pArr[i + 1] += dt * 0.45;
      pArr[i] += Math.sin(elapsed * 0.5 + i) * dt * 0.18;
      if (pArr[i + 1] > 35) pArr[i + 1] = 0.5;
    }
    this.particles.geometry.attributes.position.needsUpdate = true;

    // Pulse hydrothermal vents
    this.ventMeshes.forEach((v, idx) => {
      const pulse = 0.75 + Math.sin(elapsed * 2.6 + idx * 1.4) * 0.25;
      v.glow.scale.setScalar(0.92 + pulse * 0.16);
    });

    // Animate evidence beacons
    this.evidenceMarkers.forEach((m) => {
      if (m.state === 'revealed' || m.state === 'excavating') {
        const speed = m.state === 'excavating' ? 4.5 : 2.2;
        const p = 0.5 + 0.5 * Math.sin(elapsed * speed);
        m.ring.material.opacity = 0.45 + p * 0.45;
        m.ring.scale.setScalar(0.95 + p * 0.16);
        m.pillar.material.opacity = 0.14 + p * 0.18;
      }
    });

    // Update autonomous ROV submarines
    this.rovs.forEach((rov, idx) => {
      const targetPos = activeExcavationTargets[idx % Math.max(1, activeExcavationTargets.length)];
      if (targetPos) {
        const desired = new THREE.Vector3(
          targetPos.x + Math.cos(elapsed * 0.9 + idx * 3) * 3.5,
          getTerrainHeight(targetPos.x, targetPos.z) + 5.0 + Math.sin(elapsed * 1.8) * 0.5,
          targetPos.z + Math.sin(elapsed * 0.9 + idx * 3) * 3.5
        );
        rov.position.lerp(desired, Math.min(1, dt * 1.4));
        rov.lookAt(targetPos.x, getTerrainHeight(targetPos.x, targetPos.z) + 0.5, targetPos.z);
      } else {
        rov.userData.angle += dt * (0.28 + idx * 0.08);
        const r = rov.userData.orbitRadius;
        const nx = Math.cos(rov.userData.angle) * r;
        const nz = Math.sin(rov.userData.angle) * r;
        const ny = 6.5 + Math.sin(elapsed * 1.2 + idx * 2) * 1.1;
        const nextPos = new THREE.Vector3(nx, ny, nz);
        rov.lookAt(nextPos);
        rov.position.lerp(nextPos, Math.min(1, dt * 2.5));
      }
    });
  }
}
