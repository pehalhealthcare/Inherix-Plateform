"use client";

import { ArrowRight, BarChart3, ExternalLink, Info, Mail, Menu, Phone, Rocket, ShieldCheck, UsersRound, Vault, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Container } from "@/components/ui/Container";
import { contactChannels } from "@/content/contactChannels";
import { navigation } from "@/content/navigation";

const primaryNavItems = new Set(["How It Works", "Security"]);
const secondaryNavItems = new Set(["About", "Contact"]);
const mobileNavigation = navigation
  .filter((item) => item.label !== "How It Works")
  .map((item) => ({
    ...item,
    Icon:
      item.label === "Digital Vault"
        ? Vault
        : item.label === "Family Access"
          ? UsersRound
          : item.label === "Security"
            ? ShieldCheck
            : item.label === "About"
              ? Info
              : Phone
  }));

function getDesktopNavClass(active: boolean, label: string) {
  if (active) return "font-black text-white";
  if (primaryNavItems.has(label)) return "font-extrabold text-[#f8fafc] hover:text-white";
  if (secondaryNavItems.has(label)) return "font-medium text-white/[0.48] hover:text-white/[0.72]";
  return "font-semibold text-white/[0.68] hover:text-white/[0.86]";
}

function getMobileNavClass(active: boolean, label: string) {
  if (active) return "bg-[#0d1830] font-black text-white shadow-[inset_1px_0_0_rgba(47,128,255,0.45)]";
  if (primaryNavItems.has(label)) return "font-extrabold text-white/86 hover:bg-[#0d1830]/70 hover:text-white";
  if (secondaryNavItems.has(label)) return "font-semibold text-white/62 hover:bg-[#0d1830]/70 hover:text-white/82";
  return "font-semibold text-white/74 hover:bg-[#0d1830]/70 hover:text-white/92";
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const progressRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<number | null>(null);
  const scrolledRef = useRef(false);
  const warmedRoutesRef = useRef(new Set<string>());
  const pathname = usePathname();
  const router = useRouter();

  const closeNavigation = () => {
    setOpen(false);
  };

  const warmRoute = (href: string) => {
    const route = href.split("#")[0] || href;
    if (!route || route === pathname || warmedRoutesRef.current.has(route)) return;
    warmedRoutesRef.current.add(route);
    router.prefetch(route);
  };

  const routeWarmProps = (href: string) => ({
    onFocus: () => warmRoute(href),
    onPointerEnter: () => warmRoute(href),
    onTouchStart: () => warmRoute(href)
  });

  useEffect(() => {
    const updateHeaderState = () => {
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const nextScrolled = window.scrollY > 18;
      if (nextScrolled !== scrolledRef.current) {
        scrolledRef.current = nextScrolled;
        setScrolled(nextScrolled);
      }
      progressRef.current?.style.setProperty("--scroll-progress", String(Math.min(window.scrollY / maxScroll, 1)));
      frameRef.current = null;
    };
    const onScroll = () => {
      if (frameRef.current !== null) return;
      frameRef.current = window.requestAnimationFrame(updateHeaderState);
    };
    updateHeaderState();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current);
    };
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <header
        className={`sticky top-0 z-50 overflow-hidden border-b backdrop-blur-2xl transition-[background-color,border-color,box-shadow] duration-200 ${
          scrolled
            ? "border-slate-400/15 bg-[#030712]/90 shadow-[0_14px_46px_rgba(0,0,0,0.24)]"
            : "border-slate-400/10 bg-[#030712]/75 shadow-[0_6px_24px_rgba(0,0,0,0.10)]"
        }`}
      >
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_8%_0%,rgba(14,165,233,0.04),transparent_17rem),radial-gradient(circle_at_92%_0%,rgba(91,100,245,0.03),transparent_15rem)]" />
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.18] to-transparent" />
        <div
          ref={progressRef}
          className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-[var(--scroll-progress)] bg-gradient-to-r from-[#14b8a6]/33 via-[#3b82f6]/21 to-transparent transition-transform duration-150 [--scroll-progress:0]"
        />

        <Container className="relative flex min-h-[3.8rem] items-center justify-between gap-4">
          <Link href="/" prefetch {...routeWarmProps("/")} className="group flex min-w-fit items-center gap-3">
            <span className="relative grid h-10 w-10 place-items-center overflow-visible transition duration-300 group-hover:-translate-y-0.5">
              <span className="pointer-events-none absolute inset-0 rounded-full bg-cyan-400/12 blur-xl" />
              <span className="relative grid h-10 w-10 place-items-center">
                <Image src="/images/inherix_logo.webp" alt="INHERIX logo" width={48} height={58} className="h-10 w-10 object-contain drop-shadow-[0_0_14px_rgba(14,165,233,0.34)]" />
              </span>
            </span>
            <span>
              <span className="relative inline-flex items-start pr-4 text-[1.08rem] font-black leading-none">
                <span className="bg-gradient-to-r from-[#18b7ff] via-[#6a63ff] to-[#f02b8f] bg-clip-text text-transparent">
                INHERIX
                </span>
                <sup className="absolute -right-0.5 -top-1 text-[0.52rem] font-black leading-none tracking-normal text-[#d8c99b]">TM</sup>
              </span>
              <span className="mt-0.5 block text-[0.56rem] font-bold uppercase tracking-[0.20em] text-[#cbd5e1]">
                Digital Continuity
              </span>
            </span>
          </Link>

          <nav className="nav-shell hidden items-center rounded-[1rem] border border-white/[0.12] bg-[#07111f]/50 p-1 shadow-[inset_0_1px_0_rgba(255,255,255,0.045),0_8px_24px_rgba(0,0,0,0.10)] backdrop-blur-2xl xl:flex">
            {navigation.map((item) => {
              const active = pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href));
              return (
                <Link key={item.href} href={item.href} prefetch {...routeWarmProps(item.href)} className="relative whitespace-nowrap rounded-[0.72rem] px-3.5 py-2 text-[0.72rem] tracking-[0.01em] transition 2xl:px-4">
                  {active ? (
                    <span className="absolute inset-0 rounded-[0.72rem] border border-[rgba(216,201,155,0.20)] bg-white/[0.055] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]" />
                  ) : null}
                  <span className={`relative ${getDesktopNavClass(active, item.label)}`}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          <div className="hidden min-w-fit items-center gap-3 lg:flex">
            <a
              href={`mailto:${contactChannels.email}`}
              title={contactChannels.email}
              aria-label={`Email INHERIX at ${contactChannels.email}`}
              className="consultation-premium-button group inline-flex min-h-11 items-center justify-center gap-2 rounded-[0.72rem] px-3.5 py-2.5 text-[0.76rem] font-semibold tracking-[0.035em] text-white/[0.86] transition duration-200 hover:-translate-y-[1px] hover:text-white"
            >
              <Mail size={14} className="text-white/[0.78] transition group-hover:text-white" />
              <span>Email</span>
            </a>
            <Link href="/contact" prefetch {...routeWarmProps("/contact")} className="consultation-premium-button inline-flex min-h-11 items-center justify-center rounded-[0.72rem] px-4 py-2.5 text-[0.78rem] font-semibold tracking-[0.055em] text-[#f8fafc] transition duration-200 hover:-translate-y-[1px] hover:text-white">
              Book Consultation
            </Link>
            <a
              href="https://app.inherix.net"
              target="_blank"
              rel="noopener noreferrer"
              className="hotstar-gradient-button group inline-flex min-h-11 items-center gap-2 rounded-[0.78rem] px-5 py-2.5 text-[0.82rem] font-bold text-white shadow-[0_0_20px_rgba(24,183,255,0.3)] transition hover:brightness-110 hover:scale-[1.02]"
            >
              <Rocket size={15} className="text-cyan-200" />
              <span>Start Your Journey</span>
              <ExternalLink size={13} className="opacity-80 transition group-hover:translate-x-0.5" />
            </a>
          </div>

          <button
            aria-label={open ? "Close navigation" : "Open navigation"}
            onClick={() => setOpen((value) => !value)}
            className="grid h-11 w-11 place-items-center rounded-full border border-white/10 bg-white/5 text-white shadow-[0_0_20px_rgba(59,130,246,0.08)] xl:hidden"
          >
            {open ? <X size={20} /> : <Menu size={20} />}
          </button>
        </Container>
      </header>

      {open ? (
          <div className="fixed inset-0 z-[999] bg-[#020617] px-3 py-3 xl:hidden">
            <button aria-label="Close menu backdrop" className="absolute inset-0 bg-[#020617]" onClick={() => setOpen(false)} />
            <aside
              className="mobile-menu-panel absolute inset-x-3 bottom-3 top-3 flex flex-col overflow-hidden rounded-[1.6rem] border border-[#26334c] bg-[#050b18] shadow-[0_28px_90px_rgba(0,0,0,0.64)]"
            >
              <div className="pointer-events-none absolute inset-0 -z-0 bg-[radial-gradient(circle_at_28%_18%,rgba(37,99,235,0.075),transparent_12rem),radial-gradient(circle_at_82%_52%,rgba(20,184,166,0.045),transparent_13rem)]" />
              <div className="relative z-10 flex items-center justify-between p-4">
                <Link href="/" prefetch {...routeWarmProps("/")} onClick={closeNavigation} className="flex items-center gap-3">
                  <span className="relative grid h-11 w-11 place-items-center">
                    <span className="absolute inset-0 rounded-full bg-cyan-400/10 blur-lg" />
                    <Image src="/images/inherix-symbol-premium-transparent.png" alt="INHERIX logo" width={58} height={70} className="relative h-11 w-11 object-contain drop-shadow-[0_0_16px_rgba(14,165,233,0.38)]" />
                  </span>
                  <span>
                    <span className="relative inline-flex items-start pr-4 font-black leading-none">
                      <span className="bg-gradient-to-r from-[#18b7ff] via-[#6a63ff] to-[#f02b8f] bg-clip-text text-transparent">
                      INHERIX
                      </span>
                      <sup className="absolute -right-0.5 -top-1 text-[0.5rem] font-black leading-none tracking-normal text-[#d8c99b]">TM</sup>
                    </span>
                    <span className="mt-1 block text-[0.58rem] font-bold uppercase tracking-[0.18em] text-[#cbd5e1]">
                      Digital Continuity
                    </span>
                  </span>
                </Link>
                <button
                  aria-label="Close navigation"
                  onClick={() => setOpen(false)}
                  className="relative grid h-12 w-12 place-items-center rounded-full border border-white/12 bg-[#151d2e] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_10px_24px_rgba(0,0,0,0.28)]"
                >
                  <X size={23} strokeWidth={2.35} className="text-white" />
                </button>
              </div>

              <nav className="relative z-10 flex-1 overflow-y-auto px-5 pb-3 text-white">
                <a
                  href={`mailto:${contactChannels.email}`}
                  className="relative mb-4 flex items-center gap-4 rounded-[1.05rem] border border-white/10 bg-[#0b1220] px-5 py-3.5 text-sm font-medium text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                >
                  <Mail size={19} className="text-white/80" />
                  <span className="min-w-0">
                    <span className="block text-[0.62rem] uppercase tracking-[0.22em] text-white/58">Official Communication</span>
                    <span className="mt-1 block truncate text-[0.95rem] font-semibold text-white/90">{contactChannels.email}</span>
                  </span>
                </a>
                <div className="relative grid gap-1.5">
                  {mobileNavigation.map((item) => {
                    const active = pathname === item.href || (item.href !== "/" && pathname?.startsWith(item.href));
                    const Icon = item.Icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        prefetch
                        {...routeWarmProps(item.href)}
                        onClick={closeNavigation}
                        className={`group relative flex items-center gap-4 rounded-[1.05rem] px-4 py-3 text-sm transition ${getMobileNavClass(active, item.label)}`}
                      >
                        {active ? <span className="absolute left-0 top-3 bottom-3 w-1 rounded-full bg-[#2f80ff]" /> : null}
                        <Icon size={21} className={`shrink-0 ${active ? "text-[#3b82f6]" : "text-white/62 group-hover:text-white/86"}`} />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </nav>

              <div className="relative z-10 grid gap-3 border-t border-white/10 px-5 pb-5 pt-4">
                <div className="pointer-events-none absolute inset-x-6 bottom-4 h-12 rounded-full bg-[#1d4ed8]/12 blur-2xl" />
                <a
                  href="https://app.inherix.net"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={closeNavigation}
                  className="group relative flex items-center justify-between rounded-[1.1rem] bg-[linear-gradient(110deg,#18b7ff_0%,#3b82f6_40%,#8555ee_75%,#f02b8f_100%)] p-[1.5px] shadow-[0_12px_32px_rgba(24,183,255,0.25)] transition-all duration-300 hover:scale-[1.01] active:scale-[0.98]"
                >
                  <span className="flex w-full items-center justify-between rounded-[1.05rem] bg-[#070e1e]/90 px-4 py-3.5 backdrop-blur-xl">
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-400 via-blue-600 to-indigo-600 text-white shadow-md">
                        <Rocket size={19} />
                      </span>
                      <span className="text-left min-w-0">
                        <span className="block text-[0.88rem] font-extrabold text-white leading-tight tracking-tight">
                          Start your journey with INHERIX
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 text-[0.68rem] font-semibold text-cyan-300/90">
                          <span>app.inherix.net</span>
                          <ExternalLink size={10} />
                        </span>
                      </span>
                    </span>
                    <ArrowRight size={18} className="text-cyan-300 shrink-0 transition-transform group-hover:translate-x-1" />
                  </span>
                </a>
                <p className="relative inline-flex items-center justify-center gap-2 text-center text-xs font-medium text-white/62 pt-1">
                  <ShieldCheck size={13} className="text-cyan-400" />
                  Secure. Private. Encrypted.
                </p>
              </div>
            </aside>
          </div>
        ) : null}
    </>
  );
}
