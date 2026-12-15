# design.md — Ta3lim (تعلّم) visual design specification

> **Status: specification only, not implemented.** This file describes how the app must look. It
> changes no code, component, stylesheet or configuration. Implementation is a separate task
> that the owner starts. Until then `src/lib/design/tokens.css` and `docs/project/DESIGN_SYSTEM.md`
> describe the shipped UI.
>
> Written 2026-12-15 from the two owner-supplied references. Where this file and the reference
> images disagree, **the images win**. Every value carries a source tag; see §0.3.

## Contents

- §0 How to read this document (sources, authority, measurement method, tags)
- §1 Reference inventory
- §2 Differences between Reference 1 and Reference 2
- §3.1 Design philosophy
- §3.2 Colour system (palettes, states, contrast, CSS custom properties)
- §3.3 Typography
- §3.4 Spacing and layout
- §3.5 Radius
- §3.6 Shadow and lighting
- §3.7 Gradients
- §3.8 Component specifications
- §3.9 Role specifications (Student, Teacher, Admin, in Reference 2 order)
- §3.10 RTL
- §3.11 Responsive behaviour
- §3.12 Animation
- §4 Project inspection and compatibility
- §5 Accuracy rules
- §6 Validation checklist
- §7 Conflicts, open questions and measurement limits
- Appendix A: Reference 1 screens

---

## 0. How to read this document

### 0.1 Sources

| File | Size | Content |
|---|---|---|
| `docs/design-references/reference-1.png` | 1254 × 1254 px | Design-language sheet. Headline, three role pills, five phone mockups (student home, lesson page, teacher home, teacher statistics, owner home), six theme variations and a features strip. |
| `docs/design-references/reference-2.png` | 1672 × 941 px | The three dashboards side by side: **Student**, **Teacher**, **Admin**. |

The older reference `docs/design-reference/taallam-reference.png` is superseded for visual
decisions. It stays in the repository unchanged.

### 0.2 Authority

1. **Reference 2 is authoritative** for the three dashboard layouts: structure, order, colours,
   type, spacing and components.
2. **Reference 1** supplies the wider visual language, screens Reference 2 does not show (lesson page,
   teacher statistics, owner overview), illustration style and the six theme variations.
3. Where the two disagree, the difference is listed in §2. Nothing is merged silently.
4. Where a reference value cannot be shipped as drawn (accessibility, touch size, platform rules),
   this file gives the **reference value** and the **implementation value** side by side, tagged
   `I`.

### 0.3 Source tags

| Tag | Meaning |
|---|---|
| **M** | Measured. The value was sampled from the reference pixels: the median of a small patch, or the core colour of a glyph. Antialiasing and JPEG-like noise still apply, so treat M colours as ±3 per channel. |
| **E** | Estimated. Derived from measurements through an assumption, usually the pixel scale in §0.4, or read visually from a zoomed crop. Implement it, then compare against the reference. |
| **I** | Implementation necessity. Not in the reference, or changed from it, because a project rule requires it. Each I value states its reason. |

### 0.4 Measurement method and scale

- **Colours.** Sampled with a script as the median of a 5 × 5 px patch. Text colours use the
  darkest 8% of pixels inside the glyph box. Coloured glyphs use the most saturated 8–20%.
- **Scale.** Reference 2 shows each dashboard as a phone screen 543 image px wide, measured
  from panel edge to panel edge. This file assumes that screen is a **390 CSS px wide phone**, so
  **1 CSS px ≈ 1.39 image px**. Every CSS size here is an image measurement divided by 1.39,
  which makes every size **E**. If the mock was meant as a 360 px or 430 px phone, all sizes
  shift by −8% or +10%. Proportions between elements are more reliable than absolute sizes.
- **Font sizes.** Each Arabic string was rendered in IBM Plex Sans Arabic, the font the project
  already bundles. The rendered ink height and ink width were compared with the same string's
  ink in the reference, and the two em estimates were averaged.
- **Radii.** Fitted on card corners in two ways: a circle fit, and the 45° diagonal inset
  (r ≈ inset / 0.293). Both results are reported.
- **Shadows.** Read as the colour profile of the background directly below a card edge. That
  gives the hue of the shadow, how dark it starts and how far it fades. Blur values are E.
- **Not measurable from a flat image:** font file identity, exact blur radii, animation, hover,
  focus and pressed states, dark mode, TV layout, and anything hidden under the tab bar.

---

## 1. Reference inventory

### 1.1 Reference 2: three dashboards (authoritative)

Each panel is a phone screen with a rounded frame (≈ 28 image px corner, ≈ 20 CSS px). It has a
role-tinted gradient background, a header, content cards and a docked bottom tab bar. All
three are RTL. All three share one header pattern: logo tile and wordmark «تعلّم» at
inline-start, then search and bell icon buttons at inline-end.

| Panel | Image x-range | Contents, top to bottom |
|---|---|---|
| Student | 13–556 | Header · greeting «مرحبًا أمين 👋» + «لنواصل رحلتك نحو التميز» · learning-progress card (ring 75%) · upcoming live lesson card · «موادك الدراسية» + two subject cards · «الواجبات القادمة» + homework row · tab bar (5) |
| Teacher | 566–1105 | Header · «لوحة الأستاذ» + subtitle · three stat cards · weekly schedule card + «إنشاء درس» · correction list «قائمة التصحيح» · «الدروس القادمة» + live row · tab bar (5) |
| Admin | 1116–1658 | Header · «لوحة المدير» + «إدارة شاملة لمنصتك التعليمية» · 2 × 2 KPI cards with sparklines · chart card «إحصائيات المنصة» · «المدفوعات المعلقة» + payment row · tab bar (5) |

The area around the panels is presentation backdrop, not app UI. It has a blue and teal glow at
the top and an orange glow at the bottom right; the app has no equivalent of it.

### 1.2 Reference 1: design language (supporting)

- **Headline**, as printed: «تصميم شامل و عصري لتطبيق الدروس واللايفاك». The last word looks
  like a typo for «واللايفات».
- **Sub-headline:** «ثلاثة أنماط مختلفة .. تجربة موحدة و متناسقة».
- **Three role pills:**
  - «واجهة التلميذ / تصميم عصري و مريع» (violet). «مريع» is printed; «مريح» is probably intended.
  - «واجهة الأستاذ / إدارة سهلة وفعالة» (teal).
  - «واجهة صاحب الموقع / تحكم كامل و مرونة أكبر» (peach, dark text).
- **Five phones:** student home (violet), lesson page «درس: التكامل», teacher home (teal),
  teacher class statistics «إحصائيات الفصل», owner home (peach with a dark navy hero card).
  Appendix A describes each.
- **Six themes**, under «ثيمات متعددة تناسب جميع الأذواق», right to left:
  - ثيم احترافي (أنيق ومرتب)
  - ثيم وردي (ناعم وودود)
  - ثيم منعش (هادئ ومريح)
  - ثيم داكن متطور (عصري وجذاب)
  - ثيم كلاي مورفيزم (مطبوعي وناعم, as printed)
  - ثيم غلاسمورفيزم (زجاجي عصري)
- **Footer:** a features pill (تصميم احترافي · ثلاثة أدوار · دعم فني · أداء سريع · أمان عالي) and
  a violet banner «تجربة تعليمية متكاملة في تطبيق واحد».

---

## 2. Differences between Reference 1 and Reference 2

These are recorded, not resolved by mixing. The rule column says which reference this
specification follows. Rows marked *owner* are open questions in §7.

| Topic | Reference 1 | Reference 2 | Rule in this spec |
|---|---|---|---|
| Student role colour | Violet and indigo: header `#3428c8` → `#7434bd`, button `#6f54fa` → `#604df9`, violet role pill | Royal blue on pale sky blue: brand `#0052ec`, page `#c0d6fd` → `#e2edfe` | **Reference 2** for every student screen. The Reference 1 violet appears only in marketing material (role pill, banner). |
| Admin / owner colour | Peach page `#fed0b9` → `#fdd8c9`, dark navy hero card `#3a3d63` → `#0e142e`, orange active tab | Lavender page `#e2dcf5` → `#e9e4f8`, purple brand `#5530da`, gold accent `#fbb515`, peach active tab | **Reference 2.** The Reference 1 peach survives only as the admin active-tab pill `#fde7d1`, which also appears in Reference 2. |
| Teacher colour | Saturated teal stats card `#3db1ae` → `#1b9398` on white | Near-white cards `#f3f5fc` with teal icons `#057774` on a pale teal page | **Reference 2** for the dashboard. The saturated teal card is the pattern for the class-statistics page, which Reference 2 does not show. |
| Header | Status bar, avatar, «مرحباً، أحمد», bell only | Logo tile and wordmark, search and bell | **Reference 2.** |
| Student tabs | الرئيسية · المباشر · الرسائل · حسابي (4) | الرئيسية · المباشر · الأقسام · الرسائل · حسابي (5) | **Reference 2** (owner: route of «الأقسام», §7). |
| Teacher tabs | الرئيسية · المباشر · الرسائل · حسابي (4) | الرئيسية · مباشر · واجباتي · طلابي · حسابي (5) | **Reference 2** (owner, §7). |
| Admin tabs | الرئيسية · … · التقارير · الإعدادات (4, one label unreadable) | الرئيسية · المستخدمون · التقارير · الإعدادات · حسابي (5) | **Reference 2** (owner, §7). |
| Word for live sessions | «اللايفات», «إدارة اللايفات», «تم عقد لايف جديد» | «مباشر», «المباشر», «درس مباشر قادم» | **Reference 2** wording on the dashboards. The app already says «المباشر» in navigation and «البث المباشر» in page titles, which matches Reference 2; only the notification settings say «اللايفات» (§7 Q6). |
| Quick-access tiles | 2 × 2 icon tiles on every home screen | None; content cards instead | **Reference 2** on dashboards. Tiles are documented in §3.8.16 for secondary screens. |
| Themes | Six named theme variations | One look per role | Six themes recorded in §3.2.4 as a **separate feature that needs an owner decision**. They do not override role palettes. |
| Illustrations | Large 3D renders: book with play, cap, folder, trophy, 3D avatars | Smaller 3D renders: books + cap, calendar tile | Same 3D style. Sizes follow Reference 2 on dashboards. |
| Card surfaces | White cards on saturated backgrounds | Tinted glass cards on pale gradients | **Reference 2.** |


---

## 3.1 Design philosophy

Read from the references, not invented:

1. **One product, three moods.** The three dashboards share one skeleton: the same header, the
   same card shapes, the same type scale and the same tab bar. Each role has its own
   temperature.
   - **Student:** bright, airy royal blue with cyan highlights. Motivating and playful, with 3D
     illustrations and an emoji in the greeting.
   - **Teacher:** calm teal on misty green-grey. Organised and practical: counts, a schedule, a
     grading queue.
   - **Admin:** lavender with purple and a gold money accent. Analytical and premium: KPIs,
     sparklines, a chart, payments.
2. **Soft glass, not flat paper.** Cards are pale, slightly translucent tints of the role colour.
   Each has a 1 px white rim, an inner top highlight and a soft shadow tinted with the role
   colour. Nothing uses a neutral grey or black shadow.
3. **Colour carries meaning.**
   - Brand colour: icons, links, primary actions and the active tab.
   - Red/pink: live and urgency only («مباشر», «عاجل», «قبل 3 أيام», bell counts).
   - Teal-green: growth.
   - Gold: money.
4. **Gradients are reserved** for primary pill buttons, the logo tile, the learning ring, chart
   areas and the revenue figure. Card fills use very gentle top-to-bottom gradients or none.
5. **Dense but breathable.** 12 px gutters, 12 px between cards, 16 px inside large cards.
   Content stays readable at phone size without scrolling sideways.
6. **Arabic first.** Every row is laid out right to left: icon at inline-start, text, then
   status at inline-end. Numbers are Latin digits inside RTL text. Charts keep left-to-right
   time.
7. **Friendly geometry.** Rounded cards (16/14/12 px by role), fully rounded pills for buttons,
   badges and chips, round icon backgrounds and bold, rounded Arabic headings.

---

## 3.2 Colour system

The role palettes follow the existing `:root[data-role=…]` mechanism in
`src/lib/design/tokens.css` (§4.3). Token names reuse the existing names (`--c-bg`,
`--c-surface*`, `--c-text*`, `--c-brand*`, `--c-accent*`, `--c-focus`, `--shadow-1/2`, `--r-*`)
wherever the meaning is the same. New names are added only for things the current system lacks:
gradients `--g-*`, tab bar `--c-nav-*` and ink `--c-ink`.

### 3.2.1 Palettes (HEX + RGBA, sampled)

#### Shared tokens (all roles)

