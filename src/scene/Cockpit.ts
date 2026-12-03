import * as THREE from 'three';
import type { FlightTelemetry } from '../game/FlightPhysics';

export class Cockpit {
  readonly root = new THREE.Group();
  private readonly canvas = document.createElement('canvas');
  private readonly texture: THREE.CanvasTexture;
  constructor() {
    this.canvas.width = 768;
    this.canvas.height = 320;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    const trim = new THREE.MeshStandardMaterial({ color: 0x26343c, roughness: 0.8 });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.67, 0.32), trim);
    panel.position.set(0, -0.68, -1.17);
    this.root.add(panel);
    const display = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.50), new THREE.MeshBasicMaterial({ map: this.texture }));
    display.position.set(0, -0.64, -0.998);
    this.root.add(display);
    const glareshield = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.09, 0.45), trim);
    glareshield.position.set(0, -0.32, -1.15);
    this.root.add(glareshield);
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.85, 0.13), trim);
      pillar.position.set(side * 1.08, 0.26, -1.12);
      pillar.rotation.z = side * 0.20;
      this.root.add(pillar);
    }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 0.32), trim);
    roof.position.set(0, 0.82, -1.12);
    this.root.add(roof);
    this.root.visible = false;
  }
  update(t: FlightTelemetry, pitch: number, roll: number): void {
    const c = this.canvas.getContext('2d');
    if (!c) return;
    c.fillStyle = '#09161e'; c.fillRect(0, 0, 768, 320);
    c.strokeStyle = '#7895a0'; c.lineWidth = 3;
    for (const x of [18, 260, 502]) c.strokeRect(x, 18, 230, 284);
    c.save(); c.beginPath(); c.rect(263, 21, 224, 278); c.clip();
    c.translate(375, 160); c.rotate(-roll); c.translate(0, pitch * 190);
    c.fillStyle = '#397faa'; c.fillRect(-400, -400, 800, 400);
    c.fillStyle = '#916c47'; c.fillRect(-400, 0, 800, 400);
    c.strokeStyle = '#fff'; c.beginPath(); c.moveTo(-400, 0); c.lineTo(400, 0); c.stroke();
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(-35, i * 32); c.lineTo(35, i * 32); c.stroke(); }
    c.restore();
    c.strokeStyle = '#ffc16b'; c.beginPath(); c.moveTo(330, 160); c.lineTo(365, 160); c.lineTo(375, 170); c.lineTo(385, 160); c.lineTo(420, 160); c.stroke();
    c.font = 'bold 25px monospace'; c.fillStyle = '#d6f4ee';
    c.fillText('IAS / KT', 35, 58); c.fillText('ALT / FT', 520, 58);
    c.font = 'bold 56px monospace'; c.fillText(String(Math.round(t.speed * 1.944)), 35, 130); c.fillText(String(Math.round(t.altitude * 3.281)), 520, 130);
    c.font = '24px monospace'; c.fillText('HDG ' + Math.round(t.heading), 35, 220); c.fillText('VS ' + Math.round(t.verticalSpeed * 197), 520, 220);
    c.fillStyle = '#51d7aa'; c.fillText('PWR ' + Math.round(t.throttle * 100) + '%', 35, 278); c.fillText(t.onGround ? 'GROUND' : 'AIRBORNE', 520, 278);
    this.texture.needsUpdate = true;
  }
}
