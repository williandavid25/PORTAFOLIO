/** Enlace de WhatsApp con un mensaje ya escrito para contratar el servicio. */
export function whatsappLink(number: string, text = "Hola DevWilly, vi tu portafolio y me interesa contratar tus servicios.") {
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function WhatsAppGlyph({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path d="M16.04 3C8.86 3 3.03 8.82 3.03 15.99c0 2.29.6 4.53 1.74 6.5L3 29l6.68-1.75a13 13 0 0 0 6.35 1.62h.01c7.17 0 13-5.83 13-13S23.21 3 16.04 3zm0 23.68h-.01a10.8 10.8 0 0 1-5.5-1.5l-.4-.24-3.96 1.04 1.06-3.86-.26-.4a10.75 10.75 0 0 1-1.65-5.73c0-5.96 4.85-10.81 10.82-10.81 2.89 0 5.6 1.13 7.64 3.17a10.73 10.73 0 0 1 3.16 7.65c0 5.96-4.85 10.81-10.9 10.81zm5.93-8.1c-.33-.16-1.93-.95-2.23-1.06-.3-.11-.52-.16-.74.17-.22.32-.85 1.06-1.04 1.28-.19.22-.38.24-.71.08-.33-.16-1.38-.51-2.63-1.62-.97-.87-1.63-1.94-1.82-2.27-.19-.33-.02-.5.14-.67.15-.15.33-.38.49-.57.16-.19.22-.33.33-.55.11-.22.05-.41-.03-.57-.08-.16-.74-1.78-1.01-2.44-.27-.64-.54-.55-.74-.56h-.63c-.22 0-.57.08-.87.41-.3.33-1.14 1.11-1.14 2.71s1.17 3.15 1.33 3.36c.16.22 2.3 3.51 5.57 4.92.78.34 1.39.54 1.86.69.78.25 1.49.21 2.05.13.63-.09 1.93-.79 2.2-1.55.27-.76.27-1.42.19-1.55-.08-.14-.3-.22-.63-.38z" />
    </svg>
  );
}

/** Botón flotante de WhatsApp: siempre visible en la esquina inferior derecha. */
export default function WhatsAppFloat({ number }: { number: string }) {
  if (!number) return null;
  return (
    <a className="wa-float" href={whatsappLink(number)} target="_blank" rel="noopener noreferrer" aria-label="Escríbeme por WhatsApp">
      <span className="wa-float-tip">¿Hablamos? Escríbeme</span>
      <span className="wa-float-btn"><WhatsAppGlyph /></span>
    </a>
  );
}
