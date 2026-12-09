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

  useEffect(() => {
    // Only show custom cursor on fine/mouse pointer devices
    const isFine =
      window.matchMedia('(pointer: fine)').matches ||
      window.matchMedia('(any-pointer: fine)').matches;

    if (!isFine) return;

    let ringX = -100;
    let ringY = -100;
    let hasMoved = false;
    let animId: number;
    let lastTime = performance.now();
    const ringFollowRate = 25;

    const loop = (now: number) => {
      const dt = Math.max(0, Math.min((now - lastTime) / 1000, 0.05));
      lastTime = now;

      const pointer = getPointer();
      const targetX = pointer.clientX;
      const targetY = pointer.clientY;
      const currentHover = activeHoverRef.current;

      if (!hasMoved && targetX > 0 && targetY > 0) {
        hasMoved = true;
        ringX = targetX;
        ringY = targetY;
      }

      if (hasMoved) {
        // Ultra-low latency: Dot follows instantaneously with 0 delay
        if (dotRef.current) {
          dotRef.current.style.transform = `translate3d(${targetX}px, ${targetY}px, 0) translate3d(-50%, -50%, 0)`;
          dotRef.current.style.opacity = currentHover === 'input' ? '0.25' : '1';
        }

        // Delta-time based lerp for ring (~0.34 per frame at 60Hz, consistent on 60Hz/120Hz)
        const alpha = 1 - Math.exp(-dt * ringFollowRate);
        ringX += (targetX - ringX) * alpha;
        ringY += (targetY - ringY) * alpha;

        if (ringRef.current) {
          ringRef.current.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate3d(-50%, -50%, 0)`;
          ringRef.current.style.opacity = currentHover === 'input' ? '0.25' : '1';
        }
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(animId);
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
      {/* Outer Follower Ring with Snappy Lerp */}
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