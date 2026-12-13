# BUILD_STATE

Updated: 2026-12-13 (after host product, tests, presentation, submission pack)

## Status

**HOST DEMO ONLY** â€” native QNX path source-complete, target-unverified.  
**Public repo:** https://github.com/rahaman786mys/afterimage  
**Live site / Studio:** https://rahaman786mys.github.io/afterimage/ Â· https://rahaman786mys.github.io/afterimage/#/studio  
**CI / Pages:** both green (commit `9a6841a`, then docs updates).

## Completed

- Environment audit, official rules, QNX timeout/`MsgSend` semantics.
- C11 portable simulator + native QNX engine source.
- 6 C tests.
- Paired synthetic fixtures: demo, control, timeout, queue pressure.
- React 19 + TypeScript Studio and website.
- Strict import validation, metrics, stroke, timeline, inspector, comparison, reports, lab.
- 8 analysis tests; 9 Playwright tests (including axe); 320â€“1920 no-overflow checks.
- Docs: README, ARCHITECTURE, RESEARCH, BUILD, QNX_INTEGRATION, EVENT_SCHEMA, METHOD, CODELAB, BENCHMARKS, LIMITATIONS.
- Apache-2.0 LICENSE + NOTICE + CONTRIBUTING.
- Branding: logo, favicon, social preview, screenshots.
- 6-slide presentation (HTML + PDF).
- Submission copy, evidence map, checklist, video script/storyboard, judge Q&A.

## Current milestone

Phase 12/13 â€” packaging and final compliance review.

## Remaining

1. Optional: compile/run native engine on QNX 8.0/QEMU; attach real traces.
2. Final video recording/encode (script + assets ready; terminal scene not captured).
3. Public GitHub repo and YouTube upload (owner).
4. Devpost project + final submission (owner).
5. Final visual pass on 768/1024 screenshots.
6. Update evidence map with real QNX artifacts if captured.

## Commands that work

```bash
npm install
npm run dev
npm run build
npm test
npm run typecheck
npm run native:build
npm run native:test
npm run analyze -- fixtures/synthetic/sync.ndjson fixtures/synthetic/queued.ndjson
node scripts/render-presentation.mjs
npx playwright test --config web/playwright.config.ts
```

## Important paths

- `native/qnx/qnx_engine.c` â€” QNX path.
- `native/src/portable.c` â€” synthetic backend.
- `web/src/visualization/StrokePair.tsx` â€” signature.
- `web/src/studio/Studio.tsx` â€” Studio.
- `presentation/afterimage-deck.pdf`.
- `submission/devpost.md`.
- `fixtures/synthetic/`.

## Failed approaches / fixes

- PowerShell `Get-Content`/`Set-Content` corrupted UTF-8; fixed with a Node replacement pass and re-checked.
- Timeline initially colored the queued row using sync status; fixed to use each trace's job.
- Worst-slack metric initialized at 0; fixed to min over measured jobs.
- Terminal card expanded the mobile page; fixed with `min-width:0`/overflow.
- Feature grid left a lighter empty cell; switched to bordered cards with normal gap.
- Removed a redundant architecture selector and a no-op â€œGenerate commandsâ€ button; replaced with a real â€œCopy both commandsâ€ action.

## Known limitations

- No QNX SDK/target/QEMU; no native run.
- Synthetic data is not QNX evidence.
- Results are workload-specific.
- Video not yet recorded.

## Human-only requirements

- Public repo creation/push, YouTube upload, Devpost submission/terms, final approval.
- Optional QNX SDP/target access for native verification.


