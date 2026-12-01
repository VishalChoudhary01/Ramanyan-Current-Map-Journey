import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const INTRO_DURATION = 2100;
const FALLBACK_DURATION = 1750;
const LOGO_SCALE = 0.035;
const BADGE_DEPTH = 12;
const TWO_PI = Math.PI * 2;

function createMetalMaterials() {
  return {
    gold: new THREE.MeshPhysicalMaterial({
      color: '#d4a957',
      metalness: 0.94,
      roughness: 0.2,
      clearcoat: 0.38,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.8,
      side: THREE.DoubleSide,
    }),
    sidewall: new THREE.MeshPhysicalMaterial({
      color: '#805326', metalness: 0.96, roughness: 0.22,
      clearcoat: 0.52, clearcoatRoughness: 0.18, envMapIntensity: 2.1,
      side: THREE.DoubleSide,
    }),
    rim: new THREE.MeshPhysicalMaterial({
      color: '#e8c47d', metalness: 0.98, roughness: 0.13,
      clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 2.4,
      side: THREE.DoubleSide,
    }),
    face: new THREE.MeshPhysicalMaterial({
      color: '#183326', metalness: 0.68, roughness: 0.26,
      clearcoat: 1, clearcoatRoughness: 0.16, envMapIntensity: 1.8,
      side: THREE.DoubleSide,
    }),
    paleGold: new THREE.MeshPhysicalMaterial({
      color: '#f0d18f',
      metalness: 0.9,
      roughness: 0.16,
      clearcoat: 0.55,
      clearcoatRoughness: 0.16,
      envMapIntensity: 2,
      side: THREE.DoubleSide,
    }),
    bronze: new THREE.MeshPhysicalMaterial({
      color: '#95652f',
      metalness: 0.88,
      roughness: 0.28,
      clearcoat: 0.26,
      envMapIntensity: 1.55,
      side: THREE.DoubleSide,
    }),
    forest: new THREE.MeshPhysicalMaterial({
      color: '#183326',
      metalness: 0.48,
      roughness: 0.29,
      clearcoat: 0.9,
      clearcoatRoughness: 0.2,
      envMapIntensity: 1.35,
      side: THREE.DoubleSide,
    }),
    forestLight: new THREE.MeshPhysicalMaterial({
      color: '#31533c',
      metalness: 0.32,
      roughness: 0.34,
      clearcoat: 0.72,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide,
    }),
    patina: new THREE.MeshPhysicalMaterial({
      color: '#6d8964',
      metalness: 0.24,
      roughness: 0.36,
      clearcoat: 0.5,
      envMapIntensity: 1,
      side: THREE.DoubleSide,
    }),
  };
}

function getMaterialForColor(value, materials) {
  const color = String(value || '').toLowerCase();
  if (color.includes('url(#forest)') || color === '#14251d' || color === '#183024') return materials.forest;
  if (color.includes('url(#gold)')) return materials.gold;
  if (color === '#31533c') return materials.forestLight;
  if (color === '#6d8964') return materials.patina;
  if (color === '#f0d18f' || color === '#f1d18f') return materials.paleGold;
  if (color === '#a97739' || color === '#95652f') return materials.bronze;
  return materials.gold;
}

