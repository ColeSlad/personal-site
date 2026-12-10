"use client";

import { useCallback, useEffect, useId, useRef, type PointerEvent } from "react";
import { ThemeTransitionLink } from "./ThemeTransition";

// Six thin arms winding from the outer haze into the core, in a 200×200 box centered on 0,0.
const PORTAL_ARMS = [0, 1, 2, 3, 4, 5].map((arm) => {
  const points = [];
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const radius = 9 + 91 * Math.pow(t, 1.4);
    const angle = (arm * Math.PI) / 3 + t * Math.PI * 1.5;
    points.push(`${(radius * Math.cos(angle)).toFixed(1)} ${(radius * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${points.join("L")}`;
});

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
      {!returnToMain && (
        <span className="switch-portal" aria-hidden="true">
          <span className="switch-portal-vortex">
            <svg className="switch-portal-spiral" viewBox="-100 -100 200 200" focusable="false">
              <defs>
                <radialGradient id={`${lensFilterId}-arm`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="100">
                  <stop offset="0.1" stopColor="#fff4df" />
                  <stop offset="0.3" stopColor="var(--aura-warm)" />
                  <stop offset="0.55" stopColor="var(--aura-rose)" />
                  <stop offset="0.8" stopColor="var(--aura-violet)" stopOpacity="0.5" />
                  <stop offset="1" stopColor="var(--aura-violet)" stopOpacity="0" />
                </radialGradient>
              </defs>
              <g className="switch-portal-glow" stroke={`url("#${lensFilterId}-arm")`}>
                {PORTAL_ARMS.map((d) => <path key={d} d={d} />)}
              </g>
              <g className="switch-portal-arms" stroke={`url("#${lensFilterId}-arm")`}>
                {PORTAL_ARMS.map((d) => <path key={d} d={d} pathLength={100} />)}
              </g>
            </svg>
          </span>
          <span className="switch-portal-core" />
        </span>
      )}
      <span ref={cursor} className="switch-aura-cursor" aria-hidden="true" />
    </ThemeTransitionLink>
  );
}
