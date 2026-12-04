import { MUSCLE_DATABASE, type MuscleCategory } from '../data/muscles';

export interface SelectedExercise {
	muscleId: string;
	exerciseIndex: number;
}

export type RoutineExercise = SelectedExercise;

export interface Routine {
	id: string;
	name: string;
	exercises: RoutineExercise[];
}

export interface AppState {
	/** Músculo seleccionado (panel inspector abierto) */
	selectedMuscleId: string | null;
	/** Ejercicio seleccionado para visualizar su animación/ficha en el modal */
	selectedExercise: SelectedExercise | null;
	/** Rutinas guardadas del usuario */
	routines: Routine[];
	/** ID de la rutina activa */
	activeRoutineId: string;
	/** Categoría de filtro activa (null = todas) */
	activeCategory: MuscleCategory | null;
	/** Texto de búsqueda crudo */
	searchQuery: string;
	/** IDs que coinciden con la búsqueda (null = sin búsqueda activa) */
	matchedIds: string[] | null;
	/** Etiquetas anatómicas visibles */
	labelsVisible: boolean;
	/** Panel de rutina abierto */
	routineOpen: boolean;
}

type Listener = (state: Readonly<AppState>) => void;

const STORAGE_KEY = 'itan-gym:routines:v1';
const DEFAULT_ROUTINE_ID = 'rutina-1';
const DEFAULT_ROUTINE_NAME = 'Mi Rutina';
export const MAX_ROUTINE_NAME_LENGTH = 40;

const exerciseCountByMuscle = new Map(
	MUSCLE_DATABASE.map((muscle) => [muscle.id, muscle.exercises.length]),
);

function isValidExerciseRef(muscleId: string, exerciseIndex: number): boolean {
	const count = exerciseCountByMuscle.get(muscleId);
	return (
		count !== undefined &&
		Number.isInteger(exerciseIndex) &&
		exerciseIndex >= 0 &&
		exerciseIndex < count
	);
}

function sameExercise(a: RoutineExercise, b: RoutineExercise): boolean {
	return a.muscleId === b.muscleId && a.exerciseIndex === b.exerciseIndex;
}

function sanitizeRoutineName(raw: unknown, fallback: string): string {
	if (typeof raw !== 'string') return fallback;
	const trimmed = raw.trim().slice(0, MAX_ROUTINE_NAME_LENGTH);
	return trimmed.length > 0 ? trimmed : fallback;
}

function createDefaultRoutine(): Routine {
	return {
		id: DEFAULT_ROUTINE_ID,
		name: DEFAULT_ROUTINE_NAME,
		exercises: [],
	};
}

interface PersistedRoutinesPayload {
	routines: Routine[];
	activeRoutineId: string;
}

function loadPersistedRoutines(): PersistedRoutinesPayload {
	const fallback: PersistedRoutinesPayload = {
		routines: [createDefaultRoutine()],
		activeRoutineId: DEFAULT_ROUTINE_ID,
	};

	if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
		return fallback;
	}

	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		if (!raw) return fallback;

		const parsed: unknown = JSON.parse(raw);
		if (!parsed || typeof parsed !== 'object') return fallback;

		const record = parsed as Record<string, unknown>;
		if (!Array.isArray(record.routines)) return fallback;

		const seenIds = new Set<string>();
		const routines: Routine[] = [];

		for (const item of record.routines) {
			if (!item || typeof item !== 'object') continue;
			const r = item as Record<string, unknown>;
			if (typeof r.id !== 'string' || r.id.trim().length === 0) continue;
			const id = r.id.trim();
			if (seenIds.has(id)) continue;
			seenIds.add(id);

			const name = sanitizeRoutineName(r.name, `Rutina ${routines.length + 1}`);
			const exercises: RoutineExercise[] = [];

			if (Array.isArray(r.exercises)) {
				for (const ex of r.exercises) {
					if (!ex || typeof ex !== 'object') continue;
					const exRec = ex as Record<string, unknown>;
					if (typeof exRec.muscleId !== 'string' || typeof exRec.exerciseIndex !== 'number') {
						continue;
					}
					if (!isValidExerciseRef(exRec.muscleId, exRec.exerciseIndex)) continue;
					const entry: RoutineExercise = {
						muscleId: exRec.muscleId,
						exerciseIndex: exRec.exerciseIndex,
					};
					if (!exercises.some((existing) => sameExercise(existing, entry))) {
						exercises.push(entry);
					}
				}
			}

			routines.push({ id, name, exercises });
		}

		if (routines.length === 0) return fallback;

		const activeRoutineId =
			typeof record.activeRoutineId === 'string' &&
			routines.some((r) => r.id === record.activeRoutineId)
				? record.activeRoutineId
				: routines[0].id;

		return { routines, activeRoutineId };
	} catch {
		return fallback;
	}
}

