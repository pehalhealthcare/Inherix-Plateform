"use client";

import { PlayCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type VideoShowcaseCardProps = {
  eyebrow: string;
  title: string;
  description: string;
  src: string;
  label: string;
  tone?: "light" | "dark";
  featured?: boolean;
};

export function VideoShowcaseCard({
  eyebrow,
  title,
  description,
  src,
  label,
  tone = "light",
  featured = false
}: VideoShowcaseCardProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const isDark = tone === "dark";

  useEffect(() => {
    const node = shellRef.current;
    if (!node) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "420px 0px", threshold: 0.01 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !shouldLoad) return;

    video.muted = true;
    const play = () => {
      video.play().catch(() => {
        // Browsers can still block autoplay; controls remain available.
      });
    };

    video.addEventListener("loadedmetadata", play, { once: true });
    return () => video.removeEventListener("loadedmetadata", play);
  }, [shouldLoad]);

  return (
    <article
      ref={shellRef}
      className={`group relative overflow-hidden rounded-[2rem] border shadow-[0_24px_70px_rgba(8,17,31,0.10)] transition-[transform,box-shadow,border-color] duration-500 ease-out will-change-transform ${
        featured ? "p-2 hover:-translate-y-1.5 hover:scale-[1.012] hover:shadow-[0_34px_92px_rgba(0,0,0,0.28)]" : "hover:-translate-y-1 hover:shadow-[0_30px_82px_rgba(8,17,31,0.14)]"
      } ${
        isDark ? "border-white/10 bg-white/[0.055] text-white hover:border-[#14b8a6]/24" : "border-white/80 bg-white text-ink hover:border-[#14b8a6]/24"
      }`}
    >
      {featured ? (
        <>
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_0%,rgba(20,184,166,0.16),transparent_22rem),radial-gradient(circle_at_82%_92%,rgba(99,102,241,0.12),transparent_20rem)]" />
          <div className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-[#14b8a6]/55 to-transparent" />
        </>
      ) : null}
      <div className={`relative aspect-video overflow-hidden bg-[#030712] ${featured ? "rounded-[1.45rem]" : ""}`}>
        {!loaded ? (
          <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(20,184,166,0.16),transparent_22rem),radial-gradient(circle_at_80%_80%,rgba(99,102,241,0.14),transparent_20rem)]">
            <span className="grid h-16 w-16 place-items-center rounded-full border border-white/14 bg-white/10 text-white backdrop-blur">
              <PlayCircle size={30} />
            </span>
          </div>
        ) : null}
        <video
          ref={videoRef}
          className={`h-full w-full object-cover transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`}
          autoPlay
          muted
          loop
          playsInline
          controls
          preload="metadata"
          aria-label={label}
          onLoadedData={() => setLoaded(true)}
        >
          {shouldLoad ? <source src={src} type="video/mp4" /> : null}
        </video>
      </div>
      <div className={`relative p-5 sm:p-6 ${featured ? "sm:p-7" : ""}`}>
        <p className={`text-xs font-black uppercase tracking-[0.18em] ${isDark ? "text-[#14b8a6]" : "text-[#0d9488]"}`}>
          {eyebrow}
        </p>
        <h3 className={`mt-3 text-2xl font-black leading-tight ${isDark ? "text-white" : "text-ink"}`}>{title}</h3>
        <p className={`mt-3 text-sm leading-7 ${isDark ? "text-white/58" : "text-graphite"}`}>{description}</p>
      </div>
    </article>
  );
}
