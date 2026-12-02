import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const INTRO_DURATION = 2450;
const FALLBACK_DURATION = 1650;
const LOGO_SCALE = 0.052;
const OM_DEPTH = 15;
const BEVEL_SIZE = 1.15;
const BEVEL_THICKNESS = 1.55;
const TWO_PI = Math.PI * 2;

function createOmMaterials() {
  return {
    front: new THREE.MeshPhysicalMaterial({
      color: '#d9aa50',
      metalness: 1,
      roughness: 0.17,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      envMapIntensity: 2.45,
      side: THREE.DoubleSide,
    }),
    edge: new THREE.MeshPhysicalMaterial({
      color: '#9a641f',
      metalness: 0.99,
      roughness: 0.2,
      clearcoat: 0.82,
      clearcoatRoughness: 0.16,
      envMapIntensity: 2.25,
      side: THREE.DoubleSide,
    }),
    highlight: new THREE.MeshPhysicalMaterial({
      color: '#ffdf94',
      metalness: 0.98,
      roughness: 0.12,
      clearcoat: 1,
      envMapIntensity: 2.7,
      side: THREE.DoubleSide,
    }),
  };
}

function createExtrudedOm(svgMarkup) {
  const svgLoader = new SVGLoader();
  const parsed = svgLoader.parse(svgMarkup);
  const materials = createOmMaterials();
  const root = new THREE.Group();
  const geometries = [];
  let shapeCount = 0;

  parsed.paths.forEach((path) => {
    const fill = String(path.userData?.style?.fill || 'none').toLowerCase();
    if (fill === 'none' || fill === 'transparent') return;

    const shapes = SVGLoader.createShapes(path);
    if (!shapes.length) return;

    // The Om itself is one solid, thick metal object. The second material is
    // assigned to the bevel and side faces so the depth reads as dark gold.
    const geometry = new THREE.ExtrudeGeometry(shapes, {
      depth: OM_DEPTH,
      steps: 1,
      bevelEnabled: true,
      bevelSegments: 7,
      bevelSize: BEVEL_SIZE,
      bevelThickness: BEVEL_THICKNESS,
      curveSegments: 24,
    });
    geometry.computeVertexNormals();
    geometries.push(geometry);

    const metalOm = new THREE.Mesh(geometry, [materials.front, materials.edge]);
    metalOm.castShadow = false;
    metalOm.receiveShadow = false;
    root.add(metalOm);
    shapeCount += shapes.length;

    // A fine polished line follows the front perimeter. It catches the moving
    // studio light and makes the thick golden edge visible during the turn.
    path.subPaths.forEach((subPath) => {
      const points = subPath.getPoints(36);
      if (points.length < 3) return;
      const closed = Boolean(subPath.autoClose);
      const curve = new THREE.CatmullRomCurve3(
        points.map((point) => new THREE.Vector3(
          point.x,
          point.y,
          OM_DEPTH + BEVEL_THICKNESS + 0.08,
        )),
        closed,
        'centripetal',
      );
      const edgeGeometry = new THREE.TubeGeometry(
        curve,
        Math.max(48, points.length * 2),
        0.48,
        7,
        closed,
      );
      geometries.push(edgeGeometry);
      root.add(new THREE.Mesh(edgeGeometry, materials.highlight));
    });
  });

  if (!shapeCount) {
    Object.values(materials).forEach((material) => material.dispose());
    throw new Error('The Om vector did not contain an extrudable shape.');
  }

  // SVG coordinates are top-left based; flip Y so the emblem faces the camera.
  root.scale.set(LOGO_SCALE, -LOGO_SCALE, LOGO_SCALE);
  root.position.set(-64 * LOGO_SCALE, 64 * LOGO_SCALE, 0);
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

export function IntroLoader({ reducedMotion = false, tagline, subtitle, onComplete, onUnlockAudio }) {
  const mountRef = useRef(null);
  const onCompleteRef = useRef(onComplete);
  const [visible, setVisible] = useState(true);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [modelReady, setModelReady] = useState(false);

  onCompleteRef.current = onComplete;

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
    let animatedOm = null;
    let environmentTarget = null;
    let environmentGenerator = null;
    let omResources = null;
    let sweepLight = null;
    let keyLight = null;
    let modelStartTime = 0;
    let logoSize = 5.8;
    let mountedCanvas = false;

    const releaseGraphicsResources = () => {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
      resizeObserver?.disconnect();
      resizeObserver = null;
      if (resizeHandler) window.removeEventListener('resize', resizeHandler);
      resizeHandler = null;

      if (omResources) {
        omResources.geometries.forEach((geometry) => geometry.dispose());
        omResources.materials.forEach((material) => material.dispose());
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
      animatedOm = null;
      omResources = null;
      environmentTarget = null;
      environmentGenerator = null;
      sweepLight = null;
      keyLight = null;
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
      // The page is intentionally not mounted behind this intro. Do not wait
      // for map readiness here: the map can only start after onComplete fires.
      if (finished || disposed || !entranceComplete) return;
      finished = true;
      disposeRenderer();
      setVisible(false);
      completionTimer = window.setTimeout(() => {
        onCompleteRef.current?.();
      }, 480);
    };

    const startFallback = () => {
      if (disposed || entranceComplete) return;
      releaseGraphicsResources();
      setFallbackMode(true);
      setModelReady(false);
      fallbackTimer = window.setTimeout(() => {
        entranceComplete = true;
        finish();
      }, reducedMotion ? 500 : FALLBACK_DURATION);
    };

    if (reducedMotion) {
      startFallback();
      return () => disposeRenderer();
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
      renderer.toneMappingExposure = 1.24;
      renderer.domElement.className = 'intro-loader__webgl';
      renderer.domElement.setAttribute('aria-hidden', 'true');
      renderer.domElement.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        startFallback();
      }, { once: true });
      mountRef.current?.appendChild(renderer.domElement);
      mountedCanvas = true;

      scene = new THREE.Scene();
      camera = new THREE.PerspectiveCamera(34, 1, 0.1, 140);
      camera.position.set(0, 0, 28);

      scene.add(new THREE.HemisphereLight(0xffe9c8, 0x17291e, 1.25));
      scene.add(new THREE.AmbientLight(0xffffff, 0.48));

      keyLight = new THREE.DirectionalLight(0xffedc9, 4.8);
      keyLight.position.set(-4.5, 5.5, 7);
      scene.add(keyLight);

      const rim = new THREE.DirectionalLight(0x92b49a, 2.2);
      rim.position.set(4.5, 1.4, -5);
      scene.add(rim);

      const edgeKick = new THREE.DirectionalLight(0xffd27d, 3.5);
      edgeKick.position.set(-6, -2, 5);
      scene.add(edgeKick);

      sweepLight = new THREE.PointLight(0xffd58a, 95, 25, 1.55);
      sweepLight.position.set(-6, 2.6, 4.2);
      scene.add(sweepLight);

      environmentGenerator = new THREE.PMREMGenerator(renderer);
      environmentGenerator.compileEquirectangularShader?.();
      const environmentScene = new RoomEnvironment();
      environmentTarget = environmentGenerator.fromScene(environmentScene, 0.035);
      scene.environment = environmentTarget.texture;
      disposeEnvironmentScene(environmentScene);

      const resize = () => {
        if (!renderer || !camera || !mountRef.current) return;
        const rect = mountRef.current.getBoundingClientRect();
        const width = Math.max(1, rect.width);
        const height = Math.max(1, rect.height);
        const targetPixels = THREE.MathUtils.clamp(
          Math.min(width * 0.48, height * 0.36, 245),
          118,
          245,
        );

        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.position.z = (logoSize * height)
          / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * targetPixels) + 1.4;
        camera.lookAt(0, 0, 0.42);
        camera.updateProjectionMatrix();
      };

      resizeObserver = new ResizeObserver(resize);
      if (mountRef.current) resizeObserver.observe(mountRef.current);
      resizeHandler = resize;
      window.addEventListener('resize', resize);

      const loadOm = async () => {
        try {
          const response = await fetch('/ramayana-om.svg');
          if (!response.ok) throw new Error('Unable to load the metallic Om vector.');
          const svgMarkup = await response.text();
          if (disposed) return;

          omResources = createExtrudedOm(svgMarkup);
          animatedOm = new THREE.Group();
          animatedOm.add(omResources.root);
          scene.add(animatedOm);

          const bounds = new THREE.Box3().setFromObject(animatedOm);
          const dimensions = bounds.getSize(new THREE.Vector3());
          logoSize = Math.max(dimensions.x, dimensions.y, 5.3);

          // Start oversized at the exact final center point. The scale,
          // rotation and light sweep together create the "coming forward"
          // feeling without translating the Om away from its resting position.
          const startingScale = 1.42;
          animatedOm.scale.setScalar(startingScale);
          animatedOm.position.set(0, 0, 0);
          animatedOm.rotation.set(-0.055, 0, 0.028);

          resize();
          setFallbackMode(false);
          setModelReady(true);
          modelStartTime = performance.now();

          const renderFrame = (now) => {
            frameId = 0;
            if (disposed || !renderer || !scene || !camera || !animatedOm) return;

            const elapsed = now - modelStartTime;
            const progress = THREE.MathUtils.clamp(elapsed / INTRO_DURATION, 0, 1);
            const rotationEase = 1 - Math.pow(1 - progress, 2.7);
            const shine = Math.sin(progress * Math.PI);
            const finalEdgeGlint = Math.pow(progress, 12);

            // One complete Y-axis revolution. The Om stays centered while
            // shrinking from an oversized foreground read to exactly 100%.
            // A tiny, rapidly damped scale oscillation gives the final landing
            // a physical settle without changing its final resting size.
            const settlingScale = 1
              + 0.42 * Math.pow(1 - progress, 2.25)
              + 0.018 * Math.sin(progress * Math.PI * 5) * (1 - progress);

            animatedOm.rotation.y = TWO_PI * rotationEase;
            animatedOm.rotation.x = -0.055 * (1 - rotationEase);
            animatedOm.rotation.z = 0.028 * (1 - rotationEase);
            animatedOm.position.set(0, 0, 0);
            animatedOm.scale.setScalar(settlingScale);

            if (sweepLight) {
              sweepLight.position.x = -7 + 14 * rotationEase;
              sweepLight.position.y = 2.2 + shine * 1.5;
              sweepLight.position.z = 4.2 + shine * 2.2;
              sweepLight.intensity = 42 + shine * 88 + finalEdgeGlint * 38;
            }
            if (keyLight) {
              keyLight.position.x = -4.5 + 9 * rotationEase;
              keyLight.intensity = 4.8 + finalEdgeGlint * 1.5;
            }

            renderer.render(scene, camera);

            if (progress < 1) {
              frameId = window.requestAnimationFrame(renderFrame);
            } else {
              entranceComplete = true;
              finish();
            }
          };

          // The animation starts only after the actual metallic mesh is ready.
          renderer.render(scene, camera);
          frameId = window.requestAnimationFrame(renderFrame);
        } catch (error) {
          if (!disposed) {
            console.warn('[Ramayana loader] Falling back to the static Om mark.', error);
            startFallback();
          }
        }
      };

      loadOm();

      return () => {
        finishRefCleanup();
      };
    } catch (error) {
      console.warn('[Ramayana loader] WebGL unavailable; using the static Om mark.', error);
      startFallback();
      return () => disposeRenderer();
    }

    function finishRefCleanup() {
      disposeRenderer();
    }
  }, [reducedMotion]);

  // The static HTML boot screen covers the empty React root during first paint.
  // Remove it only after this component has a visible replacement: the rendered
  // Three.js mesh, or the SVG fallback when WebGL is unavailable/reduced.
  useEffect(() => {
    if (!modelReady && !fallbackMode) return undefined;

    const bootLoader = document.getElementById('boot-loader');
    if (!bootLoader) return undefined;

    bootLoader.classList.add('boot-loader--leaving');
    const removalTimer = window.setTimeout(() => {
      bootLoader.remove();
    }, 240);

    return () => window.clearTimeout(removalTimer);
  }, [fallbackMode, modelReady]);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="intro-loader"
          onPointerDownCapture={onUnlockAudio}
          onTouchStartCapture={onUnlockAudio}
          role="status"
          aria-live="polite"
          aria-label={tagline || 'Preparing the Ramayana journey'}
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.46, ease: 'easeOut' }}
        >
          <div className="intro-loader__aura" />
          <div className="intro-loader__stage" ref={mountRef}>
            {(!modelReady || fallbackMode) && (
              <img className="intro-loader__fallback" src="/ramayana-om.svg" alt="Om symbol" />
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
