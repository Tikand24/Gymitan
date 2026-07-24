import type { MuscleCategory } from '../data/muscles';

export interface AppState {
	/** Músculo seleccionado (panel inspector abierto) */
	selectedMuscleId: string | null;
	/** IDs de músculos en la rutina */
	routine: string[];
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

const initialState: AppState = {
	selectedMuscleId: null,
	routine: [],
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

	selectMuscle(id: string | null): void {
		this.set({ selectedMuscleId: id });
	}

	toggleRoutine(id: string): void {
		const routine = this.state.routine.includes(id)
			? this.state.routine.filter((m) => m !== id)
			: [...this.state.routine, id];
		this.set({ routine });
	}

	removeFromRoutine(id: string): void {
		this.set({ routine: this.state.routine.filter((m) => m !== id) });
	}
}

export const store = new Store();
