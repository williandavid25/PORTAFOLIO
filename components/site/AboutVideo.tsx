"use client";

import { useEffect, useRef, useState } from "react";
import { isMuted } from "@/components/motion/sfx";

/**
 * Video de “Sobre mí” en 9:16: se reproduce solo (en silencio) cuando se ve.
 * Con mouse: al pasar por encima sube el sonido suave y al salir se vuelve a silenciar.
 * El botón de la esquina activa o quita el sonido (útil en el celular).
 */
export default function AboutVideo({ src, label }: { src: string; label: string }) {
  const vid = useRef<HTMLVideoElement>(null);
  const [sound, setSound] = useState(false);
  const [ready, setReady] = useState(false);
  const pinned = useRef(false); // sonido activado con el botón: no se apaga al salir

  const fade = (to: number, ms = 350, done?: () => void) => {
    const v = vid.current;
    if (!v) return;
    const from = v.volume, t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      v.volume = Math.max(0, Math.min(1, from + (to - from) * k));
      if (k < 1) requestAnimationFrame(step); else done?.();
    };
    requestAnimationFrame(step);
  };

  const on = () => {
    const v = vid.current;
    if (!v || isMuted()) return;
    v.volume = 0; v.muted = false;
    v.play().then(() => { setSound(true); fade(1); }).catch(() => { v.muted = true; v.play().catch(() => {}); setSound(false); });
  };
  const off = () => {
    const v = vid.current;
    if (!v || v.muted) return;
    fade(0, 220, () => { v.muted = true; v.volume = 1; });
    setSound(false);
  };

  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    const ok = () => setReady(true);
    if (v.readyState >= 2) ok();
    v.addEventListener("loadeddata", ok);
    v.addEventListener("playing", ok);
    // Arranca antes de entrar a la pantalla (mientras la animación lo trae), así ya se ve al llegar.
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) v.play().catch(() => {});
      else { v.pause(); v.muted = true; pinned.current = false; setSound(false); }
    }, { rootMargin: "400px 0px", threshold: 0 });
    io.observe(v);
    return () => { io.disconnect(); v.removeEventListener("loadeddata", ok); v.removeEventListener("playing", ok); };
  }, []);

  const hover = typeof window !== "undefined" && matchMedia("(hover: hover) and (pointer: fine)").matches;

  return (
    <div className={`about-video${ready ? " ready" : ""}`}
      onPointerEnter={() => { if (hover && !pinned.current) on(); }}
      onPointerLeave={() => { if (hover && !pinned.current) off(); }}>
      {/* #t=0.001 hace que el navegador pinte el primer cuadro apenas lo descarga (sin pantalla negra). */}
      <video ref={vid} src={`${src}#t=0.001`} muted loop playsInline preload="auto" aria-label={label} />
      <button type="button" className={`about-sound${sound ? " on" : ""}`} aria-label={sound ? "Quitar sonido" : "Activar sonido"}
        onClick={() => { if (sound) { pinned.current = false; off(); } else { pinned.current = true; on(); } }}>
        {sound ? (
          <span className="eq"><i /><i /><i /><i /></span>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" /><path d="M17 9l4 6M21 9l-4 6" /></svg>
        )}
      </button>
    </div>
  );
}
