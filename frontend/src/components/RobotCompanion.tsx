import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { defaultColors } from '../content.ts';
import { getPointer } from '../lib/pointerStore.ts';

interface RobotCompanionProps {
  size?: number;
  calm?: boolean;
  paused?: boolean;
  clientX?: number;
  clientY?: number;
  isIdle?: boolean;
  onInteractiveHoverStart?: (label?: string) => void;
  onInteractiveHoverEnd?: () => void;
  className?: string;
}

const RobotCompanionComponent: React.FC<RobotCompanionProps> = ({
  size = 280,
  calm = false,
  paused = false,
  clientX,
  clientY,
  isIdle,
  onInteractiveHoverStart,
  onInteractiveHoverEnd,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const shadowRef = useRef<HTMLDivElement | null>(null);

  const propsRef = useRef({
    clientX,
    clientY,
    isIdle,
    calm,
    paused,
    onInteractiveHoverStart,
    onInteractiveHoverEnd,
  });

  const loopControlRef = useRef<{
    start: () => void;
    stop: () => void;
    updateRect: () => void;
  } | null>(null);

  useEffect(() => {
    propsRef.current = {
      clientX,
      clientY,
      isIdle,
      calm,
      paused,
      onInteractiveHoverStart,
      onInteractiveHoverEnd,
    };
  }, [clientX, clientY, isIdle, calm, paused, onInteractiveHoverStart, onInteractiveHoverEnd]);

  useEffect(() => {
    if (paused) {
      loopControlRef.current?.stop();
    } else {
      loopControlRef.current?.updateRect();
      loopControlRef.current?.start();
    }
  }, [paused]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const initialPointer = getPointer();
    const pointerState = {
      x: initialPointer.clientX,
      y: initialPointer.clientY,
      active:
        !initialPointer.isIdle &&
        (initialPointer.clientX !== 0 || initialPointer.clientY !== 0),
    };

    // Detect software WebGL
    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    // Setup Scene, Camera & Renderer
    const scene = new THREE.Scene();
    const width = container.clientWidth || size;
    const height = container.clientHeight || size;

    const camera = new THREE.PerspectiveCamera(30, width / height, 0.1, 100);
    camera.position.set(0, 0, 5.2);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5));
    renderer.setSize(width, height);
    container.appendChild(renderer.domElement);

    // Studio 3-point Lighting
    const keyLight = new THREE.DirectionalLight(0xfffbf5, 2.2);
    keyLight.position.set(-3.5, 4.5, 5.0);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xdee5f0, 0.85);
    fillLight.position.set(3.5, -3.0, 3.5);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffffff, 0.6);
    rimLight.position.set(0, 4.0, -3.0);
    scene.add(rimLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0xcfcfd4, 0.95);
    scene.add(hemiLight);

    // Robot Head Group (pivot center)
    const headGroup = new THREE.Group();
    scene.add(headGroup);

    // 1. Off-white glossy Sphere Head
    const headGeom = new THREE.SphereGeometry(1.0, 96, 96);
    const headMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xf5f5f7,
      roughness: 0.35,
      metalness: 0.02,
      clearcoat: 0.45,
      clearcoatRoughness: 0.2,
    });
    const headMesh = new THREE.Mesh(headGeom, headMaterial);
    headGroup.add(headMesh);

    // 2. Front Planar-projected Face Shell for Visor & Eyes
    const faceCanvas = document.createElement('canvas');
    faceCanvas.width = 1024;
    faceCanvas.height = 1024;
    const ctx = faceCanvas.getContext('2d', { willReadFrequently: true })!;

    const faceTexture = new THREE.CanvasTexture(faceCanvas);
    faceTexture.colorSpace = THREE.SRGBColorSpace;
    faceTexture.wrapS = THREE.ClampToEdgeWrapping;
    faceTexture.wrapT = THREE.ClampToEdgeWrapping;
    faceTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

    const faceGeom = new THREE.SphereGeometry(1.005, 96, 96, 0, Math.PI * 2, 0, Math.PI * 0.48);
    faceGeom.rotateX(Math.PI / 2);

    const posAttr = faceGeom.attributes.position;
    const uvAttr = faceGeom.attributes.uv;

    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const u = 0.5 + (x / 1.005) * 0.42;
      const v = 0.5 + (y / 1.005) * 0.42;
      uvAttr.setXY(i, u, v);
    }
    uvAttr.needsUpdate = true;

    const faceMaterial = new THREE.MeshPhysicalMaterial({
      map: faceTexture,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
      roughness: 0.12,
      metalness: 0.05,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
    });
    const faceMesh = new THREE.Mesh(faceGeom, faceMaterial);
    headGroup.add(faceMesh);

    // Pre-render static Visor (rim + black visor + sheen gradient) ONCE to offscreen canvas
    function drawSquircle(
      c: CanvasRenderingContext2D,
      x: number,
      y: number,
      w: number,
      h: number,
      radius: number
    ) {
      const r = Math.min(radius, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.arcTo(x + w, y, x + w, y + r, r);
      c.lineTo(x + w, y + h - r);
      c.arcTo(x + w, y + h, x + w - r, y + h, r);
      c.lineTo(x + r, y + h);
      c.arcTo(x, y + h, x, y + h - r, r);
      c.lineTo(x, y + r);
      c.arcTo(x, y, x + r, y, r);
      c.closePath();
    }

    const visorCanvas = document.createElement('canvas');
    visorCanvas.width = 1024;
    visorCanvas.height = 1024;
    const vCtx = visorCanvas.getContext('2d', { willReadFrequently: true })!;

    const vWidth = 760;
    const vHeight = 510;
    const vRadius = 210;
    const vX = (1024 - vWidth) / 2;
    const vY = (1024 - vHeight) / 2;

    const rimGradient = vCtx.createLinearGradient(vX, vY, vX + vWidth, vY + vHeight);
    const [c0, c1, c2] = defaultColors.rimColors;
    rimGradient.addColorStop(0, c0);
    rimGradient.addColorStop(0.5, c1);
    rimGradient.addColorStop(1, c2);

    vCtx.save();
    drawSquircle(vCtx, vX, vY, vWidth, vHeight, vRadius);
    vCtx.fillStyle = rimGradient;
    vCtx.shadowColor = c1;
    vCtx.shadowBlur = 16;
    vCtx.fill();
    vCtx.restore();

    const rimInset = 36;
    const innerX = vX + rimInset;
    const innerY = vY + rimInset;
    const innerW = vWidth - rimInset * 2;
    const innerH = vHeight - rimInset * 2;
    const innerR = Math.max(20, vRadius - rimInset);

    vCtx.save();
    drawSquircle(vCtx, innerX, innerY, innerW, innerH, innerR);
    vCtx.fillStyle = '#0B0B0E';
    vCtx.fill();

    const sheenGrad = vCtx.createLinearGradient(innerX, innerY, innerX, innerY + innerH * 0.55);
    sheenGrad.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    sheenGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)');
    sheenGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    vCtx.fillStyle = sheenGrad;
    vCtx.fill();
    vCtx.restore();

    const dampingK = 9.0;
    let currentYaw = 0;
    let currentPitch = 0;
    let currentOffsetX = 0;
    let currentOffsetY = 0;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let introProgress = propsRef.current.calm || prefersReducedMotion ? 1.0 : 0.0;
    const introDuration = 1.4;

    let blinkValue = 1.0;
    let nextBlinkTime = 2.5 + Math.random() * 2;
    let isBlinking = false;
    let blinkStartTime = 0;

    const raycaster = new THREE.Raycaster();
    const mouseVector = new THREE.Vector2(-99, -99);
    let isRobotHovered = false;

    const handlePointerMove = (e: PointerEvent) => {
      pointerState.x = e.clientX;
      pointerState.y = e.clientY;
      pointerState.active = true;
    };

    const handlePointerLeave = () => {
      pointerState.active = false;
    };

    const handleMouseOut = (e: MouseEvent) => {
      if (!e.relatedTarget) {
        pointerState.active = false;
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave, { passive: true });
    window.addEventListener('mouseout', handleMouseOut, { passive: true });
    window.addEventListener('blur', handlePointerLeave);

    // Cache container rect to avoid forced layout reflow every frame
    let cachedRect = container.getBoundingClientRect();
    const updateRect = () => {
      if (container) {
        const nextRect = container.getBoundingClientRect();
        if (nextRect.width > 0 || nextRect.height > 0) {
          cachedRect = nextRect;
        }
      }
    };
    window.addEventListener('resize', updateRect);
    window.addEventListener('scroll', updateRect, { passive: true });

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        if (!container) return;
        const newW = container.clientWidth || size;
        const newH = container.clientHeight || size;
        camera.aspect = newW / newH;
        camera.updateProjectionMatrix();
        renderer.setSize(newW, newH);
        updateRect();
      });
      resizeObserver.observe(container);
    }

    // Refresh cached rect briefly while modal / showcase entrance transitions settle
    const rectRefreshInterval = window.setInterval(updateRect, 100);
    const rectRefreshTimeout = window.setTimeout(() => {
      window.clearInterval(rectRefreshInterval);
    }, 1200);

    // State trackers to skip redundant work
    let lastEyeShiftX = -9999;
    let lastEyeShiftY = -9999;
    let lastBlinkValue = -9999;
    let lastShadowScale = -9999;
    let lastShadowOpacity = -9999;
    let lastRaycastClientX = -9999;
    let lastRaycastClientY = -9999;
    let lastRaycastRotY = -9999;
    let lastRaycastRotX = -9999;

    const drawFaceEyes = (eyeShiftX: number, eyeShiftY: number, blinkVal: number) => {
      lastEyeShiftX = eyeShiftX;
      lastEyeShiftY = eyeShiftY;
      lastBlinkValue = blinkVal;

      const eyeBaseW = 104;
      const eyeBaseH = 190 * blinkVal;
      const eyeSep = 260;

      const eyeCenterY = 512 + eyeShiftY;
      const leftEyeX = 512 - eyeSep / 2 + eyeShiftX;
      const rightEyeX = 512 + eyeSep / 2 + eyeShiftX;

      ctx.clearRect(0, 0, 1024, 1024);
      ctx.drawImage(visorCanvas, 0, 0);

      const drawEye = (centerX: number) => {
        ctx.save();
        ctx.translate(centerX, eyeCenterY);
        ctx.beginPath();
        const rx = eyeBaseW / 2;
        const ry = Math.max(1, eyeBaseH / 2);
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
        ctx.shadowBlur = 8;
        ctx.fill();

        if (blinkVal > 0.6) {
          ctx.beginPath();
          ctx.ellipse(rx * 0.32, -ry * 0.32, rx * 0.28, ry * 0.22, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
          ctx.shadowBlur = 0;
          ctx.fill();
        }

        ctx.restore();
      };

      drawEye(leftEyeX);
      drawEye(rightEyeX);

      faceTexture.needsUpdate = true;
    };

    // Draw initial neutral face texture immediately
    drawFaceEyes(0, 0, 1.0);

    // Animation Loop with Visibility, Intersection, and External Pause Control
    const clock = new THREE.Clock();
    let totalTime = 0;
    let frameId = 0;
    let isVisible = true;
    let isDocVisible = typeof document !== 'undefined' ? !document.hidden : true;
    let isRunning = false;

    const startLoop = () => {
      if (isRunning || !isVisible || !isDocVisible || propsRef.current.paused) return;
      isRunning = true;
      clock.start();
      frameId = requestAnimationFrame(render);
    };

    const stopLoop = () => {
      if (!isRunning) return;
      isRunning = false;
      cancelAnimationFrame(frameId);
      clock.stop();
    };

    loopControlRef.current = {
      start: startLoop,
      stop: stopLoop,
      updateRect,
    };

    const render = () => {
      if (!isVisible || !isDocVisible || propsRef.current.paused) {
        isRunning = false;
        return;
      }

      frameId = requestAnimationFrame(render);

      const delta = Math.min(clock.getDelta(), 0.1);
      const dt = Math.min(delta, 0.05);
      totalTime += dt;
      const time = totalTime;

      const currentProps = propsRef.current;
      const calmActive = currentProps.calm;

      // 1. Intro Animation Logic
      if (introProgress < 1.0) {
        introProgress += delta / introDuration;
        if (introProgress > 1.0) introProgress = 1.0;
      }

      const p = introProgress;
      const introY = p < 1.0 ? -3.2 * Math.pow(1 - p, 2.5) : 0;
      const introScale = p < 1.0 ? 0.6 + 0.45 * Math.sin(p * Math.PI * 0.95) : 1.0;

      // 2. Idle Floating Bob
      const bobFreq = calmActive ? 1.6 : 2.1;
      const bobAmp = calmActive ? 0.04 : 0.085;
      const bobY = prefersReducedMotion ? 0 : Math.sin(time * bobFreq) * bobAmp;
      const effectiveY = introY + (introProgress >= 0.9 ? bobY : 0);

      // Floor shadow scale & opacity (only update DOM when changed)
      if (shadowRef.current) {
        const shadowScale = 1.0 - (effectiveY / 0.12) * 0.15;
        const shadowOpacity = Math.max(0.18, 0.42 - (effectiveY / 0.12) * 0.16);
        const introShadowOpacity = Math.min(1.0, introProgress * 1.5) * shadowOpacity;
        const finalScale = Math.max(0.7, shadowScale * introScale);
        if (
          Math.abs(finalScale - lastShadowScale) > 0.005 ||
          Math.abs(introShadowOpacity - lastShadowOpacity) > 0.005
        ) {
          lastShadowScale = finalScale;
          lastShadowOpacity = introShadowOpacity;
          shadowRef.current.style.transform = `scale(${finalScale})`;
          shadowRef.current.style.opacity = `${introShadowOpacity}`;
        }
      }

      // 3. Absolute Pointer Normalized Relative to Robot Center (-1..1, clamped)
      const robotCenterX = cachedRect.left + cachedRect.width / 2;
      const robotCenterY = cachedRect.top + cachedRect.height / 2;
      const halfW = (window.innerWidth || 1) * 0.5;
      const halfH = (window.innerHeight || 1) * 0.5;

      const livePointer = getPointer();
      const isPointerActive = pointerState.active && !livePointer.isIdle;
      const currentClientX = pointerState.active ? pointerState.x : livePointer.clientX;
      const currentClientY = pointerState.active ? pointerState.y : livePointer.clientY;

      const dx = isPointerActive
        ? Math.max(-1, Math.min(1, (currentClientX - robotCenterX) / halfW))
        : 0;
      const dy = isPointerActive
        ? Math.max(-1, Math.min(1, (currentClientY - robotCenterY) / halfH))
        : 0;

      const activeMaxYaw = calmActive ? 0.38 : 0.94;
      const activeMaxPitch = calmActive ? 0.21 : 0.46;

      const targetYaw = dx * activeMaxYaw;
      const targetPitch = dy * activeMaxPitch;

      // 4. Critically damped frame-rate-independent smoothing + angular speed cap
      const alpha = 1 - Math.exp(-dt * dampingK);
      const maxAngularSpeed = THREE.MathUtils.degToRad(calmActive ? 90 : 240);
      const maxStep = maxAngularSpeed * dt;

      const rawStepYaw = (targetYaw - currentYaw) * alpha;
      const rawStepPitch = (targetPitch - currentPitch) * alpha;

      currentYaw += Math.max(-maxStep, Math.min(maxStep, rawStepYaw));
      currentPitch += Math.max(-maxStep, Math.min(maxStep, rawStepPitch));

      const parallaxScale = calmActive ? 0.06 : 0.12;
      const targetOffsetX = isPointerActive ? dx * parallaxScale : 0;
      const targetOffsetY = isPointerActive ? -dy * (parallaxScale * 0.65) : 0;
      currentOffsetX += (targetOffsetX - currentOffsetX) * alpha;
      currentOffsetY += (targetOffsetY - currentOffsetY) * alpha;

      headGroup.rotation.y = currentYaw;
      headGroup.rotation.x = currentPitch;

      headGroup.position.x = currentOffsetX;
      headGroup.position.y = effectiveY + currentOffsetY;
      headGroup.scale.set(introScale, introScale, introScale);

      // 5. Eye Blink Logic
      if (!isBlinking && time >= nextBlinkTime) {
        isBlinking = true;
        blinkStartTime = time;
      }
      if (isBlinking) {
        const blinkElapsed = time - blinkStartTime;
        const blinkDuration = 0.13;
        if (blinkElapsed < blinkDuration) {
          const phase = (blinkElapsed / blinkDuration) * Math.PI;
          blinkValue = 1.0 - Math.sin(phase) * 0.92;
        } else {
          blinkValue = 1.0;
          isBlinking = false;
          nextBlinkTime = time + 3.0 + Math.random() * 3.5;
        }
      }

      // 6. Draw 2D Face Texture (ONLY redraw and update texture when eyes/blink actually change)
      const eyeShiftX = (currentYaw / activeMaxYaw) * 36;
      const eyeShiftY = (currentPitch / activeMaxPitch) * 26;

      const faceChanged =
        Math.abs(eyeShiftX - lastEyeShiftX) > 0.08 ||
        Math.abs(eyeShiftY - lastEyeShiftY) > 0.08 ||
        Math.abs(blinkValue - lastBlinkValue) > 0.005;

      if (faceChanged) {
        drawFaceEyes(eyeShiftX, eyeShiftY, blinkValue);
      }

      // 7. Raycasting for hover detection on the Robot (skip when pointer and head are stationary)
      let shouldRaycast = false;
      if (
        Math.abs(currentClientX - lastRaycastClientX) > 0.5 ||
        Math.abs(currentClientY - lastRaycastClientY) > 0.5 ||
        Math.abs(headGroup.rotation.y - lastRaycastRotY) > 0.015 ||
        Math.abs(headGroup.rotation.x - lastRaycastRotX) > 0.015
      ) {
        shouldRaycast = true;
        lastRaycastClientX = currentClientX;
        lastRaycastClientY = currentClientY;
        lastRaycastRotY = headGroup.rotation.y;
        lastRaycastRotX = headGroup.rotation.x;
      }

      if (shouldRaycast) {
        if (!pointerState.active) {
          if (isRobotHovered) {
            isRobotHovered = false;
            propsRef.current.onInteractiveHoverEnd?.();
          }
        } else {
          const normMouseX = (currentClientX / (window.innerWidth || 1)) * 2 - 1;
          const normMouseY = -((currentClientY / (window.innerHeight || 1)) * 2 - 1);
          mouseVector.set(normMouseX, normMouseY);
          raycaster.setFromCamera(mouseVector, camera);
          const intersects = raycaster.intersectObject(headMesh);

          if (intersects.length > 0) {
            if (!isRobotHovered) {
              isRobotHovered = true;
              propsRef.current.onInteractiveHoverStart?.('robot');
            }
          } else {
            if (isRobotHovered) {
              isRobotHovered = false;
              propsRef.current.onInteractiveHoverEnd?.();
            }
          }
        }
      }

      renderer.render(scene, camera);
    };

    // IntersectionObserver to pause loop when offscreen
    let observer: IntersectionObserver | null = null;
    if (container && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        ([entry]) => {
          isVisible = entry.isIntersecting;
          if (isVisible) {
            updateRect();
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0 }
      );
      observer.observe(container);
    }

    // VisibilityChange to pause loop when tab is in background
    const handleVisibility = () => {
      isDocVisible = !document.hidden;
      if (isDocVisible) {
        startLoop();
      } else {
        stopLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    if (propsRef.current.paused) {
      renderer.render(scene, camera);
    } else {
      startLoop();
    }

    // Resize Handler
    const handleResize = () => {
      if (!container) return;
      const newW = container.clientWidth || size;
      const newH = container.clientHeight || size;
      camera.aspect = newW / newH;
      camera.updateProjectionMatrix();
      renderer.setSize(newW, newH);
      updateRect();
    };

    window.addEventListener('resize', handleResize);

    return () => {
      stopLoop();
      loopControlRef.current = null;
      window.clearInterval(rectRefreshInterval);
      window.clearTimeout(rectRefreshTimeout);
      observer?.disconnect();
      resizeObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('resize', updateRect);
      window.removeEventListener('scroll', updateRect);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
      window.removeEventListener('mouseout', handleMouseOut);
      window.removeEventListener('blur', handlePointerLeave);
      if (renderer.domElement && container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      headGeom.dispose();
      faceGeom.dispose();
      headMaterial.dispose();
      faceMaterial.dispose();
      faceTexture.dispose();
      renderer.dispose();
    };
  }, [size]);

  const shadowW = Math.round(size * 0.7);
  const shadowH = Math.round(size * 0.1);

  return (
    <div className={`relative flex flex-col items-center justify-center select-none ${className}`}>
      <div
        ref={mountRef}
        data-cursor="interactive"
        style={{ width: `${size}px`, height: `${size}px` }}
        className="relative z-10 flex items-center justify-center cursor-pointer"
        onMouseEnter={() => onInteractiveHoverStart?.('robot')}
        onMouseLeave={onInteractiveHoverEnd}
      />

      <div
        ref={shadowRef}
        style={{
          width: `${shadowW}px`,
          height: `${shadowH}px`,
          filter: 'blur(16px)',
          opacity: 0.38,
        }}
        className="-mt-5 rounded-[100%] bg-[#9696A3] pointer-events-none will-change-transform"
        aria-hidden="true"
      />
    </div>
  );
};

export const RobotCompanion = React.memo(RobotCompanionComponent);