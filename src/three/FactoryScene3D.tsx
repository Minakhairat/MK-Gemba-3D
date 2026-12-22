import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { pickText } from '../i18n/translations';
import { useGameStore, type AimTargetInfo } from '../store/useGameStore';
import type { MissionSchema, StationConfig, TacticalToolId } from '../types/mission';

export interface MobileControlState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (forward positive)
  sprint: boolean;
  ads: boolean;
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

interface BurstParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

function createConcreteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1f2633';
  ctx.fillRect(0, 0, 512, 512);
  // Epoxy industrial floor micro-speckle
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 26 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgb(${v},${v + 5},${v + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }
  // Subtle joint tiles
  ctx.strokeStyle = 'rgba(10, 15, 28, 0.65)';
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
  tex.repeat.set(16, 1);
  return tex;
}

function createHoneycombTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#8b5e34';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#5c3d20';
  ctx.lineWidth = 2;
  for (let y = 0; y < 128; y += 12) {
    for (let x = 0; x < 128; x += 14) {
      const off = (y / 12) % 2 === 0 ? 0 : 7;
      ctx.strokeRect(x + off, y, 12, 10);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createFactoryBannerTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 1024, 256);
  // Signature MK Crimson stripe
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 0, 1024, 18);
  ctx.fillRect(0, 238, 1024, 18);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 62px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MK TECH  //  GEMBA 3D', 512, 114);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 34px "JetBrains Mono", monospace';
  ctx.fillText('HOME APPLIANCES COMPLEX — COOLER & MICROWAVE OPS', 512, 185);
  return new THREE.CanvasTexture(c);
}

function buildDesertCoolerMesh(honeycombTex: THREE.CanvasTexture): { group: THREE.Group; fan: THREE.Object3D } {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xedf2f7, roughness: 0.3, metalness: 0.12 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 });
  const padMat = new THREE.MeshStandardMaterial({ map: honeycombTex, roughness: 0.88, metalness: 0.05 });
  const redAccent = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });

  // Main molded polymer housing
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.1, 0.58), bodyMat);
  body.position.y = 0.63;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Front air vent recess + spinning fan blades inside
  const recess = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.54, 0.05), darkMat);
  recess.position.set(0, 0.78, 0.28);
  g.add(recess);

  const fan = new THREE.Group();
  fan.position.set(0, 0.78, 0.305);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.5, roughness: 0.4 });
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.015), bladeMat);
    blade.rotation.z = (i * Math.PI) / 2;
    blade.position.set(Math.cos((i * Math.PI) / 2) * 0.08, Math.sin((i * Math.PI) / 2) * 0.08, 0);
    fan.add(blade);
  }
  g.add(fan);

  // Horizontal louver slats over grille
  for (let ly = 0.58; ly <= 0.98; ly += 0.09) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.016, 0.03), bodyMat);
    slat.position.set(0, ly, 0.315);
    g.add(slat);
  }

  // Side honeycomb cooling pads
  const padL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.64, 0.44), padMat);
  padL.position.set(-0.39, 0.73, 0);
  g.add(padL);
  const padR = padL.clone();
  padR.position.x = 0.39;
  g.add(padR);

  // Top control strip + MK crimson logo dot
  const ctrl = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.05), darkMat);
  ctrl.position.set(0, 1.11, 0.28);
  g.add(ctrl);
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.06), redAccent);
  badge.position.set(0.18, 1.11, 0.285);
  g.add(badge);

  // 4 Heavy caster wheels
  const wheelGeo = new THREE.CylinderGeometry(0.052, 0.052, 0.042, 10);
  wheelGeo.rotateZ(Math.PI / 2);
  for (const wx of [-0.28, 0.28]) {
    for (const wz of [-0.21, 0.21]) {
      const w = new THREE.Mesh(wheelGeo, darkMat);
      w.position.set(wx, 0.052, wz);
      g.add(w);
    }
  }
  return { group: g, fan };
}

function buildMicrowaveMesh(): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xd1d8e0, roughness: 0.24, metalness: 0.78 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x09111f, roughness: 0.1, metalness: 0.75 });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x10b981 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.5 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.46, 0.54), steelMat);
  body.position.y = 0.23;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  // Front bezel frame
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.42, 0.03), trimMat);
  bezel.position.set(0, 0.23, 0.265);
  g.add(bezel);

  // Tinted glass door window
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.33, 0.035), glassMat);
  door.position.set(-0.09, 0.23, 0.27);
  g.add(door);

  // Brushed handle
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.3, 0.065), steelMat);
  handle.position.set(0.14, 0.23, 0.3);
  g.add(handle);

  // Digital touch panel + green LED display + crimson start button
  const clock = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.05, 0.04), ledMat);
  clock.position.set(0.28, 0.34, 0.275);
  g.add(clock);
  const startBtn = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.04, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xdc2626 })
  );
  startBtn.position.set(0.28, 0.12, 0.275);
  g.add(startBtn);

  return g;
}

function buildOperatorMesh(vestColor = 0xeab308): THREE.Group {
  const g = new THREE.Group();
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.42 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd6a580, roughness: 0.65 });
  const hatMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25 });

  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.82, 10), pantsMat);
  legs.position.y = 0.41;
  g.add(legs);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.56, 0.25), vestMat);
  torso.position.y = 1.1;
  torso.castShadow = true;
  g.add(torso);

  // High-vis silver stripes
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.055, 0.26),
    new THREE.MeshBasicMaterial({ color: 0xf1f5f9 })
  );
  stripe.position.y = 1.02;
  g.add(stripe);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 14), skinMat);
  head.position.y = 1.54;
  g.add(head);

  const hat = new THREE.Mesh(new THREE.SphereGeometry(0.175, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hatMat);
  hat.position.y = 1.59;
  g.add(hat);

  return g;
}

