import { MUSCLE_DATABASE } from '../data/muscles';
import {
	MAX_ROUTINE_NAME_LENGTH,
	type Routine,
	type RoutineExercise,
} from './store';

/**
 * Codificador/decodificador compacto y sin backend para compartir e importar rutinas.
 * Formato: `ITAN1-<base64url(utf8(json))>`
 * JSON compacto: { v: 1, r: [[nombre, [[muscleIdx, exerciseIdx], ...]], ...] }
 * También acepta URLs completas con `#rutina=...` o `?rutina=...`.
 */

const PREFIX = 'ITAN1-';
const HASH_PARAM = 'rutina=';

const muscleIndexById = new Map(MUSCLE_DATABASE.map((m, idx) => [m.id, idx]));

export interface ImportedRoutineDraft {
	name: string;
	exercises: RoutineExercise[];
}

interface CompactPayload {
	v: 1;
	r: Array<[string, Array<[number, number]>]>;
}

function bytesToBase64Url(bytes: Uint8Array): string {
	let binary = '';
	for (let i = 0; i < bytes.length; i++) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64url: string): Uint8Array {
	const padded = b64url
		.replace(/-/g, '+')
		.replace(/_/g, '/')
		.padEnd(Math.ceil(b64url.length / 4) * 4, '=');
	const binary = atob(padded);
	const bytes = new Uint8Array(binary.length);
	for (let i = 0; i < binary.length; i++) {
		bytes[i] = binary.charCodeAt(i);
	}
	return bytes;
}

/** Codifica una o varias rutinas en un código compacto `ITAN1-...`. */
export function encodeRoutines(routines: readonly Routine[]): string {
	const compactRoutines: CompactPayload['r'] = [];

	for (const routine of routines) {
		const pairs: Array<[number, number]> = [];
		for (const ex of routine.exercises) {
			const mIdx = muscleIndexById.get(ex.muscleId);
			if (mIdx === undefined) continue;
			pairs.push([mIdx, ex.exerciseIndex]);
		}
		compactRoutines.push([routine.name.trim().slice(0, MAX_ROUTINE_NAME_LENGTH) || 'Rutina', pairs]);
	}

	const payload: CompactPayload = { v: 1, r: compactRoutines };
	const json = JSON.stringify(payload);
	const bytes = new TextEncoder().encode(json);
	return `${PREFIX}${bytesToBase64Url(bytes)}`;
}

/** Construye un enlace compartible con el código en el hash de la URL. */
export function buildShareUrl(code: string): string {
	const base = `${window.location.origin}${window.location.pathname}`;
	return `${base}#${HASH_PARAM}${encodeURIComponent(code)}`;
}

/** Extrae el código `ITAN1-...` desde texto libre, código directo o URL compartida. */
export function extractShareCode(rawInput: string): string | null {
	const trimmed = rawInput.trim();
	if (!trimmed) return null;

	// Busca un código explícito ITAN1-... dentro del texto o URL (decodificando %2D etc. si aplica)
	let candidate = trimmed;
	try {
		if (candidate.includes('%')) {
			candidate = decodeURIComponent(candidate);
		}
	} catch {
		// Mantener el texto original si decodeURIComponent falla
	}

	const match = candidate.match(/ITAN1-[A-Za-z0-9_-]+/);
	return match ? match[0] : null;
}

/**
 * Decodifica un código o URL compartida en rutinas listas para importar.
 * Devuelve `null` si el formato es inválido o no contiene rutinas válidas.
 */
export function decodeRoutines(rawInput: string): ImportedRoutineDraft[] | null {
	const code = extractShareCode(rawInput);
	if (!code || !code.startsWith(PREFIX)) return null;

	try {
		const encoded = code.slice(PREFIX.length);
		const bytes = base64UrlToBytes(encoded);
		const json = new TextDecoder().decode(bytes);
		const parsed: unknown = JSON.parse(json);

		if (!parsed || typeof parsed !== 'object') return null;
		const record = parsed as Record<string, unknown>;
		if (record.v !== 1 || !Array.isArray(record.r)) return null;

		const drafts: ImportedRoutineDraft[] = [];

		for (const entry of record.r) {
			if (!Array.isArray(entry) || entry.length < 2) continue;
			const [rawName, rawPairs] = entry;
			if (typeof rawName !== 'string' || !Array.isArray(rawPairs)) continue;

			const name = rawName.trim().slice(0, MAX_ROUTINE_NAME_LENGTH) || `Rutina ${drafts.length + 1}`;
			const exercises: RoutineExercise[] = [];
			const seen = new Set<string>();

			for (const pair of rawPairs) {
				if (!Array.isArray(pair) || pair.length < 2) continue;
				const [mIdx, exIdx] = pair;
				if (typeof mIdx !== 'number' || typeof exIdx !== 'number') continue;
				if (!Number.isInteger(mIdx) || !Number.isInteger(exIdx)) continue;

				const muscle = MUSCLE_DATABASE[mIdx];
				if (!muscle || exIdx < 0 || exIdx >= muscle.exercises.length) continue;

				const key = `${muscle.id}:${exIdx}`;
				if (seen.has(key)) continue;
				seen.add(key);

				exercises.push({ muscleId: muscle.id, exerciseIndex: exIdx });
			}

			drafts.push({ name, exercises });
		}

		return drafts.length > 0 ? drafts : null;
	} catch {
		return null;
	}
}

/** Lee un posible código compartido desde el hash (`#rutina=...`) o query (`?rutina=...`) actual. */
export function readShareCodeFromLocation(): string | null {
	if (typeof window === 'undefined') return null;
	const fromHash = extractShareCode(window.location.hash);
	if (fromHash) return fromHash;
	const params = new URLSearchParams(window.location.search);
	const fromQuery = params.get('rutina');
	return fromQuery ? extractShareCode(fromQuery) : null;
}

/** Limpia `#rutina=...` / `?rutina=...` de la URL sin recargar la página. */
export function clearShareCodeFromLocation(): void {
	if (typeof window === 'undefined') return;
	const url = new URL(window.location.href);
	let changed = false;

	if (url.hash.includes(HASH_PARAM) || url.hash.includes(PREFIX)) {
		url.hash = '';
		changed = true;
	}
	if (url.searchParams.has('rutina')) {
		url.searchParams.delete('rutina');
		changed = true;
	}

	if (changed) {
		window.history.replaceState(null, '', url.pathname + url.search + url.hash);
	}
}
