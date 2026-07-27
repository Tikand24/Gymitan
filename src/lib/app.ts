import { MUSCLE_CATEGORIES, MUSCLE_DATABASE, type Muscle } from '../data/muscles';
import { searchMuscles } from './search';
import { store } from './store';
import { createAnatomyScene, type AnatomyScene } from './three/scene';

/**
 * Punto de entrada cliente: monta la escena 3D y conecta la UI con el store.
 * Se ejecuta una única vez desde el <script> de index.astro.
 */

const muscleById = new Map(MUSCLE_DATABASE.map((m) => [m.id, m]));

/** Referencia a la escena 3D (null si WebGL falló o aún está cargando) */
let sceneRef: AnatomyScene | null = null;

function $(id: string): HTMLElement {
	const el = document.getElementById(id);
	if (!el) throw new Error(`Elemento #${id} no encontrado`);
	return el;
}

export function initApp(): void {
	const root = $('anatomy-root');
	const labelsLayer = $('anatomy-labels');
	const loading = $('anatomy-loading');

	// ---------- Escena 3D (async: carga el GLB; fallback si falla) ----------
	const progressEl = document.getElementById('anatomy-progress');

	createAnatomyScene(
		root,
		labelsLayer,
		{
			onSelect(id) {
				store.selectMuscle(id);
			},
		},
		{
			onProgress(pct) {
				if (progressEl) progressEl.textContent = `${pct}%`;
			},
			// Fracción de pantalla cubierta por el bottom sheet (para el encuadre)
			getBottomOcclusion() {
				const panel = $('muscle-panel');
				if (panel.classList.contains('translate-y-full')) return 0;
				const sheet = panel.firstElementChild as HTMLElement | null;
				return sheet ? sheet.offsetHeight / window.innerHeight : 0;
			},
		},
	)
		.then((scene) => {
			sceneRef = scene;
			syncScene(store.get()); // sincroniza el estado que hubiera durante la carga
		})
		.catch(() => showFallback())
		.finally(() => loading.remove());

	function showFallback(): void {
		const fallback = $('anatomy-fallback');
		fallback.classList.remove('hidden');
		fallback.classList.add('flex');
		const list = $('fallback-muscle-list');
		for (const m of MUSCLE_DATABASE) {
			const btn = document.createElement('button');
			btn.type = 'button';
			btn.className = 'glass-panel px-3 py-2 text-left font-mono text-xs text-on-surface';
			btn.textContent = m.title;
			btn.addEventListener('click', () => store.selectMuscle(m.id));
			list.appendChild(btn);
		}
	}

	// ---------- Búsqueda ----------
	const searchInput = $('search-input') as HTMLInputElement;
	const searchClear = $('search-clear');

	searchInput.addEventListener('input', () => {
		const query = searchInput.value;
		searchClear.classList.toggle('hidden', query.length === 0);
		const matched = query.trim() ? searchMuscles(query) : null;
		store.set({ searchQuery: query, matchedIds: matched });
	});

	searchClear.addEventListener('click', () => {
		searchInput.value = '';
		searchClear.classList.add('hidden');
		store.set({ searchQuery: '', matchedIds: null });
		searchInput.focus();
	});

	// ---------- Filtro por categoría ----------
	$('region-filter').addEventListener('click', (e) => {
		const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-category]');
		if (!btn) return;
		const cat = btn.dataset.category as keyof typeof MUSCLE_CATEGORIES;
		store.set({ activeCategory: store.get().activeCategory === cat ? null : cat });
	});

	// ---------- Toggle de etiquetas ----------
	const labelToggle = $('label-toggle');
	labelToggle.addEventListener('click', () => {
		store.set({ labelsVisible: !store.get().labelsVisible });
	});

	// ---------- Panel de músculo ----------
	$('mp-close').addEventListener('click', () => store.selectMuscle(null));
	$('mp-routine-btn').addEventListener('click', () => {
		const id = store.get().selectedMuscleId;
		if (id) store.toggleRoutine(id);
	});

	// ---------- Rutina ----------
	$('routine-fab').addEventListener('click', () => {
		store.set({ routineOpen: !store.get().routineOpen });
	});
	$('rb-close').addEventListener('click', () => store.set({ routineOpen: false }));
	$('rb-copy').addEventListener('click', copyRoutineToClipboard);
	$('rb-list').addEventListener('click', (e) => {
		const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-remove]');
		if (btn) store.removeFromRoutine(btn.dataset.remove!);
	});

	// ---------- Sincronización store -> UI/escena ----------
	// syncMusclePanel va primero: la escena lee la altura del bottom sheet
	// (getBottomOcclusion) para encuadrar el músculo en la zona visible.
	store.subscribe((state) => {
		syncMusclePanel(state);
		syncScene(state);
		syncFilterChips(state);
		syncLabelToggle(state);
		syncRoutine(state);
	});
}

