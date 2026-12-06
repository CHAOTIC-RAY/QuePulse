# QuePulse Brand Guide — Lagoon Mist

Calm hospital waiting energy: soft pastels, liquid glass depth, clear hierarchy.

## Personality

- Calm, clear, trustworthy
- Soft not sterile
- Friendly iOS glass, not neon dashboard

## Color system

| Role | Light | Dark | Notes |
|------|-------|------|-------|
| Background | `#EEF5F6` Mist | `#0C1719` Lagoon | Soft aqua wash / deep teal ink |
| Surface glass | `rgba(255,255,255,0.72)` | `rgba(18,32,36,0.72)` | Frosted panels |
| Foreground | `#1A3336` | `#EAF4F5` | High contrast on pastels |
| Muted | `#5E7A7E` | `#8EAEB2` | Secondary copy |
| Primary | `#4F9A92` Seafoam | `#7EC4BB` | CTAs, active nav, links |
| Primary soft | `#C8E8E3` | `#244844` | Chips, washes |
| Accent | `#E89B84` Coral | `#F0B09C` | Alerts, live pulse, emphasis |
| Sky | `#A9C9D9` | `#3D5F6C` | Secondary gradients, bento tiles |
| Success | `#6BBF9A` | `#7AD4AE` | Live / OK |
| Border | `rgba(79,154,146,0.14)` | `rgba(255,255,255,0.08)` | Hairline glass edges |

### Gradients

- Brand: `linear-gradient(135deg, #4F9A92 0%, #7EB8C9 55%, #E89B84 100%)`
- Glow (light): seafoam + coral soft radials on mist background
- Glow (dark): muted teal + coral at low opacity

### Do / Don’t

- Do keep large areas pastel; use deeper seafoam only on interactive text/buttons
- Do pair coral sparingly for “your turn / alert” moments
- Don’t default to purple neon or cream + terracotta newspaper looks
- Don’t put pure white flat panels everywhere — prefer frosted glass

## Typography

- UI: **Figtree** (friendly geometric sans)
- Fallback: `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`
- Titles: heavy weight, tight tracking
- Labels: 11px uppercase, wide tracking, muted

## Shape & depth

- Radius: 1.25–1.75rem (bento), nav pill ~2rem
- Glass: blur 24–48px, saturate 1.4–1.85, inset highlight
- Shadows: soft ambient, not multi-layer glow stacks
- Bento: uneven grid tiles, one job per tile

## Motion

- Spring nav glow / screen enter
- Soft float on hero accents
- Prefer 2–3 intentional motions per screen

## Alert Island

- Native overlay only when app is minimized
- Never shown as an in-app floating island
- Controls live in **Settings → Alert Island**
