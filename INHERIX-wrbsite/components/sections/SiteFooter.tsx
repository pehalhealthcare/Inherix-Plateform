import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ExternalLink, Mail, MessageCircle, QrCode, Rocket } from "lucide-react";
import { Container } from "@/components/ui/Container";
import { contactChannels } from "@/content/contactChannels";
import { SocialLinks } from "@/components/sections/SocialLinks";

const productLinks = [
  { href: "/about", label: "About INHERIX" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/digital-vault", label: "Digital Vault" },
  { href: "/family-access-system", label: "Family Access System" },
  { href: "/emergency-trigger-system", label: "Emergency Trigger" },
  { href: "/security-compliance", label: "Security & Compliance" },
  { href: "/use-case-studies", label: "Use Case Studies" }
];

const legalLinks = [
  { href: "/terms", label: "Terms of Use" },
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/consent-policy", label: "Consent Policy" },
  { href: "/data-access-policy", label: "Data Access Policy" },
  { href: "/legal-disclaimer", label: "Legal Disclaimer" },
  { href: "/grievance", label: "Grievance" },
  { href: "/contact", label: "Contact" },
  { href: "/operational-principles", label: "Operational Principles" }
];

const trustBadges = [
  "Encryption-Ready Architecture",
  "Role-Based Access Control",
  "Consent-Oriented Workflows",
  "Audit Log Visibility",
  "DPDP Act Aware"
];

const institutionalFooterNotes = [
  "Trademark Applied \u2122",
  "Structured Digital Continuity Platform",
  "Live Product Platform"
];

const companyLegalName = "INHERIX DIGITAL CONTINUITY PVT LTD";

export function SiteFooter() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-[#050816] text-white">
      <div className="pointer-events-none absolute inset-0 premium-grid-dark opacity-32" />
      <div className="pointer-events-none absolute left-0 right-0 top-0 h-px bg-gradient-to-r from-transparent via-[#d8c99b]/45 to-transparent" />

      <Container className="relative py-10 sm:py-12">
        <div className="mb-8 rounded-2xl border border-white/10 bg-white/[0.05] px-5 py-3.5 backdrop-blur flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.22em] text-[#d8c99b]">
              Building India&apos;s Digital Continuity Infrastructure.
            </p>
            <p className="mt-1 text-xs font-semibold leading-5 text-white/[0.65]">
              {"Trademark Applied\u2122. Product deployed live at app.inherix.net."}
            </p>
          </div>
          <a
            href="https://app.inherix.net"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-black text-white shadow-lg transition hover:scale-105"
          >
            <Rocket size={14} />
            <span>Launch App</span>
            <ExternalLink size={12} />
          </a>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.72fr_0.78fr_1.15fr]">
          <div>
            <Link href="/" prefetch className="group inline-flex items-center gap-3">
              <div className="relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl border border-cyan-200/18 bg-white shadow-[0_12px_28px_rgba(14,165,233,0.12)] transition-all duration-300">
                <Image src="/images/inherix-symbol.png" alt="INHERIX logo" width={34} height={34} className="h-8 w-8 object-contain" />
              </div>
              <span>
                <span className="block text-[1.08rem] font-black leading-none text-white">INHERIX</span>
                <span className="mt-0.5 block text-[0.63rem] font-semibold uppercase tracking-[0.18em] text-white/66">
                  Digital Continuity
                </span>
              </span>
            </Link>

            <p className="mt-4 max-w-sm text-sm leading-6 text-white/60">
              Helping modern Indian families organize critical digital information, define trusted continuity relationships, and manage controlled access through structured governance-oriented workflows.
            </p>

            <div className="mt-4 rounded-2xl border border-white/10 bg-white/[0.045] p-4">
              <p className="text-[0.68rem] font-black uppercase tracking-[0.18em] text-white/42">Company</p>
              <p className="mt-1 text-sm font-black tracking-[0.08em] text-white/78">{companyLegalName}</p>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.055] px-3.5 py-2.5">
                <Mail size={16} className="shrink-0 text-[#d8c99b]" />
                <a href={`mailto:${contactChannels.email}`} className="text-sm font-medium text-white/72 transition-colors hover:text-white">
                  {contactChannels.email}
                </a>
              </div>
              <a
                href={contactChannels.whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.055] px-3.5 py-2.5 text-sm font-medium text-white/72 transition hover:border-[#14b8a6]/35 hover:text-white"
              >
                <MessageCircle size={16} className="text-[#d8c99b]" />
                WhatsApp
              </a>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-white/48">Follow INHERIX</p>
                <p className="mt-1 text-xs font-medium text-white/42">@inherixofficial</p>
              </div>
              <SocialLinks compact tone="dark" />
            </div>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white/62">Platform</h3>
            <ul className="mt-4 grid gap-2.5">
              {productLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} prefetch className="group flex items-center gap-1.5 text-sm font-medium text-white/58 transition-colors hover:text-white">
                    {link.label}
                    <ArrowUpRight size={12} className="opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white/62">Legal</h3>
            <ul className="mt-4 grid gap-2.5">
              {legalLinks.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} prefetch className="text-sm font-medium text-white/58 transition-colors hover:text-white">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.16em] text-white/62">Trust & App Access</h3>
            <ul className="mt-4 grid gap-2">
              {trustBadges.map((badge) => (
                <li key={badge} className="flex items-center gap-2 text-xs text-white/58">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#d8c99b]" />
                  {badge}
                </li>
              ))}
            </ul>

            {/* QR Codes Section (Both App QR Code and Google Business QR Code) */}
            <div className="mt-5 grid gap-3">
              {/* Card 1: Live Product Application QR */}
              <div className="rounded-2xl border border-cyan-500/30 bg-gradient-to-b from-[#0c192e] to-[#060c18] p-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.36)] backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-[#5bd7ff]">
                    <Rocket size={13} className="text-cyan-400" />
                    Start Your Journey
                  </span>
                  <span className="rounded-full border border-teal-500/40 bg-teal-500/10 px-2 py-0.5 text-[0.58rem] font-black uppercase text-teal-300">
                    Live App
                  </span>
                </div>
                <p className="mt-1 text-[0.68rem] leading-4 text-white/65">
                  Scan to launch <span className="font-bold text-cyan-200">app.inherix.net</span>
                </p>

                <div className="mt-3 flex items-center gap-3">
                  <div className="relative grid h-20 w-20 shrink-0 place-items-center rounded-xl border border-white/20 bg-white p-1 shadow-md">
                    <Image
                      src="/images/inherix-app-qr.png"
                      alt="Scan QR code to launch INHERIX Application at app.inherix.net"
                      width={200}
                      height={200}
                      className="h-full w-full rounded-md object-contain"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <a
                      href="https://app.inherix.net"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 px-3 py-1.5 text-xs font-black text-white shadow-md transition-all hover:scale-[1.02] hover:brightness-110"
                    >
                      <span>Launch App</span>
                      <ExternalLink size={11} className="transition group-hover:translate-x-0.5" />
                    </a>
                    <span className="text-[0.64rem] font-medium text-center text-white/50 truncate">
                      app.inherix.net
                    </span>
                  </div>
                </div>
              </div>

              {/* Card 2: Google Business Profile QR */}
              <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-3.5 shadow-md backdrop-blur-xl">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-[#d8c99b]">
                    <QrCode size={13} className="text-[#d8c99b]" />
                    Google Business
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 text-[0.58rem] font-semibold uppercase text-white/60">
                    Official Profile
                  </span>
                </div>
                <p className="mt-1 text-[0.68rem] leading-4 text-white/55">
                  Scan to verify official business presence
                </p>

                <div className="mt-3 flex items-center gap-3">
                  <div className="relative grid h-20 w-20 shrink-0 place-items-center rounded-xl border border-white/15 bg-white p-1 shadow-md">
                    <Image
                      src="/images/google-business-qr-code.png"
                      alt="Google Business Profile QR code for INHERIX OFFICIAL"
                      width={200}
                      height={200}
                      className="h-full w-full rounded-md object-contain"
                    />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col gap-1 text-xs text-white/60">
                    <span className="font-bold text-white/85 text-[0.74rem]">INHERIX OFFICIAL</span>
                    <span className="text-[0.64rem] leading-4 text-white/50">Verified Business Profile Reference</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

        <div className="mt-5 flex flex-wrap gap-2">
          {institutionalFooterNotes.map((note) => (
            <span key={note} className="rounded-lg border border-white/[0.10] bg-white/[0.035] px-3 py-1.5 text-[0.7rem] font-semibold tracking-[0.06em] text-white/[0.46]">
              {note}
            </span>
          ))}
        </div>

        <div className="mt-5 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
          <p className="text-xs text-white/44">
            {`\u00A9 ${currentYear} ${companyLegalName}. All rights reserved. Trademark Applied\u2122.`}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {["DPDP Act Aware", "IT Act 2000", "Live Application"].map((badge) => (
              <span key={badge} className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-xs font-medium text-white/58">
                {badge}
              </span>
            ))}
          </div>
        </div>

        <p className="mt-4 rounded-xl border border-white/8 bg-black/12 px-4 py-3 text-[0.7rem] leading-5 text-white/42">
          INHERIX is a digital continuity and controlled access platform. Access the live application on app.inherix.net. It does not provide legal, financial, tax, or inheritance advice.
        </p>
      </Container>
    </footer>
  );
}
