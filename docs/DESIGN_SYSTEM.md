# ITDesk Pro – Enterprise UI/UX Design System

## Design Philosophy
Clean, high-trust enterprise operational console inspired by modern ITIL/observability platforms: crisp surfaces, clear visual hierarchy, high-contrast status semantics, zero gimmicky gradients or distracting animations.

## Color Tokens
- **Canvas & Surfaces:**
  - `--bg-app`: `#f4f6f9`
  - `--bg-surface`: `#ffffff`
  - `--bg-subtle`: `#f8fafc`
  - `--bg-sidebar`: `#0f172a`
  - `--border-subtle`: `#e2e8f0`
  - `--border-strong`: `#cbd5e1`
- **Brand & Interactive:**
  - `--brand-primary`: `#1d4ed8` (Cobalt Blue)
  - `--brand-primary-hover`: `#1e40af`
  - `--brand-tint`: `#eff6ff`
- **Semantic Status:**
  - `--status-success`: `#15803d` / bg `#dcfce7`
  - `--status-warning`: `#b45309` / bg `#fef3c7`
  - `--status-danger`: `#b91c1c` / bg `#fee2e2`
  - `--status-info`: `#0369a1` / bg `#e0f2fe`
- **Text:**
  - `--text-primary`: `#0f172a`
  - `--text-secondary`: `#475569`
  - `--text-muted`: `#64748b`

## Typography & Layout
- **Font Family:** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`; monospace `'JetBrains Mono', 'Cascadia Code', monospace` for Ticket IDs, IP addresses, asset tags, and audit IDs.
- **Scale:** `12px` (captions/badges), `13px` (table cells), `14px` (body), `16px` (card titles), `20px` (section headers), `28px` (KPI numbers), `40px` (landing hero).
- **Spacing Scale:** `4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`.
- **Radii:** `6px` (inputs/buttons), `10px` (cards), `14px` (modals), `9999px` (pills).
- **Breakpoints:** Desktop (`>=1200px`), Tablet (`768px–1199px` collapsible sidebar), Mobile (`<768px` drawer navigation + stacked grids).
