# AI image-generation prompts

Prompts for generating site imagery that matches the King David Consulting brand.
Works with Midjourney, DALL·E / GPT-image, Ideogram, Flux, or Stable Diffusion.

## Status (2026-12-05)

| Image                                         | Status                                                                                                       |
| --------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `og-default.png`                              | In use as `og:image` / `twitter:image` for `/` and noindex pages, with the crown logo composited on the left |
| `roadmap-path.webp`                           | In use on `/ai-strategy-roadmap`, below the hero                                                             |
| `services/ai-agent-development-azure.webp`    | In use (`PageHero image`)                                                                                    |
| `services/microsoft-copilot-consulting.webp`  | In use (`PageHero image`)                                                                                    |
| `services/dotnet-modernization.webp`          | In use (`PageHero image`)                                                                                    |
| `services/azure-migration-modernization.webp` | In use (`PageHero image`)                                                                                    |
| `hero-home.webp`                              | Not used. The home hero uses `jerusalem-bg.webp`, converted from the original JPEG                           |
| `services/azure-cost-optimization.webp`       | In use (`PageHero image`)                                                                                    |
| `services/for-ministries.webp`                | In use (`PageHero image`)                                                                                    |
| `contact-accent.webp`                         | In use on `/contact`, top of the "What happens next?" panel (decorative)                                     |

To add a service banner, pass `image="/images/services/<slug>.webp"` to `PageHero`.
New page illustrations should also be added to `globIgnores` in `app/vite.config.ts`
so the service worker does not precache them for every visitor.

## How to use

1. Paste the **Shared style block** after each image prompt (or use `--sref` /
   style reference in Midjourney once you have one image you like).
2. Add the **Negative prompt** where the tool supports it (SD, Flux, Ideogram).
3. Generate at the listed aspect ratio, then export to the listed size as **WebP**
   (quality ~80). Save under `app/public/images/` at the listed path.
4. Never let the generator draw text or the logo. Logos and headlines are
   added by the site (or composited afterward for the social card).

## Brand reference

| Token      | Hex                   | Use in prompt as     |
| ---------- | --------------------- | -------------------- |
| primary    | `#3c2f2a`             | deep espresso brown  |
| secondary  | `#6e5b51`             | warm taupe           |
| accent     | `#c7a66a`             | muted antique gold   |
| background | `#fbf1d7` / `#fffaf0` | warm parchment cream |

Logo: a minimal geometric crown in flat charcoal, serif wordmark.
Tone: calm, credible, premium, a little timeless (Jerusalem stone, warm light).
Subject matter: AI strategy, Azure cloud, .NET modernization, for Microsoft-oriented teams.

## Shared style block

```
Style: refined editorial illustration blended with soft photographic realism,
warm limestone and parchment tones, palette of deep espresso brown (#3c2f2a),
warm taupe (#6e5b51), muted antique gold (#c7a66a) and cream (#fbf1d7),
golden-hour side lighting, subtle film grain, generous negative space,
calm and premium, minimal and uncluttered, high detail, no text.
```

## Negative prompt

```
text, letters, words, watermark, logo, signature, UI screenshot, neon,
cyberpunk, saturated blue, purple gradients, glowing robot, humanoid robot face,
brain made of circuits, binary code rain, stock-photo handshake, cluttered,
lens flare, distorted hands, extra fingers, low resolution
```

---

## 1. Home hero background (alternative; not in use)

- **File:** `app/public/images/hero-home.webp` (the site uses `jerusalem-bg.webp`)
- **Size:** 2400×1350 (16:9). It sits under a ~90% brown gradient, so it should be
  low-contrast with the main interest on the right.

```
Wide panoramic view of ancient Jerusalem limestone walls at golden hour,
softly blending on the right side into a faint, elegant constellation of thin
gold lines and small nodes, like a cloud architecture diagram drawn in light
across the evening sky. Left two-thirds calm and dark for headline text.
Atmospheric haze, warm dusk light, cinematic, understated.
```

## 2. Social share card (`og:image`)