// ================= Sincronizadores =================

type State = ReturnType<typeof store.get>;

function syncScene(state: State): void {
	const scene = currentScene();
	if (!scene) return;

	scene.setSelected(state.selectedMuscleId);
	scene.setLabelsVisible(state.labelsVisible);

	// Atenuación: por búsqueda y/o categoría
	let visible: Set<string> | null = null;
	if (state.matchedIds !== null) visible = new Set(state.matchedIds);
	if (state.activeCategory !== null) {
		const inCategory = new Set(
			MUSCLE_DATABASE.filter((m) => m.category === state.activeCategory).map((m) => m.id),
		);
		visible = visible
			? new Set([...visible].filter((id) => inCategory.has(id)))
			: inCategory;
	}
	scene.setDimmed(visible);

	// Pulso solo para coincidencias de búsqueda
	scene.setPulsing(state.matchedIds !== null ? new Set(state.matchedIds) : null);

	scene.setInRoutine(new Set(state.routine));
}

function currentScene(): AnatomyScene | null {
	return sceneRef;
}

function syncFilterChips(state: State): void {
	document.querySelectorAll<HTMLButtonElement>('#region-filter button[data-category]').forEach((btn) => {
		btn.dataset.active = String(btn.dataset.category === state.activeCategory);
	});
}

function syncLabelToggle(state: State): void {
	const toggle = $('label-toggle');
	const pill = $('label-toggle-pill');
	const knob = $('label-toggle-knob');
	const text = $('label-toggle-state');
	toggle.setAttribute('aria-checked', String(state.labelsVisible));
	pill.classList.toggle('bg-primary', state.labelsVisible);
	pill.classList.toggle('bg-surface-container-highest', !state.labelsVisible);
	knob.classList.toggle('translate-x-4', state.labelsVisible);
	knob.classList.toggle('translate-x-0', !state.labelsVisible);
	knob.classList.toggle('bg-on-primary', state.labelsVisible);
	knob.classList.toggle('bg-outline', !state.labelsVisible);
	text.textContent = state.labelsVisible ? 'ON' : 'OFF';
	text.classList.toggle('text-primary', state.labelsVisible);
	text.classList.toggle('text-outline', !state.labelsVisible);
}

// ---------- Panel de músculo ----------

function syncMusclePanel(state: State): void {
	const panel = $('muscle-panel');
	const muscle = state.selectedMuscleId ? muscleById.get(state.selectedMuscleId) : null;

	if (!muscle) {
		panel.classList.add('translate-y-full');
		return;
	}

	fillMusclePanel(muscle, state.routine.includes(muscle.id));
	panel.classList.remove('translate-y-full');
}

function fillMusclePanel(m: Muscle, inRoutine: boolean): void {
	const cat = MUSCLE_CATEGORIES[m.category];

	const catChip = $('mp-category');
	catChip.textContent = cat.label;
	catChip.style.color = cat.color;
	catChip.style.borderColor = cat.color;

	$('mp-title').textContent = m.title;
	$('mp-latin').textContent = m.latin;

	// Descripción anatómica y función
	$('mp-description').replaceChildren(
		...m.description.map((text) => {
			const li = document.createElement('li');
			li.className = 'flex gap-2';
			const marker = document.createElement('span');
			marker.className = 'mt-2 h-1 w-1 shrink-0 bg-secondary';
			marker.setAttribute('aria-hidden', 'true');
			const p = document.createElement('p');
			p.textContent = text;
			li.append(marker, p);
			return li;
		}),
	);

	// Equipamiento y elementos necesarios
	$('mp-equipment').replaceChildren(
		...m.equipment.map((item) => {
			const li = document.createElement('li');
			li.className = 'chip normal-case whitespace-normal';
			li.textContent = item;
			return li;
		}),
	);

	// Ejercicios de gimnasio
	$('mp-exercises').replaceChildren(
		...m.exercises.map((ex, i) => {
			const li = document.createElement('li');
			li.className = 'glass-panel p-2.5';

			const name = document.createElement('p');
			name.className = 'font-mono text-xs font-bold text-on-surface';
			name.textContent = `${i + 1}. ${ex.name}`;

			li.append(
				name,
				exerciseMeta('Equipamiento', ex.equipment),
				exerciseMeta('Músculos', ex.muscles),
				exerciseMeta('Técnica', ex.technique),
			);
			return li;
		}),
	);

	// Consejos de entrenamiento
	$('mp-tips').replaceChildren(
		...m.tips.map((tip) => {
			const li = document.createElement('li');
			li.className = 'flex gap-2';
			const marker = document.createElement('span');
			marker.className = 'mt-1.5 h-1 w-1 shrink-0 bg-primary';
			marker.setAttribute('aria-hidden', 'true');
			const p = document.createElement('p');
			p.textContent = tip;
			li.append(marker, p);
			return li;
		}),
	);

	const btn = $('mp-routine-btn') as HTMLButtonElement;
	btn.textContent = inRoutine ? '✓ En rutina — Quitar' : 'Añadir a rutina';
}

