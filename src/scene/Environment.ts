import * as THREE from 'three';
import { createOceanMaterial, createSkyMaterial, OceanUniforms, SkyUniforms } from '../shaders/oceanShader';

export type MoodPreset = 'sunset' | 'noon' | 'twilight';

interface MoodConfig {
  sunDir: THREE.Vector3;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  oceanDeep: string;
  oceanShallow: string;
  oceanSky: string;
  fogColor: string;
  starIntensity: number;
  nightFactor: number;
  bloomStrength: number;
}

const MOODS: Record<MoodPreset, MoodConfig> = {
  sunset: {
    sunDir: new THREE.Vector3(0.55, 0.21, 0.81).normalize(),
    sunColor: '#ffbe7a',
    sunIntensity: 2.8,
    hemiSky: '#ffb385',
    hemiGround: '#244b5e',
    hemiIntensity: 1.15,
    skyTop: '#1b3556',
    skyMid: '#c46368',
    skyHorizon: '#ffb876',
    oceanDeep: '#0d3b54',
    oceanShallow: '#1b8591',
    oceanSky: '#ff9c6e',
    fogColor: '#e89d75',
    starIntensity: 0.18,
    nightFactor: 0.22,
    bloomStrength: 0.42,
  },
  noon: {
    sunDir: new THREE.Vector3(0.42, 0.82, 0.38).normalize(),
    sunColor: '#fff7e6',
    sunIntensity: 3.1,
    hemiSky: '#a8e4ff',
    hemiGround: '#3e6e7d',
    hemiIntensity: 1.35,
    skyTop: '#1c78c8',
    skyMid: '#5ab4eb',
    skyHorizon: '#c8f0ff',
    oceanDeep: '#0a527a',
    oceanShallow: '#1ec0c4',
    oceanSky: '#88d4f8',
    fogColor: '#b9e6fa',
    starIntensity: 0.0,
    nightFactor: 0.0,
    bloomStrength: 0.22,
  },
  twilight: {
    sunDir: new THREE.Vector3(-0.4, 0.14, 0.9).normalize(),
    sunColor: '#9ab4ff',
    sunIntensity: 0.85,
    hemiSky: '#3b4a8c',
    hemiGround: '#111c2b',
    hemiIntensity: 0.72,
    skyTop: '#070d1f',
    skyMid: '#1f2559',
    skyHorizon: '#633c7c',
    oceanDeep: '#071529',
    oceanShallow: '#143c5e',
    oceanSky: '#504088',
    fogColor: '#252652',
    starIntensity: 1.0,
    nightFactor: 1.0,
    bloomStrength: 0.78,
  },
};

interface GullAgent {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  radius: number;
  height: number;
  speed: number;
  phase: number;
  centerZ: number;
}

export class CoastalEnvironment {
  public readonly root = new THREE.Group();
  public readonly sunLight: THREE.DirectionalLight;
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly oceanUniforms: OceanUniforms;
  public readonly skyUniforms: SkyUniforms;

  private readonly pierSegments: THREE.Group[] = [];
  private readonly segmentLength = 12;
  private readonly segmentCount = 12;
  private readonly lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private readonly lampPointLights: THREE.PointLight[] = [];
  private readonly clouds: THREE.Group[] = [];
  private readonly gulls: GullAgent[] = [];
  private lighthouseBeam!: THREE.Mesh;
  private scrollDistance = 0;

  constructor(private readonly scene: THREE.Scene, signTexture?: THREE.Texture) {
    scene.add(this.root);
    scene.fog = new THREE.FogExp2('#e89d75', 0.0085);

    // Lighting
    this.hemiLight = new THREE.HemisphereLight('#ffb385', '#244b5e', 1.15);
    this.root.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffbe7a', 2.8);
    this.sunLight.position.set(18, 12, 22);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 70;
    const d = 14;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.root.add(this.sunLight);

    // Sky Dome
    const sky = createSkyMaterial();
    this.skyUniforms = sky.uniforms;
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(220, 32, 20), sky.material);
    this.root.add(skyDome);

    // Ocean Plane
    const ocean = createOceanMaterial();
    this.oceanUniforms = ocean.uniforms;
    const oceanGeo = new THREE.PlaneGeometry(360, 360, 140, 140);
    oceanGeo.rotateX(-Math.PI / 2);
    const oceanMesh = new THREE.Mesh(oceanGeo, ocean.material);
    oceanMesh.position.y = -1.35;
    this.root.add(oceanMesh);

