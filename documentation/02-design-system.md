# Mithra Tamil Calendar 2027 — Design System Specification

## Visual Identity
Traditional Tamil cultural warmth blended with clean, high-legibility modern mobile-app usability.

### Color Palette Tokens
| Token | Hex | Usage |
| :--- | :--- | :--- |
| `--mithra-green-950` | `#08241B` | Deep temple header gradients & dark nav emphasis |
| `--mithra-green-900` | `#0F3D2E` | Primary brand color (Headers, Active Tabs, Primary CTAs) |
| `--mithra-green-800` | `#16533F` | Secondary surfaces, hover states, Admin sidebar |
| `--mithra-green-100` | `#E6F2ED` | Subtle auspicious tint badges & selected dates |
| `--mithra-gold-600` | `#A67C1E` | Borders, icons, active gold accents |
| `--mithra-gold-500` | `#C59B27` | Secondary brand color (Antique Gold highlights, crowns, dividers) |
| `--mithra-gold-100` | `#FBF3DC` | Premium badges, Muhurtham highlights, Nalla Neram callouts |
| `--mithra-cream-50` | `#FDFBF4` | Primary canvas background (Cream / Ivory) |
| `--mithra-cream-100` | `#F6F0DF` | Elevated cards, calendar cells, warm paper surfaces |
| `--mithra-kumkum` | `#B91C1C` | Festival vermilion accents, Rahu Kalam warnings, alerts |

### Typography
- **Tamil Display & Headings**: `'Noto Serif Tamil', Georgia, serif`
- **Tamil & English Body**: `'Noto Sans Tamil', 'Plus Jakarta Sans', system-ui, sans-serif`
- **Tabular Timings & Dates**: `font-variant-numeric: tabular-nums`

### Navigation & Layout Rules
1. **User App Bottom Navigation**: Strictly 5 items (`Home`, `Calendar`, `Panchangam`, `Horoscope`, `More`) on mobile/tablet, cleanly adapting to a persistent top/side rail on desktop while keeping the exact same 5 primary destinations.
2. **Home Services Grid**: 6 primary cultural service cards (`Astrologers`, `Muhurtham`, `Vratham`, `Festivals`, `Astrology Services`, `Premium`).
3. **South Indian Chart Geometry**: Fixed 4x4 perimeter 12-house grid (Mesham top-row col 2 clockwise through Meenam top-row col 1) with diagonal Lagna mark (`லக்` / `Asc`).
4. **Demo Data Transparency**: Every screen displays a non-intrusive `DEMO DATA` indicator banner or pill during the prototype stage.
