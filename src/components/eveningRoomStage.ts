import * as THREE from 'three';
import { DockCycleMode } from './xiaomiBaseStationModel';

export interface EveningRoomStageRig {
  group: THREE.Group;
  setEvening: (eveningBlend: number, cycle: DockCycleMode, timeSec: number) => void;
  dispose: () => void;
}

/**
 * Generates tileable architectural wide-plank smoked European oak textures
 * calibrated for realistic grain scale, matte-satin wood reflection, and crisp seams.
 */
function createSmokedOakFloorTextures(maxAniso: number) {
  const size = 1024;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#181412';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#bcbcbc';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const cols = 6;
  const plankW = size / cols;
  let seed = 42;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let col = 0; col < cols; col++) {
    const x0 = col * plankW;
    // Tile-friendly staggered joints
    const offset = ((col * 317) % 512);
    const joints = [0, offset, offset + 512, 1024];

    for (let j = 0; j < joints.length - 1; j++) {
      const yStart = joints[j];
      const yEnd = joints[j + 1];
      const plankLen = yEnd - yStart;
      if (plankLen < 4) continue;

      const toneShift = (rand() - 0.5) * 10;
      const baseR = Math.round(33 + toneShift);
      const baseG = Math.round(28 + toneShift * 0.85);
      const baseB = Math.round(25 + toneShift * 0.72);

      cCtx.fillStyle = `rgb(${baseR}, ${baseG}, ${baseB})`;
      cCtx.fillRect(x0 + 1.5, yStart + 1.5, plankW - 3, plankLen - 3);

      // Satin-matte oak roughness (0.72 - 0.85 mapped into gray 184 - 216)
      const roughVal = Math.round(184 + rand() * 32);
      rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
      rCtx.fillRect(x0 + 1.5, yStart + 1.5, plankW - 3, plankLen - 3);

      bCtx.fillStyle = '#8e8e8e';
      bCtx.fillRect(x0 + 1.5, yStart + 1.5, plankW - 3, plankLen - 3);

      // Fine organic wood cathedral & longitudinal grain fibers
      for (let g = 0; g < 26; g++) {
        const gx = x0 + 4 + rand() * (plankW - 8);
        const grainAlpha = 0.06 + rand() * 0.11;
        cCtx.strokeStyle =
          rand() > 0.45
            ? `rgba(10, 8, 7, ${grainAlpha})`
            : `rgba(62, 52, 44, ${grainAlpha * 0.7})`;
        cCtx.lineWidth = 0.7 + rand() * 1.2;
        cCtx.beginPath();
        cCtx.moveTo(gx, yStart + 2);
        cCtx.bezierCurveTo(
          gx + (rand() - 0.5) * 4,
          yStart + plankLen * 0.35,
          gx + (rand() - 0.5) * 4,
          yStart + plankLen * 0.65,
          gx,
          yEnd - 2
        );
        cCtx.stroke();

        const rStreak = Math.round(172 + rand() * 44);
        rCtx.strokeStyle = `rgba(${rStreak},${rStreak},${rStreak},0.42)`;
        rCtx.lineWidth = 1.1;
        rCtx.stroke();

        const bStreak = rand() > 0.5 ? 120 : 158;
        bCtx.strokeStyle = `rgba(${bStreak},${bStreak},${bStreak},0.32)`;
        bCtx.lineWidth = 0.9;
        bCtx.stroke();
      }

      // Crisp micro-chamfer shadow seam between boards
      cCtx.strokeStyle = 'rgba(7, 6, 7, 0.88)';
      cCtx.lineWidth = 2.5;
      cCtx.strokeRect(x0 + 1, yStart + 1, plankW - 2, plankLen - 2);

      bCtx.strokeStyle = '#383838';
      bCtx.lineWidth = 2.5;
      bCtx.strokeRect(x0 + 1, yStart + 1, plankW - 2, plankLen - 2);
    }
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.repeat.set(3.2, 3.2);
  colorTex.anisotropy = maxAniso;

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.wrapS = THREE.RepeatWrapping;
  roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.repeat.set(3.2, 3.2);
  roughTex.anisotropy = maxAniso;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(3.2, 3.2);
  bumpTex.anisotropy = maxAniso;

  // Wide perimeter fade mask only on the far 18m floor boundaries so fog does the main falloff
  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = 512;
  alphaCanvas.height = 512;
  const aCtx = alphaCanvas.getContext('2d')!;
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, 512, 512);
  const aGrad = aCtx.createRadialGradient(256, 256, 150, 256, 256, 252);
  aGrad.addColorStop(0, '#ffffff');
  aGrad.addColorStop(0.65, '#f2f2f2');
  aGrad.addColorStop(0.88, '#787878');
  aGrad.addColorStop(1, '#000000');
  aCtx.fillStyle = aGrad;
  aCtx.fillRect(0, 0, 512, 512);

  const alphaTex = new THREE.CanvasTexture(alphaCanvas);

  return { colorTex, roughTex, bumpTex, alphaTex };
}

