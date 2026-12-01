import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { routeGroups } from '../../data/stages.js';

export function ThreeRouteLayer({ map, locations, activeIndex, reducedMotion }) {
  const latestRef = useRef({ activeIndex, reducedMotion });
  const refreshRef = useRef(null);
  latestRef.current = { activeIndex, reducedMotion };

  useEffect(() => {
    if (!map) return undefined;
    const host = map.getContainer();
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.className = 'three-route-canvas';
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, host.clientWidth, 0, host.clientHeight, 0.1, 1000);
    camera.position.set(0, 0, 200);
    camera.lookAt(0, 0, 0);
    const ambient = new THREE.AmbientLight(0xffffff, 1.7);
    scene.add(ambient);

    const routeObjects = [];
    const markerObjects = locations.map((location, index) => {
      const group = new THREE.Group();
      const core = new THREE.Mesh(
        new THREE.SphereGeometry(2.35, 14, 14),
        new THREE.MeshBasicMaterial({ color: index === 0 ? 0xe6bf80 : 0xb9783c, transparent: true, opacity: 0.92 }),
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(4.3, 0.55, 6, 24),
        new THREE.MeshBasicMaterial({ color: 0xd6aa6c, transparent: true, opacity: 0.48 }),
      );
      group.add(core, ring);
      scene.add(group);
      return group;
    });
    routeGroups.forEach((route) => {
      const material = route.dashed
        ? new THREE.LineDashedMaterial({ color: route.color, dashSize: 8, gapSize: 6, transparent: true, opacity: 0.78 })
        : new THREE.LineBasicMaterial({ color: route.color, transparent: true, opacity: 0.86 });
      const geometry = new THREE.BufferGeometry();
      const line = new THREE.Line(geometry, material);
      line.frustumCulled = false;
      scene.add(line);
      routeObjects.push({ route, line, geometry, material });
    });

    const traveller = new THREE.Mesh(
      new THREE.SphereGeometry(4.2, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xffd08b, transparent: true, opacity: 0.98 }),
    );
    const travellerHalo = new THREE.Mesh(
      new THREE.SphereGeometry(8, 18, 18),
      new THREE.MeshBasicMaterial({ color: 0xe3a55e, transparent: true, opacity: 0.18, depthWrite: false }),
    );
    scene.add(traveller, travellerHalo);

    let width = 0;
    let height = 0;
    let raf = 0;
    let disposed = false;
    const resize = () => {
      const rect = host.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      renderer.setSize(width, height, false);
      camera.left = 0;
      camera.right = width;
      camera.top = 0;
      camera.bottom = height;
      camera.updateProjectionMatrix();
    };

    const project = (id) => {
      const location = locations[id];
      if (!location) return null;
      const point = map.project([location.lon, location.lat]);
      if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
      return new THREE.Vector3(point.x, point.y, 0);
    };

    const updateRoutes = () => {
      routeObjects.forEach(({ route, line, geometry }) => {
        const points = route.locationIds.map(project).filter(Boolean);
        const liftedPoints = points.map((point, index) => {
          const arc = route.id === 'hanuman' && points.length > 1
            ? Math.sin((index / (points.length - 1)) * Math.PI) * 18
            : 0;
          return new THREE.Vector3(point.x, point.y, arc);
        });
        const curve = liftedPoints.length > 2
          ? new THREE.CatmullRomCurve3(liftedPoints, false, 'catmullrom', 0.22)
          : null;
        const smoothPoints = curve ? curve.getPoints(Math.max(28, liftedPoints.length * 12)) : liftedPoints;
        const progressPoints = route.locationIds
          .filter((id) => id <= latestRef.current.activeIndex)
          .map(project)
          .filter(Boolean);
        const visiblePoints = progressPoints.length > 1 ? progressPoints : points;
        geometry.setFromPoints(smoothPoints);
        geometry.computeBoundingSphere();
        if (route.dashed) line.computeLineDistances();
        line.material.opacity = progressPoints.length > 1 ? 0.9 : 0.34;
        line.material.needsUpdate = true;
        line.userData.progressPoints = progressPoints;
        line.userData.visiblePoints = visiblePoints;
      });
      markerObjects.forEach((group, index) => {
        const point = project(index);
        if (!point) return;
        group.position.set(point.x, point.y, 3.5);
        const active = index === latestRef.current.activeIndex;
        group.scale.setScalar(active ? 1.55 : 0.86);
        group.children[1].rotation.z = active ? Math.PI / 4 : 0;
      });
    };

    const placeTraveller = (time) => {
      const currentRoute = routeObjects.find(({ route }) => route.locationIds.includes(latestRef.current.activeIndex));
      const points = currentRoute?.line.userData.progressPoints || [];
      if (points.length < 2) {
        const fallback = project(latestRef.current.activeIndex);
        if (fallback) { traveller.position.copy(fallback); travellerHalo.position.copy(fallback); }
        return;
      }
      const from = points[points.length - 2];
      const to = points[points.length - 1];
      const pulse = latestRef.current.reducedMotion ? 0.5 : (Math.sin(time * 0.003) + 1) / 2;
      const arcHeight = currentRoute.route.id === 'hanuman' ? 16 : 5;
      traveller.position.set(THREE.MathUtils.lerp(from.x, to.x, pulse), THREE.MathUtils.lerp(from.y, to.y, pulse), arcHeight + pulse * 1.8);
      travellerHalo.position.copy(traveller.position);
      travellerHalo.scale.setScalar(0.82 + pulse * 0.34);
    };

    const render = (time = 0) => {
      if (disposed) return;
      placeTraveller(time);
      renderer.render(scene, camera);
      raf = window.requestAnimationFrame(render);
    };

    resize();
    updateRoutes();
    refreshRef.current = updateRoutes;
    render();
    const onMapChange = () => updateRoutes();
    map.on('move', onMapChange);
    const observer = new ResizeObserver(() => { resize(); updateRoutes(); });
    observer.observe(host);

    return () => {
      disposed = true;
      window.cancelAnimationFrame(raf);
      observer.disconnect();
      map.off('move', onMapChange);
      routeObjects.forEach(({ geometry, material }) => { geometry.dispose(); material.dispose(); });
      traveller.geometry.dispose(); traveller.material.dispose();
      travellerHalo.geometry.dispose(); travellerHalo.material.dispose();
      markerObjects.forEach((group) => group.children.forEach((mesh) => { mesh.geometry.dispose(); mesh.material.dispose(); }));
      renderer.dispose();
      renderer.domElement.remove();
      refreshRef.current = null;
    };
  }, [map, locations]);

  useEffect(() => {
    refreshRef.current?.();
  }, [activeIndex]);

  useEffect(() => {
    latestRef.current.reducedMotion = reducedMotion;
  }, [reducedMotion]);


  return null;
}