- **File:** `app/public/images/og-default.png` (if the path changes, update the path in `ogImageFor` in `app/src/site/routes.ts`,
  `HOME_OG_IMAGE` in `app/scripts/verify-dist.mjs`, the skip check in
  `app/scripts/og-images.mjs`, `app/index.html` and the tests that assert it; if the size changes, update `OG_IMAGE_WIDTH` and
  `OG_IMAGE_HEIGHT` in `app/src/site/head.ts`, the dimensions in `app/src/site/jsonLd.ts` and `OG_SIZE` in `app/scripts/verify-dist.mjs`;
  the alt text is `OG_IMAGE_ALT` in `head.ts`, asserted in `app/src/site/head.test.tsx` and mirrored in `app/index.html`.
  Generated per-route images get a title-card alt from `ogImageAltFor` in `head.ts`)
- **Scope:** this image covers `/` and noindex pages only. The other routes get their own share image, generated at build time
  by `app/scripts/og-images.mjs` (no prompt needed).
- **Size:** 1200×630. Generate the background, then place the crown logo and
  company name in a design tool, left-aligned.

```
Minimal premium background for a consulting brand social card. Warm parchment
cream textured paper on the left half, transitioning on the right into a subtle
architectural composition of Jerusalem stone arches whose edges turn into fine
gold circuit-like lines. Lots of empty space on the left. Soft warm light.
```

## 3. AI strategy roadmap: five-stage path

- **File:** `app/public/images/roadmap-path.webp`
- **Size:** 1600×600 (8:3). For `/ai-strategy-roadmap`, below the hero.

```
A gently rising stone path with five distinct terraces climbing from left to
right across a warm cream landscape, each terrace marked by a small glowing gold
waymarker, the final terrace at the top bathed in golden light. Ancient
pilgrimage-road feel, isometric-leaning editorial illustration, sense of steady
progress from exploring to realizing.
```

## 4. Service page banners

Each one is a light background for `.page-hero` on that page. The hero is cream with dark
text, so keep these **very light and low-contrast**, with the subject weighted
to the right.

- **Size:** 1920×640 (3:1)
- **Path:** `app/public/images/services/<slug>.webp`

Add this line to every banner prompt:

```
Very light, airy, high-key composition on warm cream background, subject on the
right third only, left two-thirds nearly empty and pale for dark headline text.
```

### `azure-migration-modernization`

```
An old stone building being carefully rebuilt into a light, modern glass and
timber structure, scaffolding in thin gold lines, soft clouds drifting through,
a sense of continuity between old and new.
```

### `microsoft-copilot-consulting`

```
A calm modern workspace on a wooden desk by a sunlit window: a laptop, a
notebook and a cup of coffee, with soft translucent gold shapes floating
beside the screen suggesting a helpful assistant. No visible screen content.
```

### `ai-agent-development-azure`

```
A set of elegant brass mechanical gears and small autonomous clockwork birds
working together in a coordinated pattern, connected by thin gold threads,
floating against soft clouds. Metaphor for cooperating AI agents.
```

### `dotnet-modernization`

```
Cross-section of a well-built stone foundation with a clean modern structure
rising from it, layers shown like an architectural cutaway drawing in sepia
ink and gold accents, blueprint-on-parchment style.
```

### `azure-cost-optimization`

```
An antique brass balance scale on cream linen, one side holding small stacked
cloud-shaped weights, the other side gold coins, perfectly balanced, soft
window light, still-life photography style.
```

### `for-ministries`

```
Warm interior of a modest community gathering hall at morning, wooden benches,
light streaming through tall arched windows onto stone floors, an open laptop
on a side table, a feeling of service and stewardship. No people's faces,
no religious symbols.
```

## 5. Contact page accent

- **File:** `app/public/images/contact-accent.webp`
- **Size:** 1200×900 (4:3)

```
Two cups of coffee on a rustic wooden table on a sunlit Jerusalem-stone
terrace, an open notebook with a fountain pen between them, inviting and
conversational, shallow depth of field.
```

---

## Checklist when adding an image

- [ ] Exported as WebP (PNG only for `og:image`), under ~250 KB when possible
- [ ] Meaningful `alt` text, or `alt=""` if decorative, which CSS backgrounds are
- [ ] Hero text still passes WCAG AA contrast over the image
- [ ] `width`/`height` set on `<img>` to avoid layout shift; `loading="lazy"`
      below the fold
- [ ] `npm test` in `app/` passes (the site tests check `og:image` dimensions)
