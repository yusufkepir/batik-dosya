// BATIK DOSYA — Prosedürel 3D Koloni Yapıları ve Bağlantı Tünelleri
import * as THREE from '../vendor/three.module.min.js';

const hullMat = new THREE.MeshStandardMaterial({
  color: 0x263547,
  metalness: 0.72,
  roughness: 0.38
});

const brassMat = new THREE.MeshStandardMaterial({
  color: 0xb08a4e,
  metalness: 0.8,
  roughness: 0.3
});

const darkSteelMat = new THREE.MeshStandardMaterial({
  color: 0x151e29,
  metalness: 0.85,
  roughness: 0.45
});

function glowMat(color, intensity = 1.8) {
  return new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: intensity,
    roughness: 0.2,
    metalness: 0.1
  });
}

export function createBuildingMesh(typeId) {
  const group = new THREE.Group();
  group.userData.typeId = typeId;
  group.userData.rotators = [];
  group.userData.pulsers = [];

  // Concrete / steel foundation pad
  const padRadius = typeId === 'hub' ? 6.2 : 3.8;
  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(padRadius * 0.92, padRadius, 1.0, 8),
    darkSteelMat
  );
  pad.position.y = 0.5;
  pad.castShadow = true;
  pad.receiveShadow = true;
  group.add(pad);

  if (typeId === 'hub') {
    // Central geodesic command dome
    const domeBase = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.2, 1.6, 12), hullMat);
    domeBase.position.y = 1.6;
    group.add(domeBase);

    const glassDome = new THREE.Mesh(
      new THREE.SphereGeometry(4.3, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0c4a6e,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.72,
        roughness: 0.1,
        metalness: 0.2
      })
    );
    glassDome.position.y = 2.2;
    group.add(glassDome);

    // Warm interior command core
    const core = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 2.2, 10), glowMat(0xfbbf24, 1.3));
    core.position.y = 2.9;
    group.add(core);

    // Brass rib rings
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.18, 8, 24), brassMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.35;
    group.add(ring);

    // Rotating top sonar mast
    const mast = new THREE.Group();
    mast.position.y = 6.7;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.2, 8), brassMat);
    mast.add(pole);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 0.4), glowMat(0x38bdf8, 1.9));
    bar.position.y = 0.9;
    mast.add(bar);
    group.add(mast);
    group.userData.rotators.push({ obj: mast, speed: 1.1 });

    // Local warm point light
    const light = new THREE.PointLight(0x38bdf8, 28, 28, 1.7);
    light.position.y = 6.5;
    group.add(light);
  } else if (typeId === 'geothermal') {
    // Twin geothermal condenser towers
    [-1.4, 1.4].forEach((ox) => {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.15, 4.6, 10), hullMat);
      tower.position.set(ox, 3.0, 0);
      group.add(tower);

      const coil = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.16, 8, 16), glowMat(0xf97316, 2.2));
      coil.rotation.x = Math.PI / 2;
      coil.position.set(ox, 3.3, 0);
      group.add(coil);
      group.userData.pulsers.push(coil);
    });

    // Spinning turbine wheel
    const wheel = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.2, 6, 12), brassMat);
    wheel.position.set(0, 2.5, 1.5);
    group.add(wheel);
    group.userData.rotators.push({ obj: wheel, speed: 2.8, axis: 'z' });
  } else if (typeId === 'o2') {
    // Tri-cylinder pressurized electrolysis tanks
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 4.2, 12), glowMat(0x06b6d4, 1.4));
      tank.position.set(Math.cos(a) * 1.45, 2.8, Math.sin(a) * 1.45);
      group.add(tank);

      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.76, 10, 8), brassMat);
      cap.position.set(Math.cos(a) * 1.45, 4.9, Math.sin(a) * 1.45);
      group.add(cap);
    }
  } else if (typeId === 'habitat') {
    // Pressurized Art-Deco residential dome
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.1, 2.2, 14), hullMat);
    body.position.y = 1.9;
    group.add(body);

    const roof = new THREE.Mesh(
      new THREE.SphereGeometry(2.8, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
      brassMat
    );
    roof.position.y = 3.0;
    group.add(roof);

    // Warm lit portholes around the circumference
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.2), glowMat(0xfbbf24, 2.0));
      win.position.set(Math.cos(a) * 2.92, 2.1, Math.sin(a) * 2.92);
      win.lookAt(Math.cos(a) * 5, 2.1, Math.sin(a) * 5);
      group.add(win);
    }
  } else if (typeId === 'excavator') {
    // Heavy seabed gantry crane + purple/cyan forensic beacon
    [-1.6, 1.6].forEach((ox) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.45, 5.4, 0.45), brassMat);
      leg.position.set(ox, 3.2, 0);
      group.add(leg);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.5, 0.8), hullMat);
    beam.position.y = 5.8;
    group.add(beam);

    const drill = new THREE.Mesh(new THREE.ConeGeometry(0.65, 3.4, 8), glowMat(0xa855f7, 1.8));
    drill.rotation.x = Math.PI;
    drill.position.y = 2.6;
    group.add(drill);
    group.userData.rotators.push({ obj: drill, speed: 3.5 });
  } else if (typeId === 'sonar') {
    // Tall deep-sea sonar array tower
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.1, 7.2, 8), hullMat);
    spire.position.y = 4.1;
    group.add(spire);

    const dishGroup = new THREE.Group();
    dishGroup.position.y = 7.7;
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 0.4, 0.5, 14), brassMat);
    dish.rotation.z = Math.PI * 0.35;
    dishGroup.add(dish);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 10), glowMat(0x10b981, 2.4));
    beacon.position.y = 0.7;
    dishGroup.add(beacon);
    group.add(dishGroup);
    group.userData.rotators.push({ obj: dishGroup, speed: 1.6 });
    group.userData.pulsers.push(beacon);
  }

  return group;
}

export function createUmbilicalTube(posA, posB) {
  const mid = new THREE.Vector3(
    (posA.x + posB.x) * 0.5,
    Math.min(posA.y, posB.y) + 0.75,
    (posA.z + posB.z) * 0.5
  );
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(posA.x, posA.y + 1.1, posA.z),
    mid,
    new THREE.Vector3(posB.x, posB.y + 1.1, posB.z)
  );
  const geom = new THREE.TubeGeometry(curve, 18, 0.24, 6, false);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.35,
    metalness: 0.7,
    roughness: 0.3
  });
  return new THREE.Mesh(geom, mat);
}
