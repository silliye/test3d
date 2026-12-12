import * as THREE from 'three';

export interface OceanUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTime: THREE.IUniform<number>;
  uScrollZ: THREE.IUniform<number>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uDeepColor: THREE.IUniform<THREE.Color>;
  uShallowColor: THREE.IUniform<THREE.Color>;
  uSkyColor: THREE.IUniform<THREE.Color>;
  uFogColor: THREE.IUniform<THREE.Color>;
  uFoamIntensity: THREE.IUniform<number>;
}

export function createOceanMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: OceanUniforms;
} {
  const uniforms: OceanUniforms = {
    uTime: { value: 0 },
    uScrollZ: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.55, 0.22, 0.8).normalize() },
    uSunColor: { value: new THREE.Color('#ffbe78') },
    uDeepColor: { value: new THREE.Color('#0c3852') },
    uShallowColor: { value: new THREE.Color('#1a7f8e') },
    uSkyColor: { value: new THREE.Color('#ff9d6c') },
    uFogColor: { value: new THREE.Color('#f4a276') },
    uFoamIntensity: { value: 0.85 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScrollZ;

      varying vec3 vWorldPos;
      varying float vWaveHeight;
      varying vec2 vWorldXZ;

      float waveHeight(vec2 p, float t) {
        float w = 0.0;
        w += sin(p.x * 0.28 + t * 1.35 + p.y * 0.14) * 0.22;
        w += sin(p.x * 0.62 - t * 1.85 + p.y * 0.42) * 0.11;
        w += cos(p.y * 0.35 + t * 1.10 - p.x * 0.22) * 0.14;
        w += sin(p.x * 1.25 + p.y * 0.95 + t * 2.4) * 0.04;
        return w;
      }

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vec2 sampleXZ = vec2(worldPos.x, worldPos.z + uScrollZ);
        float h = waveHeight(sampleXZ, uTime);
        worldPos.y += h;
        vWorldPos = worldPos.xyz;
        vWaveHeight = h;
        vWorldXZ = sampleXZ;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFoamIntensity;

      varying vec3 vWorldPos;
      varying float vWaveHeight;
      varying vec2 vWorldXZ;

      float waveH(vec2 p, float t) {
        float w = 0.0;
        w += sin(p.x * 0.28 + t * 1.35 + p.y * 0.14) * 0.22;
        w += sin(p.x * 0.62 - t * 1.85 + p.y * 0.42) * 0.11;
        w += cos(p.y * 0.35 + t * 1.10 - p.x * 0.22) * 0.14;
        w += sin(p.x * 1.55 + p.y * 1.15 + t * 2.7) * 0.035;
        w += cos(p.x * 2.8 - p.y * 2.1 + t * 3.4) * 0.015;
        return w;
      }

      void main() {
        float eps = 0.18;
        float hL = waveH(vWorldXZ - vec2(eps, 0.0), uTime);
        float hR = waveH(vWorldXZ + vec2(eps, 0.0), uTime);
        float hD = waveH(vWorldXZ - vec2(0.0, eps), uTime);
        float hU = waveH(vWorldXZ + vec2(0.0, eps), uTime);
        vec3 N = normalize(vec3(hL - hR, 2.0 * eps, hD - hU));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.6);
        float depthFactor = smoothstep(3.5, 42.0, abs(vWorldPos.x));
        vec3 waterCol = mix(uShallowColor, uDeepColor, depthFactor);
        waterCol += vec3(0.03, 0.09, 0.10) * smoothstep(-0.2, 0.35, vWaveHeight);

        // Sky reflection via Fresnel
        vec3 color = mix(waterCol, uSkyColor * 0.95, clamp(fresnel * 0.78, 0.0, 0.85));

        // Sun specular path & sparkling glints
        float specBroad = pow(max(dot(N, H), 0.0), 48.0) * 0.55;
        float specSharp = pow(max(dot(N, H), 0.0), 320.0) * 2.4;
        color += uSunColor * (specBroad + specSharp);

        // Animated pier edge foam
        float distFromPier = abs(vWorldPos.x) - 3.9;
        float foamNoise = sin(vWorldXZ.y * 1.7 + uTime * 2.8) * 0.5 + 0.5;
        float foamWave = sin(distFromPier * 2.4 - uTime * 2.6 + foamNoise * 2.0) * 0.5 + 0.5;
        float pierFoam = (1.0 - smoothstep(0.0, 2.6, abs(distFromPier))) * smoothstep(0.45, 0.9, foamWave);
        float crestFoam = smoothstep(0.28, 0.44, vWaveHeight) * 0.45;
        float totalFoam = clamp((pierFoam * 0.75 + crestFoam) * uFoamIntensity, 0.0, 1.0);
        color = mix(color, vec3(0.95, 0.98, 1.0), totalFoam * 0.82);

        // Distance horizon fog
        float dist = length(cameraPosition - vWorldPos);
        float fogFactor = smoothstep(38.0, 175.0, dist);
        color = mix(color, uFogColor, fogFactor);

        gl_FragColor = vec4(color, 1.0);
      }
    `,
  });

  return { material, uniforms };
}

export interface SkyUniforms {
  [uniform: string]: THREE.IUniform<unknown>;
  uTopColor: THREE.IUniform<THREE.Color>;
  uMidColor: THREE.IUniform<THREE.Color>;
  uHorizonColor: THREE.IUniform<THREE.Color>;
  uSunDir: THREE.IUniform<THREE.Vector3>;
  uSunColor: THREE.IUniform<THREE.Color>;
  uStarIntensity: THREE.IUniform<number>;
  uTime: THREE.IUniform<number>;
}

export function createSkyMaterial(): {
  material: THREE.ShaderMaterial;
  uniforms: SkyUniforms;
} {
  const uniforms: SkyUniforms = {
    uTopColor: { value: new THREE.Color('#1d3557') },
    uMidColor: { value: new THREE.Color('#c86b66') },
    uHorizonColor: { value: new THREE.Color('#ffb87a') },
    uSunDir: { value: new THREE.Vector3(0.55, 0.22, 0.8).normalize() },
    uSunColor: { value: new THREE.Color('#ffe0a8') },
    uStarIntensity: { value: 0.0 },
    uTime: { value: 0.0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uStarIntensity;
      uniform float uTime;

      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        vec3 sky = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        sky = mix(sky, uTopColor, smoothstep(0.22, 0.82, h));

        // Sun disc & Mie glow
        float sunAmt = max(dot(d, normalize(uSunDir)), 0.0);
        sky += uSunColor * pow(sunAmt, 10.0) * 0.42;
        sky += uSunColor * pow(sunAmt, 120.0) * 0.85;
        sky += vec3(1.0, 0.98, 0.9) * smoothstep(0.9982, 0.9994, sunAmt) * 2.2;

        // Subtle stars in twilight
        if (uStarIntensity > 0.01 && h > 0.06) {
          vec3 grid = floor(d * 190.0);
          float n = hash(grid);
          if (n > 0.993) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 3.0 + n * 100.0);
            sky += vec3(0.85, 0.93, 1.0) * uStarIntensity * twinkle * smoothstep(0.06, 0.35, h);
          }
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  return { material, uniforms };
}