/**
 * Generates Venetian matte mineral plaster wall textures with architectural panel joints
 */
function createPlasterWallTextures(
  maxAniso: number,
  panelColumns: number,
  fadeLeft: boolean,
  fadeRight: boolean
) {
  const size = 1024;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#242227';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 109;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Mineral trowel clouding
  for (let i = 0; i < 180; i++) {
    const cx = rand() * size;
    const cy = rand() * size;
    const r = 45 + rand() * 140;
    const tone = rand() > 0.5 ? 'rgba(54, 50, 58, 0.065)' : 'rgba(16, 15, 19, 0.075)';
    const grad = cCtx.createRadialGradient(cx, cy, 4, cx, cy, r);
    grad.addColorStop(0, tone);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    cCtx.fillStyle = grad;
    cCtx.fillRect(cx - r, cy - r, r * 2, r * 2);

    const bShade = rand() > 0.5 ? 'rgba(154,154,154,0.07)' : 'rgba(104,104,104,0.07)';
    const bGrad = bCtx.createRadialGradient(cx, cy, 4, cx, cy, r);
    bGrad.addColorStop(0, bShade);
    bGrad.addColorStop(1, 'rgba(128,128,128,0)');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(cx - r, cy - r, r * 2, r * 2);
  }

  // Subtle architectural plaster reveal joints
  cCtx.strokeStyle = 'rgba(10, 10, 13, 0.24)';
  cCtx.lineWidth = 1.5;
  bCtx.strokeStyle = '#565656';
  bCtx.lineWidth = 1.5;
  for (let i = 1; i < panelColumns; i++) {
    const x = (size / panelColumns) * i;
    cCtx.beginPath();
    cCtx.moveTo(x, 0);
    cCtx.lineTo(x, size);
    cCtx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(x, 0);
    bCtx.lineTo(x, size);
    bCtx.stroke();
  }
  // Horizontal shadow-gap architectural datum reveal at y ~ 2.9m
  const hY = size * 0.42;
  cCtx.beginPath();
  cCtx.moveTo(0, hY);
  cCtx.lineTo(size, hY);
  cCtx.stroke();
  bCtx.beginPath();
  bCtx.moveTo(0, hY);
  bCtx.lineTo(size, hY);
  bCtx.stroke();

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = 256;
  alphaCanvas.height = 256;
  const aCtx = alphaCanvas.getContext('2d')!;
  aCtx.fillStyle = '#ffffff';
  aCtx.fillRect(0, 0, 256, 256);

  // Soft overhead ceiling dissolve
  const topFade = aCtx.createLinearGradient(0, 0, 0, 100);
  topFade.addColorStop(0, 'rgba(0,0,0,1)');
  topFade.addColorStop(0.55, 'rgba(0,0,0,0.3)');
  topFade.addColorStop(1, 'rgba(0,0,0,0)');
  aCtx.fillStyle = topFade;
  aCtx.fillRect(0, 0, 256, 100);

  if (fadeLeft) {
    const lFade = aCtx.createLinearGradient(0, 0, 74, 0);
    lFade.addColorStop(0, 'rgba(0,0,0,1)');
    lFade.addColorStop(0.55, 'rgba(0,0,0,0.35)');
    lFade.addColorStop(1, 'rgba(0,0,0,0)');
    aCtx.fillStyle = lFade;
    aCtx.fillRect(0, 0, 74, 256);
  }
  if (fadeRight) {
    const rFade = aCtx.createLinearGradient(182, 0, 256, 0);
    rFade.addColorStop(0, 'rgba(0,0,0,0)');
    rFade.addColorStop(0.45, 'rgba(0,0,0,0.35)');
    rFade.addColorStop(1, 'rgba(0,0,0,1)');
    aCtx.fillStyle = rFade;
    aCtx.fillRect(182, 0, 74, 256);
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.anisotropy = maxAniso;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.anisotropy = maxAniso;

  const alphaTex = new THREE.CanvasTexture(alphaCanvas);

  return { colorTex, bumpTex, alphaTex };
}

/**
 * Generates a fine woven bouclé wool rug texture for residential architectural warmth
 */
function createWovenRugTextures(maxAniso: number) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.fillStyle = '#2f2c29';
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  let seed = 77;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let y = 0; y < size; y += 3) {
    for (let x = 0; x < size; x += 4) {
      const v = Math.round(42 + rand() * 18);
      cCtx.fillStyle = `rgb(${v + 4}, ${v + 1}, ${v - 2})`;
      cCtx.fillRect(x, y, 3, 2);

      const bv = Math.round(108 + rand() * 54);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x, y, 3, 2);
    }
  }

  const colorTex = new THREE.CanvasTexture(colorCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.repeat.set(3, 3);
  colorTex.anisotropy = maxAniso;

  const bumpTex = new THREE.CanvasTexture(bumpCanvas);
  bumpTex.wrapS = THREE.RepeatWrapping;
  bumpTex.wrapT = THREE.RepeatWrapping;
  bumpTex.repeat.set(3, 3);
  bumpTex.anisotropy = maxAniso;

  return { colorTex, bumpTex };
}

