import * as THREE from 'three';
import { VacuumFinish } from './xiaomiVacuumModel';

export type DockCycleMode = 'idle' | 'empty' | 'wash' | 'xray';

export interface XiaomiBaseStationRig {
  root: THREE.Group;
  setDockGlow: (intensity: number) => void;
  setFinish: (finish: VacuumFinish) => void;
  setXRay: (intensity: number) => void;
  setEvening: (eveningBlend: number) => void;
  setCycle: (cycle: DockCycleMode, timeSec: number, globalXRay: number, dockPresence: number) => void;
  dispose: () => void;
}

/**
 * Generates high-DPI procedural textures matching the real Xiaomi Omni Base Station:
 * - Matte-satin top service lid with perimeter seam + recessed finger latch
 * - Front/side upper monolith micro-grain + subtle metallic "mi" emblem
 * - Textured dark floor tray with side serrated traction grooves & wheel guide wells
 * - Soft radial ground ambient occlusion shadow
 */
function createBaseStationTextures(finish: VacuumFinish, maxAniso: number) {
  const isObsidian = finish === 'obsidian';

  // 1. Top Lid Texture (512x512)
  const topCanvas = document.createElement('canvas');
  topCanvas.width = 512;
  topCanvas.height = 512;
  const tCtx = topCanvas.getContext('2d')!;

  const tGrad = tCtx.createLinearGradient(0, 0, 512, 512);
  if (isObsidian) {
    tGrad.addColorStop(0, '#36383F');
    tGrad.addColorStop(0.55, '#2A2C32');
    tGrad.addColorStop(1, '#1E2025');
  } else {
    tGrad.addColorStop(0, '#D4D6DE');
    tGrad.addColorStop(0.55, '#C4C6CE');
    tGrad.addColorStop(1, '#AEB0BA');
  }
  tCtx.fillStyle = tGrad;
  tCtx.fillRect(0, 0, 512, 512);

  // Subtle top lid perimeter bevel line + tiny recessed front lift notch
  tCtx.strokeStyle = isObsidian ? 'rgba(6, 7, 10, 0.72)' : 'rgba(30, 32, 38, 0.34)';
  tCtx.lineWidth = 4;
  tCtx.beginPath();
  tCtx.roundRect(14, 14, 484, 484, 54);
  tCtx.stroke();

  tCtx.fillStyle = isObsidian ? '#141519' : '#74767E';
  tCtx.beginPath();
  tCtx.roundRect(234, 466, 44, 14, 7);
  tCtx.fill();

  const topTex = new THREE.CanvasTexture(topCanvas);
  topTex.colorSpace = THREE.SRGBColorSpace;
  topTex.anisotropy = maxAniso;

  // 2. Crisp Metallic Rounded-Square "mi" Emblem Texture (256x256)
  const badgeCanvas = document.createElement('canvas');
  badgeCanvas.width = 256;
  badgeCanvas.height = 256;
  const bCtx = badgeCanvas.getContext('2d')!;
  bCtx.clearRect(0, 0, 256, 256);

  // Classic Xiaomi rounded-squircle badge
  const bGrad = bCtx.createLinearGradient(0, 0, 256, 256);
  if (isObsidian) {
    bGrad.addColorStop(0, '#D8DCE4');
    bGrad.addColorStop(1, '#989CA8');
  } else {
    bGrad.addColorStop(0, '#3F424A');
    bGrad.addColorStop(1, '#1E2026');
  }
  bCtx.fillStyle = bGrad;
  bCtx.beginPath();
  bCtx.roundRect(12, 12, 232, 232, 68);
  bCtx.fill();

  // Inner cutout "m i" monogram
  bCtx.fillStyle = isObsidian ? '#282A30' : '#C8CAD2';
  bCtx.beginPath();
  bCtx.roundRect(56, 78, 22, 100, 4);
  bCtx.fill();
  bCtx.beginPath();
  bCtx.roundRect(56, 78, 92, 22, 4);
  bCtx.fill();
  bCtx.beginPath();
  bCtx.roundRect(126, 78, 22, 100, 4);
  bCtx.fill();
  bCtx.beginPath();
  bCtx.roundRect(92, 114, 22, 64, 4);
  bCtx.fill();
  bCtx.beginPath();
  bCtx.roundRect(174, 78, 24, 100, 4);
  bCtx.fill();

  const badgeTex = new THREE.CanvasTexture(badgeCanvas);
  badgeTex.colorSpace = THREE.SRGBColorSpace;
  badgeTex.anisotropy = maxAniso;

  // 3. Floor Tray Texture (1024x1024 planar mapped onto sculpted deck)
  const trayCanvas = document.createElement('canvas');
  trayCanvas.width = 1024;
  trayCanvas.height = 1024;
  const rCtx = trayCanvas.getContext('2d')!;

  const rGrad = rCtx.createLinearGradient(0, 0, 0, 1024);
  if (isObsidian) {
    rGrad.addColorStop(0, '#121317');
    rGrad.addColorStop(0.45, '#191A20');
    rGrad.addColorStop(1, '#22242B');
  } else {
    rGrad.addColorStop(0, '#44464E');
    rGrad.addColorStop(0.45, '#52545E');
    rGrad.addColorStop(1, '#646670');
  }
  rCtx.fillStyle = rGrad;
  rCtx.fillRect(0, 0, 1024, 1024);

  // Outer perimeter bevel edge shading
  rCtx.strokeStyle = 'rgba(0,0,0,0.45)';
  rCtx.lineWidth = 22;
  rCtx.strokeRect(10, 10, 1004, 1004);

  // Fine serrated traction treads along left & right front ramp sides
  for (let y = 510; y < 980; y += 16) {
    rCtx.fillStyle = 'rgba(0,0,0,0.42)';
    rCtx.fillRect(36, y, 108, 6);
    rCtx.fillRect(880, y, 108, 6);
    rCtx.fillStyle = 'rgba(255,255,255,0.045)';
    rCtx.fillRect(36, y + 6, 108, 2);
    rCtx.fillRect(880, y + 6, 108, 2);
  }

  // Subtle washboard basin outline in rear tray under cantilever
  rCtx.strokeStyle = 'rgba(0,0,0,0.45)';
  rCtx.lineWidth = 6;
  rCtx.beginPath();
  rCtx.roundRect(140, 88, 744, 380, 28);
  rCtx.stroke();

  const trayTex = new THREE.CanvasTexture(trayCanvas);
  trayTex.colorSpace = THREE.SRGBColorSpace;
  trayTex.anisotropy = maxAniso;

  // 4. Soft Ground Ambient Occlusion Shadow (512x512)
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 512;
  shCanvas.height = 512;
  const sCtx = shCanvas.getContext('2d')!;
  const shGrad = sCtx.createRadialGradient(256, 256, 95, 256, 256, 256);
  shGrad.addColorStop(0, 'rgba(12, 12, 16, 0.44)');
  shGrad.addColorStop(0.58, 'rgba(12, 12, 16, 0.2)');
  shGrad.addColorStop(0.88, 'rgba(12, 12, 16, 0.04)');
  shGrad.addColorStop(1, 'rgba(12, 12, 16, 0)');
  sCtx.fillStyle = shGrad;
  sCtx.fillRect(0, 0, 512, 512);
  const shadowTex = new THREE.CanvasTexture(shCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;

  return { topTex, badgeTex, trayTex, shadowTex };
}

function createRoundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
}

