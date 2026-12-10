"use client";

import { useCallback, useEffect, useId, useRef, type PointerEvent } from "react";
import { ThemeTransitionLink } from "./ThemeTransition";

// Motes drifting up through the portal: left %, sideways drift px, duration s, delay s.
const PORTAL_MOTES = [
  [12, -26, 7, 0], [30, -14, 9, -3], [48, -8, 6.5, -1.5], [66, 6, 8, -5],
  [82, -4, 10, -2], [20, -32, 8.5, -6], [56, -18, 7.5, -4], [74, -10, 9.5, -7],
];

export default function ThemeSwitch({ returnToMain = false }: { returnToMain?: boolean }) {
  const lensFilterId = `mode-lens-${useId()}`;
  const activeLink = useRef<HTMLAnchorElement | null>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const lensMap = useRef<SVGFEImageElement>(null);
  const frame = useRef(0);
  const pointer = useRef({ x: 0, y: 0 });

  const stopAura = useCallback(() => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (activeLink.current) delete activeLink.current.dataset.auraActive;
    activeLink.current = null;
    window.dispatchEvent(new CustomEvent("gravity-warp", { detail: { strength: 0 } }));
  }, []);

  useEffect(() => {
    const visibility = () => { if (document.hidden) stopAura(); };
    window.addEventListener("blur", stopAura);
    window.addEventListener("pagehide", stopAura);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("blur", stopAura);
      window.removeEventListener("pagehide", stopAura);
      document.removeEventListener("visibilitychange", visibility);
      stopAura();
    };
  }, [stopAura]);

  function startAura(event: PointerEvent<HTMLAnchorElement>) {
    if (event.pointerType !== "mouse" || !window.matchMedia("(hover: hover) and (pointer: fine)").matches
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    stopAura();
    const link = event.currentTarget;
    const bounds = link.getBoundingClientRect();
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const direction = returnToMain ? -1 : 1;
    // Center the lens inside the visible page rather than behind the solid rail.
    const lensX = returnToMain ? bounds.right + 72 : bounds.left - 72;
    const lensRadius = Math.min(290, window.innerWidth * 0.32);
    lensMap.current?.setAttribute("width", `${lensRadius * 2}`);
    lensMap.current?.setAttribute("height", `${lensRadius * 1.8}`);
    pointer.current = { x: event.clientX, y: event.clientY };
    activeLink.current = link;
    link.dataset.auraActive = "true";
    let x = event.clientX;
    let y = event.clientY;
    let previous = 0;
    let pull = 0;
    if (cursor.current) cursor.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    link.style.setProperty("--aura-y", `${y - bounds.top}px`);
    link.style.setProperty("--aura-x", `${x - bounds.left}px`);
    link.style.setProperty("--aura-pull", "0");
    link.style.setProperty("--lens-x", `${lensX}px`);
    link.style.setProperty("--lens-y", `${y}px`);

    function follow(now: number) {
      if (!activeLink.current || motion.matches) { stopAura(); return; }
      const dt = previous ? Math.min((now - previous) / 1000, 0.05) : 1 / 60;
      previous = now;
      const ease = 1 - Math.exp(-8 * dt);
      pull += (1 - pull) * (1 - Math.exp(-3.5 * dt));
      const targetX = Math.max(5, Math.min(window.innerWidth - 5, pointer.current.x + direction * 28 * pull));
      x += (targetX - x) * ease;
      y += (pointer.current.y - y) * ease;
      if (cursor.current) cursor.current.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      link.style.setProperty("--aura-y", `${y - bounds.top}px`);
      link.style.setProperty("--aura-x", `${x - bounds.left}px`);
      link.style.setProperty("--aura-pull", `${pull}`);
      link.style.setProperty("--lens-y", `${y}px`);
      window.dispatchEvent(new CustomEvent("gravity-warp", { detail: {
        x: lensX / window.innerWidth,
        y: 1 - y / window.innerHeight,
        strength: pull,
      } }));
      frame.current = requestAnimationFrame(follow);
    }

    frame.current = requestAnimationFrame(follow);
  }

  return (
    <ThemeTransitionLink
      href={returnToMain ? "/" : "/alternate"}
      className={`theme-switch${returnToMain ? " theme-switch-return" : ""}`}
      aria-label={returnToMain ? "Back to the main page" : "Explore the alternate version of this site"}
      onPointerEnter={startAura}
      onPointerMove={(event) => { pointer.current = { x: event.clientX, y: event.clientY }; }}
      onPointerLeave={stopAura}
      onPointerCancel={stopAura}
      onBlur={stopAura}
      onClick={stopAura}
    >
      {!returnToMain && (
        <span className="switch-portal" aria-hidden="true">
          <svg className="switch-portal-field" focusable="false">
            <filter id={`${lensFilterId}-veins`} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.05 0.011" numOctaves="3" seed="4" />
              <feColorMatrix values="1.3 0 0 0 -0.2  0.45 0 0 0 -0.2  1.9 0 0 0 -0.25  2.2 0 0 0 -0.92" />
            </filter>
            <rect width="100%" height="100%" filter={`url("#${lensFilterId}-veins")`} />
          </svg>
          <svg className="switch-portal-field switch-portal-shimmer" focusable="false">
            <filter id={`${lensFilterId}-shimmer`} x="0" y="0" width="100%" height="100%">
              <feTurbulence type="fractalNoise" baseFrequency="0.09 0.02" numOctaves="2" seed="11" />
              <feColorMatrix values="0 0 0 0 0.93  0 0 0 0 0.72  0 0 0 0 1  0 3.4 0 0 -1.75" />
            </filter>
            <rect width="100%" height="100%" filter={`url("#${lensFilterId}-shimmer")`} />
          </svg>
          <span className="switch-portal-tint" />
          {PORTAL_MOTES.map(([x, drift, duration, delay]) => (
            <span key={x} className="switch-portal-mote" style={{
              left: `${x}%`,
              ["--drift" as string]: `${drift}px`,
              animationDuration: `${duration}s`,
              animationDelay: `${delay}s`,
            }} />
          ))}
        </span>
      )}
      <span className="theme-switch-label">{returnToMain ? "back to main" : "press me"}</span>
      <span className="switch-aura" aria-hidden="true">
        <span className="switch-aura-cloud">
          <span className="switch-aura-layer switch-aura-violet" />
          <span className="switch-aura-layer switch-aura-rose" />
          <span className="switch-aura-layer switch-aura-warm" />
        </span>
      </span>
      <svg className="switch-lens-defs" aria-hidden="true" focusable="false">
        <defs>
          <filter id={lensFilterId} colorInterpolationFilters="sRGB">
            <feComponentTransfer in="SourceGraphic" result="opaque-backdrop">
              <feFuncA type="linear" slope="0" intercept="1" />
            </feComponentTransfer>
            <feImage ref={lensMap} href="/space/hover-lens-map.png" x="0" y="0" width="580" height="522" preserveAspectRatio="none" result="lens-map" />
            <feDisplacementMap in="opaque-backdrop" in2="lens-map" scale="180" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>
      <span className="switch-page-lens" aria-hidden="true" style={{
        backdropFilter: `url("#${lensFilterId}")`,
        WebkitBackdropFilter: `url("#${lensFilterId}")`,
      }} />
      <span ref={cursor} className="switch-aura-cursor" aria-hidden="true" />
    </ThemeTransitionLink>
  );
}