/**
 * Creates a soft dark ambient occlusion strip gradient for floor-wall & tower-wall creases
 */
function createCreaseAoTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(4, 4, 6, 0.72)');
  grad.addColorStop(0.35, 'rgba(4, 4, 6, 0.28)');
  grad.addColorStop(1, 'rgba(4, 4, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function createEveningRoomStage(maxAniso = 4): EveningRoomStageRig {
  const group = new THREE.Group();
  group.visible = false;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // --------------------------------------------------------------------------
  // 1. EXPANSIVE SMOKED EUROPEAN OAK FLOOR (16.5m x 14.5m — seamless into fog)
  // --------------------------------------------------------------------------
  const floorTex = createSmokedOakFloorTextures(maxAniso);
  trackTex(floorTex.colorTex);
  trackTex(floorTex.roughTex);
  trackTex(floorTex.bumpTex);
  trackTex(floorTex.alphaTex);

  const floorGeo = trackGeo(new THREE.PlaneGeometry(16.5, 14.5));
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: floorTex.colorTex,
      roughnessMap: floorTex.roughTex,
      bumpMap: floorTex.bumpTex,
      bumpScale: 0.012,
      alphaMap: floorTex.alphaTex,
      transparent: true,
      opacity: 0,
      roughness: 0.78,
      metalness: 0.02,
      specularIntensity: 0.34,
    })
  );
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.set(0.0, 0.0004, 1.8);
  floorMesh.receiveShadow = true;
  group.add(floorMesh);

  // --------------------------------------------------------------------------
  // 2. LARGE-SCALE VENETIAN MATTE PLASTER WALLS (Interior Room Corner)
  //    Back wall z = -1.08 (6cm behind Base Station), Right wall x = +2.42
  // --------------------------------------------------------------------------
  const backWallTex = createPlasterWallTextures(maxAniso, 6, true, false);
  trackTex(backWallTex.colorTex);
  trackTex(backWallTex.bumpTex);
  trackTex(backWallTex.alphaTex);

  const backWallW = 12.2;
  const wallH = 6.2;
  const backWallGeo = trackGeo(new THREE.PlaneGeometry(backWallW, wallH));
  const backWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: backWallTex.colorTex,
      bumpMap: backWallTex.bumpTex,
      bumpScale: 0.01,
      alphaMap: backWallTex.alphaTex,
      transparent: true,
      opacity: 0,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const backWall = new THREE.Mesh(backWallGeo, backWallMat);
  // Spans x = -9.78 .. +2.42 cleanly along back wall
  backWall.position.set(2.42 - backWallW / 2, wallH / 2, -1.08);
  backWall.receiveShadow = true;
  group.add(backWall);

  const rightWallTex = createPlasterWallTextures(maxAniso, 4, false, true);
  trackTex(rightWallTex.colorTex);
  trackTex(rightWallTex.bumpTex);
  trackTex(rightWallTex.alphaTex);

  const rightWallD = 8.4;
  const rightWallGeo = trackGeo(new THREE.PlaneGeometry(rightWallD, wallH));
  const rightWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rightWallTex.colorTex,
      bumpMap: rightWallTex.bumpTex,
      bumpScale: 0.01,
      alphaMap: rightWallTex.alphaTex,
      transparent: true,
      opacity: 0,
      roughness: 0.9,
      metalness: 0.03,
    })
  );
  const rightWall = new THREE.Mesh(rightWallGeo, rightWallMat);
  rightWall.rotation.y = -Math.PI / 2;
  // Spans z = -1.08 .. +7.32 at x = +2.42
  rightWall.position.set(2.42, wallH / 2, -1.08 + rightWallD / 2);
  rightWall.receiveShadow = true;
  group.add(rightWall);

  // Dark anodized bronze-charcoal architectural trim, baseboards & shadow-gap corner reveal
  const cornerTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x151417,
      roughness: 0.44,
      metalness: 0.55,
      transparent: true,
      opacity: 0,
    })
  );
  const cornerTrimGeo = trackGeo(new THREE.BoxGeometry(0.024, 5.4, 0.024));
  const cornerTrim = new THREE.Mesh(cornerTrimGeo, cornerTrimMat);
  cornerTrim.position.set(2.415, 2.7, -1.075);
  group.add(cornerTrim);

  // Architectural recessed baseboard skirting along back & right wall
  const skirtingBackGeo = trackGeo(new THREE.BoxGeometry(11.4, 0.13, 0.03));
  const skirtingBack = new THREE.Mesh(skirtingBackGeo, cornerTrimMat);
  skirtingBack.position.set(2.42 - 11.4 / 2, 0.065, -1.065);
  skirtingBack.receiveShadow = true;
  group.add(skirtingBack);

  const skirtingRightGeo = trackGeo(new THREE.BoxGeometry(0.03, 0.13, 7.6));
  const skirtingRight = new THREE.Mesh(skirtingRightGeo, cornerTrimMat);
  skirtingRight.position.set(2.405, 0.065, -1.08 + 7.6 / 2);
  skirtingRight.receiveShadow = true;
  group.add(skirtingRight);

  // Soft floor-wall & corner ambient occlusion contact strips (anchors walls physically to oak floor)
  const aoTex = createCreaseAoTexture();
  trackTex(aoTex);
  const aoMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: aoTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    })
  );
  const aoBackGeo = trackGeo(new THREE.PlaneGeometry(11.4, 0.42));
  aoBackGeo.rotateX(-Math.PI / 2);
  const aoBack = new THREE.Mesh(aoBackGeo, aoMat);
  aoBack.position.set(2.42 - 11.4 / 2, 0.0018, -0.84);
  group.add(aoBack);

  const aoRightGeo = trackGeo(new THREE.PlaneGeometry(7.6, 0.42));
  aoRightGeo.rotateX(-Math.PI / 2);
  aoRightGeo.rotateY(-Math.PI / 2);
  const aoRight = new THREE.Mesh(aoRightGeo, aoMat);
  aoRight.position.set(2.19, 0.0018, -1.08 + 7.6 / 2);
  group.add(aoRight);

  // Subtle recessed warm indirect LED wall-wash cove behind Base Station baseboard
  const coveGlowMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffb86c,
      transparent: true,
      opacity: 0,
    })
  );
  const coveBackGeo = trackGeo(new THREE.BoxGeometry(4.2, 0.009, 0.008));
  const coveBack = new THREE.Mesh(coveBackGeo, coveGlowMat);
  coveBack.position.set(-0.35, 0.136, -1.072);
  group.add(coveBack);

  // --------------------------------------------------------------------------
  // 3. WOVEN WOOL-BOUCLE AREA RUG CORNER (Offset front-right on oak floor)
  //    Tucked well clear of Base Station ramp & robot path for interior realism
  // --------------------------------------------------------------------------
  const rugTex = createWovenRugTextures(maxAniso);
  trackTex(rugTex.colorTex);
  trackTex(rugTex.bumpTex);
  const rugMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rugTex.colorTex,
      bumpMap: rugTex.bumpTex,
      bumpScale: 0.018,
      roughness: 0.94,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
    })
  );
  const rugGeo = trackGeo(new THREE.BoxGeometry(2.65, 0.014, 3.1));
  const rugMesh = new THREE.Mesh(rugGeo, rugMat);
  rugMesh.position.set(2.65, 0.008, 2.35);
  rugMesh.receiveShadow = true;
  group.add(rugMesh);

  // --------------------------------------------------------------------------
  // 4. ARCHITECTURAL ATELIER FLOOR LAMP (Composite Multi-Part Prop on Left)
  //    Honed basalt plinth base, dark-bronze stem, brass collar, angled shade + warm diffuser
  // --------------------------------------------------------------------------
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b1a1e,
      roughness: 0.72,
      metalness: 0.08,
      transparent: true,
      opacity: 0,
    })
  );
  const brassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb69567,
      roughness: 0.28,
      metalness: 0.88,
      transparent: true,
      opacity: 0,
    })
  );

  const lampX = -2.28;
  const lampZ = -0.58;

  // Heavy turned basalt stone cylinder base
  const basePts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.22, 0.0),
    new THREE.Vector2(0.22, 0.055),
    new THREE.Vector2(0.18, 0.072),
    new THREE.Vector2(0.036, 0.08),
    new THREE.Vector2(0.0, 0.08),
  ];
  const lampBaseGeo = trackGeo(new THREE.LatheGeometry(basePts, 32));
  const lampBase = new THREE.Mesh(lampBaseGeo, stoneMat);
  lampBase.position.set(lampX, 0.001, lampZ);
  lampBase.castShadow = true;
  lampBase.receiveShadow = true;
  group.add(lampBase);

  // Slender brushed bronze vertical stem
  const stemGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 2.48, 16));
  const stemMesh = new THREE.Mesh(stemGeo, cornerTrimMat);
  stemMesh.position.set(lampX, 1.24, lampZ);
  stemMesh.castShadow = true;
  group.add(stemMesh);

  // Precision brass joint collar below shade
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.08, 16));
  const collarMesh = new THREE.Mesh(collarGeo, brassMat);
  collarMesh.position.set(lampX, 2.42, lampZ);
  group.add(collarMesh);

  // Short horizontal arm reaching subtly right/forward
  const armGeo = trackGeo(new THREE.CylinderGeometry(0.016, 0.016, 0.28, 12));
  armGeo.rotateZ(Math.PI / 2);
  const armMesh = new THREE.Mesh(armGeo, brassMat);
  armMesh.position.set(lampX + 0.13, 2.46, lampZ);
  armMesh.castShadow = true;
  group.add(armMesh);

  // Spun architectural matte charcoal conical shade facing gently down & right
  const shadeGroup = new THREE.Group();
  shadeGroup.position.set(lampX + 0.28, 2.42, lampZ + 0.04);
  shadeGroup.rotation.z = 0.24;
  group.add(shadeGroup);

  const shadePts = [
    new THREE.Vector2(0.04, 0.16),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.24, 0.0),
    new THREE.Vector2(0.225, -0.01),
    new THREE.Vector2(0.095, 0.12),
    new THREE.Vector2(0.04, 0.135),
  ];
  const shadeGeo = trackGeo(new THREE.LatheGeometry(shadePts, 32));
  const shadeMesh = new THREE.Mesh(shadeGeo, cornerTrimMat);
  shadeMesh.castShadow = true;
  shadeGroup.add(shadeMesh);

  // Warm frosted alabaster inner bulb diffuser inside the spun shade
  const diffuserMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffd7a1,
      transparent: true,
      opacity: 0,
    })
  );
  const diffuserGeo = trackGeo(new THREE.SphereGeometry(0.09, 20, 14));
  const diffuserMesh = new THREE.Mesh(diffuserGeo, diffuserMat);
  diffuserMesh.position.set(0, 0.04, 0);
  shadeGroup.add(diffuserMesh);

  const _coveIdle = new THREE.Color(0xffb86c);
  const _coveEmpty = new THREE.Color(0x5ec6f2);
  const _coveWash = new THREE.Color(0xfb923c);

  const setEvening = (eveningBlend: number, cycle: DockCycleMode, timeSec: number) => {
    const e = THREE.MathUtils.clamp(eveningBlend, 0, 1);
    group.visible = e > 0.01;
    if (!group.visible) return;

    floorMat.opacity = e;
    backWallMat.opacity = e;
    rightWallMat.opacity = e;
    cornerTrimMat.opacity = e;
    stoneMat.opacity = e;
    brassMat.opacity = e;
    rugMat.opacity = e;
    aoMat.opacity = e * 0.85;

    const breath = 0.94 + 0.06 * Math.sin(timeSec * 1.4);
    diffuserMat.opacity = e * 0.96 * breath;

    const targetCove =
      cycle === 'empty' ? _coveEmpty : cycle === 'wash' ? _coveWash : _coveIdle;
    coveGlowMat.color.lerp(targetCove, 0.08);
    coveGlowMat.opacity = e * 0.34;
  };

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    group,
    setEvening,
    dispose,
  };
}