function createExtrudedEmblem(svgMarkup) {
  const loader = new SVGLoader();
  const data = loader.parse(svgMarkup);
  const root = new THREE.Group();
  const materials = createMetalMaterials();
  const geometries = [];
  let drawableCount = 0;

  // A substantial medallion core gives the emblem a visible metal sidewall.
  const bodyGeometry = new THREE.CylinderGeometry(60, 60, BADGE_DEPTH, 128, 1, false);
  bodyGeometry.rotateX(Math.PI / 2);
  geometries.push(bodyGeometry);
  const body = new THREE.Mesh(bodyGeometry, materials.sidewall);
  body.position.set(64, 64, -2);
  root.add(body);

  const faceGeometry = new THREE.CylinderGeometry(56.4, 56.4, 1.8, 128, 1, false);
  faceGeometry.rotateX(Math.PI / 2);
  geometries.push(faceGeometry);
  const face = new THREE.Mesh(faceGeometry, materials.face);
  face.position.set(64, 64, 4.65);
  root.add(face);

  const outerRimGeometry = new THREE.TorusGeometry(60.2, 1.25, 12, 160);
  geometries.push(outerRimGeometry);
  const outerRim = new THREE.Mesh(outerRimGeometry, materials.rim);
  outerRim.position.set(64, 64, 8.62);
  root.add(outerRim);

  const innerRimGeometry = new THREE.TorusGeometry(51.2, 0.48, 8, 160);
  geometries.push(innerRimGeometry);
  const innerRim = new THREE.Mesh(innerRimGeometry, materials.bronze);
  innerRim.position.set(64, 64, 8.58);
  root.add(innerRim);

  data.paths.forEach((path, pathIndex) => {
    const style = path.userData?.style || {};
    const fill = String(style.fill || 'none').toLowerCase();
    const stroke = String(style.stroke || 'none').toLowerCase();
    const layerDepth = pathIndex * 0.014;

    if (fill !== 'none' && fill !== 'transparent') {
      const shapes = SVGLoader.createShapes(path);
      if (shapes.length) {
        const geometry = new THREE.ExtrudeGeometry(shapes, {
          depth: 2.7,
          bevelEnabled: true,
          bevelSegments: 3,
          steps: 1,
          bevelSize: 0.34,
          bevelThickness: 0.24,
          curveSegments: 14,
        });
        geometry.computeVertexNormals();
        geometries.push(geometry);

        const mesh = new THREE.Mesh(geometry, getMaterialForColor(fill, materials));
        mesh.position.z = layerDepth + 5.8;
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        root.add(mesh);
        drawableCount += 1;
      }
    }

    if (stroke !== 'none' && stroke !== 'transparent') {
      const strokeWidth = Number.parseFloat(style.strokeWidth || '1');
      const radius = THREE.MathUtils.clamp(strokeWidth * 0.018, 0.014, 0.075);
      const strokeMaterial = getMaterialForColor(stroke, materials);

      path.subPaths.forEach((subPath) => {
        const divisions = THREE.MathUtils.clamp(subPath.curves.length * 7, 24, 160);
        const points = subPath.getPoints(divisions);
        if (points.length < 2) return;

        const curve = new THREE.CatmullRomCurve3(
          points.map((point) => new THREE.Vector3(point.x, point.y, 0)),
          false,
          'centripetal',
        );
        const geometry = new THREE.TubeGeometry(curve, Math.max(24, points.length * 2), radius, 8, false);
        geometries.push(geometry);

        const mesh = new THREE.Mesh(geometry, strokeMaterial);
        mesh.position.z = layerDepth + 6.05;
        root.add(mesh);
        drawableCount += 1;
      });
    }
  });

  if (!drawableCount) {
    Object.values(materials).forEach((material) => material.dispose());
    throw new Error('The Ramayana emblem did not contain any drawable vector paths.');
  }

  root.scale.set(LOGO_SCALE, -LOGO_SCALE, LOGO_SCALE);
  root.position.set(-64 * LOGO_SCALE, 64 * LOGO_SCALE, -0.16);
  root.updateMatrixWorld(true);

  return {
    root,
    geometries,
    materials: Object.values(materials),
  };
}

function disposeEnvironmentScene(environmentScene) {
  environmentScene.traverse((object) => {
    object.geometry?.dispose?.();
    if (object.material) {
      const list = Array.isArray(object.material) ? object.material : [object.material];
      list.forEach((material) => material.dispose?.());
    }
  });
}

