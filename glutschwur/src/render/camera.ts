import * as THREE from 'three';

export interface Shot { x: number; y: number; dist: number; yaw?: number; pitch?: number; roll?: number; fov?: number; /** Sekunden bis zur Ruhelage */ speed?: number }

/** Kampfkamera: zoomt nach Abstand, folgt Sprüngen, wackelt bei Treffern, fährt für Szenen eigene Einstellungen */
export class FightCamera {
  readonly cam = new THREE.PerspectiveCamera(32, 1.78, 0.1, 80);
  private c = { x: 0, y: 1.25, dist: 7, yaw: 0, pitch: 0, roll: 0, fov: 32 };
  private trauma = 0; private kick = V2(); private punch = 0; shakeScale = 1;
  shot: Shot | null = null;
  center = 0;

  shake(a: number, dx = 0, dy = 0) { this.trauma = Math.min(1, this.trauma + a); this.kick.x += dx * 0.05 * this.shakeScale; this.kick.y += dy * 0.05 * this.shakeScale; }
  zoomPunch(a: number) { this.punch = Math.max(this.punch, a * this.shakeScale); }
  cut(s: Shot) { this.shot = s; Object.assign(this.c, { yaw: 0, pitch: 0, roll: 0, fov: 32, ...s }); }

  update(dt: number, x0: number, y0: number, x1: number, y1: number, aspect: number, t: number) {
    const gap = Math.abs(x1 - x0), mid = (x0 + x1) / 2, high = Math.max(y0, y1), narrow = Math.max(1, 1.55 / aspect);
    const half = Math.tan((32 * Math.PI) / 360) * aspect;
    // So nah wie möglich, aber beide Kämpfer mit Rand im Bild
    const need = (gap / 2 + 0.95) / half;
    const dist = Math.min(9.6 * narrow, Math.max(4.75 * Math.min(narrow, 1.25), need));
    const auto = { x: THREE.MathUtils.clamp(mid, -5, 5), y: 1.02 + (dist - 4.7) * 0.075 + Math.max(0, high - 0.5) * 0.42, dist: dist + Math.max(0, high - 0.7) * 0.6, yaw: -mid * 0.8, pitch: 1.2, roll: 0, fov: 32 };
    const g = this.shot ? { ...auto, yaw: 0, pitch: 0, roll: 0, fov: 32, ...this.shot } : auto;
    const sp = this.shot?.speed ?? 0.13, k = 1 - Math.exp(-dt / sp), kz = 1 - Math.exp(-dt / (this.shot ? sp : 0.24));
    const c = this.c;
    c.x += (g.x - c.x) * k; c.y += (g.y - c.y) * k; c.dist += (g.dist * (this.shot ? narrow ** 0.7 : 1) - c.dist) * kz; c.yaw += (g.yaw! - c.yaw) * kz; c.pitch += (g.pitch! - c.pitch) * kz; c.roll += (g.roll! - c.roll) * kz; c.fov += (g.fov! - c.fov) * kz;
    this.center = c.x;
    this.trauma = Math.max(0, this.trauma - dt * 1.9); this.punch *= Math.exp(-dt * 7); this.kick.x *= Math.exp(-dt * 11); this.kick.y *= Math.exp(-dt * 11);
    const s = this.trauma ** 2 * this.shakeScale, n = (f: number, p: number) => Math.sin(t * f + p) * 0.6 + Math.sin(t * f * 1.83 + p * 2.7) * 0.4;
    const yaw = (c.yaw * Math.PI) / 180, pit = (c.pitch * Math.PI) / 180, d = c.dist * (1 - this.punch * 0.12);
    const sway = 0.02; // kaum merkliches Atmen der Kamera
    const tx = c.x + n(51, 1) * s * 0.16 + this.kick.x + Math.sin(t * 0.6) * sway, ty = c.y + n(57, 4) * s * 0.16 + this.kick.y + Math.sin(t * 0.83) * sway * 0.6;
    this.cam.position.set(tx + Math.sin(yaw) * Math.cos(pit) * d, Math.max(0.12, ty + Math.sin(pit) * d), Math.cos(yaw) * Math.cos(pit) * d);
    this.cam.lookAt(tx, ty, 0);
    this.cam.rotateZ((c.roll * Math.PI) / 180 + n(43, 2) * s * 0.03);
    if (this.cam.fov !== c.fov || this.cam.aspect !== aspect) { this.cam.fov = c.fov; this.cam.aspect = aspect; this.cam.updateProjectionMatrix(); }
    this.cam.updateMatrixWorld();
  }
}
const V2 = () => ({ x: 0, y: 0 });