function buildKaizenSolidMesh(type: NonNullable<StationConfig['kaizenSlot']>['type']): THREE.Group {
  const solid = new THREE.Group();
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3, metalness: 0.65 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35, metalness: 0.4 });
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const amberMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 });

  if (type === 'shadow_board') {
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.65, 1.35), silverMat);
    board.position.y = 1.35;
    solid.add(board);
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 1.35), redMat);
    header.position.y = 2.12;
    solid.add(header);
    for (let ti = -0.45; ti <= 0.45; ti += 0.28) {
      const toolBar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 0.09), slateMat);
      toolBar.position.set(0, 1.35, ti);
      solid.add(toolBar);
    }
  } else if (type === 'smed_cart') {
    // Rolling SMED Pre-Heat Mold Cart
    const deck = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 0.85), redMat);
    deck.position.y = 0.85;
    solid.add(deck);
    const lowDeck = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.1, 0.85), slateMat);
    lowDeck.position.y = 0.25;
    solid.add(lowDeck);
    const moldBlock = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.55), silverMat);
    moldBlock.position.y = 1.14;
    solid.add(moldBlock);
    for (const lx of [-0.5, 0.5]) {
      for (const lz of [-0.36, 0.36]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.85, 8), slateMat);
        leg.position.set(lx, 0.42, lz);
        solid.add(leg);
      }
    }
  } else if (type === 'kanban_rack') {
    // Color-coded Green/Yellow/Red Kanban Supermarket Rack
    for (const px of [-0.6, 0.6]) {
      for (const pz of [-0.4, 0.4]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.9, 0.07), slateMat);
        post.position.set(px, 0.95, pz);
        solid.add(post);
      }
    }
    [0.5, 1.05, 1.6].forEach((sy, idx) => {
      const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.85), silverMat);
      shelf.position.y = sy;
      solid.add(shelf);
      const binMat = idx === 0 ? redMat : idx === 1 ? amberMat : emeraldMat;
      for (const bx of [-0.36, 0, 0.36]) {
        const bin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.55), binMat);
        bin.position.set(bx, sy + 0.15, 0);
        solid.add(bin);
      }
    });
  } else if (type === 'heijunka_board') {
    // Slotted Heijunka Level-Scheduling Board
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.7, 0.15), slateMat);
    stand.position.y = 1.25;
    solid.add(stand);
    for (let row = 0; row < 3; row++) {
      for (let col = 0; col < 5; col++) {
        const card = new THREE.Mesh(
          new THREE.BoxGeometry(0.16, 0.22, 0.05),
          (row + col) % 3 === 0 ? redMat : (row + col) % 3 === 1 ? amberMat : emeraldMat
        );
        card.position.set(-0.44 + col * 0.22, 0.8 + row * 0.38, 0.09);
        solid.add(card);
      }
    }
  } else if (type === 'spc_gauge') {
    // Digital SPC Control Gauge Terminal
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.45, 0.42), slateMat);
    pillar.position.y = 0.72;
    solid.add(pillar);
    const screen = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.46, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x10b981 })
    );
    screen.position.set(0, 1.62, 0.08);
    screen.rotation.x = -0.25;
    solid.add(screen);
  } else {
    // Poka-Yoke Sensor Arch
    const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.35, 0.12), emeraldMat);
    pillarL.position.set(-0.48, 1.22, 0);
    const pillarR = pillarL.clone();
    pillarR.position.x = 0.48;
    const beamTop = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.16, 0.26), slateMat);
    beamTop.position.set(0, 1.9, 0);
    const sensorHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.28, 12),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    sensorHead.position.set(0, 1.72, 0);
    solid.add(pillarL, pillarR, beamTop, sensorHead);
  }

  return solid;
}

