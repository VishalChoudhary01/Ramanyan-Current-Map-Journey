import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { journeyLegs, routeGroups } from '../../data/stages.js';
import { createRouteSegments, findJourneyLeg, getCompletedEdgeKeys, getLegEdgeKeys, sampleJourneyPath } from '../../lib/routeGeometry.js';

const MAX_TRAIL_POINTS = 180;

function createRibbon(scene, segment, width, opacity, renderOrder) {
  const pointCount = segment.coordinates.length;
  const positions = new Float32Array(pointCount * 2 * 3);
  const indices = new Uint32Array((pointCount - 1) * 6);

  for (let index = 0; index < pointCount - 1; index += 1) {
    const offset = index * 6;
    const vertex = index * 2;
    indices[offset] = vertex;
    indices[offset + 1] = vertex + 1;
    indices[offset + 2] = vertex + 2;
    indices[offset + 3] = vertex + 1;
    indices[offset + 4] = vertex + 3;
    indices[offset + 5] = vertex + 2;
  }

  const geometry = new THREE.BufferGeometry();
  const attribute = new THREE.BufferAttribute(positions, 3);
  attribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('position', attribute);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));

  const material = new THREE.MeshBasicMaterial({
    color: segment.route.color,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthTest: false,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = renderOrder;
  scene.add(mesh);
  return { geometry, attribute, material, mesh, width, segment };
}

function updateRibbon(ribbon, map) {
  const { segment, width, attribute, geometry } = ribbon;
  const positions = attribute.array;
  const points = segment.coordinates.map((coordinate) => map.project(coordinate));

  for (let index = 0; index < points.length; index += 1) {
    const previous = points[Math.max(0, index - 1)];
    const next = points[Math.min(points.length - 1, index + 1)];
    const current = points[index];
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const length = Math.max(0.0001, Math.hypot(dx, dy));
    const normalX = (-dy / length) * width / 2;
    const normalY = (dx / length) * width / 2;
    const offset = index * 6;

    positions[offset] = current.x + normalX;
    positions[offset + 1] = current.y + normalY;
    positions[offset + 2] = 0;
    positions[offset + 3] = current.x - normalX;
    positions[offset + 4] = current.y - normalY;
    positions[offset + 5] = 0;
  }

  attribute.needsUpdate = true;
  geometry.computeBoundingSphere();
}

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
  const segments = useMemo(() => createRouteSegments(locations, routeGroups), [locations]);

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

    const ribbons = segments.map((segment) => ({
      segment,
      halo: createRibbon(scene, segment, 7.2, 0.18, 1),
      core: createRibbon(scene, segment, 2.8, 0.78, 2),
    }));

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
    let projectionDirty = true;
    let lastStyledIndex = -1;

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
      projectionDirty = true;
    };

    const updateRouteGeometry = () => {
      if (!projectionDirty) return;
      ribbons.forEach(({ halo, core }) => {
        updateRibbon(halo, map);
        updateRibbon(core, map);
      });
      projectionDirty = false;
    };

    const updateRouteAppearance = () => {
      const state = latestRef.current;
      const completed = getCompletedEdgeKeys(journeyLegs, state.activeIndex, locations);
      const activeLeg = findJourneyLeg(journeyLegs, state.activeIndex);
      const active = activeLeg?.waypointIds.length === 2
        ? getLegEdgeKeys(activeLeg, locations)
        : new Set();

      ribbons.forEach(({ segment, halo, core }) => {
        const isComplete = completed.has(segment.coordinateEdgeKey);
        const isActive = active.has(segment.coordinateEdgeKey);
        halo.material.opacity = isComplete ? 0.25 : isActive ? 0.23 : 0.16;
        core.material.opacity = isComplete ? 0.98 : isActive ? 0.96 : 0.76;
        core.material.color.set(isActive ? '#efbd73' : segment.route.color);
      });
      lastStyledIndex = state.activeIndex;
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
      updateRouteGeometry();
      if (lastStyledIndex !== latestRef.current.activeIndex) updateRouteAppearance();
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
    const onMapMove = () => {
      projectionDirty = true;
      requestRender();
    };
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
      ribbons.forEach(({ halo, core }) => {
        [halo, core].forEach((ribbon) => {
          scene.remove(ribbon.mesh);
          ribbon.geometry.dispose();
          ribbon.material.dispose();
        });
      });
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
  }, [map, locations, segments]);

  useEffect(() => {
    if (!map) return;
    requestRenderRef.current?.();
  }, [activeIndex, map]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [progress, progressRef, isPlaying, reducedMotion]);

  return null;
}
