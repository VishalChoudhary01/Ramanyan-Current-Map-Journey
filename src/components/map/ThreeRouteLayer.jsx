import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { journeyLegs, routeGroups } from '../../data/stages.js';
import {
  createCompletedRouteFeatureCollection,
  createRouteFeatureCollection,
  createRouteSegments,
  findJourneyLeg,
  sampleJourneyPath,
} from '../../lib/routeGeometry.js';

const BASE_SOURCE = 'ramayana-route-base';
const COMPLETE_SOURCE = 'ramayana-route-complete';
const MAX_TRAIL_POINTS = 180;

const routeLayers = [
  {
    id: 'ramayana-route-future-solid',
    source: BASE_SOURCE,
    filter: ['==', ['get', 'dashed'], false],
    paint: { 'line-color': ['get', 'color'], 'line-width': 1.7, 'line-opacity': 0.28 },
  },
  {
    id: 'ramayana-route-future-dashed',
    source: BASE_SOURCE,
    filter: ['==', ['get', 'dashed'], true],
    paint: { 'line-color': ['get', 'color'], 'line-width': 1.65, 'line-opacity': 0.3, 'line-dasharray': [2.2, 1.8] },
  },
  {
    id: 'ramayana-route-complete-glow',
    source: COMPLETE_SOURCE,
    paint: { 'line-color': ['get', 'color'], 'line-width': 7, 'line-opacity': 0.13, 'line-blur': 2.6 },
  },
  {
    id: 'ramayana-route-complete-solid',
    source: COMPLETE_SOURCE,
    filter: ['==', ['get', 'dashed'], false],
    paint: { 'line-color': ['get', 'color'], 'line-width': 2.5, 'line-opacity': 0.96 },
  },
  {
    id: 'ramayana-route-complete-dashed',
    source: COMPLETE_SOURCE,
    filter: ['==', ['get', 'dashed'], true],
    paint: { 'line-color': ['get', 'color'], 'line-width': 2.2, 'line-opacity': 0.94, 'line-dasharray': [2.2, 1.8] },
  },
];

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (!context) return null;

  const gradient = context.createRadialGradient(64, 64, 1, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(255, 247, 223, 1)');
  gradient.addColorStop(0.13, 'rgba(255, 205, 124, 0.92)');
  gradient.addColorStop(0.36, 'rgba(221, 153, 73, 0.3)');
  gradient.addColorStop(1, 'rgba(221, 153, 73, 0)');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function createDynamicTrail(scene, color, opacity) {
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
    depthWrite: false,
  });
  const line = new THREE.Line(geometry, material);
  line.frustumCulled = false;
  scene.add(line);
  return { geometry, attribute, material, line };
}

function updateDynamicTrail(trail, coordinates, map) {
  const attribute = trail.attribute;
  const values = attribute.array;
  const count = Math.min(coordinates.length, MAX_TRAIL_POINTS);

  for (let index = 0; index < count; index += 1) {
    const projected = map.project(coordinates[index]);
    const offset = index * 3;
    values[offset] = projected.x;
    values[offset + 1] = projected.y;
    values[offset + 2] = 0;
  }

  attribute.needsUpdate = true;
  trail.geometry.setDrawRange(0, count);
  trail.geometry.computeBoundingSphere();
  trail.line.visible = count > 1;
}

