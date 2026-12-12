import * as THREE from 'three';

interface FlyingFish {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  caught: boolean;
}

interface SplashParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

export class FlyingFishGame {
  public readonly root = new THREE.Group();
  private readonly fishes: FlyingFish[] = [];
  private readonly particles: SplashParticle[] = [];
  private spawnTimer = 3.2;

  private readonly fishBodyMat = new THREE.MeshStandardMaterial({
    color: '#9ee4ff',
    emissive: '#38bdf8',
    emissiveIntensity: 0.32,
    roughness: 0.16,
    metalness: 0.85,
  });
  private readonly fishFinMat = new THREE.MeshStandardMaterial({
    color: '#ff9f5a',
    roughness: 0.35,
  });
  private readonly splashMat = new THREE.MeshBasicMaterial({
    color: '#d8f6ff',
    transparent: true,
    opacity: 0.9,
  });

  constructor(scene: THREE.Scene) {
    scene.add(this.root);
  }

  public spawnFish(targetX = 0): void {
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 12), this.fishBodyMat);
    body.scale.set(0.55, 0.8, 2.2);
    body.castShadow = true;
    group.add(body);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.22, 4), this.fishFinMat);
    tail.rotation.x = Math.PI / 2;
    tail.scale.set(0.3, 1, 1);
    tail.position.set(0, 0, -0.34);
    group.add(tail);

    const side = Math.random() > 0.5 ? 1 : -1;
    const startPos = new THREE.Vector3(side * 6.2, -0.8, 12 + Math.random() * 5);
    // Arc nicely over the boardwalk toward targetX
    const flightTime = 1.65;
    const vx = (targetX - startPos.x) / flightTime;
    const vy = 7.4 + Math.random() * 1.4;
    const vz = -2.0;

    group.position.copy(startPos);
    this.root.add(group);
    this.fishes.push({
      mesh: group,
      pos: startPos,
      vel: new THREE.Vector3(vx, vy, vz),
      life: 0,
      caught: false,
    });
    this.spawnSplash(startPos, 10, '#c8f2ff');
  }

  private spawnSplash(origin: THREE.Vector3, count: number, colorHex: string): void {
    const geo = new THREE.SphereGeometry(0.06, 6, 6);
    const mat = this.splashMat.clone();
    mat.color.set(colorHex);
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.copy(origin);
      this.root.add(m);
      this.particles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 4.5,
          2.2 + Math.random() * 4.0,
          (Math.random() - 0.5) * 4.5
        ),
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35,
      });
    }
  }

  public update(
    dt: number,
    speedMps: number,
    pelicanBeakWorldPos: THREE.Vector3,
    onCatch: () => void
  ): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = 5.5 + Math.random() * 4.5;
      this.spawnFish((Math.random() - 0.5) * 3.4);
    }

    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i];
      f.life += dt;
      f.vel.y -= 9.8 * dt;
      f.pos.addScaledVector(f.vel, dt);
      f.pos.z -= speedMps * dt * 0.72;
      f.mesh.position.copy(f.pos);

      // Orient fish along its velocity arc + lively tail wiggle
      const lookTarget = f.pos.clone().add(f.vel);
      f.mesh.lookAt(lookTarget);
      f.mesh.rotation.z += Math.sin(f.life * 22) * 0.25;

      // Check catch distance to Pelican's beak/pouch
      if (!f.caught && f.pos.distanceTo(pelicanBeakWorldPos) < 1.35) {
        f.caught = true;
        this.spawnSplash(pelicanBeakWorldPos, 16, '#ffd27d');
        this.root.remove(f.mesh);
        this.fishes.splice(i, 1);
        onCatch();
        continue;
      }

      if (f.pos.y < -2.2 || f.life > 5.0) {
        this.root.remove(f.mesh);
        this.fishes.splice(i, 1);
      }
    }

    // Update splash particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      p.vel.y -= 11.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(Math.max(0.01, t));
      if (p.life >= p.maxLife) {
        this.root.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }
  }
}
