import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { CameraControls, Environment, Html, Lightformer, PerformanceMonitor, useTexture } from '@react-three/drei';
import { EffectComposer, Bloom, N8AO, Vignette, SMAA, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import {
  SIDE_META, SITE_POLY, findFloor, findTower, findUnit, planToLocal, towerWorld,
  type Floor, type Tower, type Unit,
} from '../data/project';
import { useStore } from '../store';
import { Towers } from './Towers';
import { TIMES, consumeShadowDirty, markShadowsDirty, windowGlow } from './env';
import { PANO, PhotoBackdrop } from './Photo';
import { Amenities } from './Amenities';
import { GROUND_RECT, GROUND_URL, flatPoly, groundMaterial, toWorldPoly } from './ground';
import mapRect from '../data/map.json';


/** Vị trí camera + hướng nhìn khi "đứng ở cửa sổ" một căn hộ. */
export function unitViewpoint(tower: Tower, floor: Floor, unit: Unit) {
  const xs = unit.poly.map((p) => p[0]);
  const ys = unit.poly.map((p) => p[1]);
  const [ax, az] = planToLocal(tower, Math.min(...xs), Math.min(...ys));
  const [bx, bz] = planToLocal(tower, Math.max(...xs), Math.max(...ys));
  const [dx, dz] = SIDE_META[unit.side].dir;
  const [wx, wz] = towerWorld(tower);
  const ex = dx > 0 ? bx : dx < 0 ? ax : (ax + bx) / 2;
  const ez = dz > 0 ? bz : dz < 0 ? az : (az + bz) / 2;
  const pos = new THREE.Vector3(wx + ex + dx * 2.2, floor.elevation + 1.65, wz + ez + dz * 2.2);
  const target = pos.clone().add(new THREE.Vector3(dx, -0.12, dz).multiplyScalar(0.6));
  return { pos, target };
}

function CameraRig() {
  const ref = useRef<CameraControls>(null!);
  const { camera, size } = useThree();
  const mode = useStore((s) => s.mode);
  const towerId = useStore((s) => s.towerId);
  const floorId = useStore((s) => s.floorId);
  const unitId = useStore((s) => s.unitId);
  const portrait = size.width < size.height;
  const photo = useStore((s) => s.time === 'photo');

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const cam = camera as THREE.PerspectiveCamera;
    const tower = findTower(towerId);
    const floor = findFloor(tower, floorId);
    const unit = findUnit(unitId);
    // màn hình dọc: lùi xa hơn để thấy trọn tòa / trọn tầng phía trên bảng thông tin
    const far = !portrait ? 1 : floor ? 2.1 : tower ? 1.95 : 1.55;
    if (mode === 'drone') {
      // đứng đúng vị trí flycam: ảnh 360° và mô hình trùng phối cảnh tuyệt đối, chỉ xoay nhìn quanh
      const p = PANO.pos;
      c.minDistance = 0.1;
      c.maxDistance = 1;
      c.dollySpeed = 0;
      c.truckSpeed = 0;
      c.minPolarAngle = 0.25;
      c.maxPolarAngle = Math.PI * 0.85;
      c.azimuthRotateSpeed = -0.35;
      c.polarRotateSpeed = -0.35;
      cam.fov = 70;
      cam.updateProjectionMatrix();
      c.setFocalOffset(0, 0, 0, true);
      c.setLookAt(p.x, p.y, p.z, p.x + 0.5, p.y - 0.12, p.z + 0.35, true);
      return;
    }
    if (mode === 'view' && tower && floor && unit) {
      const { pos, target } = unitViewpoint(tower, floor, unit);
      c.minDistance = 0.1;
      c.maxDistance = 1;
      c.dollySpeed = 0;
      c.truckSpeed = 0;
      c.minPolarAngle = Math.PI * 0.3;
      c.maxPolarAngle = Math.PI * 0.64;
      c.azimuthRotateSpeed = -0.35;
      c.polarRotateSpeed = -0.35;
      cam.fov = 64;
      cam.updateProjectionMatrix();
      c.setFocalOffset(0, 0, 0, true);
      c.setLookAt(pos.x, pos.y, pos.z, target.x, target.y, target.z, true);
      return;
    }
    c.azimuthRotateSpeed = 1;
    c.polarRotateSpeed = 1;
    c.dollySpeed = 1;
    c.truckSpeed = 1;
    c.minPolarAngle = 0.08;
    c.maxPolarAngle = Math.PI * 0.47;
    c.minDistance = 40;
    c.maxDistance = photo ? 620 : 900;
    cam.fov = 36;
    cam.updateProjectionMatrix();
    // màn hình dọc: bảng thông tin che nửa dưới → đẩy mô hình lên nửa trên
    c.setFocalOffset(0, portrait ? (floor ? 35 : tower ? 50 : 45) : 0, 0, true);
    if (tower && floor) {
      const [wx, wz] = towerWorld(tower);
      const y = floor.elevation;
      // panel bên phải che ~1/3 màn hình ngang → dời tâm nhìn sang phải một chút
      const shift = portrait ? 0 : 14;
      c.setLookAt(wx + shift - 8, y + 92 * far, wz + 82 * far, wx + shift, y, wz + 4, true);
    } else if (tower) {
      const [wx, wz] = towerWorld(tower);
      const [ox, oy, oz] = tower.camera;
      const ty = tower.top * 0.52;
      c.setLookAt(wx + ox * far, ty + oy * far, wz + oz * far, wx, ty, wz, true);
    } else {
      c.setLookAt(-255 * far, 210 * far, 340 * far, -8, 12, 22, true);
    }
  }, [mode, towerId, floorId, unitId, camera, portrait, photo]);

  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __controls?: CameraControls }).__controls = ref.current;
  }, []);

  return <CameraControls ref={ref} makeDefault smoothTime={0.55} draggingSmoothTime={0.12} />;
}