export function ThreeRouteLayer({
  map,
  locations,
  activeIndex,
  progress,
  progressRef,
  isPlaying,
  reducedMotion,
}) {
  const latestRef = useRef({ activeIndex, progress, progressRef, isPlaying, reducedMotion });
  const requestRenderRef = useRef(null);
  latestRef.current = { activeIndex, progress, progressRef, isPlaying, reducedMotion };

  const segments = useMemo(() => createRouteSegments(locations, routeGroups), [locations]);
  const baseRouteData = useMemo(() => createRouteFeatureCollection(segments), [segments]);

  useEffect(() => {
    if (!map) return undefined;

    const host = map.getContainer();
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
    });

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'three-route-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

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
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const glow = new THREE.Sprite(glowMaterial);
    glow.scale.set(42, 42, 1);
    glow.visible = false;
    scene.add(glow);

    const particleGeometry = new THREE.SphereGeometry(3.1, 18, 18);
    const particleMaterial = new THREE.MeshBasicMaterial({
      color: 0xffefcf,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    });
    const particle = new THREE.Mesh(particleGeometry, particleMaterial);
    particle.visible = false;
    scene.add(particle);

    const trailGlow = createDynamicTrail(scene, '#c58a4d', 0.24);
    const trailCore = createDynamicTrail(scene, '#ffdc9e', 0.98);

    let rafId = 0;
    let disposed = false;
    let lastCompleteIndex = -1;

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

    const installRouteLayers = () => {
      if (!map.isStyleLoaded()) return;

      try {
        if (!map.getSource(BASE_SOURCE)) {
          map.addSource(BASE_SOURCE, { type: 'geojson', data: baseRouteData });
        } else {
          map.getSource(BASE_SOURCE).setData(baseRouteData);
        }

        if (!map.getSource(COMPLETE_SOURCE)) {
          map.addSource(COMPLETE_SOURCE, {
            type: 'geojson',
            data: createCompletedRouteFeatureCollection(segments, journeyLegs, latestRef.current.activeIndex),
          });
        }

        routeLayers.forEach((definition) => {
          if (!map.getLayer(definition.id)) {
            const layer = {
              id: definition.id,
              type: 'line',
              source: definition.source,
              layout: { 'line-cap': 'round', 'line-join': 'round' },
              paint: definition.paint,
            };
            if (definition.filter) layer.filter = definition.filter;
            map.addLayer(layer);
          }
        });

        lastCompleteIndex = latestRef.current.activeIndex;
      } catch (error) {
        console.warn('The journey path could not be added to the map.', error);
      }
    };

    const updateCompletedPath = () => {
      const source = map.getSource(COMPLETE_SOURCE);
      if (!source || !source.setData) return;

      const index = latestRef.current.activeIndex;
      if (index === lastCompleteIndex) return;

      source.setData(createCompletedRouteFeatureCollection(segments, journeyLegs, index));
      lastCompleteIndex = index;
    };

    const drawParticle = (time = 0) => {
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

      const amount = state.reducedMotion ? (state.isPlaying ? 1 : liveProgress) : liveProgress;
      const coordinates = sampleJourneyPath(locations, leg.waypointIds, amount, 28);
      if (!coordinates.length) return;

      const head = map.project(coordinates[coordinates.length - 1]);
      particle.position.set(head.x, head.y, 5);
      glow.position.set(head.x, head.y, 2);
      glow.scale.setScalar(state.reducedMotion ? 30 : 38 + Math.sin(time * 0.006) * 3);
      glowMaterial.opacity = state.reducedMotion ? 0.45 : 0.76 + Math.sin(time * 0.006) * 0.08;

      trailGlow.material.color.set(leg.color);
      trailCore.material.color.set(leg.color);
      updateDynamicTrail(trailGlow, coordinates, map);
      updateDynamicTrail(trailCore, coordinates, map);

      particle.visible = true;
      glow.visible = !state.reducedMotion;
    };

    const render = (time = 0) => {
      rafId = 0;
      if (disposed) return;

      drawParticle(time);
      renderer.render(scene, camera);

      if (latestRef.current.isPlaying && !latestRef.current.reducedMotion) {
        rafId = window.requestAnimationFrame(render);
      }
    };

    const requestRender = () => {
      if (disposed || rafId) return;
      rafId = window.requestAnimationFrame(render);
    };

    const onStyleLoad = () => {
      lastCompleteIndex = -1;
      installRouteLayers();
      updateCompletedPath();
      requestRender();
    };
    const onMapMove = () => requestRender();

    const observer = new ResizeObserver(() => {
      resize();
      requestRender();
    });

    resize();
    observer.observe(host);
    map.on('style.load', onStyleLoad);
    map.on('move', onMapMove);

    installRouteLayers();
    updateCompletedPath();
    requestRender();
    requestRenderRef.current = requestRender;

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      map.off('style.load', onStyleLoad);
      map.off('move', onMapMove);

      try {
        [...routeLayers].reverse().forEach(({ id }) => {
          if (map.getLayer(id)) map.removeLayer(id);
        });
        if (map.getSource(COMPLETE_SOURCE)) map.removeSource(COMPLETE_SOURCE);
        if (map.getSource(BASE_SOURCE)) map.removeSource(BASE_SOURCE);
      } catch {
        // The map style can already be disposing during React unmount.
      }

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
  }, [map, locations, segments, baseRouteData]);

  useEffect(() => {
    if (!map) return;
    const source = map.getSource(COMPLETE_SOURCE);
    if (source?.setData) {
      source.setData(createCompletedRouteFeatureCollection(segments, journeyLegs, activeIndex));
    }
    requestRenderRef.current?.();
  }, [activeIndex, map, segments]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [progress, progressRef, isPlaying, reducedMotion]);

  return null;
}
