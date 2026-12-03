import * as THREE from 'three';

export function createEnvironmentLighting(renderer: THREE.WebGLRenderer, hangar = false): THREE.WebGLRenderTarget {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, hangar ? '#304054' : '#487da9');
  sky.addColorStop(.48, hangar ? '#9baeb9' : '#dce9e9');
  sky.addColorStop(.52, '#a6a99c');
  sky.addColorStop(1, '#39423b');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, 512, 256);
  const light = ctx.createRadialGradient(145, 65, 0, 145, 65, 70);
  light.addColorStop(0, '#fff9e6'); light.addColorStop(.3, '#f9e3bc'); light.addColorStop(1, '#fae1b000');
  ctx.fillStyle = light; ctx.fillRect(0, 0, 512, 256);
  if (hangar) { ctx.fillStyle = '#e6f5ff'; for (let x = 10; x < 512; x += 100) ctx.fillRect(x, 28, 65, 10); }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const result = pmrem.fromEquirectangular(texture);
  pmrem.dispose(); texture.dispose();
  return result;
}
