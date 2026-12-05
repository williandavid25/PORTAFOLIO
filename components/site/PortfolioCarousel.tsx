"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { PlayIcon } from "./Icon";
import { CATEGORIES } from "@/lib/content";
import { isMuted, sfx } from "@/components/motion/sfx";
import type { CardData } from "./PortfolioGrid";

const STEP = 40;      // grados entre una tarjeta y la siguiente en el anillo
const VISIBLE = 1.7;  // hasta dónde se ve completa; luego se desvanece
const FADE = 0.9;     // distancia en la que termina de desaparecer
const AUTO_MS = 6500; // si la tarjeta no tiene video, pasa sola a este ritmo

const mod = (n: number, m: number) => ((n % m) + m) % m;

/**
 * Carrusel 3D en anillo: la tarjeta del centro se reproduce, las de los lados giran
 * alrededor de un círculo y se desvanecen al alejarse. Se arrastra con el mouse o el dedo,
 * con las flechas o el teclado, y avanza solo cuando termina cada video.
 */
export default function PortfolioCarousel({ items }: { items: CardData[] }) {
  const n = items.length;
  const stage = useRef<HTMLDivElement>(null);
  const slides = useRef<(HTMLAnchorElement | null)[]>([]);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const pos = useRef({ v: 0 });
  const tween = useRef<gsap.core.Tween | null>(null);
  const [active, setActive] = useState(0);
  const [inView, setInView] = useState(false);
  const [nearView, setNear] = useState(false);
  const [sound, setSound] = useState(false);
  const [paused, setPaused] = useState(false); // la persona está encima o arrastrando
  const dragged = useRef(false);

  /** Coloca cada tarjeta en el anillo según la posición actual (sin re-render de React). */
  const render = useCallback(() => {
    const el = stage.current;
    if (!el || !n) return;
    const w = slides.current[0]?.offsetWidth ?? 300;
    const R = w * 1.58; // sin solaparse: la distancia entre vecinas supera el ancho de la tarjeta
    const p = pos.current.v;
    slides.current.forEach((s, i) => {
      if (!s) return;
      let d = i - p;
      if (n > 2) d = mod(d + n / 2, n) - n / 2;
      const a = (d * STEP * Math.PI) / 180;
      const x = Math.sin(a) * R;
      const z = (Math.cos(a) - 1) * R;
      const ad = Math.abs(d);
      const o = n <= 3 ? 1 : Math.max(0, Math.min(1, 1 - (ad - VISIBLE) / FADE));
      s.style.transform = `translate3d(${x}px,0,${z}px) rotateY(${d * STEP}deg)`;
      s.style.opacity = String(o);
      s.style.zIndex = String(100 - Math.round(ad * 10));
      s.style.visibility = o < 0.01 ? "hidden" : "visible";
      s.style.setProperty("--shade", String(Math.min(0.62, ad * 0.42)));
      s.style.pointerEvents = o < 0.3 ? "none" : "auto";
    });
    const idx = mod(Math.round(p), n);
    setActive((prev) => (prev === idx ? prev : idx));
  }, [n]);

  const goTo = useCallback((target: number) => {
    tween.current?.kill();
    const from = pos.current.v;
    if (Math.round(from) !== target) sfx.swipe(0.45);
    tween.current = gsap.to(pos.current, { v: target, duration: 0.85, ease: "expo.out", onUpdate: render });
  }, [render]);

  /** Va a la tarjeta i por el camino más corto del anillo. */
  const goToIndex = useCallback((i: number) => {
    const cur = Math.round(pos.current.v);
    let d = mod(i - cur, n);
    if (d > n / 2) d -= n;
    goTo(cur + d);
  }, [goTo, n]);

  const step = useCallback((dir: number) => goTo(Math.round(pos.current.v) + dir), [goTo]);

  // Primer acomodo y al cambiar el tamaño de la pantalla.
  useEffect(() => {
    render();
    const ro = new ResizeObserver(render);
    if (stage.current) ro.observe(stage.current);
    return () => { ro.disconnect(); tween.current?.kill(); };
  }, [render]);

  // Solo reproduce cuando está en pantalla, y de varios carruseles visibles solo el último que entró.
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const me = Symbol();
    let vis = false;
    const claim = () => window.dispatchEvent(new CustomEvent("pcar:own", { detail: me }));
    const onOwn = (e: Event) => setInView((e as CustomEvent).detail === me && vis);
    const onFree = () => { if (vis) claim(); };
    window.addEventListener("pcar:own", onOwn);
    window.addEventListener("pcar:free", onFree);
    const io = new IntersectionObserver(([e]) => {
      vis = e.isIntersecting;
      if (vis) claim();
      else { setInView(false); window.dispatchEvent(new Event("pcar:free")); }
    }, { threshold: 0.35 });
    io.observe(el);
    // Precarga los videos cuando el carrusel se acerca (no antes: la página carga más rápido).
    const pre = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); pre.disconnect(); } }, { rootMargin: "600px 0px" });
    pre.observe(el);
    return () => {
      io.disconnect(); pre.disconnect();
      window.removeEventListener("pcar:own", onOwn);
      window.removeEventListener("pcar:free", onFree);
    };
  }, []);

  // El video del centro suena/reproduce; los demás se pausan y vuelven al inicio.
  useEffect(() => {
    vids.current.forEach((v, i) => {
      if (!v) return;
      if (i === active && inView) {
        v.muted = !sound || isMuted();
        v.play().catch(() => { v.muted = true; setSound(false); v.play().catch(() => {}); });
      } else {
        v.pause();
        if (i !== active) { try { v.currentTime = 0; } catch {} }
      }
      // Precarga el del centro y sus vecinos para que entren sin espera.
      const close = Math.min(mod(i - active, n), mod(active - i, n)) <= 1;
      if (nearView && close && v.preload !== "auto") v.preload = "auto";
    });
  }, [active, inView, sound, n, nearView]);

  // Avance automático: al terminar el video (o cada AUTO_MS si no tiene video).
  // Si la persona está encima (o hay un solo trabajo), el video vuelve a empezar en vez de pasar.
  useEffect(() => {
    const v = vids.current[active];
    if (v) {
      const end = () => {
        if (paused || n < 2 || !inView) { v.currentTime = 0; if (inView) v.play().catch(() => {}); }
        else step(1);
      };
      v.addEventListener("ended", end);
      return () => v.removeEventListener("ended", end);
    }
    if (!inView || paused || n < 2) return;
    const t = setTimeout(() => step(1), AUTO_MS);
    return () => clearTimeout(t);
  }, [active, inView, paused, n, step]);

  // ---- Arrastrar (mouse y dedo) ----
  useEffect(() => {
    const el = stage.current;
    if (!el || n < 2) return;
    let x0 = 0, p0 = 0, id = -1, moving = false, lastX = 0, lastT = 0, vx = 0;
    const unit = () => (slides.current[0]?.offsetWidth ?? 300) * 0.85;

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
      id = e.pointerId; x0 = lastX = e.clientX; lastT = performance.now(); vx = 0;
      p0 = pos.current.v; moving = false; dragged.current = false;
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const dx = e.clientX - x0;
      if (!moving) {
        if (Math.abs(dx) < 6) return;
        moving = true; dragged.current = true;
        tween.current?.kill();
        el.setPointerCapture(id);
        el.classList.add("dragging");
        setPaused(true);
      }
      const now = performance.now();
      vx = (e.clientX - lastX) / Math.max(1, now - lastT);
      lastX = e.clientX; lastT = now;
      pos.current.v = p0 - dx / unit();
      render();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (!moving) return;
      moving = false;
      el.classList.remove("dragging");
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      // Un gesto rápido lleva un poco más lejos (inercia), máximo 2 tarjetas.
      const fling = Math.max(-2, Math.min(2, (-vx * 180) / unit()));
      goTo(Math.round(pos.current.v + fling));
      setPaused(false);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [n, render, goTo]);

  // Trackpad: deslizar con dos dedos hacia los lados.
  useEffect(() => {
    const el = stage.current;
    if (!el || n < 2) return;
    let acc = 0, lock = 0;
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (now < lock) return;
      acc += e.deltaX;
      if (Math.abs(acc) > 60) { step(acc > 0 ? 1 : -1); acc = 0; lock = now + 450; }
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [n, step]);

  if (!n) {
    return (
      <div className="empty">
        <h3>Portafolio en construcción</h3>
        <p>Los proyectos se irán añadiendo pronto. Vuelve en breve.</p>
      </div>
    );
  }

  const cur = items[active];
  return (
    <div className="pcar" data-reveal>
      <div className="pcar-stage" ref={stage} tabIndex={0} aria-roledescription="carrusel" aria-label="Trabajos del portafolio"
        onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); step(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); } }}
        onPointerEnter={(e) => { if (e.pointerType === "mouse") setPaused(true); }}
        onPointerLeave={(e) => { if (e.pointerType === "mouse") setPaused(false); }}>
        <div className="pcar-ring">
          {items.map(({ project, videoUrl, thumbUrl }, i) => {
            const on = i === active;
            const wide = !(project.aspect === "9:16" || project.aspect === "4:5");
            return (
              <Link key={project.id} href={`/portafolio/${project.slug}`} ref={(r) => { slides.current[i] = r; }}
                className={`pcar-slide${on ? " on" : ""}${wide ? " wide" : ""}`} draggable={false}
                aria-label={`${project.title}${on ? "" : " (ver)"}`} aria-current={on ? "true" : undefined}
                onClick={(e) => {
                  if (dragged.current) { e.preventDefault(); dragged.current = false; return; }
                  if (!on) { e.preventDefault(); goToIndex(i); }
                }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {wide && thumbUrl && <img src={thumbUrl} alt="" aria-hidden="true" className="pcar-bg" draggable={false} />}
                {thumbUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumbUrl} alt="" className="pcar-thumb" draggable={false} loading={Math.abs(i - active) <= 1 ? "eager" : "lazy"} />
                ) : (
                  <div className="noimg">{project.title.charAt(0)}</div>
                )}
                {videoUrl && (
                  <video ref={(r) => { vids.current[i] = r; }} src={videoUrl} muted playsInline preload="metadata"
                    poster={thumbUrl ?? undefined} aria-hidden="true"
                    onPlaying={(e) => e.currentTarget.classList.add("live")}
                    onPause={(e) => { if (e.currentTarget.currentTime === 0) e.currentTarget.classList.remove("live"); }}
                    onEmptied={(e) => e.currentTarget.classList.remove("live")} />
                )}
                <span className="pcar-shade" aria-hidden="true" />
                {project.featured && <span className="vcard-badge">Destacado</span>}
                {!on && <span className="vcard-play"><PlayIcon /></span>}
                <div className="vcard-info">
                  <span className="cat">{CATEGORIES[project.category]}</span>
                  <h4>{project.title}</h4>
                </div>
              </Link>
            );
          })}
        </div>
        {cur?.videoUrl && (
          <button type="button" className={`pcar-sound${sound ? " on" : ""}`} aria-label={sound ? "Quitar sonido" : "Activar sonido"}
            onClick={() => setSound((s) => !s)}>
            {sound ? (
              <span className="eq"><i /><i /><i /><i /></span>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9l4 6M21 9l-4 6" /></svg>
            )}
          </button>
        )}
      </div>

      {n > 1 && (
        <div className="pcar-ctrl">
          <button type="button" className="pcar-arrow" aria-label="Anterior" onClick={() => step(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="pcar-dots" role="tablist" aria-label="Elegir trabajo">
            {items.map((it, i) => (
              <button key={it.project.id} type="button" role="tab" aria-selected={i === active} aria-label={it.project.title}
                className={i === active ? "on" : ""} onClick={() => goToIndex(i)} />
            ))}
          </div>
          <span className="pcar-count">{String(active + 1).padStart(2, "0")} / {String(n).padStart(2, "0")}</span>
          <button type="button" className="pcar-arrow" aria-label="Siguiente" onClick={() => step(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        </div>
      )}
    </div>
  );
}
