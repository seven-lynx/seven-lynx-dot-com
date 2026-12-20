// The hero's Signal Map: one inline SVG built from the same `projects` and `articles` arrays
// `renderHomePage` already holds, so the block invents no data of its own. A node is one page,
// placed by a hash of its slug onto one of the radial orbit's rings; a link exists only between two
// pages that share a tag, drawn dashed so a connection reads as a possible path rather than a
// solid claim.
//
// It is deterministic on purpose: the same arrays always print the same bytes. There is no clock
// and no random source in this file, so a rebuild of the same tree is one map and a test can hold
// it to that. The map is decorative - every fact it shows is also in the cards below it - so the
// `<svg>` carries `aria-hidden="true"` and no title, and adding a dot or a line is never the only
// way a reader learns something.

/** The viewBox side length and the centre every ring and node is measured from, in SVG units. */
const VIEW = 420;
const CENTER = VIEW / 2;

/** The three orbit radii, outer ring last. A hash picks the ring, so nodes distribute across them. */
const RINGS = [72, 124, 172];

/** The radius of one node dot, in SVG units. */
const NODE_RADIUS = 4;

/**
 * One slug to a 32-bit unsigned integer: FNV-1a over the slug's code points. It is exported so a
 * test can hold a node's position to the same hash the renderer uses, and it gives a map the same
 * shape on every machine because it never calls a platform source.
 */
export function signalHash(text) {
  let hash = 0x811c9dc5;
  for (const char of String(text ?? '')) {
    hash ^= char.codePointAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** One page's slug and tags, read through the same `fields` map the parser hands every renderer. */
function pageTags(page) {
  const carried = page?.fields?.get('tags');
  return Array.isArray(carried)
    ? carried.filter((tag) => typeof tag === 'string' && tag !== '')
    : [];
}

/**
 * The graph the map draws: one node per page that carries a slug, with its coordinates derived
 * from the slug alone, and one link per pair of nodes that share at least one tag. The node kinds
 * are the two the search index already calls `work` and `articles`, so the map and the index cannot
 * disagree about which half of the library a page belongs to.
 */
export function signalGraph({ projects = [], articles = [] } = {}) {
  const entries = [
    ...projects.map((page) => ({ page, kind: 'work' })),
    ...articles.map((page) => ({ page, kind: 'articles' })),
  ];
  const nodes = [];
  for (const { page, kind } of entries) {
    const slug = page?.fields?.get('slug');
    if (typeof slug !== 'string' || slug === '') continue;
    const tags = pageTags(page);
    const hash = signalHash(slug);
    const ring = hash % RINGS.length;
    const radians = ((hash >>> 8) % 360) * (Math.PI / 180);
    const radius = RINGS[ring];
    const x = Number((CENTER + radius * Math.cos(radians)).toFixed(1));
    const y = Number((CENTER + radius * Math.sin(radians)).toFixed(1));
    nodes.push({ slug, kind, tags, ring, x, y });
  }
  const links = [];
  for (let left = 0; left < nodes.length; left += 1) {
    for (let right = left + 1; right < nodes.length; right += 1) {
      const shared = nodes[left].tags.filter((tag) => nodes[right].tags.includes(tag));
      if (shared.length > 0) {
        links.push({ from: nodes[left].slug, to: nodes[right].slug, tags: shared });
      }
    }
  }
  return { nodes, links };
}

/**
 * The map as one inline `<svg>`. Rings come first, then the dashed links, then the dots on top, so
 * a connection passes under its endpoints. Each link carries `--i`, its index in the draw order:
 * the sheet turns that into a 40ms stagger inside the reduced-motion guard, and a browser that
 * never animates still sees every dashed line because no base state hides it.
 */
export function renderSignalMap({ projects = [], articles = [] } = {}) {
  const { nodes, links } = signalGraph({ projects, articles });
  const bySlug = new Map(nodes.map((node) => [node.slug, node]));
  const rings = RINGS.map(
    (radius) => `<circle class="signal-ring" cx="${CENTER}" cy="${CENTER}" r="${radius}"/>`,
  ).join('');
  const lines = links
    .map(({ from, to }, index) => {
      const start = bySlug.get(from);
      const end = bySlug.get(to);
      return `<line class="signal-link" x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}" stroke-dasharray="4 6" style="--i:${index}"/>`;
    })
    .join('');
  const dots = nodes
    .map(
      ({ slug, kind, x, y }) =>
        `<circle class="signal-node" data-kind="${kind}" cx="${x}" cy="${y}" r="${NODE_RADIUS}" data-slug="${slug}"/>`,
    )
    .join('');
  return [
    `<svg class="signal-map" viewBox="0 0 ${VIEW} ${VIEW}" aria-hidden="true" focusable="false">`,
    rings,
    lines,
    dots,
    '</svg>',
  ].join('');
}
