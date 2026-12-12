import * as THREE from 'three';

interface LegRig {
  hipPos: THREE.Vector3;
  thigh: THREE.Mesh;
  shin: THREE.Mesh;
  kneeJoint: THREE.Mesh;
  foot: THREE.Group;
  thighLen: number;
  shinLen: number;
}

export class PelicanRider {
  public readonly root = new THREE.Group();
  private readonly torsoGroup = new THREE.Group();
  private readonly headGroup = new THREE.Group();
  private readonly pouchMesh!: THREE.Mesh;
  private readonly lowerBeakGroup = new THREE.Group();
  private readonly leftWing = new THREE.Group();
  private readonly rightWing = new THREE.Group();
  private readonly eyelids: THREE.Mesh[] = [];

  private leftLeg!: LegRig;
  private rightLeg!: LegRig;

  // Dynamic animation state
  private elapsed = 0;
  private blinkTimer = 2.4;
  private flapEnergy = 0;
  private pouchSpring = 0;
  private pouchVel = 0;
  private honkTimer = 0;

  private readonly tmpA = new THREE.Vector3();
  private readonly tmpB = new THREE.Vector3();
  private readonly tmpDir = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  constructor() {
    const featherWhite = new THREE.MeshStandardMaterial({
      color: '#fbf9f3',
      roughness: 0.72,
      metalness: 0.02,
    });
    const featherCream = new THREE.MeshStandardMaterial({
      color: '#f2e6cf',
      roughness: 0.76,
      metalness: 0.02,
    });
    const wingTipDark = new THREE.MeshStandardMaterial({
      color: '#2e3844',
      roughness: 0.65,
      metalness: 0.08,
    });
    const beakOrange = new THREE.MeshStandardMaterial({
      color: '#f49b38',
      roughness: 0.36,
      metalness: 0.08,
    });
    const pouchMat = new THREE.MeshStandardMaterial({
      color: '#ffb44f',
      roughness: 0.44,
      metalness: 0.04,
    });
    const footOrange = new THREE.MeshStandardMaterial({
      color: '#ec7b26',
      roughness: 0.52,
      metalness: 0.04,
    });
    const eyeDark = new THREE.MeshStandardMaterial({
      color: '#121820',
      roughness: 0.08,
      metalness: 0.25,
    });
    const eyeRingMat = new THREE.MeshStandardMaterial({
      color: '#f8d274',
      roughness: 0.4,
    });

    // Torso seated on saddle (0, 0.87, -0.26)
    this.torsoGroup.position.set(0, 1.07, -0.23);
    this.root.add(this.torsoGroup);

    // Sculpted plump body
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 18), featherWhite);
    body.scale.set(0.95, 1.05, 1.38);
    body.rotation.x = -0.24;
    body.castShadow = true;
    body.receiveShadow = true;
    this.torsoGroup.add(body);

    // Soft chest tuft
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), featherCream);
    chest.position.set(0, -0.02, 0.16);
    chest.scale.set(0.92, 0.95, 0.85);
    chest.castShadow = true;
    this.torsoGroup.add(chest);

    // Layered tail feathers
    const tailGroup = new THREE.Group();
    tailGroup.position.set(0, -0.04, -0.27);
    tailGroup.rotation.x = 0.25;
    for (let i = -2; i <= 2; i++) {
      const feather = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.19, 8), i % 2 === 0 ? featherWhite : featherCream);
      feather.rotation.x = -Math.PI / 2;
      feather.rotation.z = i * 0.14;
      feather.position.set(i * 0.024, Math.abs(i) * -0.008, -0.06);
      feather.scale.set(1, 1, 0.35);
      feather.castShadow = true;
      tailGroup.add(feather);
    }
    this.torsoGroup.add(tailGroup);

    // Graceful S-curved Pelican Neck
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.06, 0.16),
      new THREE.Vector3(0, 0.22, 0.22),
      new THREE.Vector3(0, 0.38, 0.11),
      new THREE.Vector3(0, 0.51, 0.15),
    ]);
    const neckMesh = new THREE.Mesh(
      new THREE.TubeGeometry(neckCurve, 22, 0.072, 14, false),
      featherWhite
    );
    neckMesh.castShadow = true;
    this.torsoGroup.add(neckMesh);

    // Head Group atop neck
    this.headGroup.position.set(0, 0.54, 0.17);
    this.torsoGroup.add(this.headGroup);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), featherWhite);
    skull.scale.set(0.92, 0.95, 1.15);
    skull.castShadow = true;
    this.headGroup.add(skull);

    // Wispy golden head crest feathers
    for (let i = 0; i < 3; i++) {
      const crest = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11 - i * 0.015, 7), featherCream);
      crest.position.set(0, 0.105 - i * 0.015, -0.045 - i * 0.032);
      crest.rotation.x = -0.85 - i * 0.18;
      crest.castShadow = true;
      this.headGroup.add(crest);
    }

    // Expressive eyes + blinking eyelids
    for (const s of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), eyeRingMat);
      ring.position.set(s * 0.088, 0.03, 0.045);
      ring.scale.set(0.45, 1, 1);
      this.headGroup.add(ring);

      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.022, 12, 10), eyeDark);
      pupil.position.set(s * 0.098, 0.032, 0.052);
      this.headGroup.add(pupil);

      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.007, 8, 8),
        new THREE.MeshBasicMaterial({ color: '#ffffff' })
      );
      glint.position.set(s * 0.112, 0.042, 0.064);
      this.headGroup.add(glint);

      const lid = new THREE.Mesh(new THREE.SphereGeometry(0.034, 12, 10), featherWhite);
      lid.position.set(s * 0.092, 0.032, 0.048);
      lid.scale.set(0.5, 0.01, 1.05);
      this.headGroup.add(lid);
      this.eyelids.push(lid);
    }

    // Iconic Long Pelican Upper Beak with Hooked Tip
    const upperBeakGeo = new THREE.ConeGeometry(0.068, 0.44, 14);
    upperBeakGeo.rotateX(Math.PI / 2);
    const upperBeak = new THREE.Mesh(upperBeakGeo, beakOrange);
    upperBeak.scale.set(0.88, 0.52, 1.0);
    upperBeak.position.set(0, 0.012, 0.28);
    upperBeak.castShadow = true;
    this.headGroup.add(upperBeak);

    const beakHook = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), footOrange);
    beakHook.scale.set(0.75, 1.25, 0.85);
    beakHook.position.set(0, -0.008, 0.49);
    this.headGroup.add(beakHook);

    // Lower Beak & Inflatable Gular Throat Pouch
    this.lowerBeakGroup.position.set(0, -0.02, 0.08);
    this.headGroup.add(this.lowerBeakGroup);

    const lowerRim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.018, 0.36), beakOrange);
    lowerRim.position.set(0, 0, 0.18);
    this.lowerBeakGroup.add(lowerRim);

    const pouchGeo = new THREE.SphereGeometry(0.095, 20, 16);
    this.pouchMesh = new THREE.Mesh(pouchGeo, pouchMat);
    this.pouchMesh.scale.set(0.74, 1.08, 2.05);
    this.pouchMesh.position.set(0, -0.068, 0.165);
    this.pouchMesh.castShadow = true;
    this.lowerBeakGroup.add(this.pouchMesh);

    // Cute coastal sunglasses resting on brow (extra charm!)
    const goggleFrameMat = new THREE.MeshStandardMaterial({
      color: '#1a2530',
      roughness: 0.25,
      metalness: 0.7,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: '#ff7b4a',
      emissive: '#ff5e2e',
      emissiveIntensity: 0.15,
      roughness: 0.12,
      metalness: 0.85,
    });
    for (const s of [-1, 1]) {
      const gRim = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 8, 16), goggleFrameMat);
      gRim.position.set(s * 0.044, 0.085, 0.085);
      gRim.rotation.x = -0.55;
      this.headGroup.add(gRim);
      const gLens = new THREE.Mesh(new THREE.CircleGeometry(0.029, 14), lensMat);
      gLens.position.set(s * 0.044, 0.086, 0.087);
      gLens.rotation.x = -0.55;
      this.headGroup.add(gLens);
    }

    // Articulated Left & Right Wings
    this.leftWing.position.set(0.18, 0.06, 0.06);
    this.rightWing.position.set(-0.18, 0.06, 0.06);
    this.buildWing(this.leftWing, 1, featherWhite, featherCream, wingTipDark);
    this.buildWing(this.rightWing, -1, featherWhite, featherCream, wingTipDark);
    this.torsoGroup.add(this.leftWing, this.rightWing);

    // 2-Bone IK Legs (anchored in `root` space = bicycle `leanGroup` space)
    this.leftLeg = this.createLegRig(new THREE.Vector3(0.105, 0.86, -0.22), footOrange);
    this.rightLeg = this.createLegRig(new THREE.Vector3(-0.105, 0.86, -0.22), footOrange);
  }

  private buildWing(
    parent: THREE.Group,
    side: 1 | -1,
    whiteMat: THREE.Material,
    creamMat: THREE.Material,
    darkTipMat: THREE.Material
  ): void {
    // Upper wing covert
    const upper = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), whiteMat);
    upper.scale.set(0.42, 0.92, 1.95);
    upper.position.set(side * 0.04, -0.05, 0.14);
    upper.rotation.x = 0.16;
    upper.castShadow = true;
    parent.add(upper);

    // Layered secondary & primary flight feathers
    for (let i = 0; i < 4; i++) {
      const mat = i >= 2 ? darkTipMat : creamMat;
      const feather = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.18 + i * 0.025, 5, 10), mat);
      feather.rotation.x = Math.PI / 2 + 0.12 + i * 0.05;
      feather.position.set(side * (0.055 + i * 0.014), -0.09 - i * 0.02, 0.24 + i * 0.035);
      feather.scale.set(0.48, 1.0, 1.0);
      feather.castShadow = true;
      parent.add(feather);
    }
  }

  private createLegRig(hipPos: THREE.Vector3, mat: THREE.Material): LegRig {
    const thighLen = 0.37;
    const shinLen = 0.38;

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.022, thighLen, 10), mat);
    thigh.castShadow = true;
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.017, shinLen, 10), mat);
    shin.castShadow = true;
    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), mat);

    const foot = new THREE.Group();
    // Webbed 3-toed foot
    const web = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.074, 0.018, 3), mat);
    web.scale.set(1.0, 1.0, 1.35);
    web.position.set(0, 0.01, 0.032);
    web.castShadow = true;
    foot.add(web);

    this.root.add(thigh, shin, kneeJoint, foot);
    return { hipPos, thigh, shin, kneeJoint, foot, thighLen, shinLen };
  }

  /**
   * Exact analytical 2-bone Inverse Kinematics in the YZ sagittal plane (plus slight X offset)
   * with forward-bending knee so webbed feet stay locked onto the spinning bicycle pedals.
   */
  private solveLegIK(leg: LegRig, pedalPos: THREE.Vector3): void {
    const hip = leg.hipPos;
    const toTarget = this.tmpA.subVectors(pedalPos, hip);
    const dist = Math.min(Math.max(toTarget.length(), 0.12), leg.thighLen + leg.shinLen - 0.005);

    // Law of cosines for hip angle
    const cosAlpha =
      (leg.thighLen * leg.thighLen + dist * dist - leg.shinLen * leg.shinLen) /
      (2 * leg.thighLen * dist);
    const alpha = Math.acos(THREE.MathUtils.clamp(cosAlpha, -1, 1));

    // Direction from hip to pedal
    const dir = this.tmpDir.copy(toTarget).normalize();
    // Bend pole vector pointing forward (+Z) so knee bends forward naturally like a cyclist
    const pole = new THREE.Vector3(0, 0.15, 1);
    const sideAxis = new THREE.Vector3().crossVectors(dir, pole).normalize();
    const forwardPerp = new THREE.Vector3().crossVectors(sideAxis, dir).normalize();

    // Knee position
    const knee = this.tmpB
      .copy(hip)
      .addScaledVector(dir, Math.cos(alpha) * leg.thighLen)
      .addScaledVector(forwardPerp, Math.sin(alpha) * leg.thighLen);

    // Position thigh between hip and knee
    this.alignSegment(leg.thigh, hip, knee);
    // Position shin between knee and pedal
    this.alignSegment(leg.shin, knee, pedalPos);
    leg.kneeJoint.position.copy(knee);
    leg.foot.position.copy(pedalPos);
  }

  private alignSegment(mesh: THREE.Mesh, a: THREE.Vector3, b: THREE.Vector3): void {
    const seg = new THREE.Vector3().subVectors(b, a);
    const len = seg.length();
    mesh.position.copy(a).addScaledVector(seg, 0.5);
    mesh.quaternion.setFromUnitVectors(this.upVec, seg.normalize());
    mesh.scale.set(1, len / (mesh.geometry as THREE.CylinderGeometry).parameters.height, 1);
  }

  public triggerFlap(): void {
    this.flapEnergy = 1.0;
    this.honkTimer = 0.65;
    this.pouchVel += 8.5;
  }

  public triggerFishCatch(): void {
    this.pouchVel += 12.5;
    this.flapEnergy = Math.max(this.flapEnergy, 0.75);
    this.honkTimer = 0.45;
  }

  public update(
    dt: number,
    speedMps: number,
    steerAngle: number,
    leftPedalPos: THREE.Vector3,
    rightPedalPos: THREE.Vector3
  ): void {
    this.elapsed += dt;

    // Subtle cycling torso bob synced with pedaling
    const bob = Math.sin(this.elapsed * (3.5 + speedMps * 0.7)) * 0.018;
    this.torsoGroup.position.y = 1.07 + bob;
    this.torsoGroup.rotation.z = -steerAngle * 0.32;
    this.torsoGroup.rotation.x = 0.08 + Math.min(speedMps * 0.012, 0.14);

    // Head tracks steering direction & bobs happily
    this.headGroup.rotation.y = THREE.MathUtils.lerp(this.headGroup.rotation.y, steerAngle * 1.1, dt * 6);
    this.headGroup.rotation.x = -0.06 + Math.sin(this.elapsed * 4.2) * 0.04;

    // Blinking eyes
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.6 + Math.random() * 2.4;
    }
    const blinkScale = this.blinkTimer < 0.13 ? Math.sin((this.blinkTimer / 0.13) * Math.PI) : 0.01;
    for (const lid of this.eyelids) {
      lid.scale.y = Math.max(0.01, blinkScale * 1.05);
    }

    // Spring physics for elastic throat pouch
    const k = 120;
    const damping = 9.5;
    const accel = -k * this.pouchSpring - damping * this.pouchVel;
    this.pouchVel += accel * dt;
    this.pouchSpring += this.pouchVel * dt;

    const pouchInflate = 1 + Math.max(-0.18, this.pouchSpring * 0.35);
    this.pouchMesh.scale.set(0.74 * pouchInflate, 1.08 * (1 + Math.max(-0.1, this.pouchSpring * 0.55)), 2.05);

    // Beak opens during honk/catch
    if (this.honkTimer > 0) {
      this.honkTimer = Math.max(0, this.honkTimer - dt);
      this.lowerBeakGroup.rotation.x = Math.sin((this.honkTimer / 0.65) * Math.PI) * 0.34;
    } else {
      this.lowerBeakGroup.rotation.x = 0;
    }

    // Wing pose: gently resting toward handlebars normally, wide dramatic flap on trigger
    this.flapEnergy = Math.max(0, this.flapEnergy - dt * 1.15);
    const flapWave = Math.sin(this.elapsed * 16) * this.flapEnergy;
    const idleBreeze = Math.sin(this.elapsed * 3.2) * 0.05;

    // Left wing (+X)
    this.leftWing.rotation.z = 0.22 + this.flapEnergy * 0.72 + flapWave * 0.55 + idleBreeze;
    this.leftWing.rotation.y = 0.25 - steerAngle * 0.35 - this.flapEnergy * 0.3;
    // Right wing (-X)
    this.rightWing.rotation.z = -(0.22 + this.flapEnergy * 0.72 + flapWave * 0.55 + idleBreeze);
    this.rightWing.rotation.y = -0.25 - steerAngle * 0.35 + this.flapEnergy * 0.3;

    // Exact 2-Bone IK for both legs
    this.solveLegIK(this.leftLeg, leftPedalPos);
    this.solveLegIK(this.rightLeg, rightPedalPos);
  }
}
