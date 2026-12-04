import * as THREE from 'three';

export interface SpatialLidarRig {
  group: THREE.Group;
  update: (params: {
    turretX: number;
    turretZ: number;
    scanAngleRad: number;
    robotYawRad: number;
    intensity: number;
    tofIntensity: number;
    timeSec: number;
  }) => void;
  dispose: () => void;
}

/**
 * Custom GLSL volumetric LiDAR floor scan wedge + millimeter point-cloud room
 * reconstruction + front 3D ToF depth cone.
 */
export function createSpatialLidarRig(): SpatialLidarRig {
  const group = new THREE.Group();

  // 1. Floor Radial LiDAR Sweep Shader Disc (y = 0.007)
  const scanGeo = new THREE.PlaneGeometry(18, 18, 1, 1);
  scanGeo.rotateX(-Math.PI / 2);

  const scanMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTurretPos: { value: new THREE.Vector2(0, 0) },
      uScanAngle: { value: 0 },
      uRobotYaw: { value: 0 },
      uIntensity: { value: 0 },
      uTofIntensity: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec2 uTurretPos;
      uniform float uScanAngle;
      uniform float uRobotYaw;
      uniform float uIntensity;
      uniform float uTofIntensity;
      uniform float uTime;
      varying vec3 vWorldPos;

      #define PI 3.14159265359
      #define TWO_PI 6.28318530718

      float angleDiff(float a, float b) {
        float d = mod(a - b + PI, TWO_PI) - PI;
        return d < -PI ? d + TWO_PI : d;
      }

      void main() {
        vec2 rel = vWorldPos.xz - uTurretPos;
        float dist = length(rel);
        float maxRadius = 6.2;

        // Soft edge fade
        float radialFade = (1.0 - smoothstep(3.4, maxRadius, dist)) * smoothstep(0.95, 1.18, dist);

        // Rotating 360 dToF LiDAR laser sweep wedge
        float ang = atan(rel.x, -rel.y);
        float trail = mod(uScanAngle - ang + TWO_PI, TWO_PI);
        float sweepBeam = exp(-trail * 3.8) * step(0.0, trail);
        float crispLine = smoothstep(0.032, 0.0, min(trail, TWO_PI - trail));

        // Concentric millimeter metrology range rings (1m / 2m / 3m / 4m)
        float ringPattern = abs(fract(dist * 1.15 - uTime * 0.15) - 0.5);
        float rings = smoothstep(0.022, 0.004, ringPattern) * (0.28 + 0.72 * sweepBeam);

        // Subtle architectural Cartesian floor micro-grid revealed under the laser sweep
        vec2 gridCell = abs(fract(vWorldPos.xz * 2.0 - 0.5) - 0.5) / fwidth(vWorldPos.xz * 2.0);
        float gridLine = 1.0 - min(min(gridCell.x, gridCell.y), 1.0);
        float revealedGrid = gridLine * (0.14 + 0.86 * sweepBeam);

        // Front 3D Time-of-Flight depth fan ahead of visor (-Z local rotated by uRobotYaw)
        float forwardAng = uRobotYaw + PI;
        float frontDelta = abs(angleDiff(ang, forwardAng));
        float tofCone = (1.0 - smoothstep(0.28, 0.52, frontDelta))
          * (1.0 - smoothstep(2.1, 3.6, dist))
          * smoothstep(0.95, 1.18, dist);
        float tofPulse = 0.55 + 0.45 * sin(dist * 12.0 - uTime * 9.0);

        vec3 coolCyan = vec3(0.03, 0.58, 0.72);
        vec3 crispInk = vec3(0.07, 0.08, 0.11);

        float lidarAlpha = uIntensity * radialFade * (
          sweepBeam * 0.18 +
          crispLine * 0.52 +
          rings * 0.34 +
          revealedGrid * 0.20
        );

        float tofAlpha = uTofIntensity * (tofCone * (0.14 + 0.14 * tofPulse));

        vec3 col = mix(crispInk, coolCyan, clamp(crispLine * 0.85 + sweepBeam * 0.7 + tofCone * 0.9, 0.0, 1.0));
        float totalAlpha = clamp(lidarAlpha + tofAlpha, 0.0, 0.65);

        if (totalAlpha < 0.004) discard;
        gl_FragColor = vec4(col, totalAlpha);
      }
    `,
  });

  const scanPlane = new THREE.Mesh(scanGeo, scanMat);
  scanPlane.position.y = 0.007;
  scanPlane.frustumCulled = false;
  group.add(scanPlane);

  // 2. Architectural Room Point-Cloud Echoes (illuminated dynamically by rotating laser)
  const ptsPositions: number[] = [];
  const ptsTypes: number[] = [];

  const pushSegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    heightMax: number,
    steps: number,
    layers: number
  ) => {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = x1 + (x2 - x1) * t;
      const z = z1 + (z2 - z1) * t;
      for (let l = 0; l < layers; l++) {
        const y = 0.04 + (l / Math.max(1, layers - 1)) * heightMax;
        ptsPositions.push(x + (Math.random() - 0.5) * 0.015, y, z + (Math.random() - 0.5) * 0.015);
        ptsTypes.push(l === 0 ? 1.0 : 0.65);
      }
    }
  };

  // Perimeter architectural room contour & sofa plinths around hero robot
  pushSegment(-4.8, -3.2, 4.8, -3.2, 0.45, 76, 4);
  pushSegment(-4.8, -3.2, -4.8, 3.0, 0.45, 52, 4);
  pushSegment(4.8, -3.2, 4.8, 3.0, 0.45, 52, 4);
  // Subtle sofa footprint echo on right-rear quadrant
  pushSegment(2.1, -1.9, 4.0, -1.9, 0.28, 22, 3);
  pushSegment(2.1, -1.9, 2.1, -0.7, 0.28, 16, 3);
  // Subtle architectural coffee table plinth on left quadrant
  pushSegment(-3.4, -0.6, -2.0, -0.6, 0.22, 18, 3);
  pushSegment(-3.4, -0.6, -3.4, 0.7, 0.22, 16, 3);
  pushSegment(-3.4, 0.7, -2.0, 0.7, 0.22, 18, 3);
  pushSegment(-2.0, -0.6, -2.0, 0.7, 0.22, 16, 3);

  const cloudGeo = new THREE.BufferGeometry();
  cloudGeo.setAttribute('position', new THREE.Float32BufferAttribute(ptsPositions, 3));
  cloudGeo.setAttribute('aWeight', new THREE.Float32BufferAttribute(ptsTypes, 1));

  const cloudMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTurretPos: { value: new THREE.Vector2(0, 0) },
      uScanAngle: { value: 0 },
      uIntensity: { value: 0 },
    },
    vertexShader: `
      attribute float aWeight;
      uniform vec2 uTurretPos;
      uniform float uScanAngle;
      uniform float uIntensity;
      varying float vAlpha;
      varying float vHit;

      #define PI 3.14159265359
      #define TWO_PI 6.28318530718

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec2 rel = worldPos.xz - uTurretPos;
        float ang = atan(rel.x, -rel.y);
        float trail = mod(uScanAngle - ang + TWO_PI, TWO_PI);
        float beamFlash = exp(-trail * 2.4);

        vHit = beamFlash;
        vAlpha = uIntensity * aWeight * (0.12 + 0.88 * beamFlash);

        vec4 mvPos = viewMatrix * worldPos;
        gl_PointSize = clamp((18.0 + 14.0 * beamFlash) / max(1.0, -mvPos.z), 2.0, 5.5);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      varying float vAlpha;
      varying float vHit;
      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float r = length(d);
        if (r > 0.5) discard;
        float soft = smoothstep(0.5, 0.15, r);
        vec3 baseCol = vec3(0.15, 0.17, 0.21);
        vec3 hitCol = vec3(0.02, 0.62, 0.76);
        vec3 col = mix(baseCol, hitCol, vHit);
        gl_FragColor = vec4(col, vAlpha * soft);
      }
    `,
  });

  const cloudPoints = new THREE.Points(cloudGeo, cloudMat);
  cloudPoints.frustumCulled = false;
  group.add(cloudPoints);

  const update: SpatialLidarRig['update'] = ({
    turretX,
    turretZ,
    scanAngleRad,
    robotYawRad,
    intensity,
    tofIntensity,
    timeSec,
  }) => {
    const visible = intensity > 0.005 || tofIntensity > 0.005;
    group.visible = visible;
    if (!visible) return;

    scanPlane.position.set(turretX, 0.007, turretZ);
    scanMat.uniforms.uTurretPos.value.set(turretX, turretZ);
    scanMat.uniforms.uScanAngle.value = scanAngleRad;
    scanMat.uniforms.uRobotYaw.value = robotYawRad;
    scanMat.uniforms.uIntensity.value = intensity;
    scanMat.uniforms.uTofIntensity.value = tofIntensity;
    scanMat.uniforms.uTime.value = timeSec;

    cloudPoints.visible = intensity > 0.005;
    cloudMat.uniforms.uTurretPos.value.set(turretX, turretZ);
    cloudMat.uniforms.uScanAngle.value = scanAngleRad;
    cloudMat.uniforms.uIntensity.value = intensity;
  };

  const dispose = () => {
    scanGeo.dispose();
    scanMat.dispose();
    cloudGeo.dispose();
    cloudMat.dispose();
  };

  return { group, update, dispose };
}