/**
 * Rear vertical spine shape matching the upper tower's rounded rear corners (r = 0.24)
 * while ending flat behind the open cantilevered bay (z = -0.46).
 */
function createRearSpineShape(w: number, zBack: number, zFront: number, rRear: number) {
  const s = new THREE.Shape();
  const hw = w / 2;
  const rFront = 0.03;
  // Shape X -> World X, Shape Y -> -World Z after rotateX(-PI/2)
  const yBack = -zBack;
  const yFront = -zFront;

  s.moveTo(-hw + rFront, yFront);
  s.lineTo(hw - rFront, yFront);
  s.quadraticCurveTo(hw, yFront, hw, yFront + rFront);
  s.lineTo(hw, yBack - rRear);
  s.quadraticCurveTo(hw, yBack, hw - rRear, yBack);
  s.lineTo(-hw + rRear, yBack);
  s.quadraticCurveTo(-hw, yBack, -hw, yBack - rRear);
  s.lineTo(-hw, yFront + rFront);
  s.quadraticCurveTo(-hw, yFront, -hw + rFront, yFront);
  return s;
}

/**
 * Watertight sculpted floor wash tray & tapered front ramp BufferGeometry:
 * - Rounded front nose corners (r = 0.24)
 * - Raised outer side rails tapering cleanly downward from rear spine to front floor edge
 * - Flat rear wash deck (y = 0.042) sloping smoothly down the ramp to y = 0.014 at z = +1.62
 */
