export function parseJson(text) {
    try {
        return JSON.parse(text);
    }
    catch {
        return null;
    }
}
export function obj(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
}
export function arr(value) {
    return Array.isArray(value) ? value : [];
}
export function str(value) {
    return typeof value === 'string' ? value : null;
}
export function num(value) {
    return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