function buildTacticalViewmodel(): {
  root: THREE.Group;
  models: Record<TacticalToolId, THREE.Group>;
  laserBeam: THREE.Mesh;
  drillBit: THREE.Mesh;
  updateStopwatchCanvas: (sec: number) => void;
} {
  const root = new THREE.Group();
  root.position.set(0.28, -0.24, -0.52);

  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.75, metalness: 0.15 });
  const cuffMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.55 });
  const crimsonMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    roughness: 0.28,
    metalness: 0.45,
    emissive: 0x4c0505,
  });
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.3, metalness: 0.2 });

  const makeGlovedHand = () => {
    const hand = new THREE.Group();
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.1, 0.14), gloveMat);
    palm.position.set(0.01, -0.1, 0.1);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.36, 12), cuffMat);
    forearm.rotation.x = Math.PI / 2 - 0.18;
    forearm.position.set(0.05, -0.16, 0.28);
    const redBand = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.025, 12), crimsonMat);
    redBand.rotation.x = Math.PI / 2 - 0.18;
    redBand.position.set(0.03, -0.13, 0.18);
    hand.add(palm, forearm, redBand);
    return hand;
  };

  // 1. MK Laser Diagnostic Scanner Gun (CoD-style rifle/pistol feel)
  const scanner = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.125, 0.38), slateMat);
  scanner.add(body);
  const topRail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.32), darkMat);
  topRail.position.set(0, 0.072, -0.02);
  scanner.add(topRail);
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.16, 0.09), darkMat);
  grip.position.set(0, -0.11, 0.08);
  grip.rotation.x = 0.26;
  scanner.add(grip);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.122, 0.024, 0.31), crimsonMat);
  stripe.position.set(0, 0.01, -0.02);
  scanner.add(stripe);
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.082, 0.058),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
  );
  screen.position.set(0, 0.022, 0.192);
  scanner.add(screen);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.09, 12), darkMat);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.01, -0.22);
  scanner.add(nozzle);
  scanner.add(makeGlovedHand());

  const beamGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 14, 8);
  beamGeo.rotateX(Math.PI / 2);
  const laserBeam = new THREE.Mesh(
    beamGeo,
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.92 })
  );
  laserBeam.position.set(0, 0.01, -7.2);
  laserBeam.visible = false;
  scanner.add(laserBeam);

  // 2. AR Tactical Tablet Visor
  const arVisor = new THREE.Group();
  const tablet = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.02), darkMat);
  tablet.rotation.y = -0.22;
  tablet.rotation.x = -0.16;
  arVisor.add(tablet);
  const arBorder = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.17, 0.014), crimsonMat);
  arBorder.rotation.copy(tablet.rotation);
  arVisor.add(arBorder);
  const arScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.22, 0.125),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.35 })
  );
  arScreen.position.z = 0.012;
  tablet.add(arScreen);
  arVisor.add(makeGlovedHand());

  // 3. Rugged Digital Stopwatch with LIVE Canvas Readout
  const swCanvas = document.createElement('canvas');
  swCanvas.width = 256;
  swCanvas.height = 128;
  const swCtx = swCanvas.getContext('2d')!;
  const swTex = new THREE.CanvasTexture(swCanvas);
  const updateStopwatchCanvas = (sec: number) => {
    swCtx.fillStyle = '#0f172a';
    swCtx.fillRect(0, 0, 256, 128);
    swCtx.strokeStyle = '#dc2626';
    swCtx.lineWidth = 6;
    swCtx.strokeRect(4, 4, 248, 120);
    swCtx.fillStyle = '#38bdf8';
    swCtx.font = 'bold 54px monospace';
    swCtx.textAlign = 'center';
    swCtx.fillText(`00:${String(Math.round(sec)).padStart(2, '0')}.0`, 128, 84);
    swTex.needsUpdate = true;
  };
  updateStopwatchCanvas(0);

  const stopwatch = new THREE.Group();
  const swCase = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.036, 22), yellowMat);
  swCase.rotation.x = Math.PI / 2;
  stopwatch.add(swCase);
  const swFace = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.06), new THREE.MeshBasicMaterial({ map: swTex }));
  swFace.position.z = 0.02;
  stopwatch.add(swFace);
  const swBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.035, 10), crimsonMat);
  swBtn.position.set(0, 0.105, 0);
  stopwatch.add(swBtn);
  stopwatch.add(makeGlovedHand());

  // 4. 5S Red-Tag Tactical Applicator
  const redTagGun = new THREE.Group();
  const rtBody = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.115, 0.3), crimsonMat);
  redTagGun.add(rtBody);
  const rtMag = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.095, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })
  );
  rtMag.position.set(0, 0.085, -0.05);
  redTagGun.add(rtMag);
  redTagGun.add(grip.clone(), makeGlovedHand());

  // 5. Kaizen Pneumatic Impact Driver
  const kaizenDrill = new THREE.Group();
  const drBody = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.058, 0.26, 14), slateMat);
  drBody.rotation.x = Math.PI / 2;
  kaizenDrill.add(drBody);
  const drStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.054, 0.055, 14), crimsonMat);
  drStripe.rotation.x = Math.PI / 2;
  drStripe.position.z = -0.06;
  kaizenDrill.add(drStripe);
  const drillBit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.012, 0.018, 0.16, 6),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.92, roughness: 0.12 })
  );
  drillBit.rotation.x = Math.PI / 2;
  drillBit.position.z = -0.2;
  kaizenDrill.add(drillBit, grip.clone(), makeGlovedHand());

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

  return { root, models, laserBeam, drillBit, updateStopwatchCanvas };
}