export function IntroLoader({ ready, reducedMotion = false, tagline, subtitle, onComplete }) {
  const mountRef = useRef(null);
  const readyRef = useRef(ready);
  const onCompleteRef = useRef(onComplete);
  const finishRef = useRef(null);
  const [visible, setVisible] = useState(true);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [modelReady, setModelReady] = useState(false);

  readyRef.current = ready;
  onCompleteRef.current = onComplete;

  const attemptFinish = useCallback(() => {
    finishRef.current?.();
  }, []);

  useEffect(() => {
    let disposed = false;
    let finished = false;
    let entranceComplete = false;
    let frameId = 0;
    let fallbackTimer = 0;
    let completionTimer = 0;
    let resizeObserver = null;
    let resizeHandler = null;
    let renderer = null;
    let scene = null;
    let camera = null;
    let animatedLogo = null;
    let environmentTarget = null;
    let environmentGenerator = null;
    let logoResources = null;
    let sweepLight = null;
    let modelStartTime = 0;
    let logoSize = 4.5;
    let mountedCanvas = false;

    const releaseGraphicsResources = () => {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
      resizeObserver?.disconnect();
      resizeObserver = null;
      if (resizeHandler) window.removeEventListener('resize', resizeHandler);
      resizeHandler = null;
      if (logoResources) {
        logoResources.geometries.forEach((geometry) => geometry.dispose());
        logoResources.materials.forEach((material) => material.dispose());
      }
      environmentTarget?.dispose();
      environmentGenerator?.dispose();
      if (renderer) {
        renderer.renderLists?.dispose?.();
        renderer.dispose();
        renderer.forceContextLoss?.();
        if (mountedCanvas) renderer.domElement.remove();
      }
      renderer = null;
      scene = null;
      camera = null;
      animatedLogo = null;
      logoResources = null;
      environmentTarget = null;
      environmentGenerator = null;
      sweepLight = null;
      mountedCanvas = false;
    };

    const disposeRenderer = () => {
      if (disposed) return;
      disposed = true;
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(completionTimer);
      releaseGraphicsResources();
    };

    const finish = () => {
      if (finished || disposed || !entranceComplete || !readyRef.current) return;
      finished = true;
      disposeRenderer();
      setVisible(false);
      completionTimer = window.setTimeout(() => {
        onCompleteRef.current?.();
      }, 480);
    };
    finishRef.current = finish;

    const startFallback = () => {
      if (disposed || entranceComplete) return;
      releaseGraphicsResources();
      setFallbackMode(true);
      setModelReady(false);
      fallbackTimer = window.setTimeout(() => {
        entranceComplete = true;
        finish();
      }, reducedMotion ? 650 : FALLBACK_DURATION);
    };

    if (reducedMotion) {
      startFallback();
      return () => {
        finishRef.current = null;
        disposeRenderer();
      };
    }

    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'low-power',
        premultipliedAlpha: false,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.domElement.className = 'intro-loader__webgl';
      renderer.domElement.setAttribute('aria-hidden', 'true');
      mountRef.current?.appendChild(renderer.domElement);
      mountedCanvas = true;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(35, 1, 0.1, 140);
      camera.position.set(0, 0, 28);

      const hemisphere = new THREE.HemisphereLight(0xffe6c1, 0x193426, 1.35);
      scene.add(hemisphere);

      const ambient = new THREE.AmbientLight(0xffffff, 0.62);
      scene.add(ambient);

      const keyLight = new THREE.DirectionalLight(0xffe6bb, 4.2);
      keyLight.position.set(-3.8, 5.4, 7);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x8cae91, 2.1);
      rimLight.position.set(4.2, 1.4, -4.5);
      scene.add(rimLight);

      sweepLight = new THREE.PointLight(0xffd58a, 78, 24, 1.7);
      sweepLight.position.set(-3.8, 2.2, 3.2);
      scene.add(sweepLight);

      environmentGenerator = new THREE.PMREMGenerator(renderer);
      environmentGenerator.compileEquirectangularShader?.();
      const environmentScene = new RoomEnvironment();
      environmentTarget = environmentGenerator.fromScene(environmentScene, 0.04);
      scene.environment = environmentTarget.texture;
      disposeEnvironmentScene(environmentScene);

      const resize = () => {
        if (!renderer || !camera || !mountRef.current) return;
        const rect = mountRef.current.getBoundingClientRect();
        const width = Math.max(1, rect.width);
        const height = Math.max(1, rect.height);
        const targetPixels = THREE.MathUtils.clamp(
          Math.min(width * 0.48, height * 0.34, 230),
          118,
          230,
        );

        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.z = (logoSize * height) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * targetPixels) + 1.1;
        camera.lookAt(0, 0, 0.22);
        camera.updateProjectionMatrix();
      };

      resizeObserver = new ResizeObserver(resize);
      if (mountRef.current) resizeObserver.observe(mountRef.current);
      resizeHandler = resize;
      window.addEventListener('resize', resize);

      const loadEmblem = async () => {
        try {
          const response = await fetch('/ramayana-mark.svg');
          if (!response.ok) throw new Error('Unable to load the Ramayana emblem.');
          const svgMarkup = await response.text();
          if (disposed) return;

          logoResources = createExtrudedEmblem(svgMarkup);
          animatedLogo = new THREE.Group();
          animatedLogo.add(logoResources.root);
          scene.add(animatedLogo);

          const bounds = new THREE.Box3().setFromObject(animatedLogo);
          const dimensions = bounds.getSize(new THREE.Vector3());
          logoSize = Math.max(dimensions.x, dimensions.y, 4.2);

          animatedLogo.scale.setScalar(0.76);
          animatedLogo.position.set(0, 0, -1.35);
          animatedLogo.rotation.set(-0.14, 0, 0);

          resize();
          setFallbackMode(false);
          setModelReady(true);
          modelStartTime = performance.now();

          if (frameId) window.cancelAnimationFrame(frameId);
          const renderFrame = (now) => {
            frameId = 0;
            if (disposed || !renderer || !scene || !camera || !animatedLogo) return;

            const elapsed = now - modelStartTime;
            const linear = THREE.MathUtils.clamp(elapsed / INTRO_DURATION, 0, 1);
            const ease = 1 - Math.pow(1 - linear, 3);

            animatedLogo.rotation.y = TWO_PI * ease;
            animatedLogo.rotation.x = -0.14 * (1 - ease);
            animatedLogo.rotation.z = 0.035 * Math.sin(linear * Math.PI * 2) * (1 - ease);
            animatedLogo.position.z = -1.35 * (1 - ease);
            animatedLogo.scale.setScalar(0.76 + 0.24 * ease);

            if (sweepLight) {
              sweepLight.position.x = -5.2 + 10.4 * ease;
              sweepLight.position.y = 2.1 + Math.sin(linear * Math.PI) * 1.3;
              sweepLight.position.z = 3.2 + Math.sin(linear * Math.PI) * 1.8;
              sweepLight.intensity = 48 + Math.sin(linear * Math.PI) * 68;
            }

            renderer.render(scene, camera);

            if (linear < 1) {
              frameId = window.requestAnimationFrame(renderFrame);
            } else {
              entranceComplete = true;
              finish();
            }
          };

          renderer.render(scene, camera);
          frameId = window.requestAnimationFrame(renderFrame);
        } catch (error) {
          if (!disposed) {
            console.warn('[Ramayana loader] Falling back to the static emblem.', error);
            startFallback();
          }
        }
      };

      loadEmblem();

      return () => {
        window.removeEventListener('resize', resize);
        finishRef.current = null;
        disposeRenderer();
      };
    } catch (error) {
      console.warn('[Ramayana loader] WebGL is unavailable; using the static emblem.', error);
      startFallback();
      return () => {
        finishRef.current = null;
        disposeRenderer();
      };
    }
  }, [reducedMotion]);

  useEffect(() => {
    if (ready) attemptFinish();
  }, [ready, attemptFinish]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="intro-loader"
          role="status"
          aria-live="polite"
          aria-label={tagline || 'Preparing the Ramayana journey'}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.46, ease: 'easeOut' }}
        >
          <div className="intro-loader__aura" />
          <div className="intro-loader__stage" ref={mountRef}>
            {(!modelReady || fallbackMode) && (
              <img className="intro-loader__fallback" src="/ramayana-mark.svg" alt="Ramayana Journey emblem" />
            )}
          </div>
          <div className="intro-loader__copy">
            <span className="intro-loader__eyebrow">{tagline || 'THE RAMAYANA JOURNEY'}</span>
            <strong>{subtitle || 'From Ayodhya to Lanka and beyond'}</strong>
            <span className="intro-loader__progress" aria-hidden="true"><i /></span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
