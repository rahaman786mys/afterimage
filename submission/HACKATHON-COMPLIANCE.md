# QNX Global Hackathon — compliance checklist

Audited: **2026-12-14**  
Sources: <https://qnx.devpost.com/> and <https://qnx.devpost.com/rules>  
Deadline: **2026-12-15, 2:00 PM ET / 19:00 UTC**

Legend: **PASS** = met with evidence; **OWNER** = requires the entrant’s own confirmation/action; **NOTE** = met with a stated limitation.

## Eligibility and entry

| Requirement | Status | Evidence / action |
|---|---|---|
| Entrant is above legal age of majority | **OWNER** | Confirm before submission |
| Entrant is in an eligible country/territory | **OWNER** | Confirm the excluded-territory list in the rules |
| Join the hackathon / Devpost account | **OWNER** | Register at `qnx.devpost.com` |
| Individual or authorized team representative | **OWNER** | This submission is an individual entry |
| Original work, solely owned, no conflicting IP | **OWNER** | Confirm ownership and third-party licenses |
| No financial/preferential support from Sponsor/Administrator | **OWNER** | Confirm no sponsor funding or commercial QNX license was used |

## Project requirements

| Requirement | Status | Evidence |
|---|---|---|
| Runs on or targets QNX 8.0, or is a host-based tool supporting QNX 8.0 | **PASS** | Host-based Studio + native QNX engine in `native/qnx/` |
| One category: Developer Tooling & Host Tools | **PASS** | Set in `submission/devpost.md`; select it on the form |
| Project is newly created Nov 2–Dec 15, 2026, or significantly updated | **PASS** | GitHub repo created `2026-12-13T03:53:33Z`; first commit `ab6a818` on 2026-12-13 |
| Capable of being installed and running consistently | **PASS** | Clean clone: `npm ci`, native build, 25 unit, 15 E2E, production build |
| Platform specified | **PASS** | Windows/Linux host; QNX 8.0 x86_64 under QEMU 11.1.0 |
| Third-party SDK/API use authorized | **PASS** | QNX SDP 8.0.6 under QNX Everywhere non-commercial license; no SDK redistribution |
| Functionality matches description/video | **PASS** | Studio + native QEMU pair; `evidence/qnx/` |

## Repository requirements

| Requirement | Status | Evidence |
|---|---|---|
| Public GitHub/GitLab/Bitbucket repository | **PASS** | https://github.com/rahaman786mys/afterimage |
| All source, assets, build/run instructions | **PASS** | README, `docs/`, `native/`, `web/`, `evidence/`, `presentation/` |
| Open-source license detectable at top of repo page | **PASS** | Apache-2.0 in GitHub About; `LICENSE` + `NOTICE` |
| Genuinely builds for or runs on QNX 8.0, not just named | **PASS** | QNX SDP 8.0.6; `qcc` 12.2.0; QNX 8.0 x86_64 QEMU run |
| QNX-specific evidence in repository | **PASS** | `evidence/qnx/` raw `QNX_QEMU` traces, ELF header, build log, serial log, hashes |
| Build instructions specify QNX version, target, toolchain | **PASS** | README + `docs/QNX-SETUP-REQUIRED.md`: SDP 8.0.6, QEMU x86_64, `qcc` 12.2.0 |
| Public access for judging through Jan 29, 2027 | **PASS** | Public repo and live site; keep public through judging |
| English submission materials | **PASS** | All materials are English |

## Submission materials

| Requirement | Status | Evidence |
|---|---|---|
| Text description of features/functionality | **PASS** | `submission/devpost.md` |
| Demonstration video under 3 minutes | **PASS** | 2:45 (165 s) |
| Video public on YouTube | **PASS** | https://youtu.be/BjAB0ckYWlw |
| Video shows the project functioning on its intended platform | **NOTE** | Studio is screen-recorded; QNX segment is an evidence card derived from the actual QEMU boot/run, with raw serial log and traces committed. It is not a continuous live QEMU screen recording. |
| No third-party copyrighted music | **PASS** | Narration only; no music |
| One category selected | **PASS** | Developer Tooling & Host Tools |
| Codelab URL for bonus prize | **PASS** | `docs/CODELAB.md`, authored during the submission period |
| QNX evidence explained with files/functions/output | **PASS** | QNX evidence map in `submission/devpost.md` and `evidence/qnx/README.md` |

## QNX execution evidence

- **Build:** QNX SDP 8.0.6, `qcc` 12.2.0, target `gcc_ntox86_64`, `-D_QNX_SOURCE`.
- **Target:** QNX 8.0 x86_64 under QEMU 11.1.0, 2 vCPU, 1 GiB RAM, TCG.
- **Result:** sync 1 late / 8 skipped; queued 0 late / 4 drops.
- **Checks:** all seven independent checks PASS, including kernel provenance.
- **Trace source:** `"source": "QNX_QEMU"`, `"target": "qemu"`.
- **Hardware:** **not tested**; no hardware timing or performance claim.

## Owner actions before pressing Submit

1. Join the hackathon and create the Devpost project.
2. Paste `submission/devpost.md` into the description.
3. Select **Developer Tooling & Host Tools**.
4. Add:
   - Repository: `https://github.com/rahaman786mys/afterimage`
   - YouTube: `https://youtu.be/BjAB0ckYWlw`
   - Build/run instructions: `https://github.com/rahaman786mys/afterimage/blob/main/docs/QNX-SETUP-REQUIRED.md`
   - QNX evidence: `https://github.com/rahaman786mys/afterimage/tree/main/evidence/qnx`
   - Codelab: `https://github.com/rahaman786mys/afterimage/blob/main/docs/CODELAB.md`
5. Confirm age, country eligibility, ownership, and no sponsor funding/preferential support.
6. Accept the official rules and submit before **2026-12-15 14:00 ET / 19:00 UTC**.

No Devpost submission or terms acceptance has been performed by the agent.
