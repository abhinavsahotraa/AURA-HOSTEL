import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { motion } from 'framer-motion';
import { Layers, RotateCcw, Eye, Building2, Compass } from 'lucide-react';
import type { Hostel, Room } from '../types';
import { BedSlots, formatINR } from './MotionPrimitives';
import { createPbrSkinMaterial, loadNormalizedModel } from '../lib/models3d';

interface Hostel3DViewportProps {
  hostels: Hostel[];
  rooms: Room[];
  selectedRoomId: number | null;
  onSelectRoom: (room: Room) => void;
  heightClass?: string;
}

const HOSTEL_OFFSETS: Record<number, { x: number; z: number; labelHex: string; skinId: string; tint: number; finHex: number }> = {
  1: { x: -5.5, z: 0.4, labelHex: '#1B4D3E', skinId: 'brown_planks_05', tint: 0xf3e4d3, finHex: 0x3f2e21 }, // Maple Boys: Cedar Timber
  2: { x: 0, z: -1.6, labelHex: '#B45309', skinId: 'clay_plaster', tint: 0xfaf5ec, finHex: 0x5c4938 },     // Cedar Girls: Limestone Plaster
  3: { x: 5.5, z: 0.6, labelHex: '#1E3A8A', skinId: 'red_brick', tint: 0xf2d9d2, finHex: 0x27272a },        // Pine Boys: Brick Masonry
};

function statusHex(room: Room): number {
  if (room.room_status === 'MAINTENANCE') return 0xdc2626;
  if (room.room_status === 'FULL' || room.available_beds === 0) return 0x2563eb;
  if (room.occupied_beds > 0) return 0xd97706;
  return 0x15803d;
}

