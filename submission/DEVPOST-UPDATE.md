# Devpost update — completed 2026-12-15

The live page carries the current kernel-trace Story, a 12-image gallery built from the
current assets, and the corrected video embed:

https://devpost.com/software/qnx-loom

## Done

- **Video.** The corrected cut was uploaded to YouTube and set to public:
  https://youtu.be/-ayKklpNadE (2:44, SHA-256 `13B364C59F029FC96EF89045CDD0F770D5934510E3A8F297B3E1744523D89F9E`).
  The Devpost video field now points at it, so the stale source frame and the reversed
  kernel-role narration are gone from the public page.
- **Thumbnail.** Replaced with `assets/branding/devpost-thumbnail.png`.
- **Gallery.** All twelve earlier screenshots were removed and replaced with the current
  assets, six at a time so the gallery never emptied during the swap:

  1. `studio-overview-1440.png`
  2. `studio-explorer-1440.png`
  3. `studio-timeline-1440.png`
  4. `studio-comparison-1440.png`
  5. `studio-evidence-1440.png`
  6. `studio-lab-1440.png`
  7. `site-1440.png`
  8. `docs-codelab-1440.png`
  9. `studio-390.png`
  10. `studio-kernel-overview.png`
  11. `studio-kernel-inspector.png`
  12. `studio-kernel-comparison.png`

  Every gallery image now has an id in the `006/192/*` range; none of the `006/184/*` or
  `006/189/*` uploads remain.

## Verified

- Public page embeds `https://www.youtube.com/embed/-ayKklpNadE` (two iframes, desktop and
  the responsive copy).
- Public page holds twelve gallery images, all in `006/192/*`.
- Editor read-back after saving: 12 photos, video field `https://youtu.be/-ayKklpNadE`,
  thumbnail `software_thumbnail_photos/006/192/880`.
- The `og:image` meta tag can lag behind the thumbnail change because Devpost caches it;
  the stored thumbnail is the new one.

No QNX hardware claim is made anywhere. Hardware timing remains documented as pending.
