// Port of sanitize_name() from the original utils.py.
// Strips remaster / live / acoustic / radio edit / feat. etc. from song titles,
// both in (parentheses) / [brackets] and after a " - " or " / ".

const PAREN = [
  String.raw`(?:\d{4}\s*)?remaster(?:ed)?(?:\s*\d{4})?`,
  String.raw`live(?:\s+[^\)\]]*)?`,
  String.raw`acoustic(?:\s+version)?`,
  String.raw`radio\s+edit`,
  String.raw`(?:original|extended|club|deluxe)\s+(?:mix|version|edit)`,
  String.raw`(?:single|album)\s+version`,
  String.raw`bonus\s+track`,
  String.raw`(?:mono|stereo)`,
  String.raw`(?:feat|ft|featuring)\.?\s+[^\)\]]+`,
].join('|');

const DASH = [
  String.raw`(?:\d{4}\s*)?remaster(?:ed)?(?:\s*\d{4})?`,
  String.raw`(?:\d{4}\s*)?version(?:\s*\d{4})?`,
  String.raw`live(?:\s+.+)?`,
  String.raw`acoustic(?:\s+version)?`,
  String.raw`radio\s+edit`,
  String.raw`(?:original|extended|club|deluxe)\s+(?:mix|version|edit)`,
  String.raw`(?:single|album)\s+version`,
  String.raw`bonus\s+track`,
  String.raw`(?:mono|stereo)`,
  String.raw`(?:feat|ft|featuring)\.?\s+.+`,
].join('|');

const PATTERN = new RegExp(
  String.raw`\s*[\(\[](?:${PAREN})[\)\]]|\s*[-/]\s*(?:${DASH})`,
  'gi',
);

export function sanitizeName(name = '') {
  return name.replace(PATTERN, '').trim();
}
