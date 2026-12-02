import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { journeyLegs } from '../../data/stages.js';
import { findJourneyLeg, sampleJourneyPath } from '../../lib/routeGeometry.js';

const MAX_TRAIL_POINTS = 180;

function createDynamicTrail(scene, color, opacity, renderOrder) {
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(MAX_TRAIL_POINTS * 3);
  const attribute = new THREE.BufferAttribute(positions, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  geometry.setDrawRange(0, 0);

  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthTest: false,
    depthWrite: false,
  });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  line.renderOrder = renderOrder;
  scene.add(line);
  return { geometry, attribute, material, line };
}

function updateDynamicTrail(trail, coordinates, map) {
  const values = trail.attribute.array;
  const count = Math.min(coordinates.length, MAX_TRAIL_POINTS);
  for (let index = 0; index < count; index += 1) {
    const point = map.project(coordinates[index]);
    const offset = index * 3;
    values[offset] = point.x;
    values[offset + 1] = point.y;
    values[offset + 2] = 3;
  }
  trail.attribute.needsUpdate = true;
  trail.geometry.setDrawRange(0, count);
  trail.geometry.computeBoundingSphere();
  trail.line.visible = count > 1;
}

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const gradient = context.createRadialGradient(64, 64, 1, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(255, 249, 231, 1)');
  gradient.addColorStop(0.14, 'rgba(255, 211, 143, 0.9)');
  gradient.addColorStop(0.38, 'rgba(224, 158, 80, 0.28)');
  gradient.addColorStop(1, 'rgba(224, 158, 80, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

export function ThreeRouteLayer({ map, locations, activeIndex, progress, progressRef, isPlaying, reducedMotion }) {
  const latestRef = useRef({ activeIndex, progress, progressRef, isPlaying, reducedMotion });
  const requestRenderRef = useRef(null);
  latestRef.current = { activeIndex, progress, progressRef, isPlaying, reducedMotion };
  useEffect(() => {
    if (!map) return undefined;
    const host = map.getContainer();
    // Route geometry and HTML location points must share one pixel origin.
    // map.project() returns coordinates relative to getContainer(), so render
    // the Three.js canvas and marker buttons as siblings in that same container.
    const overlayHost = host;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'three-route-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    overlayHost.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, 1, 0, 1, 0.1, 500);
    camera.position.set(0, 0, 200);
    camera.lookAt(0, 0, 0);

    const glowTexture = createGlowTexture();
    const glowMaterial = new THREE.SpriteMaterial({
      map: glowTexture || undefined,
      color: 0xf0b765,
      transparent: true,
      opacity: 0.82,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Sprite(glowMaterial);
    glow.scale.set(42, 42, 1);
    glow.visible = false;
    glow.renderOrder = 5;
    scene.add(glow);

    const particleGeometry = new THREE.SphereGeometry(3.2, 18, 18);
    const particleMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff0d2, transparent: true, opacity: 1, depthTest: false, depthWrite: false,
    });
    const particle = new THREE.Mesh(particleGeometry, particleMaterial);
    particle.visible = false;
    particle.renderOrder = 6;
    scene.add(particle);

    const trailGlow = createDynamicTrail(scene, '#d49b55', 0.3, 3);
    const trailCore = createDynamicTrail(scene, '#ffe0a9', 0.94, 4);

    let rafId = 0;
    let disposed = false;

    const resize = () => {
      const rect = host.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      renderer.setSize(width, height, false);
      camera.left = 0;
      camera.right = width;
      camera.top = 0;
      camera.bottom = height;
      camera.updateProjectionMatrix();
    };

    const drawParticle = () => {
      const state = latestRef.current;
      const liveProgress = state.progressRef?.current ?? state.progress ?? 0;
      const leg = findJourneyLeg(journeyLegs, state.activeIndex);
      const shouldShow = Boolean(leg && (state.isPlaying || liveProgress > 0.001));

      if (!shouldShow) {
        particle.visible = false;
        glow.visible = false;
        trailGlow.line.visible = false;
        trailCore.line.visible = false;
        return;
      }

      const amount = state.reducedMotion ? (liveProgress >= 1 ? 1 : 0) : liveProgress;
      const coordinates = sampleJourneyPath(locations, leg.waypointIds, amount, 40);
      if (!coordinates.length) {
        particle.visible = false;
        glow.visible = false;
        trailGlow.line.visible = false;
        trailCore.line.visible = false;
        return;
      }

      const head = map.project(coordinates[coordinates.length - 1]);
      particle.position.set(head.x, head.y, 7);
      glow.position.set(head.x, head.y, 5);
      glow.scale.setScalar(state.reducedMotion ? 31 : 37);
      glowMaterial.opacity = state.reducedMotion ? 0.42 : 0.72;

      trailGlow.material.color.set(leg.color);
      trailCore.material.color.set(leg.color);
      updateDynamicTrail(trailGlow, coordinates, map);
      updateDynamicTrail(trailCore, coordinates, map);
      particle.visible = true;
      glow.visible = !state.reducedMotion;
    };

    const render = (time = 0) => {
      rafId = 0;
      if (disposed || document.visibilityState === 'hidden') return;
      drawParticle();
      renderer.render(scene, camera);
      if (latestRef.current.isPlaying && !latestRef.current.reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const requestRender = () => {
      if (disposed || rafId || document.visibilityState === 'hidden') return;
      rafId = window.requestAnimationFrame(render);
    };
    const onMapMove = () => requestRender();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') requestRender();
    };
    const observer = new ResizeObserver(() => {
      resize();
      requestRender();
    });

    resize();
    observer.observe(host);
    map.on('move', onMapMove);
    document.addEventListener('visibilitychange', onVisibilityChange);
    requestRenderRef.current = requestRender;
    updateRouteAppearance();
    requestRender();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      map.off('move', onMapMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      trailGlow.geometry.dispose();
      trailGlow.material.dispose();
      trailCore.geometry.dispose();
      trailCore.material.dispose();
      particleGeometry.dispose();
      particleMaterial.dispose();
      glowMaterial.dispose();
      glowTexture?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      requestRenderRef.current = null;
    };
  }, [map, locations]);

  useEffect(() => {
    if (!map) return;
    requestRenderRef.current?.();
  }, [activeIndex, map]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [progress, progressRef, isPlaying, reducedMotion]);

  return null;
}
