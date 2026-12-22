import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { pickText } from '../i18n/translations';
import { useGameStore, type AimTargetInfo } from '../store/useGameStore';
import type { MissionSchema, TacticalToolId } from '../types/mission';

export interface MobileControlState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward positive)
  lookDeltaX: number;
  lookDeltaY: number;
  triggerAction: boolean;
}

interface FactoryScene3DProps {
  mission: MissionSchema;
  mobileInputRef: React.MutableRefObject<MobileControlState>;
}

interface InteractiveRef {
  id: string;
  kind: 'station' | 'operator' | 'clutter' | 'evidence' | 'kaizen';
  stationId?: string;
  mesh: THREE.Object3D;
  worldPos: THREE.Vector3;
  radius: number;
}

function createConcreteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#252b36';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle industrial concrete grain
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 32 + Math.floor(Math.random() * 22);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Expansion joint grid
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 512, 512);
  ctx.beginPath();
  ctx.moveTo(256, 0);
  ctx.lineTo(256, 512);
  ctx.moveTo(0, 256);
  ctx.lineTo(512, 256);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 10);
  return tex;
}

function createHazardStripeTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#111827';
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
  tex.repeat.set(16, 1);
  return tex;
}

function buildDesertCoolerMesh(): THREE.Group {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xe8edf3, roughness: 0.35, metalness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5, metalness: 0.3 });
  const padMat = new THREE.MeshStandardMaterial({ color: 0x9c6b3b, roughness: 0.9, metalness: 0.05 });

  // Main molded plastic body
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.08, 0.56), bodyMat);
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);

  // Front air louver grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.52, 0.05), darkMat);
  grille.position.set(0, 0.78, 0.28);
  g.add(grille);

  // Side honeycomb cooling pads
  const padL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.62, 0.42), padMat);
  padL.position.set(-0.38, 0.72, 0);
  g.add(padL);
  const padR = padL.clone();
  padR.position.x = 0.38;
  g.add(padR);

  // Top control strip (MK red accent)
  const ctrl = new THREE.Mesh(
    new THREE.BoxGeometry(0.54, 0.09, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3 })
  );
  ctrl.position.set(0, 1.09, 0.28);
  g.add(ctrl);

  // 4 Caster wheels
  const wheelGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.04, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.28, 0.28]) {
    for (const wz of [-0.2, 0.2]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(wx, 0.05, wz);
      g.add(w);
    }
  }
  return g;
}

function buildMicrowaveMesh(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.72 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.15, metalness: 0.6 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.52), steelMat);
  body.position.y = 0.22;
  body.castShadow = true;
  g.add(body);

  // Door glass window
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.34, 0.04), glassMat);
  door.position.set(-0.08, 0.22, 0.26);
  g.add(door);

  // Handle
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.28, 0.06), steelMat);
  handle.position.set(0.14, 0.22, 0.29);
  g.add(handle);

  // Digital keypad & green clock
  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.03), glassMat);
  panel.position.set(0.28, 0.22, 0.26);
  g.add(panel);
  const clock = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.04), ledMat);
  clock.position.set(0.28, 0.32, 0.27);
  g.add(clock);

  return g;
}

function buildOperatorMesh(vestColor = 0xeab308): THREE.Group {
  const g = new THREE.Group();
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.45 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd6a580, roughness: 0.65 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.82, 10), pantsMat);
  legs.position.y = 0.41;
  g.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), vestMat);
  torso.position.y = 1.1;
  torso.castShadow = true;
  g.add(torso);

  // Reflective stripe
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.43, 0.06, 0.25),
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0 })
  );
  stripe.position.y = 1.02;
  g.add(stripe);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), skinMat);
  head.position.y = 1.54;
  g.add(head);

  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
  hat.position.y = 1.58;
  g.add(hat);

  return g;
}