| Token / element | HEX | RGBA | Use | Src |
|---|---|---|---|---|
| `--c-ink` | `#04052e` | `rgba(4, 5, 46, 1)` | Card, section and row titles in all three roles (median of 9 samples #000127…#100f2c) | M |
| `--c-live` | `#ee0010` | `rgba(238, 0, 16, 1)` | Live dot, live/urgent accents, recording state | M |
| `--c-live-soft` | `#f8d4e0` | `rgba(248, 212, 224, 1)` | Background of «مباشر», «عاجل», «قبل 3 أيام» badges (samples #f8d7e2…#f9ccda) | M |
| `--c-live-text` | `#c00000` | `rgba(192, 0, 0, 1)` | Text on every pink badge. Reference text #ed0001 reaches only 3.37:1 | I |
| `--c-notify` | `#ed0027` | `rgba(237, 0, 39, 1)` | Bell count badge fill; reference #ee0428 (white digit 4.48:1) darkened imperceptibly | I |
| `--c-new-soft` | `#e1e4f4` | `rgba(225, 228, 244, 1)` | Background of the «جديد» badge | M |
| `--c-new-text` | `#161c5e` | `rgba(22, 28, 94, 1)` | Text of the «جديد» badge | M |
| `--c-on-brand` | `#ffffff` | `rgba(255, 255, 255, 1)` | Text and icons on gradient buttons and the logo tile | M |
| `--c-rim` | `—` | `rgba(255, 255, 255, 0.72)` | 1px glass rim on every card and on the tab bar top edge | E |
| `--c-rim-inner` | `—` | `rgba(255, 255, 255, 0.80)` | Inset top highlight (inset 0 1px 0) on cards and buttons | E |

#### Student (Reference 2, authoritative)

| Token / element | HEX | RGBA | Use | Src |
|---|---|---|---|---|
| `--c-bg` | `#d6e5fd` | `rgba(214, 229, 253, 1)` | Flat fallback of the page gradient | E |
| `--g-page stop 1` | `#c0d6fd` | `rgba(192, 214, 253, 1)` | Page gradient, top (samples #c4d7fd, #b9d4fd) | M |
| `--g-page stop 2` | `#cee0fd` | `rgba(206, 224, 253, 1)` | Page gradient, upper middle | M |
| `--g-page stop 3` | `#dbe9fe` | `rgba(219, 233, 254, 1)` | Page gradient, lower middle | M |
| `--g-page stop 4` | `#e2edfe` | `rgba(226, 237, 254, 1)` | Page gradient, bottom | M |
| `--c-surface` | `#f0f3fe` | `rgba(240, 243, 254, 1)` | Default card (upcoming live lesson card) | M |
| `--g-hero-card start` | `#deeafd` | `rgba(222, 234, 253, 1)` | Learning-progress card, top | M |
| `--g-hero-card end` | `#bce0fd` | `rgba(188, 224, 253, 1)` | Learning-progress card, bottom | M |
| `--c-surface-2` | `#ebf3fe` | `rgba(235, 243, 254, 1)` | List row card (homework row) | M |
| `--c-surface-3` | `#dfebfd` | `rgba(223, 235, 253, 1)` | Small icon tile inside rows (document tile) | M |
| `--c-tile-math` | `#e9f1fd` | `rgba(233, 241, 253, 1)` | Subject card tint: mathematics | M |
| `--c-tile-physics` | `#e8f7fc` | `rgba(232, 247, 252, 1)` | Subject card tint: physics | M |
| `--c-chevron-bg` | `#d9e8fe` | `rgba(217, 232, 254, 1)` | Circle behind chevrons on subject cards | M |
| `--c-wordmark` | `#050645` | `rgba(5, 6, 69, 1)` | Wordmark «تعلّم» | M |
| `--c-text` | `#232a7b` | `rgba(35, 42, 123, 1)` | Greeting «مرحبًا أمين» | M |
| `--c-text-2` | `#3f4c8c` | `rgba(63, 76, 140, 1)` | Page subtitle «لنواصل رحلتك نحو التميز» | M |
| `--c-text-3` | `#4d5c92` | `rgba(77, 92, 146, 1)` | Card subtitles and meta («لقد أكملت 75% من دروسك», «5 دروس جديدة») | M |
| `--c-text-time` | `#23266a` | `rgba(35, 38, 106, 1)` | Time row «اليوم - 12:59» | M |
| `--c-ring-text` | `#010346` | `rgba(1, 3, 70, 1)` | Percentage inside the ring | M |
| `--c-brand` | `#0052ec` | `rgba(0, 82, 236, 1)` | Section icons, radio icon, links (samples #0052ec, #004beb, #0042ed) | M |
| `--c-brand-strong` | `#0220ae` | `rgba(2, 32, 174, 1)` | Chevrons on subject cards | M |
| `--c-brand-soft` | `#d9e8fe` | `rgba(217, 232, 254, 1)` | Soft brand fill | M |
| `--c-accent` | `#0c9ce9` | `rgba(12, 156, 233, 1)` | Ring start colour, cyan accents (decorative only) | M |
| `--c-subject-math` | `#056efa` | `rgba(5, 110, 250, 1)` | Mathematics icon colour | M |
| `--c-subject-physics` | `#03a2ba` | `rgba(3, 162, 186, 1)` | Physics (atom) icon colour | M |
| `--c-ring-track` | `#c6d7fb` | `rgba(198, 215, 251, 1)` | Ring track | M |
| `--c-nav-bg` | `#eaf2fd` | `rgba(234, 242, 253, 1)` | Bottom tab bar background | M |
| `--c-nav-line` | `#d6e4fb` | `rgba(214, 228, 251, 1)` | Tab bar top hairline | M |
| `--c-nav-text` | `#394c9b` | `rgba(57, 76, 155, 1)` | Inactive tab label (icon #394799) | M |
| `--c-nav-active` | `#0e2db2` | `rgba(14, 45, 178, 1)` | Active tab label (filled icon #002ab1); no pill | M |
| `--c-accent-text` | `#006cb6` | `rgba(0, 108, 182, 1)` | Cyan as text on light surfaces | I |
| `--c-focus` | `#0052ec` | `rgba(0, 82, 236, 1)` | Focus ring (not in the reference) | I |

#### Teacher (Reference 2, authoritative)

| Token / element | HEX | RGBA | Use | Src |
|---|---|---|---|---|
| `--c-bg` | `#e2eff0` | `rgba(226, 239, 240, 1)` | Flat fallback of the page gradient | M |
| `--g-page base start` | `#dfeeef` | `rgba(223, 238, 239, 1)` | Page gradient, top | M |
| `--g-page base end` | `#e5eff0` | `rgba(229, 239, 240, 1)` | Page gradient, bottom | M |
| `--g-page blob` | `#b4e3e1` | `rgba(180, 227, 225, 1)` | Soft teal wave at the top inline-end corner (also #bde1e8) | M |
| `--c-surface` | `#f3f5fc` | `rgba(243, 245, 252, 1)` | Stat cards (samples #f3f4fc, #f3f6fd, #f4f6fd) | M |
| `--c-surface-schedule` | `#f2f4fa` | `rgba(242, 244, 250, 1)` | Weekly schedule card | M |
| `--c-surface-alt` | `#f6f8f9` | `rgba(246, 248, 249, 1)` | Correction list card | M |
| `--c-surface-2` | `#ebf3f4` | `rgba(235, 243, 244, 1)` | Upcoming-lessons section container | M |
| `--c-surface-row` | `#f3f7f9` | `rgba(243, 247, 249, 1)` | Row card inside the upcoming-lessons section | M |
| `--c-surface-3` | `#e9edf6` | `rgba(233, 237, 246, 1)` | Document icon tile in correction rows | M |
| `--c-tile-video` | `#dbf5f2` | `rgba(219, 245, 242, 1)` | Video icon tile (upcoming lesson) | M |
| `--c-chip-active` | `#d4f2f7` | `rgba(212, 242, 247, 1)` | Active day chip background | M |
| `--c-chip-divider` | `#e8f4f8` | `rgba(232, 244, 248, 1)` | Hairline between day chips | M |
| `--c-dot-active` | `#037e8e` | `rgba(3, 126, 142, 1)` | Dot under the active day | M |
| `--c-dot` | `#769ebc` | `rgba(118, 158, 188, 1)` | Dot under inactive days (decorative) | M |
| `--c-text` | `#060541` | `rgba(6, 5, 65, 1)` | Page title «لوحة الأستاذ» | M |
| `--c-text-2` | `#4f5a7e` | `rgba(79, 90, 126, 1)` | Page subtitle | M |
| `--c-text-3` | `#64668a` | `rgba(100, 102, 138, 1)` | Row meta «رياضيات • من طرف: أحمد علي» | M |
| `--c-figure` | `#034a55` | `rgba(3, 74, 85, 1)` | Stat numbers 12 / 8 / 240 (samples #043f4e, #025e5f) | M |
| `--c-day` | `#444b78` | `rgba(68, 75, 120, 1)` | Inactive day name and date | M |
| `--c-day-active` | `#0f3554` | `rgba(15, 53, 84, 1)` | Active day name (date #1f4163) | M |
| `--c-brand` | `#057774` | `rgba(5, 119, 116, 1)` | Icons: stats, calendar, pen, live (samples #007673, #057774, #006a6a, #006264) | M |
| `--c-brand-strong` | `#025e6c` | `rgba(2, 94, 108, 1)` | Active tab icon | M |
| `--c-brand-soft` | `#d4f2f7` | `rgba(212, 242, 247, 1)` | Soft brand fill | M |
| `--c-link` | `#00778b` | `rgba(0, 119, 139, 1)` | «عرض الكل» text (chevron #056abe) | M |
| `--c-accent` | `#02a7c0` | `rgba(2, 167, 192, 1)` | Cyan end of the button gradient | M |
| `--c-accent-2` | `#06b786` | `rgba(6, 183, 134, 1)` | Mint gloss on the button gradient | M |
| `--c-video-icon` | `#049790` | `rgba(4, 151, 144, 1)` | Video icon in the upcoming lesson tile | M |
| `--c-nav-bg` | `#ebf5f4` | `rgba(235, 245, 244, 1)` | Tab bar background | M |
| `--c-nav-pill` | `#d1eff1` | `rgba(209, 239, 241, 1)` | Pill behind the active tab icon | M |
| `--c-nav-text` | `#404573` | `rgba(64, 69, 115, 1)` | Inactive tab label and icon | M |
| `--c-nav-active` | `#07585f` | `rgba(7, 88, 95, 1)` | Active tab label (icon #025e6c) | M |
| `--c-accent-text` | `#007b94` | `rgba(0, 123, 148, 1)` | Cyan as text on light surfaces | I |
| `--c-focus` | `#057774` | `rgba(5, 119, 116, 1)` | Focus ring (not in the reference) | I |

#### Admin (Reference 2, authoritative)

| Token / element | HEX | RGBA | Use | Src |
|---|---|---|---|---|
| `--c-bg` | `#e5dff5` | `rgba(229, 223, 245, 1)` | Flat fallback of the page gradient | M |
| `--g-page base start` | `#e2dcf5` | `rgba(226, 220, 245, 1)` | Page gradient, top | M |
| `--g-page base end` | `#e9e4f8` | `rgba(233, 228, 248, 1)` | Page gradient, bottom | M |
| `--g-page wave` | `#c5b9f8` | `rgba(197, 185, 248, 1)` | Purple wave at the top inline-end corner (physical top-left; samples #c9bcfa, #c3b7f8, #bcb0f5) | M |
| `--g-page swirl` | `#f2e2e0` | `rgba(242, 226, 224, 1)` | Warm cream swirl across the top middle | M |
| `--g-page warm` | `#fae6dc` | `rgba(250, 230, 220, 1)` | Warm glow along the bottom and the inline-start middle (samples #fae6dc, #faedeb, #f5e7e7) | M |
| `--c-surface` | `#f3f0fd` | `rgba(243, 240, 253, 1)` | KPI cards (samples #f3f0fd, #ede7fc, #f3effc) | M |
| `--g-revenue-card start` | `#ebe6fc` | `rgba(235, 230, 252, 1)` | Revenue KPI card, top | M |
| `--g-revenue-card end` | `#f8eeea` | `rgba(248, 238, 234, 1)` | Revenue KPI card, warm bottom | M |
| `--g-chart-card start` | `#f3f1fa` | `rgba(243, 241, 250, 1)` | Chart card, top | M |
| `--g-chart-card end` | `#f5eeef` | `rgba(245, 238, 239, 1)` | Chart card, bottom | M |
| `--c-surface-2` | `#f8ebed` | `rgba(248, 235, 237, 1)` | Pending-payments section container | M |
| `--c-surface-row` | `#f8eef1` | `rgba(248, 238, 241, 1)` | Payment row card | M |
| `--c-surface-3` | `#f9e8d4` | `rgba(249, 232, 212, 1)` | Wallet icon tile | M |
| `--c-field` | `#f5f2f8` | `rgba(245, 242, 248, 1)` | Period dropdown «آخر 30 يوماً» | M |
| `--c-text` | `#251f6a` | `rgba(37, 31, 106, 1)` | Page title «لوحة المدير» | M |
| `--c-text-2` | `#58538d` | `rgba(88, 83, 141, 1)` | Page subtitle «إدارة شاملة لمنصتك التعليمية» | M |
| `--c-kpi-label` | `#211e6a` | `rgba(33, 30, 106, 1)` | KPI labels | M |
| `--c-figure` | `#0b0659` | `rgba(11, 6, 89, 1)` | KPI values 1,250 / 12,500 / 850 | M |
| `--c-figure-warm` | `#a46624` | `rgba(164, 102, 36, 1)` | Warm end of the revenue value gradient (start #1c164f) | M |
| `--c-growth` | `#1c8586` | `rgba(28, 133, 134, 1)` | Growth «↑ +12%» as drawn (3.85:1 on cards) | M |
| `--c-growth-text` | `#00797a` | `rgba(0, 121, 122, 1)` | Growth text used in implementation | I |
| `--c-axis` | `#302a6a` | `rgba(48, 42, 106, 1)` | Chart axis labels | M |
| `--c-legend` | `#443f79` | `rgba(68, 63, 121, 1)` | Chart legend labels | M |
| `--c-row-title` | `#2a2956` | `rgba(42, 41, 86, 1)` | Payment row name «أحمد بن علي» | M |
| `--c-text-3-ref` | `#776d8b` | `rgba(119, 109, 139, 1)` | Row meta «منذ ساعتين» as drawn (4.13:1) | M |
| `--c-text-3` | `#706683` | `rgba(112, 102, 131, 1)` | Row meta used in implementation | I |
| `--c-amount` | `#3b12c7` | `rgba(59, 18, 199, 1)` | Amount «2,500 د.ج» | M |
| `--c-link` | `#3816cb` | `rgba(56, 22, 203, 1)` | «عرض الكل» text (chevron #d0810e) | M |
| `--c-brand` | `#5530da` | `rgba(85, 48, 218, 1)` | Purple icons: card, users, chart (samples #5530da, #592de8, #5436b6) | M |
| `--c-brand-strong` | `#3816cb` | `rgba(56, 22, 203, 1)` | Links, strong purple | M |
| `--c-brand-soft` | `#ede7fc` | `rgba(237, 231, 252, 1)` | Soft purple fill | M |
| `--c-accent` | `#fbb515` | `rgba(251, 181, 21, 1)` | Gold: revenue line, coins (samples #fba81c, #fbba28, #fcb720) | M |
| `--c-accent-2` | `#13a3cb` | `rgba(19, 163, 203, 1)` | Teal-blue: teachers sparkline (cap icon #048db4) | M |
| `--c-chart-1` | `#754ce3` | `rgba(117, 76, 227, 1)` | Chart series 1 «الاشتراكات» (core #6138e0); subs and students sparklines #784deb | M |
| `--c-chart-2` | `#fbba28` | `rgba(251, 186, 40, 1)` | Chart series 2 «الإيرادات» | M |
| `--g-logo start` | `#966c26` | `rgba(150, 108, 38, 1)` | Logo tile gradient, top (gold) | M |
| `--g-logo end` | `#311f9a` | `rgba(49, 31, 154, 1)` | Logo tile gradient, bottom (purple); cap glyph #af7e23 | M |
| `--c-nav-bg` | `#f6edef` | `rgba(246, 237, 239, 1)` | Tab bar background | M |
| `--c-nav-pill` | `#fde7d1` | `rgba(253, 231, 209, 1)` | Pill behind the active tab icon | M |
| `--c-nav-text` | `#413971` | `rgba(65, 57, 113, 1)` | Inactive tab label and icon | M |
| `--c-nav-active-ref` | `#d8770b` | `rgba(216, 119, 11, 1)` | Active tab label as drawn (2.79:1, fails AA) | M |
| `--c-nav-active` | `#a84b00` | `rgba(168, 75, 0, 1)` | Active tab label used in implementation | I |
| `--c-nav-active-icon-ref` | `#d88601` | `rgba(216, 134, 1, 1)` | Active tab filled icon as drawn (2.39:1 on the pill) | M |
| `--c-nav-active-icon` | `#c47300` | `rgba(196, 115, 0, 1)` | Active tab icon used in implementation (3:1 non-text) | I |
| `--c-accent-text` | `#9f5e00` | `rgba(159, 94, 0, 1)` | Gold as text on light surfaces | I |
| `--c-focus` | `#5530da` | `rgba(85, 48, 218, 1)` | Focus ring (not in the reference) | I |

#### Reference 1 colours (supporting; not merged into the role tokens)

| Token / element | HEX | RGBA | Use | Src |
|---|---|---|---|---|
| `student page top` | `#3428c8` | `rgba(52, 40, 200, 1)` | Reference 1 student home: header gradient top | M |
| `student header` | `#7434bd` | `rgba(116, 52, 189, 1)` | Reference 1 student home: header purple | M |
| `student page middle` | `#bda2f6` | `rgba(189, 162, 246, 1)` | Reference 1 student home: body | M |
| `student page bottom` | `#f0e4fd` | `rgba(240, 228, 253, 1)` | Reference 1 student home: lower body | M |
| `student subscription card` | `#dfcdfc` | `rgba(223, 205, 252, 1)` | «اشتراكك النشط» card | M |
| `student tile` | `#ece3fd` | `rgba(236, 227, 253, 1)` | Quick-access tiles | M |
| `student primary start` | `#6f54fa` | `rgba(111, 84, 250, 1)` | «مشاهدة الآن» button, left | M |
| `student primary end` | `#604df9` | `rgba(96, 77, 249, 1)` | «مشاهدة الآن» button, right | M |
| `student nav active` | `#161ef8` | `rgba(22, 30, 248, 1)` | Active tab label (icon #022cf6) | M |
| `student link` | `#1c18f9` | `rgba(28, 24, 249, 1)` | «عرض الكل» | M |
| `student live tile icon` | `#fb0c43` | `rgba(251, 12, 67, 1)` | Red camera icon on «اللايفات» | M |
| `lesson page body` | `#c2b3fd` | `rgba(194, 179, 253, 1)` | Lesson page background (upper) | M |
| `lesson rating pill` | `#c6d9fd` | `rgba(198, 217, 253, 1)` | «التقييم ★ 4.8 (12k)» bar | M |
| `teacher page` | `#f4f4fe` | `rgba(244, 244, 254, 1)` | Reference 1 teacher home background (stats page #f6f6fb) | M |
| `teacher stats card start` | `#3db1ae` | `rgba(61, 177, 174, 1)` | Teal stats card, left | M |
| `teacher stats card end` | `#1b9398` | `rgba(27, 147, 152, 1)` | Teal stats card, right | M |
| `teacher tile` | `#f3f3fc` | `rgba(243, 243, 252, 1)` | Quick-action tiles | M |
| `teacher chart line` | `#0d8f85` | `rgba(13, 143, 133, 1)` | Class statistics line (tooltip text #08715c) | M |
| `teacher success card start` | `#a0e5c7` | `rgba(160, 229, 199, 1)` | «أداء مميز!» card, left | M |
| `teacher success card end` | `#90e2bf` | `rgba(144, 226, 191, 1)` | «أداء مميز!» card, right | M |
| `owner page top` | `#fed0b9` | `rgba(254, 208, 185, 1)` | Reference 1 owner home, top (also #fdc7ad) | M |
| `owner page bottom` | `#fdd8c9` | `rgba(253, 216, 201, 1)` | Reference 1 owner home, lower | M |
| `owner hero start` | `#3a3d63` | `rgba(58, 61, 99, 1)` | Dark hero card «إجمالي المشتركين», left | M |
| `owner hero end` | `#0e142e` | `rgba(14, 20, 46, 1)` | Dark hero card, right (middle #09132b) | M |
| `owner tile` | `#fef4f8` | `rgba(254, 244, 248, 1)` | Management tiles | M |
| `owner done badge` | `#94ddd3` | `rgba(148, 221, 211, 1)` | «مكتمل» badge background (text #056e52) | M |
| `owner nav active` | `#d34e1f` | `rgba(211, 78, 31, 1)` | Active tab label (icon #b92602) | M |
| `sheet background` | `#dee4f8` | `rgba(222, 228, 248, 1)` | Presentation background (also #f1eefe, #dad5f6) | M |
| `sheet title` | `#14048a` | `rgba(20, 4, 138, 1)` | Headline «تصميم شامل و عصري…» | M |
| `sheet subtitle` | `#331da2` | `rgba(51, 29, 162, 1)` | Sub-headline | M |
| `role pill student` | `#7555fc` | `rgba(117, 85, 252, 1)` | Violet role pill (to #7e66fb) | M |
| `role pill teacher` | `#04898d` | `rgba(4, 137, 141, 1)` | Teal role pill (fades to #92bfe2) | M |
| `role pill owner` | `#feb991` | `rgba(254, 185, 145, 1)` | Peach role pill (#feb589), dark text #040202 | M |
| `banner start` | `#6763fc` | `rgba(103, 99, 252, 1)` | Footer banner «تجربة تعليمية متكاملة في تطبيق واحد» | M |
| `banner end` | `#bcaef7` | `rgba(188, 174, 247, 1)` | Footer banner, light end | M |

#### The six theme variations (Reference 1, right to left)

| Theme | Background samples | Accent | Label-area tint | Character |
|---|---|---|---|---|
| ثيم احترافي / Professional | `#bae2fd · #accdfd · #6c98fb` | `#0141c4 (#0248c6)` | `#c6ccfd` | Sky to royal blue, glossy blue book |
| ثيم وردي / Pink | `#fde9f8 · #feddea · #dd7274` | `#d84c52 (#e15b69)` | `#fee7ec` | Blush pink, coral-red accents |
| ثيم منعش / Fresh | `#d7eeea · #e3f3ed · #c8ebdb` | `#05966d (#0aa26b)` | `#e1f4eb` | Mint, green-teal accents |
| ثيم داكن متطور / Dark | `#010412 · #000b20 · #021639` | `#7e9df4 glow, violet tiles` | `#c3bcf0` | Near-black navy with violet/blue glow |
| ثيم كلاي مورفيزم / Clay | `#fdf4f0 · #fdeee6 · #c19173` | `#e99f57 (#d6a06e)` | `#f9ece8` | Cream and peach, soft puffy 3D |
| ثيم غلاسمورفيزم / Glass | `#020e2f · #232c61 · #474c76` | `#6b6bd6 glass` | `#d2c8fc` | Deep navy with translucent violet glass |

### 3.2.2 Semantic colours (shared meaning across roles)

| Meaning | Fill | Text on fill | Where | Src |
|---|---|---|---|---|
| Live now | dot `#ee0010` | `#c00000` on `#f8d4e0` | «● مباشر» badge (student live card, teacher upcoming row) | M/I |
| Urgent / due soon | — | `#c00000` on `#f8d4e0` | «عاجل», «قبل 3 أيام» | M/I |
| New | `#e1e4f4` | `#161c5e` | «جديد» | M |
| Notification count | `#ed0027` | `#ffffff` | Bell badge «2», «3», «5» | I (≈ M `#ee0428`) |
| Growth / positive | — | `#00797a` (drawn `#1c8586`) | «↑ +12%» | I/M |
| Money | `#fbb515` icon and line | `#9f5e00` if gold is ever text | Coins icon, revenue line, revenue sparkline | M/I |
| Completed (Reference 1 only) | `#94ddd3` | `#056e52` | «مكتمل ✦» | M |
| Danger, warning, success elsewhere | existing `--c-danger*`, `--c-warning*`, `--c-success*` | existing | Screens the references do not show | unchanged |

### 3.2.3 Interactive states

The references are static, so every state below is **I**. The values follow the existing
motion tokens and the project's AA rule.

| State | Cards and rows | Pill buttons (gradient) | Icon buttons | Tabs | Chips / segmented |
|---|---|---|---|---|---|
| Default | As specified | As specified | Icon `--c-ink`, no fill | Text `--c-nav-text` | As specified |
| Hover (pointer only) | `translateY(-2px)`; shadow → `--shadow-2` at ×1.35 alpha; `var(--d-base) var(--ease)` | `filter: brightness(1.06)` | Fill `color-mix(in srgb, var(--c-brand) 10%, transparent)`, circle | Label → `--c-nav-active` at 80% | Fill → `--c-brand-soft` |
| Pressed | `scale(0.98)` (existing `Card` press), shadow → `--shadow-1` | `scale(0.97)`, `filter: brightness(0.94)` | Fill 16% brand | Icon `scale(0.92)` | `scale(0.97)` |
| Focus-visible | The existing global rule stays: `outline: 3px solid var(--c-focus); outline-offset: 2px` (`src/app.css`, DESIGN_SYSTEM §1.6). The outline sits outside the element, on the page or card colour; each role's `--c-focus` reaches ≥ 3.85:1 against every role page and card colour (non-text minimum 3:1). | | | | |
| Selected | — | — | — | Filled icon and `--c-nav-active` label; teacher and admin add the `--c-nav-pill` pill | Active-day chip `--c-chip-active` and dot `--c-dot-active` |
| Disabled | `opacity: .45`, no shadow, no pointer events | Existing `Button` rule `opacity: .45`; the glow shadow is removed | `opacity: .45` | — | `opacity: .45` |
| Loading | `Skeleton` blocks in `--c-surface-3` with existing shimmer | Spinner replaces the leading icon; width is kept | — | — | — |

### 3.2.4 The six theme variations (Reference 1)

The table in §3.2.1 lists the sampled colours of the six theme cards. They are a **theme
picker feature**: a user-selectable look on top of the role layout. The current product has no
such feature (it offers light, dark and TV only). Shipping it needs a `FEATURES.md` entry and a
`DECISIONS.md` entry. Until then the themes are documentation.

To build one, start from each theme card's background samples, accent and label tint. Every
text pair must be re-checked against AA, as was done for the role palettes in §3.2.5.

- **Professional:** closest to the student blue.
- **Fresh:** closest to the teacher teal.
- **Dark (advanced):** the natural source for a future redesigned dark mode (§3.11.4).

### 3.2.5 Contrast validation (WCAG 2.2 AA, rule D-035)

Every text colour that will ship was checked with the WCAG relative-luminance formula:

- **4.5:1** for normal text.
- **3:1** for large text (≥ 24 px, or ≥ 18.66 px bold) and for non-text UI such as icons and
  the active-state indicator.

Reference values that fail are not in this table. Their implementation replacements, tagged
I in §3.2.1, are.

| Role | Pair | Foreground | Background | Ratio | Needs | Result |
|---|---|---|---|---|---|---|
| Student | Greeting | `#232a7b` | `#c0d6fd` | 8.46:1 | 3.0:1 | pass |
| Student | Subtitle | `#3f4c8c` | `#cee0fd` | 5.99:1 | 4.5:1 | pass |
| Student | Card title (ink) | `#04052e` | `#bce0fd` | 14.27:1 | 4.5:1 | pass |
| Student | Card subtitle | `#4d5c92` | `#bce0fd` | 4.67:1 | 4.5:1 | pass |
| Student | Card subtitle | `#4d5c92` | `#e8f7fc` | 5.87:1 | 4.5:1 | pass |
| Student | Time row | `#23266a` | `#f0f3fe` | 12.18:1 | 4.5:1 | pass |
| Student | Ring % | `#010346` | `#deeafd` | 15.68:1 | 3.0:1 | pass |
| Student | Tab label | `#394c9b` | `#eaf2fd` | 6.94:1 | 4.5:1 | pass |
| Student | Active tab | `#0e2db2` | `#eaf2fd` | 9.14:1 | 4.5:1 | pass |
| Student | Brand icon (non-text 3:1) | `#0052ec` | `#f0f3fe` | 5.55:1 | 3.0:1 | pass |
| Student | Chevron (non-text) | `#0220ae` | `#d9e8fe` | 9.30:1 | 3.0:1 | pass |
| Teacher | Page title | `#060541` | `#dfeeef` | 15.93:1 | 3.0:1 | pass |
| Teacher | Subtitle | `#4f5a7e` | `#e0f0f1` | 5.78:1 | 4.5:1 | pass |
| Teacher | Stat label (ink) | `#04052e` | `#f3f5fc` | 18.08:1 | 4.5:1 | pass |
| Teacher | Stat number | `#034a55` | `#f3f5fc` | 9.12:1 | 3.0:1 | pass |
| Teacher | Row meta | `#64668a` | `#f6f8f9` | 5.17:1 | 4.5:1 | pass |
| Teacher | Day name | `#444b78` | `#f2f4fa` | 7.57:1 | 4.5:1 | pass |
| Teacher | Active day | `#0f3554` | `#d4f2f7` | 10.76:1 | 4.5:1 | pass |
| Teacher | Link «عرض الكل» | `#00778b` | `#f6f8f9` | 4.91:1 | 4.5:1 | pass |
| Teacher | Tab label | `#404573` | `#ebf5f4` | 8.16:1 | 4.5:1 | pass |
| Teacher | Active tab label | `#07585f` | `#ebf5f4` | 7.35:1 | 4.5:1 | pass |
| Teacher | Active tab icon (non-text) | `#025e6c` | `#d1eff1` | 6.14:1 | 3.0:1 | pass |
| Admin | Page title | `#251f6a` | `#e2dcf5` | 10.65:1 | 3.0:1 | pass |
| Admin | Subtitle | `#58538d` | `#e5def4` | 5.30:1 | 4.5:1 | pass |
| Admin | KPI label | `#211e6a` | `#f3f0fd` | 12.82:1 | 4.5:1 | pass |
| Admin | KPI value | `#0b0659` | `#f3f0fd` | 15.78:1 | 3.0:1 | pass |
| Admin | Revenue value, warm end (large) | `#a46624` | `#f8eeea` | 4.09:1 | 3.0:1 | pass |
| Admin | Growth (implementation) | `#00797a` | `#f3f0fd` | 4.65:1 | 4.5:1 | pass |
| Admin | Growth (implementation) | `#00797a` | `#f8eeea` | 4.58:1 | 4.5:1 | pass |
| Admin | Axis label | `#302a6a` | `#f3f1fa` | 11.28:1 | 4.5:1 | pass |
| Admin | Legend | `#443f79` | `#f5eeef` | 8.22:1 | 4.5:1 | pass |
| Admin | Row name | `#2a2956` | `#f8eef1` | 11.93:1 | 4.5:1 | pass |
| Admin | Row meta (implementation) | `#706683` | `#f8ebed` | 4.62:1 | 4.5:1 | pass |
| Admin | Amount | `#3b12c7` | `#f8eef1` | 8.82:1 | 4.5:1 | pass |
| Admin | Link «عرض الكل» | `#3816cb` | `#f8ebed` | 8.44:1 | 4.5:1 | pass |
| Admin | Tab label | `#413971` | `#f6edef` | 8.92:1 | 4.5:1 | pass |
| Admin | Active tab label (implementation) | `#a84b00` | `#fde7d1` | 4.77:1 | 4.5:1 | pass |
| Admin | Active tab label (implementation) | `#a84b00` | `#f6edef` | 4.98:1 | 4.5:1 | pass |
| Admin | Active tab icon (implementation, non-text) | `#c47300` | `#fde7d1` | 3.02:1 | 3.0:1 | pass |
| Shared | Live/urgent badge text | `#c00000` | `#f8d4e0` | 4.78:1 | 4.5:1 | pass |
| Shared | Live/urgent badge text, darkest pink sample | `#c00000` | `#f9ccda` | 4.53:1 | 4.5:1 | pass |
| Shared | «جديد» badge text | `#161c5e` | `#e1e4f4` | 12.19:1 | 4.5:1 | pass |
| Shared | Bell badge digit | `#ffffff` | `#ed0027` | 4.54:1 | 4.5:1 | pass |

**Reference values that fail AA and are replaced (I):**

| Drawn value | Ratio | Replacement | Ratio | Visual change |
|---|---|---|---|---|
| Live and urgent badge text `#ed0001` / `#ee0816` / `#eb0815` on pink | 3.30–3.47 | `#c00000` | 4.53–4.78 | Slightly deeper red; same hue |
| Bell badge `#ee0428`, white digit | 4.48 | `#ed0027` | 4.54 | Imperceptible |
| Admin growth `#1c8586` | 3.85 | `#00797a` | ≥ 4.5 | Slightly deeper teal |
| Admin row meta `#776d8b` | 4.13 | `#706683` | ≥ 4.5 | Slightly darker |
| Admin active tab label `#d8770b` | 2.79 | `#a84b00` | ≥ 4.5 | Orange becomes burnt orange: the largest visible deviation |
| Admin active tab icon `#d88601` | 2.39 | `#c47300` | ≥ 3.0 | Slightly deeper amber |
| White label on student primary gradient, end `#088af7` | 3.51 | End `#0075e0` | 4.54 | Right end of the button less cyan |
| White label on student bright gradient, `#069bea` / `#06c0f4` | 3.05 / 2.13 | `#007ac7` / `#007fb0` | 4.56 / 4.50 | Cyan end deeper |
| White label on teacher gradient, `#028f81` / `#02a7c0` | 4.00 / 2.88 | `#008477` / `#00829a` | 4.60 / 4.51 | Cyan end deeper |

Reference 1's violet button (`#6f54fa` → `#604df9`, 4.86–5.35) already passes.

### 3.2.6 CSS custom properties (proposed; not yet applied)

How to apply this block when implementation starts:

1. Merge the values below into the existing role blocks of `src/lib/design/tokens.css`. Do not
   create a second token file.
2. Keep every existing token that other screens use.
3. Leave the dark-theme blocks unchanged (§3.11.4).
4. `--g-dir` keeps the light end of every horizontal gradient at inline-start in both
   directions (§3.10).

```css
/* Proposed values from design.md §3.2.6 (Reference 2). Not in tokens.css yet. */
:root {
	--g-dir: 90deg; /* physical left → right, as drawn in RTL */
	--c-ink: #04052e;
	--c-live: #ee0010;
	--c-live-soft: #f8d4e0;
	--c-live-text: #c00000;
	--c-notify: #ed0027;
	--c-new-soft: #e1e4f4;
	--c-new-text: #161c5e;
	--c-on-brand: #ffffff;
	--c-rim: rgb(255 255 255 / 0.72);
	--c-rim-inner: rgb(255 255 255 / 0.8);
	--c-divider: rgb(4 5 46 / 0.06);
	--r-sm: 10px;
	--page-pad: 12px; /* phones; tablet and desktop keep var(--s-8) */
	--tabbar-h: 56px;
	--pill-h: 32px; /* visual height; hit area stays var(--touch) */
}
:root[dir='ltr'] {
	--g-dir: 270deg;
}

:root[data-role='student'] {
	--c-bg: #d6e5fd;
	--g-page:
		radial-gradient(70% 22% at 88% 9%, rgb(255 255 255 / 0.55) 0%, rgb(255 255 255 / 0) 100%),
		linear-gradient(180deg, #c0d6fd 0%, #cee0fd 32%, #dbe9fe 70%, #e2edfe 100%);
	--c-surface: #f0f3fe;
	--g-hero-card: linear-gradient(180deg, #deeafd 0%, #bce0fd 100%);
	--c-surface-2: #ebf3fe;
	--c-surface-3: #dfebfd;
	--c-tile-math: #e9f1fd;
	--c-tile-physics: #e8f7fc;
	--c-chevron-bg: #d9e8fe;
	--c-border: var(--c-rim);
	--c-wordmark: #050645;
	--c-text: #232a7b;
	--c-text-2: #3f4c8c;
	--c-text-3: #4d5c92;
	--c-text-time: #23266a;
	--c-brand: #0052ec;
	--c-brand-strong: #0220ae;
	--c-brand-soft: #d9e8fe;
	--c-accent: #0c9ce9;
	--c-accent-text: #006cb6;
	--c-ring-track: #c6d7fb;
	--c-ring-text: #010346;
	--g-logo: linear-gradient(180deg, #06919d 0%, #057590 100%);
	--g-brand: linear-gradient(var(--g-dir), #0550e1 0%, #046ef0 50%, #0075e0 100%);
	--g-brand-bright: linear-gradient(var(--g-dir), #025adb 0%, #007ac7 70%, #007fb0 100%);
	--g-gloss: linear-gradient(180deg, rgb(255 255 255 / 0.22) 0%, rgb(255 255 255 / 0) 55%);
	--c-nav-bg: #eaf2fd;
	--c-nav-line: #d6e4fb;
	--c-nav-text: #394c9b;
	--c-nav-active: #0e2db2;
	--c-nav-pill: transparent;
	--c-focus: #0052ec;
	--shadow-1: 0 2px 6px rgb(30 130 216 / 0.08);
	--shadow-2:
		inset 0 1px 0 var(--c-rim-inner), 0 10px 24px -8px rgb(30 130 216 / 0.28),
		0 2px 6px rgb(30 130 216 / 0.08);
	--shadow-btn: 0 8px 18px -6px rgb(2 90 219 / 0.55);
	--shadow-nav: 0 -8px 24px rgb(30 130 216 / 0.08);
	--r-md: 16px;
	--t-hero: 700 1.5rem/1.3 var(--font);
	--t-section: 700 0.8125rem/1.4 var(--font);
	--t-subtitle: 400 0.875rem/1.5 var(--font);
}

:root[data-role='teacher'] {
	--c-bg: #e2eff0;
	--g-page:
		radial-gradient(75% 30% at 0% 0%, rgb(180 227 225 / 0.9) 0%, rgb(180 227 225 / 0) 100%),
		linear-gradient(180deg, #dfeeef 0%, #e5eff0 100%);
	--c-surface: #f3f5fc;
	--c-surface-schedule: #f2f4fa;
	--c-surface-alt: #f6f8f9;
	--c-surface-2: #ebf3f4;
	--c-surface-row: #f3f7f9;
	--c-surface-3: #e9edf6;
	--c-tile-video: #dbf5f2;
	--c-chip-active: #d4f2f7;
	--c-chip-divider: #e8f4f8;
	--c-dot-active: #037e8e;
	--c-dot: #769ebc;
	--c-border: var(--c-rim);
	--c-wordmark: #060541;
	--c-text: #060541;
	--c-text-2: #4f5a7e;
	--c-text-3: #64668a;
	--c-figure: #034a55;
	--c-day: #444b78;
	--c-day-active: #0f3554;
	--c-brand: #057774;
	--c-brand-strong: #025e6c;
	--c-brand-soft: #d4f2f7;
	--c-link: #00778b;
	--c-accent: #02a7c0;
	--c-accent-text: #007b94;
	--g-logo: linear-gradient(180deg, #069386 0%, #057590 100%);
	--g-brand:
		radial-gradient(60% 120% at 0% 0%, rgb(6 183 134 / 0.55) 0%, rgb(6 183 134 / 0) 100%),
		linear-gradient(var(--g-dir), #027d79 0%, #008477 45%, #00829a 100%);
	--g-gloss: linear-gradient(180deg, rgb(255 255 255 / 0.18) 0%, rgb(255 255 255 / 0) 55%);
	--c-nav-bg: #ebf5f4;
	--c-nav-line: #d4e9e7;
	--c-nav-text: #404573;
	--c-nav-active: #07585f;
	--c-nav-active-icon: #025e6c;
	--c-nav-pill: #d1eff1;
	--c-focus: #057774;
	--shadow-1: 0 2px 6px rgb(33 136 149 / 0.06);
	--shadow-2:
		inset 0 1px 0 var(--c-rim-inner), 0 10px 24px -10px rgb(33 136 149 / 0.3),
		0 2px 6px rgb(33 136 149 / 0.06);
	--shadow-btn: 0 8px 18px -6px rgb(15 121 134 / 0.5);
	--shadow-nav: 0 -8px 24px rgb(33 136 149 / 0.08);
	--r-md: 14px;
	--t-hero: 700 1.625rem/1.3 var(--font);
	--t-section: 700 0.875rem/1.4 var(--font);
	--t-subtitle: 400 0.8125rem/1.5 var(--font);
}

:root[data-role='admin'] {
	--c-bg: #e5dff5;
	--g-page:
		radial-gradient(70% 30% at 0% 4%, rgb(197 185 248 / 0.9) 0%, rgb(197 185 248 / 0) 100%),
		radial-gradient(45% 16% at 45% 14%, rgb(242 226 224 / 0.9) 0%, rgb(242 226 224 / 0) 100%),
		radial-gradient(110% 45% at 50% 100%, rgb(250 230 220 / 1) 0%, rgb(250 230 220 / 0) 100%),
		linear-gradient(180deg, #e2dcf5 0%, #ebe4f5 55%, #f5e7e7 100%);
	--c-surface: #f3f0fd;
	--g-revenue-card: linear-gradient(180deg, #ebe6fc 0%, #f8eeea 100%);
	--g-chart-card: linear-gradient(180deg, #f3f1fa 0%, #f5eeef 100%);
	--c-surface-2: #f8ebed;
	--c-surface-row: #f8eef1;
	--c-surface-3: #f9e8d4;
	--c-field: #f5f2f8;
	--c-border: var(--c-rim);
	--c-wordmark: #251f6a;
	--c-text: #251f6a;
	--c-text-2: #58538d;
	--c-text-3: #706683;
	--c-kpi-label: #211e6a;
	--c-figure: #0b0659;
	--g-figure-revenue: linear-gradient(var(--g-dir), #1c164f 0%, #a46624 100%);
	--c-growth: #00797a;
	--c-axis: #302a6a;
	--c-legend: #443f79;
	--c-row-title: #2a2956;
	--c-amount: #3b12c7;
	--c-link: #3816cb;
	--c-link-chevron: #d0810e;
	--c-brand: #5530da;
	--c-brand-strong: #3816cb;
	--c-brand-soft: #ede7fc;
	--c-accent: #fbb515;
	--c-accent-text: #9f5e00;
	--c-accent-2: #13a3cb;
	--c-chart-1: #754ce3;
	--c-chart-2: #fbba28;
	--g-logo: linear-gradient(180deg, #966c26 0%, #311f9a 100%);
	--c-nav-bg: #f6edef;
	--c-nav-line: #ecdfe6;
	--c-nav-text: #413971;
	--c-nav-active: #a84b00;
	--c-nav-active-icon: #c47300;
	--c-nav-pill: #fde7d1;
	--c-focus: #5530da;
	--shadow-1: 0 2px 6px rgb(107 85 197 / 0.06);
	--shadow-2:
		inset 0 1px 0 var(--c-rim-inner), 0 10px 24px -10px rgb(107 85 197 / 0.28),
		0 2px 6px rgb(107 85 197 / 0.06);
	--shadow-2-warm:
		inset 0 1px 0 var(--c-rim-inner), 0 10px 24px -10px rgb(148 65 118 / 0.18),
		0 2px 6px rgb(148 65 118 / 0.05);
	--shadow-nav: 0 -8px 24px rgb(107 85 197 / 0.08);
	--r-md: 12px;
	--t-hero: 700 1.625rem/1.3 var(--font);
	--t-section: 700 0.9375rem/1.4 var(--font);
	--t-subtitle: 400 0.8125rem/1.5 var(--font);
}
```

Notes on the block:

- **Gradient direction.** `linear-gradient(var(--g-dir), A, B)` with `--g-dir: 90deg` puts A on the
  physical left and B on the physical right, as drawn in the RTL reference. A is the deep blue of
  a button, or the navy of the revenue figure. B is the bright or warm end, which sits at
  inline-start. In LTR, `--g-dir: 270deg` mirrors this, so the bright or warm end stays at
  inline-start in both languages (§3.10).
- **`--c-nav-line`, teacher and admin** (`#d4e9e7`, `#ecdfe6`): E. They are interpolated
  between the tab bar and its rim; they were not sampled.
- **Logo tiles.** The student and teacher tiles are both teal in the reference. Their
  gradients differ slightly: teacher top `#069386`, student top `#06919d`.


---

## 3.3 Typography

### 3.3.1 Typeface

**Decision: keep IBM Plex Sans Arabic** (E). It is already bundled offline through
`@fontsource/ibm-plex-sans-arabic`, with weights 400, 500, 600 and 700 imported in
`src/app.css`.

Evidence from a side-by-side render: IBM Plex at weights 700 and 400 was rendered at the same
ink height as reference crops of «مرحبًا أمين», «لوحة الأستاذ», «لنواصل رحلتك نحو التميز», «75%»,
«240» and «98,750 د.ج».

- **What matches.** For most strings the width/height proportions agree within about 5%: the em
  size estimated from ink height and from ink width agree. Heading weight matches at 700.
  Latin digits are very close in width and stroke.
- **What differs.** The reference letterforms are more geometric. They have rounder bowls
  (ح، م، ة), softer, flatter terminals and slightly more open counters. The reference typeface
  cannot be identified from a raster image.
- **Not compared: Cairo and Tajawal.** Neither is installed, and downloading a font needs the
  owner's approval. This spec therefore does not claim either one matches better. If the owner
  wants a closer match, §7 Q1 describes the test. Changing the family needs a `DECISIONS.md`
  entry because DESIGN_SYSTEM §2 names Plex.

Rules (I):

- `font-family: var(--font)` everywhere. The family is unchanged.
- **No letter-spacing on Arabic**, ever. Tracking breaks Arabic joins.
- Headings **700**. Labels and badges **500–600**. Body and subtitles **400** (use 500 if Plex
  400 looks lighter than the reference on device).
- Plex has no weight above 700. Never use `font-weight: 800/900`: the browser would synthesise
  a faux bold.

### 3.3.2 Type scale (measured → specified)

Measured sizes are CSS px under the scale assumption in §0.4, so all are E. The table reads top
to bottom from largest to smallest.

| Token (new unless noted) | Value | Measured | Used for |
|---|---|---|---|
| `--t-hero`, teacher and admin | `700 1.625rem/1.3` (26 px) | 26.6 «لوحة الأستاذ», 26.5 «لوحة المدير» | Page title |
| `--t-hero`, student | `700 1.5rem/1.3` (24 px) | 24.2 «مرحبًا أمين» | Greeting |
| `--t-figure-xl` | `700 1.5625rem/1.1` (25 px) | 25.1 «240» | Teacher stat numbers |
| `--t-wordmark` | `700 1.3125rem/1` (21 px) | 21.1 «تعلّم» | Header wordmark |
| `--t-figure-l` | `700 1.3125rem/1.15` (21 px) | 20.8 «1,250»; 18.5 «98,750 د.ج» | Admin KPI values. The revenue figure reads smaller only because «ج» changes the ink-box ratio: its ink height (26 image px) equals the other KPIs' (25). One size for all four. |
| `--t-figure-m` | `700 1.25rem/1` (20 px) | 19.5 «75%» | Ring percentage |
| `--t-card-title` | `700 1.0625rem/1.35` (17 px) | 17.1 «متابعة التعلم»; 18.0 «الرياضيات: المعادلات» | Hero, lesson and subject card titles |
| `--t-button` | `700 0.9375rem/1.2` (15 px) | 15.5 «إنشاء درس» | Pill buttons |
| `--t-row-title` | `700 0.9375rem/1.4` (15 px) | 14.7 «حل التمرين رقم 7» | List row titles (corrections, homework, upcoming lesson, payment name) |
| `--t-section`, admin | `700 0.9375rem/1.4` (15 px) | 15.2 «إحصائيات المنصة» | Section and card headers |
| `--t-section`, teacher | `700 0.875rem/1.4` (14 px) | 13.7 «جدولك الأسبوعي» | Section and card headers |
| `--t-section`, student | `700 0.8125rem/1.4` (13 px) | 12.7 «موادك الدراسية» | Section headers |
| `--t-subtitle`, student | `400 0.875rem/1.5` (14 px) | 13.7 | Page subtitle |
| `--t-subtitle`, teacher and admin | `400 0.8125rem/1.5` (13 px) | 12.5 | Page subtitle |
| `--t-label` | `700 0.8125rem/1.3` (13 px) | 12.7 «الطلاب»; 12.9 «درس مباشر قادم»; 12.6 «2,500 د.ج» | Teacher stat labels, live-card heading, amounts |
| `--t-growth` | `600 0.8125rem/1.2` (13 px) | 12.9 «+12%» | Growth chip |
| `--t-kpi-label` | `700 0.75rem/1.3` (12 px) | 10.7 «الاشتراكات النشطة» | Admin KPI labels. **I:** raised from ≈ 11 px to 12 px, the smallest step of the existing scale. |
| `--t-meta` | `500 0.75rem/1.5` (12 px) | 11.0 card subtitle; 11.6 time; 10.3 row meta | Card subtitles, times, row meta. **I:** raised to 12 px. |
| `--t-caption` (existing) | `500 0.75rem/1.4` (12 px) | 10.8 tab label | Tab labels, badges, day-chip dates. **I:** 12 px is what the app already uses for tab labels. |
| `--t-axis` | `500 0.6875rem/1.2` (11 px) | 9.8 «15k», «1/12» | Chart axis labels. **I:** raised from ≈ 10 px. |

Why sub-12 px text is raised (I): Arabic dots and diacritics lose legibility below 12 px on
mid-range Android screens, and they are unreadable at 10-foot distance on TV.

The rise is within the ±10% scale uncertainty for a 430 px-wide phone. It is a deliberate
deviation of 1–2 px from the 390 px reading. The existing `--t-*` tokens stay for every screen
the references do not show.

### 3.3.3 Numerals, numbers, dates

- **Digits:** Latin `0–9` everywhere, as drawn (M), which matches the existing rule.
- **Tabular figures:** `font-variant-numeric: tabular-nums` on KPI values, stat numbers, the
  ring percentage, amounts, times in lists and chart axes.
- **Percent and sign:** drawn as «75%», «+12%», «↑ +12%». The growth chip is an LTR run (arrow,
  plus sign, number, %). Wrap it in `<bdi dir="ltr">` so it never reorders inside RTL.
- **Thousands separator: conflict.**
  - Reference: comma, «1,250», «12,500», «98,750» (M).
  - Code today: `fmtNumber` uses `ar-DZ-u-nu-latn`, which prints «98.750» in Arabic. French
    prints «98 750».
  - DESIGN_SYSTEM §10 documents «1 500 دج».
  - Owner decides (§7 Q4). If the reference wins, Arabic formatting switches to a comma
    grouping, e.g. `Intl.NumberFormat('en-US')` digits inside the Arabic string, through
    `fmtNumber`, never ad hoc.
- **Currency: conflict.** Reference «د.ج» (M) vs `t('common.dzd')` = «دج» today. The amount
  comes first and the currency after, as drawn: «2,500 د.ج». Route any change through
  `fmtMoney`.
- **Dates and times:** «اليوم - 12:59», «اليوم - 15:30» (24 h); «2 ديسمبر» (day, month name);
  chart ticks «1/12 … 30/12» (d/M); relative «منذ ساعتين», «قبل 3 أيام». Use the existing
  `fmtTime`, `fmtDate` and `fmtRelative` helpers.

### 3.3.4 Text colour roles

| Role in text | Student | Teacher | Admin |
|---|---|---|---|
| Hero / page title | `#232a7b` | `#060541` | `#251f6a` |
| Wordmark | `#050645` | `#060541` | `#251f6a` |
| Card, section and row titles | `--c-ink` `#04052e` | `--c-ink` | `--c-ink`; payment name `#2a2956` |
| Subtitle | `#3f4c8c` | `#4f5a7e` | `#58538d` |
| Meta | `#4d5c92` | `#64668a` | `#706683` (I) |
| Figures | ring `#010346` | `#034a55` | `#0b0659`; revenue gradient |
| Links | `#0052ec` | `#00778b` | `#3816cb` |

---

## 3.4 Spacing and layout

All values are E: image px ÷ 1.39. Every spacing maps onto the existing scale
`--s-1…--s-18` (4, 8, 12, 16, 20, 24, 32, 40, 56, 72), so **no new spacing tokens are needed**.

### 3.4.1 Screen frame (phones, < 768 px)

| Item | Measured | Spec |
|---|---|---|
| Page inline padding | 16 image px → 11.5 | **12 px** (`--page-pad` on phones; today 16 for students, 14 for teacher and admin) |
| Header top padding (below safe area / status bar) | 22 image px → 16 | `--s-4` 16 px |
| Header row height | logo tile 32, icon hit areas 44 | 44 px row; logo tile 32 px centred |
| Header → hero title | 20 | `--s-5` 20 px |
| Hero title → subtitle | 4–6 | `--s-1` 4 px |
| Subtitle → first card | 17–19 | `--s-5` 20 px |
| Card → card (vertical) | 16 image px → 11.5 | `--s-3` 12 px |
| Card → next section header | 15–16 | `--s-4` 16 px |
| Section header → its content | 7–16 (inconsistent in the image) | `--s-3` 12 px |
| Grid gutters (2-col subjects, 3-col stats, 2 × 2 KPIs) | 15–16 image px → 11–11.5 | `--s-3` 12 px |
| Large card padding (progress, live, schedule, chart) | 11–19 | `--s-4` 16 px inline, `--s-3` 12 px block |
| Small card padding (stat, KPI, subject, row) | 9–12 | `--s-3` 12 px |
| Icon ↔ text gap in headers and rows | 7–10 | `--s-2` 8 px |
| Tab bar height | 79 image px → 57 | **56 px** + `env(safe-area-inset-bottom)` (`--tabbar-h`; today 64) |
| Content bottom padding | — | `calc(var(--tabbar-h) + env(safe-area-inset-bottom) + var(--s-4))` so the last card clears the docked bar (I) |

### 3.4.2 Vertical rhythm, as drawn

Positions are CSS px from the top of the app content, i.e. below the status bar. The
reference panel is 650 CSS px tall and shorter than a real phone, so content scrolls under
the tab bar.

| Student | Top–bottom | Teacher | Top–bottom | Admin | Top–bottom |
|---|---|---|---|---|---|
| Header | 16–46 | Header | 16–46 | Header | 16–46 |
| Greeting (ink) | 68–96 | Title (ink) | 68–96 | Title (ink) | 68–96 |
| Subtitle (ink) | 102–114 | Subtitle (ink) | 102–117 | Subtitle (ink) | 102–115 |
| Progress card | 132–247 (h 115) | Stat cards | 134–224 (h 90) | KPI row 1 | 134–221 (h 87) |
| Live card | 259–376 (h 117) | Schedule card | 242–390 (h 148) | KPI row 2 | 232–319 (h 87) |
| «موادك الدراسية» | 392–403 | Correction card | 402–516 (h 114) | Chart card | 332–509 (h 177) |
| Subject cards | 419–514 (h 95) | «الدروس القادمة» section | 521– | Payments section | 521– |
| «الواجبات القادمة» | 529–540 | Row card | 550–(hidden) | Payment row | 556–591 |
| Homework row | 547–(hidden) | — | — | — | — |
| Tab bar | 593–650 (h 57) | Tab bar | 593–650 | Tab bar | 593–650 |

### 3.4.3 Grids

- **Student subjects:** `grid-template-columns: repeat(2, 1fr)`, gap 12. The two cards measure
  173 and 183 CSS px wide. The difference is noise in the image, so treat them as equal.
- **Teacher stats:** `repeat(3, 1fr)`, gap 12; each card ≈ 110–119 × 90.
- **Admin KPIs:** `repeat(2, 1fr)`, two rows, gap 12; each card ≈ 175–178 × 87.
- **Day chips:** 5 equal columns inside the schedule card, separated by 1 px hairlines.
- **Tab bar:** 5 equal columns.

---

## 3.5 Radius

| Element | Measured (circle fit / diagonal) | Spec | Existing token today |
|---|---|---|---|
| Student cards (progress, live, subject, row) | 15.1 / 13.5; 16.2 / 13.5; 15.8 / 11.1 | **16 px** → `--r-md` | 18 |
| Teacher cards (stat, schedule, correction) | 13.7–14.0 / 11.1–14.1 | **14 px** → `--r-md` | 16 |
| Admin cards (KPI, chart, payments) | 10.8 / 11.7–14.1 | **12 px** → `--r-md` | 10 |
| Inner icon tiles (document, video, wallet), day chips, active-tab pill, dropdown | ≈ 8–12 (visual) | **10 px** → `--r-sm` (today 8) | 8 |
| Logo tile (32 px) | 8.3 / 6.1–6.8 | **8 px** | — |
| Pill buttons, badges, growth chip, live badge | fully rounded | `--r-full` | 999px |
| Chevron circle (subject cards), icon-button hover | circle | `50%` | — |
| Phone frame of the mock (≈ 20 CSS px) | — | Not an app token. Device corners come from the hardware. | — |

The roundness steps down from student (16) to teacher (14) to admin (12). The existing system
has the same intent: 18 / 16 / 10. `--r-lg` for sheets and dialogs is not shown in the
references and stays as it is.

---

## 3.6 Shadow and lighting

### 3.6.1 Light model, read from the images

Light comes from above. Every card has three layers:

1. A white **rim**: a 1 px border at `rgb(255 255 255 / .72)`.
2. An **inner top highlight**: `inset 0 1px 0 rgb(255 255 255 / .8)`.
3. A **soft drop shadow** that takes the hue of the role colour, never grey or black.

Each shadow profile was read from the background just below a card edge:

| Surface | Darkest pixel below edge vs page | Shadow hue solved | Fade distance |
|---|---|---|---|
| Student card | `#bfd9f9` vs `#d7e6fe`, ≈ 13% | `rgb(30 130 216)` | ≈ 12 CSS px |
| Teacher stat card | `#cae0e6` vs `#e1ecf1`, ≈ 12% | `rgb(33 136 149)` | ≈ 13 CSS px |
| Admin KPI card | `#d2c8f3` vs `#dbd2f7`, ≈ 8% | `rgb(107 85 197)` | ≈ 12 CSS px |
| Admin chart card (warm area) | `#f2dee4` vs `#f8e8eb`, ≈ 6% | `rgb(148 65 118)` | ≈ 12 CSS px |
| Student primary button | `#a4cdf9` vs `#c3e6fe`, ≈ 20% | `rgb(40 105 229)` | ≈ 12 CSS px |
| Teacher «إنشاء درس» button | `#c4dfe1` vs `#e4f1f1`, ≈ 15% | `rgb(15 121 134)` | ≈ 12 CSS px |

### 3.6.2 Shadow tokens (E; blur and spread are fitted, not measured)

```css
/* card (= --shadow-2 per role) */
--shadow-2-student: inset 0 1px 0 rgb(255 255 255 / 0.8), 0 10px 24px -8px rgb(30 130 216 / 0.28), 0 2px 6px rgb(30 130 216 / 0.08);
--shadow-2-teacher: inset 0 1px 0 rgb(255 255 255 / 0.8), 0 10px 24px -10px rgb(33 136 149 / 0.3), 0 2px 6px rgb(33 136 149 / 0.06);
--shadow-2-admin:   inset 0 1px 0 rgb(255 255 255 / 0.8), 0 10px 24px -10px rgb(107 85 197 / 0.28), 0 2px 6px rgb(107 85 197 / 0.06);
--shadow-2-admin-warm: inset 0 1px 0 rgb(255 255 255 / 0.8), 0 10px 24px -10px rgb(148 65 118 / 0.18), 0 2px 6px rgb(148 65 118 / 0.05);
/* small elevation: rows inside cards, chips (= --shadow-1) */
--shadow-1-student: 0 2px 6px rgb(30 130 216 / 0.08);
--shadow-1-teacher: 0 2px 6px rgb(33 136 149 / 0.06);
--shadow-1-admin:   0 2px 6px rgb(107 85 197 / 0.06);
/* coloured glow under gradient pill buttons */
--shadow-btn-student: 0 8px 18px -6px rgb(2 90 219 / 0.55);
--shadow-btn-teacher: 0 8px 18px -6px rgb(15 121 134 / 0.5);
/* tab bar: very soft upward glow plus the 1 px --c-nav-line hairline on top */
--shadow-nav-student: 0 -8px 24px rgb(30 130 216 / 0.08);
--shadow-nav-teacher: 0 -8px 24px rgb(33 136 149 / 0.08);
--shadow-nav-admin:   0 -8px 24px rgb(107 85 197 / 0.08);
```

Usage rules:

- **Cards** use `--shadow-2`. **Rows inside a card** use `--shadow-1` or none: inner rows sit
  flat with only a tint.
- **Admin cards in the lower, warm half** (chart card, payments) use `--shadow-2-admin-warm`.
- **3D illustrations** carry their own baked shadow. Never add a CSS shadow to an image.
- **Badges and chips:** no shadow.
- **Dark theme** keeps the existing `--shadow-1: none` / hairline approach (§3.11.4).

---

## 3.7 Gradients

The hard rule for every gradient: **the light, bright or warm end sits at inline-start**, which
is the physical right in RTL, as drawn. All horizontal gradients use `var(--g-dir)` (90deg in
RTL, 270deg in LTR, §3.2.6). Vertical gradients are not mirrored.

| # | Name | Role | Reference stops (M) | Implementation (I where it differs) | Direction | Use |
|---|---|---|---|---|---|---|
| 1 | Page | Student | `#c0d6fd` → `#cee0fd` → `#dbe9fe` → `#e2edfe`, plus a white 55% radial highlight behind the greeting at the top, inline-start | same | 180° | Screen background (`--g-page`) |
| 2 | Page | Teacher | base `#dfeeef` → `#e5eff0`; teal wave `#b4e3e1` at 90% → 0, top inline-end corner | same | 180° + radial at top-left | Screen background |
| 3 | Page | Admin | base `#e2dcf5` → `#ebe4f5` → `#f5e7e7`; purple wave `#c5b9f8` at 90% → 0 at the top inline-end corner (physical top-left); cream swirl `#f2e2e0` across the top middle; warm glow `#fae6dc` → 0 along the bottom | same | 180° + three radials | Screen background |
| 4 | Hero card | Student | `#deeafd` → `#bce0fd` | same | 180° | Learning-progress card |
| 5 | Primary pill | Student | `#0550e1` → `#046ef0` → `#088af7`, plus white gloss 22% → 0 over the top 55% | end → `#0075e0` (AA) | `--g-dir` | «انضم الآن» and other primary actions |
| 6 | Bright pill | Student | `#025adb` → `#069bea` → `#06c0f4`, plus gloss | `#025adb` → `#007ac7` → `#007fb0` (AA) | `--g-dir` | «متابعة التعلّم» (continue learning) |
| 7 | Primary pill | Teacher | `#027d79` → `#028f81` → `#02a7c0`, plus mint gloss `#06b786` 55% → 0 at the top inline-end corner | `#027d79` → `#008477` → `#00829a` (AA) | `--g-dir` + radial | «+ إنشاء درس» |
| 8 | Logo tile | Student | `#06919d` → `#057590` | same | 180° | 32 px logo tile |
| 9 | Logo tile | Teacher | `#069386` → `#057590` (E bottom) | same | 180° | Logo tile |
| 10 | Logo tile | Admin | `#966c26` (gold) → `#311f9a` (purple) | same | 180° | Logo tile; cap glyph `#af7e23` |
| 11 | Progress ring | Student | arc from 12 o'clock clockwise: `#0c9ce9` → `#0490db` (¼) → `#0479d2` (½) → `#066af1` (end); track `#c6d7fb` | same; stop positions scale with the value | conic, clockwise | Learning ring |
| 12 | Revenue card | Admin | `#ebe6fc` → `#f8eeea` | same | 180° | Revenue KPI card fill |
| 13 | Chart card | Admin | `#f3f1fa` → `#f5eeef` | same | 180° | Chart card fill |
| 14 | Revenue figure | Admin | navy `#1c164f` (physical left) → warm `#a46624` (physical right) | same; warm end passes 3:1 as large text (§3.2.5) | `--g-dir`, `background-clip: text` | «98,750 د.ج» |
| 15 | Chart areas | Admin | series colour at ≈ 30% under the line → 0 at the baseline | `rgb(117 76 227 / .28)` → 0; `rgb(251 186 40 / .30)` → 0 (E alpha) | 180° | Areas under the two chart lines |
| 16 | Sparkline areas | Admin | line colour ≈ 35% → 0 | same pattern per KPI colour (E alpha) | 180° | KPI sparklines |
| 17 | Ring (Ref. 1 student, marketing) | — | violet `#7555fc` → `#7e66fb` | not used in the app (§2) | `--g-dir` | Role pill only |

Gradient text (row 14) needs a fallback. Set `color: var(--c-figure)` and apply the gradient
only inside `@supports (background-clip: text)`.

Forced-colours mode (Windows high contrast) must show plain text:
`@media (forced-colors: active) { background: none; color: CanvasText; }` (I).

### 3.7.1 Ring implementation (I)

`ProgressRing.svelte` is SVG today, and SVG strokes cannot follow a conic gradient.

- **Option A (closest to the reference):** a CSS `conic-gradient` masked into a ring, with stop
  positions computed from the value (`--p`), plus a round end-cap dot.
- **Option B (simpler):** keep the SVG and use a `linearGradient` from the top inline-start
  (`#0c9ce9`) to the bottom inline-end (`#066af1`), with `stroke-linecap="round"`.

Ring sizes:

| Property | Measured | Spec |
|---|---|---|
| Outer diameter | 128 image px → 92 | **92 px** (today 104) |
| Stroke | 12 image px → 8.6 | **9 px** |
| Track | — | `#c6d7fb` |
| Label | — | `--t-figure-m` `#010346`, centred |


---

## 3.8 Component specifications

### Conventions

- Sizes are CSS px at a 390 px-wide phone (E unless tagged).
- Colours refer to the tokens in §3.2.
- "inline-start" is the right side in Arabic.
- Each component names the existing Svelte component it **restyles**, so no parallel component
  is created (§4).
- Hit areas stay ≥ 44 × 44 px (`--touch`) even where the visible shape is smaller (I).

### 3.8.1 App header

| Property | Spec |
|---|---|
| Maps to | Header area of `AppShell.svelte` (phones) and `PageHeader.svelte` |
| Layout | One row, 44 px tall, `padding-block-start: 16px` below the safe area, `padding-inline: var(--page-pad)` |
| Inline-start group | Logo tile, then an 8 px gap, then the wordmark «تعلّم» |
| Logo tile | 32 × 32, radius 8, background `--g-logo` (student and teacher teal, admin gold → purple), 1 px rim `--c-rim`, glyph `GraduationCap` 20 px stroke 2 in `#ffffff`. Admin glyph colour: `#af7e23` (M). |
| Wordmark | `--t-wordmark`, colour `--c-wordmark`, keeps the shadda «تعلّم» |
| Inline-end group | Search icon button, then the bell icon button; 4 px gap. The bell is the outermost (inline-end) element. |
| Icons | Lucide `Search` and `Bell`, 22 px, stroke 2, colour `--c-ink` |
| Count badge | See §3.8.20 |
| Background | Transparent; sits on `--g-page` |
| States | Icon buttons per §3.2.3 |
| Src | M layout and colours; E sizes |

### 3.8.2 Page title block

| Property | Spec |
|---|---|
| Maps to | `PageHeader.svelte` title and subtitle slots |
| Title | `--t-hero`, colour `--c-text`. Student: «مرحبًا أمين 👋»: user's first name, a space, then the emoji at inline-end, rendered by the platform emoji font (varies by OS). Teacher: «لوحة الأستاذ». Admin: «لوحة المدير». |
| Subtitle | `--t-subtitle`, colour `--c-text-2`, `margin-block-start: 4px`. Student «لنواصل رحلتك نحو التميز». Teacher «أذرس، تابع، وحقق أهدافك» as printed; probably «درّس، تابع، وحقق أهدافك» (§7). Admin «إدارة شاملة لمنصتك التعليمية». |
| Spacing | 20 px below the header; 20 px to the first card |
| Alignment | `text-align: start` |

### 3.8.3 Icon button

| Property | Spec |
|---|---|
| Maps to | `ui/IconButton.svelte` |
| Size | 44 × 44 hit; no resting background |
| Icon | 22 px, stroke 2 (DESIGN_SYSTEM says 1.75; the reference strokes read ≈ 2 px, E), colour `--c-ink` |
| Hover / press | 36 px circle of brand at 10% / 16%; press `scale(0.92)` on the icon |
| Focus | Existing global ring (3 px `--c-focus`, 2 px offset) with `border-radius: 50%` |

### 3.8.4 Learning-progress hero card (student)

| Property | Spec |
|---|---|
| Maps to | `ui/Card.svelte` + `ui/ProgressRing.svelte` + `ui/Button.svelte` on `src/routes/home/+page.svelte` (existing `home.progressTitle` block) |
| Size | Full content width (366 at 390), min-height 115 |
| Background | `--g-hero-card` (`#deeafd` → `#bce0fd`, 180°) |
| Border / radius / shadow | 1 px `--c-rim`; `--r-md` 16; `--shadow-2` |
| Zones, inline-start → inline-end | **1. Illustration** (≈ 80 px wide; the 3D books + cap may overflow the card's inline-start edge by ≈ 4 px and the top by ≈ 8 px; `overflow: visible`). **2. Text block** (start-aligned). **3. Divider**: 1 px × 86 px, `rgb(255 255 255 / .6)`, vertically centred. **4. Ring zone** (≈ 130 px): ring 92 / 9 centred (§3.7.1). |
| Text block | Title «متابعة التعلم» `--t-card-title` `--c-ink`. Subtitle «لقد أكملت 75% من دروسك» `--t-meta` `--c-text-3`, 4 px below. Button 12 px below. |
| Button | Bright pill (§3.8.17), label «متابعة التعلّم», width hugs content (≈ 122). As drawn: a solid white chevron at inline-start and a 45% white chevron at inline-end, **both pointing physically right** (§3.10, §7). |
| Padding | 12 block, 16 inline |
| Data | Existing progress value; ring label = rounded percent |
| States | Whole card not clickable (only the button). Loading: `Skeleton` ring + 2 lines. |

### 3.8.5 Upcoming live-lesson card (student)

| Property | Spec |
|---|---|
| Maps to | `ui/Card.svelte` + `ui/Badge.svelte` + `ui/Button.svelte`; data from the existing live-session list (`LiveCircles` source) |
| Size | Full width, min-height 117 |
| Background | `--c-surface` `#f0f3fe`; rim; `--r-md`; `--shadow-2` |
| Row 1 | Inline-start: `Radio` 20 px `--c-brand`, 8 px gap, «درس مباشر قادم» (`--t-label`, `--c-ink`). Inline-end: live badge «● مباشر» (§3.8.18). |
| Rows 2–3 | Inline-start: the 3D calendar illustration, 44 × 46 px, spanning both rows. Next to it: lesson title «الرياضيات: المعادلات» (`--t-card-title`, `--c-ink`), then 8 px below, `Clock` 16 px + «اليوم - 12:59» (`--t-meta` at weight 600, `--c-text-time`). |
| Action | Inline-end of row 3: primary pill (§3.8.17) «انضم الآن» with a filled play triangle 14 px at inline-start of the label, pointing physically right. Media icons never mirror. Width ≈ 121. |
| Padding | 12 block, 16 inline; 12 px between rows |
| States | Before start: the button reads «تذكيري» or is disabled (owner copy). Live: badge pulses. Ended: card hidden. |

### 3.8.6 Section header

| Property | Spec |
|---|---|
| Maps to | New small markup pattern (heading + optional link). It can live in `PageHeader.svelte` as a `level="section"` variant, so no new component is needed. |
| Layout | Inline-start: icon 20 px `--c-brand`, 8 px gap, title (`--t-section`, `--c-ink`, heading `h2`). Inline-end (optional): link «عرض الكل». |
| Link | `--t-label` at weight 600, colour `--c-link`, chevron 14 px after the text, pointing physically right (teacher `#056abe`, admin `#d0810e`, M). 44 px hit area via the existing `.touch` class. |
| Spacing | `margin-block: 16px 12px` when standalone; inside a container card it is the card's first row, with 12 px below it |
| Instances | Student «موادك الدراسية» (`BookOpen`), «الواجبات القادمة» (`ClipboardCheck`). Teacher «جدولك الأسبوعي» (`CalendarDays`), «قائمة التصحيح» (`PenLine`), «الدروس القادمة» (`Radio`). Admin «إحصائيات المنصة» (`ChartColumn`), «المدفوعات المعلقة» (`Clock`, gold `#ad6b08`). |

### 3.8.7 Subject card (student)

| Property | Spec |
|---|---|
| Maps to | `SubjectCard.svelte` |
| Grid | 2 columns, gap 12; card ≈ 177 × 95 |
| Background | Subject tint: math `--c-tile-math` `#e9f1fd`, physics `--c-tile-physics` `#e8f7fc` (M). Other subjects: the subject colour at 8% over white (E, keeps the family). |
| Border / radius / shadow | rim; `--r-md` 16; `--shadow-2` |
| Content | A start-aligned stack: subject glyph (32 px, subject colour: math `#056efa`, physics `#03a2ba`), centred over the title; 8 px gap; title (`--t-card-title`, `--c-ink`); 2 px gap; meta «5 دروس جديدة» (`--t-meta`, `--c-text-3`). |
| Chevron | Inline-end, vertically centred on title + meta: a 30 px circle `--c-chevron-bg` holding a 16 px chevron `--c-brand-strong`, pointing physically right (§7). |
| Padding | 12 |
| States | Whole card is a link: hover lifts, press scales, focus ring per §3.2.3 |

### 3.8.8 List row (generic)

One pattern for homework, corrections, upcoming lessons and payments.

| Property | Spec |
|---|---|
| Maps to | `ui/ListRow.svelte` |
| Height | ≥ 56 (existing minimum); measured rows 50–60 |
| Leading tile | 32 × 32, `--r-sm` 10, background `--c-surface-3` (student `#dfebfd`, teacher `#e9edf6`, admin wallet `#f9e8d4`), icon 18 px. Homework `FileText` `--c-brand`; correction `FileText` `#1c2a5f`; upcoming lesson `Video` `#049790` on `#dbf5f2` at 36 px; payment `Wallet` `--c-brand-strong`. |
| Text | Title `--t-row-title` `--c-ink` (admin name `#2a2956`). Meta `--t-meta` `--c-text-3`; parts joined with « • », e.g. «رياضيات • من طرف: أحمد علي». |
| Trailing (inline-end) | One of: badge (§3.8.18), amount (`--t-label` `--c-amount`, tabular), time, chevron |
| Gaps | 12 tile ↔ text; 2 title ↔ meta |
| As a standalone row card | Background `--c-surface-2` / `--c-surface-row`, rim, `--r-md`, `--shadow-1`, padding 10 / 12 |
| Inside a list card | No own background; 1 px `--c-divider` between rows; padding-block 10 |
| States | Link rows: hover tint `--c-brand-soft` at 50%, press, focus ring |

### 3.8.9 Teacher stat card

| Property | Spec |
|---|---|
| Maps to | `ui/StatTile.svelte` (restyle; `tone` stays for other uses) |
| Grid | 3 columns, gap 12; ≈ 113 × 90 |
| Background | `--c-surface` `#f3f5fc`; rim; `--r-md` 14; `--shadow-2` |
| Content (centred column) | Icon 22 px `--c-brand`, solid style where available. Label (`--t-label`, `--c-ink`) 6 px below. Number (`--t-figure-xl`, `--c-figure`, tabular) 4 px below. |
| Items (inline-start → inline-end) | «بانتظار التصحيح» 12 (`FileCheck`) · «الواجبات» 8 (`BadgeCheck`) · «الطلاب» 240 (`Users`) |
| Padding | 12 |
| States | Each card links to its list: queue, homework, students. Hover, press, focus per §3.2.3. |

### 3.8.10 Admin KPI card (with sparkline)

| Property | Spec |
|---|---|
| Maps to | `ui/StatTile.svelte` (new `variant="kpi"` with an optional `series` prop) + a new `Sparkline.svelte` (inline SVG, no dependency) |
| Grid | 2 × 2, gap 12; ≈ 177 × 87 |
| Background | `--c-surface` `#f3f0fd`; revenue card `--g-revenue-card`; rim; `--r-md` 12; `--shadow-2` (revenue card `--shadow-2-admin-warm`); `overflow: hidden` so the sparkline area is clipped by the radius |
| Row 1 | Inline-start: icon 20 px plus label (`--t-kpi-label`, `--c-kpi-label`), 8 px gap. Icons (M): subscriptions `CreditCard` `#5530da`; revenue `Coins` `#fba81c`; students `Users` `#592de8`; teachers `GraduationCap` `#048db4` inside a 28 px circle `#dcecf8` (E). |
| Row 2 | Value `--t-figure-l` `--c-figure`, tabular. Revenue uses gradient text `--g-figure-revenue` with fallback colour `--c-figure`. |
| Row 3 | Inline-end: growth «↑ +12%» (`--t-growth`, `--c-growth`, LTR isolate). Inline-start half: sparkline. |
| Sparkline | ≈ 95 × 30 px, bleeding to the card's inline-start and bottom edges; 2 px stroke in the KPI colour (subs and students `#784deb`, revenue `#fcb720`, teachers `#31acd2`); area per §3.7 #16; smooth curve; time runs left → right (physical), rising toward the right as drawn |
| Padding | 12 (sparkline excluded) |
| Values shown | «الاشتراكات النشطة» 1,250 (+12%) · «الإيرادات الشهرية» 98,750 د.ج (+18%) · «الطلاب» 12,500 (+10%) · «المعلمين» 850 (+8%) |
| Grid order (RTL) | Row 1: subscriptions (inline-start), revenue. Row 2: students (inline-start), teachers. |

### 3.8.11 Weekly schedule card (teacher)

| Property | Spec |
|---|---|
| Maps to | `ui/Card.svelte` + new `WeekStrip` markup (buttons in a `role="tablist"` or radio group) + `ui/Button.svelte`; data from the teacher live schedule (`live.schedule`) |
| Size | Full width; ≈ 362 × 148 |
| Background | `--c-surface-schedule` `#f2f4fa`; rim; `--r-md` 14; `--shadow-2` |
| Header | Section header pattern: `CalendarDays` + «جدولك الأسبوعي» |
| Day strip | 5 equal columns, ≈ 52 px tall. Each column holds: day name (`600 0.8125rem/1.3`, `--c-day`); date «2 ديسمبر» (`--t-caption`, `--c-day`); dot 6 px `--c-dot`. 1 px vertical hairlines `--c-chip-divider` between columns. |
| Active day | Column background `--c-chip-active`, `--r-sm` 10, text `--c-day-active`, dot `--c-dot-active`. It is the inline-start column in the reference: «السبت 2 ديسمبر». |
| Content rule (E/I) | The strip shows 5 consecutive days starting today, which is selected. The reference starts on Saturday only because it is a mock. Selecting a day filters the lessons below. |
| Button | Full-width teacher primary pill «+ إنشاء درس» (§3.8.17), 12 px below the strip; plus icon 18 px at inline-start of the label |
| Padding | 12 |
| States | Day columns: hover tint, focus ring, `aria-selected` |

### 3.8.12 Correction list card (teacher)

| Property | Spec |
|---|---|
| Maps to | `ui/Card.svelte` + `ui/ListRow.svelte` (existing grading queue `teacher.queue`) |
| Background | `--c-surface-alt` `#f6f8f9`; rim; `--r-md` 14; `--shadow-2` |
| Header | `PenLine` + «قائمة التصحيح» and the link «عرض الكل» |
| Rows | Generic row inside a list card. Examples: «حل التمرين رقم 7» / «رياضيات • من طرف: أحمد علي» / badge «عاجل»; «تمرين الدالة» / «رياضيات • من طرف: سارة محمد» / badge «جديد». |
| Max rows on the dashboard | 2–3 (E); «عرض الكل» opens `/teacher/grading` |

### 3.8.13 Section container with a row (teacher upcoming lessons, admin pending payments)

| Property | Spec |
|---|---|
| Container | Background `--c-surface-2` (teacher `#ebf3f4`, admin `#f8ebed`); rim; `--r-md`; `--shadow-2` (admin warm variant); padding 12 |
| Header | Section header pattern inside the container |
| Rows | Standalone row cards (§3.8.8) on `--c-surface-row` (teacher `#f3f7f9`, admin `#f8eef1`), 8 px apart |
| Teacher example | `Video` tile, «شرح المتتاليات», «اليوم - 15:30», live badge «● مباشر» |
| Admin example | `Wallet` tile, «أحمد بن علي», «منذ ساعتين», amount «2,500 د.ج». The link «عرض الكل» opens `/admin/payments`. |

### 3.8.14 Platform chart card (admin)

| Property | Spec |
|---|---|
| Maps to | `ui/Card.svelte` + new `LineChart.svelte` (inline SVG, no chart library: the project has none and needs none) + `ui/Select.svelte` |
| Size | Full width; ≈ 365 × 177 |
| Background | `--g-chart-card`; rim; `--r-md` 12; `--shadow-2-admin-warm` |
| Header | Inline-start: `ChartColumn` 20 `#5436b6` + «إحصائيات المنصة». Inline-end: period select «آخر 30 يوماً». |
| Period select | ≈ 26 px high, padding-inline 10, `--r-sm`, background `--c-field` `#f5f2f8`, 1 px `rgb(84 54 182 / .12)` (E), text `--t-caption` `--c-text-2`, `ChevronDown` 14 at inline-end; 44 px hit area |
| Legend | Centred row under the header: «● الاشتراكات», then «● الإيرادات» in RTL order. 8 px dots in the series colours; text `--t-caption` `--c-legend`; 16 px between items. |
| Plot | ≈ 115 px tall. Y labels on the **physical left** (0, 5k, 10k, 15k), `--t-axis` `--c-axis`. X labels at the bottom «1/12 · 8/12 · 15/12 · 22/12 · 30/12». Gridlines: none visible; if needed, 1 px `rgb(48 42 106 / .06)`. |
| Series | 1: «الاشتراكات» `--c-chart-1` `#754ce3`. 2: «الإيرادات» `--c-chart-2` `#fbba28`. Stroke 2.5 px, round joins and caps, monotone cubic smoothing, areas per §3.7 #15. Series 1 sits above series 2. |
| Interaction (I) | Pointer, touch and D-pad: a vertical guide line plus a white tooltip pill (`--shadow-1`, `--t-caption`) showing both values and the date. Keyboard: arrow keys move the point. Provide an accessible data table (visually hidden) as the chart's text alternative. |
| Data note | The two series have different units: a count and DZD. The reference uses one axis («15k»). See §7 Q7. |

### 3.8.15 Teacher class-statistics chart (Reference 1, for the statistics page)

A teal line chart:

- Line `#0d8f85`, 2.5 px, with 6 px white-filled point markers ringed in teal.
- Area at 20% → 0.
- Tooltip pill «+24% ↑», text `#08715c`.
- Period select «هذا الشهر ⌄».
- Under the chart, a 2 × 2 grid of mini stats on white tiles: «850 مشترك جديد», «12.5K مشاهدة», «4.8 التقييم», «35 دروس». Each has a coloured icon at inline-end and the number at inline-start.
- A success card «أداء مميز!» / «أنت في الصدارة هذا الشهر», mint gradient `#a0e5c7` → `#90e2bf`, with a 3D trophy.

Applies to `/teacher/stats` (E: Reference 1 scale).

### 3.8.16 Quick-access tile (Reference 1; secondary screens only)

- 2 × 2 grid, gap 12.
- Tile background white at 85% (or the theme tile colour `#ece3fd` / `#f3f3fc` / `#fef4f8`), radius 16, `--shadow-1`.
- Icon 28–32 px, each tile with its own colour, as drawn: red camera, blue play, blue grid, blue check.
- Label `--t-label` `--c-ink`, centred below; padding 16.

Not used on the three dashboards (Reference 2 has none). Candidate screens: student «المزيد», admin management hub.

### 3.8.17 Buttons

| Variant | Visual height / hit | Fill | Label | Icon | Shadow | Radius | Used for |
|---|---|---|---|---|---|---|---|
| Primary pill | 32 / ≥ 44 (I) | `--g-brand` + `--g-gloss` | `--t-button` `--c-on-brand` | 16–18 px at inline-start, 8 px gap | `--shadow-btn` | `--r-full` | «انضم الآن», «إنشاء درس» |
| Bright pill (student) | 32 / ≥ 44 | `--g-brand-bright` + gloss | same | chevrons as drawn | `--shadow-btn` | full | «متابعة التعلّم» |
| Full-width pill | 32 / ≥ 44 | role primary | same | plus icon | `--shadow-btn` | full | «+ إنشاء درس» |
| Text link | text / ≥ 44 | none | `--t-label` 600 `--c-link` | chevron 14 after the text | none | — | «عرض الكل» |
| Secondary, ghost, danger, tinted | — | Not in the references. Keep the existing `Button.svelte` variants and recolour them with role tokens. Adopt the pill radius for consistency (E). | | | | | Forms, dialogs |

- **Mapping.** `Button.svelte` sizes today are sm 36 / md 44 / lg 52. The reference pill is 32 visual. Implement it as `size="sm"` restyled to 32 px visual, with the existing `.touch` class (`src/app.css`) giving the invisible 44 px hit area (I). `md` and `lg` keep their heights for forms. TV keeps `--control-h: 56px`.
- **Horizontal padding:** 16 (measured 12–16).
- **Pressed:** `scale(0.97)` and `brightness(0.94)`.
- **Disabled:** the existing `opacity: .45`; the glow shadow is removed.
- **Focus:** the existing global ring (§3.2.3).

### 3.8.18 Badges and chips

| Badge | Height | Padding-inline | Fill | Text | Extra | Existing `Badge` tone |
|---|---|---|---|---|---|---|
| Live «مباشر» | 22 | 10 | `--c-live-soft` | `700 0.75rem/1` `--c-live-text` | Leading 7 px dot `--c-live`, 6 px gap, `pulse` | `live` |
| Urgent «عاجل» | 22 | 10 | `--c-live-soft` | same | — | `late` |
| Due «قبل 3 أيام» | 22 | 10 | `--c-live-soft` | same | Text from `DeadlineBadge` | `soon` (recoloured to pink as drawn) |
| New «جديد» | 22 | 10 | `--c-new-soft` | `--c-new-text` | — | new tone `new` (DESIGN_SYSTEM §5 lists it; `Badge.svelte` has no such tone yet) |
| Completed «مكتمل ✦» (Ref. 1) | 22 | 10 | `#94ddd3` | `#056e52` (verify AA before use) | Sparkle glyph | `done` |
| Growth «↑ +12%» | text only | — | none | `--t-growth` `--c-growth` | LTR isolate | — |

- All badges are `--r-full`, have no border and no shadow, and use `white-space: nowrap`.
- Measured heights: 18–24 px. 22 px is the spec (E).

### 3.8.19 Status indicators

- **Live dot:** 7 px, `--c-live`. Pulse: scale 1 → 1.6 with opacity 0.6 → 0, 1.6 s loop. Off under reduced motion.
- **Day dot:** 6 px, `--c-dot` or `--c-dot-active`. Decorative, so it carries `aria-hidden`.
- **Online / connectivity:** the existing `ConnectivityBar`, recoloured with role tokens. Not in the references.

### 3.8.20 Notification count badge

| Property | Spec |
|---|---|
| Size | min 16 × 16 px (22 image px), padding-inline 4 for two digits, `--r-full` |
| Fill | `--c-notify` `#ed0027` |
| Digit | `700 0.6875rem/1` (11 px), white, tabular. Exception to the 12 px floor: numerals only, inside a 16 px badge. |
| Ring | `box-shadow: 0 0 0 2px var(--c-nav-bg)` so it detaches from the bell (E) |
| Position | `inset-block-start: -4px; inset-inline-start: -4px` relative to the 22 px bell glyph. This places it at the physical top-right in RTL, as drawn, and mirrors in LTR. |
| Counts | «2» student, «3» teacher, «5» admin (mock values). Show «9+» above 9. Hide at 0. |
| A11y | The bell button's `aria-label` includes the count; the badge itself carries `aria-hidden` |

### 3.8.21 Bottom tab bar

| Property | Spec |
|---|---|
| Maps to | `.tabbar` in `AppShell.svelte` (phones < 768) |
| Box | Docked to the bottom, full width, `block-size: calc(var(--tabbar-h) + env(safe-area-inset-bottom))` with `--tabbar-h: 56px`. Background `--c-nav-bg`, opaque: content scrolls underneath and is hidden. `border-block-start: 1px solid var(--c-nav-line)`. `box-shadow: inset 0 1px 0 var(--c-rim-inner), var(--shadow-nav)`. |
| Items | 5 equal columns. Icon 22 px stroke 2 above label `--t-caption`, 4 px gap, centred vertically in 56 px. |
| Inactive | Icon and label `--c-nav-text` |
| Active, student | Icon filled (`fill="currentColor"`) `#002ab1`; label `--c-nav-active` `#0e2db2` at weight 700; **no pill** (M) |
| Active, teacher | Pill ≈ 40 × 30, `--r-sm` 10, `--c-nav-pill` `#d1eff1` behind the icon. Icon filled `--c-nav-active-icon` `#025e6c`. Label `--c-nav-active` `#07585f` at 700. |
| Active, admin | Pill `--c-nav-pill` `#fde7d1`. Icon `--c-nav-active-icon` `#c47300` (I, drawn `#d88601`). Label `--c-nav-active` `#a84b00` (I, drawn `#d8770b`) at 700. |
| Item sets (inline-start → inline-end) | Student: الرئيسية (`House`) · المباشر (`Radio`) · الأقسام (`LayoutGrid`) · الرسائل (`MessageCircle`) · حسابي (`CircleUserRound`). Teacher: الرئيسية · مباشر (`Radio`) · واجباتي (`ClipboardList`) · طلابي (`Users`) · حسابي. Admin: الرئيسية · المستخدمون (`Users`) · التقارير (`ChartColumn`) · الإعدادات (`Settings`) · حسابي. These sets differ from today's (§7 Q3). |
| Motion | The active pill cross-fades and scales 0.8 → 1 over `--d-base` (§3.12) |
| A11y | `aria-current="page"` on the active link. The label is always visible: never icon-only. |
| Tablet / desktop | The existing sidebar takes the same tokens. Active item: pill background `--c-nav-pill`, with `--c-brand-soft` for the student. Active text `--c-nav-active`. |

### 3.8.22 Avatars

- Reference 2 shows no avatars on the dashboards.
- Reference 1 uses circular 3D avatars: ≈ 44 px in headers, ≈ 36 px in rows.
- **Spec:** keep `ui/Avatar.svelte` (photo or initials). Circle, 1 px `--c-rim`. Initials on `--c-brand-soft` in `--c-brand-strong`, `--t-label`.
- 3D mascot avatars are marketing art only. The product never generates a fake face for a real user.

### 3.8.23 Segmented tabs (Reference 1 lesson page)

«محتوى الدرس | ملاحظات»:

- Text tabs; active tab text `--c-ink` at 700 with a 2 px underline in `--c-brand`, rounded caps.
- Inactive text `--c-text-3`; 44 px tall.
- Maps to `ui/Segmented.svelte` (add an `underline` style).

### 3.8.24 Illustrations (3D)

| Asset | Where | CSS size | Description (from the reference) |
|---|---|---|---|
| `progress-books-cap` | Student progress card | 80 × 80 | Two stacked books (teal and green) with a royal-blue mortarboard and a gold tassel. Glossy, soft 3D. |
| `calendar-tile` | Student live card | 44 × 46 | Blue 3D calendar tile with white grid squares and a small clock badge |
| `lesson-book-play` (Ref. 1) | Lesson page hero | ≈ 120 × 100 | Open book with a purple play disc |
| `trophy` (Ref. 1) | Teacher statistics success card | ≈ 40 | Gold trophy |
| Theme previews (Ref. 1) | Theme picker, if built | ≈ 170 × 150 each | Open book in the theme colours |

- **Export:** WebP with alpha at 1×, 2× and 3×, placed in `static/illustrations/`.
- **Light:** key light from the top inline-end; soft baked contact shadow.
- **Source:** assets must be produced or licensed for Ta3lim. **Do not crop them out of the
  reference PNGs**; at 1.39 px per CSS px they would be blurry, and they are mockups.
- **Until assets exist (I):** a Lucide glyph (`GraduationCap`, `CalendarDays`) at 32 px in a
  56 px `--r-md` tile filled with the role primary gradient at 15% opacity.
- Decorative images get `alt=""`.


---

## 3.9 Role specifications (exact Reference 2 order)

### Rules for all three roles

- **Order.** The blocks appear in exactly the order below, top to bottom. The order is M.
- **Existing content (I).** The dashboards today show more than the reference, for example
  teacher spaces, AI and trash, and the admin management links. The project rule forbids
  removing working features. Blocks that are not in the reference **stay**. They are restyled
  with the same components and placed **after** the reference blocks, in their current order.
  Moving any of them elsewhere, such as into «المزيد», is an owner decision (§7 Q8).
- **Data.** Each block names its existing data source. A block with no data source today is
  marked **data gap**. Closing a gap needs a backend change that follows the architecture
  rules (RLS and RPC first); the UI must never fake data.
- **Empty and loading.** Every block uses `Skeleton` while loading and `EmptyState` when empty,
  restyled with role tokens. The reference only shows the filled state.

### 3.9.1 Student: `src/routes/home/+page.svelte`

Background: `--g-page` (student). Accent temperature: royal blue + cyan.

| # | Block | Spec | Content as drawn | Data source |
|---|---|---|---|---|
| 1 | Header | §3.8.1, teal logo tile | «تعلّم», search, bell «2» | Unread notifications count (existing) |
| 2 | Greeting | §3.8.2, `--t-hero` 24 px | «مرحبًا أمين 👋» / «لنواصل رحلتك نحو التميز» | Profile first name (existing `home.greeting`) |
| 3 | Learning progress | §3.8.4 | «متابعة التعلم», «لقد أكملت 75% من دروسك», button «متابعة التعلّم», ring 75% | Existing progress (`home.progressTitle`, `home.continue`) |
| 4 | Upcoming live lesson | §3.8.5 | «درس مباشر قادم», «● مباشر», «الرياضيات: المعادلات», «اليوم - 12:59», «انضم الآن» | Existing live list (`LiveCircles` source); the next or current session |
| 5 | Subjects | §3.8.6 «موادك الدراسية» + §3.8.7 two-column grid | «الرياضيات» «5 دروس جديدة»; «العلوم الفيزيائية» «3 دروس جديدة» | Existing subjects (`home.yourSubjects`). **Data gap:** "new lessons" count per subject; fall back to `home.lessonsCount`. |
| 6 | Upcoming homework | §3.8.6 «الواجبات القادمة» + §3.8.8 row card | «حل التمرين رقم 4», badge «قبل 3 أيام» | Existing deadlines (`home.deadlines`, `DeadlineBadge`) |
| 7 | Tab bar | §3.8.21, student set, no pill | الرئيسية (active) · المباشر · الأقسام · الرسائل · حسابي | — |

Existing student blocks not in the reference keep working and follow block 6 in their current
order: free banner, exam countdown, recommendations, bank link.

### 3.9.2 Teacher: `src/routes/teacher/+page.svelte`

Background: `--g-page` (teacher). Accent temperature: teal.

| # | Block | Spec | Content as drawn | Data source |
|---|---|---|---|---|
| 1 | Header | §3.8.1, teal logo tile | «تعلّم», search, bell «3» | Notifications count |
| 2 | Title | §3.8.2, `--t-hero` 26 px | «لوحة الأستاذ» / «أذرس، تابع، وحقق أهدافك» (copy check §7) | Static i18n (`teacher.dashboard` + new subtitle key) |
| 3 | Three stat cards | §3.8.9 | «بانتظار التصحيح» 12 · «الواجبات» 8 · «الطلاب» 240 | Queue count (`teacher.queue`), active assignments (**verify source**), active students (`teacher.activeStudents30d`) |
| 4 | Weekly schedule | §3.8.11 | «جدولك الأسبوعي»; السبت 2 · الأحد 3 · الاثنين 4 · الثلاثاء 5 · الأربعاء 6 ديسمبر; «+ إنشاء درس» | Live schedule (`live.schedule`); button → existing add-lesson flow (`teacher.addLesson`) |
| 5 | Correction list | §3.8.12 | «قائمة التصحيح», «عرض الكل», two rows with «عاجل» and «جديد» | Grading queue (`teacher.queue`); urgency comes from the server deadline |
| 6 | Upcoming lessons | §3.8.13 | «الدروس القادمة», «شرح المتتاليات», «اليوم - 15:30», «● مباشر» | `live.upcoming` |
| 7 | Tab bar | §3.8.21, teacher set, mint pill | الرئيسية (active) · مباشر · واجباتي · طلابي · حسابي | — |

Existing teacher blocks follow block 6 in their current order: weekly watch, recent activity,
spaces, AI, trash, profile.

### 3.9.3 Admin: `src/routes/admin/+page.svelte`

Background: `--g-page` (admin). Accent temperature: lavender + purple + gold.

| # | Block | Spec | Content as drawn | Data source |
|---|---|---|---|---|
| 1 | Header | §3.8.1, gold → purple logo tile | «تعلّم», search, bell «5» | Notifications count |
| 2 | Title | §3.8.2, `--t-hero` 26 px | «لوحة المدير» / «إدارة شاملة لمنصتك التعليمية» | Static i18n (`admin.dashboard` + new subtitle key) |
| 3 | KPI grid 2 × 2 | §3.8.10 | «الاشتراكات النشطة» 1,250 +12% · «الإيرادات الشهرية» 98,750 د.ج +18% · «الطلاب» 12,500 +10% · «المعلمين» 850 +8% | `admin.activeSubs`, `admin.revenueMonth`, role counts, `admin.monthlyGrowth`. **Data gap:** per-KPI sparkline series and per-KPI growth (only revenue has `incomeByMonth`). |
| 4 | Platform chart | §3.8.14 | «إحصائيات المنصة», «آخر 30 يوماً», legend «الاشتراكات», «الإيرادات», x-axis 1/12 → 30/12 | **Data gap:** daily series for 30 days. Today only monthly income exists. |
| 5 | Pending payments | §3.8.13 | «المدفوعات المعلقة», «عرض الكل», «أحمد بن علي», «منذ ساعتين», «2,500 د.ج» | `admin.pendingPayments` |
| 6 | Tab bar | §3.8.21, admin set, peach pill | الرئيسية (active) · المستخدمون · التقارير · الإعدادات · حسابي | — |

Existing admin blocks follow block 5 in their current order: management links, expiring
subscriptions, late students, chat requests, grading by teacher, live hours, top lessons,
recent users and the rest.

### 3.9.4 Role summary

| | Student | Teacher | Admin |
|---|---|---|---|
| Page | pale sky blue `#c0d6fd` → `#e2edfe` | misty teal `#dfeeef` → `#e5eff0`, teal wave | lavender `#e2dcf5` → `#f5e7e7`, purple wave, warm bottom |
| Brand | `#0052ec` royal blue (+ cyan `#0c9ce9`) | `#057774` teal (+ cyan `#02a7c0`) | `#5530da` purple (+ gold `#fbb515`) |
| Cards | `#f0f3fe`, tinted per subject | `#f3f5fc` / `#f2f4fa` / `#f6f8f9` | `#f3f0fd`, warm gradients lower down |
| Card radius | 16 | 14 | 12 |
| Shadow hue | `rgb(30 130 216)` | `rgb(33 136 149)` | `rgb(107 85 197)` / warm `rgb(148 65 118)` |
| Hero title | 24 px greeting + emoji | 26 px «لوحة الأستاذ» | 26 px «لوحة المدير» |
| Section title | 13 px | 14 px | 15 px |
| Signature element | Progress ring + 3D illustrations | Day strip + full-width create button | KPI sparklines + two-series area chart |
| Tab active | Filled icon, no pill | Mint pill | Peach pill |
| Logo tile | Teal | Teal | Gold → purple |


---

## 3.10 RTL

The references are RTL throughout. The rules below are observations (M) unless tagged.

| Rule | Detail |
|---|---|
| Document direction | `<html dir="rtl" lang="ar">` for Arabic (existing). French switches to `dir="ltr"` and mirrors everything that is not an exception below. |
| Logical CSS only | Use `margin-inline-*`, `padding-inline-*`, `inset-inline-*` and `text-align: start`, never left or right (CLAUDE.md §6). Every "inline-start / inline-end" in this file means exactly that. |
| Header | Logo and wordmark at inline-start; search and bell at inline-end; the bell is outermost. |
| Rows | Leading tile or icon at inline-start → text → trailing badge, amount or chevron at inline-end. |
| Section headers | Icon then title at inline-start; «عرض الكل» at inline-end. |
| Grids | First item at inline-start: math before physics; «بانتظار التصحيح» first; subscriptions before revenue; Saturday chip first. |
| Tab order | الرئيسية at inline-start (rightmost). |
| Text | Start-aligned. Mixed numbers use `<bdi>` or `unicode-bidi: isolate`: «اليوم - 12:59», «2,500 د.ج», «↑ +12%». |
| **Chevrons (conflict)** | Every chevron in Reference 2 points **physically right** (›): subject cards, «عرض الكل», both chevrons in «متابعة التعلّم». Zoom-verified. Today `ListRow.svelte` renders `ChevronLeft` in RTL, and DESIGN_SYSTEM §6 flips directional icons with `.flip-rtl`. The reference contradicts both. **Owner decision §7 Q2.** This spec documents the drawn direction. If the reference wins: use `ChevronRight` without `.flip-rtl` in RTL, and add a `DECISIONS.md` entry. |
| Media icons | The play triangle «▶» points physically right and is not mirrored. That is correct in both directions. |
| Progress ring | Fills clockwise from 12 o'clock as drawn. Not mirrored. |
| Charts | **Time runs left → right in RTL too.** The X axis starts at the left with «1/12»; Y-axis labels sit on the physical left; sparklines rise toward the right. Do not mirror charts. |
| Gradients | Bright or warm ends at inline-start via `--g-dir` (90deg RTL / 270deg LTR, I). Vertical gradients and decorative radial waves stay physical. |
| Badges | The live dot sits at inline-start of «مباشر». The bell count sits at the top inline-start corner of the bell (physical top-right in RTL). |
| Icons with direction | `Send`, arrows and back buttons keep the existing `.flip-rtl` rule. The ↑ growth arrow is vertical: no flip. |
| Emoji | «👋» at inline-end of the greeting. |
| Numbers | Latin digits; grouping and currency per §3.3.3 (owner decision). |
| Mixed-direction input | Search and text fields: `dir="auto"` (existing practice) |

---

## 3.11 Responsive behaviour

The references show phones only. Larger sizes **reflow the same components with the same
tokens**: no redesign, no new visual elements. The breakpoints are the project's existing ones.

### 3.11.1 Phone (< 768 px): exactly the reference

- Single column; `--page-pad` 12 px; bottom tab bar 56 px + safe area; header as drawn.
- Narrow phones (< 360 px): the 2-column and 3-column grids stay. Teacher stat labels may
  wrap to two lines: centre-aligned, `text-wrap: balance`. KPI values shrink with
  `font-size: clamp(1.125rem, 5.5vw, 1.3125rem)` (I).
- Landscape phones: content max-width 560 px, centred.

### 3.11.2 Tablet (768–1023 px)

- Navigation: the existing **sidebar** replaces the tab bar, styled per §3.8.21.
- `--page-pad: var(--s-8)` (existing). Content max-width 880 px (I).
- Student: progress and live cards side by side (`grid-template-columns: 1fr 1fr`); subjects in
  3 columns.
- Teacher: stats in 3 columns (unchanged); the day strip shows 7 days.
- Admin: the 4 KPIs in one row of 4; chart full width.
- The header loses the logo tile and wordmark, because the sidebar carries them. Search and
  bell stay at inline-end.

### 3.11.3 Desktop (≥ 1024 px; content capped by the existing `--content-max: 1200px`)

| Role | Layout |
|---|---|
| Student | Row 1: progress (2/3) + live (1/3). Row 2: subjects in 4 columns. Row 3: homework as a 2-column row grid. |
| Teacher | Row 1: the 3 stats. Row 2: schedule (1/2) and correction list (1/2). Row 3: upcoming lessons. |
| Admin | Row 1: KPIs in a row of 4. Row 2: chart (2/3) and pending payments (1/3). |

- **Cards** keep their radii, shadows and type sizes; only widths change.
- **Hover states** (§3.2.3) apply on pointer devices only: `@media (hover: hover)`.

### 3.11.4 Dark theme

**Not in the references; extrapolation, owner review required.**

- **Current behaviour:** the existing dark role blocks in `tokens.css` stay unchanged until the
  owner approves a dark variant.
- **Proposed source:** Reference 1's «ثيم داكن متطور»:
  - Background `#010412` → `#021639` (deep navy).
  - Raised surfaces in the `#0b1838`–`#13224a` range (E).
  - Glow accents `#7e9df4`, violet tiles; light label tint `#c3bcf0`.
- **Required check:** every dark pair must pass the same contrast script before it ships.
- **What to keep:** role temperature in dark through the brand hue only (blue, teal, purple),
  never through background tints.
- **Shadows:** stay `none` / hairline in dark (existing approach).

### 3.11.5 Android TV (`:root[data-tv]`)

- The existing TV scale applies: `font-size: 135%`, `--page-pad: var(--s-14)`,
  `--control-h: 56px`.
- Layout follows the desktop column rules above. The sidebar is always visible; there is no
  tab bar.
- **Focus is the primary state (I).** The focused card scales to 1.04 with `--shadow-2` at
  ×1.6 alpha and the existing 3 px `--c-focus` outline. D-pad order follows the RTL reading
  order: inline-start → inline-end, then down.
- Hover-only affordances are forbidden. Sparklines and charts keep labels visible; no
  tooltip-only information.

### 3.11.6 Windows (Tauri) and PWA

Same as desktop and phone respectively. Safe-area insets apply on iPhone PWA. On Windows, the
window title bar is native, so there is no custom chrome to style.

---

## 3.12 Animation

The references are static images. Everything here is I, built only from the existing motion
tokens (`--d-fast` 140 ms, `--d-base` 220 ms, `--d-slow` 320 ms, `--ease`). It is all disabled
by the existing `prefers-reduced-motion` rule, which zeroes the durations.

| Element | Motion | Duration / easing |
|---|---|---|
| Card hover (pointer) | `translateY(-2px)`; the deeper shadow sits on a `::after` layer whose `opacity` animates. Never transition `box-shadow` itself. | `--d-base` `--ease` |
| Card / row press | `scale(0.98)` (existing) | `--d-fast` |
| Pill button press | `scale(0.97)` + brightness 0.94 | `--d-fast` |
| Progress ring | On first paint, the arc grows from 0 to the value; the label counts up | 2 × `--d-slow` (640 ms) `--ease`, once per session |
| KPI and stat numbers | Count up from 0 on first paint (tabular figures prevent jitter) | `--d-slow` |
| Sparklines and chart lines | Stroke draws in (`stroke-dashoffset`); areas fade in after the line | `--d-slow` + `--d-base` |
| Live dot | Pulse: scale 1 → 1.6, opacity 0.6 → 0 | 1600 ms loop (existing `Badge` pulse) |
| Tab change | Active pill cross-fades and scales 0.8 → 1; icon fill swaps | `--d-base` |
| Day chip select | Background slides to the selected column (FLIP) | `--d-base` |
| Page enter | Cards fade up 8 px, staggered 30 ms, max 6 items | `--d-base` |
| Skeleton | Existing shimmer | existing |
| 3D illustrations | Static (I: no idle bobbing; battery and TV performance) | — |

Never animate `box-shadow` or `filter` on long lists. Animate `transform` and `opacity` only,
for low-end Android and TV.


---

## 4. Project inspection and compatibility

Inspected on 2026-12-15 at commit `1b446bb`. The implementation must fit this architecture: no
framework change, no CSS framework, no new runtime dependency.

### 4.1 Stack

| Layer | What is there |
|---|---|
| Framework | SvelteKit `^3.4.1` as an SPA (adapter-static, `index.html` fallback; `/welcome` prerendered), Svelte `^5.59.2` with runes, Vite `^8.4.0`, TypeScript strict |
| Platforms | One codebase → web and PWA, Android phone and TV (Capacitor), Windows (Tauri 2) |
| Tests | Vitest (unit + PGlite DB), Playwright e2e (projects: desktop 1366 × 800, mobile 390 × 844 with touch). The mobile viewport equals the scale assumption in §0.4. |

### 4.2 Styling approach

- Plain CSS with custom properties. No Tailwind, CSS-in-JS or UI kit.
- **Global:** `src/app.css` holds the font imports, resets, the reduced-motion rule and
  `.flip-rtl`.
- **Tokens:** `src/lib/design/tokens.css` is the single source of truth.
- **Components:** each style lives in the `<style>` block of its `.svelte` file and consumes
  tokens.
- **Accessibility rule D-035:** every text colour ≥ 4.5:1 on its surface. This spec keeps the
  rule; see §3.2.5.

### 4.3 Tokens and theming hooks

| Hook | Where | Used by this spec |
|---|---|---|
| `:root` defaults | tokens.css | Shared tokens: `--c-ink`, `--c-live*`, `--g-dir`, `--page-pad`, `--tabbar-h` |
| `:root[data-role='student' \| 'teacher' \| 'admin']` | tokens.css, set in `src/routes/+layout.svelte` (`document.documentElement.dataset.role = session.role`) | All role palettes (§3.2.6) |
| `:root[data-theme='dark']` and dark × role | tokens.css | Unchanged until §7 Q10 |
| `:root[data-tv]` | tokens.css | TV rules (§3.11.5) |
| `@media (max-width: 767px)` / `(min-width: 768px)` | tokens.css | `--page-pad` per breakpoint |

### 4.4 Components (restyled, not replaced)

| Folder | Components |
|---|---|
| `src/lib/components/ui/` | Avatar, Badge, Button, Card, EmptyState, ErrorState, Field, IconButton, Input, ListRow, MediaImage, PageHeader, ProgressBar, ProgressRing, Segmented, Select, Sheet, Skeleton, Spinner, StatTile, SubjectIcon, Textarea, Toaster, Toggle |
| `src/lib/components/` | AiChat, Annotator, AppShell, AuthLayout, ConnectivityBar, DeadlineBadge, GoogleButton, LateList, LessonIcon, LessonRow, LiveCircles, PublicLanding, SubjectCard, TeacherStats, UpdatePrompt, Watermark; plus `teacher/`, `lesson/`, `content/` |
| New, small, dependency-free (I) | `Sparkline.svelte` (inline SVG), `LineChart.svelte` (inline SVG, two series, accessible table), a `WeekStrip` pattern. The project has no chart library, and none is needed. |

### 4.5 Fonts and icons

- **Font:** IBM Plex Sans Arabic `^5.3.0` via `@fontsource` (400/500/600/700 imported in
  `src/app.css`; `app.html` inline fallback). Offline-capable. Kept (§3.3.1).
- **Icons:** `@lucide/svelte ~1.81.0`. Every icon named in this spec exists in the installed
  version (verified).

### 4.6 Breakpoints in use

| Kind | Values |
|---|---|
| Structural | `min-width: 768px` (tab bar → sidebar) and `1024px`; content capped by `--content-max: 1200px` |
| Dashboards | `min-width: 900px` (teacher and admin dashboards switch to 2 columns); `max-width: 1100px` (admin KPI grid → 3 columns) |
| Component-level `max-width` | 420, 520, 540, 560, 600, 620, 640, 680, 720, 760, 767 |

This spec adds no breakpoint.

### 4.7 Numbers, dates and copy

- **Copy:** `t()` in `src/lib/i18n` (Arabic default, French second). New strings, such as the
  teacher and admin subtitles, go into `ar.ts` and `fr.ts`.
- **Numbers:** `fmtNumber` uses `ar-DZ-u-nu-latn` → «98.750»; French uses `fr-DZ` → «98 750».
- **Money:** `fmtMoney` appends `common.dzd` = «دج».
- The reference differs on both (§3.3.3, §7 Q4).

### 4.8 Roles, routes and current navigation

| Role | Dashboard route | Tab bar today (phones) | Tab bar in Reference 2 |
|---|---|---|---|
| Student | `/home` | الرئيسية · المباشر · الألعاب · الرسائل · حسابي | الرئيسية · المباشر · الأقسام · الرسائل · حسابي |
| Teacher | `/teacher` | لوحة الأستاذ · التصحيح · المتأخرون · جدولة بث · حسابي | الرئيسية · مباشر · واجباتي · طلابي · حسابي |
| Admin | `/admin` | لوحة المدير · المستخدمون · الدفعات · الاشتراكات · إعدادات المنصة | الرئيسية · المستخدمون · التقارير · الإعدادات · حسابي |

Tab sets are behaviour, not only styling. They change routes, and they change tests:
`tests/e2e/roles.e2e.ts` and `tests/e2e/tv.e2e.ts` assert the tab and sidebar links. Hence
§7 Q3.

### 4.9 Implementation plan (for when the owner starts it)

1. **Tokens.** Merge §3.2.6 into `tokens.css`, keeping all existing tokens. Run the contrast
   script on every pair. Add a unit test that parses `tokens.css` and asserts the §3.2.5 pairs,
   so AA cannot regress.
2. **Shell.** Restyle the header and tab bar in `AppShell.svelte`. Tab sets change only after
   §7 Q3 is answered.
3. **Primitives.** Restyle Card, Button (pill sm), Badge (new `new` tone), StatTile (`kpi`
   variant), ListRow, ProgressRing, SubjectCard, PageHeader, IconButton, Segmented.
4. **Dashboards.** Reorder `/home`, `/teacher` and `/admin` to §3.9; existing blocks go after
   the reference blocks.
5. **New pieces.** `Sparkline`, `LineChart`, `WeekStrip`. Data gaps (§3.9) go through new RPCs
   with RLS tests first.
6. **Assets.** 3D illustrations (§3.8.24), with the icon-tile fallback until delivered.
7. **Larger sizes.** Tablet, desktop and TV reflow (§3.11).
8. **Verification.** `pnpm verify`, the full e2e suite including axe (`tests/e2e/a11y.e2e.ts`),
   and side-by-side screenshots against the reference crops (§6).
9. **Docs.**
   - Update `DESIGN_SYSTEM.md` to describe the new system.
   - Add `DECISIONS.md` entries for every §7 answer.
   - Update `FEATURES.md` and `PROGRESS.md`.

---

## 5. Accuracy rules (non-negotiable)

1. **The references are the visual authority.** No creative reinterpretation, no redesign, no
   generic replacement of a drawn element by a "standard" one.
2. **Reference 2 governs the three dashboards.** Reference 1 supports. Differences are listed
   (§2), never silently merged.
3. **Every value is tagged** M, E or I (§0.3). No value in this file claims pixel-perfect
   precision; absolute sizes rest on the stated 390 px scale assumption.
4. **Accessibility and platform rules are not traded away.** Where they force a change (AA
   contrast, 44 px targets, 12 px text floor), the drawn value and the shipped value are both
   recorded (I), so the deviation is visible and reversible.
5. **Arabic strings are quoted exactly as drawn,** including apparent typos. Typos are flagged
   (§7 Q6), not silently corrected.
6. **Nothing here authorises removing a working feature.** Content the references omit is kept
   and restyled (§3.9).
7. **Implementation is verified against the images,** not against this text alone. Any new
   measurement that contradicts this file updates this file in the same commit.
8. **No secrets, no demo data in production.** Mock values in the references (names, amounts,
   counts) are layout examples only and never ship as data.

---

## 6. Validation checklist

Run this at 390 × 844 (Playwright mobile project) with the dev seed and compare against crops
of `reference-2.png`. Repeat at 360 and 430 widths, at 1366 × 800, and on TV
(`data-tv`). Tick an item only after seeing it.

**Student matching**
- [ ] Block order is exactly §3.9.1 (header → greeting → progress → live → subjects → homework → tab bar)
- [ ] Page gradient pale sky blue, lighter toward the bottom; white highlight behind the greeting
- [ ] Progress card: illustration at inline-start, text and button, divider, ring at inline-end; ring 92 / 9, fills clockwise from 12 o'clock
- [ ] Live card: badge with dot at inline-end of row 1; calendar illustration; join pill at inline-end with an unmirrored ▶
- [ ] Subject cards: 2 columns, subject tints, chevron circles per §7 Q2 decision
- [ ] Tab bar: 5 items, active filled icon, **no pill**

**Teacher matching**
- [ ] Block order is exactly §3.9.2
- [ ] Three centred stat cards; dark-teal numbers 25 px
- [ ] Day strip: active day tinted `#d4f2f7` with a teal dot; hairlines between days; full-width gradient «+ إنشاء درس»
- [ ] Correction rows with «عاجل» (pink) and «جديد» (lavender) badges; «عرض الكل» at inline-end
- [ ] Tab bar: mint pill behind the active icon

**Admin matching**
- [ ] Block order is exactly §3.9.3
- [ ] 2 × 2 KPIs with icon and label, value, growth at inline-end, sparkline bleeding to the inline-start and bottom edges
- [ ] Revenue value gradient: navy → warm toward inline-start
- [ ] Chart: purple over gold, LTR time axis, Y labels on the physical left, legend in RTL order
- [ ] Pending-payments section with a warm row; amount in purple at inline-end
- [ ] Tab bar: peach pill, burnt-orange active label (I)

**Colour**
- [ ] Every M token renders within ±3 per channel of §3.2.1 (sample screenshots with the same script)
- [ ] Every pair in §3.2.5 passes; the axe suite passes
- [ ] No grey or black card shadows anywhere on the three dashboards

**Typography**
- [ ] IBM Plex Sans Arabic only; weights 400–700; no Arabic letter-spacing; no faux bold
- [ ] Sizes per §3.3.2 within ±1 px; nothing below 12 px except the bell digit and chart axis
- [ ] Figures tabular; numbers isolated in RTL

**Spacing and radius**
- [ ] Page padding 12; gutters 12; card gap 12; section spacing 16 / 12; subtitle → first card 20
- [ ] Card radius 16 / 14 / 12 by role; tiles and chips 10; pills full

**Shadow and gradient**
- [ ] Cards have a 1 px white rim, an inset top highlight and a tinted soft shadow
- [ ] Gradient pills carry the coloured glow; the bright end sits at inline-start in both `dir` values
- [ ] Gradient text falls back to a solid colour without `background-clip: text`, and in forced-colours mode

**Components**
- [ ] Every §3.8 component checked in its default, hover (pointer), pressed, focus-visible, disabled and loading states
- [ ] Hit areas ≥ 44 px (measure with the Playwright bounding box)

**RTL**
- [ ] No physical left/right properties in changed CSS (lint or grep)
- [ ] Chevrons follow the recorded §7 Q2 decision; media icons and charts are never mirrored
- [ ] French (LTR) mirrors layout and gradients; charts are unchanged

**Mobile**
- [ ] Safe-area insets respected (iPhone PWA, Android gesture bar); the last card clears the tab bar
- [ ] 360 px: no overflow and no clipped labels

**Desktop and TV**
- [ ] Reflow per §3.11.3 with the same cards; hover effects only on `(hover: hover)`
- [ ] TV: focus ring and scale on every focusable card; D-pad order follows RTL reading order

**Process**
- [ ] `pnpm verify` and the full e2e suite are green; results recorded in `PROGRESS.md`
- [ ] Open questions in §7 answered and recorded in `DECISIONS.md` before the related code ships

---

## 7. Conflicts, open questions and measurement limits

### 7.1 Conflicts with `docs/project/DESIGN_SYSTEM.md`

| DESIGN_SYSTEM today | References | Needed when implementing |
|---|---|---|
| §1.3 "one brand colour + neutrals; no loud gradients" | Role gradients on pages, pills, logo tiles, ring, chart areas, revenue text | `DECISIONS.md` entry; rewrite §1.3 |
| §6 Lucide line icons, stroke 1.75, sizes 16/20/22/28, colour inherits text, no multi-colour icons | Single-colour icons in distinct colours per item (subjects, KPIs); some solid glyphs; stroke ≈ 2; sizes 14 / 18 / 32 also appear; 3D illustrations | Decision + rewrite §6 |
| §5 TabBar items | Different sets per role (§4.8) | Owner Q3 |
| RTL directional icons flip (`.flip-rtl`); `ListRow` shows `ChevronLeft` in RTL | Every chevron points physically right | Owner Q2 |
| §10 «1 500 دج»; code prints «98.750 دج» | «98,750 د.ج», «2,500 د.ج» | Owner Q4 |
| Radii 18 / 16 / 10 by role | 16 / 14 / 12 | Apply with the token change (E values) |
| Neutral or near-neutral shadows | Role-tinted shadows, white rim, inset highlight | Apply with the token change |
| `--tabbar-h: 64px`, `--page-pad` 16 / 14 | 56 px, 12 px | Apply with the token change (E values) |

### 7.2 Open questions for the owner

| # | Question | Default in this spec |
|---|---|---|
| Q1 | **Font.** Keep IBM Plex Sans Arabic, or test Cairo / Tajawal side by side? Testing needs downloading the fonts (your approval) and a `DECISIONS.md` entry if one is chosen. | Keep Plex |
| Q2 | **Chevrons** point physically right in RTL as drawn, or keep the RTL convention (pointing left)? | Documented as drawn; not applied until answered |
| Q3 | **Tab sets.** Adopt the Reference 2 sets? If yes: where «الأقسام», «واجباتي», «طلابي» and «التقارير» lead, and where today's tabs go: student «الألعاب»; teacher «التصحيح», «المتأخرون», «جدولة بث»; admin «الدفعات», «الاشتراكات». Reference 2's student «المباشر» and admin «المستخدمون» already match. | Current tabs kept until answered |
| Q4 | **Number and currency format:** «98,750 د.ج» as drawn, or today's «98.750 دج»? | Current format kept until answered |
| Q5 | **Supersede the DESIGN_SYSTEM rules in §7.1** (gradients, coloured icons, radii, shadows)? | Yes, needed to match the references |
| Q6 | **Copy as printed:** «أذرس، تابع، وحقق أهدافك» (probably «درّس…»); Reference 1 «مريع» (→ «مريح»), «مطبوعي» (→ «مطاطي»?), «واللايفاك» (→ «واللايفات»). «قبل 3 أيام» on a homework due date reads as "3 days ago"; it probably means «بعد 3 أيام» / «متبقٍ 3 أيام». Wording for live sessions: Reference 2 «مباشر» matches the app's «المباشر»; Reference 1 says «اللايفات», which the app uses only in notification settings. | Quote as drawn; flag |
| Q7 | **Chart data.** Subscriptions (a count) and revenue (DZD) share one axis in the reference. Use an indexed scale, dual axes, or two charts? Daily 30-day series, per-KPI sparklines and growth, per-subject "new lessons" and teacher "homework" counts need new RPCs. | Data gaps flagged; UI never fakes values |
| Q8 | **Dashboard content not in the references:** keep it after the reference blocks, or move it, e.g. into «المزيد»? | Keep after |
| Q9 | **Six themes (Reference 1):** build a theme picker? | Documentation only |
| Q10 | **Dark mode:** redesign from Reference 1's «ثيم داكن متطور», or keep the current dark tokens? | Keep current |
| Q11 | **Pill buttons** 32 px visual with 44 px hit areas: acceptable, or use 36 px visual? | 32 / 44 |
| Q12 | **3D illustrations:** who produces or licenses them? | Icon-tile fallback |

### 7.3 Measurement limits (what could not be measured precisely)

1. **Typeface identity.** The reference font cannot be identified from pixels. Plex matches
   proportions and weight closely, but its letterforms are less geometric. Cairo and Tajawal
   were not compared (§3.3.1).
2. **Absolute sizes.** All CSS px values assume a 390 px-wide phone. A 360 or 430 px intent
   shifts every size by −8% or +10%. Relative sizes are reliable.
3. **Shadows.** The hue and starting strength were measured. Blur, spread and offset were
   fitted to the fade profile and are approximations.
4. **Gradients.** Endpoint and intermediate colours were sampled. Stop positions and radial
   ellipse sizes are estimates. The glossy highlights are approximated with one overlay.
5. **Translucency.** Whether cards use real backdrop blur cannot be seen. The spec uses opaque
   sampled colours, which look identical on these static backgrounds and are cheaper on
   Android and TV.
6. **Radii.** ±2 px. Two fitting methods disagree by up to 3 px on some corners.
7. **Hidden areas.** The homework row, the upcoming-lesson row and the payment row are partly
   under the tab bar. Their full heights are estimated.
8. **Small text colours.** Antialiasing limits accuracy to about ±6 per channel on glyphs under
   12 px. Some reference small-text values fail AA anyway and were replaced (I).
9. **Icons.** Exact glyphs (solid vs outline variants, custom subject symbols) are approximated
   with Lucide equivalents. The math symbol «+ − × ÷» needs a custom SVG or `SubjectIcon`.
10. **Not shown at all:** hover, pressed, focus and disabled states; animation; dark mode;
    tablet, desktop and TV layouts; empty, loading and error states. Everything in this file
    for those is tagged I or E.

---

## Appendix A: Reference 1 screens

Visual language only: Reference 2 palettes apply in the product (§2). Colours in §3.2.1
(Reference 1 table).

- **A.1 Student home (violet).**
  - Header:
    - Status bar «9:41».
    - Bell «2» at inline-end.
    - Avatar and «مرحباً، أحمد» at inline-start, with «مستقبلك يبدأ من هنا ✨».
  - Subscription card «اشتراكك النشط / BAC / ينتهي في 29 يوم» with a violet calendar icon.
  - 2 × 2 tiles:
    - «اللايفات» (red camera)
    - «لوحة الدروس» (blue play)
    - «الاختبارات» (blue check)
    - «المزيد» (blue grid)
  - «دروس قريبة» + «عرض الكل», then a row «الرياضيات / اليوم - 19:00» with a violet circular
    play button at inline-end.
  - Tab bar: 4 items, active in blue-violet `#161ef8`.
- **A.2 Lesson page.**
  - Hero: 3D open book with a play disc.
  - «درس: التكامل», then «الأستاذ: محمد العربي» with an avatar.
  - Full-width violet pill «مشاهدة الآن».
  - Underline tabs «محتوى الدرس | ملاحظات».
  - Parts list, each part with a lavender circle and a violet play at inline-end and the
    duration under the title:
    - «الجزء الأول: الأساسيات 12:45»
    - «الجزء الثاني: أمثلة تطبيقية 15:20»
    - «الجزء الثالث: تمارين محلولة 14:10»
  - Rating bar «التقييم ★ 4.8 (12k)» on `#c6d9fd`.
- **A.3 Teacher home.**
  - Header: «مرحباً، الأستاذ كريم» with a partly hidden subtitle, and bell «3».
  - Teal gradient stats card «مجموع الدروس 5 · المشاهدات 12.5K» with a chart tile.
  - Tiles:
    - «إضافة درس» (green plus)
    - «إدارة اللايفات» (violet radio)
    - «الإحصائيات» (teal trend)
    - «الاختبارات» (violet list)
  - «آخر الأنشطة» + «عرض الكل», with rows:
    - «تم نشر درس جديد · منذ 1 ساعة» (teal check)
    - «تم عقد لايف جديد · منذ 3 ساعات» (violet radio)
  - Tab bar active teal.
- **A.4 Teacher statistics.** See §3.8.15.
- **A.5 Owner home.**
  - Header: «مرحباً، المدير» / «إدارة منصة التعليم بكل سهولة» with a gold shield badge on navy.
  - Dark navy hero card «إجمالي المشتركين 24.5K ↑ +12%» with a green users icon and a blue
    logo tile.
  - Tiles:
    - «إدارة المحتوى» (red play)
    - «إدارة الاشتراكات» (blue card)
    - «التقارير» (blue bars)
    - «الإعدادات» (gear)
  - «أحدث الطلبات» + «عرض الكل», then a row «اشتراك سنوي · منذ 10 دقائق» with an avatar and
    the badge «مكتمل ✦».
  - Tab bar active orange.
- **A.6 Theme cards.**
  - Phone-shaped previews (status bar 9:41), each with a 3D open book and play button in the
    theme colours.
  - Lower label area: theme name in bold, descriptor in parentheses.
  - Colours in §3.2.1.
- **A.7 Footer.**
  - White pill with five features, each with a coloured icon: crown, users, headset, bolt,
    shield.
  - Violet banner (`#6763fc` → `#bcaef7`) with a 3D rocket and white text «تجربة تعليمية
    متكاملة في تطبيق واحد».