/** Fila de metadatos de un ejercicio: etiqueta mono + valor */
function exerciseMeta(label: string, value: string): HTMLElement {
	const row = document.createElement('p');
	row.className = 'mt-1 text-xs leading-relaxed text-on-surface-variant';

	const tag = document.createElement('span');
	tag.className = 'font-mono text-[0.625rem] font-bold tracking-widest text-secondary uppercase';
	tag.textContent = `${label}: `;

	const text = document.createElement('span');
	text.textContent = value;

	row.append(tag, text);
	return row;
}

// ---------- Rutina ----------

function syncRoutine(state: State): void {
	const count = $('routine-count');
	count.textContent = String(state.routine.length);
	count.classList.toggle('hidden', state.routine.length === 0);
	count.classList.toggle('flex', state.routine.length > 0);

	$('routine-panel').classList.toggle('translate-y-full', !state.routineOpen);

	$('rb-subtitle').textContent =
		state.routine.length === 0
			? ''
			: `${state.routine.length} ${state.routine.length === 1 ? 'músculo' : 'músculos'}`;

	$('rb-empty').classList.toggle('hidden', state.routine.length > 0);

	($('rb-copy') as HTMLButtonElement).disabled = state.routine.length === 0;

	const list = $('rb-list');
	list.replaceChildren(
		...state.routine.map((id) => {
			const m = muscleById.get(id)!;
			const li = document.createElement('li');
			const accent = MUSCLE_CATEGORIES[m.category].color;
			li.className = 'group flex items-center gap-3 py-2.5';
			li.style.borderLeft = `2px solid ${accent}`;
			li.style.paddingLeft = '0.75rem';

			const info = document.createElement('div');
			info.className = 'min-w-0 flex-1';

			const title = document.createElement('p');
			title.className = 'truncate text-sm font-bold text-on-surface';
			title.textContent = m.title;

			const meta = document.createElement('p');
			meta.className = 'font-mono text-[0.625rem] tracking-widest text-on-surface-variant uppercase';
			meta.textContent = `${MUSCLE_CATEGORIES[m.category].label} · ${m.exercises.length} ejercicios`;

			info.append(title, meta);

			const remove = document.createElement('button');
			remove.type = 'button';
			remove.dataset.remove = id;
			remove.setAttribute('aria-label', `Quitar ${m.title} de la rutina`);
			remove.className = 'btn-secondary shrink-0 px-2 py-1';
			remove.textContent = '✕';

			li.append(info, remove);
			return li;
		}),
	);
}

async function copyRoutineToClipboard(): Promise<void> {
	const { routine } = store.get();
	if (routine.length === 0) return;

	const lines: string[] = ['MI RUTINA — MAPA ANATÓMICO ITAN GYM', ''];

	routine.forEach((id, i) => {
		const m = muscleById.get(id)!;
		lines.push(`${i + 1}. ${m.title.toUpperCase()} (${m.latin})`);
		lines.push(`   Categoría: ${MUSCLE_CATEGORIES[m.category].label}`);
		for (const ex of m.exercises) {
			lines.push(`   • ${ex.name}`);
		}
		lines.push('');
	});

	const text = lines.join('\n');

	try {
		await navigator.clipboard.writeText(text);
	} catch {
		// Fallback para contextos sin clipboard API
		const ta = document.createElement('textarea');
		ta.value = text;
		ta.style.position = 'fixed';
		ta.style.opacity = '0';
		document.body.appendChild(ta);
		ta.select();
		document.execCommand('copy');
		ta.remove();
	}

	const copied = $('rb-copied');
	copied.classList.remove('hidden');
	setTimeout(() => copied.classList.add('hidden'), 2000);
}
