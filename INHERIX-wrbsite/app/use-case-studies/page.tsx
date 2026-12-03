import type { Metadata } from "next";
import { Film, ShieldCheck } from "lucide-react";
import { VideoShowcaseCard } from "@/components/sections/VideoShowcaseCard";
import { Badge } from "@/components/ui/Badge";
import { Container } from "@/components/ui/Container";
import { createMetadata } from "@/lib/seo";

export const metadata: Metadata = createMetadata({
  title: "Use Case Studies",
  description:
    "INHERIX use case videos for families, trusted professionals, business owners, and continuity planning workflows.",
  path: "/use-case-studies"
});

const useCaseVideos = [
  {
    eyebrow: "Use case 01",
    title: "Family digital continuity planning",
    description:
      "A practical family-focused story about organizing sensitive information, continuity instructions, nominees, and trusted coordination before moments of uncertainty.",
    src: "/media/use-cases/family-continuity.mp4",
    label: "INHERIX family digital continuity use case video"
  },
  {
    eyebrow: "Use case 02",
    title: "Professional continuity coordination",
    description:
      "A professional-facing story for CA, lawyers, corporate teams, and business owners who support structured documentation and responsible continuity readiness.",
    src: "/media/use-cases/professional-continuity.mp4",
    label: "INHERIX professional continuity use case video"
  },
  {
    eyebrow: "Use case 03",
    title: "Continuity workflows in action",
    description:
      "A client-facing product story showing how INHERIX brings records, roles, access, and guided continuity workflows into one controlled digital experience.",
    src: "/media/use-cases/case-study-03.mp4",
    label: "INHERIX continuity workflow use case video"
  }
];

export default function UseCaseStudiesPage() {
  return (
    <>
      <section className="hero-dark relative overflow-hidden border-b border-white/10 py-24 text-white sm:py-32">
        <div className="absolute inset-0 premium-grid-dark opacity-35" />
        <Container className="relative">
          <div className="mx-auto max-w-4xl text-center">
            <Badge tone="green">Use Case Studies</Badge>
            <h1 className="mt-6 text-5xl font-black leading-[1.02] sm:text-6xl">
              Real use cases for structured digital continuity.
            </h1>
            <p className="mx-auto mt-6 max-w-3xl text-lg leading-8 text-white/64">
              Explore how INHERIX is positioned for families, professionals, business owners, and trusted continuity coordination workflows.
            </p>
          </div>
        </Container>
      </section>

      <section className="premium-surface relative overflow-hidden bg-[#eef2f5] py-16 sm:py-24">
        <div className="absolute inset-0 premium-grid opacity-60" />
        <Container className="relative">
          <div className="grid gap-7 lg:grid-cols-3">
            {useCaseVideos.map((video) => (
              <VideoShowcaseCard key={video.src} {...video} />
            ))}
          </div>

          <div className="mt-10 rounded-[1.7rem] border border-[#14b8a6]/20 bg-[#ecfeff] p-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#07101e] text-[#14b8a6]">
                  <Film size={20} />
                </span>
                <p className="text-sm font-semibold leading-7 text-[#174044]">
                  Videos are lazy-loaded with metadata preloading so the page remains responsive before the visitor reaches the video cards.
                </p>
              </div>
              <div className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#07101e] text-[#14b8a6]">
                  <ShieldCheck size={20} />
                </span>
                <p className="text-sm font-semibold leading-7 text-[#174044]">
                  These videos support product storytelling only and should remain aligned with INHERIX controlled-preview language.
                </p>
              </div>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
