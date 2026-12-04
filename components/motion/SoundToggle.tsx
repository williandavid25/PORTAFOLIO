"use client";

import { useEffect } from "react";
import { isRunning, unlockAudio } from "./sfx";

/**
 * Sonido automático (sin botón visible): se intenta activar al cargar la página.
 * Si el navegador lo bloquea (regla de reproducción automática), se activa con el
 * primer toque, clic o tecla en cualquier parte.
 * Después sigue vigilando: si el navegador pausa el audio (otra pestaña, ventana
 * minimizada, cambio de audífonos o parlantes, un video con sonido), lo reanuda
 * al volver o con el siguiente gesto, para que los efectos suenen siempre.
 */
export default function SoundToggle() {
  useEffect(() => {
    unlockAudio();
    const evs = ["pointerdown", "keydown", "touchstart", "touchend", "mousedown", "wheel"] as const;
    const wake = () => { if (!isRunning()) unlockAudio(); };
    const onVisible = () => { if (!document.hidden) wake(); };
    evs.forEach((e) => window.addEventListener(e, wake, { capture: true, passive: true }));
    window.addEventListener("focus", wake);
    window.addEventListener("pageshow", wake);
    document.addEventListener("visibilitychange", onVisible);
    // Cambio de dispositivo de salida (audífonos/parlantes).
    navigator.mediaDevices?.addEventListener?.("devicechange", wake);
    // Revisión periódica ligera (no hace nada si ya está sonando).
    const iv = window.setInterval(() => {
      const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
      if (ua?.hasBeenActive && !document.hidden) wake();
    }, 2000);
    return () => {
      evs.forEach((e) => window.removeEventListener(e, wake, { capture: true }));
      window.removeEventListener("focus", wake);
      window.removeEventListener("pageshow", wake);
      document.removeEventListener("visibilitychange", onVisible);
      navigator.mediaDevices?.removeEventListener?.("devicechange", wake);
      window.clearInterval(iv);
    };
  }, []);
  return null;
}