function savePersistedRoutines(routines: readonly Routine[], activeRoutineId: string): void {
	if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
		return;
	}

	try {
		const payload: PersistedRoutinesPayload = {
			routines: routines.map((r) => ({
				id: r.id,
				name: r.name,
				exercises: r.exercises.map((e) => ({
					muscleId: e.muscleId,
					exerciseIndex: e.exerciseIndex,
				})),
			})),
			activeRoutineId,
		};
		window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
	} catch {
		// Ignora errores de cuota o modos privados restringidos
	}
}

function generateRoutineId(existing: readonly Routine[]): string {
	const used = new Set(existing.map((r) => r.id));
	let counter = existing.length + 1;
	while (used.has(`rutina-${counter}`)) {
		counter += 1;
	}
	return `rutina-${counter}`;
}

function generateRoutineName(existing: readonly Routine[]): string {
	const used = new Set(existing.map((r) => r.name.toLowerCase()));
	let counter = existing.length + 1;
	while (used.has(`rutina ${counter}`)) {
		counter += 1;
	}
	return `Rutina ${counter}`;
}

const persisted = loadPersistedRoutines();

const initialState: AppState = {
	selectedMuscleId: null,
	selectedExercise: null,
	routines: persisted.routines,
	activeRoutineId: persisted.activeRoutineId,
	activeCategory: null,
	searchQuery: '',
	matchedIds: null,
	labelsVisible: true,
	routineOpen: false,
};

class Store {
	private state: AppState = { ...initialState };
	private listeners = new Set<Listener>();

	get(): Readonly<AppState> {
		return this.state;
	}

	set(patch: Partial<AppState>): void {
		this.state = { ...this.state, ...patch };
		for (const fn of this.listeners) fn(this.state);
	}

	subscribe(fn: Listener): () => void {
		this.listeners.add(fn);
		return () => this.listeners.delete(fn);
	}

	private updateRoutines(routines: Routine[], activeRoutineId = this.state.activeRoutineId): void {
		const validActiveId = routines.some((r) => r.id === activeRoutineId)
			? activeRoutineId
			: (routines[0]?.id ?? DEFAULT_ROUTINE_ID);
		savePersistedRoutines(routines, validActiveId);
		this.set({ routines, activeRoutineId: validActiveId });
	}

	selectMuscle(id: string | null): void {
		this.set({
			selectedMuscleId: id,
			selectedExercise: null,
			...(id ? { routineOpen: false } : {}),
		});
	}

	selectExercise(selectedExercise: SelectedExercise | null): void {
		this.set({ selectedExercise });
	}

	getActiveRoutine(state: Readonly<AppState> = this.state): Routine {
		return (
			state.routines.find((r) => r.id === state.activeRoutineId) ??
			state.routines[0] ??
			createDefaultRoutine()
		);
	}

	isExerciseInRoutine(
		muscleId: string,
		exerciseIndex: number,
		routineId = this.state.activeRoutineId,
	): boolean {
		const routine = this.state.routines.find((r) => r.id === routineId);
		if (!routine) return false;
		return routine.exercises.some(
			(ex) => ex.muscleId === muscleId && ex.exerciseIndex === exerciseIndex,
		);
	}

