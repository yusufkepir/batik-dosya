// BATIK DOSYA: NOVA PELAGOS — Ana Oyun Motoru, Kamera, Koloni Simülasyonu ve Dedektiflik Döngüsü
import * as THREE from '../vendor/three.module.min.js';
import { UnderwaterWorld, getTerrainHeight } from './world.js';
import { createBuildingMesh, createUmbilicalTube } from './buildings.js';
import { SoundEngine } from './audio.js';
import { ROVController } from './rov.js';
import { CinematicPostFX } from './postfx.js';
import { DeepSeaWildlife } from './wildlife.js';
import { BUILDING_TYPES, EVIDENCE_SITES, DEDUCTIONS, CRISIS_EVENTS, SUSPECTS } from './caseData.js';

const SAVE_KEY = 'batik_dosya_save_v1';

class BatikDosyaGame {
  constructor() {
    this.sound = new SoundEngine();
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.5, 260);

    // Smooth RTS/Orbital Camera State
    this.camTarget = new THREE.Vector3(0, 0, 0);
    this.camYaw = 0.65;
    this.camPitch = 0.72;
    this.camDist = 48;
    this.keys = {};
    this.isOrbiting = false;
    this.lastMouse = { x: 0, y: 0 };

    // Raycasting & Placement State
    this.raycaster = new THREE.Raycaster();
    this.mouseNDC = new THREE.Vector2();
    this.selectedBuildType = null;
    this.ghostMesh = null;
    this.ghostRing = null;
    this.ghostValid = false;
    this.ghostPos = new THREE.Vector3();

    // Game State
    this.state = {
      started: false,
      credits: 260,
      o2Reserve: 100,
      hull: 100,
      sonarCooldown: 0,
      buildings: [],
      evidence: {}, // id -> { state: 'hidden'|'revealed'|'excavating'|'recovered', progress: 0..1 }
      solvedDeductions: [],
      unreadEvidence: 0,
      nextEventTimer: 48,
      eventIndex: 0,
      verdictIssued: false,
      chapter: 1,
      finaleIssued: false,
      crackedSuspects: [],
      easyMode: true
    };
    this.easyFocusTarget = null;
    this.selectedSuspectId = SUSPECTS[0].id;
    this.autoSaveAccum = 0;

    EVIDENCE_SITES.forEach((s) => {
      this.state.evidence[s.id] = { state: 'hidden', progress: 0 };
    });

    this.selectedClueIds = [];
    this.buildingMeshes = [];
    this.tubeMeshes = [];

    this.world = new UnderwaterWorld(this.scene);
    this.world.registerEvidenceSites(EVIDENCE_SITES);
    this.rov = new ROVController(this.scene, this.camera, this.sound);
    this.wildlife = new DeepSeaWildlife(this.scene, this.world.vents);
    this.postfx = new CinematicPostFX(this.renderer, window.innerWidth, window.innerHeight);

    // Place initial Central Command Hub at (0, 0)
    this._spawnBuilding('hub', 0, 0, true);

    this._buildUI();
    this._bindEvents();
    if (localStorage.getItem(SAVE_KEY)) {
      document.getElementById('btn-continue-save').style.display = 'inline-block';
    }
    this._addLog('Nova Pelagos 420m derinlik istasyonu çevrimiçi. İlk iş: [BOŞLUK] ile Sonar Taraması başlatın.', 'important');

