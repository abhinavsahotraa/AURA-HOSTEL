import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BedDouble, UtensilsCrossed, Sun, Moon, Fan, RotateCcw, UserPlus, Box } from 'lucide-react';
import type { Complaint, MessPlan, Room } from '../types';
import { formatINR } from './MotionPrimitives';
import { createPbrSkinMaterial, loadNormalizedModel } from '../lib/models3d';

interface Models3DStudioProps {
  rooms: Room[];
  complaints: Complaint[];
  messPlans: MessPlan[];
  activeMessCount: number;
  selectedRoomId: number | null;
  onSelectRoom: (room: Room) => void;
  onAllocateRoom?: (room: Room) => void;
}

function createLabelSprite(text: string, bg = '#FFFFFF', border = '#1B4D3E', fg = '#18181B'): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 84;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(6, 6, 468, 72, 18);
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = fg;
  ctx.font = 'bold 23px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 240, 43, 436);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.3, 0.4, 1);
  return sprite;
}

export function Models3DStudio({
  rooms,
  complaints,
  messPlans,
  activeMessCount,
  selectedRoomId,
  onSelectRoom,
  onAllocateRoom,
}: Models3DStudioProps) {
  const [modelMode, setModelMode] = useState<'room' | 'mess'>('room');
  const [eveningMode, setEveningMode] = useState(false);
  const [fanRunning, setFanRunning] = useState(true);
  const [loadedModelsCount, setLoadedModelsCount] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const activeRoom = useMemo(
    () => rooms.find((r) => r.room_id === selectedRoomId) || rooms[0],
    [rooms, selectedRoomId]
  );

  const hasElectricalIssue = useMemo(() => {
    if (!activeRoom) return false;
    return complaints.some(
      (c) =>
        c.complaint_status !== 'RESOLVED' &&
        c.complaint_status !== 'CLOSED' &&
        c.complaint_category === 'ELECTRICAL' &&
        activeRoom.occupants.some((o) => o.student_id === c.student_id)
    );
  }, [activeRoom, complaints]);

  useEffect(() => {
    if (activeRoom?.room_status === 'MAINTENANCE' || hasElectricalIssue) {
      setFanRunning(false);
    } else {
      setFanRunning(true);
    }
  }, [activeRoom?.room_id, activeRoom?.room_status, hasElectricalIssue]);

  const fanRunningRef = useRef(fanRunning);
  fanRunningRef.current = fanRunning;

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !activeRoom) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(eveningMode ? 0xe4e0d6 : 0xf2efe8);

    const camera = new THREE.PerspectiveCamera(40, container.clientWidth / container.clientHeight, 0.1, 100);
    camera.position.set(6.4, 5.1, 7.6);
    cameraRef.current = camera;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = eveningMode ? 0.96 : 1.08;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.72;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2 - 0.05;
    controls.minDistance = 4.2;
    controls.maxDistance = 16;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.45;
    controls.target.set(0, 1.0, 0);
    controlsRef.current = controls;

    const onInteract = () => {
      controls.autoRotate = false;
    };
    renderer.domElement.addEventListener('pointerdown', onInteract);

    const hemi = new THREE.HemisphereLight(0xffffff, eveningMode ? 0x9ca3af : 0xd6d1c4, eveningMode ? 0.72 : 1.1);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(eveningMode ? 0xfef3c7 : 0xfffbeb, eveningMode ? 1.3 : 2.15);
    sun.position.set(8, 12, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 8;
    sun.shadow.camera.bottom = -8;
    scene.add(sun);

    // Real Poly Haven PBR Architectural Skins
    const parquetMat = createPbrSkinMaterial('herringbone_parquet', { repeatX: 3, repeatY: 3, color: 0xf4e8d8, roughness: 0.55 });
    const timberSkinMat = createPbrSkinMaterial('brown_planks_05', { repeatX: 2, repeatY: 2, color: 0xf3e4d0, roughness: 0.68 });
    const plasterMat = createPbrSkinMaterial('clay_plaster', {
      repeatX: 3,
      repeatY: 2,
      color: eveningMode ? 0xebe6dc : 0xfbf8f3,
      roughness: 0.88,
    });
    const stonePlinthMat = createPbrSkinMaterial('precast_stone_paving', { repeatX: 3, repeatY: 3, color: 0xe6e1d6, roughness: 0.78 });
    const linenWhiteMat = createPbrSkinMaterial('rough_linen', { repeatX: 2, repeatY: 2, color: 0xffffff, roughness: 0.9 });
    const linenSageMat = createPbrSkinMaterial('rough_linen', { repeatX: 2, repeatY: 2, color: 0x3b7a62, roughness: 0.88 });
    const linenNeutralMat = createPbrSkinMaterial('rough_linen', { repeatX: 2, repeatY: 2, color: 0xe5e7eb, roughness: 0.9 });
    const linenSandMat = createPbrSkinMaterial('rough_linen', { repeatX: 3, repeatY: 3, color: 0xede8dc, roughness: 0.95 });
    const linenGoldMat = createPbrSkinMaterial('rough_linen', { repeatX: 1, repeatY: 1, color: 0xfef08a, roughness: 0.9 });

    const metalMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.35, metalness: 0.65 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.3, metalness: 0.75 });

    let fanModel: THREE.Group | null = null;
    const animatedLights: THREE.PointLight[] = [];

    const bumpLoaded = () => {
      if (!disposed) setLoadedModelsCount((c) => c + 1);
    };

    if (modelMode === 'room') {
      const roomW = activeRoom.total_capacity >= 3 ? 7.2 : 5.8;
      const roomD = 5.8;

      const slab = new THREE.Mesh(
        new RoundedBoxGeometry(roomW + 0.5, 0.28, roomD + 0.5, 3, 0.05),
        stonePlinthMat
      );
      slab.position.y = -0.14;
      slab.receiveShadow = true;
      scene.add(slab);

      const floor = new THREE.Mesh(new RoundedBoxGeometry(roomW, 0.06, roomD, 2, 0.015), parquetMat);
      floor.position.y = 0.03;
      floor.receiveShadow = true;
      scene.add(floor);

      const backWall = new THREE.Mesh(new RoundedBoxGeometry(roomW + 0.2, 3.0, 0.18, 2, 0.02), plasterMat);
      backWall.position.set(0, 1.5, -roomD / 2 - 0.09);
      backWall.receiveShadow = true;
      backWall.castShadow = true;
      scene.add(backWall);

      const leftWall = new THREE.Mesh(new RoundedBoxGeometry(0.18, 3.0, roomD + 0.2, 2, 0.02), plasterMat);
      leftWall.position.set(-roomW / 2 - 0.09, 1.5, 0);
      leftWall.receiveShadow = true;
      leftWall.castShadow = true;
      scene.add(leftWall);

      // Decorative Timber Accent Wall Paneling
      const accentPanel = new THREE.Mesh(new RoundedBoxGeometry(1.75, 2.75, 0.05, 2, 0.01), timberSkinMat);
      accentPanel.position.set(-roomW / 2 + 1.1, 1.48, -roomD / 2 + 0.03);
      accentPanel.receiveShadow = true;
      scene.add(accentPanel);

      const trimBack = new THREE.Mesh(new THREE.BoxGeometry(roomW, 0.14, 0.04), timberSkinMat);
      trimBack.position.set(0, 0.12, -roomD / 2 + 0.02);
      scene.add(trimBack);
      const trimLeft = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, roomD), timberSkinMat);
      trimLeft.position.set(-roomW / 2 + 0.02, 0.12, 0);
      scene.add(trimLeft);

      // Multi-Mullion Window + Scenic Campus View Backdrop outside Glass
      const winFrame = new THREE.Mesh(new RoundedBoxGeometry(2.5, 1.75, 0.22, 2, 0.02), metalMat);
      winFrame.position.set(0.35, 1.65, -roomD / 2 - 0.07);
      scene.add(winFrame);

      const campusTex = new THREE.TextureLoader().load('/media/hostel-maple.jpg');
      campusTex.colorSpace = THREE.SRGBColorSpace;
      const scenicPane = new THREE.Mesh(
        new THREE.PlaneGeometry(2.26, 1.52),
        new THREE.MeshBasicMaterial({ map: campusTex })
      );
      scenicPane.position.set(0.35, 1.65, -roomD / 2 + 0.045);
      scene.add(scenicPane);

      const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.05,
        metalness: 0.05,
        transparent: true,
        opacity: 0.16,
      });
      const winGlass = new THREE.Mesh(new THREE.BoxGeometry(2.28, 1.54, 0.02), glassMat);
      winGlass.position.set(0.35, 1.65, -roomD / 2 + 0.055);
      scene.add(winGlass);

      const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.55, 0.05), metalMat);
      mullionV.position.set(0.35, 1.65, -roomD / 2 + 0.065);
      scene.add(mullionV);

      [-0.95, 1.65].forEach((cx) => {
        const cPanel = new THREE.Mesh(new RoundedBoxGeometry(0.34, 2.25, 0.12, 3, 0.04), linenSandMat);
        cPanel.position.set(cx, 1.55, -roomD / 2 + 0.08);
        cPanel.castShadow = true;
        scene.add(cPanel);
      });

      const rug = new THREE.Mesh(new RoundedBoxGeometry(roomW * 0.46, 0.025, 2.2, 3, 0.01), linenSandMat);
      rug.position.set(0.2, 0.07, 0.25);
      rug.receiveShadow = true;
      scene.add(rug);

      const beam = new THREE.Mesh(new RoundedBoxGeometry(roomW * 0.58, 0.1, 0.22, 2, 0.02), timberSkinMat);
      beam.position.set(0, 2.95, 0);
      beam.castShadow = true;
      scene.add(beam);

      loadNormalizedModel('ceiling_fan', 0.48, { alignTop: true }).then((fan) => {
        if (!fan || disposed) return;
        fan.position.set(0, 2.9, 0);
        scene.add(fan);
        fanModel = fan;
        bumpLoaded();
      });

      loadNormalizedModel('modern_wooden_cabinet', 1.85).then((cab) => {
        if (!cab || disposed) return;
        cab.position.set(-roomW / 2 + 0.42, 0.06, -1.85);
        cab.rotation.y = Math.PI / 2;
        scene.add(cab);
        bumpLoaded();
      });

      loadNormalizedModel('potted_plant_04', 0.85).then((plant) => {
        if (!plant || disposed) return;
        plant.position.set(-roomW / 2 + 0.48, 0.06, 2.15);
        scene.add(plant);
        bumpLoaded();
      });

      if (activeRoom.total_capacity === 1) {
        loadNormalizedModel('sofa_02', 0.85).then((sofa) => {
          if (!sofa || disposed) return;
          sofa.position.set(-1.35, 0.06, 1.35);
          sofa.rotation.y = Math.PI / 4;
          scene.add(sofa);
          bumpLoaded();
        });
      }

      const bedPositions =
        activeRoom.total_capacity === 1
          ? [{ x: 1.45, z: -0.95, rot: 0, deskPos: [-0.85, 0.06, -1.95] as [number, number, number], deskRot: 0 }]
          : activeRoom.total_capacity === 2
          ? [
              { x: -1.6, z: 1.0, rot: Math.PI / 2, deskPos: [-0.25, 0.06, 2.15] as [number, number, number], deskRot: Math.PI },
              { x: 1.65, z: -1.0, rot: -Math.PI / 2, deskPos: [0.3, 0.06, -2.05] as [number, number, number], deskRot: 0 },
            ]
          : activeRoom.total_capacity === 3
          ? [
              { x: -2.2, z: 0.95, rot: Math.PI / 2, deskPos: [0, 0.06, 2.15] as [number, number, number], deskRot: Math.PI },
              { x: 0.1, z: -1.5, rot: 0, deskPos: null, deskRot: 0 },
              { x: 2.25, z: 0.95, rot: -Math.PI / 2, deskPos: null, deskRot: 0 },
            ]
          : [
              { x: -2.2, z: -1.2, rot: Math.PI / 2, deskPos: [0.05, 0.06, 2.15] as [number, number, number], deskRot: Math.PI },
              { x: -2.2, z: 1.4, rot: Math.PI / 2, deskPos: null, deskRot: 0 },
              { x: 2.25, z: -1.2, rot: -Math.PI / 2, deskPos: null, deskRot: 0 },
              { x: 2.25, z: 1.4, rot: -Math.PI / 2, deskPos: null, deskRot: 0 },
            ];

      bedPositions.forEach((pos, idx) => {
        const occ = activeRoom.occupants[idx];
        const isOcc = Boolean(occ);
        const unit = new THREE.Group();
        unit.position.set(pos.x, 0.06, pos.z);
        unit.rotation.y = pos.rot;

        const frame = new THREE.Mesh(new RoundedBoxGeometry(1.12, 0.24, 1.92, 3, 0.04), timberSkinMat);
        frame.position.y = 0.14;
        frame.castShadow = true;
        frame.receiveShadow = true;
        unit.add(frame);

        const head = new THREE.Mesh(new RoundedBoxGeometry(1.16, 0.72, 0.11, 3, 0.03), timberSkinMat);
        head.position.set(0, 0.4, -0.92);
        head.castShadow = true;
        unit.add(head);

        const cushionHead = new THREE.Mesh(new RoundedBoxGeometry(1.04, 0.44, 0.08, 3, 0.03), linenSandMat);
        cushionHead.position.set(0, 0.48, -0.86);
        unit.add(cushionHead);

        const mattress = new THREE.Mesh(new RoundedBoxGeometry(1.02, 0.18, 1.8, 4, 0.05), linenWhiteMat);
        mattress.position.set(0, 0.33, 0.02);
        mattress.castShadow = true;
        unit.add(mattress);

        const blanket = new THREE.Mesh(
          new RoundedBoxGeometry(1.06, 0.11, 1.15, 4, 0.04),
          isOcc ? linenSageMat : linenNeutralMat
        );
        blanket.position.set(0, 0.39, 0.34);
        blanket.castShadow = true;
        unit.add(blanket);

        const pillow = new THREE.Mesh(
          new RoundedBoxGeometry(0.64, 0.13, 0.36, 4, 0.05),
          isOcc ? linenGoldMat : linenWhiteMat
        );
        pillow.position.set(0, 0.45, -0.62);
        pillow.castShadow = true;
        unit.add(pillow);

        const label = createLabelSprite(
          occ ? `${occ.full_name}` : `Bed #${idx + 1} · Available`,
          occ ? '#1B4D3E' : '#FFFFFF',
          occ ? '#1B4D3E' : '#D4D0C5',
          occ ? '#FFFFFF' : '#52525B'
        );
        label.position.set(0, 1.25, 0);
        unit.add(label);

        scene.add(unit);

        if (pos.deskPos) {
          const [dx, dy, dz] = pos.deskPos;
          const dRot = pos.deskRot;
          loadNormalizedModel('SchoolDesk_01', 0.76).then((desk) => {
            if (!desk || disposed) return;
            desk.position.set(dx, dy, dz);
            desk.rotation.y = dRot;
            scene.add(desk);
            bumpLoaded();
          });

          loadNormalizedModel('SchoolChair_01', 0.82).then((chair) => {
            if (!chair || disposed) return;
            const offsetZ = dRot === 0 ? 0.52 : -0.52;
            chair.position.set(dx, dy, dz + offsetZ);
            chair.rotation.y = dRot + Math.PI;
            scene.add(chair);
            bumpLoaded();
          });

          loadNormalizedModel('desk_lamp_arm_01', 0.46).then((lamp) => {
            if (!lamp || disposed) return;
            lamp.position.set(dx - 0.25, dy + 0.75, dz);
            lamp.rotation.y = dRot + 0.4;
            scene.add(lamp);
            bumpLoaded();
          });

          if (isOcc) {
            const lampLight = new THREE.PointLight(0xfde68a, eveningMode ? 10 : 3.5, 4, 2);
            lampLight.position.set(dx - 0.2, dy + 1.1, dz);
            scene.add(lampLight);
            animatedLights.push(lampLight);
          }
        }
      });
    } else {
      // === 3D DINING COMMONS WITH REAL TERRAZZO, MARBLE COUNTER & OAK TIMBER SKINS ===
      const terrazzoMat = createPbrSkinMaterial('terrazzo_tiles', { repeatX: 4, repeatY: 3, color: 0xf8f6f0, roughness: 0.42 });
      const marbleMat = createPbrSkinMaterial('marble_01', { repeatX: 3, repeatY: 1, color: 0xffffff, roughness: 0.24, metalness: 0.05 });

      const hallW = 8.8;
      const hallD = 6.4;

      const slab = new THREE.Mesh(new RoundedBoxGeometry(hallW + 0.5, 0.28, hallD + 0.5, 3, 0.05), stonePlinthMat);
      slab.position.y = -0.14;
      slab.receiveShadow = true;
      scene.add(slab);

      const floor = new THREE.Mesh(new RoundedBoxGeometry(hallW, 0.06, hallD, 2, 0.015), terrazzoMat);
      floor.position.y = 0.03;
      floor.receiveShadow = true;
      scene.add(floor);

      const backWall = new THREE.Mesh(new RoundedBoxGeometry(hallW, 3.1, 0.16, 2, 0.02), plasterMat);
      backWall.position.set(0, 1.55, -hallD / 2 + 0.08);
      backWall.receiveShadow = true;
      scene.add(backWall);

      for (let b = -3; b <= 3; b++) {
        const beam = new THREE.Mesh(new RoundedBoxGeometry(0.14, 0.16, hallD, 2, 0.02), timberSkinMat);
        beam.position.set(b * 1.22, 3.05, 0);
        beam.castShadow = true;
        scene.add(beam);
      }

      const counterBase = new THREE.Mesh(new RoundedBoxGeometry(6.0, 0.86, 0.96, 2, 0.03), timberSkinMat);
      counterBase.position.set(0, 0.46, -2.25);
      counterBase.castShadow = true;
      counterBase.receiveShadow = true;
      scene.add(counterBase);

      const counterTop = new THREE.Mesh(new RoundedBoxGeometry(6.1, 0.08, 1.04, 2, 0.02), marbleMat);
      counterTop.position.set(0, 0.92, -2.25);
      counterTop.castShadow = true;
      counterTop.receiveShadow = true;
      scene.add(counterTop);

      for (let i = -2; i <= 2; i++) {
        const pan = new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.18, 0.5, 2, 0.03), brassMat);
        pan.position.set(i * 1.12, 1.05, -2.25);
        scene.add(pan);

        loadNormalizedModel('modern_ceiling_lamp_01', 0.78, { alignTop: true }).then((lamp) => {
          if (!lamp || disposed) return;
          lamp.position.set(i * 1.12, 3.05, -2.25);
          scene.add(lamp);
          bumpLoaded();
        });

        const pLight = new THREE.PointLight(0xfef3c7, eveningMode ? 12 : 5, 6, 2);
        pLight.position.set(i * 1.12, 2.25, -2.25);
        scene.add(pLight);
        animatedLights.push(pLight);
      }

      const tableCoords: [number, number][] = [
        [-2.35, 0.4], [0, 0.4], [2.35, 0.4],
        [-1.3, 2.1], [1.3, 2.1],
      ];
      tableCoords.forEach(([tx, tz], i) => {
        loadNormalizedModel('dining_table', 0.76).then((tbl) => {
          if (!tbl || disposed) return;
          tbl.position.set(tx, 0.06, tz);
          scene.add(tbl);
          bumpLoaded();
        });

        [
          [tx - 0.52, tz - 0.55, 0],
          [tx + 0.52, tz - 0.55, 0],
          [tx - 0.52, tz + 0.55, Math.PI],
          [tx + 0.52, tz + 0.55, Math.PI],
        ].forEach(([cx, cz, crot]) => {
          loadNormalizedModel('dining_chair_02', 0.84).then((ch) => {
            if (!ch || disposed) return;
            ch.position.set(cx, 0.06, cz);
            ch.rotation.y = crot;
            scene.add(ch);
          });
        });

        if (i < 3 && messPlans[i]) {
          const sp = createLabelSprite(
            `${messPlans[i].plan_name} (${messPlans[i].active_subscribers})`,
            '#FFFFFF',
            '#B45309',
            '#18181B'
          );
          sp.position.set(tx, 1.55, tz);
          scene.add(sp);
        }
      });

      [-3.6, 3.6].forEach((px) => {
        loadNormalizedModel('potted_plant_04', 1.1).then((plant) => {
          if (!plant || disposed) return;
          plant.position.set(px, 0.06, 2.3);
          scene.add(plant);
        });
      });

      const hallLabel = createLabelSprite(
        `Dining Hall · ${activeMessCount} Active`,
        '#1B4D3E',
        '#1B4D3E',
        '#FFFFFF'
      );
      hallLabel.position.set(0, 2.65, -2.25);
      scene.add(hallLabel);
    }

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    let t = 0;
    const animate = () => {
      t += 0.016;
      controls.update();
      if (fanModel && fanRunningRef.current) {
        fanModel.rotation.y += 0.14;
      }
      for (let i = 0; i < animatedLights.length; i++) {
        const base = eveningMode ? 10 : 3.5;
        animatedLights[i].intensity = base + Math.sin(t * 2.5 + i) * 0.8;
      }
      renderer.render(scene, camera);
      raf = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      renderer.domElement.removeEventListener('pointerdown', onInteract);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      pmrem.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [modelMode, eveningMode, activeRoom, messPlans, activeMessCount, hasElectricalIssue]);

  if (!activeRoom) return null;

  return (
    <div className="glass-panel overflow-hidden rounded-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E2DA] bg-white px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setModelMode('room')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              modelMode === 'room' ? 'bg-[#1B4D3E] text-white' : 'bg-[#F2EFE8] text-[#3F3F46] hover:bg-[#E4E2DA]'
            }`}
          >
            <BedDouble className="h-3.5 w-3.5" /> 3D Furnished Room Model
          </button>
          <button
            onClick={() => setModelMode('mess')}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
              modelMode === 'mess' ? 'bg-[#B45309] text-white' : 'bg-[#F2EFE8] text-[#3F3F46] hover:bg-[#E4E2DA]'
            }`}
          >
            <UtensilsCrossed className="h-3.5 w-3.5" /> 3D Dining Commons Model
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {modelMode === 'room' && (
            <>
              <select
                value={activeRoom.room_id}
                onChange={(e) => {
                  const found = rooms.find((r) => r.room_id === Number(e.target.value));
                  if (found) onSelectRoom(found);
                }}
                className="rounded-xl border border-[#D4D0C5] bg-white px-3 py-1.5 text-xs font-medium text-[#18181B] outline-none"
              >
                {rooms.map((r) => (
                  <option key={r.room_id} value={r.room_id}>
                    {r.hostel_name.split(' ')[0]} · Room {r.room_number} ({r.room_type})
                  </option>
                ))}
              </select>

              <button
                onClick={() => setFanRunning((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold ${
                  fanRunning ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-[#FFE4E6] text-[#9F1239]'
                }`}
              >
                <Fan className={`h-3.5 w-3.5 ${fanRunning ? 'animate-spin' : ''}`} />
                {hasElectricalIssue ? 'Fan Issue (SQL)' : fanRunning ? 'Fan On' : 'Fan Off'}
              </button>
            </>
          )}

          <button
            onClick={() => setEveningMode((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E4E2DA] bg-[#F2EFE8] px-2.5 py-1.5 text-xs font-semibold text-[#3F3F46]"
          >
            {eveningMode ? <Moon className="h-3.5 w-3.5 text-[#1E3A8A]" /> : <Sun className="h-3.5 w-3.5 text-[#B45309]" />}
            {eveningMode ? 'Warm Dusk' : 'Sunlit Day'}
          </button>

          <button
            onClick={() => {
              if (controlsRef.current && cameraRef.current) {
                cameraRef.current.position.set(6.4, 5.1, 7.6);
                controlsRef.current.target.set(0, 1.0, 0);
                controlsRef.current.autoRotate = true;
                controlsRef.current.update();
              }
            }}
            className="rounded-xl bg-[#F2EFE8] p-1.5 text-[#52525B] hover:text-[#18181B]"
            title="Reset 3D Orbit"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="relative h-[400px] w-full sm:h-[470px]">
        <div ref={containerRef} className="h-full w-full touch-pan-y" />

        <div className="pointer-events-none absolute top-3 left-3 rounded-xl border border-[#E4E2DA] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#18181B] shadow-sm">
          {modelMode === 'room' ? (
            <div className="flex flex-wrap items-center gap-2">
              <Box className="h-3.5 w-3.5 text-[#1B4D3E]" />
              <span className="font-bold">
                {activeRoom.hostel_name} · Room {activeRoom.room_number}
              </span>
              <span className="font-mono font-semibold text-[#B45309]">{formatINR(activeRoom.monthly_rent)}/mo</span>
              {loadedModelsCount > 0 && (
                <span className="rounded bg-[#E8F1EE] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1B4D3E]">
                  PBR Skins + GLTF
                </span>
              )}
              {hasElectricalIssue && (
                <span className="rounded bg-[#FFE4E6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#9F1239]">
                  SQL Alert: Ceiling Fan Ticket Open
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <UtensilsCrossed className="h-3.5 w-3.5 text-[#B45309]" />
              <span className="font-bold">3D Campus Dining Commons · Terrazzo, Marble &amp; GLTF</span>
            </div>
          )}
        </div>

        {modelMode === 'room' && onAllocateRoom && activeRoom.available_beds > 0 && activeRoom.room_status !== 'MAINTENANCE' && (
          <button
            onClick={() => onAllocateRoom(activeRoom)}
            className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-xl bg-[#1B4D3E] px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-[#143D30]"
          >
            <UserPlus className="h-3.5 w-3.5" /> Allocate Bed into Room {activeRoom.room_number}
          </button>
        )}
      </div>
    </div>
  );
}
