import * as THREE from 'three';

const _vWorldChild = new THREE.Vector3();
const _vWorldParent = new THREE.Vector3();
const _vDelta = new THREE.Vector3();
const _qParentWorld = new THREE.Quaternion();
const _qParentInv = new THREE.Quaternion();
const _qLocalNew = new THREE.Quaternion();
const _qDelta = new THREE.Quaternion();
const _qRootInv = new THREE.Quaternion();
const _vRootPos = new THREE.Vector3();

/**
 * Pure helper: computes world positions for every bone from `base_body.joints.json`
 * given normalized MakeHuman morph weights.
 */
export function computeMorphedWorldJoints(jointsData, morphWeights = {}) {
  const result = {};
  if (!jointsData || !jointsData.bones) return result;

  const restBones = jointsData.bones;
  const morphDeltas = jointsData.morphs || {};

  for (const [boneName, restXYZ] of Object.entries(restBones)) {
    let x = restXYZ[0];
    let y = restXYZ[1];
    let z = restXYZ[2];
    for (const [mName, w] of Object.entries(morphWeights)) {
      if (!w) continue;
      const dMap = morphDeltas[mName];
      const delta = dMap && dMap[boneName];
      if (delta) {
        x += w * delta[0];
        y += w * delta[1];
        z += w * delta[2];
      }
    }
    result[boneName] = [x, y, z];
  }
  return result;
}

/**
 * Captures each bone's pristine glTF rest local rotation/position + rest parent world quaternion
 * once on model load so morphing and animation retargeting never drift.
 */
export function captureRestSkeletonPose(rootObject, skeleton) {
  rootObject.updateMatrixWorld(true);
  const restPose = new Map();
  for (const bone of skeleton.bones) {
    const parentWorldQuat = new THREE.Quaternion();
    if (bone.parent) {
      bone.parent.getWorldQuaternion(parentWorldQuat);
    }
    const worldQuat = parentWorldQuat.clone().multiply(bone.quaternion);
    restPose.set(bone.name, {
      localPosition: bone.position.clone(),
      localQuaternion: bone.quaternion.clone(),
      parentWorldQuat,
      parentWorldInv: parentWorldQuat.clone().invert(),
      worldQuat,
      worldQuatInv: worldQuat.clone().invert(),
    });
  }
  return restPose;
}

/**
 * Updates `masterSkeleton` bone local translations to match morphed MakeHuman joint positions,
 * resets bones cleanly to rest pose before computing `calculateInverses()`, then restores current pose.
 */
export function applyMorphToRig({
  rootGroup,
  bodyGroup,
  bodySkinnedMeshes = [],
  attachedMeshes = [],
  masterSkeleton,
  restPoseMap,
  jointsData,
  morphWeights = {},
  plinthTopY = 0.04,
}) {
  const allMeshes = [...bodySkinnedMeshes, ...attachedMeshes];

  // 1. Apply identical morph weights onto every skin/eye/brow/clothing/hair SkinnedMesh
  for (const mesh of allMeshes) {
    if (!mesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) continue;
    const dict = mesh.morphTargetDictionary;
    const inf = mesh.morphTargetInfluences;
    inf.fill(0);
    for (const [name, val] of Object.entries(morphWeights)) {
      const idx = dict[name];
      if (idx !== undefined && val) {
        inf[idx] = val;
      }
    }
  }

  // 2. Sync skeleton bone offsets cleanly in rest pose and recompute inverse bind matrices
  if (masterSkeleton && restPoseMap && jointsData) {
    const worldJoints = computeMorphedWorldJoints(jointsData, morphWeights);

    // Temporarily restore rest rotations so inverse bind matrices match exact morphed geometry
    const savedRotations = masterSkeleton.bones.map((b) => b.quaternion.clone());
    const savedPositions = masterSkeleton.bones.map((b) => b.position.clone());

    for (const bone of masterSkeleton.bones) {
      const rp = restPoseMap.get(bone.name);
      if (rp) {
        bone.quaternion.copy(rp.localQuaternion);
      }
    }

    for (const bone of masterSkeleton.bones) {
      const pChild = worldJoints[bone.name];
      const rp = restPoseMap.get(bone.name);
      if (!pChild || !rp) continue;

      if (!bone.parent || !worldJoints[bone.parent.name]) {
        bone.position.set(pChild[0], pChild[1], pChild[2]);
      } else {
        const pParent = worldJoints[bone.parent.name];
        _vWorldChild.set(pChild[0], pChild[1], pChild[2]);
        _vWorldParent.set(pParent[0], pParent[1], pParent[2]);
        _vDelta.subVectors(_vWorldChild, _vWorldParent);
        _vDelta.applyQuaternion(rp.parentWorldInv);
        bone.position.copy(_vDelta);
      }
    }

    // Store updated morphed pelvis rest local position for root-motion animation tracks
    const pelvisBone = masterSkeleton.bones.find((b) => b.name === 'pelvis');
    if (pelvisBone) {
      const prp = restPoseMap.get('pelvis');
      if (prp) prp.morphedLocalPosition = pelvisBone.position.clone();
    }

    bodyGroup.updateMatrixWorld(true);
    masterSkeleton.calculateInverses();

    // Ground the whole figure cleanly onto plinthTopY using ball_l / foot morphed Y height
    const ballPos = worldJoints.ball_l || worldJoints.ball_r || worldJoints.foot_l;
    const minSoleWorldY = ballPos ? ballPos[1] - 0.015 : 0;
    if (rootGroup) {
      rootGroup.position.y = Number((plinthTopY - minSoleWorldY).toFixed(4));
    }

    // Restore active animation pose onto the newly positioned bones
    masterSkeleton.bones.forEach((b, i) => {
      b.quaternion.copy(savedRotations[i]);
      if (b.name === 'pelvis' && savedPositions[i]) {
        // Keep pelvis local X/Z morph shift; mixer will drive Y/sway on next update
      }
    });
  }
}