function buildTacticalViewmodel(): {
  root: THREE.Group;
  models: Record<TacticalToolId, THREE.Group>;
  laserBeam: THREE.Mesh;
} {
  const root = new THREE.Group();
  root.position.set(0.28, -0.24, -0.52);

  const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.65 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.5 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.4, emissive: 0x550808 });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35, metalness: 0.2 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

  // 1. MK Laser Diagnostic Scanner Gun (CoD-style tactical viewmodel)
  const scanner = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.34), slateMat);
  scanner.add(body);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.09), darkMat);
  grip.position.set(0, -0.11, 0.07);
  grip.rotation.x = 0.25;
  scanner.add(grip);
  const stripeL = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.022, 0.28), crimsonMat);
  stripeL.position.set(0, 0.01, -0.01);
  scanner.add(stripeL);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.055), screenMat);
  screen.position.set(0, 0.02, 0.172);
  scanner.add(screen);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.03, 0.08, 12), darkMat);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.01, -0.2);
  scanner.add(nozzle);

  // Tactical Laser Beam (visible briefly when firing!)
  const beamGeo = new THREE.CylinderGeometry(0.006, 0.006, 12, 8);
  beamGeo.rotateX(Math.PI / 2);
  const laserBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.9 })
  );
  laserBeam.position.set(0, 0.01, -6.2);
  laserBeam.visible = false;
  scanner.add(laserBeam);

  // 2. AR Spaghetti Visor Frame
  const arVisor = new THREE.Group();
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.15, 0.018), darkMat);
  tablet.rotation.y = -0.25;
  tablet.rotation.x = -0.18;
  arVisor.add(tablet);
  const arScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.21, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xdc2626, transparent: true, opacity: 0.45 })
  );
  arScreen.position.z = 0.011;
  tablet.add(arScreen);

  // 3. Rugged Digital Stopwatch
  const stopwatch = new THREE.Group();
  const swCase = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.032, 20), yellowMat);
  swCase.rotation.x = Math.PI / 2;
  stopwatch.add(swCase);
  const swFace = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 20), darkMat);
  swFace.rotation.x = Math.PI / 2;
  stopwatch.add(swFace);
  const swLcd = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 0.045), new THREE.MeshBasicMaterial({ color: 0x94a3b8 }));
  swLcd.position.z = 0.02;
  stopwatch.add(swLcd);
  const swBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.03, 10), crimsonMat);
  swBtn.position.set(0, 0.095, 0);
  stopwatch.add(swBtn);

  // 4. 5S Red-Tag Tactical Applicator
  const redTagGun = new THREE.Group();
  const rtBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.11, 0.28), crimsonMat);
  redTagGun.add(rtBody);
  const rtGrip = grip.clone();
  redTagGun.add(rtGrip);
  const rtMag = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.09, 0.08), new THREE.MeshStandardMaterial({ color: 0xf8fafc }));
  rtMag.position.set(0, 0.08, -0.05);
  redTagGun.add(rtMag);

  // 5. Kaizen Pneumatic Impact Driver
  const kaizenDrill = new THREE.Group();
  const drBody = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.055, 0.24, 14), slateMat);
  drBody.rotation.x = Math.PI / 2;
  kaizenDrill.add(drBody);
  const drStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 14), crimsonMat);
  drStripe.rotation.x = Math.PI / 2;
  drStripe.position.z = -0.06;
  kaizenDrill.add(drStripe);
  const drBit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.015, 0.14, 10),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 })
  );
  drBit.rotation.x = Math.PI / 2;
  drBit.position.z = -0.19;
  kaizenDrill.add(drBit);
  const drGrip = grip.clone();
  kaizenDrill.add(drGrip);

  const models: Record<TacticalToolId, THREE.Group> = {
    laser_scanner: scanner,
    ar_spaghetti: arVisor,
    stopwatch,
    red_tag_5s: redTagGun,
    kaizen_build: kaizenDrill,
  };

  Object.values(models).forEach((m) => {
    m.visible = false;
    root.add(m);
  });
  models.laser_scanner.visible = true;

  return { root, models, laserBeam };
}

