/**
 * Sample photos for template previews. Empty frames in a template preview show real, licensed
 * photographs (Unsplash licence, credits in /samples/photos/credits.tsv) chosen to match the
 * template's theme: family designs show families, couples designs couples, corporate designs
 * architecture and teams, and so on. Customers never see these in their own design: empty frames
 * there show the "add photo" placeholder, and samples are never written into a document.
 */

export type SampleTheme = 'family' | 'couples' | 'wedding' | 'baby' | 'corporate' | 'botanical' | 'travel' | 'photo' | 'mixed';

const P = (k: string) => `/samples/photos/${k}.jpg`;

const THEMES: Record<SampleTheme, string[]> = {
  family: ['fam-four', 'fam-sofa', 'fam-garden', 'fam-sunset', 'fam-beach', 'fam-kitchen', 'fam-field', 'fam-water', 'fam-bed', 'fam-baby', 'baby-hand', 'kerala-boat', 'fam-four'],
  couples: ['cpl-beach', 'cpl-field', 'cpl-foreheads', 'cpl-hands', 'cpl-lake', 'wed-field', 'wed-vineyard', 'wed-henna', 'med-cove', 'kerala-houseboat', 'cpl-beach', 'cpl-lake', 'cpl-field'],
  wedding: ['wed-field', 'wed-vineyard', 'wed-henna', 'cpl-hands', 'cpl-foreheads', 'cpl-beach', 'cpl-lake', 'cpl-field', 'med-cove', 'wed-field', 'wed-vineyard', 'wed-henna', 'cpl-hands'],
  baby: ['baby-hand', 'baby-finger', 'fam-baby', 'fam-bed', 'fam-sofa', 'fam-four', 'fam-garden', 'fam-field', 'fam-kitchen', 'fam-water', 'fam-sunset', 'fam-beach', 'baby-hand'],
  corporate: ['arch-monolith', 'team-laptop', 'arch-white', 'arch-teal', 'team-celebrate', 'arch-axel', 'arch-monolith', 'team-laptop', 'arch-white', 'arch-teal', 'team-celebrate', 'arch-axel', 'arch-white'],
  botanical: ['leaf-plants', 'leaf-shallow', 'kerala-tea', 'fam-garden', 'med-palm', 'leaf-plants', 'kerala-boat', 'leaf-shallow', 'kerala-tea', 'fam-field', 'med-palm', 'leaf-plants', 'leaf-shallow'],
  travel: ['med-cove', 'kerala-houseboat', 'med-palm', 'kerala-boat', 'med-chairs', 'kerala-tea', 'cpl-lake', 'med-cove', 'fam-beach', 'kerala-houseboat', 'med-chairs', 'med-palm', 'kerala-boat'],
  photo: ['fam-sunset', 'cpl-lake', 'kerala-houseboat', 'fam-beach', 'med-cove', 'leaf-shallow', 'cpl-beach', 'kerala-tea', 'fam-garden', 'arch-white', 'med-palm', 'fam-water', 'cpl-field'],
  mixed: ['fam-four', 'cpl-beach', 'med-cove', 'fam-garden', 'kerala-houseboat', 'leaf-plants', 'cpl-lake', 'fam-sunset', 'arch-white', 'fam-beach', 'kerala-tea', 'wed-field', 'fam-sofa'],
};

/** Theme for a template from its category, design style and name. */
export function sampleThemeFor(t: { name?: string; slug?: string; design_style?: string | null; category?: { name?: string; slug?: string } | null } | null | undefined): SampleTheme {
  if (!t) return 'mixed';
  // The category and design style decide; the design's own name only breaks a tie.
  return themeFromText(`${t.design_style ?? ''} ${t.category?.slug ?? ''} ${t.category?.name ?? ''}`) ?? themeFromText(`${t.slug ?? ''} ${t.name ?? ''}`) ?? 'mixed';
}

function themeFromText(raw: string): SampleTheme | null {
  const text = raw.toLowerCase();
  if (/wedding|bride|vow/.test(text)) return 'wedding';
  if (/baby|newborn|first.?year|chapters|kid|child/.test(text)) return 'baby';
  if (/family|personal|home|golden.hours/.test(text)) return 'family';
  if (/couple|love|romantic|together|months.of.us|anniversary|film.journal/.test(text)) return 'couples';
  if (/corporate|business|professional|office|brand|company|agency|meridian|monolith|brutalist|geometric/.test(text)) return 'corporate';
  if (/botanical|nature|floral|flower|garden|herbarium|leaf|green/.test(text)) return 'botanical';
  if (/travel|lifestyle|riviera|coast|holiday|kerala|aesthetic/.test(text)) return 'travel';
  if (/photo|memor/.test(text)) return 'photo';
  return null;
}

/** sampleFor callback for a theme: the n-th empty frame of a page gets the n-th photo of the theme. */
export function sampleImagesFor(theme: SampleTheme): (index: number) => string {
  const list = THEMES[theme];
  return (i: number) => P(list[((i % list.length) + list.length) % list.length]!);
}

/** Generic sample (mixed theme): used where the template is unknown. */
export const sampleImage = sampleImagesFor('mixed');

/** Stable small number from a string (same template → same photos on every render). */
function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * Theme-matched sample callback for a template. Each design starts at its own place in the theme's
 * photo set, so a grid of family designs does not open on the same family photograph. Both
 * orientations of one design (same name) start at the same photo, so they read as one design.
 */
export function sampleImagesForTemplate(t: Parameters<typeof sampleThemeFor>[0]) {
  const theme = sampleThemeFor(t);
  const base = sampleImagesFor(theme);
  const offset = t?.name ? hashOf(t.name.toLowerCase()) % THEMES[theme].length : 0;
  return (i: number) => base(i + offset);
}