export function Hostel3DViewport({
  hostels,
  rooms,
  selectedRoomId,
  onSelectRoom,
  heightClass = 'h-[380px] sm:h-[440px]',
}: Hostel3DViewportProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [focusWing, setFocusWing] = useState<'all' | number>('all');
  const [exploded, setExploded] = useState(false);
  const [hoveredRoom, setHoveredRoom] = useState<Room | null>(null);

  const roomsRef = useRef<Room[]>(rooms);
  roomsRef.current = rooms;
  const onSelectRef = useRef(onSelectRoom);
  onSelectRef.current = onSelectRoom;

  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const explodedRef = useRef(exploded);
  explodedRef.current = exploded;
  const selectedIdRef = useRef(selectedRoomId);
  selectedIdRef.current = selectedRoomId;

  const selectedRoom = useMemo(
    () => rooms.find((r) => r.room_id === selectedRoomId) || hoveredRoom || null,
    [rooms, selectedRoomId, hoveredRoom]
  );

  useEffect(() => {
    const controls = controlsRef.current;
    const camera = cameraRef.current;
    if (!controls || !camera) return;
    if (focusWing === 'all') {
      controls.target.set(0, 1.8, 0);
      camera.position.set(11.8, 9.2, 14.0);
      controls.autoRotate = true;
    } else {
      const off = HOSTEL_OFFSETS[focusWing] || { x: 0, z: 0 };
      controls.target.set(off.x, 1.8, off.z);
      camera.position.set(off.x + 5.6, 5.2, off.z + 6.8);
      controls.autoRotate = false;
    }
    controls.update();
  }, [focusWing]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefece4);
    scene.fog = new THREE.Fog(0xefece4, 28, 52);

    const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(11.8, 9.2, 14.0);
    cameraRef.current = camera;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.65;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.06;
    controls.minDistance = 5.5;
    controls.maxDistance = 24;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.5;
    controls.target.set(0, 1.8, 0);
    controlsRef.current = controls;

    const hemi = new THREE.HemisphereLight(0xffffff, 0xc7c3b8, 0.85);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfffbeb, 2.2);
    sun.position.set(14, 22, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.camera.left = -16;
    sun.shadow.camera.right = 16;
    sun.shadow.camera.top = 16;
    sun.shadow.camera.bottom = -16;
    scene.add(sun);

    // Real PBR Grass Lawn Skin & Stone Paving Walkways
    const grassMat = createPbrSkinMaterial('grass_ground', { repeatX: 10, repeatY: 8, color: 0xd9e8cf, roughness: 0.92 });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(46, 34), grassMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    const stoneMainMat = createPbrSkinMaterial('precast_stone_paving', { repeatX: 8, repeatY: 1, color: 0xf4f1ea, roughness: 0.8 });
    const stonePlinthMat = createPbrSkinMaterial('precast_stone_paving', { repeatX: 3, repeatY: 3, color: 0xeae6dc, roughness: 0.75 });
    const mainWalk = new THREE.Mesh(new RoundedBoxGeometry(15.5, 0.07, 1.25, 2, 0.02), stoneMainMat);
    mainWalk.position.set(0, 0.035, 3.1);
    mainWalk.receiveShadow = true;
    scene.add(mainWalk);

    const stoneSpurMat = createPbrSkinMaterial('precast_stone_paving', { repeatX: 1, repeatY: 2, color: 0xf4f1ea, roughness: 0.8 });
    [-5.5, 0, 5.5].forEach((wx, i) => {
      const zTarget = i === 1 ? -1.6 : 0.5;
      const len = 3.1 - zTarget;
      const spur = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.06, len, 2, 0.02), stoneSpurMat);
      spur.position.set(wx, 0.03, zTarget + len / 2);
      spur.receiveShadow = true;
      scene.add(spur);
    });

    const roofSlateMat = createPbrSkinMaterial('roof_slates_02', { repeatX: 3, repeatY: 3, color: 0xcbd5e1, roughness: 0.58, metalness: 0.12 });
    const solarMat = new THREE.MeshPhysicalMaterial({ color: 0x1e3a8a, roughness: 0.16, metalness: 0.65, clearcoat: 0.75 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      roughness: 0.08,
      metalness: 0.12,
      transmission: 0.25,
      transparent: true,
      opacity: 0.82,
    });

    const facadeSkins: Record<number, THREE.MeshStandardMaterial> = {
      1: createPbrSkinMaterial('brown_planks_05', { repeatX: 2, repeatY: 1, color: 0xf5e8d8, roughness: 0.72 }),
      2: createPbrSkinMaterial('clay_plaster', { repeatX: 2, repeatY: 1, color: 0xfaf6ee, roughness: 0.82 }),
      3: createPbrSkinMaterial('red_brick', { repeatX: 2, repeatY: 1, color: 0xf2dbd4, roughness: 0.8 }),
    };

    const roofGroups: { group: THREE.Group; baseY: number; topFloor: number }[] = [];
    const hostelMeta: Record<number, { title: string; floors: number }> = {
      1: { title: 'MAPLE BOYS HOSTEL', floors: 3 },
      2: { title: 'CEDAR GIRLS HOSTEL', floors: 3 },
      3: { title: 'PINE BOYS HOSTEL', floors: 2 },
    };

    const makeTitleSprite = (label: string, borderCss: string) => {
      const c = document.createElement('canvas');
      c.width = 420;
      c.height = 76;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(6, 6, 408, 64, 18);
      ctx.fill();
      ctx.strokeStyle = borderCss;
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#18181B';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 210, 39);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
      sp.scale.set(3.2, 0.58, 1);
      return sp;
    };

    Object.entries(HOSTEL_OFFSETS).forEach(([idStr, off]) => {
      const hId = Number(idStr);
      const info = hostelMeta[hId] || { title: 'HOSTEL', floors: 3 };
      const facadeMat = facadeSkins[hId];
      const finMat = new THREE.MeshStandardMaterial({ color: off.finHex, roughness: 0.52, metalness: 0.18 });

      const plinth = new THREE.Mesh(new RoundedBoxGeometry(4.5, 0.24, 3.9, 3, 0.05), stonePlinthMat);
      plinth.position.set(off.x, 0.12, off.z);
      plinth.receiveShadow = true;
      plinth.castShadow = true;
      scene.add(plinth);

      // Central Elevator / Stair Core
      const coreH = info.floors * 1.14 + 0.35;
      const core = new THREE.Mesh(new RoundedBoxGeometry(0.95, coreH, 3.3, 2, 0.03), facadeMat);
      core.position.set(off.x, coreH / 2 + 0.22, off.z);
      core.castShadow = true;
      core.receiveShadow = true;
      scene.add(core);

      // Glass Atrium Lobby
      const lobby = new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.88, 0.72, 2, 0.02), glassMat);
      lobby.position.set(off.x, 0.68, off.z + 1.84);
      lobby.castShadow = true;
      scene.add(lobby);

      const canopy = new THREE.Mesh(new RoundedBoxGeometry(2.1, 0.09, 0.96, 2, 0.02), finMat);
      canopy.position.set(off.x, 1.15, off.z + 1.9);
      canopy.castShadow = true;
      scene.add(canopy);

      // Architectural Floor Slabs
      for (let f = 1; f <= info.floors; f++) {
        const slab = new THREE.Mesh(new RoundedBoxGeometry(4.1, 0.09, 3.5, 2, 0.02), stonePlinthMat);
        slab.position.set(off.x, 0.24 + (f - 1) * 1.14, off.z);
        slab.castShadow = true;
        slab.receiveShadow = true;
        scene.add(slab);
      }

      // Roof Deck with Real Slate Tile Skin & Solar Array
      const roofGroup = new THREE.Group();
      const roofBaseY = 0.32 + info.floors * 1.14;
      roofGroup.position.set(off.x, roofBaseY, off.z);

      const roofDeck = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.16, 3.6, 2, 0.03), roofSlateMat);
      roofDeck.castShadow = true;
      roofDeck.receiveShadow = true;
      roofGroup.add(roofDeck);

      const skylight = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.18, 0.8, 2, 0.03), glassMat);
      skylight.position.set(0, 0.14, 0);
      roofGroup.add(skylight);

      for (let s = -1; s <= 1; s += 2) {
        const solar = new THREE.Mesh(new RoundedBoxGeometry(1.25, 0.05, 0.95, 2, 0.01), solarMat);
        solar.position.set(s * 1.18, 0.18, -0.55);
        solar.rotation.x = 0.26;
        solar.castShadow = true;
        roofGroup.add(solar);
      }

      const sprite = makeTitleSprite(info.title, off.labelHex);
      sprite.position.set(0, 0.98, 0);
      roofGroup.add(sprite);
      scene.add(roofGroup);
      roofGroups.push({ group: roofGroup, baseY: roofBaseY, topFloor: info.floors });
    });

    let disposed = false;
    const treePositions: [number, number, number][] = [
      [-8.5, 0, 1.8], [-8.1, 0, -1.8], [-2.85, 0, 2.2], [2.75, 0, 2.1],
      [8.4, 0, 1.7], [8.1, 0, -1.5], [-2.75, 0, -2.8], [2.85, 0, -2.7],
    ];
    treePositions.forEach(([tx, ty, tz], idx) => {
      const treeAsset = idx % 2 === 0 ? 'tree_campus' : 'tree_oak';
      loadNormalizedModel(treeAsset, 2.35 + (idx % 3) * 0.3).then((tree) => {
        if (!tree || disposed) return;
        tree.position.set(tx, ty, tz);
        tree.rotation.y = idx * 1.1;
        scene.add(tree);
      });
    });

    [-4.6, 0, 4.6].forEach((lx) => {
      loadNormalizedModel('street_lamp_01', 1.95).then((lamp) => {
        if (!lamp || disposed) return;
        lamp.position.set(lx, 0, 3.85);
        scene.add(lamp);
      });
    });

    // Architectural Room Suites wearing real facade skins + status trim indicator
    const roomMeshes: {
      group: THREE.Group;
      hitMesh: THREE.Mesh;
      statusMat: THREE.MeshStandardMaterial;
      pin: THREE.Mesh;
      roomId: number;
      baseY: number;
      floorNumber: number;
    }[] = [];

    const roomsByHostelAndFloor = new Map<string, Room[]>();
    for (const r of roomsRef.current) {
      const key = `${r.hostel_id}-${r.floor_number}`;
      if (!roomsByHostelAndFloor.has(key)) roomsByHostelAndFloor.set(key, []);
      roomsByHostelAndFloor.get(key)!.push(r);
    }

    const suiteGeo = new RoundedBoxGeometry(1.34, 0.86, 1.2, 2, 0.04);
    const windowStripGeo = new RoundedBoxGeometry(1.06, 0.44, 1.24, 1, 0.01);
    const statusBandGeo = new RoundedBoxGeometry(1.38, 0.11, 1.24, 2, 0.02);
    const finGeo = new THREE.BoxGeometry(0.05, 0.84, 0.08);
    const pinGeo = new THREE.OctahedronGeometry(0.18, 0);

    roomsByHostelAndFloor.forEach((floorRooms) => {
      floorRooms.forEach((room, idx) => {
        const off = HOSTEL_OFFSETS[room.hostel_id] || HOSTEL_OFFSETS[1];
        const facadeMat = facadeSkins[room.hostel_id] || facadeSkins[1];
        const finMat = new THREE.MeshStandardMaterial({ color: off.finHex, roughness: 0.55 });
        const count = floorRooms.length;
        const cols = Math.min(count, 2);
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const x = off.x + (col === 0 ? -1.18 : 1.18);
        const z = off.z + (row - (Math.ceil(count / cols) - 1) / 2) * 1.5;
        const baseY = 0.74 + (room.floor_number - 1) * 1.14;

        const group = new THREE.Group();
        group.position.set(x, baseY, z);

        // Real Brick / Cedar / Limestone Architectural Body!
        const bodyMesh = new THREE.Mesh(suiteGeo, facadeMat);
        bodyMesh.castShadow = true;
        bodyMesh.receiveShadow = true;
        bodyMesh.userData = { roomId: room.room_id };
        group.add(bodyMesh);

        // Reflective Glass Window Strip
        const winMesh = new THREE.Mesh(windowStripGeo, glassMat);
        winMesh.userData = { roomId: room.room_id };
        group.add(winMesh);

        // Architectural Status Parapet Trim Band (Cleanly shows SQL Empty/Partial/Full/Maint)
        const statusMat = new THREE.MeshStandardMaterial({
          color: statusHex(room),
          roughness: 0.35,
          metalness: 0.15,
        });
        const statusBand = new THREE.Mesh(statusBandGeo, statusMat);
        statusBand.position.y = -0.36;
        statusBand.userData = { roomId: room.room_id };
        group.add(statusBand);

        // Timber/Bronze Louver Fins
        [-0.48, 0, 0.48].forEach((fx) => {
          const finF = new THREE.Mesh(finGeo, finMat);
          finF.position.set(fx, 0, 0.62);
          group.add(finF);
          const finB = finF.clone();
          finB.position.set(fx, 0, -0.62);
          group.add(finB);
        });

        const pinMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25, visible: false });
        const pin = new THREE.Mesh(pinGeo, pinMat);
        pin.position.set(0, 0.85, 0);
        group.add(pin);

        scene.add(group);
        roomMeshes.push({ group, hitMesh: bodyMesh, statusMat, pin, roomId: room.room_id, baseY, floorNumber: room.floor_number });
      });
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
      controls.autoRotate = false;
    };

    const onMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(roomMeshes.map((r) => r.hitMesh));
      if (hits.length > 0) {
        const rid = hits[0].object.userData.roomId;
        setHoveredRoom(roomsRef.current.find((r) => r.room_id === rid) || null);
        renderer.domElement.style.cursor = 'pointer';
      } else {
        setHoveredRoom(null);
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(roomMeshes.map((r) => r.hitMesh));
        if (hits.length > 0) {
          const rid = hits[0].object.userData.roomId;
          const found = roomsRef.current.find((r) => r.room_id === rid);
          if (found) onSelectRef.current(found);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    let clock = 0;

    const animate = () => {
      clock += 0.016;
      controls.update();

      for (const rg of roofGroups) {
        const targetRoofY = rg.baseY + (explodedRef.current ? rg.topFloor * 0.72 : 0);
        rg.group.position.y += (targetRoofY - rg.group.position.y) * 0.12;
      }

      for (const item of roomMeshes) {
        const live = roomsRef.current.find((r) => r.room_id === item.roomId);
        const isSel = item.roomId === selectedIdRef.current;
        const targetY = item.baseY + (explodedRef.current ? (item.floorNumber - 1) * 0.72 : 0);
        item.group.position.y += (targetY - item.group.position.y) * 0.12;
        item.pin.position.y = 0.85 + Math.sin(clock * 4) * 0.06;
        item.pin.rotation.y += 0.04;

        if (live) {
          item.statusMat.color.setHex(statusHex(live));
          item.group.scale.setScalar(isSel ? 1.07 : 1.0);
          (item.pin.material as THREE.MeshStandardMaterial).visible = isSel;
        }
      }

      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      pmrem.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [rooms.length]);

  return (
    <div className="glass-panel relative overflow-hidden rounded-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E2DA] bg-white px-4 py-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#E8F1EE] text-[#1B4D3E]">
            <Building2 className="h-4 w-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-sm font-bold text-[#18181B]">3D Architectural Campus Masterplan</h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#166534]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#15803D]" />
                PBR Skins + GLTF
              </span>
            </div>
            <p className="text-[11px] text-[#71717A]">Cedar, limestone &amp; brick facades · Drag to orbit · Tap suite to allocate</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setFocusWing('all')}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              focusWing === 'all' ? 'bg-[#1B4D3E] text-white' : 'bg-[#F2EFE8] text-[#3F3F46] hover:bg-[#E4E2DA]'
            }`}
          >
            All Wings
          </button>
          {hostels.map((h) => (
            <button
              key={h.hostel_id}
              onClick={() => setFocusWing(h.hostel_id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                focusWing === h.hostel_id ? 'bg-[#B45309] text-white' : 'bg-[#F2EFE8] text-[#3F3F46] hover:bg-[#E4E2DA]'
              }`}
            >
              {h.hostel_name.split(' ')[0]}
            </button>
          ))}
          <button
            onClick={() => setExploded((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
              exploded ? 'bg-[#1E3A8A] text-white' : 'bg-[#F2EFE8] text-[#3F3F46] hover:bg-[#E4E2DA]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            {exploded ? 'Collapse' : 'Explode Floors'}
          </button>
          <button
            onClick={() => setFocusWing('all')}
            className="rounded-lg bg-[#F2EFE8] p-1.5 text-[#3F3F46] hover:bg-[#E4E2DA]"
            title="Reset camera"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className={`relative w-full ${heightClass}`}>
        <div ref={containerRef} className="h-full w-full touch-pan-y" />

        <div className="pointer-events-none absolute top-3 left-3 flex flex-wrap gap-2.5 rounded-xl border border-[#E4E2DA] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#3F3F46] shadow-sm">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#15803D]" /> Empty</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#D97706]" /> Partial</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#2563EB]" /> Full</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#DC2626]" /> Maint</span>
        </div>

        {selectedRoom && (
          <motion.div
            key={selectedRoom.room_id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute right-3 bottom-3 left-3 rounded-2xl border border-[#E4E2DA] bg-white p-3.5 shadow-lg sm:left-auto sm:w-80"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-display text-base font-bold text-[#18181B]">
                    Room {selectedRoom.room_number}
                  </span>
                  <span className="rounded-md bg-[#F2EFE8] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#52525B]">
                    Floor {selectedRoom.floor_number} · {selectedRoom.room_type}
                  </span>
                </div>
                <p className="text-xs text-[#71717A]">{selectedRoom.hostel_name}</p>
              </div>
              <span className="font-mono text-sm font-bold text-[#B45309]">
                {formatINR(selectedRoom.monthly_rent)}/mo
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between">
              <BedSlots
                total={selectedRoom.total_capacity}
                occupied={selectedRoom.occupied_beds}
                status={selectedRoom.room_status}
              />
              <span className="font-mono text-xs font-medium text-[#52525B]">
                {selectedRoom.occupied_beds}/{selectedRoom.total_capacity} beds
              </span>
            </div>

            {selectedRoom.occupants.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {selectedRoom.occupants.map((occ) => (
                  <span key={occ.student_id} className="rounded-full bg-[#F2EFE8] px-2 py-0.5 text-[10px] font-medium text-[#18181B]">
                    {occ.full_name}
                  </span>
                ))}
              </div>
            )}

            <button
              onClick={() => onSelectRoom(selectedRoom)}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1B4D3E] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#143D30]"
            >
              <Eye className="h-3.5 w-3.5" />
              Manage Room &amp; Trigger Allocation
            </button>
          </motion.div>
        )}

        {!selectedRoom && (
          <div className="pointer-events-none absolute right-3 bottom-3 hidden items-center gap-1.5 rounded-xl border border-[#E4E2DA] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#52525B] shadow-sm sm:flex">
            <Compass className="h-3.5 w-3.5 text-[#1B4D3E]" />
            Click any 3D suite to inspect live SQL room occupancy
          </div>
        )}
      </div>
    </div>
  );
}
