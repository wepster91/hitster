// Font loading for canvas rendering. Montserrat ships with the app (works
// offline / in the homelab); any other family is pulled from Google Fonts.

const LOCAL = 'Montserrat';
const loaded = new Map(); // family -> Promise<void>

// Card text roles, matching the original fonts_dict.
export const ROLE = {
  year: { weight: 700, style: 'normal' },
  artist: { weight: 600, style: 'normal' },
  song: { weight: 500, style: 'italic' },
  title: { weight: 700, style: 'normal' },
};

export function fontSpec(family, role, px) {
  const r = ROLE[role];
  return `${r.style} ${r.weight} ${px}px "${family}", "${LOCAL}", sans-serif`;
}

function addStylesheet(href) {
  return new Promise((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.onload = () => resolve(true);
    link.onerror = () => {
      link.remove();
      resolve(false);
    };
    document.head.appendChild(link);
  });
}

async function loadGoogle(family) {
  const fam = encodeURIComponent(family).replace(/%20/g, '+');
  // Ask for the weights we use; families that lack them return HTTP 400,
  // in which case we fall back to the family's default weight.
  const ok = await addStylesheet(
    `https://fonts.googleapis.com/css2?family=${fam}:ital,wght@0,500;0,600;0,700;1,500&display=swap`,
  );
  if (!ok) await addStylesheet(`https://fonts.googleapis.com/css2?family=${fam}&display=swap`);
}

export function ensureFont(family) {
  family = (family || LOCAL).trim();
  if (!loaded.has(family)) {
    const p = (async () => {
      if (family !== LOCAL) await loadGoogle(family);
      await Promise.all(
        Object.keys(ROLE).map((role) => document.fonts.load(fontSpec(family, role, 100), 'AaÉ0123')),
      );
    })().catch(() => {});
    loaded.set(family, p);
  }
  return loaded.get(family);
}