export const FactoryScene3D: React.FC<FactoryScene3DProps> = ({ mission, mobileInputRef }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    // Scene & Renderer
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b101b);
    scene.fog = new THREE.FogExp2(0x0b101b, 0.024);

    const camera = new THREE.PerspectiveCamera(
      68,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      85
    );
    camera.rotation.order = 'YXZ';
    camera.position.set(
      mission.playerSpawn.position[0],
      mission.playerSpawn.position[1],
      mission.playerSpawn.position[2]
    );
    let yaw = mission.playerSpawn.yawRad;
    let pitch = -0.04;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Lighting — Atmospheric Tactical Industrial Lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.95);
    scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.45);
    dirLight.position.set(8, 16, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 45;
    dirLight.shadow.camera.left = -18;
    dirLight.shadow.camera.right = 18;
    dirLight.shadow.camera.top = 18;
    dirLight.shadow.camera.bottom = -18;
    scene.add(dirLight);

    // Overhead high-bay cool fill lights
    for (const zPos of [-8, 2, 11]) {
      const bayLight = new THREE.PointLight(0xe0f2fe, 14, 18, 1.6);
      bayLight.position.set(0, 7.2, zPos);
      scene.add(bayLight);
    }

    // Factory Floor
    const floorTex = createConcreteTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 36),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78, metalness: 0.12 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Yellow/Black Hazard Walkway Lanes
    const stripeTex = createHazardStripeTexture();
    const stripeMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.65 });
    for (const laneX of [-3.3, 3.3]) {
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 28), stripeMat);
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(laneX, 0.015, 0.5);
      scene.add(lane);
    }

    // Industrial Walls & Roof Trusses
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x161f30, roughness: 0.85, metalness: 0.2 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.7 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(32, 9.5, 0.5), wallMat);
    backWall.position.set(0, 4.75, -16.5);
    scene.add(backWall);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(32, 9.5, 0.5), wallMat);
    frontWall.position.set(0, 4.75, 17.5);
    scene.add(frontWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9.5, 34), wallMat);
    leftWall.position.set(-15.5, 4.75, 0.5);
    scene.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9.5, 34), wallMat);
    rightWall.position.set(15.5, 4.75, 0.5);
    scene.add(rightWall);

    // Roof Steel Beams + Glowing Skylights + Volumetric Dust Shafts
    const skylightMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let z = -12; z <= 12; z += 6) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(31, 0.45, 0.35), steelMat);
      truss.position.set(0, 8.6, z);
      scene.add(truss);

      const skylight = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 2.2), skylightMat);
      skylight.rotation.x = Math.PI / 2;
      skylight.position.set(0, 9.1, z + 2.5);
      scene.add(skylight);

      const shaft = new THREE.Mesh(new THREE.ConeGeometry(3.8, 9.2, 16, 1, true), shaftMat);
      shaft.position.set(0, 4.5, z + 2.5);
      scene.add(shaft);
    }

    // Background Warehouse Racks along Far Left & Far Right Walls
    const rackOrange = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.5 });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x9a7b56, roughness: 0.85 });
    for (const side of [-12.8, 12.8]) {
      for (let z = -10; z <= 10; z += 5) {
        const rack = new THREE.Group();
        for (const px of [-0.9, 0.9]) {
          for (const pz of [-1.8, 1.8]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.4, 0.12), rackOrange);
            post.position.set(px, 2.2, pz);
            rack.add(post);
          }
        }
        for (const sy of [1.2, 2.6, 4.0]) {
          const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 3.8), steelMat);
          shelf.position.y = sy;
          rack.add(shelf);
          const crate = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.85, 1.3), boxMat);
          crate.position.set(0, sy + 0.48, -0.8);
          rack.add(crate);
          const crate2 = crate.clone();
          crate2.position.z = 0.85;
          rack.add(crate2);
        }
        rack.position.set(side, 0, z);
        scene.add(rack);
      }
    }

    // Dual Parallel Roller Conveyors (Left = Desert Air Coolers, Right = Microwaves)
    const convFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 });
    const rollerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
    const rollerGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.25, 10);
    rollerGeo.rotateZ(Math.PI / 2);

    for (const cx of [-6.5, 6.5]) {
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 25), convFrameMat);
      railL.position.set(cx - 0.68, 0.82, 0.5);
      scene.add(railL);
      const railR = railL.clone();
      railR.position.x = cx + 0.68;
      scene.add(railR);

      // Conveyor legs
      for (let z = -11; z <= 12; z += 4.6) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.8, 0.1), convFrameMat);
        leg.position.set(cx, 0.4, z);
        scene.add(leg);
      }
      // Rollers
      for (let z = -11.5; z <= 12.5; z += 0.6) {
        const roller = new THREE.Mesh(rollerGeo, rollerMat);
        roller.position.set(cx, 0.85, z);
        scene.add(roller);
      }
    }

    // Animated Moving Products on Both Lines
    const coolerUnits: THREE.Group[] = [];
    for (let i = 0; i < 6; i++) {
      const cooler = buildDesertCoolerMesh();
      cooler.position.set(-6.5, 0.88, 11 - i * 4.2);
      cooler.rotation.y = Math.PI / 2;
      scene.add(cooler);
      coolerUnits.push(cooler);
    }

    const microwaveUnits: THREE.Group[] = [];
    for (let i = 0; i < 6; i++) {
      const mw = buildMicrowaveMesh();
      mw.position.set(6.5, 0.89, 11 - i * 4.2);
      mw.rotation.y = -Math.PI / 2;
      scene.add(mw);
      microwaveUnits.push(mw);
    }

    // Overhead Live LED Andon Board (CanvasTexture updated dynamically)
    const andonCanvas = document.createElement('canvas');
    andonCanvas.width = 1024;
    andonCanvas.height = 256;
    const andonCtx = andonCanvas.getContext('2d')!;
    const andonTex = new THREE.CanvasTexture(andonCanvas);
    const andonBoard = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 1.8, 0.25),
      [
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
        new THREE.MeshBasicMaterial({ map: andonTex }),
        new THREE.MeshBasicMaterial({ map: andonTex }),
      ]
    );
    andonBoard.position.set(0, 5.9, -2.5);
    scene.add(andonBoard);

    const drawAndonBoard = () => {
      const st = useGameStore.getState();
      const m = st.metrics;
      if (!m) return;
      const healthy = m.bottleneckCycleTimeSec <= m.taktTimeSec;
      andonCtx.fillStyle = '#080c14';
      andonCtx.fillRect(0, 0, 1024, 256);
      andonCtx.strokeStyle = healthy ? '#10b981' : '#dc2626';
      andonCtx.lineWidth = 10;
      andonCtx.strokeRect(8, 8, 1008, 240);

      andonCtx.fillStyle = '#f8fafc';
      andonCtx.font = 'bold 34px "JetBrains Mono", monospace';
      andonCtx.textAlign = 'center';
      andonCtx.fillText(
        `MK GEMBA 3D  //  ${mission.code}  //  ${healthy ? 'FLOW OPTIMAL' : 'BOTTLENECK ALERT'}`,
        512,
        62
      );

      andonCtx.font = 'bold 54px "JetBrains Mono", monospace';
      andonCtx.fillStyle = healthy ? '#10b981' : '#ef4444';
      andonCtx.fillText(
        `TAKT: ${m.taktTimeSec}s   |   MAX CT: ${m.bottleneckCycleTimeSec}s`,
        512,
        142
      );

      andonCtx.font = 'bold 40px "JetBrains Mono", monospace';
      andonCtx.fillStyle = '#e2e8f0';
      andonCtx.fillText(
        `OEE: ${Math.round(m.oee * 100)}%   |   WIP: ${m.totalWip}   |   FPY: ${(m.qualityFpy * 100).toFixed(1)}%`,
        512,
        214
      );
      andonTex.needsUpdate = true;
    };
    drawAndonBoard();

    // Interactive Registries
    const interactives: InteractiveRef[] = [];
    const beaconMeshes: { stationId: string; bulb: THREE.Mesh; light: THREE.PointLight }[] = [];
    const clutterMeshes = new Map<string, THREE.Group>();
    const kaizenVisuals = new Map<string, { holo: THREE.Group; solid: THREE.Group; stationId: string }>();

    // Build Mission Stations, Operators, Andon Beacons & Kaizen Holograms
    for (const stCfg of mission.stations) {
      const [sx, , sz] = stCfg.position;
      const isCooler = stCfg.line === 'cooler';
      const benchGroup = new THREE.Group();
      benchGroup.position.set(sx, 0, sz);

      // Overhead station gantry frame
      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), steelMat);
      frame.position.set(0, 3.1, 0);
      benchGroup.add(frame);

      for (const px of [-1.05, 1.05]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.1, 0.1), steelMat);
        post.position.set(px, 1.55, 0);
        benchGroup.add(post);
      }

      // Station code plate
      const plateCanvas = document.createElement('canvas');
      plateCanvas.width = 256;
      plateCanvas.height = 96;
      const pCtx = plateCanvas.getContext('2d')!;
      pCtx.fillStyle = '#0f172a';
      pCtx.fillRect(0, 0, 256, 96);
      pCtx.fillStyle = stCfg.isPrimaryBottleneck ? '#dc2626' : '#334155';
      pCtx.fillRect(0, 0, 256, 16);
      pCtx.fillStyle = '#f8fafc';
      pCtx.font = 'bold 44px monospace';
      pCtx.textAlign = 'center';
      pCtx.fillText(stCfg.code, 128, 70);
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.42, 0.08),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(plateCanvas) })
      );
      plate.position.set(0, 3.35, 0);
      benchGroup.add(plate);

      // Andon Stack Light Beacon
      const beaconPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), steelMat);
      beaconPole.position.set(isCooler ? 1.0 : -1.0, 3.35, 0);
      benchGroup.add(beaconPole);

      const isAlert = Boolean(stCfg.hasAndonAlert || stCfg.isPrimaryBottleneck);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: isAlert ? 0xef4444 : 0x10b981,
        emissive: isAlert ? 0xdc2626 : 0x059669,
        emissiveIntensity: isAlert ? 2.4 : 0.9,
      });
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.28, 14), bulbMat);
      bulb.position.set(isCooler ? 1.0 : -1.0, 3.7, 0);
      benchGroup.add(bulb);

      const bLight = new THREE.PointLight(isAlert ? 0xdc2626 : 0x10b981, isAlert ? 12 : 2, 10, 1.5);
      bLight.position.set(sx + (isCooler ? 1.0 : -1.0), 3.7, sz);
      scene.add(bLight);
      beaconMeshes.push({ stationId: stCfg.id, bulb, light: bLight });

      scene.add(benchGroup);

      interactives.push({
        id: stCfg.id,
        kind: 'station',
        stationId: stCfg.id,
        mesh: benchGroup,
        worldPos: new THREE.Vector3(sx, 1.4, sz),
        radius: 2.0,
      });

      // Operator
      const opMesh = buildOperatorMesh(stCfg.isPrimaryBottleneck ? 0xf97316 : 0xeab308);
      opMesh.position.set(stCfg.operatorPosition[0], 0, stCfg.operatorPosition[2]);
      opMesh.rotation.y = isCooler ? -Math.PI / 2 : Math.PI / 2;
      scene.add(opMesh);

      const hasInterview = mission.interviews.some((iv) => iv.stationId === stCfg.id);
      if (hasInterview) {
        // Subtle floating indicator diamond above interviewable operator
        const marker = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.15, 0),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
        );
        marker.position.y = 2.08;
        opMesh.add(marker);

        interactives.push({
          id: `op_${stCfg.id}`,
          kind: 'operator',
          stationId: stCfg.id,
          mesh: opMesh,
          worldPos: new THREE.Vector3(stCfg.operatorPosition[0], 1.4, stCfg.operatorPosition[2]),
          radius: 1.5,
        });
      }

      // Kaizen Build Hologram + Solid Countermeasure
      if (stCfg.kaizenSlot) {
        const slotPos = new THREE.Vector3(
          sx + (isCooler ? 1.65 : -1.65),
          0,
          sz + 1.15
        );
        const holoMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          wireframe: true,
          transparent: true,
          opacity: 0.72,
        });
        const solidMat = new THREE.MeshStandardMaterial({
          color: 0x10b981,
          roughness: 0.3,
          metalness: 0.65,
        });

        const holo = new THREE.Group();
        const solid = new THREE.Group();

        if (stCfg.kaizenSlot.type === 'shadow_board') {
          const boardGeo = new THREE.BoxGeometry(0.12, 1.6, 1.3);
          const hb = new THREE.Mesh(boardGeo, holoMat);
          hb.position.y = 1.3;
          holo.add(hb);

          const sb = new THREE.Mesh(boardGeo, new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }));
          sb.position.y = 1.3;
          solid.add(sb);
          // Shadow tool silhouettes
          for (let ti = -0.4; ti <= 0.4; ti += 0.26) {
            const toolBar = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.55, 0.08), solidMat);
            toolBar.position.set(0, 1.35, ti);
            solid.add(toolBar);
          }
        } else {
          // Poka-Yoke Alignment Sensor Arch
          const archGeo = new THREE.BoxGeometry(1.1, 1.1, 0.9);
          const ha = new THREE.Mesh(archGeo, holoMat);
          ha.position.y = 1.35;
          holo.add(ha);

          const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.2, 0.12), solidMat);
          pillarL.position.set(-0.45, 1.2, 0);
          const pillarR = pillarL.clone();
          pillarR.position.x = 0.45;
          const beamTop = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.16, 0.24), solidMat);
          beamTop.position.set(0, 1.8, 0);
          const sensorHead = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.12, 0.25, 12),
            new THREE.MeshBasicMaterial({ color: 0x34d399 })
          );
          sensorHead.position.set(0, 1.6, 0);
          solid.add(pillarL, pillarR, beamTop, sensorHead);
        }

        holo.position.copy(slotPos);
        solid.position.copy(slotPos);
        solid.visible = false;
        scene.add(holo);
        scene.add(solid);
        kaizenVisuals.set(stCfg.kaizenSlot.actionId, { holo, solid, stationId: stCfg.id });

        interactives.push({
          id: stCfg.kaizenSlot.actionId,
          kind: 'kaizen',
          stationId: stCfg.id,
          mesh: holo,
          worldPos: new THREE.Vector3(slotPos.x, 1.3, slotPos.z),
          radius: 1.8,
        });
      }
    }

    // Build 5S Clutter Items
    for (const item of mission.clutterItems) {
      const grp = new THREE.Group();
      grp.position.set(item.position[0], item.position[1], item.position[2]);

      if (item.kind === 'oil_leak') {
        const puddle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.72, 0.78, 0.04, 22),
          new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.08, metalness: 0.85 })
        );
        puddle.position.y = 0.03;
        grp.add(puddle);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.75, 0.86, 24),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        grp.add(ring);
      } else if (item.kind === 'excess_wip') {
        const pallet = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.14, 1.3),
          new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 })
        );
        pallet.position.y = 0.07;
        grp.add(pallet);
        const stack1 = new THREE.Mesh(
          new THREE.BoxGeometry(0.95, 0.95, 0.95),
          new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 })
        );
        stack1.position.set(-0.1, 0.62, 0);
        stack1.rotation.y = 0.2;
        stack1.castShadow = true;
        grp.add(stack1);
        const stack2 = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.55, 0.65),
          new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 })
        );
        stack2.position.set(0.15, 1.35, -0.1);
        stack2.rotation.y = -0.35;
        grp.add(stack2);
      } else {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(item.size[0], item.size[1], item.size[2]),
          new THREE.MeshStandardMaterial({
            color: item.kind === 'broken_pallet' ? 0x7c2d12 : 0xb45309,
            roughness: 0.85,
          })
        );
        crate.position.y = item.size[1] / 2;
        crate.rotation.y = 0.18;
        crate.castShadow = true;
        grp.add(crate);
      }

      // Red-Tag target halo
      const halo = new THREE.Mesh(
        new THREE.BoxGeometry(item.size[0] + 0.14, Math.max(0.45, item.size[1] + 0.14), item.size[2] + 0.14),
        new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true, transparent: true, opacity: 0.45 })
      );
      halo.position.y = Math.max(0.25, item.size[1] / 2);
      grp.add(halo);

      scene.add(grp);
      clutterMeshes.set(item.id, grp);

      interactives.push({
        id: item.id,
        kind: 'clutter',
        stationId: item.targetStationId,
        mesh: grp,
        worldPos: new THREE.Vector3(item.position[0], Math.max(0.5, item.size[1] / 2), item.position[2]),
        radius: 1.5,
      });
    }

    // Build Physical Field Evidence Objects (Reject Bin & Maintenance Terminal)
    for (const ev of mission.evidenceCards) {
      if (!ev.worldPosition) continue;
      const [ex, , ez] = ev.worldPosition;
      const grp = new THREE.Group();
      grp.position.set(ex, 0, ez);

      if (ev.sourceType === 'defect_bin') {
        const bin = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.82, 0.85),
          new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.45 })
        );
        bin.position.y = 0.41;
        bin.castShadow = true;
        grp.add(bin);
        // Defective door frame sticking out
        const door = new THREE.Mesh(
          new THREE.BoxGeometry(0.65, 0.45, 0.08),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7 })
        );
        door.position.set(0, 0.9, 0);
        door.rotation.set(0.3, 0.4, 0.25);
        grp.add(door);
      } else {
        // Maintenance Log Terminal Kiosk
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 0.45), steelMat);
        stand.position.y = 0.68;
        grp.add(stand);
        const screen = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.38, 0.06),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        screen.position.set(0, 1.48, 0.14);
        screen.rotation.x = -0.35;
        grp.add(screen);
      }

      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14, 0),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, wireframe: true })
      );
      beacon.position.y = 1.95;
      grp.add(beacon);

      scene.add(grp);
      interactives.push({
        id: ev.id,
        kind: 'evidence',
        mesh: grp,
        worldPos: new THREE.Vector3(ex, 1.0, ez),
        radius: 1.5,
      });
    }

    // Build 3D Spaghetti AR Floor Trails
    const spaghettiGroup = new THREE.Group();
    spaghettiGroup.visible = false;
    for (const sp of mission.spaghettiPaths) {
      const pts = sp.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      const curve = new THREE.CatmullRomCurve3(pts, false);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 64, 0.075, 8, false),
        new THREE.MeshBasicMaterial({
          color: sp.color === 'crimson' ? 0xef4444 : 0xf59e0b,
          transparent: true,
          opacity: 0.85,
        })
      );
      spaghettiGroup.add(tube);
    }
    scene.add(spaghettiGroup);

    // First-Person Tactical Viewmodel attached to Camera
    const viewmodel = buildTacticalViewmodel();
    camera.add(viewmodel.root);
    scene.add(camera);

    // Input handling
    const keys = new Set<string>();
    let isDraggingLook = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let laserFlashTimer = 0;
    let recoilOffset = 0;
    let currentAimRef: InteractiveRef | null = null;

    const executePrimaryAction = () => {
      const store = useGameStore.getState();
      if (store.warRoomOpen || store.activeInterviewStationId || store.debriefOpen) return;

      // Trigger recoil & laser beam flash
      recoilOffset = 0.08;
      if (store.activeTool === 'laser_scanner' || store.activeTool === 'red_tag_5s') {
        laserFlashTimer = 0.14;
      }

      const target = currentAimRef;
      if (!target) {
        if (store.activeTool === 'ar_spaghetti') {
          store.toggleArSpaghetti();
        }
        return;
      }

      if (target.kind === 'operator' && target.stationId) {
        store.setActiveInterviewStation(target.stationId);
        return;
      }

      if (target.kind === 'evidence') {
        store.collectFieldEvidence(target.id);
        return;
      }

      if (target.kind === 'clutter') {
        if (store.activeTool === 'red_tag_5s' || store.activeTool === 'laser_scanner') {
          store.clearClutterItem(target.id);
        } else {
          store.setActiveTool('red_tag_5s');
          store.clearClutterItem(target.id);
        }
        return;
      }

      if (target.kind === 'kaizen' && target.stationId) {
        if (store.activeTool !== 'kaizen_build') {
          store.setActiveTool('kaizen_build');
        }
        store.installKaizenAtStation(target.stationId);
        return;
      }

      if (target.kind === 'station') {
        if (store.activeTool === 'stopwatch') {
          store.measureStationStopwatch(target.id);
        } else if (store.activeTool === 'kaizen_build') {
          const stCfg = mission.stations.find((s) => s.id === target.id);
          if (stCfg?.kaizenSlot) {
            store.installKaizenAtStation(target.id);
          } else {
            store.scanStation(target.id);
          }
        } else {
          store.scanStation(target.id);
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const store = useGameStore.getState();
      if (e.code === 'Tab') {
        e.preventDefault();
        store.setWarRoomOpen(!store.warRoomOpen);
        return;
      }
      if (store.warRoomOpen || store.activeInterviewStationId || store.debriefOpen) return;

      keys.add(e.code);
      if (e.code === 'Digit1') store.setActiveTool('laser_scanner');
      else if (e.code === 'Digit2') {
        store.setActiveTool('ar_spaghetti');
      } else if (e.code === 'KeyV') {
        store.toggleArSpaghetti();
      } else if (e.code === 'Digit3') store.setActiveTool('stopwatch');
      else if (e.code === 'Digit4') store.setActiveTool('red_tag_5s');
      else if (e.code === 'Digit5') store.setActiveTool('kaizen_build');
      else if (e.code === 'KeyE' || e.code === 'KeyF') {
        executePrimaryAction();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };

    const onMouseMove = (e: MouseEvent) => {
      const store = useGameStore.getState();
      if (store.warRoomOpen || store.activeInterviewStationId || store.debriefOpen) return;
      if (document.pointerLockElement === renderer.domElement) {
        yaw -= e.movementX * 0.0022;
        pitch = Math.max(-0.85, Math.min(0.75, pitch - e.movementY * 0.0022));
      } else if (isDraggingLook) {
        const dx = e.clientX - lastMouseX;
        const dy = e.clientY - lastMouseY;
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
        yaw -= dx * 0.004;
        pitch = Math.max(-0.85, Math.min(0.75, pitch - dy * 0.004));
      }
    };

    const onMouseDown = (e: MouseEvent) => {
      const store = useGameStore.getState();
      if (store.warRoomOpen || store.activeInterviewStationId || store.debriefOpen) return;
      if (e.button === 0) {
        if (document.pointerLockElement === renderer.domElement) {
          executePrimaryAction();
        } else {
          isDraggingLook = true;
          lastMouseX = e.clientX;
          lastMouseY = e.clientY;
          if (renderer.domElement.requestPointerLock) {
            try {
              renderer.domElement.requestPointerLock();
            } catch {
              // PointerLock not supported on mobile; drag-look remains active
            }
          }
          if (currentAimRef) {
            executePrimaryAction();
          }
        }
      }
    };

    const onMouseUp = () => {
      isDraggingLook = false;
    };

    const onPointerLockChange = () => {
      useGameStore.getState().setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);
    window.addEventListener('resize', onResize);

    // Animation Loop
    const clock = new THREE.Clock();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();
    const camDir = new THREE.Vector3();
    const toTarget = new THREE.Vector3();

    let animId = 0;
    let hudSyncTimer = 0;
    let walkTime = 0;
    let prevMetricsHash = '';

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;
      const store = useGameStore.getState();
      const modalOpen = store.warRoomOpen || Boolean(store.activeInterviewStationId) || store.debriefOpen;

      // Sync mobile touch look & trigger
      const mob = mobileInputRef.current;
      if (!modalOpen) {
        if (mob.lookDeltaX !== 0 || mob.lookDeltaY !== 0) {
          yaw -= mob.lookDeltaX * 0.0045;
          pitch = Math.max(-0.85, Math.min(0.75, pitch - mob.lookDeltaY * 0.0045));
          mob.lookDeltaX = 0;
          mob.lookDeltaY = 0;
        }
        if (mob.triggerAction) {
          mob.triggerAction = false;
          executePrimaryAction();
        }
      }

      camera.rotation.y = yaw;
      camera.rotation.x = pitch;

      // Movement (WASD + Arrows + Mobile Virtual Joystick)
      let moveF = 0;
      let moveR = 0;
      if (!modalOpen) {
        if (keys.has('KeyW') || keys.has('ArrowUp')) moveF += 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) moveF -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) moveR += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) moveR -= 1;
        moveF += mob.moveY;
        moveR += mob.moveX;
      }

      const speed = 5.4;
      const moving = Math.abs(moveF) > 0.05 || Math.abs(moveR) > 0.05;
      if (moving) {
        forwardVec.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
        rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
        const nextX = camera.position.x + (forwardVec.x * moveF + rightVec.x * moveR) * speed * dt;
        const nextZ = camera.position.z + (forwardVec.z * moveF + rightVec.z * moveR) * speed * dt;
        // Clamp within factory aisle bounds
        camera.position.x = Math.max(-11.2, Math.min(11.2, nextX));
        camera.position.z = Math.max(-13.8, Math.min(15.2, nextZ));
        walkTime += dt * 9.5;
      }

      // First-Person Viewmodel Tool Switching, Walk Bob & Recoil
      for (const [toolId, grp] of Object.entries(viewmodel.models)) {
        grp.visible = toolId === store.activeTool;
      }
      recoilOffset = THREE.MathUtils.lerp(recoilOffset, 0, Math.min(1, dt * 14));
      const bobX = moving ? Math.sin(walkTime) * 0.014 : Math.sin(elapsed * 1.4) * 0.003;
      const bobY = moving ? Math.abs(Math.cos(walkTime)) * 0.016 : Math.cos(elapsed * 1.8) * 0.003;
      viewmodel.root.position.set(0.28 + bobX, -0.24 - bobY, -0.52 + recoilOffset);

      if (laserFlashTimer > 0) {
        laserFlashTimer -= dt;
        viewmodel.laserBeam.visible = true;
      } else {
        viewmodel.laserBeam.visible = false;
      }

      // Animate Moving Desert Coolers & Microwaves along Conveyors
      const beltSpeed = store.metrics && store.metrics.bottleneckCycleTimeSec <= store.metrics.taktTimeSec ? 0.95 : 0.38;
      for (const c of coolerUnits) {
        c.position.z -= beltSpeed * dt;
        if (c.position.z < -11.5) c.position.z = 12.2;
      }
      for (const m of microwaveUnits) {
        m.position.z -= beltSpeed * dt;
        if (m.position.z < -11.5) m.position.z = 12.2;
      }

      // Sync 5S Clutter visibility
      const clearedSet = new Set(store.clearedClutterIds);
      clutterMeshes.forEach((mesh, id) => {
        mesh.visible = !clearedSet.has(id);
      });

      // Sync Kaizen Hologram vs Solid Countermeasure
      const kaizenSet = new Set(store.installedKaizenIds);
      kaizenVisuals.forEach(({ holo, solid }, actionId) => {
        const installed = kaizenSet.has(actionId);
        holo.visible = !installed;
        solid.visible = installed;
        if (!installed) {
          holo.rotation.y = elapsed * 0.9;
        }
      });

      // Sync Spaghetti AR visibility
      spaghettiGroup.visible = store.arSpaghettiActive;

      // Sync Andon Beacon Colors & Pulse
      for (const b of beaconMeshes) {
        const stMetric = store.metrics?.stations.find((s) => s.stationId === b.stationId);
        const isAlert = Boolean(stMetric?.exceedsTakt);
        const mat = b.bulb.material as THREE.MeshStandardMaterial;
        if (isAlert) {
          const pulse = 1.6 + Math.sin(elapsed * 7.5) * 1.1;
          mat.color.setHex(0xef4444);
          mat.emissive.setHex(0xdc2626);
          mat.emissiveIntensity = pulse;
          b.light.color.setHex(0xdc2626);
          b.light.intensity = 9 + Math.sin(elapsed * 7.5) * 5;
        } else {
          mat.color.setHex(0x10b981);
          mat.emissive.setHex(0x059669);
          mat.emissiveIntensity = 1.0;
          b.light.color.setHex(0x10b981);
          b.light.intensity = 3;
        }
      }

      // Refresh 3D LED Andon Board when metrics change
      if (store.metrics) {
        const hash = `${store.metrics.oee}-${store.metrics.bottleneckCycleTimeSec}-${store.metrics.totalWip}`;
        if (hash !== prevMetricsHash) {
          prevMetricsHash = hash;
          drawAndonBoard();
        }
      }

      // Tactical Crosshair Aim Detection (Ray-Cone Lock-On)
      camera.getWorldDirection(camDir);
      let bestTarget: InteractiveRef | null = null;
      let bestScore = Infinity;

      for (const item of interactives) {
        if (item.kind === 'clutter' && clearedSet.has(item.id)) continue;
        if (item.kind === 'kaizen' && kaizenSet.has(item.id)) continue;

        toTarget.copy(item.worldPos).sub(camera.position);
        const dist = toTarget.length();
        if (dist > 9.5) continue;
        const angle = camDir.angleTo(toTarget.normalize());
        const maxAngle = item.kind === 'station' ? 0.24 : 0.28;
        if (angle < maxAngle) {
          // Prioritize specific interactives (clutter, evidence, operator, kaizen) over broad station frame
          const priorityBias = item.kind === 'station' ? 1.5 : 0.7;
          const score = angle * dist * priorityBias;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = item;
          }
        }
      }
      currentAimRef = bestTarget;

      // Throttled HUD Sync (12 Hz — zero React stutter!)
      hudSyncTimer += dt;
      if (hudSyncTimer >= 0.085) {
        hudSyncTimer = 0;
        store.setPlayerPose({ x: camera.position.x, z: camera.position.z, yaw });

        if (!bestTarget) {
          if (store.aimTarget !== null) store.setAimTarget(null);
        } else {
          const lang = store.language;
          const dist = Number(bestTarget.worldPos.distanceTo(camera.position).toFixed(1));
          let aimInfo: AimTargetInfo | null = null;

          if (bestTarget.kind === 'station') {
            const stCfg = mission.stations.find((s) => s.id === bestTarget!.id);
            const stMet = store.metrics?.stations.find((s) => s.stationId === bestTarget!.id);
            if (stCfg && stMet) {
              aimInfo = {
                id: stCfg.id,
                kind: 'station',
                title: `${stCfg.code} — ${pickText(stCfg.name, lang)}`,
                subtitle:
                  lang === 'ar'
                    ? `الدورة: ${stMet.cycleTimeSec}ث | التاكت: ${store.metrics!.taktTimeSec}ث | WIP: ${stMet.wip}`
                    : `CT: ${stMet.cycleTimeSec}s | Takt: ${store.metrics!.taktTimeSec}s | WIP: ${stMet.wip}`,
                actionHint:
                  store.activeTool === 'stopwatch'
                    ? lang === 'ar'
                      ? '[E] قياس الزمن بساعة الإيقاف'
                      : '[E] Record Stopwatch Time'
                    : lang === 'ar'
                      ? '[E] فحص بالماسح الليزري'
                      : '[E] Laser Telemetry Scan',
                distance: dist,
                isAlert: stMet.exceedsTakt,
              };
            }
          } else if (bestTarget.kind === 'operator' && bestTarget.stationId) {
            const iv = mission.interviews.find((i) => i.stationId === bestTarget!.stationId);
            if (iv) {
              aimInfo = {
                id: bestTarget.id,
                kind: 'operator',
                title: pickText(iv.operatorName, lang),
                subtitle: pickText(iv.role, lang),
                actionHint: lang === 'ar' ? '[E] بدء مقابلة Gemba' : '[E] Start Gemba Interview',
                distance: dist,
              };
            }
          } else if (bestTarget.kind === 'clutter') {
            const cl = mission.clutterItems.find((c) => c.id === bestTarget!.id);
            if (cl) {
              aimInfo = {
                id: cl.id,
                kind: 'clutter',
                title: pickText(cl.label, lang),
                subtitle: pickText(cl.wasteType, lang),
                actionHint: lang === 'ar' ? '[E] وسْم 5S وإزالة العائق' : '[E] Apply 5S Red Tag & Clear',
                distance: dist,
                isAlert: true,
              };
            }
          } else if (bestTarget.kind === 'evidence') {
            const ev = mission.evidenceCards.find((e) => e.id === bestTarget!.id);
            if (ev) {
              const collected = store.collectedEvidenceIds.includes(ev.id);
              aimInfo = {
                id: ev.id,
                kind: 'evidence',
                title: `${ev.code}: ${pickText(ev.title, lang)}`,
                subtitle: pickText(ev.sourceLabel, lang),
                actionHint: collected
                  ? lang === 'ar'
                    ? 'دليل مسجّل في غرفة التحليل ✓'
                    : 'Logged in War Room ✓'
                  : lang === 'ar'
                    ? '[E] التقاط الدليل الميداني'
                    : '[E] Scan & Log Evidence',
                distance: dist,
              };
            }
          } else if (bestTarget.kind === 'kaizen' && bestTarget.stationId) {
            const stCfg = mission.stations.find((s) => s.id === bestTarget!.stationId);
            if (stCfg?.kaizenSlot) {
              aimInfo = {
                id: stCfg.kaizenSlot.actionId,
                kind: 'kaizen',
                title: pickText(stCfg.kaizenSlot.label, lang),
                subtitle: `${stCfg.kaizenSlot.costEgp.toLocaleString()} ${lang === 'ar' ? 'ج.م' : 'EGP'} | -${stCfg.kaizenSlot.timeReductionSec}s`,
                actionHint: lang === 'ar' ? '[E] تثبيت الحل الهندسي (Kaizen)' : '[E] Snap & Install Countermeasure',
                distance: dist,
              };
            }
          }

          store.setAimTarget(aimInfo);
        }
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, [mission, mobileInputRef]);

  return (
    <div
      ref={containerRef}
      id="mk-factory-3d-viewport"
      className="fixed inset-0 h-full w-full cursor-crosshair touch-none"
    />
  );
};
