"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PlayIcon } from "./Icon";
import { CATEGORIES, type Project } from "@/lib/content";
import { isMuted } from "@/components/motion/sfx";

type Props = { project: Project; videoUrl: string | null; thumbUrl: string | null; tall?: boolean };

// Solo un video de la grilla suena a la vez.
let current: HTMLVideoElement | null = null;

/** El navegador permite sonido solo después de que la persona tocó, hizo clic o usó el teclado. */
const canSound = () => !isMuted() && (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation?.hasBeenActive !== false;

/** Sube o baja el volumen suavemente (evita el golpe de audio al entrar o salir). */
function fade(v: HTMLVideoElement, to: number, ms: number, done?: () => void) {
  const from = v.volume, t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / ms);
    v.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1 && (to > 0 ? current === v : true)) requestAnimationFrame(step);
    else done?.();
  };
  requestAnimationFrame(step);
}

/**
 * Tarjeta 9:16 con vista previa profesional:
 * - Con mouse: al pasar por encima arranca desde el inicio CON sonido (entra suave).
 *   Si el navegador aún no deja sonar (nadie ha hecho clic en la página), se ve en
 *   silencio con un botón “Activar sonido”; a partir del primer clic ya suena siempre.
 * - En el celular: se reproduce cuando la tarjeta queda en el centro de la pantalla.
 * - Se precarga cuando la tarjeta se acerca a la pantalla, así empieza al instante.
 */
export default function VideoCard({ project, videoUrl, thumbUrl, tall }: Props) {
  const cardRef = useRef<HTMLAnchorElement>(null);
  const vidRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [silent, setSilent] = useState(false);

  useEffect(() => {
    const card = cardRef.current, vid = vidRef.current;
    if (!card || !vid) return;
    let active = false;

    const start = async () => {
      active = true;
      if (current && current !== vid) { current.pause(); current.muted = true; }
      current = vid;
      try { vid.currentTime = 0; } catch {}
      const sound = canSound();
      vid.muted = !sound;
      vid.volume = sound ? 0 : 1;
      try {
        await vid.play();
      } catch {
        if (!active) return;
        vid.muted = true; vid.volume = 1;            // bloqueado: sigue en silencio
        await vid.play().catch(() => {});
      }
      if (!active) { vid.pause(); return; }
      setSilent(vid.muted);
      if (!vid.muted) fade(vid, 1, 380);
    };
    const stop = () => {
      active = false;
      setPlaying(false);
      const end = () => { if (!active) { vid.pause(); vid.muted = true; if (current === vid) current = null; } };
      if (!vid.muted && !vid.paused) fade(vid, 0, 220, end); else end();
    };
    const onPlaying = () => { if (active) setPlaying(true); };
    vid.addEventListener("playing", onPlaying);

    // Precarga cuando la tarjeta está cerca de verse.
    const pre = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && vid.preload !== "auto") { vid.preload = "auto"; vid.load(); pre.disconnect(); }
    }, { rootMargin: "400px 0px" });
    pre.observe(card);

    // Si ya está sonando en silencio y la persona toca o pulsa algo, se activa el sonido.
    const unlock = () => {
      if (active && current === vid && vid.muted && !isMuted()) { vid.volume = 0; vid.muted = false; setSilent(false); fade(vid, 1, 380); }
    };
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);

    let cleanup: () => void;
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
      card.addEventListener("pointerenter", start);
      card.addEventListener("pointerleave", stop);
      cleanup = () => { card.removeEventListener("pointerenter", start); card.removeEventListener("pointerleave", stop); };
    } else {
      const io = new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { rootMargin: "-35% 0px -35% 0px" });
      io.observe(card);
      cleanup = () => io.disconnect();
    }
    return () => {
      cleanup();
      pre.disconnect();
      vid.removeEventListener("playing", onPlaying);
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
      active = false; vid.pause(); if (current === vid) current = null;
    };
  }, []);

  const enableSound = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const vid = vidRef.current;
    if (!vid) return;
    vid.volume = 0; vid.muted = false; setSilent(false);
    if (vid.paused) vid.play().catch(() => {});
    fade(vid, 1, 380);
  };

  return (
    <Link href={`/portafolio/${project.slug}`} className={`vcard${tall ? "" : " wide"}${playing ? " playing" : ""}`} ref={cardRef} data-crew="stretch">
      {/* Videos horizontales: se ven completos sobre su propia imagen desenfocada (como TikTok). */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {!tall && thumbUrl && <img src={thumbUrl} alt="" aria-hidden="true" className="vcard-bg" loading="lazy" decoding="async" />}
      {thumbUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={thumbUrl} alt="" loading="lazy" decoding="async" />
      ) : (
        <div className="noimg">{project.title.charAt(0)}</div>
      )}
      {videoUrl && <video ref={vidRef} src={videoUrl} muted loop playsInline preload="metadata" poster={thumbUrl ?? undefined} aria-hidden="true" />}
      {project.featured && <span className="vcard-badge">Destacado</span>}
      <span className="vcard-play"><PlayIcon /></span>
      {videoUrl && playing && (
        silent ? (
          <span className="vcard-sound off" role="button" tabIndex={0} onClick={enableSound} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && enableSound(e)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9l4 6M21 9l-4 6" /></svg>
            Activar sonido
          </span>
        ) : (
          <span className="vcard-sound on" aria-label="Con sonido"><i /><i /><i /><i /></span>
        )
      )}
      <div className="vcard-info">
        <span className="cat">{CATEGORIES[project.category]}</span>
        <h4>{project.title}</h4>
      </div>
    </Link>
  );
}
