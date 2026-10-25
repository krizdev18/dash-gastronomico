"use client";

import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

/**
 * Video de producto de Platón (hecho en Remotion, proyecto my-video, composiciones PlatonClaro y
 * PlatonOscuro, a 60 fps). Se reproduce solo, en silencio y en bucle, pero únicamente mientras
 * está en pantalla; los efectos de sonido se activan con su botón (los navegadores no dejan arrancar
 * solo con sonido). Con "reducir movimiento" no arranca solo. Sigue el tema de la página: si se
 * cambia mientras corre, sigue desde el mismo segundo en la otra versión.
 */

/** ¿La página está en modo oscuro? (la clase "dark" de <html>, que pone el selector de tema). */
function subscribeDark(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}
const isDark = () => document.documentElement.classList.contains("dark");

export function ProductVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  // Si la persona lo pausó a mano, no se vuelve a reproducir solo al hacer scroll.
  const pausedByUser = useRef(false);
  // Dónde va y si está corriendo: al cambiar de versión (tema), la nueva sigue desde ahí.
  const last = useRef({ time: 0, playing: false });
  const descriptionId = useId();
  const dark = useSyncExternalStore(subscribeDark, isDark, () => false);
  const version = dark ? "oscuro" : "claro";

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reducedMotion) pausedByUser.current = true;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting && !pausedByUser.current) {
          // El navegador puede rechazar la reproducción automática: queda en pausa con su botón.
          video.play().catch(() => setPlaying(false));
        } else {
          video.pause();
        }
      },
      { threshold: 0.4 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  // Next conserva la portada oculta al navegar al panel (Activity): el video no sigue corriendo de fondo.
  useLayoutEffect(() => () => videoRef.current?.pause(), []);

  function toggle() {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      pausedByUser.current = false;
      void video.play();
    } else {
      pausedByUser.current = true;
      video.pause();
    }
  }

  function toggleSound() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !muted;
    setMuted(!muted);
    // Quien activa el sonido quiere escucharlo: si estaba en pausa, arranca.
    if (muted && video.paused) {
      pausedByUser.current = false;
      void video.play();
    }
  }

  return (
    <figure className="relative overflow-hidden rounded-3xl border bg-background shadow-xl shadow-black/5">
      <video
        ref={videoRef}
        className="block aspect-video w-full"
        src={`/videos/platon-${version}.mp4`}
        poster="/videos/platon-poster.jpg"
        width={1920}
        height={1080}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        data-version={version}
        aria-describedby={descriptionId}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          last.current = {
            time: event.currentTarget.currentTime,
            playing: !event.currentTarget.paused,
          };
        }}
        onLoadedMetadata={(event) => {
          // La primera carga arranca en 0; después de un cambio de tema, sigue donde iba.
          const video = event.currentTarget;
          if (last.current.time > 0) video.currentTime = last.current.time;
          if (last.current.playing) void video.play().catch(() => setPlaying(false));
        }}
      />
      <figcaption id={descriptionId} className="sr-only">
        Video de cómo funciona Platón, con datos de ejemplo. Un cliente le pide la carta al WhatsApp
        del local, arma su pedido y lo manda con un código; el agente le muestra el resumen y lo
        confirma: pedido #42. La comanda se imprime con 2 lattes grandes y una medialuna ($ 15.900)
        y el pedido avanza solo por el tablero: pendiente, en preparación, listo y entregado.
        Después, el reparto (próximamente): mientras cae una casa armada con bloques, el logo de
        Platón rueda con el paquete, su punto toca el timbre y el cliente recibe el aviso de que el
        pedido está en la puerta. Luego, el salón: ocho mesas que cambian de estado (llegó, con la
        carta, pidió, comiendo, pidió la cuenta) y una que lleva rato sin atender se marca en rojo.
        Al final, las métricas del mes: 1.284 pedidos, ticket promedio de $ 9.850 y 62% por
        WhatsApp.
      </figcaption>
      <button
        type="button"
        onClick={toggleSound}
        aria-label={muted ? "Activar el sonido" : "Silenciar el video"}
        className="absolute top-3 right-16 grid size-11 place-items-center rounded-full border bg-card/90 text-foreground shadow-sm transition-colors hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {muted ? (
          <VolumeX aria-hidden className="size-4" />
        ) : (
          <Volume2 aria-hidden className="size-4" />
        )}
      </button>
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? "Pausar el video" : "Reproducir el video"}
        className="absolute top-3 right-3 grid size-11 place-items-center rounded-full border bg-card/90 text-foreground shadow-sm transition-colors hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {playing ? (
          <Pause aria-hidden className="size-4" />
        ) : (
          <Play aria-hidden className="size-4" />
        )}
      </button>
    </figure>
  );
}