export const FactoryScene3D: React.FC<FactoryScene3DProps> = ({ mission, mobileInputRef }) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090e18);
    scene.fog = new THREE.FogExp2(0x090e18, 0.02);

    const camera = new THREE.PerspectiveCamera(
      68,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      90
    );
    camera.rotation.order = 'YXZ';
    camera.position.set(
      mission.playerSpawn.position[0],
      mission.playerSpawn.position[1] + 0.9, // Cinematic intro drop-in!
      mission.playerSpawn.position[2]
    );
    let yaw = mission.playerSpawn.yawRad;
    let pitch = -0.22;
    let introProgress = 0;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Rich Multi-Layer Industrial Lighting
    scene.add(new THREE.HemisphereLight(0xe0f2fe, 0x1e293b, 1.05));

    const sunLight = new THREE.DirectionalLight(0xfff7ed, 1.55);
    sunLight.position.set(7, 17, 9);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 1;
    sunLight.shadow.camera.far = 48;
    sunLight.shadow.camera.left = -18;
    sunLight.shadow.camera.right = 18;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    scene.add(sunLight);

    for (const zPos of [-10, 0, 10]) {
      const bayLight = new THREE.PointLight(0xe0f2fe, 16, 20, 1.5);
      bayLight.position.set(0, 7.6, zPos);
      scene.add(bayLight);
    }

    // Epoxy Concrete Floor + Green 5S Center Pedestrian Walkway
    const floorTex = createConcreteTexture();
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 36),
      new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.62, metalness: 0.16 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const centerWalkway = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 28),
      new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.55, metalness: 0.1, transparent: true, opacity: 0.32 })
    );
    centerWalkway.rotation.x = -Math.PI / 2;
    centerWalkway.position.set(0, 0.008, 0.5);
    scene.add(centerWalkway);

    // Hazard Safety Borders
    const stripeTex = createHazardStripeTexture();
    const stripeMat = new THREE.MeshStandardMaterial({ map: stripeTex, roughness: 0.6 });
    for (const laneX of [-3.1, 3.1]) {
      const lane = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 28), stripeMat);
      lane.rotation.x = -Math.PI / 2;
      lane.position.set(laneX, 0.015, 0.5);
      scene.add(lane);
    }

    // Factory Walls + MK Tech Giant Wall Banner
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x151e2e, roughness: 0.82, metalness: 0.22 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.72 });

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(32, 10, 0.5), wallMat);
    backWall.position.set(0, 5, -16.5);
    scene.add(backWall);

    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(11.5, 2.8),
      new THREE.MeshBasicMaterial({ map: createFactoryBannerTexture() })
    );
    banner.position.set(0, 5.4, -16.2);
    scene.add(banner);

    const frontWall = new THREE.Mesh(new THREE.BoxGeometry(32, 10, 0.5), wallMat);
    frontWall.position.set(0, 5, 17.5);
    scene.add(frontWall);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 10, 34), wallMat);
    leftWall.position.set(-15.5, 5, 0.5);
    scene.add(leftWall);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.5, 10, 34), wallMat);
    rightWall.position.set(15.5, 5, 0.5);
    scene.add(rightWall);

    // Roof Trusses, Glowing Skylights & Volumetric Sunbeams
    const skylightMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const shaftMat = new THREE.MeshBasicMaterial({
      color: 0xfef3c7,
      transparent: true,
      opacity: 0.055,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let z = -12; z <= 12; z += 6) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(31, 0.48, 0.36), steelMat);
      truss.position.set(0, 8.8, z);
      scene.add(truss);

      const skylight = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 2.4), skylightMat);
      skylight.rotation.x = Math.PI / 2;
      skylight.position.set(0, 9.3, z + 2.5);
      scene.add(skylight);

      const shaft = new THREE.Mesh(new THREE.ConeGeometry(4.0, 9.4, 16, 1, true), shaftMat);
      shaft.position.set(0, 4.6, z + 2.5);
      scene.add(shaft);
    }

    // Floating Atmospheric Dust Motes inside sunbeams
    const dustCount = 240;
    const dustPositions = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 22;
      dustPositions[i * 3 + 1] = 0.6 + Math.random() * 7.5;
      dustPositions[i * 3 + 2] = (Math.random() - 0.5) * 28;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustPoints = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: 0xfef3c7, size: 0.06, transparent: true, opacity: 0.42 })
    );
    scene.add(dustPoints);

    // Warehouse Pallet Racks along Outer Walls
    const rackOrange = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.48 });
    const boxMat = new THREE.MeshStandardMaterial({ color: 0x9a7b56, roughness: 0.85 });
    for (const side of [-12.8, 12.8]) {
      for (let z = -10; z <= 10; z += 5) {
        const rack = new THREE.Group();
        for (const px of [-0.9, 0.9]) {
          for (const pz of [-1.8, 1.8]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.6, 0.12), rackOrange);
            post.position.set(px, 2.3, pz);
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

    // Dual Parallel Roller Conveyors
    const convFrameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.78 });
    const rollerMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.88 });
    const rollerGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.28, 10);
    rollerGeo.rotateZ(Math.PI / 2);

    for (const cx of [-6.5, 6.5]) {
      const railL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.17, 25), convFrameMat);
      railL.position.set(cx - 0.68, 0.82, 0.5);
      scene.add(railL);
      const railR = railL.clone();
      railR.position.x = cx + 0.68;
      scene.add(railR);
      for (let z = -11; z <= 12; z += 4.6) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.8, 0.1), convFrameMat);
        leg.position.set(cx, 0.4, z);
        scene.add(leg);
      }
      for (let z = -11.5; z <= 12.5; z += 0.6) {
        const roller = new THREE.Mesh(rollerGeo, rollerMat);
        roller.position.set(cx, 0.85, z);
        scene.add(roller);
      }
    }

    // Animated Desert Coolers (with spinning fans!) & Brushed Stainless Microwaves
    const honeycombTex = createHoneycombTexture();
    const coolerUnits: { group: THREE.Group; fan: THREE.Object3D }[] = [];
    for (let i = 0; i < 6; i++) {
      const cooler = buildDesertCoolerMesh(honeycombTex);
      cooler.group.position.set(-6.5, 0.88, 11 - i * 4.2);
      cooler.group.rotation.y = Math.PI / 2;
      scene.add(cooler.group);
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

    // Overhead Dynamic LED Andon Board
    const andonCanvas = document.createElement('canvas');
    andonCanvas.width = 1024;
    andonCanvas.height = 256;
    const andonCtx = andonCanvas.getContext('2d')!;
    const andonTex = new THREE.CanvasTexture(andonCanvas);
    const andonBoard = new THREE.Mesh(
      new THREE.BoxGeometry(7.8, 1.85, 0.25),
      [
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
        new THREE.MeshStandardMaterial({ color: 0x0f172a }),
        new THREE.MeshBasicMaterial({ map: andonTex }),
        new THREE.MeshBasicMaterial({ map: andonTex }),
      ]
    );
    andonBoard.position.set(0, 6.0, -2.5);
    scene.add(andonBoard);

    const drawAndonBoard = () => {
      const st = useGameStore.getState();
      const m = st.metrics;
      if (!m) return;
      const healthy = m.bottleneckCycleTimeSec <= m.taktTimeSec;
      andonCtx.fillStyle = '#070b13';
      andonCtx.fillRect(0, 0, 1024, 256);
      andonCtx.strokeStyle = healthy ? '#10b981' : '#dc2626';
      andonCtx.lineWidth = 10;
      andonCtx.strokeRect(8, 8, 1008, 240);
      andonCtx.fillStyle = '#f8fafc';
      andonCtx.font = 'bold 34px "JetBrains Mono", monospace';
      andonCtx.textAlign = 'center';
      andonCtx.fillText(`MK GEMBA 3D  //  ${mission.code}  //  ${healthy ? 'FLOW OPTIMAL' : 'BOTTLENECK ALERT'}`, 512, 62);
      andonCtx.font = 'bold 54px "JetBrains Mono", monospace';
      andonCtx.fillStyle = healthy ? '#10b981' : '#ef4444';
      andonCtx.fillText(`TAKT: ${m.taktTimeSec}s   |   MAX CT: ${m.bottleneckCycleTimeSec}s`, 512, 142);
      andonCtx.font = 'bold 40px "JetBrains Mono", monospace';
      andonCtx.fillStyle = '#e2e8f0';
      andonCtx.fillText(`OEE: ${Math.round(m.oee * 100)}%   |   WIP: ${m.totalWip}   |   FPY: ${(m.qualityFpy * 100).toFixed(1)}%`, 512, 214);
      andonTex.needsUpdate = true;
    };
    drawAndonBoard();

    // Dynamic Particle Burst Pool (Red-Tag sparks, Kaizen install ring, Bottleneck overload sparks)
    const burstParticles: BurstParticle[] = [];
    const sparkGeo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    const spawnBurst = (origin: THREE.Vector3, colorHex: number, count = 18) => {
      const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 });
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(sparkGeo, mat.clone());
        mesh.position.copy(origin);
        scene.add(mesh);
        burstParticles.push({
          mesh,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 4.5,
            1.4 + Math.random() * 3.2,
            (Math.random() - 0.5) * 4.5
          ),
          life: 0,
          maxLife: 0.55 + Math.random() * 0.35,
        });
      }
    };

    // Interactive Registries
    const interactives: InteractiveRef[] = [];
    const beaconMeshes: { stationId: string; bulb: THREE.Mesh; light: THREE.PointLight; pos: THREE.Vector3 }[] = [];
    const clutterMeshes = new Map<string, THREE.Group>();
    const evidenceBeacons = new Map<string, THREE.Mesh>();
    const kaizenVisuals = new Map<string, { holo: THREE.Group; solid: THREE.Group; stationId: string; pos: THREE.Vector3 }>();

    // Stations, Operators, Andon Beacons & Kaizen Countermeasures
    for (const stCfg of mission.stations) {
      const [sx, , sz] = stCfg.position;
      const isCooler = stCfg.line === 'cooler';
      const benchGroup = new THREE.Group();
      benchGroup.position.set(sx, 0, sz);

      const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 0.14), steelMat);
      frame.position.set(0, 3.15, 0);
      benchGroup.add(frame);
      for (const px of [-1.05, 1.05]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.15, 0.1), steelMat);
        post.position.set(px, 1.57, 0);
        benchGroup.add(post);
      }

      // Station Code Plate
      const plateCanvas = document.createElement('canvas');
      plateCanvas.width = 256;
      plateCanvas.height = 96;
      const pCtx = plateCanvas.getContext('2d')!;
      pCtx.fillStyle = '#0f172a';
      pCtx.fillRect(0, 0, 256, 96);
      pCtx.fillStyle = stCfg.isPrimaryBottleneck ? '#dc2626' : '#334155';
      pCtx.fillRect(0, 0, 256, 18);
      pCtx.fillStyle = '#f8fafc';
      pCtx.font = 'bold 44px monospace';
      pCtx.textAlign = 'center';
      pCtx.fillText(stCfg.code, 128, 72);
      const plate = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.44, 0.08),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(plateCanvas) })
      );
      plate.position.set(0, 3.42, 0);
      benchGroup.add(plate);

      // Andon Beacon Stack Light
      const beaconPole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.52, 8), steelMat);
      beaconPole.position.set(isCooler ? 1.0 : -1.0, 3.38, 0);
      benchGroup.add(beaconPole);

      const isAlert = Boolean(stCfg.hasAndonAlert || stCfg.isPrimaryBottleneck);
      const bulbMat = new THREE.MeshStandardMaterial({
        color: isAlert ? 0xef4444 : 0x10b981,
        emissive: isAlert ? 0xdc2626 : 0x059669,
        emissiveIntensity: isAlert ? 2.5 : 1.0,
      });
      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 14), bulbMat);
      bulb.position.set(isCooler ? 1.0 : -1.0, 3.74, 0);
      benchGroup.add(bulb);

      const bLight = new THREE.PointLight(isAlert ? 0xdc2626 : 0x10b981, isAlert ? 14 : 3, 11, 1.5);
      bLight.position.set(sx + (isCooler ? 1.0 : -1.0), 3.74, sz);
      scene.add(bLight);
      beaconMeshes.push({ stationId: stCfg.id, bulb, light: bLight, pos: new THREE.Vector3(sx, 2.2, sz) });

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

      if (mission.interviews.some((iv) => iv.stationId === stCfg.id)) {
        const marker = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.18, 0),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
        );
        marker.position.y = 2.15;
        opMesh.add(marker);
        interactives.push({
          id: `op_${stCfg.id}`,
          kind: 'operator',
          stationId: stCfg.id,
          mesh: opMesh,
          worldPos: new THREE.Vector3(stCfg.operatorPosition[0], 1.45, stCfg.operatorPosition[2]),
          radius: 1.5,
        });
      }

      // Kaizen Slot Hologram + Distinct 3D Solid Countermeasure
      if (stCfg.kaizenSlot) {
        const slotPos = new THREE.Vector3(sx + (isCooler ? 1.65 : -1.65), 0, sz + 1.15);
        const holo = new THREE.Group();
        const holoBox = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 1.45, 0.95),
          new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true, transparent: true, opacity: 0.72 })
        );
        holoBox.position.y = 1.25;
        holo.add(holoBox);
        // Subtle vertical waypoint beam so player spots Kaizen build slot immediately
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.22, 3.8, 12, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
        );
        beam.position.y = 1.9;
        holo.add(beam);

        const solid = buildKaizenSolidMesh(stCfg.kaizenSlot.type);
        holo.position.copy(slotPos);
        solid.position.copy(slotPos);
        solid.visible = false;
        scene.add(holo, solid);

        kaizenVisuals.set(stCfg.kaizenSlot.actionId, {
          holo,
          solid,
          stationId: stCfg.id,
          pos: new THREE.Vector3(slotPos.x, 1.3, slotPos.z),
        });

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

    // 5S Clutter Items with Vertical Tactical Waypoint Beams
    for (const item of mission.clutterItems) {
      const grp = new THREE.Group();
      grp.position.set(item.position[0], item.position[1], item.position[2]);

      if (item.kind === 'oil_leak') {
        const puddle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.75, 0.82, 0.04, 24),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.05, metalness: 0.9 })
        );
        puddle.position.y = 0.03;
        grp.add(puddle);
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.78, 0.9, 24),
          new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.05;
        grp.add(ring);
      } else if (item.kind === 'excess_wip') {
        const pallet = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 1.3), new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 }));
        pallet.position.y = 0.07;
        const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }));
        s1.position.set(-0.1, 0.62, 0);
        s1.rotation.y = 0.2;
        s1.castShadow = true;
        const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, 0.65), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.75 }));
        s2.position.set(0.15, 1.35, -0.1);
        s2.rotation.y = -0.35;
        grp.add(pallet, s1, s2);
      } else {
        const crate = new THREE.Mesh(
          new THREE.BoxGeometry(item.size[0], item.size[1], item.size[2]),
          new THREE.MeshStandardMaterial({ color: item.kind === 'broken_pallet' ? 0x7c2d12 : 0xb45309, roughness: 0.85 })
        );
        crate.position.y = item.size[1] / 2;
        crate.rotation.y = 0.18;
        crate.castShadow = true;
        grp.add(crate);
      }

      const halo = new THREE.Mesh(
        new THREE.BoxGeometry(item.size[0] + 0.16, Math.max(0.45, item.size[1] + 0.16), item.size[2] + 0.16),
        new THREE.MeshBasicMaterial({ color: 0xef4444, wireframe: true, transparent: true, opacity: 0.45 })
      );
      halo.position.y = Math.max(0.25, item.size[1] / 2);
      grp.add(halo);

      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.12, 2.8, 10, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false })
      );
      pillar.position.y = 1.4;
      grp.add(pillar);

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

    // Physical Field Evidence Objects
    for (const ev of mission.evidenceCards) {
      if (!ev.worldPosition) continue;
      const [ex, , ez] = ev.worldPosition;
      const grp = new THREE.Group();
      grp.position.set(ex, 0, ez);

      if (ev.sourceType === 'defect_bin') {
        const bin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.84, 0.86), new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.42 }));
        bin.position.y = 0.42;
        bin.castShadow = true;
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.08), new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.72 }));
        door.position.set(0, 0.92, 0);
        door.rotation.set(0.3, 0.4, 0.25);
        grp.add(bin, door);
      } else {
        const stand = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.38, 0.46), steelMat);
        stand.position.y = 0.69;
        const screen = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.4, 0.06), new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
        screen.position.set(0, 1.5, 0.14);
        screen.rotation.x = -0.35;
        grp.add(stand, screen);
      }

      const beacon = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.16, 0),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true })
      );
      beacon.position.y = 2.05;
      grp.add(beacon);
      evidenceBeacons.set(ev.id, beacon);

      scene.add(grp);
      interactives.push({
        id: ev.id,
        kind: 'evidence',
        mesh: grp,
        worldPos: new THREE.Vector3(ex, 1.0, ez),
        radius: 1.5,
      });
    }

    // 3D Spaghetti AR Floor Trails
    const spaghettiGroup = new THREE.Group();
    spaghettiGroup.visible = false;
    for (const sp of mission.spaghettiPaths) {
      const pts = sp.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
      const curve = new THREE.CatmullRomCurve3(pts, false);
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 64, 0.08, 8, false),
        new THREE.MeshBasicMaterial({ color: sp.color === 'crimson' ? 0xef4444 : 0xf59e0b, transparent: true, opacity: 0.88 })
      );
      spaghettiGroup.add(tube);
    }
    scene.add(spaghettiGroup);

    // Tactical Viewmodel + Gloved Hands attached to Camera
    const viewmodel = buildTacticalViewmodel();
    camera.add(viewmodel.root);
    scene.add(camera);

    // Smooth FPS Physics & Input State
    const keys = new Set<string>();
    const velocity = new THREE.Vector3();
    let isDraggingLook = false;
    let isAdsDesktop = false;
    let lastMouseX = 0;
    let lastMouseY = 0;
    let laserFlashTimer = 0;
    let recoilOffset = 0;
    let recoilPitch = 0;
    let currentAimRef: InteractiveRef | null = null;
    let overloadSparkTimer = 0;

    const executePrimaryAction = () => {
      const store = useGameStore.getState();
      if (store.warRoomOpen || store.activeInterviewStationId || store.debriefOpen) return;

      recoilOffset = 0.09;
      recoilPitch = 0.022;
      if (store.activeTool === 'laser_scanner' || store.activeTool === 'red_tag_5s') {
        laserFlashTimer = 0.14;
      }

      const target = currentAimRef;
      if (!target) {
        if (store.activeTool === 'ar_spaghetti') store.toggleArSpaghetti();
        return;
      }

      if (target.kind === 'operator' && target.stationId) {
        store.triggerHitmarker('amber');
        store.setActiveInterviewStation(target.stationId);
        return;
      }

      if (target.kind === 'evidence') {
        store.triggerHitmarker('emerald');
        spawnBurst(target.worldPos, 0x38bdf8, 16);
        store.collectFieldEvidence(target.id);
        return;
      }

      if (target.kind === 'clutter') {
        store.triggerHitmarker('crimson');
        spawnBurst(target.worldPos, 0xef4444, 22);
        if (store.activeTool !== 'red_tag_5s') store.setActiveTool('red_tag_5s');
        store.clearClutterItem(target.id);
        return;
      }

      if (target.kind === 'kaizen' && target.stationId) {
        if (store.activeTool !== 'kaizen_build') store.setActiveTool('kaizen_build');
        const prevCount = store.installedKaizenIds.length;
        store.installKaizenAtStation(target.stationId);
        if (useGameStore.getState().installedKaizenIds.length > prevCount) {
          store.triggerHitmarker('emerald');
          spawnBurst(target.worldPos, 0x10b981, 28);
        }
        return;
      }

      if (target.kind === 'station') {
        store.triggerHitmarker('amber');
        if (store.activeTool === 'stopwatch') {
          store.measureStationStopwatch(target.id);
          const sw = useGameStore.getState().stopwatchReading;
          if (sw) viewmodel.updateStopwatchCanvas(sw.sec);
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
      else if (e.code === 'Digit2') store.setActiveTool('ar_spaghetti');
      else if (e.code === 'KeyV') store.toggleArSpaghetti();
      else if (e.code === 'Digit3') store.setActiveTool('stopwatch');
      else if (e.code === 'Digit4') store.setActiveTool('red_tag_5s');
      else if (e.code === 'Digit5') store.setActiveTool('kaizen_build');
      else if (e.code === 'KeyE' || e.code === 'KeyF') executePrimaryAction();
    };

    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);

    const onMouseMove = (e: MouseEvent) => {
      const store = useGameStore.getState();
      if (store.warRoomOpen || store.activeInterviewStationId || store.debriefOpen) return;
      const sens = isAdsDesktop ? 0.0014 : 0.0022;
      if (document.pointerLockElement === renderer.domElement) {
        yaw -= e.movementX * sens;
        pitch = Math.max(-0.85, Math.min(0.75, pitch - e.movementY * sens));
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
      if (e.button === 2) {
        isAdsDesktop = true;
        return;
      }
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
              // Fallback for browsers without PointerLock
            }
          }
          if (currentAimRef) executePrimaryAction();
        }
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) isAdsDesktop = false;
      isDraggingLook = false;
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onPointerLockChange = () => {
      useGameStore.getState().setPointerLocked(document.pointerLockElement === renderer.domElement);
    };

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / Math.max(1, container.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };

    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(container);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('mouseup', onMouseUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    // Animation Loop
    const clock = new THREE.Clock();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();
    const desiredVel = new THREE.Vector3();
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

      // Smooth 1.0s Cinematic Tactical Drop-In
      if (introProgress < 1) {
        introProgress = Math.min(1, introProgress + dt * 1.25);
        const eased = 1 - Math.pow(1 - introProgress, 3);
        camera.position.y = THREE.MathUtils.lerp(mission.playerSpawn.position[1] + 0.9, mission.playerSpawn.position[1], eased);
        pitch = THREE.MathUtils.lerp(-0.22, -0.03, eased);
      }

      // Mobile Look & Action Bridge
      const mob = mobileInputRef.current;
      const isAds = isAdsDesktop || mob.ads;
      if (!modalOpen) {
        if (mob.lookDeltaX !== 0 || mob.lookDeltaY !== 0) {
          const mobSens = isAds ? 0.003 : 0.0052;
          yaw -= mob.lookDeltaX * mobSens;
          pitch = Math.max(-0.85, Math.min(0.75, pitch - mob.lookDeltaY * mobSens));
          mob.lookDeltaX = 0;
          mob.lookDeltaY = 0;
        }
        if (mob.triggerAction) {
          mob.triggerAction = false;
          executePrimaryAction();
        }
      }

      recoilPitch = THREE.MathUtils.lerp(recoilPitch, 0, Math.min(1, dt * 12));
      camera.rotation.y = yaw;
      camera.rotation.x = Math.max(-0.85, Math.min(0.75, pitch + recoilPitch));

      // Momentum-based AAA FPS Movement + Sprint + Conveyor Collision Avoidance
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

      const inputMag = Math.min(1, Math.hypot(moveF, moveR));
      const isSprinting = !isAds && inputMag > 0.3 && (keys.has('ShiftLeft') || keys.has('ShiftRight') || mob.sprint);
      const targetSpeed = isSprinting ? 8.3 : isAds ? 3.2 : 5.6;

      if (inputMag > 0.05) {
        forwardVec.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
        rightVec.set(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
        const normF = moveF / Math.max(1, Math.hypot(moveF, moveR));
        const normR = moveR / Math.max(1, Math.hypot(moveF, moveR));
        desiredVel.set(
          (forwardVec.x * normF + rightVec.x * normR) * targetSpeed,
          0,
          (forwardVec.z * normF + rightVec.z * normR) * targetSpeed
        );
        velocity.lerp(desiredVel, Math.min(1, dt * 13));
      } else {
        velocity.lerp(desiredVel.set(0, 0, 0), Math.min(1, dt * 11));
      }

      const curSpeed = velocity.length();
      if (curSpeed > 0.02) {
        let nextX = Math.max(-10.8, Math.min(10.8, camera.position.x + velocity.x * dt));
        let nextZ = Math.max(-13.8, Math.min(15.2, camera.position.z + velocity.z * dt));

        // Keep player gliding cleanly around the two conveyor belts (x = ±6.5, width ±1.05, z ∈ [-12, 12.6])
        if (nextZ > -12.1 && nextZ < 12.6) {
          if (nextX > -7.65 && nextX < -5.25) {
            nextX = Math.abs(nextX - -5.25) < Math.abs(nextX - -7.65) ? -5.25 : -7.65;
          }
          if (nextX > 5.25 && nextX < 7.65) {
            nextX = Math.abs(nextX - 5.25) < Math.abs(nextX - 7.65) ? 5.25 : 7.65;
          }
        }
        camera.position.x = nextX;
        camera.position.z = nextZ;
        walkTime += dt * (isSprinting ? 13.5 : 9.5);
      }

      // Dynamic Tactical FOV (Sprint widens slightly, ADS zooms in!)
      const desiredFov = isAds ? 48 : isSprinting ? 74 : 68;
      if (Math.abs(camera.fov - desiredFov) > 0.1) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, desiredFov, Math.min(1, dt * 10));
        camera.updateProjectionMatrix();
      }

      // Viewmodel Animation (Tool Switch, ADS Centering, Sprint Bob, Drill Spin, Laser Flash)
      for (const [toolId, grp] of Object.entries(viewmodel.models)) {
        grp.visible = toolId === store.activeTool;
      }
      recoilOffset = THREE.MathUtils.lerp(recoilOffset, 0, Math.min(1, dt * 15));
      const bobAmp = curSpeed > 0.4 ? (isAds ? 0.004 : isSprinting ? 0.022 : 0.013) : 0.0025;
      const bobX = Math.sin(walkTime) * bobAmp;
      const bobY = Math.abs(Math.cos(walkTime)) * bobAmp;
      const vmTargetX = isAds ? 0.08 : 0.28;
      const vmTargetY = isAds ? -0.17 : -0.24;
      viewmodel.root.position.x = THREE.MathUtils.lerp(viewmodel.root.position.x, vmTargetX + bobX, Math.min(1, dt * 14));
      viewmodel.root.position.y = THREE.MathUtils.lerp(viewmodel.root.position.y, vmTargetY - bobY, Math.min(1, dt * 14));
      viewmodel.root.position.z = -0.52 + recoilOffset;
      viewmodel.drillBit.rotation.y += dt * 14;

      if (laserFlashTimer > 0) {
        laserFlashTimer -= dt;
        viewmodel.laserBeam.visible = true;
      } else {
        viewmodel.laserBeam.visible = false;
      }

      // Animate Floating Dust Motes
      dustPoints.rotation.y = elapsed * 0.015;

      // Animate Moving Products + Spinning Cooler Fans
      const beltSpeed = store.metrics && store.metrics.bottleneckCycleTimeSec <= store.metrics.taktTimeSec ? 1.05 : 0.4;
      for (const c of coolerUnits) {
        c.group.position.z -= beltSpeed * dt;
        if (c.group.position.z < -11.5) c.group.position.z = 12.2;
        c.fan.rotation.z += dt * 6.5;
      }
      for (const m of microwaveUnits) {
        m.position.z -= beltSpeed * dt;
        if (m.position.z < -11.5) m.position.z = 12.2;
      }

      // Sync Clutter, Evidence Beacons, Kaizen Visuals & Spaghetti AR
      const clearedSet = new Set(store.clearedClutterIds);
      clutterMeshes.forEach((mesh, id) => {
        mesh.visible = !clearedSet.has(id);
      });

      const evSet = new Set(store.collectedEvidenceIds);
      evidenceBeacons.forEach((b, id) => {
        b.visible = !evSet.has(id);
        b.rotation.y = elapsed * 2.2;
        b.position.y = 2.05 + Math.sin(elapsed * 3.5) * 0.1;
      });

      const kaizenSet = new Set(store.installedKaizenIds);
      kaizenVisuals.forEach(({ holo, solid }, actionId) => {
        const installed = kaizenSet.has(actionId);
        holo.visible = !installed;
        solid.visible = installed;
        if (!installed) holo.rotation.y = elapsed * 1.1;
      });

      spaghettiGroup.visible = store.arSpaghettiActive;

      // Andon Beacons + Overload Sparks on Bottleneck Stations
      overloadSparkTimer += dt;
      for (const b of beaconMeshes) {
        const stMetric = store.metrics?.stations.find((s) => s.stationId === b.stationId);
        const isAlert = Boolean(stMetric?.exceedsTakt);
        const mat = b.bulb.material as THREE.MeshStandardMaterial;
        if (isAlert) {
          const pulse = 1.6 + Math.sin(elapsed * 8.0) * 1.2;
          mat.color.setHex(0xef4444);
          mat.emissive.setHex(0xdc2626);
          mat.emissiveIntensity = pulse;
          b.light.color.setHex(0xdc2626);
          b.light.intensity = 10 + Math.sin(elapsed * 8.0) * 5;
          if (overloadSparkTimer > 0.95) {
            spawnBurst(b.pos, 0xf59e0b, 4);
          }
        } else {
          mat.color.setHex(0x10b981);
          mat.emissive.setHex(0x059669);
          mat.emissiveIntensity = 1.0;
          b.light.color.setHex(0x10b981);
          b.light.intensity = 3.2;
        }
      }
      if (overloadSparkTimer > 0.95) overloadSparkTimer = 0;

      // Update Particle Bursts
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const p = burstParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          scene.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
          burstParticles.splice(i, 1);
          continue;
        }
        p.vel.y -= 9.5 * dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        const fade = 1 - p.life / p.maxLife;
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = fade;
        p.mesh.scale.setScalar(fade);
      }

      // Refresh 3D LED Andon Board
      if (store.metrics) {
        const hash = `${store.metrics.oee}-${store.metrics.bottleneckCycleTimeSec}-${store.metrics.totalWip}`;
        if (hash !== prevMetricsHash) {
          prevMetricsHash = hash;
          drawAndonBoard();
        }
      }

      // Tactical Crosshair Target Lock-On
      camera.getWorldDirection(camDir);
      let bestTarget: InteractiveRef | null = null;
      let bestScore = Infinity;

      for (const item of interactives) {
        if (item.kind === 'clutter' && clearedSet.has(item.id)) continue;
        if (item.kind === 'kaizen' && kaizenSet.has(item.id)) continue;

        toTarget.copy(item.worldPos).sub(camera.position);
        const dist = toTarget.length();
        if (dist > 10.5) continue;
        const angle = camDir.angleTo(toTarget.normalize());
        const maxAngle = item.kind === 'station' ? 0.25 : 0.3;
        if (angle < maxAngle) {
          const priorityBias = item.kind === 'station' ? 1.55 : 0.65;
          const score = angle * dist * priorityBias;
          if (score < bestScore) {
            bestScore = score;
            bestTarget = item;
          }
        }
      }
      currentAimRef = bestTarget;

      // Throttled HUD Sync (12 Hz)
      hudSyncTimer += dt;
      if (hudSyncTimer >= 0.08) {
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
                    ? lang === 'ar' ? '[E] قياس الزمن بساعة الإيقاف' : '[E] Record Stopwatch Time'
                    : lang === 'ar' ? '[E] فحص بالماسح الليزري' : '[E] Laser Telemetry Scan',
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
                  ? lang === 'ar' ? 'دليل مسجّل في غرفة التحليل ✓' : 'Logged in War Room ✓'
                  : lang === 'ar' ? '[E] التقاط الدليل الميداني' : '[E] Scan & Log Evidence',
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
      resizeObs.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      renderer.dispose();
    };
  }, [mission, mobileInputRef]);

  return (
    <div
      ref={containerRef}
      id="mk-factory-3d-viewport"
      className="absolute inset-0 h-full w-full cursor-crosshair touch-none"
    />
  );
};