function createSculptedTrayGeometry(): THREE.BufferGeometry {
  const zMin = -0.49;
  const zMax = 1.70;
  const baseHalfW = 1.11;
  const cornerR = 0.24;
  const cornerStartZ = zMax - cornerR;

  const nz = 42;
  // Cross-section X parameter s in [-1..1], with extra points near outer bevel rails
  const sProfile: number[] = [];
  const pushRange = (a: number, b: number, n: number, skipFirst: boolean) => {
    for (let i = skipFirst ? 1 : 0; i <= n; i++) {
      sProfile.push(a + ((b - a) * i) / n);
    }
  };
  pushRange(-1.0, -0.94, 4, false);
  pushRange(-0.94, -0.84, 3, true);
  pushRange(-0.84, 0.84, 16, true);
  pushRange(0.84, 0.94, 3, true);
  pushRange(0.94, 1.0, 4, true);
  const nx = sProfile.length;

  const halfWidthAtZ = (z: number) => {
    if (z <= cornerStartZ) return baseHalfW;
    const dz = z - cornerStartZ;
    return baseHalfW - cornerR + Math.sqrt(Math.max(0, cornerR * cornerR - dz * dz));
  };

  const deckHeightAt = (x: number, z: number, hw: number): number => {
    // Smooth central deck slope: flat 0.042 under bay -> slopes down to 0.013 at front lip
    const rampT = THREE.MathUtils.clamp((z - 0.56) / (zMax - 0.56), 0, 1);
    const smoothRamp = rampT * rampT * (3 - 2 * rampT);
    const centerY = THREE.MathUtils.lerp(0.042, 0.013, smoothRamp);

    // Outer side wall bevel rim tapering smoothly forward (matches Xiaomi side profile)
    const distFromEdge = Math.max(0, hw - Math.abs(x));
    const frontTaper = 1 - THREE.MathUtils.clamp((z - zMin) / (zMax - zMin), 0, 1);
    const railPeak = 0.042 + 0.105 * Math.pow(frontTaper, 1.15);

    if (distFromEdge < 0.015) {
      // Drop crisp outer skirt wall down to floor y = 0.002
      const edgeT = distFromEdge / 0.015;
      return THREE.MathUtils.lerp(0.002, railPeak, edgeT);
    }
    if (distFromEdge < 0.075 && z < zMax - 0.08) {
      const innerT = THREE.MathUtils.clamp((distFromEdge - 0.015) / 0.06, 0, 1);
      const easeIn = innerT * innerT * (3 - 2 * innerT);
      return THREE.MathUtils.lerp(railPeak, centerY, easeIn);
    }

    return centerY;
  };

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iz = 0; iz <= nz; iz++) {
    const tz = iz / nz;
    const z = THREE.MathUtils.lerp(zMin, zMax, tz);
    const hw = halfWidthAtZ(z);

    for (let ix = 0; ix < nx; ix++) {
      const s = sProfile[ix];
      const x = s * hw;
      const y = deckHeightAt(x, z, hw);
      positions.push(x, y, z);
      uvs.push(x / (baseHalfW * 2) + 0.5, (z - zMin) / (zMax - zMin));
    }
  }

  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix;
      const b = a + 1;
      const c = (iz + 1) * nx + ix;
      const d = c + 1;
      // Outward +Y winding: (a, c, b) and (b, c, d) since +Z is forward and +X is right
      indices.push(a, c, b);
      indices.push(b, c, d);
    }
  }

  // Front rounded skirt lip dropping cleanly from front edge (iz = nz) to floor y = 0.002
  const frontRowStart = nz * nx;
  const floorRowStart = (nz + 1) * nx;
  for (let ix = 0; ix < nx; ix++) {
    const s = sProfile[ix];
    const hw = halfWidthAtZ(zMax);
    positions.push(s * hw, 0.002, zMax);
    uvs.push((s * hw) / (baseHalfW * 2) + 0.5, 1.0);
  }
  for (let ix = 0; ix < nx - 1; ix++) {
    const a = frontRowStart + ix;
    const b = a + 1;
    const c = floorRowStart + ix;
    const d = c + 1;
    indices.push(a, c, b);
    indices.push(b, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createXiaomiBaseStationModel(
  initialFinish: VacuumFinish,
  maxAniso = 4
): XiaomiBaseStationRig {
  const root = new THREE.Group();

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  let currentTextures = createBaseStationTextures(initialFinish, maxAniso);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const isObsidian = initialFinish === 'obsidian';

  // --------------------------------------------------------------------------
  // 1. FLOOR AMBIENT OCCLUSION SHADOW
  // --------------------------------------------------------------------------
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(3.3, 3.8));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: currentTextures.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.set(0.05, 0.0015, 0.25);
  root.add(shadowMesh);

  // Crisp architectural floor datum ring anchoring the cantilevered tower in space
  const floorDatumGeo = trackGeo(new THREE.RingGeometry(1.74, 1.755, 72));
  floorDatumGeo.rotateX(-Math.PI / 2);
  const floorDatumMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    })
  );
  const floorDatumMesh = new THREE.Mesh(floorDatumGeo, floorDatumMat);
  floorDatumMesh.position.set(0, 0.002, 0.26);
  root.add(floorDatumMesh);

  // --------------------------------------------------------------------------
  // 2. SHARED ARCHITECTURAL MATERIALS (Contrasting Satin Graphite + Matte Charcoal)
  // --------------------------------------------------------------------------
  const bodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: isObsidian ? 0x2c2e35 : 0xc0c2ca,
      roughness: 0.36,
      metalness: 0.48,
      clearcoat: 0.18,
      clearcoatRoughness: 0.4,
    })
  );

  const innerDarkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isObsidian ? 0x111216 : 0x3b3d45,
      roughness: 0.64,
      metalness: 0.18,
    })
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x050608,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    })
  );

  // --------------------------------------------------------------------------
  // 3. CANTILEVERED MONOLITHIC TOWER (Split across recessed horizontal seam at y=1.45)
  //    Width = 2.22, Depth = 1.34, Corner R = 0.24, Rear z = -1.01, Front z = +0.33
  //    Lower open bay clearance: y = 0.042 .. 0.72 (zero side pillars!)
  // --------------------------------------------------------------------------
  const towerW = 2.22;
  const towerD = 1.34;
  const cornerR = 0.24;
  const towerCenterZ = -0.34;

  const towerShape = createRoundedRectShape(towerW, towerD, cornerR);

  // Lower cantilevered half (y = 0.726 .. 1.455)
  const lowerTowerGeo = trackGeo(
    new THREE.ExtrudeGeometry(towerShape, {
      depth: 0.7,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 4,
      curveSegments: 24,
    })
  );
  lowerTowerGeo.rotateX(-Math.PI / 2);
  const lowerTowerMesh = new THREE.Mesh(lowerTowerGeo, bodyMat);
  lowerTowerMesh.position.set(0, 0.742, towerCenterZ);
  lowerTowerMesh.castShadow = true;
  lowerTowerMesh.receiveShadow = true;
  root.add(lowerTowerMesh);

  // Recessed shadow core at the horizontal parting seam (y = 1.455 .. 1.482)
  const seamShape = createRoundedRectShape(towerW - 0.012, towerD - 0.012, cornerR - 0.008);
  const seamCoreGeo = trackGeo(
    new THREE.ExtrudeGeometry(seamShape, {
      depth: 0.04,
      bevelEnabled: false,
      curveSegments: 20,
    })
  );
  seamCoreGeo.rotateX(-Math.PI / 2);
  const seamCore = new THREE.Mesh(seamCoreGeo, innerDarkMat);
  seamCore.position.set(0, 1.448, towerCenterZ);
  root.add(seamCore);

  // Upper monolithic half (y = 1.48 .. 3.09)
  const upperTowerGeo = trackGeo(
    new THREE.ExtrudeGeometry(towerShape, {
      depth: 1.58,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.016,
      bevelSegments: 4,
      curveSegments: 24,
    })
  );
  upperTowerGeo.rotateX(-Math.PI / 2);
  const upperTowerMesh = new THREE.Mesh(upperTowerGeo, bodyMat);
  upperTowerMesh.position.set(0, 1.496, towerCenterZ);
  upperTowerMesh.castShadow = true;
  upperTowerMesh.receiveShadow = true;
  root.add(upperTowerMesh);

  // Flush hinged top service lid recessed inside dark rim reveal
  const lidD = towerD - 0.08;
  const lidPlateGeo = trackGeo(new THREE.PlaneGeometry(towerW - 0.08, lidD));
  lidPlateGeo.rotateX(-Math.PI / 2);
  const lidPlateMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: currentTextures.topTex,
      roughness: 0.34,
      metalness: 0.44,
      clearcoat: 0.22,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const lidHingeGroup = new THREE.Group();
  const hingeZ = towerCenterZ - lidD / 2;
  lidHingeGroup.position.set(0, 3.10, hingeZ);
  root.add(lidHingeGroup);

  const lidPlate = new THREE.Mesh(lidPlateGeo, lidPlateMat);
  lidPlate.position.set(0, 0, lidD / 2);
  lidPlate.receiveShadow = true;
  lidHingeGroup.add(lidPlate);

  // Signature centered metallic "mi" emblem
  const badgeGeo = trackGeo(new THREE.PlaneGeometry(0.115, 0.115));
  const badgeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: currentTextures.badgeTex,
      transparent: true,
      roughness: 0.25,
      metalness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
  badgeMesh.position.set(0, 2.39, towerCenterZ + towerD / 2 + 0.017);
  root.add(badgeMesh);

  // Discreet hairline status micro-LED right above seam (dormant until docked)
  const ledGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.012, 0.01));
  const ledMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.02,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const ledMesh = new THREE.Mesh(ledGeo, ledMat);
  ledMesh.position.set(0, 1.55, towerCenterZ + towerD / 2 + 0.015);
  root.add(ledMesh);

  // Architectural under-cantilever bay illumination bar (activates during dock cycles)
  const bayBarGeo = trackGeo(new THREE.BoxGeometry(1.36, 0.012, 0.04));
  const bayBarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x38bdf8,
      emissiveIntensity: 0,
      roughness: 0.2,
      metalness: 0.1,
    })
  );
  const bayBarMesh = new THREE.Mesh(bayBarGeo, bayBarMat);
  bayBarMesh.position.set(0, 0.695, 0.16);
  root.add(bayBarMesh);

  // --------------------------------------------------------------------------
  // 4. CONTINUOUS REAR VERTICAL SPINE (y = 0.0 .. 0.74, open sides under cantilever!)
  // --------------------------------------------------------------------------
  const rearSpineShape = createRearSpineShape(towerW, -1.01, -0.49, cornerR);
  const rearSpineGeo = trackGeo(
    new THREE.ExtrudeGeometry(rearSpineShape, {
      depth: 0.74,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.014,
      bevelSegments: 3,
      curveSegments: 24,
    })
  );
  rearSpineGeo.rotateX(-Math.PI / 2);
  const rearSpine = new THREE.Mesh(rearSpineGeo, bodyMat);
  rearSpine.position.set(0, 0.012, 0);
  rearSpine.castShadow = true;
  rearSpine.receiveShadow = true;
  root.add(rearSpine);

  // Sculpted cantilevered ceiling liner & subtle angled front shroud under overhang
  const ceilingGeo = trackGeo(new THREE.BoxGeometry(towerW - 0.12, 0.024, 0.8));
  const ceilingMesh = new THREE.Mesh(ceilingGeo, innerDarkMat);
  ceilingMesh.position.set(0, 0.724, -0.08);
  root.add(ceilingMesh);

  // Angled upper bay deflector visible under front overhang (like real mop/air deflector)
  const deflectorGeo = trackGeo(new THREE.BoxGeometry(1.48, 0.02, 0.42));
  const deflector = new THREE.Mesh(deflectorGeo, innerDarkMat);
  deflector.position.set(0, 0.706, 0.01);
  deflector.rotation.x = 0.09;
  root.add(deflector);

  // --------------------------------------------------------------------------
  // 5. RECESSED MATTE-BLACK DOCKING POCKET & CHARGING CONTACTS (z = -0.48)
  // --------------------------------------------------------------------------
  const dockPortGeo = trackGeo(new THREE.BoxGeometry(1.94, 0.48, 0.04));
  const dockPort = new THREE.Mesh(dockPortGeo, innerDarkMat);
  dockPort.position.set(0, 0.34, -0.48);
  root.add(dockPort);

  const irWindowGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.14, 0.016));
  const irWindow = new THREE.Mesh(irWindowGeo, glassMat);
  irWindow.position.set(0, 0.315, -0.458);
  root.add(irWindow);

  // Brushed metallic spring-loaded charging contacts aligned to vacuum's rear contacts (x = ±0.215)
  const pinMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc2bcb0,
      roughness: 0.24,
      metalness: 0.9,
    })
  );
  const pinGeo = trackGeo(new THREE.BoxGeometry(0.085, 0.052, 0.024));
  for (const px of [-0.215, 0.215]) {
    const pin = new THREE.Mesh(pinGeo, pinMat);
    pin.position.set(px, 0.305, -0.456);
    root.add(pin);
  }

  // Two sculpted washboard water/alignment nozzle bosses on rear floor deck (x = ±0.24, z = -0.40)
  const bossPts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.068, 0.0),
    new THREE.Vector2(0.056, 0.02),
    new THREE.Vector2(0.036, 0.026),
    new THREE.Vector2(0.0, 0.026),
  ];
  const bossGeo = trackGeo(new THREE.LatheGeometry(bossPts, 20));
  for (const bx of [-0.24, 0.24]) {
    const boss = new THREE.Mesh(bossGeo, innerDarkMat);
    boss.position.set(bx, 0.04, -0.40);
    root.add(boss);
  }

  // --------------------------------------------------------------------------
  // 6. SCULPTED TAPERED FLOOR WASH TRAY, WHEEL POCKETS & TRACTION RIBS (z = -0.49 .. +1.70)
  // --------------------------------------------------------------------------
  const trayGeo = trackGeo(createSculptedTrayGeometry());
  const trayMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: currentTextures.trayTex,
      roughness: 0.68,
      metalness: 0.14,
    })
  );
  const trayMesh = new THREE.Mesh(trayGeo, trayMat);
  trayMesh.castShadow = true;
  trayMesh.receiveShadow = true;
  root.add(trayMesh);

  // Two recessed wheel-guide bezel pockets on front ramp (matching image_ca92cab2.png)
  const pocketRimGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.018, 0.34));
  const pocketWellGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.022, 0.24));
  const guideFinGeo = trackGeo(new THREE.BoxGeometry(0.035, 0.02, 0.44));

  for (const side of [-1, 1]) {
    const pocketGroup = new THREE.Group();
    pocketGroup.position.set(side * 0.56, 0.023, 1.24);
    pocketGroup.rotation.x = 0.026; // Match smooth ramp pitch
    pocketGroup.rotation.y = side * -0.18;
    root.add(pocketGroup);

    const rim = new THREE.Mesh(pocketRimGeo, innerDarkMat);
    rim.receiveShadow = true;
    pocketGroup.add(rim);

    const well = new THREE.Mesh(pocketWellGeo, glassMat);
    well.position.y = 0.002;
    pocketGroup.add(well);

    // Subtle longitudinal guide ridge behind each pocket
    const fin = new THREE.Mesh(guideFinGeo, innerDarkMat);
    fin.position.set(side * 0.63, 0.038, 0.76);
    fin.rotation.y = side * -0.14;
    fin.rotation.x = 0.024;
    root.add(fin);
  }

  // --------------------------------------------------------------------------
  // 7. INTERNAL 4.0 L DUAL TANKS, CYCLONE BAG & 75°C THERMAL WASH MANIFOLD (X-Ray)
  // --------------------------------------------------------------------------
  const stationCoreGroup = new THREE.Group();
  stationCoreGroup.visible = false;
  root.add(stationCoreGroup);

  const cleanTankMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.16,
      metalness: 0.1,
      transparent: true,
      opacity: 0.42,
    })
  );
  const recoveryTankMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x475569,
      roughness: 0.22,
      metalness: 0.25,
      transparent: true,
      opacity: 0.56,
    })
  );
  const bagChamberMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.7,
      metalness: 0.05,
    })
  );
  const heaterCoilMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xea580c,
      emissive: 0xc2410c,
      emissiveIntensity: 0.5,
      roughness: 0.35,
      metalness: 0.6,
    })
  );

  // Twin 4.0 L upper water reservoirs
  const tankGeo = trackGeo(new THREE.BoxGeometry(0.84, 1.18, 0.96));
  const cleanTank = new THREE.Mesh(tankGeo, cleanTankMat);
  cleanTank.position.set(-0.49, 2.26, towerCenterZ);
  stationCoreGroup.add(cleanTank);

  const recoveryTank = new THREE.Mesh(tankGeo, recoveryTankMat);
  recoveryTank.position.set(0.49, 2.26, towerCenterZ);
  stationCoreGroup.add(recoveryTank);

  // Mid sealed 2.5 L dust bag chamber + vertical cyclone chute
  const bagGeo = trackGeo(new THREE.BoxGeometry(1.18, 0.44, 0.72));
  const bagMesh = new THREE.Mesh(bagGeo, bagChamberMat);
  bagMesh.position.set(0, 1.16, towerCenterZ);
  stationCoreGroup.add(bagMesh);

  const chuteGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.085, 0.84, 20));
  const chuteMesh = new THREE.Mesh(chuteGeo, pinMat);
  chuteMesh.position.set(-0.56, 0.72, -0.72);
  stationCoreGroup.add(chuteMesh);

  // 75 C thermal tray heater line at base dock deck + live animated wash ripples
  const heaterGeo = trackGeo(new THREE.TorusGeometry(0.32, 0.018, 10, 32));
  heaterGeo.rotateX(Math.PI / 2);
  const heaterMesh = new THREE.Mesh(heaterGeo, heaterCoilMat);
  heaterMesh.position.set(0, 0.085, -0.18);
  stationCoreGroup.add(heaterMesh);

  // Live animated cyclone extraction flow rings (for Cyclone Empty cycle)
  const cycloneRingGeo = trackGeo(new THREE.TorusGeometry(0.11, 0.011, 8, 28));
  cycloneRingGeo.rotateX(Math.PI / 2);
  const cycloneRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  for (let i = 0; i < 4; i++) {
    const mat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    const mesh = new THREE.Mesh(cycloneRingGeo, mat);
    mesh.position.set(-0.56, 0.35, -0.72);
    mesh.visible = false;
    root.add(mesh);
    cycloneRings.push({ mesh, mat, phase: i / 4 });
  }

  // Live animated 75°C thermal wash tray ripples (under cantilevered robot mop zone)
  const washRingGeo = trackGeo(new THREE.RingGeometry(0.24, 0.27, 48));
  washRingGeo.rotateX(-Math.PI / 2);
  const washRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; side: number; phase: number }[] = [];
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: 0xf97316,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      const mesh = new THREE.Mesh(washRingGeo, mat);
      mesh.position.set(side * 0.28, 0.048, -0.05);
      mesh.visible = false;
      root.add(mesh);
      washRings.push({ mesh, mat, side, phase: j * 0.5 });
    }
  }

  // --------------------------------------------------------------------------
  // CONTROLS & CLEANUP
  // --------------------------------------------------------------------------
  let lastStationTransparent = false;
  let currentLidAngle = 0;
  let currentOpacity = 1;

  const applyShellOpacity = (opacity: number, showCore: boolean) => {
    const isTransparent = opacity < 0.995;
    if (isTransparent !== lastStationTransparent) {
      lastStationTransparent = isTransparent;
      bodyMat.transparent = isTransparent;
      bodyMat.depthWrite = !isTransparent;
      bodyMat.needsUpdate = true;

      lidPlateMat.transparent = isTransparent;
      lidPlateMat.depthWrite = !isTransparent;
      lidPlateMat.needsUpdate = true;
    }
    bodyMat.opacity = opacity;
    lidPlateMat.opacity = Math.min(1, opacity + 0.05);
    stationCoreGroup.visible = showCore || isTransparent;
  };

  const setDockGlow = (intensity: number) => {
    const t = THREE.MathUtils.clamp(intensity, 0, 1);
    ledMat.emissiveIntensity = 0.02 + t * 1.45;
    ledMat.color.setHex(t > 0.05 ? 0xf8fafc : 0x334155);
    heaterCoilMat.emissiveIntensity = 0.25 + t * 0.95;
  };

  const setXRay = (intensity: number) => {
    const x = THREE.MathUtils.clamp(intensity, 0, 1);
    if (x > 0.01) {
      applyShellOpacity(1 - x * 0.82, true);
    } else {
      applyShellOpacity(1, false);
    }
  };

  const _datumLight = new THREE.Color(0x09090b);
  const _datumEvening = new THREE.Color(0xe5e0d8);
  let currentEveningBlend = 0;

  const setEvening = (eveningBlend: number) => {
    const e = THREE.MathUtils.clamp(eveningBlend, 0, 1);
    currentEveningBlend = e;
    floorDatumMat.color.lerpColors(_datumLight, _datumEvening, e);
    floorDatumMat.opacity = THREE.MathUtils.lerp(0.09, 0.0, e);
    shadowMat.opacity = THREE.MathUtils.lerp(0.65, 0.88, e);
    trayMat.roughness = THREE.MathUtils.lerp(0.68, 0.44, e);
  };

  const setCycle = (
    cycle: DockCycleMode,
    timeSec: number,
    globalXRay: number,
    dockPresence: number
  ) => {
    const x = THREE.MathUtils.clamp(globalXRay, 0, 1);
    const dp = THREE.MathUtils.clamp(dockPresence, 0, 1);

    // Target shell transparency & hinged lid reveal
    const cycleCutaway = cycle === 'xray' ? 0.82 : cycle === 'empty' ? 0.42 * dp : 0;
    const effectiveCutaway = Math.max(x * 0.82, cycleCutaway);
    const targetOpacity = 1 - effectiveCutaway;
    currentOpacity += (targetOpacity - currentOpacity) * 0.12;
    applyShellOpacity(currentOpacity, effectiveCutaway > 0.02);

    const targetLidAngle = (cycle === 'xray' || x > 0.5) && dp > 0.2 ? -0.34 : 0;
    currentLidAngle += (targetLidAngle - currentLidAngle) * 0.1;
    lidHingeGroup.rotation.x = currentLidAngle;

    // Micro-LED & under-cantilever illumination choreography
    if (cycle === 'empty' && dp > 0.15) {
      const pulse = 0.55 + 0.45 * Math.sin(timeSec * 5.2);
      ledMat.color.setHex(0x38bdf8);
      ledMat.emissive.setHex(0x38bdf8);
      ledMat.emissiveIntensity = (1.1 + pulse * 0.9) * dp;
      bayBarMat.emissive.setHex(0x38bdf8);
      bayBarMat.emissiveIntensity = (0.95 + pulse * 0.65) * dp;
    } else if (cycle === 'wash' && dp > 0.15) {
      const pulse = 0.5 + 0.5 * Math.sin(timeSec * 3.4);
      ledMat.color.setHex(0xfb923c);
      ledMat.emissive.setHex(0xf97316);
      ledMat.emissiveIntensity = (1.0 + pulse * 0.8) * dp;
      bayBarMat.emissive.setHex(0xf97316);
      bayBarMat.emissiveIntensity = (1.0 + pulse * 0.7) * dp;
      heaterCoilMat.emissiveIntensity = 1.4 + pulse * 0.9;
    } else if ((cycle === 'xray' || x > 0.15) && dp > 0.15) {
      ledMat.color.setHex(0xf8fafc);
      ledMat.emissive.setHex(0x38bdf8);
      ledMat.emissiveIntensity = 1.25 * dp;
      bayBarMat.emissive.setHex(0x38bdf8);
      bayBarMat.emissiveIntensity = 0.55 * dp;
    } else {
      const idleBreath = 0.5 + 0.5 * Math.sin(timeSec * 2.1);
      ledMat.color.setHex(dp > 0.05 ? 0xfef3c7 : 0x334155);
      ledMat.emissive.setHex(currentEveningBlend > 0.35 ? 0xfde68a : 0xe2e8f0);
      ledMat.emissiveIntensity = 0.02 + dp * (0.9 + idleBreath * 0.65);
      bayBarMat.emissiveIntensity = dp * (0.28 + idleBreath * 0.2 + currentEveningBlend * 0.24);
      bayBarMat.emissive.setHex(currentEveningBlend > 0.35 ? 0xfbd38d : 0xe2e8f0);
      heaterCoilMat.emissiveIntensity = 0.25 + dp * 0.6;
    }

    // Cyclone upward air rings along internal extraction chute
    const emptyStrength = cycle === 'empty' ? dp : 0;
    for (const ring of cycloneRings) {
      if (emptyStrength > 0.02) {
        const u = (timeSec * 0.9 + ring.phase) % 1;
        ring.mesh.visible = true;
        ring.mesh.position.y = THREE.MathUtils.lerp(0.28, 1.18, u);
        ring.mesh.scale.setScalar(0.85 + Math.sin(u * Math.PI) * 0.35);
        ring.mat.opacity = Math.sin(u * Math.PI) * 0.85 * emptyStrength;
      } else {
        ring.mesh.visible = false;
      }
    }

    // 75°C thermal wash tray ripples under the bay
    const washStrength = cycle === 'wash' ? dp : 0;
    for (const wr of washRings) {
      if (washStrength > 0.02) {
        const u = (timeSec * 0.72 + wr.phase) % 1;
        wr.mesh.visible = true;
        wr.mesh.scale.setScalar(0.45 + u * 1.35);
        wr.mat.opacity = (1 - u) * 0.78 * washStrength;
      } else {
        wr.mesh.visible = false;
      }
    }
  };

  const setFinish = (nextFinish: VacuumFinish) => {
    const nextIsObsidian = nextFinish === 'obsidian';
    const prev = currentTextures;
    currentTextures = createBaseStationTextures(nextFinish, maxAniso);

    lidPlateMat.map = currentTextures.topTex;
    lidPlateMat.needsUpdate = true;
    badgeMat.map = currentTextures.badgeTex;
    badgeMat.needsUpdate = true;
    trayMat.map = currentTextures.trayTex;
    trayMat.needsUpdate = true;

    bodyMat.color.setHex(nextIsObsidian ? 0x2c2e35 : 0xc0c2ca);
    innerDarkMat.color.setHex(nextIsObsidian ? 0x111216 : 0x3b3d45);

    prev.topTex.dispose();
    prev.badgeTex.dispose();
    prev.trayTex.dispose();
    prev.shadowTex.dispose();
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    currentTextures.topTex.dispose();
    currentTextures.badgeTex.dispose();
    currentTextures.trayTex.dispose();
    currentTextures.shadowTex.dispose();
  };

  return {
    root,
    setDockGlow,
    setFinish,
    setXRay,
    setEvening,
    setCycle,
    dispose,
  };
}