/** Ẩn màn hình chờ sau khi shader đã biên dịch và vài khung hình đầu đã vẽ. */
function Ready() {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    gl.compile(scene, camera);
    if (import.meta.env.DEV) (window as unknown as { __scene?: THREE.Scene }).__scene = scene;
    let n = 0;
    let id = 0;
    const tick = () => {
      if (++n > 4) useStore.setState({ ready: true });
      else id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [gl, scene, camera]);
  return null;
}

const SKY_VERT = /* glsl */ `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const SKY_FRAG = /* glsl */ `
  uniform vec3 top; uniform vec3 horizon; uniform vec3 sunDir; uniform vec3 sunCol; varying vec3 vDir;
  void main(){
    float h = clamp(vDir.y, 0.0, 1.0);
    vec3 c = mix(horizon, top, pow(h, 0.55));
    float s = max(dot(normalize(vDir), sunDir), 0.0);
    c += sunCol * (pow(s, 6.0) * 0.28 + pow(s, 220.0) * 1.6);
    gl_FragColor = vec4(c, 1.0);
  }`;

/** Trời, đèn, sương và ánh cửa sổ — nội suy mượt giữa các thời điểm. */
function Atmosphere() {
  const { gl, scene } = useThree();
  const time = useStore((s) => s.time);
  const sun = useRef<THREE.DirectionalLight>(null!);
  const hemi = useRef<THREE.HemisphereLight>(null!);
  const base = useRef<THREE.MeshBasicMaterial>(null!);
  const map = useTexture(GROUND_URL);
  const ground = useMemo(() => groundMaterial(map), [map]);
  const sitePatch = useMemo(() => flatPoly(toWorldPoly(SITE_POLY), 0.06), []);
  const sky = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
        uniforms: {
          top: { value: new THREE.Color(TIMES.sunset.sky[0]) },
          horizon: { value: new THREE.Color(TIMES.sunset.sky[1]) },
          sunDir: { value: new THREE.Vector3(...TIMES.sunset.sun).normalize() },
          sunCol: { value: new THREE.Color(TIMES.sunset.sunColor) },
        },
      }),
    [],
  );
  const tmp = useMemo(() => ({ c: new THREE.Color(), v: new THREE.Vector3(), settle: 0 }), []);
  const [photoOn, setPhotoOn] = useState(false);
  // bản đồ đường phố (OpenStreetMap, ghép sẵn lúc build): nạp khi cần, không chặn lần vẽ đầu
  const wantMap = time === 'map';
  const [street, setStreet] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!wantMap || street) return;
    let alive = true;
    new THREE.TextureLoader().load('/assets/plans/map.webp', (t) => {
      if (!alive) return;
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 16;
      setStreet(t);
      markShadowsDirty(4);
    });
    return () => {
      alive = false;
    };
  }, [wantMap, street]);
  const mapOn = wantMap && !!street;
  // bản đồ / ảnh thật: chỉ vẽ phần nền dự án trong ranh khu đất, đè lên nền thật
  const overlay = photoOn || mapOn;

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    scene.fog = new THREE.Fog(TIMES.sunset.sky[1], 700, 3200);
  }, [map, gl, scene]);
  useEffect(() => {
    tmp.settle = 90;
  }, [time, tmp]);

  useFrame((_, dt) => {
    const p = TIMES[time];
    const k = 1 - Math.exp(-dt * 3);
    if (tmp.settle > 0) {
      tmp.settle--;
      markShadowsDirty(1);
      const night = time === 'night';
      sun.current.position.lerp(tmp.v.set(...p.sun), k);
      sun.current.color.lerp(tmp.c.set(p.sunColor), k);
      sun.current.intensity += (p.sunIntensity * p.exposure - sun.current.intensity) * k;
      hemi.current.color.lerp(tmp.c.set(p.hemiSky), k);
      hemi.current.groundColor.lerp(tmp.c.set(p.hemiGround), k);
      hemi.current.intensity += (p.hemi * p.exposure - hemi.current.intensity) * k;
      sky.uniforms.top.value.lerp(tmp.c.set(p.sky[0]), k);
      sky.uniforms.horizon.value.lerp(tmp.c.set(p.sky[1]), k);
      sky.uniforms.sunDir.value.lerp(tmp.v.set(...p.sun).normalize(), k).normalize();
      sky.uniforms.sunCol.value.lerp(tmp.c.set(night ? '#000000' : p.sunColor), k);
      (scene.fog as THREE.Fog).color.lerp(tmp.c.set(p.sky[1]), k);
      base.current.color.lerp(tmp.c.set(p.base), k);
      ground.color.lerp(tmp.c.setScalar(p.ground), k);
      scene.environmentIntensity += (p.env - scene.environmentIntensity) * k;
      windowGlow.value += (p.windows - windowGlow.value) * k;
    }
    if (consumeShadowDirty()) gl.shadowMap.needsUpdate = true;
  });

  return (
    <>
      <PhotoBackdrop onReady={setPhotoOn} />
      <mesh material={sky} scale={5000} renderOrder={-10} frustumCulled={false} visible={!photoOn}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      <hemisphereLight ref={hemi} intensity={0.6} />
      <directionalLight
        ref={sun}
        position={TIMES.sunset.sun}
        intensity={2.4}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.6}
      >
        <orthographicCamera attach="shadow-camera" args={[-300, 300, 260, -260, 50, 1400]} />
      </directionalLight>
      {/* mặt bàn sa bàn kéo dài tới chân trời */}
      <mesh rotation-x={-Math.PI / 2} position-y={-2.4} visible={!photoOn}>
        <circleGeometry args={[4500, 48]} />
        <meshBasicMaterial ref={base} color={TIMES.sunset.base} />
      </mesh>
      {/* bệ sa bàn + ảnh mặt bằng tiện ích tổng thể (phía trên ảnh = hướng Bắc = −Z) */}
      <mesh position={[GROUND_RECT.cx, -1.4, GROUND_RECT.cz]} visible={!overlay}>
        <boxGeometry args={[GROUND_RECT.w + 6, 1.2, GROUND_RECT.d + 6]} />
        <meshStandardMaterial color="#0d1b36" roughness={0.6} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[GROUND_RECT.cx, 0, GROUND_RECT.cz]} receiveShadow visible={!overlay} material={ground}>
        <planeGeometry args={[GROUND_RECT.w, GROUND_RECT.d]} />
      </mesh>
      {/* ghép lên ảnh 360° thật: chỉ phần nền trong ranh khu đất, đè lên công trường */}
      <mesh geometry={sitePatch} material={ground} visible={overlay} receiveShadow={mapOn} />
      {/* bản đồ đường phố thật, đặt theo toạ độ địa lý (mốc khớp: nhà thờ An Hải) */}
      {street && (
        <mesh
          rotation-x={-Math.PI / 2}
          position={[(mapRect.x0 + mapRect.x1) / 2, -0.05, (mapRect.z0 + mapRect.z1) / 2]}
          receiveShadow
          visible={mapOn}
        >
          <planeGeometry args={[mapRect.x1 - mapRect.x0, mapRect.z1 - mapRect.z0]} />
          <meshStandardMaterial map={street} color="#cfcfcf" roughness={1} metalness={0} />
        </mesh>
      )}
    </>
  );
}

function Compass() {
  const show = useStore((s) => s.mode === 'site' && s.time !== 'photo' && s.time !== 'map');
  if (!show) return null;
  const tag = (pos: [number, number, number], text: string, sub: string) => (
    <Html position={pos} center zIndexRange={[5, 0]} style={{ pointerEvents: 'none' }}>
      <div className="compass-tag">
        {text}
        <small>{sub}</small>
      </div>
    </Html>
  );
  return (
    <>
      {tag([GROUND_RECT.x0 + 40, 2, 10], 'Sông Hàn', 'phía Tây')}
      {tag([GROUND_RECT.x1 - 30, 2, -10], 'Biển Mỹ Khê →', 'phía Đông')}
      {tag([0, 2, GROUND_RECT.z0 + 20], 'Bắc ↑', 'cầu Sông Hàn')}
    </>
  );
}

/**
 * Môi trường phản chiếu = ảnh 360° flycam thật (bản 2K): kính và kim loại phản chiếu đúng bầu trời,
 * sông Hàn và thành phố quanh dự án. Xoay −90° để hướng Nam của ảnh trùng +Z của mô hình.
 */
function RealReflections() {
  const { scene } = useThree();
  useEffect(() => {
    let alive = true;
    let tex: THREE.Texture | null = null;
    new THREE.TextureLoader().load('/assets/pano/site-2048.webp', (t) => {
      if (!alive) return t.dispose();
      t.mapping = THREE.EquirectangularReflectionMapping;
      t.colorSpace = THREE.SRGBColorSpace;
      tex = t;
      scene.environment = t;
      scene.environmentRotation.set(0, -Math.PI / 2 - 0.05, 0);
    });
    return () => {
      alive = false;
      if (tex && scene.environment === tex) scene.environment = null;
      tex?.dispose();
    };
  }, [scene]);
  return null;
}

function Reflections() {
  return (
    <Environment resolution={128} frames={1}>
      <color attach="background" args={['#aab8c4']} />
      <Lightformer intensity={2} position={[0, 30, -60]} scale={[200, 40, 1]} />
      <Lightformer intensity={0.8} position={[0, -20, 80]} scale={[200, 20, 1]} color="#8aa0b5" />
      <Lightformer intensity={1.4} position={[-90, 10, 0]} rotation-y={Math.PI / 2} scale={[120, 30, 1]} color="#ffd2a8" />
    </Environment>
  );
}

export function Scene() {
  const paused = useStore((s) => s.galleryOpen || s.masterOpen);
  const [dpr, setDpr] = useState(Math.min(window.devicePixelRatio, 1.5));
  const [hq, setHq] = useState(true);
  return (
    <Canvas
      shadows
      frameloop={paused ? 'never' : 'always'}
      dpr={dpr}
      gl={{ antialias: false, toneMapping: THREE.ACESFilmicToneMapping, powerPreference: 'high-performance' }}
      camera={{ position: [-420, 380, 560], fov: 36, near: 0.5, far: 12000 }}
      onPointerMissed={() => {
        const s = useStore.getState();
        s.setHoverTower(null);
        s.setHoverFloor(null);
      }}
    >
      <Suspense fallback={null}>
        <Atmosphere />
        <Reflections />
        <RealReflections />
        <Towers />
        <Amenities />
        <Compass />
        <CameraRig />
        <Ready />
        <EffectComposer multisampling={0} enableNormalPass={false}>
          {hq ? <N8AO aoRadius={7} distanceFalloff={1.2} intensity={2.2} halfRes quality="medium" /> : <></>}
          {hq ? <SMAA /> : <></>}
          {hq ? <Bloom mipmapBlur intensity={0.6} luminanceThreshold={1.0} luminanceSmoothing={0.2} /> : <></>}
          <Vignette offset={0.25} darkness={0.5} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      </Suspense>
      <PerformanceMonitor
        bounds={() => [42, 58]}
        flipflops={3}
        onDecline={() => {
          setDpr((d) => Math.max(0.85, d - 0.25));
          setHq(false);
        }}
        onIncline={() => {
          setDpr((d) => Math.min(Math.min(window.devicePixelRatio, 1.5), d + 0.25));
          setHq(true);
        }}
        onFallback={() => {
          setDpr(1);
          setHq(false);
        }}
      />
    </Canvas>
  );
}
