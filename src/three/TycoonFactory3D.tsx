import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useTycoonStore } from '../store/useTycoonStore';

export interface FloorMoveInput {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward positive)
  sprint: boolean;
}

interface TycoonFactory3DProps {
  isRotated90: boolean;
  moveInputRef: React.MutableRefObject<FloorMoveInput>;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function makeFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#293242';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3200; i++) {
    const v = 36 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 7},${v + 15})`;
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 9);
  return tex;
}

function makeHazardStripe(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#0f172a';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 24, 0);
    ctx.lineTo(x + 4, 64);
    ctx.lineTo(x - 20, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(14, 1);
  return tex;
}

function makeBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 220;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 220);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 1024, 16);
  ctx.fillRect(0, 204, 1024, 16);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MK TECH  //  GEMBA 3D', 512, 104);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 30px monospace';
  ctx.fillText('DESERT AIR COOLERS  &  MICROWAVE OVENS', 512, 164);
  return new THREE.CanvasTexture(c);
}

function makeCoolerMesh(defective: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyColor = defective ? 0xef4444 : 0xf1f5f9;
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: 0.3,
    metalness: 0.1,
    emissive: defective ? 0x991b1b : 0x000000,
    emissiveIntensity: defective ? 0.7 : 0,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x9c6b3b, roughness: 0.85 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.65), bodyMat);
  body.position.y = 0.6;
  body.castShadow = true;
  g.add(body);

  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.52, 0.06), darkMat);
  grille.position.set(0, 0.74, 0.32);
  g.add(grille);

  const padL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.66, 0.45), padMat);
  padL.position.set(-0.43, 0.7, 0);
  const padR = padL.clone();
  padR.position.x = 0.43;
  g.add(padL, padR);

  if (defective) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.06, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 1.45;
    g.add(ring);
  }
  return g;
}

function makeMicrowaveMesh(defective: boolean): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    color: defective ? 0xef4444 : 0xdbe4ee,
    roughness: 0.25,
    metalness: 0.7,
    emissive: defective ? 0x991b1b : 0x000000,
    emissiveIntensity: defective ? 0.75 : 0,
  });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.52, 0.6), steelMat);
  body.position.y = 0.28;
  body.castShadow = true;
  g.add(body);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.05), glassMat);
  door.position.set(-0.08, 0.28, 0.29);
  g.add(door);

  const led = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.06, 0.05),
    new THREE.MeshBasicMaterial({ color: defective ? 0xff3333 : 0x10b981 })
  );
  led.position.set(0.28, 0.38, 0.29);
  g.add(led);

  if (defective) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.64, 0.06, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.95;
    g.add(ring);
  }
  return g;
}

function makeDeliveryTruck(): { group: THREE.Group; cargoBoxes: THREE.Mesh[] } {
  const g = new THREE.Group();
  const cabMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 });
  const trailerMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4, metalness: 0.2 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const boxMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.35, 3.4), darkMat);
  deck.position.y = 0.9;
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(5.8, 2.5, 0.18), trailerMat);
  frontWall.position.set(0, 2.25, 1.6);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 3.4), trailerMat);
  sideL.position.set(-2.85, 2.25, 0);
  const sideR = sideL.clone();
  sideR.position.x = 2.85;
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.14, 3.4), trailerMat);
  roof.position.set(0, 3.55, 0);
  g.add(deck, frontWall, sideL, sideR, roof);

  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 2.5), cabMat);
  cab.position.set(4.0, 1.9, 0.2);
  cab.castShadow = true;
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.85, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.8 })
  );
  windshield.position.set(5.05, 2.25, 0.2);
  g.add(cab, windshield);

  const wheelGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.35, 14);
  wheelGeo.rotateX(Math.PI / 2);
  for (const wx of [-1.8, 1.4, 4.1]) {
    for (const wz of [-1.45, 1.45]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(wx, 0.5, wz);
      g.add(w);
    }
  }

  const cargoBoxes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const b = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 0.9), boxMat);
    b.position.set(-1.85 + col * 1.22, 1.5 + (row % 2) * 0.9, 0.65 - Math.floor(row / 2) * 1.1);
    b.visible = false;
    g.add(b);
    cargoBoxes.push(b);
  }
  return { group: g, cargoBoxes };
}

function makeWorkerMesh(colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const vest = new THREE.Mesh(
    new THREE.BoxGeometry(0.5, 0.65, 0.3),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.4 })
  );
  vest.position.y = 1.05;
  vest.castShadow = true;
  const legs = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.2, 0.75, 10),
    new THREE.MeshStandardMaterial({ color: 0x1e293b })
  );
  legs.position.y = 0.38;
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2b18c })
  );
  head.position.y = 1.56;
  const hat = new THREE.Mesh(
    new THREE.SphereGeometry(0.21, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xfacc15 })
  );
  hat.position.y = 1.62;
  g.add(legs, vest, head, hat);
  return g;
}

function buildEngineerHandTool(): { root: THREE.Group; laserBeam: THREE.Mesh } {
  const root = new THREE.Group();
  root.position.set(0.32, -0.27, -0.54);

  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.75 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.72 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, emissive: 0x4c0505 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.36), slateMat);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.024, 0.3), crimsonMat);
  stripe.position.y = 0.01;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.055),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  screen.position.set(0, 0.02, 0.182);
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.15), gloveMat);
  hand.position.set(0.01, -0.1, 0.09);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.065, 0.34, 10), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
  arm.rotation.x = Math.PI / 2 - 0.18;
  arm.position.set(0.04, -0.15, 0.27);

  const beamGeo = new THREE.CylinderGeometry(0.006, 0.006, 14, 8);
  beamGeo.rotateX(Math.PI / 2);
  const laserBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.92 })
  );
  laserBeam.position.set(0, 0.01, -7.2);
  laserBeam.visible = false;

  root.add(body, stripe, screen, hand, arm, laserBeam);
  return { root, laserBeam };
}

export const TycoonFactory3D: React.FC<TycoonFactory3DProps> = ({ isRotated90, moveInputRef }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rotatedRef = useRef(isRotated90);
  rotatedRef.current = isRotated90;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c1322);
    scene.fog = new THREE.Fog(0x0c1322, 22, 54);

    const camera = new THREE.PerspectiveCamera(
      64,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      90
    );
    camera.rotation.order = 'YXZ';

    // Grounded Engineer starts STANDING ON THE FACTORY FLOOR facing the assembly lines & waiting MK Truck!
    const playerPos = new THREE.Vector3(0, 1.72, -8.8);
    let playerYaw = Math.PI; // Facing +Z toward the conveyors & MK Delivery Truck!
    let playerPitch = -0.06;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.26;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Bright Industrial Daylight + Overhead High-Bay Fixtures
    scene.add(new THREE.HemisphereLight(0xf0f9ff, 0x1e293b, 1.35));
    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.6);
    dirLight.position.set(11, 20, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.left = -16;
    dirLight.shadow.camera.right = 16;
    dirLight.shadow.camera.top = 16;
    dirLight.shadow.camera.bottom = -16;
    scene.add(dirLight);

    // Epoxy Floor & Green 5S Center Walkway
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 30),
      new THREE.MeshStandardMaterial({ map: makeFloorTexture(), roughness: 0.62, metalness: 0.14 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const walkway = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 22),
      new THREE.MeshStandardMaterial({ color: 0x059669, transparent: true, opacity: 0.3, roughness: 0.55 })
    );
    walkway.rotation.x = -Math.PI / 2;
    walkway.position.set(0, 0.01, 0);
    scene.add(walkway);

    const stripeMat = new THREE.MeshStandardMaterial({ map: makeHazardStripe(), roughness: 0.6 });
    for (const lx of [-2.4, 2.4]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 22), stripeMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(lx, 0.02, 0);
      scene.add(strip);
    }

    // Industrial Side Walls, Roof Trusses & Overhead MK Banner Gantry above Loading Dock
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x162033, roughness: 0.82 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.4 });
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8, 30), wallMat);
    leftWall.position.set(-12.5, 4, 0);
    const rightWall = leftWall.clone();
    rightWall.position.x = 12.5;
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(25, 8, 0.4), wallMat);
    backWall.position.set(0, 4, -14.5);
    scene.add(leftWall, rightWall, backWall);

    for (let z = -10; z <= 10; z += 5) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(25, 0.38, 0.32), steelMat);
      truss.position.set(0, 7.4, z);
      scene.add(truss);
    }

    const bannerTex = makeBannerTexture();
    const bannerFront = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 2.0), new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide }));
    bannerFront.position.set(0, 5.6, 10.6);
    bannerFront.rotation.y = Math.PI; // Facing grounded engineer looking +Z!
    scene.add(bannerFront);

    // Parallel Conveyor Lines (Left = Desert Coolers, Right = Microwaves)
    const convMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.35 });
    const rollerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.85, roughness: 0.22 });
    const buildBelt = (xPos: number) => {
      const grp = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.8, 19.5), convMat);
      base.position.set(xPos, 0.4, 1.0);
      base.receiveShadow = true;
      grp.add(base);
      const rGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.32, 8);
      rGeo.rotateZ(Math.PI / 2);
      for (let z = -8.4; z <= 10.4; z += 0.75) {
        const r = new THREE.Mesh(rGeo, rollerMat);
        r.position.set(xPos, 0.84, z);
        grp.add(r);
      }
      return grp;
    };

    const coolerBelt = buildBelt(-4.6);
    const microwaveBelt = buildBelt(4.6);
    scene.add(coolerBelt, microwaveBelt);

    // Waiting MK Delivery Truck at z = 12.6
    const truck = makeDeliveryTruck();
    truck.group.position.set(0, 0, 12.6);
    scene.add(truck.group);

    // First-Person Gloved Hand + MK Tactical Scanner attached to Camera
    const handTool = buildEngineerHandTool();
    camera.add(handTool.root);
    scene.add(camera);

    // Physical Installed 3D Lean Upgrade Props
    const upgradeProps = new Map<string, THREE.Group>();
    const makeUpgradeProp = (id: string, colorHex: number, pos: [number, number, number], size: [number, number, number]) => {
      const g = new THREE.Group();
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(size[0], size[1], size[2]),
        new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.45 })
      );
      base.position.y = size[1] / 2;
      base.castShadow = true;
      const topGlow = new THREE.Mesh(
        new THREE.BoxGeometry(size[0] + 0.08, 0.1, size[2] + 0.08),
        new THREE.MeshBasicMaterial({ color: 0x10b981 })
      );
      topGlow.position.y = size[1] + 0.08;
      g.add(base, topGlow);
      g.position.set(pos[0], pos[1], pos[2]);
      g.visible = false;
      scene.add(g);
      upgradeProps.set(id, g);
    };

    makeUpgradeProp('shadow_board_5s', 0xe2e8f0, [-7.4, 0, -2.5], [0.3, 2.2, 2.4]);
    makeUpgradeProp('kanban_supermarket', 0x10b981, [-7.2, 0, 2.8], [1.4, 2.0, 2.4]);
    makeUpgradeProp('poka_yoke_sensor', 0x06b6d4, [-4.6, 0, 8.6], [2.2, 2.2, 0.4]);
    makeUpgradeProp('smed_quick_clamp', 0xdc2626, [7.2, 0, -4.5], [1.6, 1.3, 1.2]);
    makeUpgradeProp('heijunka_leveler', 0xf59e0b, [0, 0, -8.5], [2.2, 2.0, 0.35]);
    makeUpgradeProp('spc_six_sigma', 0x3b82f6, [7.2, 0, 2.5], [1.2, 1.9, 1.1]);

    // Dynamic 3D Object Pools
    const stationVisuals = new Map<
      string,
      {
        root: THREE.Group;
        progressBar: THREE.Mesh;
        beacon: THREE.Mesh;
        alertRing: THREE.Mesh;
        worker: THREE.Group;
        wipBoxes: THREE.Mesh[];
        hitTarget: THREE.Mesh;
      }
    >();
    const productVisuals = new Map<string, THREE.Group>();
    const hazardVisuals = new Map<string, THREE.Group>();
    const buildPadVisuals = new Map<string, THREE.Group>();
    const particles: BurstParticle[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);

    const spawnBurst = (pos: THREE.Vector3, colorHex: number, count = 16) => {
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(
          sparkGeo,
          new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
        );
        mesh.position.copy(pos);
        scene.add(mesh);
        particles.push({
          mesh,
          vel: new THREE.Vector3((Math.random() - 0.5) * 6, 2.2 + Math.random() * 4, (Math.random() - 0.5) * 6),
          life: 0,
          maxLife: 0.5 + Math.random() * 0.3,
        });
      }
    };

    const ensureStationVisual = (st: ReturnType<typeof useTycoonStore.getState>['stations'][number]) => {
      if (stationVisuals.has(st.id)) return stationVisuals.get(st.id)!;
      const root = new THREE.Group();
      root.position.set(st.position[0], 0, st.position[2]);

      const pillarMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.65, roughness: 0.35 });
      const pL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.8, 0.18), pillarMat);
      pL.position.set(-1.1, 1.4, 0);
      const pR = pL.clone();
      pR.position.x = 1.1;
      const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.24, 0.32), pillarMat);
      beam.position.set(0, 2.85, 0);
      root.add(pL, pR, beam);

      const barBg = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.16, 0.16), new THREE.MeshBasicMaterial({ color: 0x0f172a }));
      barBg.position.set(0, 3.16, 0);
      const progressBar = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: 0x10b981 }));
      progressBar.position.set(0, 3.16, 0);
      root.add(barBg, progressBar);

      const beacon = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 14, 14),
        new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 1.4 })
      );
      beacon.position.set(0, 3.55, 0);
      root.add(beacon);

      const alertRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.09, 8, 24),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      alertRing.rotation.x = Math.PI / 2;
      alertRing.position.set(0, 2.5, 0);
      alertRing.visible = false;
      root.add(alertRing);

      const worker = makeWorkerMesh(st.isBottleneck ? 0xf97316 : 0xeab308);
      worker.position.set(st.line === 'cooler' ? 1.5 : -1.5, 0, 0);
      root.add(worker);

      const wipBoxes: THREE.Mesh[] = [];
      const wipMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.75 });
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), wipMat);
        b.position.set(st.line === 'cooler' ? -1.45 : 1.45, 0.24 + (i % 3) * 0.48, -0.4 + Math.floor(i / 3) * 0.65);
        b.visible = false;
        root.add(b);
        wipBoxes.push(b);
      }

      const hitTarget = new THREE.Mesh(new THREE.BoxGeometry(3.0, 3.8, 3.0), new THREE.MeshBasicMaterial({ visible: false }));
      hitTarget.position.set(0, 1.9, 0);
      hitTarget.userData = { interactKind: 'station', interactId: st.id };
      root.add(hitTarget);

      scene.add(root);
      const entry = { root, progressBar, beacon, alertRing, worker, wipBoxes, hitTarget };
      stationVisuals.set(st.id, entry);
      return entry;
    };

    // Controls: Desktop WASD + Drag Look + 1-Click Raycast | Mobile Joystick + Drag Look + 1-Tap Raycast
    const keys = new Set<string>();
    const velocity = new THREE.Vector3();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();
    const desiredVel = new THREE.Vector3();

    let droneYaw = 0;
    let isPointerDown = false;
    let pointerMoved = false;
    let downX = 0;
    let downY = 0;
    let prevX = 0;
    let prevY = 0;
    let laserFlash = 0;
    let recoilZ = 0;
    let walkTime = 0;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const handleTapAt = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      let u: number;
      let v: number;
      if (rotatedRef.current) {
        u = (clientY - rect.top) / Math.max(1, rect.height);
        v = (rect.right - clientX) / Math.max(1, rect.width);
      } else {
        u = (clientX - rect.left) / Math.max(1, rect.width);
        v = (clientY - rect.top) / Math.max(1, rect.height);
      }
      pointerNdc.set(u * 2 - 1, -(v * 2 - 1));
      raycaster.setFromCamera(pointerNdc, camera);

      const candidates: THREE.Object3D[] = [];
      // Priority: Build Hologram Pads -> Defective Products -> 5S Hazards -> Stations
      buildPadVisuals.forEach((grp) => candidates.push(grp));
      productVisuals.forEach((grp) => candidates.push(grp));
      hazardVisuals.forEach((grp) => candidates.push(grp));
      stationVisuals.forEach((vObj) => {
        if (vObj.root.visible) candidates.push(vObj.hitTarget);
      });

      const hits = raycaster.intersectObjects(candidates, true);
      if (hits.length === 0) return;

      for (const hit of hits) {
        let obj: THREE.Object3D | null = hit.object;
        while (obj) {
          const { interactKind, interactId } = obj.userData as { interactKind?: string; interactId?: string };
          if (interactKind && interactId) {
            laserFlash = 0.14;
            recoilZ = 0.08;
            const st = useTycoonStore.getState();
            if (interactKind === 'build_pad') {
              spawnBurst(hit.point, 0x10b981, 28);
              st.installBuildPad(interactId);
              return;
            }
            if (interactKind === 'product') {
              spawnBurst(hit.point, 0x10b981, 18);
              st.tapProduct(interactId);
              return;
            }
            if (interactKind === 'hazard') {
              spawnBurst(hit.point, 0xf59e0b, 20);
              st.tapHazard(interactId);
              return;
            }
            if (interactKind === 'station') {
              spawnBurst(hit.point, 0x38bdf8, 10);
              st.tapStation(interactId);
              return;
            }
          }
          obj = obj.parent;
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => keys.add(e.code);
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    const onPointerDown = (e: PointerEvent) => {
      isPointerDown = true;
      pointerMoved = false;
      downX = e.clientX;
      downY = e.clientY;
      prevX = e.clientX;
      prevY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isPointerDown) return;
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 10) pointerMoved = true;
      if (pointerMoved) {
        const rawDx = e.clientX - prevX;
        const rawDy = e.clientY - prevY;
        const dx = rotatedRef.current ? rawDy : rawDx;
        const dy = rotatedRef.current ? -rawDx : rawDy;
        prevX = e.clientX;
        prevY = e.clientY;

        const mode = useTycoonStore.getState().cameraMode;
        if (mode === 'engineer_fp') {
          useTycoonStore.getState().clearFocusTarget();
          playerYaw -= dx * 0.0046;
          playerPitch = Math.max(-0.55, Math.min(0.45, playerPitch - dy * 0.0036));
        } else {
          droneYaw = Math.max(-0.7, Math.min(0.7, droneYaw - dx * 0.004));
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (isPointerDown && !pointerMoved) {
        handleTapAt(e.clientX, e.clientY);
      }
      isPointerDown = false;
    };

    const dom = renderer.domElement;
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObs = new ResizeObserver(() => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    });
    resizeObs.observe(container);

    // 60 FPS Simulation + Grounded Engineer Loop
    const clock = new THREE.Clock();
    let animId = 0;
    let sparkTimer = 0;
    let prevShipped = 0;
    let truckBounce = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      const store = useTycoonStore.getState();
      store.tickShift(dt);
      const state = useTycoonStore.getState();
      const paused = Boolean(state.activeMiniGame || state.shopOpen || state.passportOpen);

      // GROUNDED ENGINEER ON THE FACTORY FLOOR MOVEMENT!
      const isFp = state.cameraMode === 'engineer_fp';
      handTool.root.visible = isFp;

      if (isFp && !paused) {
        const mob = moveInputRef.current;
        let moveF = mob.moveY;
        let moveR = mob.moveX;
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveF += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveF -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveR += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveR -= 1;

        const manualMoving = Math.abs(moveF) > 0.06 || Math.abs(moveR) > 0.06;
        if (manualMoving) {
          if (state.focusTargetPos) store.clearFocusTarget();
          const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || mob.sprint;
          const speed = sprint ? 8.2 : 5.4;
          forwardVec.set(-Math.sin(playerYaw), 0, -Math.cos(playerYaw)).normalize();
          rightVec.set(Math.cos(playerYaw), 0, -Math.sin(playerYaw)).normalize();
          const len = Math.max(1, Math.hypot(moveF, moveR));
          desiredVel.set(
            (forwardVec.x * (moveF / len) + rightVec.x * (moveR / len)) * speed,
            0,
            (forwardVec.z * (moveF / len) + rightVec.z * (moveR / len)) * speed
          );
          velocity.lerp(desiredVel, Math.min(1, dt * 13));
        } else if (state.focusTargetPos) {
          // Smoothly turn & auto-approach tapped crisis / build hologram!
          const [tx, , tz] = state.focusTargetPos;
          const dx = tx - playerPos.x;
          const dz = tz - playerPos.z;
          const dist = Math.hypot(dx, dz);
          const desiredYaw = Math.atan2(-dx, -dz);
          let diff = ((desiredYaw - playerYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          playerYaw += diff * Math.min(1, dt * 6.5);
          if (dist > 4.6) {
            desiredVel.set((dx / dist) * 5.8, 0, (dz / dist) * 5.8);
            velocity.lerp(desiredVel, Math.min(1, dt * 8));
          } else {
            velocity.lerp(desiredVel.set(0, 0, 0), Math.min(1, dt * 10));
            if (Math.abs(diff) < 0.08) store.clearFocusTarget();
          }
        } else {
          velocity.lerp(desiredVel.set(0, 0, 0), Math.min(1, dt * 11));
        }

        const speedNow = velocity.length();
        if (speedNow > 0.02) {
          let nx = Math.max(-9.8, Math.min(9.8, playerPos.x + velocity.x * dt));
          let nz = Math.max(-11.8, Math.min(9.8, playerPos.z + velocity.z * dt));
          // Glide cleanly around the 2 conveyor lines
          if (nz > -8.6 && nz < 10.6) {
            if (nx > -5.75 && nx < -3.45) nx = Math.abs(nx - -3.45) < Math.abs(nx - -5.75) ? -3.45 : -5.75;
            if (nx > 3.45 && nx < 5.75) nx = Math.abs(nx - 3.45) < Math.abs(nx - 5.75) ? 3.45 : 5.75;
          }
          playerPos.x = nx;
          playerPos.z = nz;
          walkTime += dt * 10.5;
        }

        camera.position.lerp(playerPos, Math.min(1, dt * 14));
        camera.rotation.y = playerYaw;
        camera.rotation.x = playerPitch;
        if (Math.abs(camera.fov - 64) > 0.2) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, 64, Math.min(1, dt * 8));
          camera.updateProjectionMatrix();
        }

        // Gloved MK Scanner hand bob + laser flash
        recoilZ = THREE.MathUtils.lerp(recoilZ, 0, Math.min(1, dt * 14));
        const bob = speedNow > 0.4 ? 0.015 : 0.003;
        handTool.root.position.set(
          0.32 + Math.sin(walkTime) * bob,
          -0.27 - Math.abs(Math.cos(walkTime)) * bob,
          -0.54 + recoilZ
        );
        if (laserFlash > 0) {
          laserFlash -= dt;
          handTool.laserBeam.visible = true;
        } else {
          handTool.laserBeam.visible = false;
        }
      } else if (!isFp) {
        // Optional Drone Aerial Overview Camera
        const targetX = Math.sin(droneYaw) * 21;
        const targetZ = 2 + Math.cos(droneYaw) * 21;
        camera.position.lerp(new THREE.Vector3(targetX, 15.0, targetZ), Math.min(1, dt * 7));
        camera.lookAt(0, 0.8, 1.5);
        if (Math.abs(camera.fov - 48) > 0.2) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, 48, Math.min(1, dt * 8));
          camera.updateProjectionMatrix();
        }
      }

      // Sync Conveyors & Installed Solid 3D Lean Upgrades
      coolerBelt.visible = state.stations.some((s) => s.line === 'cooler');
      microwaveBelt.visible = state.stations.some((s) => s.line === 'microwave');

      const pendingUpgradeIds = new Set(state.pendingBuildPads.map((p) => p.upgradeId));
      upgradeProps.forEach((grp, id) => {
        const owned = (state.upgrades[id as keyof typeof state.upgrades] ?? 0) > 0;
        grp.visible = owned && !pendingUpgradeIds.has(id as keyof typeof state.upgrades);
      });

      // Sync Glowing 3D Floor Build Hologram Pads (Snap-to-Install!)
      const livePadIds = new Set(state.pendingBuildPads.map((p) => p.id));
      buildPadVisuals.forEach((mesh, id) => {
        if (!livePadIds.has(id)) {
          scene.remove(mesh);
          buildPadVisuals.delete(id);
        }
      });
      for (const pad of state.pendingBuildPads) {
        let grp = buildPadVisuals.get(pad.id);
        if (!grp) {
          grp = new THREE.Group();
          const holo = new THREE.Mesh(
            new THREE.BoxGeometry(1.5, 1.8, 1.5),
            new THREE.MeshBasicMaterial({ color: 0x10b981, wireframe: true })
          );
          holo.position.y = 1.0;
          const beam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.15, 0.5, 5.2, 14, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
          );
          beam.position.y = 2.6;
          const hit = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.0, 2.4), new THREE.MeshBasicMaterial({ visible: false }));
          hit.position.y = 1.5;
          hit.userData = { interactKind: 'build_pad', interactId: pad.id };
          grp.add(holo, beam, hit);
          grp.position.set(pad.position[0], 0, pad.position[2]);
          scene.add(grp);
          buildPadVisuals.set(pad.id, grp);
        }
        grp.children[0].rotation.y = elapsed * 1.6;
      }

      // Sync Stations, Jam Sparks & WIP Boxes
      const activeIds = new Set(state.stations.map((s) => s.id));
      stationVisuals.forEach((vObj, id) => {
        vObj.root.visible = activeIds.has(id);
      });

      sparkTimer += dt;
      for (const st of state.stations) {
        const vis = ensureStationVisual(st);
        vis.root.visible = true;
        vis.progressBar.scale.x = Math.max(0.05, st.progress);
        (vis.progressBar.material as THREE.MeshBasicMaterial).color.setHex(
          st.jammed ? 0xef4444 : st.isBottleneck ? 0xf59e0b : 0x10b981
        );

        const bMat = vis.beacon.material as THREE.MeshStandardMaterial;
        if (st.jammed) {
          bMat.color.setHex(0xef4444);
          bMat.emissive.setHex(0xdc2626);
          bMat.emissiveIntensity = 1.8 + Math.sin(elapsed * 12) * 1.2;
          vis.alertRing.visible = true;
          vis.alertRing.scale.setScalar(1 + Math.sin(elapsed * 10) * 0.16);
          vis.worker.position.y = Math.abs(Math.sin(elapsed * 10)) * 0.25;
          if (sparkTimer > 0.22) spawnBurst(new THREE.Vector3(st.position[0], 1.6, st.position[2]), 0xf59e0b, 4);
        } else {
          bMat.color.setHex(0x10b981);
          bMat.emissive.setHex(0x059669);
          bMat.emissiveIntensity = 1.0;
          vis.alertRing.visible = false;
          vis.worker.position.y = Math.abs(Math.sin(elapsed * 4.5 + st.slotIndex)) * 0.08;
        }
        vis.wipBoxes.forEach((box, idx) => {
          box.visible = idx < st.queueCount;
        });
      }
      if (sparkTimer > 0.22) sparkTimer = 0;

      // Sync Moving Products
      const liveProdIds = new Set(state.products.map((p) => p.id));
      productVisuals.forEach((mesh, id) => {
        if (!liveProdIds.has(id)) {
          scene.remove(mesh);
          productVisuals.delete(id);
        }
      });
      for (const prod of state.products) {
        let mesh = productVisuals.get(prod.id);
        if (!mesh) {
          mesh = prod.kind === 'cooler' ? makeCoolerMesh(prod.isDefective) : makeMicrowaveMesh(prod.isDefective);
          const hitbox = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 2.0), new THREE.MeshBasicMaterial({ visible: false }));
          hitbox.position.y = 1.0;
          hitbox.userData = { interactKind: 'product', interactId: prod.id };
          mesh.add(hitbox);
          scene.add(mesh);
          productVisuals.set(prod.id, mesh);
        }
        const beltX = prod.kind === 'cooler' ? -4.6 : 4.6;
        mesh.position.set(beltX, 0.88, THREE.MathUtils.lerp(4.8, 11.4, prod.progress));
        if (prod.isDefective) mesh.rotation.y = Math.sin(elapsed * 14) * 0.28;
      }

      // Sync 5S Floor Hazards
      const liveHazIds = new Set(state.hazards.map((h) => h.id));
      hazardVisuals.forEach((mesh, id) => {
        if (!liveHazIds.has(id)) {
          scene.remove(mesh);
          hazardVisuals.delete(id);
        }
      });
      for (const haz of state.hazards) {
        let mesh = hazardVisuals.get(haz.id);
        if (!mesh) {
          mesh = new THREE.Group();
          if (haz.kind === 'oil_leak') {
            const puddle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.85, 0.92, 0.05, 20),
              new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.9 })
            );
            puddle.position.y = 0.04;
            const ring = new THREE.Mesh(
              new THREE.RingGeometry(0.9, 1.08, 22),
              new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide })
            );
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.06;
            mesh.add(puddle, ring);
          } else {
            const box1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.95, 1.05), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.8 }));
            box1.position.y = 0.48;
            box1.castShadow = true;
            const tag = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
            tag.position.y = 1.65;
            mesh.add(box1, tag);
          }
          const hitbox = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.3, 2.3), new THREE.MeshBasicMaterial({ visible: false }));
          hitbox.position.y = 1.0;
          hitbox.userData = { interactKind: 'hazard', interactId: haz.id };
          mesh.add(hitbox);
          mesh.position.set(haz.position[0], 0, haz.position[2]);
          scene.add(mesh);
          hazardVisuals.set(haz.id, mesh);
        }
        mesh.scale.setScalar(1 + Math.sin(elapsed * 7) * 0.05);
      }

      // Delivery Truck Cargo & Bounce
      if (state.shippedGoodUnits > prevShipped) {
        truckBounce = 0.35;
        spawnBurst(new THREE.Vector3(0, 2.2, 11.6), 0x10b981, 12);
      }
      prevShipped = state.shippedGoodUnits;
      truckBounce = THREE.MathUtils.lerp(truckBounce, 0, Math.min(1, dt * 10));
      truck.group.position.y = truckBounce;
      const filledBoxes = Math.min(12, Math.ceil(state.shippedGoodUnits / 2));
      truck.cargoBoxes.forEach((b, idx) => {
        b.visible = idx < filledBoxes;
      });

      // Burst Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          particles.splice(i, 1);
          continue;
        }
        p.vel.y -= 11 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        const fade = 1 - p.life / p.maxLife;
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = fade;
        p.mesh.scale.setScalar(fade);
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.dispose();
    };
  }, [moveInputRef]);

  return (
    <div
      ref={mountRef}
      id="mk-tycoon-3d-viewport"
      className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
    />
  );
};
