import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';

const dracoLoader = new DRACOLoader();
dracoLoader.setDecoderPath('/draco/');

const loader = new GLTFLoader();
loader.setDRACOLoader(dracoLoader);

const texLoader = new THREE.TextureLoader();
const templateCache = new Map<string, Promise<THREE.Group | null>>();
const textureCache = new Map<string, THREE.Texture>();

function getCachedTex(url: string, isColor: boolean, rx: number, ry: number): THREE.Texture {
  const key = `${url}|${isColor}|${rx}|${ry}`;
  const existing = textureCache.get(key);
  if (existing) return existing;

  const tex = texLoader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  textureCache.set(key, tex);
  return tex;
}

/**
 * Creates a PBR MeshStandardMaterial backed by downloaded 1K Poly Haven diffuse, normal, and roughness maps.
 */
export function createPbrSkinMaterial(
  skinId: string,
  options: {
    repeatX?: number;
    repeatY?: number;
    color?: number;
    roughness?: number;
    metalness?: number;
    hasNormal?: boolean;
    hasRough?: boolean;
  } = {}
): THREE.MeshStandardMaterial {
  const {
    repeatX = 2,
    repeatY = 2,
    color = 0xffffff,
    roughness = 0.85,
    metalness = 0.04,
    hasNormal = true,
    hasRough = true,
  } = options;

  const base = `/textures/${skinId}`;
  const map = getCachedTex(`${base}/diff.jpg`, true, repeatX, repeatY);
  const normalMap = hasNormal ? getCachedTex(`${base}/nor.jpg`, false, repeatX, repeatY) : undefined;
  const roughnessMap = hasRough ? getCachedTex(`${base}/rough.jpg`, false, repeatX, repeatY) : undefined;

  return new THREE.MeshStandardMaterial({
    color,
    map,
    normalMap,
    normalScale: normalMap ? new THREE.Vector2(0.75, 0.75) : undefined,
    roughnessMap,
    roughness,
    metalness,
  });
}

/**
 * Loads a Poly Haven / CC0 GLTF model from /models/<id>/<id>_1k.gltf once,
 * enables shadow casting/receiving on all meshes, and returns a normalized clone.
 */
export function loadNormalizedModel(
  assetId: string,
  targetHeight: number,
  options: { centerXZ?: boolean; alignTop?: boolean } = {}
): Promise<THREE.Group | null> {
  const { centerXZ = true, alignTop = false } = options;

  let promise = templateCache.get(assetId);
  if (!promise) {
    promise = new Promise((resolve) => {
      loader.load(
        `/models/${assetId}/${assetId}_1k.gltf`,
        (gltf) => {
          const root = gltf.scene;
          root.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
            }
          });
          resolve(root);
        },
        undefined,
        () => resolve(null)
      );
    });
    templateCache.set(assetId, promise);
  }

  return promise.then((tpl) => {
    if (!tpl) return null;
    const clone = tpl.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = new THREE.Vector3();
    box.getSize(size);
    if (size.y <= 0.0001) return clone;

    const scale = targetHeight / size.y;
    clone.scale.multiplyScalar(scale);
    clone.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(clone);
    const center = new THREE.Vector3();
    scaledBox.getCenter(center);

    const wrapper = new THREE.Group();
    if (centerXZ) {
      clone.position.x -= center.x;
      clone.position.z -= center.z;
    }
    if (alignTop) {
      clone.position.y -= scaledBox.max.y;
    } else {
      clone.position.y -= scaledBox.min.y;
    }
    wrapper.add(clone);
    return wrapper;
  });
}
