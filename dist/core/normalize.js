const STATUS_PREFIX = /^[\s\u2800-\u28ff✓✔✳⏳·•*]+/u;
const MODEL_SUFFIX = /\s+·\s+(?:claude-|…).*$/u;
const SEPARATORS = /[\s,·/|()[\]"'“”‘’]+/u;
export function cleanTitle(title) {
    return title.replace(STATUS_PREFIX, '').replace(MODEL_SUFFIX, '').trim();
}
export function fold(text) {
    return text.normalize('NFC').toLowerCase();
}
export function tokens(query) {
    return [...new Set(fold(query).split(SEPARATORS).filter((t) => t.length >= 2))];
}
export function shorten(text, max) {
    return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
