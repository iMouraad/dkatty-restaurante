---
version: 1
slug: "src-components-landing-customerhome-tsx"
primary_target: "src/components/landing/CustomerHome.tsx"
related_targets: ["src/app/mesa","src/app/page.tsx"]
---

# Carta del cliente (QR de la mesa)

Mode: Persuade. Visitor: client seated at the table, own phone, daylight, sometimes weak signal. Job: see what there is and its price, pick, call the waiter. Action: "Llamar mesero" (fixed bottom) and opening a category.
Constraints: flow intro (logo animation) → swipe → categories → dishes; real logo only; no illustrations, no cartoon, no SaaS look; Phosphor icons only, no emojis; legible in sunlight; dish photos still pending (placeholders must look finished).
Unresolved: real photos of the place and dishes replace the temporary Unsplash patio photo (credit: Aaron Murray Vazquez, Unsplash License).

## Direction contract

THESIS: La carta se siente como sentarse bajo la pérgola de D'Katty: foto real del patio, sombra de follaje, madera miel y terracota. Rechaza la app de delivery con tarjetas blancas y el rústico oscuro de madera genérica.

OWN-WORLD: Ground is deep foliage shade (#16261a family), never black or cream. Honey pine wood (#d39a4f) carries prices and the swipe cue; terracotta from the painted walls (#b5432c) carries the waiter call; sunlit leaf (#a9c76a) only for live states. Young Serif for names in sentence case, Figtree for everything read. Real photography fills surfaces; panels are foliage glass over the photo. Soft 24px radii like worn wood.

STORY: The visitor recognises the place, sees the logo light up like the backlit sign at the entrance, swipes, scans every category at once with "desde $" prices and today's lunch on top, opens one, swipes dishes, and calls the waiter with one tap.

FIRST VIEWPORT: Full-bleed patio photo with a foliage gradient from the bottom. The real logo centred in the upper third, lighting up with a warm gold bloom. Below it "Bienvenido a D'Katty" in Young Serif, the table number, one line of copy, and a honey-wood "Desliza para ver la carta" pill with a nudging arrow. Terracotta "Llamar mesero" bar fixed at the bottom.

FORM: seed: none (pinned) — user: "algo elegante, algo único, algo rústico, algo ambiental", with the reference photo of a patio under a pergola with plants, wooden tables and terracotta walls; "una animacion con el logotipo de DKatty y despues que el cliente deslice para ver el menu pero sus categorias". Signature motion: logo light-up bloom on entry; the patio photo pans slowly with the swipe (parallax) as if turning your head in the patio; drifting dapples of sunlight on the intro. All off under reduced motion.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
