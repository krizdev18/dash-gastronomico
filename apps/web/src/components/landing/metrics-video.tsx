"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";

/**
 * Video de las métricas (hecho en Remotion, proyecto my-video). Se reproduce solo, en silencio y en
 * bucle, pero únicamente mientras está en pantalla. Con "reducir movimiento" no arranca solo.
 */
export function MetricsVideo() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  // Si la persona lo pausó a mano, no se vuelve a reproducir solo al hacer scroll.
  const pausedByUser = useRef(false);
  const descriptionId = useId();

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

  return (
    <figure className="relative overflow-hidden rounded-3xl border bg-background">
      <video
        ref={videoRef}
        className="block aspect-video w-full"
        src="/videos/metricas-a-punto.mp4"
        poster="/videos/metricas-a-punto-poster.jpg"
        width={1920}
        height={1080}
        muted
        loop
        playsInline
        preload="metadata"
        aria-describedby={descriptionId}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <figcaption id={descriptionId} className="sr-only">
        Video con datos de ejemplo de las métricas de A Punto: 1.284 pedidos en el mes (18% más que
        el mes anterior), ticket promedio de $ 9.850 y 62% de los pedidos por WhatsApp. El sábado es
        el día con más pedidos (284). Lo más pedido: capuccino (412), torta vasca (268), flat white
        (231), medialunas (196) y tostado (154).
      </figcaption>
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
