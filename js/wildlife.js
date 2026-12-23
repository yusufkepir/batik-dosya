// BATIK DOSYA — Derin Deniz Ekosistemi: InstancedMesh Balık Sürüleri, Biyolüminesan Denizanaları ve Baca Kabarcıkları
import * as THREE from '../vendor/three.module.min.js';
import { getTerrainHeight } from './world.js';

export class DeepSeaWildlife {
  constructor(scene, vents = []) {
    this.scene = scene;
    this.vents = vents;
    this.fishData = [];
    this.jellyfish = [];
    this.ventBubbles = [];
    this.dummy = new THREE.Object3D();

    this._createFishSchools();
    this._createJellyfish();
    this._createVentBubblePlumes();
  }

  _createFishSchools() {
    // 3 distinct schools around sunken city landmarks (total 165 sleek silver-cyan fish)
    const schools = [
      { cx: 16, cz: -14, cy: 7.5, radius: 11, count: 60 },
      { cx: -22, cz: 14, cy: 8.5, radius: 13, count: 55 },
      { cx: 6, cz: 22, cy: 6.5, radius: 10, count: 50 }
    ];
    const total = schools.reduce((acc, s) => acc + s.count, 0);

    // Sleek elongated fish silhouette
    const fishGeom = new THREE.ConeGeometry(0.16, 0.88, 5);
    fishGeom.rotateX(Math.PI / 2);
    fishGeom.scale(0.65, 1.0, 1.0);

    const fishMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0e7490,
      emissiveIntensity: 0.75,
      metalness: 0.75,
      roughness: 0.22
    });

    this.fishMesh = new THREE.InstancedMesh(fishGeom, fishMat, total);
    this.fishMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    let idx = 0;
    schools.forEach((sc, sIdx) => {
      for (let i = 0; i < sc.count; i++) {
        const angle = (i / sc.count) * Math.PI * 2 + Math.random() * 0.5;
        const r = sc.radius * (0.45 + Math.random() * 0.7);
        const y = sc.cy + (Math.random() - 0.5) * 3.8;
        this.fishData.push({
          idx: idx++,
          school: sIdx,
          cx: sc.cx,
          cz: sc.cz,
          baseY: y,
          orbitR: r,
          angle,
          speed: 0.32 + Math.random() * 0.24,
          phase: Math.random() * Math.PI * 2,
          scale: 0.75 + Math.random() * 0.6,
          pos: new THREE.Vector3(sc.cx + Math.cos(angle) * r, y, sc.cz + Math.sin(angle) * r),
          fleeVel: new THREE.Vector3()
        });
      }
    });

    this.scene.add(this.fishMesh);
  }

  _createJellyfish() {
    const palette = [0x38bdf8, 0xc084fc, 0x2dd4bf, 0xf472b6];
    const spots = [
      [12, 10, -8], [-15, 11, -18], [26, 9, 10], [-28, 12, 6],
      [2, 13, -24], [-10, 9, 26], [30, 11, -22], [-34, 10, -10],
      [18, 12, 22], [-4, 14, 14], [22, 8, -2], [-20, 11, -2]
    ];

    spots.forEach(([x, y, z], idx) => {
      const col = palette[idx % palette.length];
      const grp = new THREE.Group();
      grp.position.set(x, y, z);

      // Translucent pulsing bell
      const bell = new THREE.Mesh(
        new THREE.SphereGeometry(0.85, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.5,
          transparent: true,
          opacity: 0.62,
          roughness: 0.15,
          side: THREE.DoubleSide
        })
      );
      grp.add(bell);

      // Glowing inner core
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(0.32, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      core.position.y = 0.25;
      grp.add(core);

      // Trailing tentacles
      const tentMat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45 });
      for (let t = 0; t < 4; t++) {
        const ta = (t / 4) * Math.PI * 2;
        const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.015, 2.2, 5), tentMat);
        tent.position.set(Math.cos(ta) * 0.32, -1.0, Math.sin(ta) * 0.32);
        grp.add(tent);
      }

      grp.userData = { baseY: y, phase: idx * 1.15, bell };
      this.scene.add(grp);
      this.jellyfish.push(grp);
    });
  }

  _createVentBubblePlumes() {
    const countPerVent = 22;
    const total = this.vents.length * countPerVent;
    if (total === 0) return;

    const positions = new Float32Array(total * 3);
    this.bubbleMeta = [];

    let k = 0;
    this.vents.forEach((v) => {
      const baseY = getTerrainHeight(v.x, v.z) + 0.8;
      for (let i = 0; i < countPerVent; i++) {
        const h = Math.random() * 14;
        positions[k * 3] = v.x + (Math.random() - 0.5) * 1.4;
        positions[k * 3 + 1] = baseY + h;
        positions[k * 3 + 2] = v.z + (Math.random() - 0.5) * 1.4;
        this.bubbleMeta.push({
          vx: v.x,
          vz: v.z,
          baseY,
          speed: 2.2 + Math.random() * 2.0,
          sway: Math.random() * Math.PI * 2
        });
        k++;
      }
    });

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xfdba74,
      size: 0.38,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });

    this.bubblePoints = new THREE.Points(geom, mat);
    this.scene.add(this.bubblePoints);
  }

  update(dt, elapsed, rovPos = null) {
    // 1. Update InstancedMesh Fish Schools (smooth schooling + flee from ROV submarine!)
    for (let i = 0; i < this.fishData.length; i++) {
      const f = this.fishData[i];
      f.angle += dt * f.speed;
      const desiredX = f.cx + Math.cos(f.angle) * f.orbitR;
      const desiredZ = f.cz + Math.sin(f.angle) * f.orbitR;
      const desiredY = f.baseY + Math.sin(elapsed * 1.7 + f.phase) * 0.9;

      // Gentle flee impulse if ROV swims right into the school
      if (rovPos) {
        const dx = f.pos.x - rovPos.x;
        const dy = f.pos.y - rovPos.y;
        const dz = f.pos.z - rovPos.z;
        const dSq = dx * dx + dy * dy + dz * dz;
        if (dSq < 64 && dSq > 0.01) {
          const inv = 1 / Math.sqrt(dSq);
          f.fleeVel.x += dx * inv * dt * 16;
          f.fleeVel.y += dy * inv * dt * 8;
          f.fleeVel.z += dz * inv * dt * 16;
        }
      }
      f.fleeVel.multiplyScalar(Math.exp(-dt * 2.8));

      const prevX = f.pos.x;
      const prevZ = f.pos.z;
      f.pos.x += (desiredX - f.pos.x) * Math.min(1, dt * 2.2) + f.fleeVel.x * dt;
      f.pos.y += (desiredY - f.pos.y) * Math.min(1, dt * 2.2) + f.fleeVel.y * dt;
      f.pos.z += (desiredZ - f.pos.z) * Math.min(1, dt * 2.2) + f.fleeVel.z * dt;

      const heading = Math.atan2(f.pos.x - prevX, f.pos.z - prevZ);
      const wiggle = Math.sin(elapsed * 11.0 + f.phase) * 0.16;

      this.dummy.position.copy(f.pos);
      this.dummy.rotation.set(0, heading + wiggle, 0);
      this.dummy.scale.setScalar(f.scale);
      this.dummy.updateMatrix();
      this.fishMesh.setMatrixAt(f.idx, this.dummy.matrix);
    }
    this.fishMesh.instanceMatrix.needsUpdate = true;

    // 2. Pulse Bioluminescent Jellyfish
    this.jellyfish.forEach((j) => {
      const p = elapsed * 1.6 + j.userData.phase;
      const pulse = Math.sin(p);
      j.position.y = j.userData.baseY + Math.sin(p * 0.5) * 1.4;
      j.userData.bell.scale.set(1 + pulse * 0.14, 1 - pulse * 0.12, 1 + pulse * 0.14);
      j.rotation.y += dt * 0.25;
    });

    // 3. Rise Hydrothermal Vent Bubble Plumes
    if (this.bubblePoints) {
      const arr = this.bubblePoints.geometry.attributes.position.array;
      for (let i = 0; i < this.bubbleMeta.length; i++) {
        const m = this.bubbleMeta[i];
        arr[i * 3 + 1] += dt * m.speed;
        arr[i * 3] = m.vx + Math.sin(elapsed * 2.5 + m.sway + arr[i * 3 + 1] * 0.4) * 0.85;
        arr[i * 3 + 2] = m.vz + Math.cos(elapsed * 2.1 + m.sway + arr[i * 3 + 1] * 0.4) * 0.85;
        if (arr[i * 3 + 1] > m.baseY + 15) {
          arr[i * 3 + 1] = m.baseY + 0.3;
        }
      }
      this.bubblePoints.geometry.attributes.position.needsUpdate = true;
    }
  }
}
