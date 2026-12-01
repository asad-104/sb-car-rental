---
name: apple-grade-ui
description: Build premium, Apple-quality interfaces for web and mobile apps — tokens, spring motion, component gallery, platform-correct layouts and screenshot-verified craft.
---

# Apple-grade UI (web + mobile)

A design system and working method for products that should feel like Apple made them: calm, precise, fast and physical. It covers **web apps** (desktop and responsive), **mobile apps** (iOS-style, with Android notes) and **marketing/landing pages**. It is framework-agnostic: the rules are numbers and checks; map them to your stack (React/CSS, React Native, SwiftUI, Flutter, Jetpack Compose).

The bar is measurable, not vibes: every rule below is either a number or a check.

---

## 0. Ground rules (all platforms)

- **Pick the right design language per surface:**

  | Surface | Language | Character |
  |---|---|---|
  | Landing / marketing / Home | apple.com | large confident type, generous space, bento grid, product as hero, scroll reveals |
  | Desktop web working screens | macOS apps (Mail, Finder, Settings) | dense, calm, 13px chrome, translucent sidebar, compact tables, multi-pane |
  | Mobile app and mobile web | iOS apps (Mail, Notes, Settings, Wallet) | 17pt body, large titles, tab bar, sheets, lists, 44pt touch targets, gestures |

  Never use landing spacing on a working screen, desktop density on a phone, or phone-sized controls on a desktop table.