/**
 * Rebinds an external MakeHuman clothing/hair SkinnedMesh so its bone references point directly
 * at `masterSkeleton` bones (shared skeleton animation & morph syncing with zero bone duplication).
 */
export function bindSkinnedMeshToMasterSkeleton(skinnedMesh, masterSkeleton) {
  if (!skinnedMesh || !skinnedMesh.isSkinnedMesh || !masterSkeleton) return;
  const masterByName = new Map(masterSkeleton.bones.map((b) => [b.name, b]));
  const localBones = skinnedMesh.skeleton ? skinnedMesh.skeleton.bones : [];
  const reboundBones = localBones.map((b) => masterByName.get(b.name) || b);
  const newSkeleton = new THREE.Skeleton(reboundBones, masterSkeleton.boneInverses.slice(0, reboundBones.length));
  skinnedMesh.bind(newSkeleton, skinnedMesh.bindMatrix);
  // Keep geometry bounding frustum generous when animated/morphed
  skinnedMesh.frustumCulled = false;
}

/**
 * Builds a Three.js `AnimationClip` from `animations/*.json` using exact rest-world quaternion conjugation:
 * `q_localNew = inv(q_parentWorldRest) * q_delta * q_parentWorldRest * q_localRest`
 * and Root-local pelvis sway/bounce from `clipJson.root`.
 */
export function buildAnimationClipFromJson(clipJson, boneMap, restPoseMap, sampleStep = 1) {
  if (!clipJson || !clipJson.joints) return null;

  const fps = clipJson.fps || 60;
  const rawFrames = clipJson.frames || 60;
  const step = Math.max(1, sampleStep);
  const indices = [];
  for (let i = 0; i < rawFrames; i += step) indices.push(i);
  if (indices[indices.length - 1] !== rawFrames - 1) indices.push(rawFrames - 1);

  const times = indices.map((f) => f / fps);
  const tracks = [];
  const effectiveMap = clipJson.boneMap || boneMap || {};

  for (const [canonName, frames] of Object.entries(clipJson.joints)) {
    const mpfbName = effectiveMap[canonName];
    if (!mpfbName || !Array.isArray(frames) || frames.length === 0) continue;
    const rp = restPoseMap.get(mpfbName);
    if (!rp) continue;

    const values = new Float32Array(indices.length * 4);
    for (let k = 0; k < indices.length; k++) {
      const fIdx = Math.min(frames.length - 1, indices[k]);
      const [qx, qy, qz, qw] = frames[fIdx];
      _qDelta.set(qx, qy, qz, qw).normalize();

      // Exact rest-world conjugation -> local bone space
      _qLocalNew
        .copy(rp.parentWorldInv)
        .multiply(_qDelta)
        .multiply(rp.parentWorldQuat)
        .multiply(rp.localQuaternion)
        .normalize();

      const base = k * 4;
      values[base] = _qLocalNew.x;
      values[base + 1] = _qLocalNew.y;
      values[base + 2] = _qLocalNew.z;
      values[base + 3] = _qLocalNew.w;
    }

    tracks.push(new THREE.QuaternionKeyframeTrack(`${mpfbName}.quaternion`, times, values));
  }

  // Pelvis root motion (world [dx, dy, dz] sway/bounce mapped into Root-local space)
  if (Array.isArray(clipJson.root) && clipJson.root.length > 0 && restPoseMap.has('pelvis')) {
    const pelvisRest = restPoseMap.get('pelvis');
    const rootRp = restPoseMap.get('Root');
    const baseLocalPos = pelvisRest.morphedLocalPosition || pelvisRest.localPosition;
    // Root inverse converts world delta -> Root-local offset
    if (rootRp) {
      _qRootInv.copy(rootRp.localQuaternion).invert();
    } else {
      _qRootInv.set(Math.SQRT1_2, 0, 0, Math.SQRT1_2);
    }

    const posValues = new Float32Array(indices.length * 3);
    for (let k = 0; k < indices.length; k++) {
      const fIdx = Math.min(clipJson.root.length - 1, indices[k]);
      const [dx, dy, dz] = clipJson.root[fIdx];
      _vRootPos.set(dx, dy, dz).applyQuaternion(_qRootInv).add(baseLocalPos);
      posValues[k * 3] = _vRootPos.x;
      posValues[k * 3 + 1] = _vRootPos.y;
      posValues[k * 3 + 2] = _vRootPos.z;
    }
    tracks.push(new THREE.VectorKeyframeTrack('pelvis.position', times, posValues));
  }

  const clip = new THREE.AnimationClip(clipJson.name || 'clip', clipJson.duration || (rawFrames - 1) / fps, tracks);
  return clip;
}
