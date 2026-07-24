---
name: Kinetic Obsidian
colors:
  surface: '#131313'
  surface-dim: '#131313'
  surface-bright: '#393939'
  surface-container-lowest: '#0e0e0e'
  surface-container-low: '#1c1b1b'
  surface-container: '#201f1f'
  surface-container-high: '#2a2a2a'
  surface-container-highest: '#353534'
  on-surface: '#e5e2e1'
  on-surface-variant: '#c4c9ac'
  inverse-surface: '#e5e2e1'
  inverse-on-surface: '#313030'
  outline: '#8e9379'
  outline-variant: '#444933'
  surface-tint: '#abd600'
  primary: '#ffffff'
  on-primary: '#283500'
  primary-container: '#c3f400'
  on-primary-container: '#556d00'
  inverse-primary: '#506600'
  secondary: '#ffffff'
  on-secondary: '#003737'
  secondary-container: '#00fbfb'
  on-secondary-container: '#007070'
  tertiary: '#ffffff'
  on-tertiary: '#680008'
  tertiary-container: '#ffdad6'
  on-tertiary-container: '#c90e1e'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#c3f400'
  primary-fixed-dim: '#abd600'
  on-primary-fixed: '#161e00'
  on-primary-fixed-variant: '#3c4d00'
  secondary-fixed: '#00fbfb'
  secondary-fixed-dim: '#00dddd'
  on-secondary-fixed: '#002020'
  on-secondary-fixed-variant: '#004f4f'
  tertiary-fixed: '#ffdad6'
  tertiary-fixed-dim: '#ffb3ad'
  on-tertiary-fixed: '#410003'
  on-tertiary-fixed-variant: '#930010'
  background: '#131313'
  on-background: '#e5e2e1'
  surface-variant: '#353534'
typography:
  display-lg:
    fontFamily: Inter
    fontSize: 48px
    fontWeight: '800'
    lineHeight: '1.1'
    letterSpacing: -0.04em
  display-lg-mobile:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '800'
    lineHeight: '1.1'
    letterSpacing: -0.04em
  headline-md:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '700'
    lineHeight: '1.2'
    letterSpacing: -0.02em
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: '1.6'
    letterSpacing: 0em
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.6'
    letterSpacing: 0em
  label-caps:
    fontFamily: Space Mono
    fontSize: 12px
    fontWeight: '700'
    lineHeight: '1.0'
    letterSpacing: 0.1em
  data-point:
    fontFamily: Space Mono
    fontSize: 20px
    fontWeight: '500'
    lineHeight: '1.0'
    letterSpacing: -0.01em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
muscle-accents:
  pecho: '#00fbfb'
  hombros: '#a855f7'
  brazos: '#ec4899'
  espalda: '#10b981'
  core: '#abd600'
  cuadriceps: '#ff4d4d'
  cadena-posterior: '#c90e1e'
  pantorrillas: '#14b8a6'
spacing:
  unit: 4px
  gutter: 16px
  margin-mobile: 16px
  margin-desktop: 40px
  panel-gap: 12px
---

## Brand & Style

The design system is engineered for high-performance athletic visualization, targeting elite athletes, trainers, and bio-hackers. The brand personality is intense, precise, and authoritative, evoking the atmosphere of a premium, high-tech training facility.

The visual style is a fusion of **Dark Minimalism** and **Glassmorphism**. By utilizing deep charcoal surfaces layered over subtle structural grids, the UI creates a sense of immense digital space. Neon accents provide a "heads-up display" (HUD) feel, ensuring that critical anatomical data and interactive 3D elements command immediate attention against the light-absorbing background.

**Mobile-only application.** The product is designed exclusively for handheld devices: fixed `100dvh` viewport, no page scroll (internal panel scroll only), full-screen 3D canvas with floating glass UI, and bottom-sheet panels as the primary container for detailed content.

## Muscle Accents

Eight category colors identify muscle groups across the 3D model, filters, chips and data visualizations. Three are sourced from the core palette; five are extended accents introduced for anatomical differentiation.

| Category | Hex | Source |
| --- | --- | --- |
| Pecho | `#00fbfb` | Core secondary-container (Cyan) |
| Core | `#abd600` | Core primary-fixed-dim (Electric Lime) |
| Cadena Posterior | `#c90e1e` | Core on-tertiary-container (Pulse Red) |
| Hombros | `#a855f7` | Extended (Purple) |
| Brazos | `#ec4899` | Extended (Neon Pink) |
| Espalda | `#10b981` | Extended (Emerald) |
| Cuádriceps | `#ff4d4d` | Extended (Coral Red) |
| Pantorrillas | `#14b8a6` | Extended (Teal) |

