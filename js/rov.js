// BATIK DOSYA — 1. Şahıs ROV Denizaltı Dalış Modu (6-DOF Fizik, Projektör, Lazer Adli Tarayıcı)
import * as THREE from '../vendor/three.module.min.js';
import { getTerrainHeight } from './world.js';

export class ROVController {
  constructor(scene, camera, sound) {
    this.scene = scene;
    this.camera = camera;
    this.sound = sound;

    this.active = false;
    this.position = new THREE.Vector3(0, 8.5, 14);
    this.velocity = new THREE.Vector3();
    this.yaw = 0; // radians (0 = looking -Z)
    this.pitch = -0.14;
    this.roll = 0;
    this.spotlightOn = true;
    this.isDraggingLook = false;
    this.lastMouse = { x: 0, y: 0 };
    this.isScanning = false;
    this.lockedSite = null;

    this._createRig();
  }

  _createRig() {
    // High-power ROV twin underwater spotlight attached to camera direction
    this.spotLight = new THREE.SpotLight(0xa5f3fc, 0, 58, Math.PI / 5.2, 0.55, 1.35);
    this.spotTarget = new THREE.Object3D();
    this.scene.add(this.spotLight);
    this.scene.add(this.spotTarget);
    this.spotLight.target = this.spotTarget;

    // Subtle cockpit fill light
    this.fillLight = new THREE.PointLight(0x38bdf8, 0, 14, 1.8);
    this.scene.add(this.fillLight);

    // 3D Forensic Laser Scan Beam (line + impact ring)
    const beamGeom = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -5)
    ]);
    const beamMat = new THREE.LineBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.9
    });
    this.scanBeam = new THREE.Line(beamGeom, beamMat);
    this.scanBeam.visible = false;
    this.scene.add(this.scanBeam);

    this.scanImpact = new THREE.Mesh(
      new THREE.RingGeometry(0.6, 1.35, 24),
      new THREE.MeshBasicMaterial({
        color: 0xc084fc,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85
      })
    );
    this.scanImpact.rotation.x = -Math.PI / 2;
    this.scanImpact.visible = false;
    this.scene.add(this.scanImpact);
  }

  enter(startPos) {
    this.active = true;
    if (startPos) {
      this.position.set(startPos.x, Math.max(getTerrainHeight(startPos.x, startPos.z) + 5.5, 7.5), startPos.z + 10);
    }
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.15;
    this.roll = 0;
    this.spotlightOn = true;
    this._syncLights();
    this.sound.playCockpitSwitch(true);
  }

  exit() {
    this.active = false;
    this.isDraggingLook = false;
    this.isScanning = false;
    this.lockedSite = null;
    this.spotLight.intensity = 0;
    this.fillLight.intensity = 0;
    this.scanBeam.visible = false;
    this.scanImpact.visible = false;
    this.sound.setThrusterLevel(0);
    this.sound.setScannerActive(false);
    this.sound.playCockpitSwitch(false);
  }

  toggleSpotlight() {
    this.spotlightOn = !this.spotlightOn;
    this.sound.playClick();
    this._syncLights();
    return this.spotlightOn;
  }

  _syncLights() {
    if (!this.active) return;
    this.spotLight.intensity = this.spotlightOn ? 75 : 0;
    this.fillLight.intensity = this.spotlightOn ? 8 : 2;
  }

  handleMouseMove(dx, dy) {
    if (!this.active) return;
    this.yaw -= dx * 0.0042;
    this.pitch = Math.max(-1.05, Math.min(0.85, this.pitch - dy * 0.0038));
  }

  update(dt, elapsed, keys, evidenceSites, evidenceState, onEvidenceRecovered) {
    if (!this.active) return null;

    // 1. 6-DOF Hydrodynamic Movement
    const forward = new THREE.Vector3(-Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), -Math.cos(this.yaw) * Math.cos(this.pitch)).normalize();
    const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw)).normalize();

    const accel = new THREE.Vector3();
    const thrust = 26;
    let strafeDir = 0;

    if (keys['KeyW'] || keys['ArrowUp']) accel.addScaledVector(forward, thrust);
    if (keys['KeyS'] || keys['ArrowDown']) accel.addScaledVector(forward, -thrust * 0.72);
    if (keys['KeyD'] || keys['ArrowRight']) {
      accel.addScaledVector(right, thrust * 0.75);
      strafeDir = 1;
    }
    if (keys['KeyA'] || keys['ArrowLeft']) {
      accel.addScaledVector(right, -thrust * 0.75);
      strafeDir = -1;
    }
    if (keys['KeyE']) accel.y += thrust * 0.75;
    if (keys['KeyQ'] || keys['ShiftLeft'] || keys['ShiftRight']) accel.y -= thrust * 0.75;

    this.velocity.addScaledVector(accel, dt);
    // Water drag damping
    const drag = Math.exp(-dt * 2.6);
    this.velocity.multiplyScalar(drag);

    this.position.addScaledVector(this.velocity, dt);

    // World bounds & seabed clearance
    this.position.x = Math.max(-68, Math.min(68, this.position.x));
    this.position.z = Math.max(-68, Math.min(68, this.position.z));
    const floorY = getTerrainHeight(this.position.x, this.position.z) + 2.1;
    if (this.position.y < floorY) {
      this.position.y = floorY;
      if (this.velocity.y < 0) this.velocity.y = 0;
    }
    this.position.y = Math.min(34, this.position.y);

    // Subtle hydrodynamic banking roll
    const targetRoll = -strafeDir * 0.085;
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 5);

    // Update camera transform
    this.camera.position.copy(this.position);
    const euler = new THREE.Euler(this.pitch, this.yaw, this.roll, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    // Subtle underwater buoyancy bob
    this.camera.position.y += Math.sin(elapsed * 1.9) * 0.06;

    // Update ROV spotlights
    this.spotLight.position.copy(this.position).addScaledVector(right, 0.35);
    this.spotLight.position.y -= 0.25;
    this.spotTarget.position.copy(this.position).addScaledVector(forward, 18);
    this.fillLight.position.copy(this.position);

    // Thruster sound modulation
    const speed = this.velocity.length();
    this.sound.setThrusterLevel(Math.min(1, speed / 12));

    // 2. Proximity Forensic Target Lock (find nearest unrecovered evidence site within 20m)
    let bestSite = null;
    let bestDist = Infinity;
    evidenceSites.forEach((site) => {
      const ev = evidenceState[site.id];
      if (ev.state === 'recovered') return;
      const sy = getTerrainHeight(site.pos.x, site.pos.z) + 0.6;
      const d = Math.hypot(site.pos.x - this.position.x, sy - this.position.y, site.pos.z - this.position.z);
      if (d < 22 && d < bestDist) {
        bestDist = d;
        bestSite = { site, ev, dist: d, y: sy };
      }
    });

    this.lockedSite = bestSite;

    // Auto-reveal hidden evidence if you swim right next to it with ROV headlights!
    if (bestSite && bestSite.ev.state === 'hidden' && bestSite.dist < 15) {
      bestSite.ev.state = 'revealed';
      bestSite.justRevealed = true;
    }

    // 3. Active Forensic Laser Scanning (hold R or Mouse Left when locked within 16m)
    const wantScan = (keys['KeyR'] || this.isScanning) && bestSite && bestSite.dist <= 16.5;
    if (wantScan) {
      const { site, ev, y } = bestSite;
      // Manual ROV scan is fast (~4.5s) and feels tactile!
      ev.progress = Math.min(1, ev.progress + dt * 0.24);
      this.sound.setScannerActive(true, ev.progress);

      // Update 3D laser beam from lower cockpit right to target
      const origin = this.position.clone().addScaledVector(right, 0.65).add(new THREE.Vector3(0, -0.45, 0));
      const target = new THREE.Vector3(site.pos.x, y + 0.4, site.pos.z);
      const pts = this.scanBeam.geometry.attributes.position;
      pts.setXYZ(0, origin.x, origin.y, origin.z);
      pts.setXYZ(1, target.x, target.y, target.z);
      pts.needsUpdate = true;
      this.scanBeam.visible = true;

      this.scanImpact.position.set(target.x, target.y + 0.2, target.z);
      this.scanImpact.scale.setScalar(0.85 + Math.sin(elapsed * 12) * 0.25);
      this.scanImpact.visible = true;

      if (ev.progress >= 1 && ev.state !== 'recovered') {
        ev.state = 'recovered';
        this.sound.setScannerActive(false);
        this.scanBeam.visible = false;
        this.scanImpact.visible = false;
        onEvidenceRecovered(site);
      }
    } else {
      this.sound.setScannerActive(false);
      this.scanBeam.visible = false;
      this.scanImpact.visible = false;
    }

    // Return live cockpit telemetry for HUD
    const deg = (((-this.yaw * 180) / Math.PI) % 360 + 360) % 360;
    const depthMeters = Math.round(446 - this.position.y * 1.15);
    return {
      depthMeters,
      headingDeg: Math.round(deg),
      knots: (speed * 1.35).toFixed(1),
      spotlightOn: this.spotlightOn,
      lockedSite: bestSite,
      scanningNow: Boolean(wantScan)
    };
  }
}