    // Infinite Scrolling Wooden Boardwalk Pier
    this.buildPierSegments(signTexture);

    // Distant Lighthouse Island
    this.buildLighthouse();

    // Stylized Clouds & Seagulls
    this.buildClouds();
    this.buildSeagulls();
  }

  private buildPierSegments(signTexture?: THREE.Texture): void {
    const plankMats = [
      new THREE.MeshStandardMaterial({ color: '#b88454', roughness: 0.86 }),
      new THREE.MeshStandardMaterial({ color: '#a97547', roughness: 0.88 }),
      new THREE.MeshStandardMaterial({ color: '#c49262', roughness: 0.84 }),
    ];
    const postMat = new THREE.MeshStandardMaterial({ color: '#6b492c', roughness: 0.92 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: '#d7be8f', roughness: 0.9 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#24303c', roughness: 0.4, metalness: 0.8 });
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#7d5634', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: '#2d8f68', roughness: 0.65, side: THREE.DoubleSide });

    for (let i = 0; i < this.segmentCount; i++) {
      const seg = new THREE.Group();
      const zStart = (i - 3) * this.segmentLength;
      seg.position.z = zStart;

      // Wooden deck planks
      const planksPerSeg = 18;
      const plankDepth = this.segmentLength / planksPerSeg - 0.03;
      for (let p = 0; p < planksPerSeg; p++) {
        const plank = new THREE.Mesh(
          new THREE.BoxGeometry(6.8, 0.14, plankDepth),
          plankMats[(p + i) % plankMats.length]
        );
        plank.position.set(0, -0.07, -this.segmentLength / 2 + (p + 0.5) * (this.segmentLength / planksPerSeg));
        plank.receiveShadow = true;
        seg.add(plank);
      }

      // Side wooden curbs
      for (const s of [-3.35, 3.35]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, this.segmentLength), postMat);
        curb.position.set(s, 0.04, 0);
        curb.receiveShadow = true;
        seg.add(curb);
      }

      // Pilings & guard posts + sagging rope railing
      for (const s of [-3.35, 3.35]) {
        for (const zOff of [-3, 3]) {
          const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 3.4, 8), postMat);
          piling.position.set(s, -0.85, zOff);
          piling.castShadow = true;
          seg.add(piling);
        }
        // Sagging rope between posts
        const ropeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s, 0.72, -6),
          new THREE.Vector3(s, 0.54, -3),
          new THREE.Vector3(s, 0.72, 0),
          new THREE.Vector3(s, 0.54, 3),
          new THREE.Vector3(s, 0.72, 6),
        ]);
        const rope = new THREE.Mesh(new THREE.TubeGeometry(ropeCurve, 20, 0.025, 6, false), ropeMat);
        seg.add(rope);
      }

      // Vintage coastal streetlamp every other segment
      if (i % 2 === 0) {
        const side = i % 4 === 0 ? 3.2 : -3.2;
        const lampGroup = new THREE.Group();
        lampGroup.position.set(side, 0, 0);

        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 3.7, 10), ironMat);
        pole.position.y = 1.85;
        pole.castShadow = true;
        lampGroup.add(pole);

        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.75, 8), ironMat);
        arm.rotation.z = Math.PI / 2;
        arm.position.set(-Math.sign(side) * 0.34, 3.6, 0);
        lampGroup.add(arm);

        const bulbMat = new THREE.MeshStandardMaterial({
          color: '#fff4cf',
          emissive: '#ffcf70',
          emissiveIntensity: 0.4,
          roughness: 0.15,
        });
        this.lampBulbMats.push(bulbMat);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), bulbMat);
        bulb.position.set(-Math.sign(side) * 0.65, 3.46, 0);
        lampGroup.add(bulb);

        if (this.lampPointLights.length < 4) {
          const pt = new THREE.PointLight('#ffcf78', 0, 14, 1.5);
          pt.position.set(-Math.sign(side) * 0.65, 3.2, 0);
          lampGroup.add(pt);
          this.lampPointLights.push(pt);
        }

        seg.add(lampGroup);
      }

      // Potted coastal palm tree on alternate segments
      if (i % 3 === 1) {
        const side = i % 2 === 0 ? -3.7 : 3.7;
        const palm = this.createPalmTree(trunkMat, leafMat);
        palm.position.set(side, -0.35, 2.2);
        palm.rotation.y = i * 1.4;
        seg.add(palm);
      }

      // Iconic AI-textured "PELICAN BAY PIER" signboard every 4th segment
      if (signTexture && i % 4 === 1) {
        const signGroup = new THREE.Group();
        signGroup.position.set(-3.1, 0, -2.5);
        signGroup.rotation.y = 0.42;

        const signPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 8), postMat);
        signPost.position.y = 1.05;
        signGroup.add(signPost);

        const board = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 1.15, 0.08),
          [
            postMat,
            postMat,
            postMat,
            postMat,
            new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.6 }),
            new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.6 }),
          ]
        );
        board.position.y = 1.85;
        board.castShadow = true;
        signGroup.add(board);
        seg.add(signGroup);
      }

      this.pierSegments.push(seg);
      this.root.add(seg);
    }
  }

  private createPalmTree(trunkMat: THREE.Material, leafMat: THREE.Material): THREE.Group {
    const palm = new THREE.Group();
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.25, 1.6, 0.1),
      new THREE.Vector3(0.6, 3.2, 0.25),
      new THREE.Vector3(0.85, 4.5, 0.35),
    ]);
    const trunk = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.14, 8, false), trunkMat);
    trunk.castShadow = true;
    palm.add(trunk);

    const crown = new THREE.Group();
    crown.position.set(0.85, 4.5, 0.35);
    for (let f = 0; f < 7; f++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.1, 5), leafMat);
      frond.scale.set(1.0, 1.0, 0.18);
      const angle = (f / 7) * Math.PI * 2;
      frond.rotation.y = angle;
      frond.rotation.z = 1.18;
      frond.position.set(Math.cos(angle) * 0.85, -0.15, Math.sin(angle) * 0.85);
      frond.castShadow = true;
      crown.add(frond);
    }
    palm.add(crown);
    return palm;
  }

  private buildLighthouse(): void {
    const island = new THREE.Group();
    island.position.set(34, -1.2, 58);

    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(6.5, 1),
      new THREE.MeshStandardMaterial({ color: '#46525c', roughness: 0.95 })
    );
    rock.scale.set(1.4, 0.45, 1.2);
    island.add(rock);

    const whiteMat = new THREE.MeshStandardMaterial({ color: '#f3f1ea', roughness: 0.7 });
    const redMat = new THREE.MeshStandardMaterial({ color: '#d4493b', roughness: 0.65 });
    for (let s = 0; s < 4; s++) {
      const seg = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15 - s * 0.14, 1.3 - s * 0.14, 2.6, 16),
        s % 2 === 0 ? whiteMat : redMat
      );
      seg.position.y = 2.2 + s * 2.55;
      island.add(seg);
    }

    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 1.2, 14),
      new THREE.MeshStandardMaterial({
        color: '#fff6cc',
        emissive: '#ffdf85',
        emissiveIntensity: 2.2,
      })
    );
    lantern.position.y = 12.1;
    island.add(lantern);

    const beamGeo = new THREE.ConeGeometry(4.5, 36, 18, 1, true);
    beamGeo.translate(0, -18, 0);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: '#ffe6a3',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.lighthouseBeam = new THREE.Mesh(beamGeo, beamMat);
    this.lighthouseBeam.position.y = 12.1;
    island.add(this.lighthouseBeam);

    this.root.add(island);
  }

  private buildClouds(): void {
    const cloudMat = new THREE.MeshStandardMaterial({
      color: '#fff4ea',
      roughness: 0.95,
      metalness: 0.0,
    });
    for (let i = 0; i < 14; i++) {
      const c = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(2.2 + (p % 2) * 1.1, 12, 10), cloudMat);
        mesh.position.set((p - 1) * 2.4, Math.sin(p) * 0.5, (p % 2) * 0.8);
        mesh.scale.set(1.4, 0.65, 1.0);
        c.add(mesh);
      }
      c.position.set(
        (Math.random() - 0.5) * 160,
        22 + Math.random() * 18,
        -40 + Math.random() * 150
      );
      this.clouds.push(c);
      this.root.add(c);
    }
  }

  private buildSeagulls(): void {
    const mat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
    const wingGeo = new THREE.BoxGeometry(0.55, 0.04, 0.16);
    wingGeo.translate(0.27, 0, 0);

    for (let i = 0; i < 6; i++) {
      const group = new THREE.Group();
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), mat);
      body.scale.set(0.8, 0.7, 2.1);
      group.add(body);

      const leftWing = new THREE.Mesh(wingGeo, mat);
      const rightWing = new THREE.Mesh(wingGeo, mat);
      rightWing.scale.x = -1;
      group.add(leftWing, rightWing);

      this.root.add(group);
      this.gulls.push({
        group,
        leftWing,
        rightWing,
        radius: 9 + i * 3.5,
        height: 6.5 + (i % 3) * 2.4,
        speed: 0.45 + (i % 3) * 0.14,
        phase: i * 1.1,
        centerZ: 12 + i * 7,
      });
    }
  }

  public applyMood(preset: MoodPreset): { nightFactor: number; bloomStrength: number } {
    const m = MOODS[preset];
    this.sunLight.position.copy(m.sunDir).multiplyScalar(32);
    this.sunLight.color.set(m.sunColor);
    this.sunLight.intensity = m.sunIntensity;

    this.hemiLight.color.set(m.hemiSky);
    this.hemiLight.groundColor.set(m.hemiGround);
    this.hemiLight.intensity = m.hemiIntensity;

    this.skyUniforms.uTopColor.value.set(m.skyTop);
    this.skyUniforms.uMidColor.value.set(m.skyMid);
    this.skyUniforms.uHorizonColor.value.set(m.skyHorizon);
    this.skyUniforms.uSunDir.value.copy(m.sunDir);
    this.skyUniforms.uSunColor.value.set(m.sunColor);
    this.skyUniforms.uStarIntensity.value = m.starIntensity;

    this.oceanUniforms.uSunDir.value.copy(m.sunDir);
    this.oceanUniforms.uSunColor.value.set(m.sunColor);
    this.oceanUniforms.uDeepColor.value.set(m.oceanDeep);
    this.oceanUniforms.uShallowColor.value.set(m.oceanShallow);
    this.oceanUniforms.uSkyColor.value.set(m.oceanSky);
    this.oceanUniforms.uFogColor.value.set(m.fogColor);

    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.set(m.fogColor);
    }

    for (const mat of this.lampBulbMats) {
      mat.emissiveIntensity = 0.25 + m.nightFactor * 3.4;
    }
    for (const pt of this.lampPointLights) {
      pt.intensity = m.nightFactor * 8.5;
    }
    (this.lighthouseBeam.material as THREE.MeshBasicMaterial).opacity = 0.05 + m.nightFactor * 0.24;

    return { nightFactor: m.nightFactor, bloomStrength: m.bloomStrength };
  }

  public update(dt: number, elapsed: number, speedMps: number): void {
    this.scrollDistance += speedMps * dt;
    this.oceanUniforms.uTime.value = elapsed;
    this.oceanUniforms.uScrollZ.value = this.scrollDistance;
    this.skyUniforms.uTime.value = elapsed;

    // Recycle wooden boardwalk segments seamlessly
    const totalLen = this.segmentLength * this.segmentCount;
    for (const seg of this.pierSegments) {
      seg.position.z -= speedMps * dt;
      if (seg.position.z < -this.segmentLength * 3.5) {
        seg.position.z += totalLen;
      }
    }

    // Rotate lighthouse beam
    this.lighthouseBeam.rotation.y = elapsed * 0.55;

    // Drift clouds gently
    for (const c of this.clouds) {
      c.position.x += dt * 0.45;
      if (c.position.x > 85) c.position.x = -85;
    }

    // Circle seagulls
    for (const g of this.gulls) {
      const a = elapsed * g.speed + g.phase;
      g.group.position.set(
        Math.cos(a) * g.radius,
        g.height + Math.sin(elapsed * 2 + g.phase) * 0.5,
        g.centerZ + Math.sin(a) * g.radius * 0.65
      );
      g.group.rotation.y = -a;
      const flap = Math.sin(elapsed * 7.5 + g.phase) * 0.45;
      g.leftWing.rotation.z = flap;
      g.rightWing.rotation.z = -flap;
    }
  }
}
