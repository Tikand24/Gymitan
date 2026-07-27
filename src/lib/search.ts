import { MUSCLE_DATABASE, getSearchableText } from '../data/muscles';

/** Normaliza para búsqueda en español: minúsculas y sin diacríticos */
function normalize(text: string): string {
	return text
		.normalize('NFD')
		.replace(/\p{Diacritic}/gu, '')
		.toLowerCase();
}

/**
 * Búsqueda global en tiempo real.
 * Coincide por nombre, latín, categoría, descripción, equipamiento, ejercicios y consejos.
 * Devuelve los IDs ordenados según MUSCLE_DATABASE; cadena vacía devuelve todos.
 */
export function searchMuscles(query: string): string[] {
	const q = normalize(query.trim());
	if (!q) return MUSCLE_DATABASE.map((m) => m.id);

	const terms = q.split(/\s+/).filter(Boolean);
	return MUSCLE_DATABASE.filter((m) => {
		const haystack = normalize(getSearchableText(m));
		return terms.every((t) => haystack.includes(t));
	}).map((m) => m.id);
}