	addExerciseToRoutine(
		muscleId: string,
		exerciseIndex: number,
		routineId = this.state.activeRoutineId,
	): void {
		if (!isValidExerciseRef(muscleId, exerciseIndex)) return;
		const target = this.state.routines.find((r) => r.id === routineId);
		if (!target) return;

		const entry: RoutineExercise = { muscleId, exerciseIndex };
		if (target.exercises.some((ex) => sameExercise(ex, entry))) return;

		const routines = this.state.routines.map((r) =>
			r.id === routineId ? { ...r, exercises: [...r.exercises, entry] } : r,
		);
		this.updateRoutines(routines);
	}

	removeExerciseFromRoutine(
		muscleId: string,
		exerciseIndex: number,
		routineId = this.state.activeRoutineId,
	): void {
		const target = this.state.routines.find((r) => r.id === routineId);
		if (!target) return;

		const nextExercises = target.exercises.filter(
			(ex) => !(ex.muscleId === muscleId && ex.exerciseIndex === exerciseIndex),
		);
		if (nextExercises.length === target.exercises.length) return;

		const routines = this.state.routines.map((r) =>
			r.id === routineId ? { ...r, exercises: nextExercises } : r,
		);
		this.updateRoutines(routines);
	}

	toggleExerciseInRoutine(
		muscleId: string,
		exerciseIndex: number,
		routineId = this.state.activeRoutineId,
	): void {
		if (this.isExerciseInRoutine(muscleId, exerciseIndex, routineId)) {
			this.removeExerciseFromRoutine(muscleId, exerciseIndex, routineId);
		} else {
			this.addExerciseToRoutine(muscleId, exerciseIndex, routineId);
		}
	}

	setActiveRoutine(id: string): void {
		if (id === this.state.activeRoutineId) return;
		if (!this.state.routines.some((r) => r.id === id)) return;
		savePersistedRoutines(this.state.routines, id);
		this.set({ activeRoutineId: id });
	}

	createRoutine(name?: string): Routine {
		const newRoutine: Routine = {
			id: generateRoutineId(this.state.routines),
			name: sanitizeRoutineName(name, generateRoutineName(this.state.routines)),
			exercises: [],
		};
		const routines = [...this.state.routines, newRoutine];
		this.updateRoutines(routines, newRoutine.id);
		return newRoutine;
	}

	renameRoutine(id: string, name: string): void {
		const target = this.state.routines.find((r) => r.id === id);
		if (!target) return;

		const sanitized = sanitizeRoutineName(name, target.name);
		if (sanitized === target.name) return;

		const routines = this.state.routines.map((r) =>
			r.id === id ? { ...r, name: sanitized } : r,
		);
		this.updateRoutines(routines);
	}

	deleteRoutine(id: string): void {
		const index = this.state.routines.findIndex((r) => r.id === id);
		if (index === -1) return;

		if (this.state.routines.length <= 1) {
			const reset = {
				...this.state.routines[0],
				name: DEFAULT_ROUTINE_NAME,
				exercises: [],
			};
			this.updateRoutines([reset], reset.id);
			return;
		}

		const routines = this.state.routines.filter((r) => r.id !== id);
		const nextActiveId =
			this.state.activeRoutineId === id
				? routines[Math.min(index, routines.length - 1)].id
				: this.state.activeRoutineId;
		this.updateRoutines(routines, nextActiveId);
	}

	importRoutines(drafts: ReadonlyArray<{ name: string; exercises: readonly RoutineExercise[] }>): Routine[] {
		if (drafts.length === 0) return [];

		const nextRoutines = [...this.state.routines];
		const created: Routine[] = [];

		for (const draft of drafts) {
			const validExercises: RoutineExercise[] = [];
			for (const ex of draft.exercises) {
				if (!isValidExerciseRef(ex.muscleId, ex.exerciseIndex)) continue;
				if (!validExercises.some((existing) => sameExercise(existing, ex))) {
					validExercises.push({ muscleId: ex.muscleId, exerciseIndex: ex.exerciseIndex });
				}
			}

			const routine: Routine = {
				id: generateRoutineId(nextRoutines),
				name: sanitizeRoutineName(draft.name, generateRoutineName(nextRoutines)),
				exercises: validExercises,
			};
			nextRoutines.push(routine);
			created.push(routine);
		}

		if (created.length > 0) {
			this.updateRoutines(nextRoutines, created[0].id);
		}
		return created;
	}
}

export const store = new Store();
