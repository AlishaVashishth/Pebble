import React, { useEffect, useRef, useState } from 'react';
import { defaultColors } from '../content.ts';
import { getPointer, subscribeHover } from '../lib/pointerStore.ts';

interface CursorProps {
  hoverType?: string | null;
}

export const Cursor: React.FC<CursorProps> = ({ hoverType: explicitHoverType }) => {
  const ringRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);
  const [delegatedHover, setDelegatedHover] = useState<string | null>(null);

  // Subscribe to hover changes without triggering mousemove renders
  useEffect(() => {
    return subscribeHover((type) => {
      setDelegatedHover(type);
    });
  }, []);

  const activeHover =
    explicitHoverType !== undefined && explicitHoverType !== null
      ? explicitHoverType
      : delegatedHover;

  const activeHoverRef = useRef<string | null>(activeHover);
  useEffect(() => {
    activeHoverRef.current = activeHover;
  }, [activeHover]);

  const pointerRef = useRef({
    x: -100,
    y: -100,
    hasMoved: false,
  });

  useEffect(() => {
    // Only show custom cursor on fine/mouse pointer devices
    const isFine =
      window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(any-pointer: fine)').matches;

    if (!isFine) return;

    let ringX = -100;
    let ringY = -100;
    let initializedRing = false;
    let lastTime = performance.now();
    let animId: number;

    const handlePointerMove = (e: PointerEvent) => {
      pointerRef.current.x = e.clientX;
      pointerRef.current.y = e.clientY;
      pointerRef.current.hasMoved = true;
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!pointerRef.current.hasMoved) {
        const storePointer = getPointer();
        if (storePointer.clientX > 0 || storePointer.clientY > 0) {
          pointerRef.current.x = storePointer.clientX;
          pointerRef.current.y = storePointer.clientY;
          pointerRef.current.hasMoved = true;
        }
      }

      const targetX = pointerRef.current.x;
      const targetY = pointerRef.current.y;

      if (pointerRef.current.hasMoved) {
        if (!initializedRing) {
          initializedRing = true;
          ringX = targetX;
          ringY = targetY;
        }

        const hoverOpacity = activeHoverRef.current === 'input' ? '0.25' : '1';

        // Ultra-low latency: Dot follows instantaneously with 0 delay
        if (dotRef.current) {
          dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate(-50%, -50%)`;
          dotRef.current.style.opacity = hoverOpacity;
        }

        // Delta-time exponential follow (~0.37 at 60Hz, consistent across 60Hz and 120Hz)
        const alpha = 1 - Math.exp(-dt * 28);
        ringX += (targetX - ringX) * alpha;
        ringY += (targetY - ringY) * alpha;

        if (ringRef.current) {
          ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
          ringRef.current.style.opacity = hoverOpacity;
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('pointermove', handlePointerMove);
    };
  }, []);

  const isInput = activeHover === 'input';
  const isExpanded = activeHover !== null && !isInput;
  const borderColor = defaultColors.cursorRing;
  const fillColor = isExpanded ? defaultColors.cursorFill : 'transparent';

  return (
    <div
      className="hidden pointer-events-none md:block fixed inset-0 z-[9999] overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Outer Follower Ring with Snappy Delta-Time Follow */}
      <div
        ref={ringRef}
        className="fixed top-0 left-0 rounded-full transition-[width,height,background-color,border-color,box-shadow] duration-200 ease-out will-change-transform opacity-0"
        style={{
          width: isExpanded ? '44px' : '26px',
          height: isExpanded ? '44px' : '26px',
          borderWidth: '1.5px',
          borderStyle: 'solid',
          borderColor: borderColor,
          backgroundColor: fillColor,
          boxShadow: isExpanded ? `0 0 16px ${borderColor}` : 'none',
        }}
      />

      {/* Trailing Center Dot with 0ms Lag */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-1.5 h-1.5 rounded-full will-change-transform opacity-0"
        style={{
          backgroundColor: defaultColors.gradientMid,
        }}
      />
    </div>
  );
};