    this.clock = new THREE.Clock();
    this._hudAccum = 0;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this._animate();
  }

  _buildUI() {
    const dock = document.getElementById('build-dock');
    dock.innerHTML = '';
    Object.values(BUILDING_TYPES).forEach((b) => {
      if (!b.buildable) return;
      const btn = document.createElement('button');
      btn.className = 'build-btn';
      btn.dataset.type = b.id;
      btn.title = b.desc;
      btn.innerHTML = `
        <span class="b-key">[${b.hotkey}]</span>
        <span class="b-name">${b.short}</span>
        <span class="b-cost">${b.cost} Cr</span>
      `;
      btn.onclick = () => {
        this.sound.playClick();
        this.selectBuildType(this.selectedBuildType === b.id ? null : b.id);
      };
      dock.appendChild(btn);
    });
  }

  _bindEvents() {
    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.postfx.setSize(window.innerWidth, window.innerHeight);
    });

    // Intro Start & Continue Save
    document.getElementById('btn-start-game').onclick = () => {
      this.sound.init();
      this.sound.playSonarPing();
      document.getElementById('modal-intro').classList.add('hidden');
      this.state.started = true;
      this.triggerSonar(true);
    };
    document.getElementById('btn-continue-save').onclick = () => {
      this.sound.init();
      this.sound.playClick();
      this.loadGame();
      document.getElementById('modal-intro').classList.add('hidden');
      this.state.started = true;
      this._updateHUD();
    };

    // Sonar CTA & ROV Dive Toggle
    document.getElementById('btn-sonar').onclick = () => this.triggerSonar(false);
    document.getElementById('btn-rov').onclick = () => this.toggleROVMode();
    document.getElementById('btn-rov-exit').onclick = () => this.toggleROVMode(false);
    document.getElementById('btn-rov-sonar').onclick = () => this.triggerSonar(false);
    document.getElementById('btn-rov-light').onclick = () => {
      const on = this.rov.toggleSpotlight();
      document.getElementById('rov-spot-status').textContent = on ? 'PROJEKTÖR [F]: AÇIK' : 'PROJEKTÖR [F]: KAPALI';
      document.getElementById('rov-spot-status').style.color = on ? '#34d399' : '#94a3b8';
    };

    const scanBtn = document.getElementById('btn-rov-scan');
    scanBtn.onmousedown = () => { this.rov.isScanning = true; };
    window.addEventListener('mouseup', () => { this.rov.isScanning = false; });
    scanBtn.onmouseleave = () => { this.rov.isScanning = false; };

    // Case Board & Interrogation Room
    document.getElementById('btn-case').onclick = () => this.openCaseBoard();
    document.getElementById('btn-close-case').onclick = () => {
      this.sound.playClick();
      document.getElementById('modal-case').classList.add('hidden');
    };
    document.getElementById('btn-interrogate').onclick = () => this.openInterrogationRoom();
    document.getElementById('btn-close-interrogate').onclick = () => {
      this.sound.playClick();
      document.getElementById('modal-interrogate').classList.add('hidden');
    };

    // Verdict, Chapter 2 Transition & Grand Finale
    document.getElementById('btn-issue-verdict').onclick = () => {
      this.sound.playDeductionSolved();
      document.getElementById('modal-case').classList.add('hidden');
      if (this.state.chapter === 1) {
        this.state.verdictIssued = true;
        document.getElementById('modal-victory').classList.remove('hidden');
        this._addLog('RESMİ İDDİANAME YAYINLANDI! Nova Pelagos sabotajı kanıtlandı.', 'evidence');
      } else {
        this.state.finaleIssued = true;
        document.getElementById('modal-finale').classList.remove('hidden');
        this._addLog('BÜYÜK FİNAL! SS Borealis ve Ajan Koral komplosunun tamamı çözüldü!', 'important');
      }
      this.saveGame(true);
      this._updateHUD();
    };
    document.getElementById('btn-keep-playing').onclick = () => {
      this.sound.playClick();
      document.getElementById('modal-victory').classList.add('hidden');
    };
    document.getElementById('btn-start-chapter2').onclick = () => this.startChapter2();
    document.getElementById('btn-close-finale').onclick = () => {
      this.sound.playClick();
      document.getElementById('modal-finale').classList.add('hidden');
    };

    // Kolay Mod, FX, Mute & Reset
    document.getElementById('btn-easy').onclick = (e) => {
      this.sound.playClick();
      this.state.easyMode = !this.state.easyMode;
      e.target.textContent = this.state.easyMode ? '🧭 Kolay Mod: AÇIK' : '🧭 Kolay Mod: KAPALI';
      e.target.classList.toggle('easy-on', this.state.easyMode);
      document.getElementById('easy-guide-panel').classList.toggle('active', this.state.easyMode);
      this._updateEasyGuide();
    };
    document.getElementById('btn-easy-focus').onclick = () => {
      if (!this.easyFocusTarget) return;
      this.sound.playClick();
      if (this.rov.active) {
        // Point ROV nose gently toward target
        const dx = this.easyFocusTarget.x - this.rov.position.x;
        const dz = this.easyFocusTarget.z - this.rov.position.z;
        this.rov.yaw = Math.atan2(-dx, -dz);
        this.rov.pitch = -0.18;
      } else {
        this.camTarget.set(this.easyFocusTarget.x, 0, this.easyFocusTarget.z);
        this.camDist = 36;
      }
    };
    document.getElementById('btn-save').onclick = () => {
      this.sound.playClick();
      this.saveGame(false);
    };
    document.getElementById('btn-fx').onclick = (e) => {
      this.sound.playClick();
      this.postfx.enabled = !this.postfx.enabled;
      e.target.textContent = this.postfx.enabled ? '✨ FX Açık' : '✨ FX Kapalı';
    };
    document.getElementById('btn-mute').onclick = (e) => {
      this.sound.init();
      const next = !this.sound.muted;
      this.sound.setMuted(next);
      e.target.textContent = next ? '🔇 Sessiz' : '🔊 Ses Açık';
    };
    document.getElementById('btn-reset').onclick = () => {
      localStorage.removeItem(SAVE_KEY);
      window.location.reload();
    };

    // Keyboard Controls
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (!this.state.started) return;

      if (e.code === 'KeyV') {
        e.preventDefault();
        this.toggleROVMode();
      } else if (e.code === 'KeyF' && this.rov.active) {
        const on = this.rov.toggleSpotlight();
        document.getElementById('rov-spot-status').textContent = on ? 'PROJEKTÖR [F]: AÇIK' : 'PROJEKTÖR [F]: KAPALI';
        document.getElementById('rov-spot-status').style.color = on ? '#34d399' : '#94a3b8';
      } else if (e.code === 'Space') {
        e.preventDefault();
        this.triggerSonar(false);
      } else if (e.code === 'Tab') {
        e.preventDefault();
        const modal = document.getElementById('modal-case');
        if (modal.classList.contains('hidden')) this.openCaseBoard();
        else modal.classList.add('hidden');
      } else if (e.code === 'KeyI') {
        e.preventDefault();
        const modal = document.getElementById('modal-interrogate');
        if (modal.classList.contains('hidden')) this.openInterrogationRoom();
        else modal.classList.add('hidden');
      } else if (e.code === 'Escape') {
        if (this.rov.active) {
          this.toggleROVMode(false);
        } else {
          this.selectBuildType(null);
          document.getElementById('modal-case').classList.add('hidden');
          document.getElementById('modal-interrogate').classList.add('hidden');
        }
      } else if (!this.rov.active && ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].includes(e.code)) {
        const keyNum = e.code.replace('Digit', '');
        const match = Object.values(BUILDING_TYPES).find((b) => b.hotkey === keyNum);
        if (match) {
          this.sound.playClick();
          this.selectBuildType(this.selectedBuildType === match.id ? null : match.id);
        }
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Mouse Orbit, Zoom & Building Placement
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener('mousedown', (e) => {
      if (this.rov.active) {
        this.rov.isDraggingLook = true;
        this.rov.lastMouse = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button === 2) {
        this.isOrbiting = true;
        this.lastMouse = { x: e.clientX, y: e.clientY };
      } else if (e.button === 0 && this.selectedBuildType) {
        this._attemptPlaceBuilding();
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.isOrbiting = false;
      this.rov.isDraggingLook = false;
    });
    window.addEventListener('mousemove', (e) => {
      this.mouseNDC.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.mouseNDC.y = -(e.clientY / window.innerHeight) * 2 + 1;

      if (this.rov.active && this.rov.isDraggingLook) {
        const dx = e.clientX - this.rov.lastMouse.x;
        const dy = e.clientY - this.rov.lastMouse.y;
        this.rov.lastMouse = { x: e.clientX, y: e.clientY };
        this.rov.handleMouseMove(dx, dy);
        return;
      }

      if (this.isOrbiting) {
        const dx = e.clientX - this.lastMouse.x;
        const dy = e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        this.camYaw -= dx * 0.0065;
        this.camPitch = Math.max(0.32, Math.min(1.25, this.camPitch + dy * 0.005));
      }
    });
    this.canvas.addEventListener('wheel', (e) => {
      this.camDist = Math.max(18, Math.min(82, this.camDist + e.deltaY * 0.035));
    }, { passive: true });
  }

  selectBuildType(typeId) {
    this.selectedBuildType = typeId;
    document.querySelectorAll('.build-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.type === typeId);
    });

    if (this.ghostMesh) {
      this.scene.remove(this.ghostMesh);
      this.ghostMesh = null;
    }
    if (this.ghostRing) {
      this.scene.remove(this.ghostRing);
      this.ghostRing = null;
    }

    const hint = document.getElementById('placement-hint');
    if (!typeId) {
      hint.style.display = 'none';
      return;
    }

    const def = BUILDING_TYPES[typeId];
    hint.textContent = `İNŞA MODU: ${def.name} (${def.cost} Cr) — Yerleştirmek için sol tık, iptal için [ESC]`;
    hint.style.display = 'block';

    this.ghostMesh = createBuildingMesh(typeId);
    this.ghostMesh.traverse((child) => {
      if (child.isMesh) {
        child.material = child.material.clone();
        child.material.transparent = true;
        child.material.opacity = 0.55;
      }
    });
    this.scene.add(this.ghostMesh);

    const ringRad = typeId === 'excavator' ? 11.5 : def.radius + 0.8;
    this.ghostRing = new THREE.Mesh(
      new THREE.RingGeometry(ringRad - 0.3, ringRad, 32),
      new THREE.MeshBasicMaterial({ color: 0x34d399, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })
    );
    this.ghostRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.ghostRing);
  }

  _updateGhost() {
    if (!this.ghostMesh) return;
    this.raycaster.setFromCamera(this.mouseNDC, this.camera);
    const hits = this.raycaster.intersectObject(this.world.seabed);
    if (!hits.length) return;

    const p = hits[0].point;
    this.ghostPos.copy(p);
    this.ghostMesh.position.set(p.x, p.y, p.z);
    this.ghostRing.position.set(p.x, p.y + 0.25, p.z);

    const def = BUILDING_TYPES[this.selectedBuildType];
    const distFromCenter = Math.hypot(p.x, p.z);
    let valid = distFromCenter < 68 && this.state.credits >= def.cost;

    // Check overlap with existing buildings
    for (const b of this.state.buildings) {
      const minGap = b.radius + def.radius + 1.2;
      if (Math.hypot(b.x - p.x, b.z - p.z) < minGap) {
        valid = false;
        break;
      }
    }

    // Bonus hint for geothermal near vent or excavator near evidence
    const hint = document.getElementById('placement-hint');
    if (valid && this.selectedBuildType === 'geothermal') {
      const nearVent = this.world.vents.some((v) => Math.hypot(v.x - p.x, v.z - p.z) < 9.5);
      hint.textContent = nearVent
        ? `🔥 HİDROTERMAL BONUS (+%60 Enerji)! ${def.name} (${def.cost} Cr) kurmak için sol tık.`
        : `İNŞA: ${def.name} (${def.cost} Cr) — Turuncu yarıklara yakın kurarsanız +%60 enerji alırsınız.`;
    } else if (valid && this.selectedBuildType === 'excavator') {
      const nearEv = EVIDENCE_SITES.find((s) => {
        const st = this.state.evidence[s.id].state;
        return st === 'revealed' && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < 12;
      });
      hint.textContent = nearEv
        ? `🔍 DELİL KİLİTLENDİ: "${nearEv.title}" kazısı başlayacak! Kurmak için sol tık.`
        : `İNŞA: ${def.name} (${def.cost} Cr) — Sonar ile açılan mavi bir delil halkasının yanına kurun.`;
    }

    this.ghostValid = valid;
    this.ghostRing.material.color.setHex(valid ? 0x34d399 : 0xf43f5e);
  }

  _attemptPlaceBuilding() {
    if (!this.ghostValid || !this.selectedBuildType) {
      this.sound.playWarning();
      return;
    }
    const def = BUILDING_TYPES[this.selectedBuildType];
    this.state.credits -= def.cost;
    this._spawnBuilding(this.selectedBuildType, this.ghostPos.x, this.ghostPos.z, false);
    this.sound.playBuild();
    this.selectBuildType(null);
    this._updateHUD();
  }

  _spawnBuilding(typeId, x, z, silent = false) {
    const def = BUILDING_TYPES[typeId];
    const y = getTerrainHeight(x, z);
    const mesh = createBuildingMesh(typeId);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.buildingMeshes.push(mesh);

    // Geothermal bonus check
    let powerBonus = 0;
    if (typeId === 'geothermal') {
      const nearVent = this.world.vents.some((v) => Math.hypot(v.x - x, v.z - z) < 9.5);
      if (nearVent) powerBonus = Math.round(def.power * 0.6);
    }

    // Connect umbilical tether to nearest existing building
    if (this.state.buildings.length > 0) {
      let nearest = this.state.buildings[0];
      let bestD = Infinity;
      this.state.buildings.forEach((b) => {
        const d = Math.hypot(b.x - x, b.z - z);
        if (d < bestD) {
          bestD = d;
          nearest = b;
        }
      });
      const tube = createUmbilicalTube(
        { x, y, z },
        { x: nearest.x, y: getTerrainHeight(nearest.x, nearest.z), z: nearest.z }
      );
      this.scene.add(tube);
      this.tubeMeshes.push(tube);
    }

    const rec = {
      id: `${typeId}_${Date.now()}_${Math.random().toString(16).slice(2, 6)}`,
      typeId,
      x,
      z,
      radius: def.radius,
      powerBonus
    };
    this.state.buildings.push(rec);

    if (!silent) {
      const extra = powerBonus > 0 ? ` (+${powerBonus} MW Hidrotermal Bonus!)` : '';
      this._addLog(`${def.name} kuruldu.${extra}`);
    }

    // If Excavation Rig, immediately lock onto nearby revealed evidence
    if (typeId === 'excavator') {
      EVIDENCE_SITES.forEach((s) => {
        const ev = this.state.evidence[s.id];
        if (ev.state === 'revealed' && Math.hypot(s.pos.x - x, s.pos.z - z) < 12.5) {
          ev.state = 'excavating';
          this.world.setEvidenceVisualState(s.id, 'excavating');
          this._addLog(`ROV dronları "${s.title}" kazısına başladı!`, 'evidence');
        }
      });
    }
  }

  getSonarRange() {
    const sonarTowers = this.state.buildings.filter((b) => b.typeId === 'sonar').length;
    return 42 + sonarTowers * 18;
  }

  triggerSonar(free = false) {
    if (!free && this.state.sonarCooldown > 0) return;
    const range = this.getSonarRange();
    this.state.sonarCooldown = 7;
    if (!free) this.sound.playSonarPing();

    this.world.triggerSonarPulse(
      this.rov.active ? this.rov.position.clone() : new THREE.Vector3(0, 0, 0),
      range + 14
    );

    const originX = this.rov.active ? this.rov.position.x : 0;
    const originZ = this.rov.active ? this.rov.position.z : 0;
    let newlyFound = 0;
    this.getActiveSites().forEach((site) => {
      const ev = this.state.evidence[site.id];
      if (ev.state === 'hidden') {
        const d = Math.hypot(site.pos.x - originX, site.pos.z - originZ);
        if (d <= range) {
          ev.state = 'revealed';
          this.world.setEvidenceVisualState(site.id, 'revealed');
          newlyFound++;
          this._addLog(`SONAR TESPİTİ: ${site.district} bölgesinde gömülü sinyal! (${site.depth})`, 'evidence');
        }
      }
    });

    if (newlyFound === 0 && !free) {
      const remainingHidden = this.getActiveSites().filter((s) => this.state.evidence[s.id].state === 'hidden').length;
      if (remainingHidden > 0) {
        this._addLog(`Mevcut ${range}m menzilde yeni sinyal yok. Uzak enkazlar için Derin Sonar Kulesi [5] kurun!`, 'important');
      }
    }
    this._updateHUD();
  }

  computeRates() {
    let powerNet = 0;
    let o2Net = 0;
    let crew = 0;
    let income = 0;
    this.state.buildings.forEach((b) => {
      const def = BUILDING_TYPES[b.typeId];
      powerNet += def.power + (b.powerBonus || 0);
      o2Net += def.o2;
      crew += def.crew;
      income += def.income;
    });
    return { powerNet, o2Net, crew, income };
  }

  _simulationTick(dt) {
    if (!this.state.started) return;

    if (this.state.sonarCooldown > 0) {
      this.state.sonarCooldown = Math.max(0, this.state.sonarCooldown - dt);
    }

    const rates = this.computeRates();
    // Credits flow smoothly every second
    const efficiency = rates.powerNet >= 0 ? 1.0 : 0.45;
    this.state.credits += (rates.income * 0.25 * efficiency) * dt;

    // Oxygen reserve drifts based on O2 balance
    if (rates.o2Net < 0) {
      this.state.o2Reserve = Math.max(0, this.state.o2Reserve + rates.o2Net * 0.14 * dt);
    } else {
      this.state.o2Reserve = Math.min(100, this.state.o2Reserve + Math.max(1.2, rates.o2Net * 0.15) * dt);
    }

    // Excavation progress for active sites
    EVIDENCE_SITES.forEach((site) => {
      const ev = this.state.evidence[site.id];
      if (ev.state === 'excavating') {
        ev.progress += (dt / site.excavationTime) * efficiency;
        if (ev.progress >= 1) {
          ev.progress = 1;
          ev.state = 'recovered';
          this.state.unreadEvidence++;
          this.state.credits += 45;
          this.world.setEvidenceVisualState(site.id, 'recovered');
          this.sound.playEvidenceFound();
          this._addLog(`DELİL YÜZEYE ÇIKARILDI: "${site.title}" (+45 Cr). Dava Panosunu [TAB] inceleyin!`, 'important');
        }
      }
    });

    // Crisis event scheduler
    const modalOpen =
      !document.getElementById('modal-case').classList.contains('hidden') ||
      !document.getElementById('modal-event').classList.contains('hidden') ||
      !document.getElementById('modal-victory').classList.contains('hidden');

    if (!modalOpen && this.state.eventIndex < CRISIS_EVENTS.length) {
      this.state.nextEventTimer -= dt;
      if (this.state.nextEventTimer <= 0) {
        this._triggerCrisisEvent(CRISIS_EVENTS[this.state.eventIndex]);
        this.state.eventIndex++;
        this.state.nextEventTimer = 58;
      }
    }

    // Auto-save every 15 seconds
    this.autoSaveAccum += dt;
    if (this.autoSaveAccum >= 15) {
      this.autoSaveAccum = 0;
      this.saveGame(true);
    }

    // Throttle DOM HUD updates to 4 Hz (eliminates Chrome 60fps DOM reflow stutter)
    this._hudAccum += dt;
    if (this._hudAccum >= 0.25) {
      this._hudAccum = 0;
      this._updateHUD();
    }
  }

  _triggerCrisisEvent(ev) {
    this.sound.playWarning();
    document.getElementById('ev-tag').textContent = ev.tag;
    document.getElementById('ev-title').textContent = ev.title;
    document.getElementById('ev-body').textContent = ev.body;
    const choicesDiv = document.getElementById('ev-choices');
    choicesDiv.innerHTML = '';

    ev.choices.forEach((ch) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.textContent = ch.label;
      btn.onclick = () => {
        this.sound.playClick();
        this.state.credits = Math.max(0, this.state.credits + (ch.effect.credits || 0));
        this.state.hull = Math.max(10, Math.min(100, this.state.hull + (ch.effect.hull || 0)));
        this.state.o2Reserve = Math.max(5, Math.min(100, this.state.o2Reserve + (ch.effect.o2 || 0)));
        this._addLog(ch.log, 'important');
        document.getElementById('modal-event').classList.add('hidden');
        this._updateHUD();
      };
      choicesDiv.appendChild(btn);
    });

    document.getElementById('modal-event').classList.remove('hidden');
  }

  openCaseBoard() {
    this.sound.playClick();
    this.state.unreadEvidence = 0;
    this.selectedClueIds = [];
    document.getElementById('case-feedback').textContent = '';
    this._renderCaseBoard();
    document.getElementById('modal-case').classList.remove('hidden');
    this._updateHUD();
  }

  _renderCaseBoard() {
    const grid = document.getElementById('case-clues-grid');
    grid.innerHTML = '';

    this.getActiveSites().forEach((site) => {
      const ev = this.state.evidence[site.id];
      const unlocked = ev.state === 'recovered';
      const card = document.createElement('div');
      card.className = `clue-card ${unlocked ? '' : 'locked'} ${this.selectedClueIds.includes(site.id) ? 'selected' : ''}`;

      if (unlocked) {
        card.innerHTML = `
          <div class="clue-code">${site.code} · ${site.tag}</div>
          <div class="clue-title">${site.title}</div>
          <div class="clue-body">${site.forensicDetail}</div>
        `;
        card.onclick = () => this._toggleClueSelect(site.id);
      } else {
        const statusText =
          ev.state === 'excavating'
            ? `Kazılıyor... %${Math.round(ev.progress * 100)}`
            : ev.state === 'revealed'
              ? 'Sonar ile tespit edildi — Yanına Kazı Kulesi [4] kurun veya ROV [V] ile tarayın'
              : 'Henüz bulunmadı (Sonar Taraması gerekli)';
        card.innerHTML = `
          <div class="clue-code">${site.code} · GİZLİ DOSYA</div>
          <div class="clue-title">${site.district}</div>
          <div class="clue-body">${statusText}</div>
        `;
      }
      grid.appendChild(card);
    });

    const activeDeds = this.getActiveDeductions();
    const dedList = document.getElementById('case-deductions-list');
    dedList.innerHTML = '';
    activeDeds.forEach((d) => {
      const solved = this.state.solvedDeductions.includes(d.id);
      const div = document.createElement('div');
      div.className = `deduction-item ${solved ? '' : 'unsolved'}`;
      div.innerHTML = solved
        ? `<strong>✓ ${d.title}</strong><div style="font-size:12px; margin-top:3px; color:#d1fae5;">${d.conclusion}</div>`
        : `<strong>○ ${d.title}</strong> — <em>İlgili iki delili kırmızı iple eşleştirin.</em>`;
      dedList.appendChild(div);
    });

    const allSolved = activeDeds.every((d) => this.state.solvedDeductions.includes(d.id));
    const verdictBar = document.getElementById('verdict-bar');
    const verdictBtn = document.getElementById('btn-issue-verdict');
    verdictBar.style.display = allSolved ? 'block' : 'none';
    verdictBtn.textContent =
      this.state.chapter === 1
        ? '⚖ RESMİ İDDİANAMEYİ YAYINLA (BÖLÜM I FİNALİ)'
        : '⚖ BÜYÜK FİNAL İDDİANAMESİNİ YAYINLA (BÖLÜM II)';

    // Easy Mode Case Board Hint: show a matching pair if available
    const fb = document.getElementById('case-feedback');
    if (this.state.easyMode && !fb.textContent) {
      const readyDed = activeDeds.find(
        (d) =>
          !this.state.solvedDeductions.includes(d.id) &&
          this.state.evidence[d.pair[0]].state === 'recovered' &&
          this.state.evidence[d.pair[1]].state === 'recovered'
      );
      if (readyDed) {
        const s1 = EVIDENCE_SITES.find((s) => s.id === readyDed.pair[0]);
        const s2 = EVIDENCE_SITES.find((s) => s.id === readyDed.pair[1]);
        fb.style.color = '#34d399';
        fb.textContent = `💡 Kolay Mod İpucu: "${s1.code}" (${s1.title}) ile "${s2.code}" (${s2.title}) kartlarını eşleştirin!`;
      }
    }
  }

  _toggleClueSelect(clueId) {
    this.sound.playClick();
    const fb = document.getElementById('case-feedback');

    if (this.selectedClueIds.includes(clueId)) {
      this.selectedClueIds = this.selectedClueIds.filter((x) => x !== clueId);
      this._renderCaseBoard();
      return;
    }

    this.selectedClueIds.push(clueId);
    if (this.selectedClueIds.length === 2) {
      const [a, b] = this.selectedClueIds;
      const match = DEDUCTIONS.find(
        (d) => (d.pair[0] === a && d.pair[1] === b) || (d.pair[0] === b && d.pair[1] === a)
      );

      if (match && !this.state.solvedDeductions.includes(match.id)) {
        this.state.solvedDeductions.push(match.id);
        this.state.credits += match.rewardCredits;
        this.sound.playDeductionSolved();
        fb.style.color = '#34d399';
        fb.textContent = `✓ BAĞLANTI DOĞRULANDI: ${match.title} (+${match.rewardCredits} Kredi Araştırma Fonu!)`;
        this._addLog(`ÇIKARIM ÇÖZÜLDÜ: ${match.title}`, 'important');
      } else if (match) {
        fb.style.color = '#fbbf24';
        fb.textContent = 'Bu bağlantı zaten doğrulandı.';
      } else {
        this.sound.playWarning();
        fb.style.color = '#f43f5e';
        fb.textContent = '✕ Bu iki delil arasında doğrudan adli çelişki veya bağ kurulamadı. Başka bir çift deneyin.';
      }
      this.selectedClueIds = [];
    }
    this._renderCaseBoard();
    this._updateHUD();
  }

  _updateHUD() {
    const rates = this.computeRates();
    document.getElementById('res-credits').textContent = Math.floor(this.state.credits);

    const pEl = document.getElementById('res-power');
    pEl.textContent = (rates.powerNet >= 0 ? '+' : '') + rates.powerNet;
    pEl.className = `res-val ${rates.powerNet < 0 ? 'warn' : 'cyan'}`;

    const oEl = document.getElementById('res-o2');
    oEl.textContent = `${Math.round(this.state.o2Reserve)}%`;
    oEl.className = `res-val ${this.state.o2Reserve < 35 ? 'warn' : 'good'}`;

    document.getElementById('res-crew').textContent = rates.crew;

    const hEl = document.getElementById('res-hull');
    hEl.textContent = `${Math.round(this.state.hull)}%`;
    hEl.className = `res-val ${this.state.hull < 40 ? 'warn' : 'good'}`;

    const activeSites = this.getActiveSites();
    const activeDeds = this.getActiveDeductions();
    const recoveredCount = activeSites.filter((s) => this.state.evidence[s.id].state === 'recovered').length;
    document.getElementById('res-evidence').textContent = `${recoveredCount} / ${activeSites.length}`;

    // Sonar button state
    const sonarBtn = document.getElementById('btn-sonar');
    const sonarSub = document.getElementById('sonar-sub');
    sonarBtn.disabled = this.state.sonarCooldown > 0;
    sonarSub.textContent =
      this.state.sonarCooldown > 0 ? `SOĞUMA: ${Math.ceil(this.state.sonarCooldown)}s` : '[BOŞLUK] HAZIR';

    // Case badge
    const badge = document.getElementById('case-badge');
    if (this.state.unreadEvidence > 0) {
      badge.style.display = 'flex';
      badge.textContent = this.state.unreadEvidence;
    } else {
      badge.style.display = 'none';
    }

    // Dynamic Objective Text
    const revealedCount = Object.values(this.state.evidence).filter((e) => e.state === 'revealed').length;
    const excavatingCount = Object.values(this.state.evidence).filter((e) => e.state === 'excavating').length;
    const objEl = document.getElementById('obj-text');

    if (this.state.verdictIssued) {
      objEl.innerHTML = '<strong>Bölüm I Tamamlandı!</strong> Koloniyi büyütmeye devam edebilirsiniz.';
    } else if (this.state.solvedDeductions.length === DEDUCTIONS.length) {
      objEl.innerHTML = 'Tüm çıkarımlar hazır! <strong>Dava Panosu [TAB]</strong> üzerinden Resmi İddianameyi yayınlayın.';
    } else if (recoveredCount >= 2 && this.state.solvedDeductions.length < Math.floor(recoveredCount / 2)) {
      objEl.innerHTML = 'Yeni delilleriniz var! <strong>Dava Panosu [TAB]</strong> ekranında iki delili eşleştirin.';
    } else if (excavatingCount > 0) {
      objEl.innerHTML = 'ROV dronları batık delili yüzeye çıkarıyor. Bu sırada <strong>Enerji [1]</strong> ve <strong>Oksijen [2]</strong> dengenizi koruyun.';
    } else if (revealedCount > 0) {
      objEl.innerHTML = 'Parlayan mavi sonar halkasının yanına <strong>Kazı Kulesi [4]</strong> kurarak delili çıkarın.';
    } else if (recoveredCount < EVIDENCE_SITES.length) {
      objEl.innerHTML = 'Uzak enkazlara ulaşmak için <strong>Derin Sonar Kulesi [5]</strong> kurun ve <strong>[BOŞLUK]</strong> ile tarayın.';
    }

    document.getElementById('obj-deductions').textContent = `Çıkarımlar: ${this.state.solvedDeductions.length} / ${activeDeds.length}`;
    document.getElementById('obj-sonar-range').textContent = `Sonar: ${this.getSonarRange()}m`;
    this._updateEasyGuide(rates);
  }

  getActiveSites() {
    return EVIDENCE_SITES.filter((s) => (s.chapter || 1) <= this.state.chapter);
  }

  getActiveDeductions() {
    return DEDUCTIONS.filter((d) => (d.chapter || 1) <= this.state.chapter);
  }

  saveGame(silent = false) {
    try {
      const payload = {
        credits: this.state.credits,
        o2Reserve: this.state.o2Reserve,
        hull: this.state.hull,
        buildings: this.state.buildings,
        evidence: this.state.evidence,
        solvedDeductions: this.state.solvedDeductions,
        crackedSuspects: this.state.crackedSuspects,
        chapter: this.state.chapter,
        verdictIssued: this.state.verdictIssued,
        finaleIssued: this.state.finaleIssued,
        eventIndex: this.state.eventIndex,
        easyMode: this.state.easyMode
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
      if (!silent) {
        const btn = document.getElementById('btn-save');
        btn.textContent = '✓ Kaydedildi';
        setTimeout(() => { btn.textContent = '💾 Kaydet'; }, 1400);
        this._addLog('Oyun ilerlemesi tarayıcıya kaydedildi.');
      }
    } catch (_) {
      // Ignore storage quota errors
    }
  }

  loadGame() {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    try {
      const saved = JSON.parse(raw);
      // Clear current non-hub building meshes
      this.buildingMeshes.forEach((m) => this.scene.remove(m));
      this.tubeMeshes.forEach((t) => this.scene.remove(t));
      this.buildingMeshes = [];
      this.tubeMeshes = [];
      this.state.buildings = [];

      this.state.credits = saved.credits ?? 260;
      this.state.o2Reserve = saved.o2Reserve ?? 100;
      this.state.hull = saved.hull ?? 100;
      this.state.solvedDeductions = saved.solvedDeductions || [];
      this.state.crackedSuspects = saved.crackedSuspects || [];
      this.state.chapter = saved.chapter || 1;
      this.state.verdictIssued = Boolean(saved.verdictIssued);
      this.state.finaleIssued = Boolean(saved.finaleIssued);
      this.state.eventIndex = saved.eventIndex || 0;
      this.state.easyMode = saved.easyMode !== undefined ? saved.easyMode : true;

      if (saved.evidence) {
        Object.keys(saved.evidence).forEach((id) => {
          if (this.state.evidence[id]) {
            this.state.evidence[id] = saved.evidence[id];
            this.world.setEvidenceVisualState(id, saved.evidence[id].state);
          }
        });
      }

      // Respawn all saved buildings
      const bList = saved.buildings && saved.buildings.length ? saved.buildings : [{ typeId: 'hub', x: 0, z: 0 }];
      bList.forEach((b) => this._spawnBuilding(b.typeId, b.x, b.z, true));

      if (this.state.chapter === 2) {
        this._applyChapter2Atmosphere();
      }
      const easyBtn = document.getElementById('btn-easy');
      easyBtn.textContent = this.state.easyMode ? '🧭 Kolay Mod: AÇIK' : '🧭 Kolay Mod: KAPALI';
      easyBtn.classList.toggle('easy-on', this.state.easyMode);
      this._addLog(`Kayıtlı oyun yüklendi (Bölüm ${this.state.chapter}, ${this.state.buildings.length} yapı).`, 'important');
    } catch (_) {
      this._addLog('Kayıtlı veri okunamadı; yeni oyun başlatıldı.');
    }
  }

  _applyChapter2Atmosphere() {
    document.getElementById('brand-sub').textContent = 'NOVA PELAGOS · DERİNLİK 780m · BÖLÜM II: DERİN ÇUKUR';
    this.scene.background = new THREE.Color(0x050c20);
    this.scene.fog = new THREE.FogExp2(0x061028, 0.013);
  }

  startChapter2() {
    this.sound.playSonarPing();
    document.getElementById('modal-victory').classList.add('hidden');
    this.state.chapter = 2;
    this.state.credits += 150;
    this._applyChapter2Atmosphere();
    this._addLog('BÖLÜM II BAŞLADI: DERİN ÇUKUR (780m)! Kuzeyde batık SS Borealis enkazından 3 yeni sinyal algılandı (+150 Cr fon)!', 'important');
    this.triggerSonar(true);
    this.saveGame(true);
    this._updateHUD();
  }

  openInterrogationRoom() {
    this.sound.playClick();
    document.getElementById('interrogate-feedback').textContent = '';
    this._renderInterrogation();
    document.getElementById('modal-interrogate').classList.remove('hidden');
  }

  _renderInterrogation() {
    const unlockedSuspects = SUSPECTS.filter((s) => s.chapter <= this.state.chapter);
    if (!unlockedSuspects.some((s) => s.id === this.selectedSuspectId)) {
      this.selectedSuspectId = unlockedSuspects[0].id;
    }

    const tabs = document.getElementById('suspect-tabs');
    tabs.innerHTML = '';
    unlockedSuspects.forEach((sus) => {
      const cracked = this.state.crackedSuspects.includes(sus.id);
      const btn = document.createElement('button');
      btn.className = `suspect-tab ${sus.id === this.selectedSuspectId ? 'active' : ''} ${cracked ? 'cracked' : ''}`;
      btn.innerHTML = `
        <div style="font-size:13px; font-weight:800;">${sus.avatar} ${sus.name} ${cracked ? '✓' : ''}</div>
        <div style="font-size:11px; color:#84a5b8;">${sus.role} ${cracked ? '· İTİRAF ALINDI' : '· SORGULANABİLİR'}</div>
      `;
      btn.onclick = () => {
        this.sound.playClick();
        this.selectedSuspectId = sus.id;
        document.getElementById('interrogate-feedback').textContent = '';
        this._renderInterrogation();
      };
      tabs.appendChild(btn);
    });

    const cur = unlockedSuspects.find((s) => s.id === this.selectedSuspectId);
    const isCracked = this.state.crackedSuspects.includes(cur.id);
    const body = document.getElementById('suspect-body');

    const recoveredSites = this.getActiveSites().filter((s) => this.state.evidence[s.id].state === 'recovered');

    if (isCracked) {
      body.innerHTML = `
        <div class="statement-box" style="opacity:0.65;"><strong>Önceki İfade:</strong> ${cur.statement}</div>
        <div class="confession-box"><strong>✓ ÇELİŞKİ KANITLANDI — İTİRAF:</strong><br/>${cur.confession}</div>
      `;
    } else {
      const hintHtml = this.state.easyMode
        ? `<div style="font-size:12px; color:#34d399; margin-bottom:10px;">💡 Kolay Mod İpucu: ${cur.hintText}</div>`
        : '';
      const presentHtml = recoveredSites.length
        ? `<div class="card-kicker" style="color:#f43f5e;">YALANI YAKALA — DELİL SUN:</div>
           <div class="present-grid">
             ${recoveredSites.map((s) => `<button class="present-btn" data-ev="${s.id}"><strong>${s.code}</strong> · ${s.title}</button>`).join('')}
           </div>`
        : `<div style="font-size:12.5px; color:#fbbf24;">Henüz yüzeye çıkarılmış bir deliliniz yok. Önce enkazlardan delil toplayıp tekrar sorguya gelin.</div>`;

      body.innerHTML = `
        <div class="statement-box"><strong>${cur.name} (${cur.role}):</strong><br/>${cur.statement}</div>
        ${hintHtml}
        ${presentHtml}
      `;

      body.querySelectorAll('.present-btn').forEach((btn) => {
        btn.onclick = () => this._presentEvidenceToSuspect(cur, btn.dataset.ev);
      });
    }
  }

  _presentEvidenceToSuspect(suspect, evId) {
    const fb = document.getElementById('interrogate-feedback');
    if (suspect.contradictIds.includes(evId)) {
      this.state.crackedSuspects.push(suspect.id);
      this.state.credits += suspect.rewardCredits;
      this.sound.playDeductionSolved();
      fb.style.color = '#34d399';
      fb.textContent = `✓ ÇELİŞKİ YAKALANDI! ${suspect.name} itiraf etti (+${suspect.rewardCredits} Kredi İstihbarat Ödülü)!`;
      this._addLog(`SORGU BAŞARILI: ${suspect.name} yalanı çürütüldü ve itiraf alındı (+${suspect.rewardCredits} Cr)!`, 'important');
      this.saveGame(true);
      this._renderInterrogation();
      this._updateHUD();
    } else {
      this.sound.playWarning();
      fb.style.color = '#f43f5e';
      fb.textContent = `✕ ${suspect.name}: "Bunun benim ifademle hiçbir ilgisi yok Müfettiş!" (Başka bir delil deneyin.)`;
    }
  }

  _updateEasyGuide(rates = this.computeRates()) {
    // Clear previous button highlights
    document.querySelectorAll('.guide-highlight').forEach((el) => el.classList.remove('guide-highlight'));
    const panel = document.getElementById('easy-guide-panel');
    if (!this.state.easyMode) {
      panel.classList.remove('active');
      return;
    }
    panel.classList.add('active');

    const titleEl = document.getElementById('easy-step-title');
    const bodyEl = document.getElementById('easy-step-body');
    const focusBtn = document.getElementById('btn-easy-focus');
    this.easyFocusTarget = null;
    focusBtn.style.display = 'none';

    const highlight = (selector) => {
      const el = document.querySelector(selector);
      if (el) el.classList.add('guide-highlight');
    };

    // Priority 1: Power deficit
    if (rates.powerNet < 0) {
      titleEl.textContent = '1. Acil: Enerji Üretimi Kur';
      bodyEl.innerHTML = 'Enerji eksiye düştü. Alttan <strong>[1] Enerji</strong> seçip turuncu hidrotermal yarığın yanına kurun (+%60 bonus).';
      highlight('.build-btn[data-type="geothermal"]');
      this.easyFocusTarget = this.world.vents[0];
      focusBtn.textContent = '📍 Hidrotermal Yarığa Odaklan';
      focusBtn.style.display = 'block';
      return;
    }

    // Priority 2: Low O2
    if (this.state.o2Reserve < 55 || rates.o2Net < 0) {
      titleEl.textContent = '2. Acil: Oksijen Ünitesi Kur';
      bodyEl.innerHTML = 'Oksijen dengesi düşüyor. Alttan <strong>[2] Oksijen</strong> seçip üssün yakınına yerleştirin.';
      highlight('.build-btn[data-type="o2"]');
      return;
    }

    // Priority 3: All 3 deductions solved -> Issue verdict
    if (this.state.solvedDeductions.length === DEDUCTIONS.length && !this.state.verdictIssued) {
      titleEl.textContent = 'Final: İddianameyi Yayınla!';
      bodyEl.innerHTML = '3 çıkarımın tamamını çözdünüz! <strong>⚖ DAVA PANOSU [TAB]</strong> ekranını açıp Resmi İddianameyi yayınlayın.';
      highlight('#btn-case');
      return;
    }

    // Priority 4: Solvable deduction pair waiting on Case Board
    const readyDed = DEDUCTIONS.find(
      (d) =>
        !this.state.solvedDeductions.includes(d.id) &&
        this.state.evidence[d.pair[0]].state === 'recovered' &&
        this.state.evidence[d.pair[1]].state === 'recovered'
    );
    if (readyDed) {
      titleEl.textContent = 'Dava Panosunda Eşleştir!';
      bodyEl.innerHTML = 'Birbiriyle bağlantılı 2 deliliniz hazır! <strong>⚖ DAVA PANOSU [TAB]</strong> açıp kırmızı iple eşleştirin (+Kredi ödülü).';
      highlight('#btn-case');
      return;
    }

    // Priority 5: Revealed evidence waiting for excavation or ROV scan
    const revealedSite = EVIDENCE_SITES.find((s) => this.state.evidence[s.id].state === 'revealed');
    if (revealedSite) {
      this.easyFocusTarget = revealedSite.pos;
      focusBtn.textContent = this.rov.active ? `🧭 ${revealedSite.district} Yönüne Çevir` : `📍 ${revealedSite.district} Deliline Odaklan`;
      focusBtn.style.display = 'block';

      if (this.rov.active) {
        titleEl.textContent = 'ROV ile Delile Yaklaş & Tara';
        bodyEl.innerHTML = `<strong>${revealedSite.district}</strong> hedefine uçup 16m yaklaşınca <strong>[R]</strong> tuşuna basılı tutarak lazerle tarayın.`;
        highlight('#btn-rov-scan');
      } else if (this.state.credits >= 95) {
        titleEl.textContent = 'Delili Yüzeye Çıkar';
        bodyEl.innerHTML = `<strong>${revealedSite.district}</strong> tespit edildi! <strong>[4] Kazı Kulesi</strong>'ni mavi halkanın yanına kurun veya <strong>🤿 ROV DALIŞ [V]</strong> ile bizzat tarayın.`;
        highlight('.build-btn[data-type="excavator"]');
      } else {
        titleEl.textContent = 'ROV ile Ücretsiz Tara!';
        bodyEl.innerHTML = `Kazı Kulesi için kredi az. <strong>🤿 ROV DALIŞ [V]</strong> ile <strong>${revealedSite.district}</strong> yanına uçup <strong>[R]</strong> ile ücretsiz lazer taraması yapın (+70 Cr)!`;
        highlight('#btn-rov');
      }
      return;
    }

    // Priority 6: Excavation currently running
    const excSite = EVIDENCE_SITES.find((s) => this.state.evidence[s.id].state === 'excavating');
    if (excSite) {
      const pct = Math.round(this.state.evidence[excSite.id].progress * 100);
      titleEl.textContent = `Kazı Sürüyor (%${pct})`;
      bodyEl.innerHTML = `ROV dronları <strong>${excSite.district}</strong> delilini çıkarıyor. Bu sırada <strong>[3] Yaşam Kapsülü</strong> kurup gelir artırabilirsiniz.`;
      highlight('.build-btn[data-type="habitat"]');
      return;
    }

    // Priority 7: Hidden evidence remains -> need Sonar Tower or Sonar Ping
    const hiddenSite = EVIDENCE_SITES.find((s) => this.state.evidence[s.id].state === 'hidden');
    if (hiddenSite) {
      const d = Math.hypot(hiddenSite.pos.x, hiddenSite.pos.z);
      if (d > this.getSonarRange()) {
        titleEl.textContent = 'Sonar Menzilini Genişlet';
        bodyEl.innerHTML = 'Kalan deliller daha derinde! <strong>[5] Sonar Kulesi</strong> kurup ardından <strong>◎ SONAR TARAMA [BOŞLUK]</strong> yapın.';
        highlight('.build-btn[data-type="sonar"]');
      } else {
        titleEl.textContent = 'Sonar Taraması Başlat';
        bodyEl.innerHTML = 'Gömülü delilleri ortaya çıkarmak için <strong>◎ SONAR TARAMA [BOŞLUK]</strong> butonuna basın.';
        highlight('#btn-sonar');
      }
      return;
    }

    titleEl.textContent = 'Bölüm I Tamamlandı!';
    bodyEl.innerHTML = 'Nova Pelagos gizemini çözdünüz. Koloniyi büyütmeye veya ROV ile batık şehri keşfetmeye devam edebilirsiniz.';
  }

  _addLog(msg, cls = '') {
    const feed = document.getElementById('log-feed');
    const div = document.createElement('div');
    div.className = `log-entry ${cls}`;
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    div.textContent = `[${ts}] ${msg}`;
    feed.prepend(div);
    while (feed.children.length > 18) feed.removeChild(feed.lastChild);
  }

  _updateCamera(dt) {
    const panSpeed = dt * (0.65 * this.camDist);
    const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));

    if (this.keys['KeyW'] || this.keys['ArrowUp']) this.camTarget.addScaledVector(forward, panSpeed);
    if (this.keys['KeyS'] || this.keys['ArrowDown']) this.camTarget.addScaledVector(forward, -panSpeed);
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) this.camTarget.addScaledVector(right, -panSpeed);
    if (this.keys['KeyD'] || this.keys['ArrowRight']) this.camTarget.addScaledVector(right, panSpeed);

    this.camTarget.x = Math.max(-58, Math.min(58, this.camTarget.x));
    this.camTarget.z = Math.max(-58, Math.min(58, this.camTarget.z));

    const horiz = Math.cos(this.camPitch) * this.camDist;
    this.camera.position.set(
      this.camTarget.x + Math.sin(this.camYaw) * horiz,
      Math.sin(this.camPitch) * this.camDist,
      this.camTarget.z + Math.cos(this.camYaw) * horiz
    );
    this.camera.lookAt(this.camTarget);
  }

  toggleROVMode(forceState = null) {
    const next = forceState !== null ? forceState : !this.rov.active;
    if (next === this.rov.active) return;

    const cockpitEl = document.getElementById('rov-cockpit');
    const bottomDock = document.getElementById('hud-bottom');
    const ctrlHint = document.getElementById('controls-hint');

    if (next) {
      this.selectBuildType(null);
      this.rov.enter(this.camTarget);
      cockpitEl.classList.add('active');
      bottomDock.style.display = 'none';
      ctrlHint.innerHTML = '<strong>WASD:</strong> Sürüş · <strong>E/Q:</strong> Yüksel/Dal · <strong>Fare Sürükle:</strong> Bak · <strong>R:</strong> Lazer Tara · <strong>V:</strong> Çık';
      this._addLog('ROV-01 "Nautilus" 1. şahıs dalış kokpitine geçildi. Enkazlara yaklaşıp [R] ile lazer taraması yapabilirsiniz.', 'evidence');
    } else {
      this.camTarget.set(this.rov.position.x, 0, this.rov.position.z);
      this.rov.exit();
      cockpitEl.classList.remove('active');
      bottomDock.style.display = 'flex';
      ctrlHint.innerHTML = '<strong>WASD:</strong> Hareket · <strong>Sağ Tık:</strong> Döndür · <strong>Tekerlek:</strong> Yakınlaştır · <strong>ESC:</strong> İptal';
      this._addLog('Koloni Komuta Kamerasına dönüldü.');
    }
  }

  _updateROVHuntersHUD(tel) {
    if (!tel) return;
    const dirs = ['K', 'KD', 'D', 'GD', 'G', 'GB', 'B', 'KB'];
    const dirLabel = dirs[Math.round(tel.headingDeg / 45) % 8];
    document.getElementById('rov-heading').textContent = `${String(tel.headingDeg).padStart(3, '0')}° ${dirLabel}`;
    document.getElementById('rov-depth').textContent = `${tel.depthMeters}m`;
    document.getElementById('rov-speed').textContent = `${tel.knots} kn`;

    const ret = document.getElementById('rov-reticle');
    const box = document.getElementById('rov-target-box');

    if (tel.lockedSite) {
      const { site, ev, dist, justRevealed } = tel.lockedSite;
      if (justRevealed) {
        this.world.setEvidenceVisualState(site.id, 'revealed');
        this.sound.playSonarPing();
        this._addLog(`ROV YAKIN TEMAS: ${site.district} enkazında gömülü delil tespit edildi!`, 'evidence');
      }
      ret.classList.add('locked');
      box.style.display = 'block';
      document.getElementById('rov-target-title').textContent = `${site.district.toUpperCase()} · ${dist.toFixed(1)}m`;
      document.getElementById('rov-target-sub').textContent =
        dist <= 16.5
          ? tel.scanningNow
            ? `LAZER TARAMA DEVAM EDİYOR... %${Math.round(ev.progress * 100)}`
            : 'Menzilde! Lazer taraması için [R] tuşuna basılı tutun'
          : 'Lazer taraması için 16m\'den daha fazla yaklaşın';
      document.getElementById('rov-scan-fill').style.width = `${Math.round(ev.progress * 100)}%`;
    } else {
      ret.classList.remove('locked');
      box.style.display = 'none';
    }
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const rawDt = this.clock.getDelta();
    const dt = Math.min(0.05, rawDt);
    const elapsed = this.clock.elapsedTime;

    // Live FPS readout updated twice per second
    this._fpsFrames++;
    this._fpsAccum += rawDt;
    if (this._fpsAccum >= 0.5) {
      const fps = Math.round(this._fpsFrames / this._fpsAccum);
      const badge = document.getElementById('fps-badge');
      if (badge) {
        badge.textContent = `${fps} FPS`;
        badge.style.color = fps >= 45 ? '#34d399' : fps >= 25 ? '#fbbf24' : '#f43f5e';
      }
      this._fpsFrames = 0;
      this._fpsAccum = 0;
    }

    if (this.rov.active) {
      const tel = this.rov.update(dt, elapsed, this.keys, EVIDENCE_SITES, this.state.evidence, (site) => {
        this.state.unreadEvidence++;
        this.state.credits += 70; // 45 base + 25 ROV field scan bonus
        this.world.setEvidenceVisualState(site.id, 'recovered');
        this.sound.playEvidenceFound();
        this._addLog(`ROV LAZER TARAMASI TAMAMLANDI: "${site.title}" (+70 Cr Saha Bonusu!). Dava Panosunu [TAB] açın!`, 'important');
      });
      this._updateROVHuntersHUD(tel);
    } else {
      this._updateCamera(dt);
      this._updateGhost();
    }
    this._simulationTick(dt);

    // Animate colony buildings (rotating radars, drills, pulsing coils)
    this.buildingMeshes.forEach((m) => {
      (m.userData.rotators || []).forEach((r) => {
        if (r.axis === 'z') r.obj.rotation.z += dt * r.speed;
        else r.obj.rotation.y += dt * r.speed;
      });
      (m.userData.pulsers || []).forEach((p, idx) => {
        p.material.emissiveIntensity = 1.4 + Math.sin(elapsed * 3.2 + idx) * 0.65;
      });
    });

    // Collect active excavation targets for ROV drones
    const activeTargets = EVIDENCE_SITES.filter((s) => this.state.evidence[s.id].state === 'excavating').map(
      (s) => s.pos
    );

    this.world.update(dt, elapsed, activeTargets);
    this.wildlife.update(dt, elapsed, this.rov.active ? this.rov.position : null);
    this.postfx.render(this.scene, this.camera, elapsed, this.rov.active);
  }
}

new BatikDosyaGame();
