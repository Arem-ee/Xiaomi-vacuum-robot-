import * as THREE from 'three';
import { VacuumComponentId } from './vacuumComponentsData';

export type VacuumFinish = 'obsidian' | 'titanium';

export interface XiaomiVacuumRig {
  root: THREE.Group;
  sideBrushGroup: THREE.Group;
  lidarSpinner: THREE.Group;
  impellerSpinner: THREE.Group;
  selectableMeshes: THREE.Object3D[];
  setFinish: (finish: VacuumFinish) => void;
  setExplode: (progress: number) => void;
  setXRay: (intensity: number) => void;
  setMopLift: (lift01: number) => void;
  setHighlightedComponent: (
    selectedId: VacuumComponentId | null,
    hoveredId: VacuumComponentId | null
  ) => void;
  getComponentAnchor: (id: VacuumComponentId, out: THREE.Vector3) => boolean;
  dispose: () => void;
}

/**
 * Generates high-DPI studio textures, bump maps, and micro-typography for the
 * Xiaomi Robot Vacuum 6 Max matching photorealistic hardware details.
 */
function createVacuumTextures(finish: VacuumFinish, maxAniso: number) {
  const isObsidian = finish === 'obsidian';

  // 1. Top Lid Albedo & Subtle Micro-Texture (1024x1024 planar mapped)
  const lidCanvas = document.createElement('canvas');
  lidCanvas.width = 1024;
  lidCanvas.height = 1024;
  const lCtx = lidCanvas.getContext('2d')!;

  const cx = 512;
  const cy = 512;
  const lidGrad = lCtx.createRadialGradient(cx, cy, 40, cx, cy, 512);
  if (isObsidian) {
    lidGrad.addColorStop(0, '#3C3E45');
    lidGrad.addColorStop(0.55, '#2E3036');
    lidGrad.addColorStop(0.88, '#232429');
    lidGrad.addColorStop(1, '#191A1F');
  } else {
    lidGrad.addColorStop(0, '#DCDDE4');
    lidGrad.addColorStop(0.6, '#C6C8CF');
    lidGrad.addColorStop(1, '#A6A8B2');
  }
  lCtx.fillStyle = lidGrad;
  lCtx.fillRect(0, 0, 1024, 1024);

  // Subtle concentric satin dustbin lid groove
  lCtx.beginPath();
  lCtx.arc(cx, cy, 474, 0, Math.PI * 2);
  lCtx.strokeStyle = isObsidian ? 'rgba(6, 6, 8, 0.8)' : 'rgba(40, 40, 46, 0.35)';
  lCtx.lineWidth = 3;
  lCtx.stroke();

  lCtx.beginPath();
  lCtx.arc(cx, cy, 471, 0, Math.PI * 2);
  lCtx.strokeStyle = isObsidian ? 'rgba(255, 255, 255, 0.08)' : 'rgba(255, 255, 255, 0.55)';
  lCtx.lineWidth = 1.5;
  lCtx.stroke();

  // Front pill-shaped optical/acoustic sensor window ahead of oval island
  lCtx.fillStyle = '#050507';
  lCtx.beginPath();
  lCtx.roundRect(cx - 15, 134, 30, 15, 7.5);
  lCtx.fill();
  lCtx.strokeStyle = isObsidian ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.25)';
  lCtx.lineWidth = 1.5;
  lCtx.stroke();

  // Crisp brushed-silver 'xiaomi' wordmark on rear deck
  lCtx.save();
  lCtx.font = '500 25px Geist, -apple-system, BlinkMacSystemFont, sans-serif';
  lCtx.textAlign = 'center';
  lCtx.textBaseline = 'middle';
  lCtx.fillStyle = isObsidian ? 'rgba(226, 228, 234, 0.58)' : 'rgba(24, 24, 30, 0.6)';
  lCtx.fillText('x i a o m i', cx, 740);
  lCtx.restore();

  const lidTex = new THREE.CanvasTexture(lidCanvas);
  lidTex.colorSpace = THREE.SRGBColorSpace;
  lidTex.anisotropy = maxAniso;

  // 2. Cylindrical Sidewall Texture + Micro-Print ('DESIGNED BY MIJIA')
  const wallCanvas = document.createElement('canvas');
  wallCanvas.width = 2048;
  wallCanvas.height = 256;
  const wCtx = wallCanvas.getContext('2d')!;

  const wGrad = wCtx.createLinearGradient(0, 0, 0, 256);
  if (isObsidian) {
    wGrad.addColorStop(0, '#1B1C21');
    wGrad.addColorStop(0.18, '#26282E');
    wGrad.addColorStop(0.78, '#1E1F24');
    wGrad.addColorStop(1, '#121316');
  } else {
    wGrad.addColorStop(0, '#9698A0');
    wGrad.addColorStop(0.2, '#B4B6BE');
    wGrad.addColorStop(0.8, '#9EA0A8');
    wGrad.addColorStop(1, '#70727A');
  }
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 2048, 256);

  const degToX = (deg: number) => (((deg % 360) + 360) % 360) / 360 * 2048;

  // Dark vertical bumper-to-body gap recesses at 84 deg & 276 deg
  for (const seamDeg of [84, 276]) {
    const sx = degToX(seamDeg);
    wCtx.fillStyle = '#050507';
    wCtx.fillRect(sx - 8, 0, 16, 256);
  }

  // Subtle 'DESIGNED BY MIJIA' micro-text on the lower skirt just left of PUSH pod (~24 deg)
  {
    const mx = degToX(24);
    wCtx.save();
    wCtx.font = '500 13px Geist, -apple-system, BlinkMacSystemFont, sans-serif';
    wCtx.textAlign = 'center';
    wCtx.textBaseline = 'middle';
    wCtx.fillStyle = isObsidian ? 'rgba(200, 204, 212, 0.26)' : 'rgba(24, 24, 30, 0.34)';
    wCtx.fillText('DESIGNED BY MIJIA', mx, 214);
    wCtx.restore();
  }

  // Rear dock recess backdrop (0 deg)
  for (const rx of [0, 2048]) {
    wCtx.fillStyle = '#090A0D';
    wCtx.beginPath();
    wCtx.roundRect(rx - 154, 32, 308, 216, 12);
    wCtx.fill();

    // Lower three sculpted alignment/sensor wells
    for (const vx of [rx - 88, rx, rx + 88]) {
      wCtx.beginPath();
      wCtx.arc(vx, 194, 18, 0, Math.PI * 2);
      wCtx.fillStyle = '#030405';
      wCtx.fill();
      wCtx.strokeStyle = 'rgba(255,255,255,0.06)';
      wCtx.lineWidth = 2;
      wCtx.stroke();
    }
  }

  // Front ToF bay backdrop (180 deg)
  {
    const fx = degToX(180);
    wCtx.fillStyle = '#0A0B0E';
    wCtx.beginPath();
    wCtx.roundRect(fx - 154, 40, 308, 168, 20);
    wCtx.fill();
  }

  // Louver bay dark pocket (64 deg)
  {
    const lx = degToX(64);
    wCtx.fillStyle = '#07080A';
    wCtx.beginPath();
    wCtx.roundRect(lx - 44, 28, 88, 200, 6);
    wCtx.fill();
  }

  // Solid matte underside edge
  wCtx.fillStyle = '#101114';
  wCtx.fillRect(0, 244, 2048, 12);

  const wallTex = new THREE.CanvasTexture(wallCanvas);
  wallTex.colorSpace = THREE.SRGBColorSpace;
  wallTex.wrapS = THREE.RepeatWrapping;
  wallTex.anisotropy = maxAniso;

  // 3. Hi-Res Oval Control Island Texture + Acoustic Micro-Groove Bump Map (1024x2048)
  const islandCanvas = document.createElement('canvas');
  islandCanvas.width = 1024;
  islandCanvas.height = 2048;
  const iCtx = islandCanvas.getContext('2d')!;

  const islandBumpCanvas = document.createElement('canvas');
  islandBumpCanvas.width = 1024;
  islandBumpCanvas.height = 2048;
  const ibCtx = islandBumpCanvas.getContext('2d')!;

  iCtx.fillStyle = isObsidian ? '#17181C' : '#A6A8B0';
  iCtx.fillRect(0, 0, 1024, 2048);

  ibCtx.fillStyle = '#808080';
  ibCtx.fillRect(0, 0, 1024, 2048);

  // Fine longitudinal acoustic grooves (both albedo + bump)
  iCtx.strokeStyle = isObsidian ? 'rgba(0,0,0,0.48)' : 'rgba(0,0,0,0.16)';
  iCtx.lineWidth = 4;
  ibCtx.strokeStyle = '#383838';
  ibCtx.lineWidth = 4;
  for (let x = 36; x < 1024; x += 26) {
    iCtx.beginPath();
    iCtx.moveTo(x, 0);
    iCtx.lineTo(x, 2048);
    iCtx.stroke();

    ibCtx.beginPath();
    ibCtx.moveTo(x, 0);
    ibCtx.lineTo(x, 2048);
    ibCtx.stroke();
  }

  // Crisp metallic hairline chamfer bezel
  iCtx.strokeStyle = isObsidian ? 'rgba(255,255,255,0.26)' : 'rgba(24,24,30,0.34)';
  iCtx.lineWidth = 7;
  iCtx.beginPath();
  iCtx.roundRect(16, 16, 992, 2016, 496);
  iCtx.stroke();

  // Hairline Power icon (y = 390) & Home icon (y = 650) cleanly ahead of turret
  iCtx.strokeStyle = isObsidian ? 'rgba(238, 240, 246, 0.9)' : 'rgba(20, 20, 26, 0.9)';
  iCtx.lineWidth = 7;
  iCtx.lineCap = 'round';
  iCtx.lineJoin = 'round';

  iCtx.beginPath();
  iCtx.arc(512, 390, 42, -Math.PI * 0.28, Math.PI * 1.28);
  iCtx.stroke();
  iCtx.beginPath();
  iCtx.moveTo(512, 338);
  iCtx.lineTo(512, 386);
  iCtx.stroke();

  iCtx.beginPath();
  iCtx.moveTo(468, 650);
  iCtx.lineTo(512, 610);
  iCtx.lineTo(556, 650);
  iCtx.lineTo(556, 694);
  iCtx.lineTo(468, 694);
  iCtx.closePath();
  iCtx.stroke();

  // Tiny acoustic mic pinholes flanking the controls
  iCtx.fillStyle = '#060608';
  for (const [mx, my] of [
    [268, 515],
    [756, 515],
    [268, 810],
    [756, 810],
  ]) {
    iCtx.beginPath();
    iCtx.arc(mx, my, 9, 0, Math.PI * 2);
    iCtx.fill();
  }

  const islandTex = new THREE.CanvasTexture(islandCanvas);
  islandTex.colorSpace = THREE.SRGBColorSpace;
  islandTex.anisotropy = maxAniso;

  const islandBumpTex = new THREE.CanvasTexture(islandBumpCanvas);
  islandBumpTex.anisotropy = maxAniso;

  // 4. Machined Gunmetal Radial-Brushed Steel Cap Albedo + Concentric Lathe Bump Map (512x512)
  const capCanvas = document.createElement('canvas');
  capCanvas.width = 512;
  capCanvas.height = 512;
  const cCtx = capCanvas.getContext('2d')!;

  const capBumpCanvas = document.createElement('canvas');
  capBumpCanvas.width = 512;
  capBumpCanvas.height = 512;
  const cbCtx = capBumpCanvas.getContext('2d')!;

  const conic = cCtx.createConicGradient(0.45, 256, 256);
  if (isObsidian) {
    conic.addColorStop(0.0, '#32343B');
    conic.addColorStop(0.15, '#727682');
    conic.addColorStop(0.32, '#353840');
    conic.addColorStop(0.5, '#2A2C32');
    conic.addColorStop(0.68, '#767A86');
    conic.addColorStop(0.84, '#363840');
    conic.addColorStop(1.0, '#32343B');
  } else {
    conic.addColorStop(0.0, '#A8AAB2');
    conic.addColorStop(0.15, '#EAECEF');
    conic.addColorStop(0.32, '#B0B2BA');
    conic.addColorStop(0.5, '#A0A2AA');
    conic.addColorStop(0.68, '#EEF0F6');
    conic.addColorStop(0.84, '#B4B6BE');
    conic.addColorStop(1.0, '#A8AAB2');
  }
  cCtx.fillStyle = conic;
  cCtx.fillRect(0, 0, 512, 512);

  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 512, 512);

  for (let r = 6; r < 252; r += 3) {
    cCtx.beginPath();
    cCtx.arc(256, 256, r, 0, Math.PI * 2);
    cCtx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    cCtx.lineWidth = 1;
    cCtx.stroke();

    cbCtx.beginPath();
    cbCtx.arc(256, 256, r, 0, Math.PI * 2);
    cbCtx.strokeStyle = r % 6 === 0 ? '#A8A8A8' : '#585858';
    cbCtx.lineWidth = 1.2;
    cbCtx.stroke();
  }

  cCtx.beginPath();
  cCtx.arc(256, 256, 240, 0, Math.PI * 2);
  cCtx.strokeStyle = isObsidian ? 'rgba(210, 214, 224, 0.28)' : 'rgba(60, 62, 70, 0.28)';
  cCtx.lineWidth = 4;
  cCtx.stroke();

  const capTex = new THREE.CanvasTexture(capCanvas);
  capTex.colorSpace = THREE.SRGBColorSpace;
  capTex.anisotropy = maxAniso;

  const capBumpTex = new THREE.CanvasTexture(capBumpCanvas);
  capBumpTex.anisotropy = maxAniso;

  // 5. Soft Floor Ambient Occlusion Shadow Disc
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 512;
  shCanvas.height = 512;
  const sCtx = shCanvas.getContext('2d')!;
  const shGrad = sCtx.createRadialGradient(256, 256, 118, 256, 256, 256);
  shGrad.addColorStop(0, 'rgba(12, 12, 16, 0.42)');
  shGrad.addColorStop(0.58, 'rgba(12, 12, 16, 0.2)');
  shGrad.addColorStop(0.86, 'rgba(12, 12, 16, 0.04)');
  shGrad.addColorStop(1, 'rgba(12, 12, 16, 0)');
  sCtx.fillStyle = shGrad;
  sCtx.fillRect(0, 0, 512, 512);
  const shadowTex = new THREE.CanvasTexture(shCanvas);
  shadowTex.colorSpace = THREE.SRGBColorSpace;

  // 6. Recessed Satin Metallic PUSH Button Face Texture (256x256)
  const pushCanvas = document.createElement('canvas');
  pushCanvas.width = 256;
  pushCanvas.height = 256;
  const pCtx = pushCanvas.getContext('2d')!;
  const pGrad = pCtx.createLinearGradient(0, 0, 256, 256);
  pGrad.addColorStop(0, '#272930');
  pGrad.addColorStop(1, '#18191D');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 256, 256);
  pCtx.font = '600 44px Geist, -apple-system, BlinkMacSystemFont, sans-serif';
  pCtx.textAlign = 'center';
  pCtx.textBaseline = 'middle';
  pCtx.fillStyle = 'rgba(220, 224, 232, 0.56)';
  pCtx.fillText('PUSH', 128, 128);
  const pushTex = new THREE.CanvasTexture(pushCanvas);
  pushTex.colorSpace = THREE.SRGBColorSpace;
  pushTex.anisotropy = maxAniso;

  // 7. Subtle Charcoal Microfiber Mop Pad Texture (256x256)
  const mopCanvas = document.createElement('canvas');
  mopCanvas.width = 256;
  mopCanvas.height = 256;
  const mCtx = mopCanvas.getContext('2d')!;
  mCtx.fillStyle = '#24252A';
  mCtx.fillRect(0, 0, 256, 256);
  for (let r = 10; r < 126; r += 6) {
    mCtx.beginPath();
    mCtx.arc(128, 128, r, 0, Math.PI * 2);
    mCtx.strokeStyle = r % 12 === 4 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.22)';
    mCtx.lineWidth = 2;
    mCtx.stroke();
  }
  const mopTex = new THREE.CanvasTexture(mopCanvas);
  mopTex.colorSpace = THREE.SRGBColorSpace;
  mopTex.anisotropy = maxAniso;

  return {
    lidTex,
    wallTex,
    islandTex,
    islandBumpTex,
    capTex,
    capBumpTex,
    shadowTex,
    pushTex,
    mopTex,
  };
}

