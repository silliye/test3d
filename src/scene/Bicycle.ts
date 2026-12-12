import * as THREE from 'three';

function createTubeBetween(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  material: THREE.Material,
  radialSegments = 12
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export class VintageBicycle {
  public readonly root = new THREE.Group();
  public readonly leanGroup = new THREE.Group();
  public readonly frontAssembly = new THREE.Group();
  public readonly rearWheel = new THREE.Group();
  public readonly frontWheel = new THREE.Group();
  public readonly crankGroup = new THREE.Group();
  public readonly leftPedal = new THREE.Group();
  public readonly rightPedal = new THREE.Group();
  public readonly bellHammer = new THREE.Group();

  public readonly wheelRadius = 0.36;
  public readonly crankRadius = 0.15;
  public readonly crankCenter = new THREE.Vector3(0, 0.34, -0.05);

  private headlampLight!: THREE.SpotLight;
  private headlampCone!: THREE.Mesh;
  private headlampLensMat!: THREE.MeshStandardMaterial;
  private tailLightMat!: THREE.MeshStandardMaterial;

  private crankAngle = 0;
  private bellTimer = 0;

  constructor(signTexture?: THREE.Texture) {
    this.root.add(this.leanGroup);
    this.buildMaterialsAndGeometry(signTexture);
  }

  private buildMaterialsAndGeometry(signTexture?: THREE.Texture): void {
    const frameMat = new THREE.MeshStandardMaterial({
      color: '#34b3a0', // Vintage coastal mint-teal
      roughness: 0.24,
      metalness: 0.58,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: '#e8eef2',
      roughness: 0.16,
      metalness: 0.92,
    });
    const darkMetalMat = new THREE.MeshStandardMaterial({
      color: '#2c353f',
      roughness: 0.45,
      metalness: 0.72,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: '#23272c',
      roughness: 0.88,
      metalness: 0.05,
    });
    const creamSidewallMat = new THREE.MeshStandardMaterial({
      color: '#efe4cf',
      roughness: 0.78,
      metalness: 0.05,
    });
    const leatherMat = new THREE.MeshStandardMaterial({
      color: '#7c4322',
      roughness: 0.62,
      metalness: 0.08,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: '#e5b84b',
      roughness: 0.22,
      metalness: 0.88,
    });
    const wickerMat = new THREE.MeshStandardMaterial({
      color: '#c99352',
      roughness: 0.88,
      metalness: 0.02,
    });

    // Key frame coordinates (local to leanGroup; +Z is forward, +X is left)
    const rearHub = new THREE.Vector3(0, this.wheelRadius, -0.58);
    const frontHub = new THREE.Vector3(0, this.wheelRadius, 0.62);
    const bb = this.crankCenter.clone();
    const seatTop = new THREE.Vector3(0, 0.77, -0.23);
    const headBottom = new THREE.Vector3(0, 0.61, 0.46);
    const headTop = new THREE.Vector3(0, 0.85, 0.39);
    const headMid = new THREE.Vector3(0, 0.74, 0.42);

    // Main tubular frame
    this.leanGroup.add(createTubeBetween(bb, seatTop, 0.022, frameMat)); // seat tube
    this.leanGroup.add(createTubeBetween(bb, headBottom, 0.024, frameMat)); // down tube
    this.leanGroup.add(createTubeBetween(seatTop, headTop, 0.02, frameMat)); // top tube
    // Curved step-through decorative cruiser brace
    const braceCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.64, -0.18),
      new THREE.Vector3(0, 0.56, 0.14),
      headMid,
    ]);
    const braceMesh = new THREE.Mesh(
      new THREE.TubeGeometry(braceCurve, 18, 0.014, 10, false),
      frameMat
    );
    braceMesh.castShadow = true;
    this.leanGroup.add(braceMesh);

    // Head tube
    this.leanGroup.add(createTubeBetween(headBottom, headTop, 0.026, frameMat));

    // Rear stays (left & right)
    for (const side of [-1, 1]) {
      const hubSide = new THREE.Vector3(side * 0.065, rearHub.y, rearHub.z);
      const bbSide = new THREE.Vector3(side * 0.04, bb.y, bb.z);
      const seatSide = new THREE.Vector3(side * 0.024, seatTop.y - 0.02, seatTop.z);
      this.leanGroup.add(createTubeBetween(bbSide, hubSide, 0.013, frameMat)); // chainstay
      this.leanGroup.add(createTubeBetween(seatSide, hubSide, 0.012, frameMat)); // seatstay
    }

    // Seatpost & Spring Leather Saddle
    const saddlePos = new THREE.Vector3(0, 0.87, -0.26);
    this.leanGroup.add(createTubeBetween(seatTop, new THREE.Vector3(0, 0.85, -0.25), 0.015, chromeMat));
    const saddleGroup = new THREE.Group();
    saddleGroup.position.copy(saddlePos);
    const saddleBase = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 14), leatherMat);
    saddleBase.scale.set(1.15, 0.34, 1.55);
    saddleBase.castShadow = true;
    saddleGroup.add(saddleBase);
    // Twin chrome saddle springs
    for (const s of [-0.045, 0.045]) {
      const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.065, 10), chromeMat);
      spring.position.set(s, -0.04, -0.07);
      saddleGroup.add(spring);
    }
    this.leanGroup.add(saddleGroup);

    // Rear rack & glowing taillight
    const rackRear = new THREE.Vector3(0, 0.77, -0.78);
    for (const s of [-0.065, 0.065]) {
      this.leanGroup.add(
        createTubeBetween(
          new THREE.Vector3(s, 0.76, -0.27),
          new THREE.Vector3(s, 0.76, -0.78),
          0.009,
          chromeMat
        )
      );
      this.leanGroup.add(
        createTubeBetween(
          new THREE.Vector3(s, rearHub.y, rearHub.z),
          new THREE.Vector3(s, 0.76, -0.74),
          0.008,
          chromeMat
        )
      );
    }
    this.tailLightMat = new THREE.MeshStandardMaterial({
      color: '#ff2b3d',
      emissive: '#ff1f33',
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const tailLight = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), this.tailLightMat);
    tailLight.position.copy(rackRear).add(new THREE.Vector3(0, -0.02, -0.02));
    this.leanGroup.add(tailLight);

    // Rear wheel & fender
    this.rearWheel.position.copy(rearHub);
    this.buildSpokedWheel(this.rearWheel, tireMat, creamSidewallMat, chromeMat, darkMetalMat);
    this.leanGroup.add(this.rearWheel);

    const rearFender = new THREE.Mesh(
      new THREE.TorusGeometry(this.wheelRadius + 0.032, 0.022, 10, 28, Math.PI * 0.92),
      frameMat
    );
    rearFender.position.copy(rearHub);
    rearFender.rotation.y = Math.PI / 2;
    rearFender.rotation.z = Math.PI * 0.12;
    rearFender.castShadow = true;
    this.leanGroup.add(rearFender);

    // Chainring, rear cog & chain guard
    const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.012, 24), chromeMat);
    chainring.rotation.z = Math.PI / 2;
    chainring.position.set(-0.055, bb.y, bb.z);
    this.leanGroup.add(chainring);

    const rearCog = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.014, 16), darkMetalMat);
    rearCog.rotation.z = Math.PI / 2;
    rearCog.position.set(-0.055, rearHub.y, rearHub.z);
    this.leanGroup.add(rearCog);

    // Upper & lower chain spans
    this.leanGroup.add(
      createTubeBetween(
        new THREE.Vector3(-0.055, bb.y + 0.095, bb.z),
        new THREE.Vector3(-0.055, rearHub.y + 0.044, rearHub.z),
        0.008,
        darkMetalMat,
        6
      )
    );
    this.leanGroup.add(
      createTubeBetween(
        new THREE.Vector3(-0.055, bb.y - 0.095, bb.z),
        new THREE.Vector3(-0.055, rearHub.y - 0.044, rearHub.z),
        0.008,
        darkMetalMat,
        6
      )
    );

    // Crankset & self-leveling pedals
    this.crankGroup.position.copy(bb);
    const bbAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.14, 12), darkMetalMat);
    bbAxle.rotation.z = Math.PI / 2;
    this.crankGroup.add(bbAxle);

    // Left crank (+X, angle 0 -> +Y/+Z) & Right crank (-X, opposite)
    const leftCrankArm = createTubeBetween(
      new THREE.Vector3(0.075, 0, 0),
      new THREE.Vector3(0.075, this.crankRadius, 0),
      0.012,
      chromeMat
    );
    const rightCrankArm = createTubeBetween(
      new THREE.Vector3(-0.075, 0, 0),
      new THREE.Vector3(-0.075, -this.crankRadius, 0),
      0.012,
      chromeMat
    );
    this.crankGroup.add(leftCrankArm, rightCrankArm);

    this.leftPedal.position.set(0.115, this.crankRadius, 0);
    this.rightPedal.position.set(-0.115, -this.crankRadius, 0);
    this.buildPedal(this.leftPedal, darkMetalMat, chromeMat);
    this.buildPedal(this.rightPedal, darkMetalMat, chromeMat);
    this.crankGroup.add(this.leftPedal, this.rightPedal);
    this.leanGroup.add(this.crankGroup);

    // Front steering assembly (pivots around head tube axis)
    this.frontAssembly.position.copy(headTop);
    this.leanGroup.add(this.frontAssembly);

    const toFrontLocal = (v: THREE.Vector3) => v.clone().sub(headTop);
    const localHeadBottom = toFrontLocal(headBottom);
    const localFrontHub = toFrontLocal(frontHub);

    // Front fork blades
    for (const s of [-1, 1]) {
      this.frontAssembly.add(
        createTubeBetween(
          localHeadBottom.clone().add(new THREE.Vector3(s * 0.032, 0, 0)),
          localFrontHub.clone().add(new THREE.Vector3(s * 0.058, 0, 0)),
          0.015,
          frameMat
        )
      );
    }

    // Front wheel & fender
    this.frontWheel.position.copy(localFrontHub);
    this.buildSpokedWheel(this.frontWheel, tireMat, creamSidewallMat, chromeMat, darkMetalMat);
    this.frontAssembly.add(this.frontWheel);

    const frontFender = new THREE.Mesh(
      new THREE.TorusGeometry(this.wheelRadius + 0.032, 0.022, 10, 24, Math.PI * 0.72),
      frameMat
    );
    frontFender.position.copy(localFrontHub);
    frontFender.rotation.y = Math.PI / 2;
    frontFender.rotation.z = Math.PI * 0.25;
    frontFender.castShadow = true;
    this.frontAssembly.add(frontFender);

    // Stem & Swept Cruiser Handlebars
    const stemTop = new THREE.Vector3(0, 0.14, -0.02);
    this.frontAssembly.add(createTubeBetween(new THREE.Vector3(0, 0, 0), stemTop, 0.016, chromeMat));

    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.29, 0.15, -0.15),
      new THREE.Vector3(-0.22, 0.17, 0.02),
      new THREE.Vector3(0, 0.15, 0.03),
      new THREE.Vector3(0.22, 0.17, 0.02),
      new THREE.Vector3(0.29, 0.15, -0.15),
    ]);
    const handlebar = new THREE.Mesh(
      new THREE.TubeGeometry(barCurve, 28, 0.014, 10, false),
      chromeMat
    );
    handlebar.castShadow = true;
    this.frontAssembly.add(handlebar);

    // Leather grips
    for (const s of [-1, 1]) {
      const grip = createTubeBetween(
        new THREE.Vector3(s * 0.255, 0.16, -0.045),
        new THREE.Vector3(s * 0.295, 0.148, -0.165),
        0.02,
        leatherMat
      );
      this.frontAssembly.add(grip);
    }

    // Interactive Brass Bicycle Bell
    const bellBase = new THREE.Group();
    bellBase.position.set(-0.15, 0.185, 0.02);
    const bellDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.032, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      brassMat
    );
    bellDome.castShadow = true;
    bellBase.add(bellDome);
    this.bellHammer.position.set(0.028, 0.008, -0.015);
    const striker = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.008, 0.012), chromeMat);
    this.bellHammer.add(striker);
    bellBase.add(this.bellHammer);
    this.frontAssembly.add(bellBase);

    // Vintage Headlamp + Volumetric Light Cone + SpotLight
    const lampPos = new THREE.Vector3(0, -0.1, 0.16);
    const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.034, 0.085, 16), chromeMat);
    lampBody.rotation.x = Math.PI / 2;
    lampBody.position.copy(lampPos);
    lampBody.castShadow = true;
    this.frontAssembly.add(lampBody);

    this.headlampLensMat = new THREE.MeshStandardMaterial({
      color: '#fff6d1',
      emissive: '#ffdf85',
      emissiveIntensity: 0.4,
      roughness: 0.1,
    });
    const lampLens = new THREE.Mesh(new THREE.CircleGeometry(0.042, 16), this.headlampLensMat);
    lampLens.position.copy(lampPos).add(new THREE.Vector3(0, 0, 0.044));
    this.frontAssembly.add(lampLens);

    const coneGeo = new THREE.ConeGeometry(1.15, 5.4, 24, 1, true);
    coneGeo.translate(0, -2.7, 0);
    coneGeo.rotateX(-Math.PI / 2);
    const coneMat = new THREE.MeshBasicMaterial({
      color: '#ffe8a8',
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.headlampCone = new THREE.Mesh(coneGeo, coneMat);
    this.headlampCone.position.copy(lampPos).add(new THREE.Vector3(0, -0.02, 0.05));
    this.headlampCone.rotation.x = 0.12;
    this.frontAssembly.add(this.headlampCone);

    this.headlampLight = new THREE.SpotLight('#ffe49c', 0, 18, Math.PI / 5.5, 0.55, 1.3);
    this.headlampLight.position.copy(lampPos).add(new THREE.Vector3(0, 0, 0.06));
    const lightTarget = new THREE.Object3D();
    lightTarget.position.set(0, -0.65, 6.2);
    this.frontAssembly.add(lightTarget);
    this.headlampLight.target = lightTarget;
    this.frontAssembly.add(this.headlampLight);

    // Front Wicker Basket with Baguette, Fish & Custom Pier Plaque
    const basketGroup = new THREE.Group();
    basketGroup.position.set(0, 0.01, 0.21);
    const basketMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.19, 14), wickerMat);
    basketMesh.scale.set(1.2, 1.0, 0.85);
    basketMesh.castShadow = true;
    basketGroup.add(basketMesh);

    // Wicker rim
    const basketRim = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.016, 8, 20), wickerMat);
    basketRim.rotation.x = Math.PI / 2;
    basketRim.scale.set(1.2, 0.85, 1);
    basketRim.position.y = 0.092;
    basketGroup.add(basketRim);

    // Baguette peeking out
    const baguetteMat = new THREE.MeshStandardMaterial({ color: '#d89b49', roughness: 0.78 });
    const baguette = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.18, 6, 12), baguetteMat);
    baguette.position.set(0.07, 0.13, -0.01);
    baguette.rotation.set(0.15, 0.2, -0.35);
    baguette.castShadow = true;
    basketGroup.add(baguette);

    // Silver fish peeking out of basket
    const fishMat = new THREE.MeshStandardMaterial({
      color: '#9ad3e8',
      roughness: 0.22,
      metalness: 0.72,
    });
    const basketFish = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), fishMat);
    basketFish.scale.set(0.55, 0.85, 2.2);
    basketFish.position.set(-0.07, 0.12, 0.01);
    basketFish.rotation.set(-0.6, 0.2, 0.25);
    basketGroup.add(basketFish);

    // Custom AI-generated nameplate on basket front
    if (signTexture) {
      const plaqueMat = new THREE.MeshStandardMaterial({
        map: signTexture,
        roughness: 0.55,
      });
      const plaque = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.012), plaqueMat);
      plaque.position.set(0, 0.01, 0.135);
      plaque.rotation.x = -0.14;
      basketGroup.add(plaque);
    }

    this.frontAssembly.add(basketGroup);
  }

  private buildSpokedWheel(
    parent: THREE.Group,
    tireMat: THREE.Material,
    sidewallMat: THREE.Material,
    chromeMat: THREE.Material,
    hubMat: THREE.Material
  ): void {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(this.wheelRadius - 0.035, 0.038, 14, 36), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    parent.add(tire);

    // Whitewall accent rings
    for (const s of [-0.025, 0.025]) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(this.wheelRadius - 0.042, 0.013, 8, 32),
        sidewallMat
      );
      ring.rotation.y = Math.PI / 2;
      ring.position.x = s;
      parent.add(ring);
    }

    const rim = new THREE.Mesh(new THREE.TorusGeometry(this.wheelRadius - 0.068, 0.014, 10, 32), chromeMat);
    rim.rotation.y = Math.PI / 2;
    parent.add(rim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.11, 14), hubMat);
    hub.rotation.z = Math.PI / 2;
    parent.add(hub);

    // 14 crisp spokes
    const spokeGeo = new THREE.CylinderGeometry(0.0032, 0.0032, (this.wheelRadius - 0.072) * 2, 5);
    for (let i = 0; i < 7; i++) {
      const spoke = new THREE.Mesh(spokeGeo, chromeMat);
      spoke.rotation.x = (i / 7) * Math.PI;
      parent.add(spoke);
    }
  }

  private buildPedal(parent: THREE.Group, bodyMat: THREE.Material, axleMat: THREE.Material): void {
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 8), axleMat);
    axle.rotation.z = Math.PI / 2;
    parent.add(axle);

    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.022, 0.105), bodyMat);
    plate.castShadow = true;
    parent.add(plate);
  }

  public triggerBell(): void {
    this.bellTimer = 0.55;
  }

  public setNightMode(intensity: number): void {
    this.headlampLight.intensity = intensity * 14.0;
    this.headlampLensMat.emissiveIntensity = 0.4 + intensity * 3.2;
    (this.headlampCone.material as THREE.MeshBasicMaterial).opacity = intensity * 0.22;
    this.tailLightMat.emissiveIntensity = 0.7 + intensity * 2.8;
  }

  public update(dt: number, speedMps: number, steerAngle: number, leanAngle: number): void {
    // Accurate wheel rotation omega = v / R
    const wheelDelta = (speedMps / this.wheelRadius) * dt;
    this.rearWheel.rotation.x += wheelDelta;
    this.frontWheel.rotation.x += wheelDelta;

    // Pedaling cadence synced to speed
    const crankDelta = wheelDelta * 0.62;
    this.crankAngle += crankDelta;
    this.crankGroup.rotation.x = this.crankAngle;

    // Counter-rotate pedals so they stay flat/horizontal
    this.leftPedal.rotation.x = -this.crankAngle;
    this.rightPedal.rotation.x = -this.crankAngle;

    // Steering & lean
    this.frontAssembly.rotation.y = steerAngle;
    this.leanGroup.rotation.z = leanAngle;

    // Bell striker vibration
    if (this.bellTimer > 0) {
      this.bellTimer = Math.max(0, this.bellTimer - dt);
      this.bellHammer.rotation.y = Math.sin(this.bellTimer * 65) * 0.45;
    } else {
      this.bellHammer.rotation.y = 0;
    }
  }

  /**
   * Returns pedal center position in `leanGroup` local space for exact Pelican 2-bone IK.
   */
  public getPedalLocalPos(side: 'left' | 'right', target = new THREE.Vector3()): THREE.Vector3 {
    const sign = side === 'left' ? 1 : -1;
    const x = sign * 0.115;
    // Left crank starts at (0, +R, 0) rotated around X by +crankAngle:
    // y' = y*cos(a) - z*sin(a), z' = y*sin(a) + z*cos(a)
    const r = sign * this.crankRadius;
    const y = this.crankCenter.y + r * Math.cos(this.crankAngle) + 0.022;
    const z = this.crankCenter.z + r * Math.sin(this.crankAngle);
    return target.set(x, y, z);
  }
}
