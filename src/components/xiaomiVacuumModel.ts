import * as THREE from 'three';

export type VacuumFinish = 'obsidian' | 'titanium';

export interface XiaomiVacuumRig {
  root: THREE.Group;
  sideBrushGroup: THREE.Group;
  lidarSpinner: THREE.Group;
  setFinish: (finish: VacuumFinish) => void;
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

  // --------------------------------------------------------------------------
  // 3. FLOATING FRONT SHOCK BUMPER SHELL (84 deg .. 276 deg, stepped out r = 1.01)
  //    Creates the genuine physical 3D step & shadow seam next to the louvers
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
  const louverGroup = new THREE.Group();
  louverGroup.rotation.y = (64 * Math.PI) / 180;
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
  }

  // --------------------------------------------------------------------------
  // 5. PHYSICAL 3D REAR CHARGING CONTACTS & GLOSSY DOCK WINDOW (0 deg, +Z)
  // --------------------------------------------------------------------------
  const dockGroup = new THREE.Group();
  root.add(dockGroup);

  // Two brushed warm-titanium 3D beveled charging contact plates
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
  }

  // Central dark glossy dock IR window + lower latch ledge
  const irGlassGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.088, 0.014));
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x050608,
      roughness: 0.06,
      metalness: 0.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    })
  );
  const irGlass = new THREE.Mesh(irGlassGeo, glassMat);
  irGlass.position.set(0, 0.315, 0.989);
  dockGroup.add(irGlass);

  const chuteBezelGeo = trackGeo(new THREE.BoxGeometry(0.155, 0.014, 0.024));
  const chuteBezelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x16171b, roughness: 0.5, metalness: 0.3 })
  );
  const chuteBezel = new THREE.Mesh(chuteBezelGeo, chuteBezelMat);
  chuteBezel.position.set(0, 0.258, 0.986);
  dockGroup.add(chuteBezel);

  // --------------------------------------------------------------------------
  // 6. PHYSICAL 3D SIDE WALL-SENSOR GLASS WINDOW (+106 deg) & FRONT ToF OPTICS (180 deg)
  // --------------------------------------------------------------------------
  const sideSensorGroup = new THREE.Group();
  sideSensorGroup.rotation.y = (106 * Math.PI) / 180;
  root.add(sideSensorGroup);

  const sidePocketGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.21, 0.022));
  const sidePocket = new THREE.Mesh(sidePocketGeo, chuteBezelMat);
  sidePocket.position.set(0, 0.24, 1.004);
  sideSensorGroup.add(sidePocket);

  const sideLensGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.17, 0.012));
  const sideLens = new THREE.Mesh(sideLensGeo, glassMat);
  sideLens.position.set(0, 0.24, 1.011);
  sideSensorGroup.add(sideLens);

  // Front 3D ToF visor curved glossy centerpiece & vertical LED strips (180 deg)
  const frontOpticsGroup = new THREE.Group();
  frontOpticsGroup.rotation.y = Math.PI;
  root.add(frontOpticsGroup);

  const frontVisorGeo = trackGeo(
    new THREE.CylinderGeometry(1.014, 1.014, 0.2, 24, 1, true, -0.21, 0.42)
  );
  const frontVisor = new THREE.Mesh(frontVisorGeo, glassMat);
  frontVisor.position.set(0, 0.245, 0);
  frontOpticsGroup.add(frontVisor);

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
  }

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

  // --------------------------------------------------------------------------
  // 9. RAISED 3D LDS LiDAR TURRET ASSEMBLY (at z = -0.11)
  // --------------------------------------------------------------------------
  const turretGroup = new THREE.Group();
  turretGroup.position.set(0, 0.484, -0.11);
  root.add(turretGroup);

  // Subtle recessed cool-titanium well collar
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

  // Smoked optical glass cylinder drum
  const drumGeo = trackGeo(new THREE.CylinderGeometry(0.184, 0.19, 0.104, 64));
  const drumMesh = new THREE.Mesh(drumGeo, glassMat);
  drumMesh.position.y = 0.053;
  drumMesh.castShadow = true;
  drumMesh.receiveShadow = true;
  turretGroup.add(drumMesh);

  // Machined gunmetal brushed-steel LiDAR top cap with anisotropy & concentric bump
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

  // Internal optical lens glint inside glass drum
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

  // --------------------------------------------------------------------------
  // 10. FLUSH RECESSED MOP POD + ARCHED SKIRT BRACKET + MICROFIBER PAD (+34 deg)
  // --------------------------------------------------------------------------
  const mopGroup = new THREE.Group();
  mopGroup.rotation.y = (34 * Math.PI) / 180;
  root.add(mopGroup);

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
  mopGroup.add(podMesh);

  const pushCapGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.012, 32));
  pushCapGeo.rotateX(Math.PI / 2);
  const pushCapSideMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x18191d, roughness: 0.45, metalness: 0.35 })
  );
  const pushCap = new THREE.Mesh(pushCapGeo, pushCapSideMat);
  pushCap.position.set(0, 0.112, 0.994);
  mopGroup.add(pushCap);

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
  mopGroup.add(pushFace);

  const pushRingGeo = trackGeo(new THREE.TorusGeometry(0.056, 0.004, 10, 36));
  const pushRingMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.38, metalness: 0.45 })
  );
  const pushRing = new THREE.Mesh(pushRingGeo, pushRingMat);
  pushRing.position.set(0, 0.112, 1.002);
  mopGroup.add(pushRing);

  // Sculpted dark metallic mop arm strut visible above mop disc under arch
  const mopArmGeo = trackGeo(new THREE.BoxGeometry(0.26, 0.026, 0.16));
  const mopArm = new THREE.Mesh(mopArmGeo, chuteBezelMat);
  mopArm.position.set(-0.21, 0.044, 0.81);
  mopArm.rotation.y = -0.22;
  mopGroup.add(mopArm);

  // Charcoal microfiber mop pad tucked cleanly under rear-right arch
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
  mopGroup.add(mopPad);

  const mopRimGeo = trackGeo(new THREE.TorusGeometry(0.222, 0.0035, 8, 48));
  mopRimGeo.rotateX(Math.PI / 2);
  const mopRim = new THREE.Mesh(mopRimGeo, pushRingMat);
  mopRim.position.set(-0.22, 0.025, 0.80);
  mopGroup.add(mopRim);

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
    }

    sideBrushGroup.add(armWrapper);
  }

  // --------------------------------------------------------------------------
  // FINISH SWITCHER & RESOURCE CLEANUP
  // --------------------------------------------------------------------------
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
    setFinish,
    dispose,
  };
}