function applyPlanarTopUVs(geo: THREE.BufferGeometry, radius: number) {
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    uvs[i * 2] = x / (radius * 2) + 0.5;
    uvs[i * 2 + 1] = 1 - (z / (radius * 2) + 0.5);
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

function applyCylindricalWallUVs(
  geo: THREE.BufferGeometry,
  yMin: number,
  yMax: number
) {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const span = Math.max(0.001, yMax - yMin);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const v = THREE.MathUtils.clamp((y - yMin) / span, 0.01, 0.99);
    uv.setY(i, v);
  }
  uv.needsUpdate = true;
}

export function createXiaomiVacuumModel(
  initialFinish: VacuumFinish,
  maxAniso = 4
): XiaomiVacuumRig {
  const root = new THREE.Group();

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  let currentTextures = createVacuumTextures(initialFinish, maxAniso);

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const selectableMeshes: THREE.Object3D[] = [];
  const componentMaterials = new Map<VacuumComponentId, Set<THREE.MeshStandardMaterial>>();
  const componentAnchors = new Map<VacuumComponentId, THREE.Object3D>();

  const registerMesh = (
    id: VacuumComponentId,
    mesh: THREE.Mesh
  ) => {
    mesh.userData.componentId = id;
    selectableMeshes.push(mesh);
    const mat = mesh.material;
    if (mat instanceof THREE.MeshStandardMaterial) {
      let set = componentMaterials.get(id);
      if (!set) {
        set = new Set();
        componentMaterials.set(id, set);
      }
      set.add(mat);
    }
  };

  const registerAnchor = (
    id: VacuumComponentId,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number
  ) => {
    const anchor = new THREE.Object3D();
    anchor.position.set(x, y, z);
    parent.add(anchor);
    componentAnchors.set(id, anchor);
  };

  // --------------------------------------------------------------------------
  // 1. FLOOR CONTACT AMBIENT OCCLUSION SHADOW (y = 0.003)
  // --------------------------------------------------------------------------
  const contactGeo = trackGeo(new THREE.PlaneGeometry(2.42, 2.42));
  contactGeo.rotateX(-Math.PI / 2);
  const contactMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: currentTextures.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    })
  );
  const contactShadow = new THREE.Mesh(contactGeo, contactMat);
  contactShadow.position.set(0.04, 0.003, 0.06);
  root.add(contactShadow);

  // --------------------------------------------------------------------------
  // 2. INNER CHASSIS & REAR HOUSING CYLINDER (r = 0.992, y = 0.03..0.44)
  // --------------------------------------------------------------------------
  const wallPts = [
    new THREE.Vector2(0.0, 0.03),
    new THREE.Vector2(0.86, 0.03),
    new THREE.Vector2(0.95, 0.052),
    new THREE.Vector2(0.99, 0.09),
    new THREE.Vector2(0.992, 0.24),
    new THREE.Vector2(0.99, 0.40),
    new THREE.Vector2(0.97, 0.435),
    new THREE.Vector2(0.915, 0.44),
  ];
  const wallGeo = trackGeo(new THREE.LatheGeometry(wallPts, 96));
  applyCylindricalWallUVs(wallGeo, 0.052, 0.435);
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: currentTextures.wallTex,
      roughness: 0.54,
      metalness: 0.22,
    })
  );
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  root.add(wallMesh);
  registerMesh('chassis-base', wallMesh);
  registerAnchor('chassis-base', wallMesh, -0.82, 0.24, 0.55);

  // --------------------------------------------------------------------------
  // 3. FLOATING FRONT SHOCK BUMPER SHELL (84 deg .. 276 deg, stepped out r = 1.01)
  // --------------------------------------------------------------------------
  const bumperPts = [
    new THREE.Vector2(0.972, 0.054),
    new THREE.Vector2(1.006, 0.075),
    new THREE.Vector2(1.012, 0.24),
    new THREE.Vector2(1.008, 0.434),
    new THREE.Vector2(0.982, 0.462),
    new THREE.Vector2(0.922, 0.464),
    new THREE.Vector2(0.912, 0.446),
  ];
  const bumperGeo = trackGeo(
    new THREE.LatheGeometry(
      bumperPts,
      64,
      (84 * Math.PI) / 180,
      (192 * Math.PI) / 180
    )
  );
  const shellColor = initialFinish === 'obsidian' ? 0x26282e : 0xb4b6be;
  const bumperMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: shellColor,
      roughness: 0.4,
      metalness: 0.46,
      clearcoat: 0.18,
      clearcoatRoughness: 0.44,
    })
  );
  const bumperMesh = new THREE.Mesh(bumperGeo, bumperMat);
  bumperMesh.castShadow = true;
  bumperMesh.receiveShadow = true;
  root.add(bumperMesh);
  registerMesh('bumper-shell', bumperMesh);
  registerAnchor('bumper-shell', bumperMesh, -0.78, 0.28, -0.64);

  // Rear half shoulder collar (276 deg .. 444 deg, flush at r = 0.992)
  const rearRimPts = [
    new THREE.Vector2(0.91, 0.438),
    new THREE.Vector2(0.968, 0.436),
    new THREE.Vector2(0.992, 0.452),
    new THREE.Vector2(0.964, 0.464),
    new THREE.Vector2(0.922, 0.462),
    new THREE.Vector2(0.91, 0.446),
  ];
  const rearRimGeo = trackGeo(
    new THREE.LatheGeometry(
      rearRimPts,
      56,
      (276 * Math.PI) / 180,
      (168 * Math.PI) / 180
    )
  );
  const rearRimMesh = new THREE.Mesh(rearRimGeo, bumperMat);
  rearRimMesh.castShadow = true;
  rearRimMesh.receiveShadow = true;
  root.add(rearRimMesh);
  registerMesh('bumper-shell', rearRimMesh);

  // Precision dark shadow channel between outer collar & inner domed lid
  const gapChannelGeo = trackGeo(new THREE.RingGeometry(0.892, 0.924, 96));
  gapChannelGeo.rotateX(-Math.PI / 2);
  const gapChannelMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x050507 }));
  const gapChannel = new THREE.Mesh(gapChannelGeo, gapChannelMat);
  gapChannel.position.y = 0.443;
  root.add(gapChannel);

  // --------------------------------------------------------------------------
  // 4. PHYSICAL 3D COOLING LOUVER FINS (+X/+Z around 64 deg)
  // --------------------------------------------------------------------------
  const louverAngleRad = (64 * Math.PI) / 180;
  const louverGroup = new THREE.Group();
  louverGroup.rotation.y = louverAngleRad;
  root.add(louverGroup);

  const slatGeo = trackGeo(new THREE.BoxGeometry(0.215, 0.008, 0.016));
  const slatMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: initialFinish === 'obsidian' ? 0x26282e : 0x989aa2,
      roughness: 0.42,
      metalness: 0.35,
    })
  );
  for (let row = 0; row < 14; row++) {
    const slat = new THREE.Mesh(slatGeo, slatMat);
    slat.position.set(0, 0.095 + row * 0.022, 0.983);
    slat.castShadow = true;
    louverGroup.add(slat);
    registerMesh('cooling-louvers', slat);
  }
  registerAnchor('cooling-louvers', louverGroup, 0, 0.24, 0.99);

  // --------------------------------------------------------------------------
  // 5. PHYSICAL 3D REAR CHARGING CONTACTS & GLOSSY DOCK WINDOW (0 deg, +Z)
  // --------------------------------------------------------------------------
  const dockGroup = new THREE.Group();
  root.add(dockGroup);

  const plateGeo = trackGeo(new THREE.BoxGeometry(0.112, 0.056, 0.014));
  const plateMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbcb6a8,
      roughness: 0.24,
      metalness: 0.88,
      clearcoat: 0.15,
    })
  );
  for (const px of [-0.215, 0.215]) {
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.set(px, 0.305, 0.962);
    plate.rotation.y = px > 0 ? 0.22 : -0.22;
    dockGroup.add(plate);
    registerMesh('dock-contacts', plate);
  }

  const irGlassGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.088, 0.014));
  const dockGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x050608,
      roughness: 0.06,
      metalness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  const irGlass = new THREE.Mesh(irGlassGeo, dockGlassMat);
  irGlass.position.set(0, 0.315, 0.989);
  dockGroup.add(irGlass);
  registerMesh('dock-contacts', irGlass);

  const chuteBezelGeo = trackGeo(new THREE.BoxGeometry(0.155, 0.014, 0.024));
  const dockBezelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16171b, roughness: 0.5, metalness: 0.3 })
  );
  const chuteBezel = new THREE.Mesh(chuteBezelGeo, dockBezelMat);
  chuteBezel.position.set(0, 0.258, 0.986);
  dockGroup.add(chuteBezel);
  registerMesh('dock-contacts', chuteBezel);
  registerAnchor('dock-contacts', dockGroup, 0, 0.31, 0.99);

  // --------------------------------------------------------------------------
  // 6. PHYSICAL 3D SIDE WALL-SENSOR GLASS WINDOW (+106 deg) & FRONT ToF OPTICS (180 deg)
  // --------------------------------------------------------------------------
  const sideSensorAngleRad = (106 * Math.PI) / 180;
  const sideSensorGroup = new THREE.Group();
  sideSensorGroup.rotation.y = sideSensorAngleRad;
  root.add(sideSensorGroup);

  const sideBezelMat = trackMat(dockBezelMat.clone());
  const sideGlassMat = trackMat(dockGlassMat.clone());

  const sidePocketGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.21, 0.022));
  const sidePocket = new THREE.Mesh(sidePocketGeo, sideBezelMat);
  sidePocket.position.set(0, 0.24, 1.004);
  sideSensorGroup.add(sidePocket);
  registerMesh('side-wall-sensor', sidePocket);

  const sideLensGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.17, 0.012));
  const sideLens = new THREE.Mesh(sideLensGeo, sideGlassMat);
  sideLens.position.set(0, 0.24, 1.011);
  sideSensorGroup.add(sideLens);
  registerMesh('side-wall-sensor', sideLens);
  registerAnchor('side-wall-sensor', sideSensorGroup, 0, 0.24, 1.02);

  // Front 3D ToF visor curved glossy centerpiece & vertical LED strips (180 deg)
  const frontOpticsGroup = new THREE.Group();
  frontOpticsGroup.rotation.y = Math.PI;
  root.add(frontOpticsGroup);

  const frontVisorMat = trackMat(dockGlassMat.clone());
  const frontVisorGeo = trackGeo(
    new THREE.CylinderGeometry(1.014, 1.014, 0.2, 24, 1, true, -0.21, 0.42)
  );
  const frontVisor = new THREE.Mesh(frontVisorGeo, frontVisorMat);
  frontVisor.position.set(0, 0.245, 0);
  frontOpticsGroup.add(frontVisor);
  registerMesh('front-tof', frontVisor);

  const ledBarGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.145, 0.014));
  const ledBarMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xdad5c7,
      roughness: 0.25,
      metalness: 0.45,
      clearcoat: 0.6,
    })
  );
  for (const lx of [-0.31, 0.31]) {
    const led = new THREE.Mesh(ledBarGeo, ledBarMat);
    led.position.set(lx, 0.245, 0.964);
    led.rotation.y = lx > 0 ? 0.3 : -0.3;
    frontOpticsGroup.add(led);
    registerMesh('front-tof', led);
  }
  registerAnchor('front-tof', frontOpticsGroup, 0, 0.245, 1.02);

  // --------------------------------------------------------------------------
  // 7. SCULPTED DOMED TOP LID (LatheGeometry with planar UVs, y = 0.444..0.484)
  // --------------------------------------------------------------------------
  const lidRadius = 0.905;
  const lidPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const r = lidRadius * (1 - t);
    const y = 0.444 + 0.036 * Math.sin((t * Math.PI) / 2) + (i === 0 ? 0 : 0.004);
    lidPts.push(new THREE.Vector2(r, y));
  }
  const lidGeo = trackGeo(new THREE.LatheGeometry(lidPts, 96));
  applyPlanarTopUVs(lidGeo, lidRadius);

  const lidMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: currentTextures.lidTex,
      roughness: 0.34,
      metalness: 0.56,
      clearcoat: 0.26,
      clearcoatRoughness: 0.36,
    })
  );
  const lidMesh = new THREE.Mesh(lidGeo, lidMat);
  lidMesh.castShadow = true;
  lidMesh.receiveShadow = true;
  root.add(lidMesh);
  registerMesh('top-lid', lidMesh);
  registerAnchor('top-lid', lidMesh, -0.62, 0.47, 0.32);

  // --------------------------------------------------------------------------
  // 8. ELONGATED OVAL CONTROL & ACOUSTIC ISLAND (ExtrudeGeometry + Bump)
  // --------------------------------------------------------------------------
  const ovW = 0.215;
  const ovLen = 0.21;
  const islandShape = new THREE.Shape();
  islandShape.absarc(0, ovLen, ovW, 0, Math.PI, false);
  islandShape.absarc(0, -ovLen, ovW, Math.PI, Math.PI * 2, false);
  islandShape.closePath();

  const islandGeo = trackGeo(
    new THREE.ExtrudeGeometry(islandShape, {
      depth: 0.032,
      bevelEnabled: true,
      bevelThickness: 0.005,
      bevelSize: 0.005,
      bevelSegments: 4,
      curveSegments: 32,
    })
  );
  islandGeo.rotateX(Math.PI / 2);
  {
    const pos = islandGeo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    const totalHalfLen = ovLen + ovW;
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) / (ovW * 2) + 0.5;
      uvs[i * 2 + 1] = 1 - (pos.getZ(i) / (totalHalfLen * 2) + 0.5);
    }
    islandGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  }

  const islandMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: currentTextures.islandTex,
      bumpMap: currentTextures.islandBumpTex,
      bumpScale: 0.004,
      roughness: 0.44,
      metalness: 0.32,
    })
  );
  const islandMesh = new THREE.Mesh(islandGeo, islandMat);
  islandMesh.position.set(0, 0.483, -0.32);
  islandMesh.rotation.x = 0.022;
  islandMesh.receiveShadow = true;
  root.add(islandMesh);
  registerMesh('control-island', islandMesh);
  registerAnchor('control-island', islandMesh, 0, 0.02, -0.18);

  // --------------------------------------------------------------------------
  // 9. RAISED 3D LDS LiDAR TURRET ASSEMBLY (at z = -0.11)
  // --------------------------------------------------------------------------
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 0.484, -0.11);
  root.add(turretGroup);

  const collarGeo = trackGeo(new THREE.TorusGeometry(0.196, 0.0065, 12, 64));
  collarGeo.rotateX(Math.PI / 2);
  const collarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: initialFinish === 'obsidian' ? 0x64748b : 0xd0d4dc,
      roughness: 0.25,
      metalness: 0.88,
    })
  );
  const collarMesh = new THREE.Mesh(collarGeo, collarMat);
  collarMesh.position.y = 0.005;
  turretGroup.add(collarMesh);
  registerMesh('lidar-turret', collarMesh);

  const turretGlassMat = trackMat(dockGlassMat.clone());
  const drumGeo = trackGeo(new THREE.CylinderGeometry(0.184, 0.19, 0.104, 64));
  const drumMesh = new THREE.Mesh(drumGeo, turretGlassMat);
  drumMesh.position.y = 0.053;
  drumMesh.castShadow = true;
  drumMesh.receiveShadow = true;
  turretGroup.add(drumMesh);
  registerMesh('lidar-turret', drumMesh);

  const capPts = [
    new THREE.Vector2(0.178, 0.10),
    new THREE.Vector2(0.193, 0.103),
    new THREE.Vector2(0.193, 0.114),
    new THREE.Vector2(0.174, 0.123),
    new THREE.Vector2(0.0, 0.123),
  ];
  const capGeo = trackGeo(new THREE.LatheGeometry(capPts, 64));
  applyPlanarTopUVs(capGeo, 0.193);
  const capMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: currentTextures.capTex,
      bumpMap: currentTextures.capBumpTex,
      bumpScale: 0.003,
      roughness: 0.3,
      metalness: 0.78,
      anisotropy: 0.92,
      anisotropyRotation: 0.35,
      clearcoat: 0.14,
    })
  );
  const capMesh = new THREE.Mesh(capGeo, capMat);
  capMesh.castShadow = true;
  capMesh.receiveShadow = true;
  turretGroup.add(capMesh);
  registerMesh('turret-cap', capMesh);
  registerAnchor('turret-cap', capMesh, 0, 0.125, 0);

  const lidarSpinner = new THREE.Group();
  lidarSpinner.position.y = 0.054;
  const emitterGeo = trackGeo(new THREE.SphereGeometry(0.014, 12, 12));
  const emitterMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.45 })
  );
  const emitter = new THREE.Mesh(emitterGeo, emitterMat);
  emitter.position.set(0, 0, -0.184);
  lidarSpinner.add(emitter);
  turretGroup.add(lidarSpinner);
  registerAnchor('lidar-turret', turretGroup, 0.14, 0.06, 0.08);

  // --------------------------------------------------------------------------
  // 10. FLUSH RECESSED PUSH LATCH + ARCHED MOP BRACKET + MICROFIBER PAD (+34 deg)
  // --------------------------------------------------------------------------
  const mopGroup = new THREE.Group();
  mopGroup.rotation.y = (34 * Math.PI) / 180;
  root.add(mopGroup);

  const pushPodGroup = new THREE.Group();
  mopGroup.add(pushPodGroup);

  const podHousingGeo = trackGeo(new THREE.CylinderGeometry(0.105, 0.108, 0.155, 24));
  podHousingGeo.scale(1.22, 1, 0.52);
  const podMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: initialFinish === 'obsidian' ? 0x16171b : 0x6c6e76,
      roughness: 0.52,
      metalness: 0.24,
    })
  );
  const podMesh = new THREE.Mesh(podHousingGeo, podMat);
  podMesh.position.set(0, 0.108, 0.946);
  podMesh.castShadow = true;
  pushPodGroup.add(podMesh);
  registerMesh('push-latch', podMesh);

  const pushCapGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 32));
  pushCapGeo.rotateX(Math.PI / 2);
  const pushCapSideMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.45, metalness: 0.35 })
  );
  const pushCap = new THREE.Mesh(pushCapGeo, pushCapSideMat);
  pushCap.position.set(0, 0.112, 0.994);
  pushPodGroup.add(pushCap);
  registerMesh('push-latch', pushCap);

  const pushFaceGeo = trackGeo(new THREE.CircleGeometry(0.054, 32));
  const pushCapFaceMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: currentTextures.pushTex,
      roughness: 0.44,
      metalness: 0.28,
    })
  );
  const pushFace = new THREE.Mesh(pushFaceGeo, pushCapFaceMat);
  pushFace.position.set(0, 0.112, 1.001);
  pushPodGroup.add(pushFace);
  registerMesh('push-latch', pushFace);

  const pushRingGeo = trackGeo(new THREE.TorusGeometry(0.056, 0.004, 10, 36));
  const pushRingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.38, metalness: 0.45 })
  );
  const pushRing = new THREE.Mesh(pushRingGeo, pushRingMat);
  pushRing.position.set(0, 0.112, 1.002);
  pushPodGroup.add(pushRing);
  registerMesh('push-latch', pushRing);
  registerAnchor('push-latch', pushPodGroup, 0, 0.12, 1.01);

  // Sculpted dark metallic mop arm strut & microfiber pad group (supports 12mm lift + explode)
  const mopAssembly = new THREE.Group();
  mopGroup.add(mopAssembly);

  const mopArmMat = trackMat(dockBezelMat.clone());
  const mopArmGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.026, 0.16));
  const mopArm = new THREE.Mesh(mopArmGeo, mopArmMat);
  mopArm.position.set(-0.21, 0.044, 0.81);
  mopArm.rotation.y = -0.22;
  mopAssembly.add(mopArm);
  registerMesh('mop-module', mopArm);

  const mopPadGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.23, 0.022, 48));
  const mopPadMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: currentTextures.mopTex,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const mopPad = new THREE.Mesh(mopPadGeo, mopPadMat);
  mopPad.position.set(-0.22, 0.014, 0.80);
  mopPad.castShadow = true;
  mopAssembly.add(mopPad);
  registerMesh('mop-module', mopPad);

  const mopRimMat = trackMat(pushRingMat.clone());
  const mopRimGeo = trackGeo(new THREE.TorusGeometry(0.222, 0.0035, 8, 48));
  mopRimGeo.rotateX(Math.PI / 2);
  const mopRim = new THREE.Mesh(mopRimGeo, mopRimMat);
  mopRim.position.set(-0.22, 0.025, 0.80);
  mopAssembly.add(mopRim);
  registerMesh('mop-module', mopRim);
  registerAnchor('mop-module', mopAssembly, -0.22, 0.04, 0.82);

  // --------------------------------------------------------------------------
  // 10B. INTERNAL ENGINEERING CORE (PCB + SoC, Split Battery Cells, 18,000 Pa Impeller)
  //      Visible during X-Ray optical cutaway or Exploded assembly modes
  // --------------------------------------------------------------------------
  const internalCoreGroup = new THREE.Group();
  internalCoreGroup.visible = false;
  root.add(internalCoreGroup);

  const pcbGroup = new THREE.Group();
  internalCoreGroup.add(pcbGroup);

  const pcbGeo = trackGeo(new THREE.CylinderGeometry(0.76, 0.76, 0.018, 48));
  const pcbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.42,
      metalness: 0.35,
    })
  );
  const pcbMesh = new THREE.Mesh(pcbGeo, pcbMat);
  pcbMesh.position.set(0, 0.145, 0);
  pcbGroup.add(pcbMesh);
  registerMesh('soc-mainboard', pcbMesh);

  const socGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.028, 0.24));
  const socMetalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb8c0cc,
      roughness: 0.22,
      metalness: 0.9,
      clearcoat: 0.2,
    })
  );
  const socShield = new THREE.Mesh(socGeo, socMetalMat);
  socShield.position.set(0, 0.168, -0.14);
  pcbGroup.add(socShield);
  registerMesh('soc-mainboard', socShield);

  const socCopperMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc98a5b,
      roughness: 0.26,
      metalness: 0.86,
    })
  );
  const heatPipeGeo = trackGeo(new THREE.BoxGeometry(0.036, 0.016, 0.46));
  const heatPipe = new THREE.Mesh(heatPipeGeo, socCopperMat);
  heatPipe.position.set(0.09, 0.168, 0.05);
  pcbGroup.add(heatPipe);
  registerMesh('soc-mainboard', heatPipe);
  registerAnchor('soc-mainboard', pcbGroup, 0, 0.18, -0.14);

  // Twin 5,200 mAh anodized lithium battery cells (expand symmetrically left/right)
  const batteryLeftGroup = new THREE.Group();
  const batteryRightGroup = new THREE.Group();
  internalCoreGroup.add(batteryLeftGroup);
  internalCoreGroup.add(batteryRightGroup);

  const cellGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.088, 0.42));
  const batteryCellMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.36,
      metalness: 0.55,
    })
  );
  const batteryCopperMat = trackMat(socCopperMat.clone());
  const terminalGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.02, 0.04));

  for (const bx of [-0.36, 0.36]) {
    const targetGrp = bx < 0 ? batteryLeftGroup : batteryRightGroup;
    const cell = new THREE.Mesh(cellGeo, batteryCellMat);
    cell.position.set(bx, 0.195, -0.22);
    cell.rotation.y = bx < 0 ? 0.22 : -0.22;
    targetGrp.add(cell);
    registerMesh('battery-pack', cell);

    const terminal = new THREE.Mesh(terminalGeo, batteryCopperMat);
    terminal.position.set(bx * 0.88, 0.242, -0.05);
    targetGrp.add(terminal);
    registerMesh('battery-pack', terminal);
  }
  registerAnchor('battery-pack', batteryLeftGroup, -0.36, 0.24, -0.22);

  // Rear-center 18,000 Pa brushless cyclone impeller assembly
  const impellerGroup = new THREE.Group();
  internalCoreGroup.add(impellerGroup);

  const impellerMetalMat = trackMat(socMetalMat.clone());
  const turbineBaseMat = trackMat(batteryCellMat.clone());

  const turbineHousingGeo = trackGeo(new THREE.TorusGeometry(0.23, 0.032, 16, 48));
  turbineHousingGeo.rotateX(Math.PI / 2);
  const turbineHousing = new THREE.Mesh(turbineHousingGeo, impellerMetalMat);
  turbineHousing.position.set(0, 0.23, 0.31);
  impellerGroup.add(turbineHousing);
  registerMesh('cyclone-impeller', turbineHousing);

  const turbineBaseGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.06, 36));
  const turbineBase = new THREE.Mesh(turbineBaseGeo, turbineBaseMat);
  turbineBase.position.set(0, 0.19, 0.31);
  impellerGroup.add(turbineBase);
  registerMesh('cyclone-impeller', turbineBase);

  const impellerSpinner = new THREE.Group();
  impellerSpinner.position.set(0, 0.232, 0.31);
  impellerGroup.add(impellerSpinner);

  const impellerHub = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.062, 0.075, 0.045, 24)),
    impellerMetalMat
  );
  impellerSpinner.add(impellerHub);
  registerMesh('cyclone-impeller', impellerHub);

  const bladeGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.034, 0.012));
  for (let b = 0; b < 10; b++) {
    const blade = new THREE.Mesh(bladeGeo, impellerMetalMat);
    const angle = (b / 10) * Math.PI * 2;
    blade.position.set(Math.cos(angle) * 0.12, 0, Math.sin(angle) * 0.12);
    blade.rotation.y = -angle + 0.45;
    blade.rotation.x = 0.26;
    impellerSpinner.add(blade);
    registerMesh('cyclone-impeller', blade);
  }
  registerAnchor('cyclone-impeller', impellerGroup, 0, 0.26, 0.31);

  // Optical X-Ray Fresnel Wireframe Silhouette Shell
  const xrayShellGroup = new THREE.Group();
  xrayShellGroup.visible = false;
  root.add(xrayShellGroup);

  const xrayShellMat = trackMat(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uOpacity: { value: 0 },
        uColor: { value: new THREE.Color(0x0ea5e9) },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vViewPos = mv.xyz;
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vViewPos;
        void main() {
          vec3 viewDir = normalize(-vViewPos);
          float rim = 1.0 - abs(dot(viewDir, vNormal));
          float fresnel = pow(clamp(rim, 0.0, 1.0), 2.4);
          gl_FragColor = vec4(uColor, fresnel * uOpacity);
        }
      `,
    })
  );

  const xrayOuterWall = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.015, 1.015, 0.42, 64, 1, true)),
    xrayShellMat
  );
  xrayOuterWall.position.y = 0.255;
  xrayShellGroup.add(xrayOuterWall);

  const xrayTopRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.91, 0.008, 8, 64)),
    xrayShellMat
  );
  xrayTopRing.rotation.x = Math.PI / 2;
  xrayTopRing.position.y = 0.46;
  xrayShellGroup.add(xrayTopRing);

  // --------------------------------------------------------------------------
  // 11. EXTENDING SIDE-BRUSH ARM + DENSE 3-ARM BRISTLE FANS (Front-Right, +52 deg)
  // --------------------------------------------------------------------------
  const brushMount = new THREE.Group();
  const brushMountAngle = (52 * Math.PI) / 180;
  brushMount.position.set(
    Math.sin(brushMountAngle) * 0.89,
    0.032,
    -Math.cos(brushMountAngle) * 0.89
  );
  brushMount.rotation.y = -brushMountAngle;
  root.add(brushMount);

  const armBaseGeo = trackGeo(new THREE.CylinderGeometry(0.088, 0.098, 0.044, 24));
  const armBaseMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: initialFinish === 'obsidian' ? 0x3b3d44 : 0xa0a2aa,
      roughness: 0.36,
      metalness: 0.58,
    })
  );
  const armBase = new THREE.Mesh(armBaseGeo, armBaseMat);
  armBase.position.y = 0.022;
  brushMount.add(armBase);
  registerMesh('side-brush', armBase);

  const pivotCapGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.052, 0.006, 24));
  const pivotCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: currentTextures.capTex,
      roughness: 0.3,
      metalness: 0.78,
    })
  );
  const pivotCap = new THREE.Mesh(pivotCapGeo, pivotCapMat);
  pivotCap.position.y = 0.045;
  brushMount.add(pivotCap);
  registerMesh('side-brush', pivotCap);

  const sideBrushGroup = new THREE.Group();
  sideBrushGroup.position.y = 0.006;
  sideBrushGroup.rotation.y = 0.38;
  brushMount.add(sideBrushGroup);

  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.052, 0.018, 24));
  const brushMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x141519, roughness: 0.76, metalness: 0.08 })
  );
  const hubMesh = new THREE.Mesh(hubGeo, brushMat);
  sideBrushGroup.add(hubMesh);
  registerMesh('side-brush', hubMesh);

  const stemGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.012, 0.02));
  const strandGeo = trackGeo(new THREE.CylinderGeometry(0.0036, 0.0022, 0.21, 6));
  strandGeo.rotateZ(Math.PI / 2);

  for (let i = 0; i < 3; i++) {
    const armWrapper = new THREE.Group();
    armWrapper.rotation.y = (i * Math.PI * 2) / 3;

    const stem = new THREE.Mesh(stemGeo, brushMat);
    stem.position.set(0.15, 0, 0);
    stem.castShadow = true;
    armWrapper.add(stem);
    registerMesh('side-brush', stem);

    for (let s = -4; s <= 4; s++) {
      const fanAngle = s * 0.068;
      const strand = new THREE.Mesh(strandGeo, brushMat);
      strand.rotation.y = fanAngle;
      strand.position.set(
        0.26 + Math.cos(fanAngle) * 0.1,
        -0.002,
        -Math.sin(fanAngle) * 0.1
      );
      armWrapper.add(strand);
      registerMesh('side-brush', strand);
    }

    sideBrushGroup.add(armWrapper);
  }
  registerAnchor('side-brush', brushMount, 0, 0.05, 0);

  // --------------------------------------------------------------------------
  // FINISH, FULL EXPLODED ASSEMBLY, HIGHLIGHTING, X-RAY SHELL & 12MM MOP LIFT
  // --------------------------------------------------------------------------
  let currentExplode = 0;
  let currentXRay = 0;
  let currentMopLift = 0;
  let lastXRayActive = false;

  const syncMopPosition = () => {
    mopAssembly.position.set(0, currentMopLift * 0.085 + currentExplode * 0.04, currentExplode * 0.52);
  };

  const syncInternalVisibility = () => {
    internalCoreGroup.visible = currentExplode > 0.01 || currentXRay > 0.01;
  };

  const setExplode = (progress: number) => {
    const e = THREE.MathUtils.clamp(progress, 0, 1);
    currentExplode = e;

    // 1. Radial perimeter subsystems fan outward cleanly along their mounting normals
    frontOpticsGroup.position.set(0, e * 0.22, -e * 0.54);
    louverGroup.position.set(
      Math.sin(louverAngleRad) * e * 0.42,
      e * 0.14,
      Math.cos(louverAngleRad) * e * 0.42
    );
    sideSensorGroup.position.set(
      Math.sin(sideSensorAngleRad) * e * 0.44,
      e * 0.18,
      Math.cos(sideSensorAngleRad) * e * 0.44
    );
    dockGroup.position.set(0, e * 0.16, e * 0.48);
    pushPodGroup.position.set(0, e * 0.22, e * 0.34);

    const brushRadial = 0.89 + e * 0.46;
    brushMount.position.set(
      Math.sin(brushMountAngle) * brushRadial,
      0.032 + e * 0.08,
      -Math.cos(brushMountAngle) * brushRadial
    );

    // 2. Floating bumper collar & rear shoulder rim open around the chassis
    bumperMesh.position.set(0, e * 0.34, -e * 0.22);
    rearRimMesh.position.set(0, e * 0.34, e * 0.14);
    gapChannel.position.y = 0.443 + e * 0.34;

    // 3. Internal core sub-assemblies separate vertically and laterally above the tub
    pcbGroup.position.set(0, e * 0.38, 0);
    batteryLeftGroup.position.set(-e * 0.34, e * 0.48, -e * 0.06);
    batteryRightGroup.position.set(e * 0.34, e * 0.48, -e * 0.06);
    impellerGroup.position.set(0, e * 0.54, e * 0.14);

    // 4. Upper enclosure, control deck, dToF optical drum & machined cap lift cleanly in tiers
    lidMesh.position.set(0, e * 0.58, 0);
    islandMesh.position.set(0, 0.483 + e * 0.78, -0.32 - e * 0.10);
    turretGroup.position.set(0, 0.484 + e * 0.80, -0.11);
    capMesh.position.set(0, e * 0.30, 0);

    syncMopPosition();
    syncInternalVisibility();
  };

  const setHighlightedComponent = (
    selectedId: VacuumComponentId | null,
    hoveredId: VacuumComponentId | null
  ) => {
    componentMaterials.forEach((mats, id) => {
      const isSelected = id === selectedId;
      const isHovered = id === hoveredId;
      mats.forEach((mat) => {
        if (isSelected) {
          mat.emissive.setHex(0x0284c7);
          mat.emissiveIntensity = 0.42;
        } else if (isHovered) {
          mat.emissive.setHex(0x38bdf8);
          mat.emissiveIntensity = 0.22;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      });
    });
  };

  const getComponentAnchor = (id: VacuumComponentId, out: THREE.Vector3): boolean => {
    const anchor = componentAnchors.get(id);
    if (!anchor) return false;
    anchor.getWorldPosition(out);
    return true;
  };

  const setXRay = (intensity: number) => {
    const x = THREE.MathUtils.clamp(intensity, 0, 1);
    currentXRay = x;
    const isActive = x > 0.01;

    if (isActive !== lastXRayActive) {
      lastXRayActive = isActive;
      wallMat.transparent = isActive;
      wallMat.depthWrite = !isActive;
      wallMat.needsUpdate = true;

      bumperMat.transparent = isActive;
      bumperMat.depthWrite = !isActive;
      bumperMat.needsUpdate = true;

      lidMat.transparent = isActive;
      lidMat.depthWrite = !isActive;
      lidMat.needsUpdate = true;

      islandMat.transparent = isActive;
      islandMat.needsUpdate = true;
    }

    if (isActive) {
      wallMat.opacity = 1 - x * 0.84;
      bumperMat.opacity = 1 - x * 0.80;
      lidMat.opacity = 1 - x * 0.86;
      islandMat.opacity = 1 - x * 0.56;
      xrayShellGroup.visible = true;
      xrayShellMat.uniforms.uOpacity.value = x * 0.58;
    } else {
      wallMat.opacity = 1;
      bumperMat.opacity = 1;
      lidMat.opacity = 1;
      islandMat.opacity = 1;
      xrayShellGroup.visible = false;
    }

    syncInternalVisibility();
  };

  const setMopLift = (lift01: number) => {
    currentMopLift = THREE.MathUtils.clamp(lift01, 0, 1);
    syncMopPosition();
  };

  const setFinish = (nextFinish: VacuumFinish) => {
    const nextIsObsidian = nextFinish === 'obsidian';
    const prevTextures = currentTextures;
    currentTextures = createVacuumTextures(nextFinish, maxAniso);

    lidMat.map = currentTextures.lidTex;
    lidMat.needsUpdate = true;
    wallMat.map = currentTextures.wallTex;
    wallMat.needsUpdate = true;
    islandMat.map = currentTextures.islandTex;
    islandMat.bumpMap = currentTextures.islandBumpTex;
    islandMat.needsUpdate = true;
    capMat.map = currentTextures.capTex;
    capMat.bumpMap = currentTextures.capBumpTex;
    capMat.needsUpdate = true;
    pivotCapMat.map = currentTextures.capTex;
    pivotCapMat.needsUpdate = true;

    bumperMat.color.setHex(nextIsObsidian ? 0x26282e : 0xb4b6be);
    slatMat.color.setHex(nextIsObsidian ? 0x26282e : 0x989aa2);
    collarMat.color.setHex(nextIsObsidian ? 0x64748b : 0xd0d4dc);
    podMat.color.setHex(nextIsObsidian ? 0x16171b : 0x6c6e76);
    armBaseMat.color.setHex(nextIsObsidian ? 0x3b3d44 : 0xa0a2aa);

    prevTextures.lidTex.dispose();
    prevTextures.wallTex.dispose();
    prevTextures.islandTex.dispose();
    prevTextures.islandBumpTex.dispose();
    prevTextures.capTex.dispose();
    prevTextures.capBumpTex.dispose();
    prevTextures.shadowTex.dispose();
    prevTextures.pushTex.dispose();
    prevTextures.mopTex.dispose();
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    currentTextures.lidTex.dispose();
    currentTextures.wallTex.dispose();
    currentTextures.islandTex.dispose();
    currentTextures.islandBumpTex.dispose();
    currentTextures.capTex.dispose();
    currentTextures.capBumpTex.dispose();
    currentTextures.shadowTex.dispose();
    currentTextures.pushTex.dispose();
    currentTextures.mopTex.dispose();
  };

  return {
    root,
    sideBrushGroup,
    lidarSpinner,
    impellerSpinner,
    selectableMeshes,
    setFinish,
    setExplode,
    setXRay,
    setMopLift,
    setHighlightedComponent,
    getComponentAnchor,
    dispose,
  };
}
