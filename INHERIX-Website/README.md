# INHERIX

**Digital Continuity Infrastructure for modern families**

INHERIX is a premium, production-grade Next.js experience built to present a structured digital continuity platform for families, professionals, and trusted advisors. The repository powers the public marketing site, the app wireframe experience, legal and governance pages, and the product storytelling layer that sits behind the INHERIX brand.

## Live Deployments

| Environment | URL | Purpose |
| --- | --- | --- |
| Public website | [www.inherix.net](https://www.inherix.net) | Main production-facing brand and marketing website |
| App wireframe | [app.inherix.net](https://app.inherix.net) | Product wireframe, dashboard preview, and experience demo |

## Product Summary

INHERIX is positioned as a calm, institutional, and trust-oriented continuity platform. It focuses on secure organization, nominee and family coordination, governance visibility, and controlled access workflows. The current repository is frontend-first and designed to communicate the product clearly rather than implement backend release logic.

## What This Repository Includes

| Area | Description |
| --- | --- |
| Marketing website | Premium homepage with storytelling, trust signals, product positioning, and calls to action |
| Product pages | Structured pages explaining how the continuity workflow works |
| Dashboard preview | Static Admin, Client, and Nominee wireframes that demonstrate the product experience |
| Legal and governance pages | Terms, privacy, consent, data access, disclaimer, grievance, and operating principles |
| Media and assets | Brand imagery, dashboard references, use-case videos, and premium visual assets |
| SEO and metadata | Page-specific metadata through shared helpers for production publishing |

## Key Features

- Premium homepage with a high-end editorial visual language
- Dedicated product pages for continuity, vault, access, security, and emergency workflows
- Static dashboard preview built to look like a real product demo, not a generic admin template
- Consultation-oriented contact experience with frontend-only form UI
- Legal and governance content for a responsible public launch
- Responsive layouts for desktop and mobile
- Motion design and layered visual effects for a polished first impression
- Production-aware SEO metadata and canonical URLs
- Clear separation between marketing copy, demo content, and governance content

## Site Map

| Route | Purpose |
| --- | --- |
| `/` | Main homepage and brand story |
| `/about` | Company and vision overview |
| `/how-it-works` | Continuity workflow explanation |
| `/digital-vault` | Structured vault and continuity storage story |
| `/family-access-system` | Family access and governance model |
| `/emergency-trigger-system` | Controlled emergency workflow explanation |
| `/security-compliance` | Security, compliance, and governance positioning |
| `/dashboard-preview` | Static product dashboard preview |
| `/contact` | Consultation and lead capture interface |
| `/use-case-studies` | Product use cases and supporting media |
| `/grievance` | Grievance and support information |
| `/operational-principles` | Operational and brand principles |
| `/terms` | Terms of use |
| `/privacy-policy` | Privacy policy |
| `/consent-policy` | Consent policy |
| `/data-access-policy` | Data access policy |
| `/legal-disclaimer` | Legal disclaimer |

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 15 |
| UI | React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Animation | Framer Motion |
| Icons | Lucide React |

## Repository Structure

```text
app/                    App Router pages, layouts, and global styles
components/             Shared UI and section components
content/                Structured site copy and route content
lib/                    Shared helpers such as SEO metadata utilities
public/                 Brand assets, media, and dashboard references
tools/                  Support utilities and helper scripts
visual-qa/              Visual QA references and review assets
```

## Brand And Content Model

The project is structured so that content stays editable and maintainable without scattering copy across page files.

| File | Purpose |
| --- | --- |
| `content/site.ts` | Homepage content and the main marketing page copy |
| `content/legal.ts` | Legal, governance, and policy text |
| `content/navigation.ts` | Header, footer, and legal navigation |
| `content/dashboard.ts` | Static dashboard preview data |
| `lib/seo.ts` | Reusable SEO metadata generator |

## Visual System

| Area | Notes |
| --- | --- |
| Homepage | Premium dark hero, layered gradients, motion accents, and strong brand framing |
| Inner pages | Reusable hero system with page-specific visuals |
| Dashboard preview | Role-based static experience for Admin, Client, and Nominee views |
| Media | Product videos, reference images, and brand assets live in `public/` |
| Design references | Dashboard screenshots and visual QA inputs are stored for consistency |

## Asset Locations

| Folder | Contents |
| --- | --- |
| `public/images/` | Brand marks, logos, symbols, and supporting artwork |
| `public/media/home/` | Homepage visuals and hero imagery |
| `public/media/use-cases/` | Product and use-case videos |
| `public/media/audio/` | Ambient audio asset used by the site |
| `public/dashboard-references/` | Dashboard reference images for visual alignment |

## Local Development

### Prerequisites

- Node.js 18 or newer
- npm

### Install

```bash
npm install
```

### Run Locally

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

### Build For Production

```bash
npm run build
```

### Start The Production Server

```bash
npm start
```

### Lint

```bash
npm run lint
```

## Deployment Notes

The live deployments are separated into two public experiences.

| Environment | Deployment Intent |
| --- | --- |
| `www.inherix.net` | Public production website and brand presence |
| `app.inherix.net` | Wireframe and product preview environment |

Recommended release flow:

1. Verify local changes with `npm run build`.
2. Review the site visually on desktop and mobile.
3. Confirm routes, metadata, and media assets in the production build.
4. Publish the update to the live deployment target.
5. Re-check the public website and app wireframe after release.

## Quality And Review

- Use `WEBSITE_QA_CHECKLIST.md` before shipping major changes.
- Compare dashboard visuals against the assets in `public/dashboard-references/`.
- Keep legal and security language responsible and non-promissory.
- Preserve the distinction between demo content and any future backend implementation.

## Operating Boundaries

- This repository is focused on the public website and product wireframe experience.
- The dashboard content is illustrative and should remain clearly labeled or understood as demo material.
- No backend release engine, document processing system, or real nominee execution flow is implemented in this frontend phase.
- Product language should remain calm, institutional, and trust-oriented.

## Helpful References

- [PROJECT_FILE_GUIDE.md](./PROJECT_FILE_GUIDE.md)
- [WEBSITE_QA_CHECKLIST.md](./WEBSITE_QA_CHECKLIST.md)

## License

Add your project license here if one is being used.
