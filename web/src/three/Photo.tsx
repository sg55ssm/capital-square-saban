import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { siteToWorld } from '../data/project';
import { useStore } from '../store';
import { markShadowsDirty } from './env';

/**
 * Ảnh 360° flycam DJI_0141 (06.2026) chụp ngay trên công trường, dùng làm bối cảnh thật.
 *
 * Hiệu chỉnh (xem CLAUDE.md): chiếu ảnh từ trên xuống (scripts/pano-topdown.mjs) rồi khớp tâm ba sàn
 * đang thi công (Queens C4, Kings C6, Broadway S3) với tâm ba tòa trên mặt bằng tổng thể bằng phép
 * đồng dạng bình phương tối thiểu → lệch hướng −2,9°; độ cao chụp 80,7 m sau khi sửa tỷ lệ khu đất (SITE_PX_PER_M 4,9 → 5,65).
 */
const [PX, PZ] = siteToWorld(780, 651);
export const PANO = {
  /** vị trí flycam trong mô hình (m) */
  pos: new THREE.Vector3(PX, 80.7, PZ),
  /** hướng u = 0.5 của ảnh (≈ Nam) và u = 0.75 (≈ Tây) trong hệ toạ độ mô hình (x, z) */
  axisA: new THREE.Vector2(0.0498, 0.9987),
  axisB: new THREE.Vector2(-0.9987, 0.0498),
  radius: 3000,
};

const VERT = /* glsl */ `varying vec3 vWorld; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
/** Mỗi điểm trên mặt đất / vòm trời lấy màu theo tia nhìn từ đúng vị trí flycam → ảnh nằm đúng chỗ trên mặt đất. */
const FRAG = /* glsl */ `
  uniform sampler2D map; uniform vec3 eye; uniform vec2 axisA; uniform vec2 axisB; uniform float gain;
  varying vec3 vWorld;
  void main(){
    vec3 d = normalize(vWorld - eye);
    float a = dot(d.xz, axisA);
    float b = dot(d.xz, axisB);
    float u = atan(b, a) / 6.28318530718 + 0.5;
    float v = 0.5 + asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359;
    gl_FragColor = vec4(texture2D(map, vec2(u, v)).rgb * gain, 1.0);
  }`;

export function PhotoBackdrop({ onReady }: { onReady: (ok: boolean) => void }) {
  const want = useStore((s) => s.time === 'photo');
  const { gl, size } = useThree();
  const [tex, setTex] = useState<THREE.Texture | null>(null);

  // chỉ nạp ảnh khi người dùng chọn "Ảnh thật"; máy nhỏ dùng bản 4K
  useEffect(() => {
    if (!want || tex) return;
    const big = size.width > 900 && gl.capabilities.maxTextureSize >= 8192;
    let alive = true;
    new THREE.TextureLoader().load(`/assets/pano/site-${big ? 8192 : 4096}.webp`, (t) => {
      if (!alive) return;
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.minFilter = THREE.LinearFilter; // không mipmap: tránh vệt ở đường nối u = 0/1
      t.generateMipmaps = false;
      setTex(t);
    });
    return () => {
      alive = false;
    };
  }, [want, tex, gl, size.width]);

  const on = want && !!tex;
  useEffect(() => {
    onReady(on);
    markShadowsDirty(4);
  }, [on, onReady]);

  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: false,
        uniforms: { map: { value: null }, eye: { value: PANO.pos }, axisA: { value: PANO.axisA }, axisB: { value: PANO.axisB }, gain: { value: 1.18 } },
      }),
    [],
  );
  useEffect(() => {
    mat.uniforms.map.value = tex;
  }, [mat, tex]);

  if (!on) return null;
  return (
    <group>
      <mesh material={mat} position={PANO.pos} frustumCulled={false} renderOrder={-10}>
        <sphereGeometry args={[PANO.radius, 64, 32]} />
      </mesh>
      <mesh material={mat} rotation-x={-Math.PI / 2} position={[PANO.pos.x, 0, PANO.pos.z]}>
        <circleGeometry args={[PANO.radius - 2, 64]} />
      </mesh>
      {/* chỉ để hứng bóng đổ của các tòa lên ảnh mặt đất */}
      <mesh rotation-x={-Math.PI / 2} position-y={0.12} receiveShadow>
        <planeGeometry args={[900, 800]} />
        <shadowMaterial transparent opacity={0.42} />
      </mesh>
    </group>
  );
}
