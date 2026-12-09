'use client';

// The 3D chest number: a curved, gently swaying cloth bib you can spin with a finger or the mouse.
import React, { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BIB_H, BIB_W } from './paint';

export type ChestSceneHandle = {
  /** Renders the bib on a transparent background at the given pixel size. */
  capture: (w: number, h: number) => HTMLCanvasElement | null;
  spin: () => void;
  refresh: (which: 'front' | 'back' | 'all') => void;
};

type Props = {
  front: HTMLCanvasElement;
  back: HTMLCanvasElement;
  inner: HTMLCanvasElement;
  frontNormal: HTMLCanvasElement;
  backNormal: HTMLCanvasElement;
  onInteract?: () => void;
  onShadow?: (scale: number) => void;
  onNoGl?: () => void;
  className?: string;
};

const W = 1;
const H = BIB_H / BIB_W;
const SEG_X = 40;
const SEG_Y = 52;

export const ChestScene = forwardRef<ChestSceneHandle, Props>(function ChestScene(
  { front, back, inner, frontNormal, backNormal, onInteract, onShadow, onNoGl, className },
  ref
) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<ChestSceneHandle | null>(null);
  const cb = useRef({ onInteract, onShadow, onNoGl });
  cb.current = { onInteract, onShadow, onNoGl };

  useImperativeHandle(ref, () => ({
    capture: (w, h) => api.current?.capture(w, h) ?? null,
    spin: () => api.current?.spin(),
    refresh: (which) => api.current?.refresh(which),
  }));

  useEffect(() => {
    const el = host.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      cb.current.onNoGl?.();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 0.95;
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost', () => cb.current.onNoGl?.());
    renderer.domElement.style.touchAction = 'pan-y';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.setAttribute('aria-label', 'Your 3D chest number. Drag to turn it around.');

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    let envTex: THREE.Texture | null = null;
    try {
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
    } catch (e) {
      console.warn('chest env', e);
    }

    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
    camera.position.set(0, 0, 3.05);

    scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3326, 0.45));
    const key = new THREE.DirectionalLight(0xfff4e6, 1.7);
    key.position.set(-2.4, 1.8, 2.0);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffc266, 1.1);
    rim.position.set(2.2, 0.6, -1.8);
    scene.add(rim);
    const fill = new THREE.DirectionalLight(0x9fb7ff, 0.35);
    fill.position.set(2, -1, 2);
    scene.add(fill);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const tex = (c: HTMLCanvasElement, color: boolean) => {
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.anisotropy = Math.min(8, maxAniso);
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      return t;
    };
    const frontMap = tex(front, true);
    const backMap = tex(back, true);
    const innerMap = tex(inner, true);
    const frontN = tex(frontNormal, false);
    const backN = tex(backNormal, false);

    // Two panels of the same shape, front and back, joined over the shoulders like the real bib.
    const D = 0.3; // gap between the panels (the wearer's body)
    const frontGeo = new THREE.PlaneGeometry(W, H, SEG_X, SEG_Y);
    const backGeo = new THREE.PlaneGeometry(W, H, SEG_X, SEG_Y);
    backGeo.rotateY(Math.PI); // faces backwards, reads correctly from behind
    const frontBase = Float32Array.from(frontGeo.attributes.position.array as Float32Array);
    const backBase = Float32Array.from(backGeo.attributes.position.array as Float32Array);
    const mat = (map: THREE.Texture, nm: THREE.Texture, side: THREE.Side) =>
      new THREE.MeshStandardMaterial({
        map,
        normalMap: nm,
        normalScale: new THREE.Vector2(0.55, 0.55),
        roughness: 0.93,
        metalness: 0,
        envMapIntensity: 0.55,
        side,
        alphaTest: 0.5,
        alphaToCoverage: true,
        transparent: false,
      });
    const mats = [
      mat(frontMap, frontN, THREE.FrontSide),
      mat(innerMap, backN, THREE.BackSide),
      mat(backMap, backN, THREE.FrontSide),
      mat(innerMap, backN, THREE.BackSide),
    ];
    const bib = new THREE.Group();
    const body = new THREE.Group();
    body.position.z = D / 2; // spin around the middle of the bib
    body.add(
      new THREE.Mesh(frontGeo, mats[0]),
      new THREE.Mesh(frontGeo, mats[1]),
      new THREE.Mesh(backGeo, mats[2]),
      new THREE.Mesh(backGeo, mats[3])
    );
    bib.add(body);
    scene.add(bib);

    // ---- cloth shape: wraps round a chest, straps meet over the shoulders, soft wrinkles ----
    let spinVel = 0;
    const panel = (geo: THREE.PlaneGeometry, base: Float32Array, back: boolean, t: number) => {
      const pos = geo.attributes.position as THREE.BufferAttribute;
      const sway = reduced ? 0 : 1;
      const trail = Math.max(-0.12, Math.min(0.12, spinVel * 0.9));
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        const y = base[i * 3 + 1];
        const v = (H / 2 - y) / H; // 0 top .. 1 bottom
        let z = back ? -D + 0.5 * x * x : -0.6 * x * x; // chest and back curves
        z += (back ? -1 : 1) * (0.006 * Math.sin(x * 13 + y * 4) + 0.004 * Math.sin(y * 21 - x * 6));
        if (v < 0.36) {
          const w = Math.pow((0.36 - v) / 0.36, 2); // straps rise to meet over the shoulder
          z = z * (1 - w) - (D / 2) * w;
        }
        const flow = v * v;
        z += sway * flow * (0.012 * Math.sin(t * 1.4 + x * 5 + y * 2) + 0.006 * Math.sin(t * 2.3 - x * 9));
        z -= trail * x * Math.abs(x) * (0.4 + v); // edges trail when spun
        pos.setZ(i, z);
      }
      pos.needsUpdate = true;
      geo.computeVertexNormals();
    };
    const shape = (t: number) => {
      panel(frontGeo, frontBase, false, t);
      panel(backGeo, backBase, true, t);
    };
    shape(0);

    // ---- interaction ----
    let rotY = -Math.PI * 1.1;
    let rotX = 0.05;
    let targetX = 0;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let lastT = 0;
    let hoverX = 0;
    let hoverY = 0;
    let idleSince = performance.now() + 1400;
    let intro = true;
    const introStart = performance.now();

    const down = (e: PointerEvent) => {
      dragging = true;
      intro = false;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = performance.now();
      spinVel = 0;
      renderer.domElement.style.cursor = 'grabbing';
      renderer.domElement.setPointerCapture?.(e.pointerId);
      cb.current.onInteract?.();
    };
    const move = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      hoverX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      hoverY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      if (!dragging) return;
      const now = performance.now();
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dt = Math.max(1, now - lastT);
      const k = 6.5 / Math.max(260, rect.width);
      rotY += dx * k;
      if (e.pointerType === 'mouse') targetX = Math.max(-0.5, Math.min(0.5, targetX + dy * k * 0.6));
      spinVel = spinVel * 0.4 + ((dx * k) / dt) * 16 * 0.6;
      lastX = e.clientX;
      lastY = e.clientY;
      lastT = now;
      idleSince = now;
    };
    const up = () => {
      if (!dragging) return;
      dragging = false;
      idleSince = performance.now();
      renderer.domElement.style.cursor = 'grab';
    };
    const leave = () => {
      hoverX = 0;
      hoverY = 0;
    };
    let lastTap = 0;
    const tap = () => {
      const now = performance.now();
      if (now - lastTap < 320) spin();
      lastTap = now;
    };
    const spin = () => {
      intro = false;
      spinVel = 0.32;
      idleSince = performance.now();
    };
    renderer.domElement.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move, { passive: true });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    renderer.domElement.addEventListener('pointerleave', leave);
    renderer.domElement.addEventListener('click', tap);

    // ---- size ----
    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = `${w}px`;
      renderer.domElement.style.height = `${h}px`;
      camera.aspect = w / h;
      // keep the whole bib in view on narrow screens
      const fitH = (H * 1.24) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
      const fitW = (W * 1.3) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect);
      camera.position.z = Math.max(fitH, fitW);
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    // ---- loop (paused when off screen or the tab is hidden) ----
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible) kick();
    });
    io.observe(el);
    let raf = 0;
    let prev = performance.now();
    const ease = (x: number) => 1 - Math.pow(1 - x, 4);

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const t = now / 1000;
      if (intro) {
        const p = Math.min(1, (now - introStart) / 1600);
        rotY = -Math.PI * 1.1 * (1 - ease(p));
        spinVel = p < 1 ? 0.08 * (1 - p) : 0;
        if (p >= 1) intro = false;
      } else if (!dragging) {
        rotY += spinVel * dt * 60;
        spinVel *= Math.pow(0.94, dt * 60);
        if (Math.abs(spinVel) < 0.004) {
          // settle on the nearest face (front or back), with a slow idle sway
          const face = Math.round(rotY / Math.PI) * Math.PI;
          const idle = now - idleSince > 2500 && !reduced ? 0.22 * Math.sin((now - idleSince) / 1900) : 0;
          rotY += (face + idle + hoverX * 0.18 - rotY) * Math.min(1, dt * 3);
          spinVel *= 0.8;
        }
        targetX *= Math.pow(0.9, dt * 60);
      }
      rotX += (targetX + hoverY * 0.08 + 0.04 - rotX) * Math.min(1, dt * 6);
      bib.rotation.set(rotX, rotY, 0);
      bib.position.y = reduced ? 0 : Math.sin(t * 1.1) * 0.012;
      shape(t);
      try {
        renderer.render(scene, camera);
      } catch (e) {
        console.warn('chest render', e);
        cb.current.onNoGl?.();
        return;
      }
      cb.current.onShadow?.(0.55 + 0.45 * Math.abs(Math.cos(rotY)));
      if (visible && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf) {
        prev = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };
    const vis = () => !document.hidden && kick();
    document.addEventListener('visibilitychange', vis);
    kick();

    // ---- capture for sharing ----
    const capture = (w: number, h: number) => {
      const r2 = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      r2.setPixelRatio(1);
      r2.setSize(w, h, false);
      r2.outputColorSpace = THREE.SRGBColorSpace;
      r2.toneMapping = THREE.NeutralToneMapping;
      r2.toneMappingExposure = 0.95;
      r2.setClearColor(0x000000, 0);
      const cam = camera.clone();
      cam.aspect = w / h;
      cam.position.z = (H * 1.08) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)));
      cam.updateProjectionMatrix();
      const saved = { x: bib.rotation.x, y: bib.rotation.y, py: bib.position.y };
      bib.rotation.set(0.03, -0.2, 0);
      bib.position.y = 0;
      const pm = new THREE.PMREMGenerator(r2);
      const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = env;
      r2.render(scene, cam);
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      out.getContext('2d')!.drawImage(r2.domElement, 0, 0);
      scene.environment = envTex;
      bib.rotation.set(saved.x, saved.y, 0);
      bib.position.y = saved.py;
      env.dispose();
      pm.dispose();
      r2.dispose();
      r2.forceContextLoss();
      return out;
    };

    api.current = {
      capture,
      spin,
      refresh: (which) => {
        if (which !== 'back') frontMap.needsUpdate = true;
        if (which !== 'front') backMap.needsUpdate = true;
        if (which === 'all') {
          frontN.needsUpdate = true;
          backN.needsUpdate = true;
        }
        kick();
      },
    };

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      api.current = null;
      frontGeo.dispose();
      backGeo.dispose();
      mats.forEach((m) => m.dispose());
      [frontMap, backMap, innerMap, frontN, backN, envTex].forEach((t) => t?.dispose());
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, back, inner, frontNormal, backNormal]);

  return <div ref={host} className={className} />;
});