Usage rules:

- A muscle accent is used at full saturation only for the **active/hover state** of its muscle group, for filter chips, and for 10%-opacity status badges.
- In the 3D scene, accents drive `emissive` glow on selection; inactive muscles stay in charcoal `surface-container-high` (#2a2a2a).
- Never use two muscle accents in the same component except in the category filter row.

## Colors

The palette is anchored in "Obsidian" neutrals to maintain a focused, low-distraction environment for 3D rendering. 

- **Primary (Electric Lime):** Used exclusively for active muscle states, primary action buttons, and critical performance metrics.
- **Secondary (Cyan):** Reserved for technical overlays, skeletal data, and secondary interactive elements.
- **Tertiary (Pulse Red):** Used for strain indicators, heart rate zones, and destructive actions.
- **Neutrals:** The background uses a pure black (#0A0A0A) to maximize the contrast of the 3D model, while UI panels utilize "Iron" (#121212) and "Steel" (#1A1A1A) to create depth.

## Typography

This design system employs a dual-font strategy to balance editorial impact with technical precision. 

**Inter** is the workhorse, used for headlines and body copy. Headlines should be set with tight tracking and heavy weights to mimic industrial signage. 

**Space Mono** is introduced for labels, metadata, and numerical readouts. This adds a "lab-grade" aesthetic to the performance metrics and 3D coordinate data. All labels should be set in uppercase with increased letter spacing for maximum legibility at small sizes.

## Elevation & Depth

Hierarchy is established through **Glassmorphism** rather than traditional drop shadows.

1.  **Level 0 (Canvas):** Deepest layer, solid #0A0A0A.
2.  **Level 1 (Sub-panels):** Subtle semi-transparent dark grey with a 1px solid stroke (#FFFFFF, 0.1) for definition.
3.  **Level 2 (Active Panels):** Glassmorphic surfaces with a 20px backdrop blur and a slight inner glow.
4.  **Level 3 (Pop-overs):** Maximum contrast with a subtle neon outer glow (Primary Color at 15% opacity) to simulate light emission from the 3D interface.

Avoid shadows; use 1px "inner-light" borders to define edges against the dark background.

## Shapes

The shape language is "Technical-Industrial." Use sharp, precise corners with minimal rounding to maintain a professional, high-performance feel. 

Buttons and input fields use a consistent **Soft (4px)** radius. Small utility chips and data badges should remain perfectly rectangular (0px) to distinguish them as "technical readouts" rather than interactive buttons.

## Components

### Buttons
- **Primary:** Solid Electric Lime (#CCFF00) with black text. No shadow, 1px inset border for depth.
- **Secondary:** Ghost style, 1px Cyan border, Cyan text. 
- **Active State:** High-intensity glow effect (box-shadow: 0 0 15px primary).

### Glass Panels
The container for all controls. Background: `rgba(26, 26, 26, 0.6)`, Backdrop-filter: `blur(20px)`, Border: `1px solid rgba(255, 255, 255, 0.1)`.

### Lists & Data Rows
Rows are separated by 1px "Iron" dividers. Each row should feature a hover state that reveals a subtle Cyan "bracket" on the left edge to indicate selection.

### Performance Inputs
Sliders and toggles utilize the Primary Neon color. Sliders should have a high-contrast track (Dark Grey) and a glowing Electric Lime thumb.

### Status Chips
Small, rectangular badges with monospaced text. For example: `[STAGE: RECOVERY]` or `[BPM: 145]`. Backgrounds are 10% opacity of the status color (Lime, Cyan, or Red).

### Bottom Sheets (Mobile)
The primary container for detailed content (muscle inspector, routine list). Slides up from the bottom edge, occupies at most 70% of viewport height, with a drag handle (36px × 4px pill, `outline` color). Same glass recipe as Glass Panels plus a top 1px border. Content scrolls internally; the sheet never pushes the 3D canvas off-screen.

### 3D Labels
Anatomical labels floating over the 3D model. Space Mono, 10-11px, uppercase, letter-spacing 0.1em, `on-surface` text over a `surface-container-lowest` 70%-opacity pill. Togglable globally (ON/OFF).