- **Never copy third-party design assets.** UI kits and Apple's sites/apps are references for principles only: no copied components, icons, illustrations, layouts, wording, product renders or logos. Reference screenshots stay outside the repo.
- **Fonts and symbols by platform licence:**
  - Web and Android: font stack `-apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif` (Apple devices render their system font legitimately; others get self-hosted Inter, OFL). Never bundle SF Pro or SF Symbols into web or Android builds.
  - Native iOS/macOS: use the system font and SF Symbols through the platform APIs (check Apple's current licence terms before shipping).
  - Icons elsewhere: an open-licensed set (e.g. Lucide) at a thin stroke matched to the type weight.
- **Honesty in the UI:** no fake data, fake progress, fake activity or fake counters. Demo data is visibly labelled ("Sample data", "Recorded demo"). Numbers animate only when real values change. Status is never colour alone.
- **No dev wording in the product** ("coming in phase X", "TODO"). Unfinished routes/screens show a neutral, honest empty state.

---

## 1. Build order

1. **Tokens** (single source of truth) and a token-check script.
2. **Components** with every state, for each target platform.
3. **A component gallery** (web: dev-only `/design` route; mobile: a debug-only gallery screen or Storybook) showing every component in every state, both themes, token swatches with measured contrast, the type scale and a **motion tuner**.
4. **Shell / navigation** to the numbers in sections 4 and 5.
5. **Home / landing** (section 6), then **working screens** (sections 7 and 8).
6. **Verify visually after every step** (section 11). Fix what you see, re-shoot, then commit.

Use review gates between parts: show screenshots and get feedback before building the next part, so a flawed pattern is fixed once, not copied everywhere.

---

## 2. Tokens (one source, light + dark, shared by web and mobile)

Keep tokens in one platform-neutral file (e.g. JSON) and generate CSS variables, Swift/Kotlin/Dart constants or a React Native theme from it. A test keeps every generated file in sync.

- **Neutrals:** one black and one white at fixed opacity steps (100, 80, 40, 20, 10, 4; dark mode adds 15). Three background levels and three surface levels. In dark mode, surfaces get slightly lighter as they elevate.
- **Accent:** one calm system-blue for selection, focus ring (soft glow), primary actions, links and active states. Optional black "contrast" button for neutral high-emphasis actions. A light brand colour is for fills only; text uses a darker "ink" variant that meets 4.5:1.
- **Secondary pastels** (purple, indigo, blue, cyan, mint, green, yellow, orange, red), each with an accessible text shade. Keep the palette under ~32 colours.
- **Semantic status colours** mapped to the product's states, always shown as dot/badge **plus text**. Distinct data kinds must differ by icon, shape or label, not colour alone.
- **Type scales:**
  - Desktop web: 12/14/16/18/24/32/48/64 in rem, regular and semibold; 13px for dense chrome and tables.
  - Mobile (iOS-style points): caption 12, footnote 13, subhead 15, body 17, title3 20, title2 22, title1 28, large title 34. Support Dynamic Type / system text scaling (relative units on web, scaled fonts natively).
  - Tracking: -0.01em at ~24px, -0.02 to -0.03em at 48px+. `tabular-nums` (or the platform equivalent) for all numeric data.
- **Spacing** on a 4px grid (mobile screen margins 16pt, 20pt on larger phones); radii ~8 controls, ~12-14 mobile cards/cells groups, ~20 desktop cards, ~24-28 bento tiles; few, subtle elevation levels made of 2-3 faint layered shadows.
- **Hairlines:** 0.5px/pt on Retina. On web, Chromium rounds sub-pixel borders up, so draw separators with inset box-shadows and verify at deviceScaleFactor 2 (3 for phones).
- **Tests:** contrast computed from the token file in both themes (4.5:1 text, 3:1 large text, UI borders and focus indicators); a check that fails on hardcoded colours, font sizes, spacing or durations outside tokens.

---

## 3. Motion (quick response, soft settle, interruptible — all platforms)

**Durations:** fast 120ms (micro), base 200ms, panel 280ms, route/screen 280ms, emphasized ~400ms for large transitions only.

**Springs** — define by damping ratio and response, then express per platform:
- **Data / content:** critically damped, no overshoot (damping 1.00).
- **Panels, sheets, selection indicators, navigation:** soft, ~1% overshoot (damping ~0.82).
- **Playful elements only (toast, drawer, toggle knob):** gentle bounce, ~4-5% overshoot (damping ~0.70). Never bounce data.

Web (CSS `linear()` curves, sampled from those springs):

```css
--ease-standard: cubic-bezier(0.2, 0, 0, 1);
/* data: damping 1.00, response 10, 0% overshoot */
--ease-spring: linear(0, 0.0265, 0.0902, 0.1734, 0.2642, 0.3554, 0.4422, 0.5221, 0.594, 0.6575, 0.7127, 0.7603, 0.8009, 0.8352, 0.8641, 0.8883, 0.9084, 0.9251, 0.9389, 0.9503, 0.9596, 0.9672, 0.9734, 0.9785, 0.9826, 0.986, 0.9887, 0.9909, 0.9927, 0.9941, 0.9953, 0.9962, 0.997, 0.9976, 0.9981, 0.9985, 0.9988, 0.999, 0.9992, 0.9994, 1);
/* panels, sheets, pill, routes: damping 0.82, response 9, ~1.1% overshoot */
--ease-spring-soft: linear(0, 0.0224, 0.0791, 0.1571, 0.2466, 0.3402, 0.4327, 0.5206, 0.6016, 0.6744, 0.7385, 0.7938, 0.8407, 0.8799, 0.9121, 0.938, 0.9585, 0.9745, 0.9866, 0.9955, 1.0019, 1.0062, 1.0089, 1.0105, 1.0111, 1.011, 1.0105, 1.0097, 1.0088, 1.0077, 1.0067, 1.0057, 1.0048, 1.0039, 1.0032, 1.0025, 1.002, 1.0015, 1.0011, 1.0008, 1);
/* drawer, toast, toggle knob: damping 0.70, response 10, ~4.6% overshoot */
--ease-spring-bounce: linear(0, 0.0278, 0.0983, 0.1954, 0.3059, 0.4203, 0.5313, 0.6341, 0.7257, 0.8047, 0.8706, 0.9238, 0.9653, 0.9964, 1.0185, 1.033, 1.0416, 1.0454, 1.0458, 1.0436, 1.0398, 1.035, 1.0298, 1.0246, 1.0196, 1.0151, 1.0111, 1.0077, 1.0049, 1.0027, 1.001, 0.9997, 0.9988, 0.9983, 0.998, 0.9979, 0.9979, 0.9981, 0.9983, 0.9985, 1);
```

Mobile: use the platform's native spring APIs with the same damping ratios (SwiftUI `.spring(response:dampingFraction:)`, Compose `spring(dampingRatio, stiffness)`, Reanimated `withSpring` with damping/stiffness tuned to the same overshoot, Flutter `SpringDescription`). Match overshoot and settle time, not raw parameter names.

Let the user pick final values with a **motion tuner** in the gallery (sliders for damping/response and durations, applied live to real components, overshoot and settle readout, "copy as tokens"), then record the choice in tokens, a sync test and a decision record.

**Rules**
- **Interruptible:** on web use CSS transitions (not keyframes) for state changes; on mobile use gesture-driven, velocity-aware springs so a sheet or swipe can be grabbed mid-animation.
- Animate only transform and opacity (plus clip/mask if needed). No layout thrash, no layout shift (web: CLS 0).
- Enter and exit mirror each other.
- Hover (web) = tone/elevation change only; press = scale 0.97-0.98 (web and mobile); focus ring animates in.
- **Continuity:** web — View Transitions API for routes and shared elements (crossfade + 6-8px upward settle), with fallback; mobile — native push/pop and matched-geometry/shared-element transitions.
- **Signature motions:**
  - Web desktop: sidebar selection pill glides between items and retargets mid-glide; toolbar gains material and a hairline only after content scrolls under it and the large title collapses into it; inspector springs in on selection; app content scales to ~0.98 and dims behind a modal; menus scale from their anchor.
  - Mobile: large navigation title collapses into the inline title on scroll; sheets with detents follow the finger and settle by velocity; the screen behind a sheet scales down slightly; swipe actions on list rows; pull to refresh only when data really reloads; tab switches without bouncing content.
- **Haptics (mobile):** light impact on selection changes and toggles, success/warning/error notifications on outcomes — sparingly, never on scroll.
- List entrance stagger <= 30ms per item, max 8 items, first load only. Scroll reveals run once.
- **Reduced motion** (`prefers-reduced-motion` / platform setting): movement becomes instant or opacity-only; shared-element transitions disabled; static highlights instead of pulses. Also honour reduced transparency.
- No animation library on web unless a decision record shows CSS cannot do it cleanly. On mobile, prefer the platform's native animation system.
- Web: reserve `scrollbar-gutter: stable` so overlays never shift the page.

---

## 4. Desktop web shell (macOS app proportions)

- Rounded app container on a soft background.
- **Sidebar:** full-height translucent tinted layer distinct from content; rows 28px; labels 13px; section headers 11px semibold secondary; 16px accent-tinted icons; 8px-radius selection pill; live counts where real.
- **Toolbar:** 52px; breadcrumb (collapse middle crumbs into a "…" menu when narrow); pill search with ⌘K hint; icon buttons unfilled at rest, filled on hover/active; theme toggle.
- **Right inspector:** hidden by default; springs in on selection; resizable; width remembered.
- **Materials:** translucent background + `backdrop-filter: blur() saturate()` on sidebar, toolbar, command palette, menus, popovers, toasts — never behind large scrolling tables; opaque fallback when unsupported or with reduced transparency. Keep scrolling ~60fps.
- **Command palette (⌘K):** grouped results, shortcuts shown with Kbd, combobox + listbox semantics.

## 5. Mobile shell (iOS conventions; Android notes)

- **Navigation:** tab bar for 3-5 top-level sections (icons + labels, accent for selected); navigation stack with large titles (34pt) that collapse to inline titles on scroll; back gesture always works.
- **Touch targets** at least 44×44pt (Android 48×48dp). Primary actions within thumb reach; destructive actions confirm.
- **Safe areas:** respect notch, Dynamic Island and home indicator insets; content scrolls under translucent bars.
- **Materials:** translucent nav and tab bars (blur) with opaque fallback.
- **Lists:** inset grouped lists for settings/forms, plain lists for data; row height ≥ 44pt; disclosure chevrons; swipe actions; search in the navigation bar.
- **Sheets:** bottom sheets with detents (medium/large), grabber, drag to dismiss; full-screen covers only for focused tasks.
- **Forms:** one column, labels above or inline per platform convention, correct keyboard types, autofill, inline validation in plain words.
- **Android:** keep the same tokens, motion feel and honesty rules, but follow Android navigation (system back, top app bar, bottom navigation) rather than imitating iOS chrome.
- **Responsive web on phones:** below ~768px switch the desktop shell to a mobile shell (bottom tab bar or a sheet-style menu instead of the sidebar, inspector becomes a sheet, tables become lists of cards with the key fields).

## 6. Landing / Home in apple.com language

- **Hero:** eyebrow label, headline 48-64px desktop / 34-40pt mobile, semibold, tight tracking, max 2 lines; one-sentence subhead; primary and secondary actions; a live status line from real data where relevant.
- **Product shot:** the real product UI built from real components with real or clearly labelled sample data. No stock photos, AI art, 3D renders or decorative illustrations.
- **Bento grid** of entry points: varied tile sizes (stack to one column on phones), one idea per tile, real counts, live mini-previews built from your own components, hover lift / press scale.
- A short "how it works" section revealed on scroll, once.
- Designed empty (onboarding), loading (skeletons shaped like the final layout) and error states.
- Fix orphan words and 3-line headlines by shortening copy, not shrinking type.

## 7. Working screens — desktop web

- **Dense tables:** borderless, small grey headers, sticky header, 13px rows, tabular numbers, row hover "…" menu, checkbox selection, grid keyboard semantics (one tab stop, arrows/Home/End, Space selects, Enter opens), truncation with tooltip, pill pagination, density option.
- **Multi-pane layouts (Mail-like):** list, detail and inspector panes; resizable splitters with remembered widths; minimum widths so values never disappear.
- **Quick Look:** Space opens a large springing preview of the selected item; Space/Escape closes; arrows move.
- **Sheets/dialogs** for create/edit (stay mounted so they animate; reset after close).

## 8. Working screens — mobile

- Lists instead of tables: each row shows the 2-3 most important fields, secondary info in a subtitle, status badge with text, chevron to detail.
- Detail screens: grouped sections, primary action pinned at the bottom (safe-area aware), secondary actions in a menu.
- Filters and sort in a sheet; search in the navigation bar; empty search states explain what to try.
- Long previews (documents, images): full-screen viewer with pinch-zoom and swipe between pages.

## 9. Behaviour rules (both)

- **Blocked actions** explain exactly why they are blocked, each reason linking to where to fix it.
- **Feedback:** every write shows a toast (web) or a brief confirmation/haptic (mobile); error messages never auto-dismiss; auto-dismiss pauses on hover/focus; messages are plain words, not codes.
- **Network:** reads that get rate-limited (HTTP 429) retry quietly after `Retry-After` (max 3); writes are never retried automatically. Offline (mobile): say so plainly and queue only what is safe to queue.
- **Live data** moves only when the source reports change; estimates are labelled "about" and hidden when not computable.
- Stable ordering everywhere (never by random IDs); reserve space for late-loading content so nothing shifts.

## 10. Accessibility (both)

- Web: keyboard reachable and operable everywhere, visible focus, logical order, skip link, landmarks, heading levels, focus returned after overlays; automated axe checks on every screen in both themes.
- Mobile: VoiceOver/TalkBack labels, traits and hints on every control; logical focus order; Dynamic Type up to the largest accessibility sizes without truncating key content; minimum touch targets; no information conveyed only by gesture.
- Status always has text; contrast tested from tokens; reduced motion and reduced transparency honoured.
- A short manual screen-reader checklist for the key screens on each platform.

## 11. Verification loop (never claim a visual result you did not look at)

- **Web:** Playwright with Chromium (add WebKit for Safari): every gallery section and screen in light and dark at 1440×900 and 1280×800, phone widths (390×844) for responsive layouts, plus deviceScaleFactor 2/3 shots.
- **Mobile:** simulator/emulator screenshots (e.g. Xcode simulator, Android emulator, or framework snapshot tests) of every screen in light and dark, smallest and largest supported phones, and the largest accessibility text size.
- Look at every screenshot yourself against sections 2-10. Typical finds: content cut off because a container grew instead of scrolling; white-on-white text in one theme; 1px instead of hairlines; clipped badges/columns at narrow widths; late-loading content shifting layout; orphan words; controls under the home indicator.
- **Motion checks:** web — CLS 0 on load and state changes, transitions reversible mid-way, frame times (~16.7ms median) during scroll and panel motion; mobile — sheets interruptible mid-drag, no dropped frames in the platform profiler on a mid-range device; reduced motion respected on both.
- Keep visual baselines in the repo with a tight tolerance (~0.02% of pixels); mask times and IDs; inspect every changed baseline before accepting it.
- Run the full suite several times with retries off to catch flakes; fix root causes (e.g. a screenshot taken while a smooth scroll or animation is still running) instead of retrying.
- Seed screenshot data from real or clearly labelled sample data, never invented values presented as real. Make exports deterministic so unchanged inputs give byte-identical files.

## 12. Report after each part

What was built; commands run with real output; what you changed after looking at the screenshots; what you could not verify (other browsers, real devices, real data states); deviations from this skill; open questions. Then stop for review.
