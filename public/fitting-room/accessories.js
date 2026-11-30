import * as THREE from 'three';
import { createGarmentMaterial, createHardwareMaterial } from './materials.js';

function tagSubtree(root, productId, layerRank) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.userData.productId = productId;
      o.userData.layerRank = layerRank;
    }
  });
}

/**
 * Builds sculpted Layer 05 Finishing Pieces (`w-taupe-tote`, `utility-twill-cap`, `ribbed-knit-marvin`)
 * attached directly onto animated MakeHuman skeleton bones (`head` or `upperarm_r`) so they follow
 * breathing, head turns, and runway walk motion seamlessly.
 */
export function buildBoneMountedAccessory({
  product,
  spec,
  swatch,
  skeleton,
  restPoseMap = null,
  maxAnisotropy = 4,
  shadowsEnabled = true,
}) {
  const colorHex = (swatch && swatch.hex) || spec.baseColor;
  const accentHex = spec.accentColor || '#C5A86E';

  const group = new THREE.Group();
  group.name = `acc-${product.id}`;

  const primaryMat = createGarmentMaterial(spec.materialType, colorHex, maxAnisotropy);
  const accentMat = createGarmentMaterial(spec.materialType, accentHex, maxAnisotropy);
  const metalMat = createHardwareMaterial('#C8AD70');

  let targetBoneName = 'head';

  if (spec.accessoryType === 'tote') {
    targetBoneName = 'clavicle_r';
    const rp = restPoseMap ? restPoseMap.get(targetBoneName) : null;
    const worldInv = rp && rp.worldQuatInv ? rp.worldQuatInv : new THREE.Quaternion();

    // rootPivot is aligned directly to character world space (+Y UP, -X right outward, +Z forward)
    // Positioned in bone-local frame at right shoulder strap saddle [-0.145, +0.036, -0.002] from clavicle_r
    const rootPivot = new THREE.Group();
    rootPivot.position.set(-0.145, 0.036, -0.002).applyQuaternion(worldInv);
    rootPivot.quaternion.copy(worldInv);

    // Sculpted Pebbled Leather Body hanging DOWNWARD (-Y) at hip level slightly outside right arm/coat
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-0.135, -0.155);
    bodyShape.lineTo(0.135, -0.155);
    bodyShape.lineTo(0.156, 0.15);
    bodyShape.lineTo(-0.156, 0.15);
    bodyShape.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.105,
      bevelEnabled: true,
      bevelThickness: 0.011,
      bevelSize: 0.009,
      bevelSegments: 3,
    });
    bodyGeo.translate(0, 0, -0.0525);
    const bagBody = new THREE.Mesh(bodyGeo, primaryMat);
    bagBody.position.set(-0.088, -0.37, 0.01);
    bagBody.rotation.y = Math.PI * 0.48;
    bagBody.rotation.z = -0.06; // subtle gravity hang outward past hip/coat
    bagBody.castShadow = shadowsEnabled;
    bagBody.receiveShadow = shadowsEnabled;
    rootPivot.add(bagBody);

    // Top gusset trim & clasp plate
    const trimMesh = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.016, 0.315), accentMat);
    trimMesh.position.set(-0.082, -0.22, 0.01);
    rootPivot.add(trimMesh);

    const claspPlate = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.02, 0.014), metalMat);
    claspPlate.position.set(-0.14, -0.255, 0.01);
    rootPivot.add(claspPlate);

    // Arched leather straps looping cleanly over the right shoulder saddle
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.082, -0.225, 0.075),
      new THREE.Vector3(-0.052, -0.08, 0.068),
      new THREE.Vector3(0.0, 0.022, 0.012),
      new THREE.Vector3(-0.032, -0.08, -0.06),
      new THREE.Vector3(-0.082, -0.225, -0.065),
    ]);
    const strapMesh = new THREE.Mesh(
      new THREE.TubeGeometry(strapCurve, 28, 0.008, 8, false),
      accentMat
    );
    strapMesh.castShadow = shadowsEnabled;
    rootPivot.add(strapMesh);

    // Brass strap D-rings
    for (const zOff of [-0.065, 0.075]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0028, 8, 16), metalMat);
      ring.position.set(-0.082, -0.225, zOff);
      ring.rotation.y = Math.PI / 2;
      rootPivot.add(ring);
    }

    group.add(rootPivot);
  } else if (spec.accessoryType === 'cap') {
    targetBoneName = 'head';
    const rp = restPoseMap ? restPoseMap.get(targetBoneName) : null;
    const worldInv = rp && rp.worldQuatInv ? rp.worldQuatInv : new THREE.Quaternion();

    const crownPivot = new THREE.Group();
    crownPivot.position.set(0, 0.088, 0.008).applyQuaternion(worldInv);
    crownPivot.quaternion.copy(worldInv).multiply(
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.06, 0, 0))
    );
    crownPivot.scale.setScalar(1.03);

    // 6-panel dome shell
    const domeGeo = new THREE.SphereGeometry(0.096, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.56);
    domeGeo.scale(0.95, 0.92, 1.08);
    const dome = new THREE.Mesh(domeGeo, primaryMat);
    dome.castShadow = shadowsEnabled;
    crownPivot.add(dome);

    // Top crown covered button
    const button = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 8), accentMat);
    button.position.set(0, 0.088, 0);
    crownPivot.add(button);

    // Curved utility peak visor extending cleanly forward (+Z)
    const brimShape = new THREE.Shape();
    brimShape.absarc(0, 0, 0.092, Math.PI * 0.14, Math.PI * 0.86, false);
    brimShape.absarc(0, 0.018, 0.072, Math.PI * 0.86, Math.PI * 0.14, true);
    brimShape.closePath();
    const brimGeo = new THREE.ExtrudeGeometry(brimShape, {
      depth: 0.0045,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    });
    brimGeo.rotateX(Math.PI / 2);
    const pos = brimGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const bendY = -0.014 * (x / 0.092) * (x / 0.092) - 0.025 * Math.max(0, z - 0.05);
      pos.setY(i, pos.getY(i) + bendY);
    }
    brimGeo.computeVertexNormals();
    const visor = new THREE.Mesh(brimGeo, accentMat);
    visor.position.set(0, -0.006, 0.075);
    visor.castShadow = shadowsEnabled;
    crownPivot.add(visor);

    const band = new THREE.Mesh(
      new THREE.TorusGeometry(0.093, 0.006, 8, 28),
      accentMat
    );
    band.rotation.x = Math.PI / 2;
    band.scale.set(0.95, 1.08, 1);
    crownPivot.add(band);

    group.add(crownPivot);
  } else {
    targetBoneName = 'head';
    const rp = restPoseMap ? restPoseMap.get(targetBoneName) : null;
    const worldInv = rp && rp.worldQuatInv ? rp.worldQuatInv : new THREE.Quaternion();

    const crownPivot = new THREE.Group();
    crownPivot.position.set(0, 0.086, 0.006).applyQuaternion(worldInv);
    crownPivot.quaternion.copy(worldInv).multiply(
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.07, 0, 0))
    );
    crownPivot.scale.setScalar(1.03);

    const domeGeo = new THREE.SphereGeometry(0.098, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.58);
    domeGeo.scale(0.96, 1.06, 1.08);
    const dome = new THREE.Mesh(domeGeo, primaryMat);
    dome.castShadow = shadowsEnabled;
    crownPivot.add(dome);

    const cuffGeo = new THREE.CylinderGeometry(0.099, 0.101, 0.044, 28, 1, false);
    cuffGeo.scale(0.96, 1, 1.08);
    const cuff = new THREE.Mesh(cuffGeo, accentMat);
    cuff.position.set(0, 0.012, 0);
    cuff.castShadow = shadowsEnabled;
    crownPivot.add(cuff);

    group.add(crownPivot);
  }

  tagSubtree(group, product.id, spec.layerRank);

  const bone = skeleton ? skeleton.bones.find((b) => b.name === targetBoneName) : null;
  if (bone) {
    bone.add(group);
  }

  return {
    group,
    productId: product.id,
    layerRank: spec.layerRank,
    setColor(hex) {
      const c = new THREE.Color(hex);
      primaryMat.color.copy(c);
      if (primaryMat.sheenColor) {
        primaryMat.sheenColor.copy(c).lerp(new THREE.Color('#ffffff'), 0.45);
      }
      primaryMat.needsUpdate = true;
    },
    setHighlight(on) {
      primaryMat.emissive.set(on ? '#9A7D56' : '#000000');
      primaryMat.emissiveIntensity = on ? 0.25 : 0;
      accentMat.emissive.set(on ? '#9A7D56' : '#000000');
      accentMat.emissiveIntensity = on ? 0.2 : 0;
    },
    dispose() {
      if (group.parent) group.parent.remove(group);
      group.traverse((o) => {
        if (o.isMesh && o.geometry) o.geometry.dispose();
      });
      primaryMat.dispose();
      accentMat.dispose();
      metalMat.dispose();
    },
  };
}
