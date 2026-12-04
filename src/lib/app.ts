import { MUSCLE_CATEGORIES, MUSCLE_DATABASE, type Muscle } from '../data/muscles';
import {
	createExerciseModalController,
	type ExerciseModalController,
} from './exercises/modal-controller';
import { hasExerciseAnimation } from './exercises/registry';
import { readShareCodeFromLocation } from './routine-share';
import { createRoutineShareModal } from './routine-share-modal';
import { searchMuscles } from './search';
import { store, type Routine } from './store';
import { attachHorizontalSwipe, isSwipeClickSuppressed } from './swipe';
import { createAnatomyScene, type AnatomyScene } from './three/scene';

/**
 * Punto de entrada cliente: monta la escena 3D y conecta la UI con el store.
 * Se ejecuta una única vez desde el <script> de index.astro.
 */

const muscleById = new Map(MUSCLE_DATABASE.map((m) => [m.id, m]));

/** Referencia a la escena 3D (null si WebGL falló o aún está cargando) */
let sceneRef: AnatomyScene | null = null;
/** Controlador del modal de animación de ejercicios */
let exerciseModalRef: ExerciseModalController | null = null;
/** Último músculo renderizado en MusclePanel para no reiniciar el scroll al mutar la rutina */
let lastRenderedMuscleId: string | null = null;
/** Limpiadores de gestos swipe activos en MusclePanel */
let swipeCleanups: Array<() => void> = [];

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
		store.set({ routineOpen: true });
	});
	($('mp-routine-select') as HTMLSelectElement).addEventListener('change', (e) => {
		store.setActiveRoutine((e.target as HTMLSelectElement).value);
	});
	$('mp-exercises').addEventListener('click', (e) => {
		const target = e.target as HTMLElement;

		// Botón desktop (+ Añadir / ✓ En rutina): alterna sin abrir el modal
		const toggleBtn = target.closest<HTMLButtonElement>('button[data-toggle-exercise]');
		if (toggleBtn) {
			e.stopPropagation();
			const muscleId = toggleBtn.dataset.muscleId;
			const exerciseIndex = Number(toggleBtn.dataset.exerciseIndex);
			if (muscleId && !Number.isNaN(exerciseIndex)) {
				store.toggleExerciseInRoutine(muscleId, exerciseIndex);
			}
			return;
		}

		// Tap / click en la tarjeta: abre modal si no acaba de terminar un swipe
		const openBtn = target.closest<HTMLButtonElement>('button[data-open-exercise]');
		if (!openBtn) return;

		const row = openBtn.closest<HTMLElement>('.exercise-swipe-row');
		if (row && isSwipeClickSuppressed(row)) return;

		const muscleId = openBtn.dataset.muscleId;
		const exerciseIndex = Number(openBtn.dataset.exerciseIndex);
		if (muscleId && !Number.isNaN(exerciseIndex)) {
			store.selectExercise({ muscleId, exerciseIndex });
		}
	});

	// ---------- Modal de animación de ejercicios ----------
	exerciseModalRef = createExerciseModalController({
		onDismiss() {
			if (store.get().selectedExercise !== null) {
				store.selectExercise(null);
			}
		},
		onToggleRoutine() {
			const sel = store.get().selectedExercise;
			if (sel) {
				store.toggleExerciseInRoutine(sel.muscleId, sel.exerciseIndex);
			}
		},
		onSelectRoutine(routineId) {
			store.setActiveRoutine(routineId);
		},
	});

	// ---------- Rutinas ----------
	const shareModal = createRoutineShareModal();

	$('routine-fab').addEventListener('click', () => {
		store.set({ routineOpen: !store.get().routineOpen });
	});
	$('rb-close').addEventListener('click', () => store.set({ routineOpen: false }));
	$('rb-copy').addEventListener('click', copyRoutineToClipboard);
	$('rb-share-open').addEventListener('click', () => shareModal.openShare());
	$('rb-import-open').addEventListener('click', () => shareModal.openImport());

	const rbNameInput = $('rb-name-input') as HTMLInputElement;
	$('rb-edit-name').addEventListener('click', () => {
		rbNameInput.focus();
		rbNameInput.select();
	});

	rbNameInput.addEventListener('input', () => {
		const trimmed = rbNameInput.value.trim();
		if (trimmed.length > 0) {
			store.renameRoutine(store.get().activeRoutineId, trimmed);
		}
	});

	rbNameInput.addEventListener('keydown', (e) => {
		if (e.key === 'Enter') {
			e.preventDefault();
			rbNameInput.blur();
		} else if (e.key === 'Escape') {
			rbNameInput.value = store.getActiveRoutine().name;
			rbNameInput.blur();
		}
	});

	rbNameInput.addEventListener('blur', () => {
		const active = store.getActiveRoutine();
		store.renameRoutine(active.id, rbNameInput.value);
		rbNameInput.value = store.getActiveRoutine().name;
	});

	$('rb-new-routine').addEventListener('click', () => {
		const created = store.createRoutine();
		rbNameInput.value = created.name;
		rbNameInput.focus();
		rbNameInput.select();
	});

	$('rb-delete-routine').addEventListener('click', () => {
		store.deleteRoutine(store.get().activeRoutineId);
	});

	$('rb-tabs').addEventListener('click', (e) => {
		const tab = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-routine-id]');
		if (tab?.dataset.routineId) {
			store.setActiveRoutine(tab.dataset.routineId);
		}
	});

	$('rb-list').addEventListener('click', (e) => {
		const target = e.target as HTMLElement;
		const removeBtn = target.closest<HTMLButtonElement>('button[data-remove-index]');
		if (removeBtn) {
			const idx = Number(removeBtn.dataset.removeIndex);
			const active = store.getActiveRoutine();
			const entry = active.exercises[idx];
			if (entry) {
				store.removeExerciseFromRoutine(entry.muscleId, entry.exerciseIndex);
			}
			return;
		}

		const openBtn = target.closest<HTMLButtonElement>('button[data-open-exercise]');
		if (openBtn) {
			const muscleId = openBtn.dataset.muscleId;
			const exerciseIndex = Number(openBtn.dataset.exerciseIndex);
			if (muscleId && !Number.isNaN(exerciseIndex)) {
				store.selectExercise({ muscleId, exerciseIndex });
			}
		}
	});

	// ---------- Sincronización store -> UI/escena ----------
	// syncMusclePanel va primero: la escena lee la altura del bottom sheet
	// (getBottomOcclusion) para encuadrar el músculo en la zona visible.
	function syncAll(state: State): void {
		syncMusclePanel(state);
		syncExerciseModal(state);
		syncScene(state);
		syncFilterChips(state);
		syncLabelToggle(state);
		syncRoutine(state);
	}

	store.subscribe(syncAll);
	syncAll(store.get());

	// Si se abrió un enlace compartido (#rutina=ITAN1-...), abrir modal de importación prellenado
	const incomingShareCode = readShareCodeFromLocation();
	if (incomingShareCode) {
		shareModal.openImport(incomingShareCode);
	}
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

	const activeRoutine = store.getActiveRoutine(state);
	scene.setInRoutine(new Set(activeRoutine.exercises.map((e) => e.muscleId)));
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

function populateRoutineSelect(
	selectEl: HTMLSelectElement,
	routines: readonly Routine[],
	activeRoutineId: string,
): void {
	selectEl.replaceChildren(
		...routines.map((r) => {
			const opt = document.createElement('option');
			opt.value = r.id;
			opt.textContent = `${r.name} (${r.exercises.length})`;
			return opt;
		}),
	);
	selectEl.value = activeRoutineId;
}

// ---------- Panel de músculo ----------

function clearSwipeListeners(): void {
	for (const cleanup of swipeCleanups) cleanup();
	swipeCleanups = [];
}

function syncMusclePanel(state: State): void {
	const panel = $('muscle-panel');
	const muscle = state.selectedMuscleId ? muscleById.get(state.selectedMuscleId) : null;

	if (!muscle) {
		panel.classList.add('translate-y-full');
		clearSwipeListeners();
		lastRenderedMuscleId = null;
		return;
	}

	if (lastRenderedMuscleId !== muscle.id) {
		fillMusclePanel(muscle);
		lastRenderedMuscleId = muscle.id;
	}

	syncMusclePanelRoutineState(muscle, state);
	panel.classList.toggle('translate-y-full', state.routineOpen);
}

function syncMusclePanelRoutineState(muscle: Muscle, state: State): void {
	const activeRoutine = store.getActiveRoutine(state);
	const routineSelect = $('mp-routine-select') as HTMLSelectElement;
	populateRoutineSelect(routineSelect, state.routines, activeRoutine.id);

	const inRoutineIndices = new Set(
		activeRoutine.exercises
			.filter((ex) => ex.muscleId === muscle.id)
			.map((ex) => ex.exerciseIndex),
	);

	const rows = $('mp-exercises').querySelectorAll<HTMLElement>('.exercise-swipe-row');
	rows.forEach((row) => {
		const card = row.querySelector<HTMLElement>('.exercise-card');
		if (!card) return;
		const exerciseIndex = Number(card.dataset.exerciseIndex);
		const inRoutine = inRoutineIndices.has(exerciseIndex);
		const exerciseName = muscle.exercises[exerciseIndex]?.name ?? 'ejercicio';

		card.dataset.inRoutine = String(inRoutine);

		const badge = row.querySelector<HTMLElement>('.exercise-routine-badge');
		if (badge) {
			badge.classList.toggle('hidden', !inRoutine);
		}

		const addBg = row.querySelector<HTMLElement>('.exercise-swipe-bg--add');
		if (addBg) {
			addBg.textContent = inRoutine ? '✓ Ya en rutina' : '+ Añadir a rutina';
		}

		const toggleBtn = row.querySelector<HTMLButtonElement>('button[data-toggle-exercise]');
		if (toggleBtn) {
			toggleBtn.dataset.inRoutine = String(inRoutine);
			toggleBtn.textContent = inRoutine ? '✓ En rutina' : '+ Añadir';
			toggleBtn.setAttribute('aria-pressed', String(inRoutine));
			toggleBtn.setAttribute(
				'aria-label',
				inRoutine
					? `Quitar ${exerciseName} de ${activeRoutine.name}`
					: `Añadir ${exerciseName} a ${activeRoutine.name}`,
			);
		}
	});

	const footerBtn = $('mp-routine-btn') as HTMLButtonElement;
	const muscleCount = inRoutineIndices.size;
	const totalCount = activeRoutine.exercises.length;
	footerBtn.textContent =
		muscleCount > 0
			? `Ver "${activeRoutine.name}" (${muscleCount} aquí · ${totalCount} total)`
			: `Ver "${activeRoutine.name}" (${totalCount} ${totalCount === 1 ? 'ejercicio' : 'ejercicios'})`;
}

// ---------- Modal de ejercicio ----------

function syncExerciseModal(state: State): void {
	if (!exerciseModalRef) return;
	const sel = state.selectedExercise;
	if (!sel) {
		exerciseModalRef.close();
		return;
	}
	const muscle = muscleById.get(sel.muscleId);
	const exercise = muscle?.exercises[sel.exerciseIndex];
	if (!muscle || !exercise) {
		exerciseModalRef.close();
		return;
	}
	exerciseModalRef.open(muscle, exercise, sel.exerciseIndex);
	const inRoutine = store.isExerciseInRoutine(sel.muscleId, sel.exerciseIndex);
	exerciseModalRef.syncRoutineControls(state.routines, state.activeRoutineId, inRoutine);
}

function fillMusclePanel(m: Muscle): void {
	clearSwipeListeners();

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

	// Ejercicios de gimnasio (tarjetas con swipe táctil en móvil + botón en desktop)
	$('mp-exercises').replaceChildren(
		...m.exercises.map((ex, i) => {
			const li = document.createElement('li');
			li.className = 'exercise-swipe-row';

			const addBg = document.createElement('div');
			addBg.className = 'exercise-swipe-bg exercise-swipe-bg--add';
			addBg.setAttribute('aria-hidden', 'true');
			addBg.textContent = '+ Añadir a rutina';

			const removeBg = document.createElement('div');
			removeBg.className = 'exercise-swipe-bg exercise-swipe-bg--remove';
			removeBg.setAttribute('aria-hidden', 'true');
			removeBg.textContent = '✕ Quitar de rutina';

			const card = document.createElement('div');
			card.className = 'glass-panel exercise-card flex items-stretch gap-2 p-2.5';
			card.dataset.muscleId = m.id;
			card.dataset.exerciseIndex = String(i);

			const openBtn = document.createElement('button');
			openBtn.type = 'button';
			openBtn.dataset.openExercise = 'true';
			openBtn.dataset.muscleId = m.id;
			openBtn.dataset.exerciseIndex = String(i);
			openBtn.className = 'min-w-0 flex-1 cursor-pointer text-left focus:outline-none';

			const animated = hasExerciseAnimation(ex.animationId);

			const header = document.createElement('div');
			header.className = 'flex items-start justify-between gap-2';

			const name = document.createElement('p');
			name.className = 'font-mono text-xs font-bold text-on-surface';
			name.textContent = `${i + 1}. ${ex.name}`;

			const badges = document.createElement('div');
			badges.className = 'flex shrink-0 items-center gap-1';

			const routineBadge = document.createElement('span');
			routineBadge.className =
				'chip exercise-routine-badge hidden border-primary/80 bg-primary/15 text-primary';
			routineBadge.textContent = '✓ RUTINA';

			const animBadge = document.createElement('span');
			animBadge.className = animated
				? 'chip border-primary/70 text-primary'
				: 'chip text-outline';
			animBadge.textContent = animated ? '▶ ANIMAR' : 'PRÓXIMAMENTE';

			badges.append(routineBadge, animBadge);
			header.append(name, badges);

			openBtn.append(
				header,
				exerciseMeta('Equipamiento', ex.equipment),
				exerciseMeta('Músculos', ex.muscles),
				exerciseMeta('Técnica', ex.technique),
			);

			const toggleBtn = document.createElement('button');
			toggleBtn.type = 'button';
			toggleBtn.dataset.toggleExercise = 'true';
			toggleBtn.dataset.muscleId = m.id;
			toggleBtn.dataset.exerciseIndex = String(i);
			toggleBtn.className = 'exercise-desktop-btn shrink-0 self-center';
			toggleBtn.textContent = '+ Añadir';

			card.append(openBtn, toggleBtn);
			li.append(addBg, removeBg, card);

			swipeCleanups.push(
				attachHorizontalSwipe(li, card, {
					onSwipeRight: () => store.addExerciseToRoutine(m.id, i),
					onSwipeLeft: () => store.removeExerciseFromRoutine(m.id, i),
				}),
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

// ---------- Rutinas ----------

function syncRoutine(state: State): void {
	const activeRoutine = store.getActiveRoutine(state);
	const exerciseCount = activeRoutine.exercises.length;

	const count = $('routine-count');
	count.textContent = String(exerciseCount);
	count.classList.toggle('hidden', exerciseCount === 0);
	count.classList.toggle('flex', exerciseCount > 0);

	const fabHidden = state.routineOpen || state.selectedMuscleId !== null;
	const fab = $('routine-fab');
	fab.classList.toggle('opacity-0', fabHidden);
	fab.classList.toggle('pointer-events-none', fabHidden);
	fab.classList.toggle('pointer-events-auto', !fabHidden);

	$('routine-panel').classList.toggle('translate-y-full', !state.routineOpen);

	const nameInput = $('rb-name-input') as HTMLInputElement;
	if (document.activeElement !== nameInput && nameInput.value !== activeRoutine.name) {
		nameInput.value = activeRoutine.name;
	}

	const deleteBtn = $('rb-delete-routine');
	const deleteLabel =
		state.routines.length > 1
			? `Eliminar rutina ${activeRoutine.name}`
			: `Vaciar rutina ${activeRoutine.name}`;
	deleteBtn.setAttribute('aria-label', deleteLabel);
	deleteBtn.setAttribute('title', deleteLabel);

	$('rb-tabs').replaceChildren(
		...state.routines.map((r) => {
			const btn = document.createElement('button');
			btn.type = 'button';
			btn.role = 'tab';
			btn.dataset.routineId = r.id;
			const isActive = r.id === activeRoutine.id;
			btn.dataset.active = String(isActive);
			btn.setAttribute('aria-selected', String(isActive));
			btn.className = 'chip shrink-0 cursor-pointer transition-colors';
			btn.textContent = `${r.name} (${r.exercises.length})`;
			return btn;
		}),
	);

	const distinctMuscles = new Set(activeRoutine.exercises.map((e) => e.muscleId)).size;
	$('rb-subtitle').textContent =
		exerciseCount === 0
			? 'Sin ejercicios seleccionados'
			: `${exerciseCount} ${exerciseCount === 1 ? 'ejercicio' : 'ejercicios'} · ${distinctMuscles} ${distinctMuscles === 1 ? 'músculo' : 'músculos'}`;

	$('rb-empty').classList.toggle('hidden', exerciseCount > 0);
	($('rb-copy') as HTMLButtonElement).disabled = exerciseCount === 0;

	const list = $('rb-list');
	list.replaceChildren(
		...activeRoutine.exercises.map((entry, idx) => {
			const m = muscleById.get(entry.muscleId);
			const ex = m?.exercises[entry.exerciseIndex];
			if (!m || !ex) return document.createDocumentFragment();

			const li = document.createElement('li');
			const accent = MUSCLE_CATEGORIES[m.category].color;
			li.className = 'group flex items-center gap-3 py-2.5';
			li.style.borderLeft = `2px solid ${accent}`;
			li.style.paddingLeft = '0.75rem';

			const openBtn = document.createElement('button');
			openBtn.type = 'button';
			openBtn.dataset.openExercise = 'true';
			openBtn.dataset.muscleId = entry.muscleId;
			openBtn.dataset.exerciseIndex = String(entry.exerciseIndex);
			openBtn.className = 'min-w-0 flex-1 cursor-pointer text-left';

			const title = document.createElement('p');
			title.className = 'truncate text-sm font-bold text-on-surface';
			title.textContent = `${idx + 1}. ${ex.name}`;

			const meta = document.createElement('p');
			meta.className =
				'font-mono text-[0.625rem] tracking-widest text-on-surface-variant uppercase';
			meta.textContent = `${m.title} · ${MUSCLE_CATEGORIES[m.category].label}`;

			openBtn.append(title, meta);

			const remove = document.createElement('button');
			remove.type = 'button';
			remove.dataset.removeIndex = String(idx);
			remove.setAttribute('aria-label', `Quitar ${ex.name} de la rutina`);
			remove.className = 'btn-secondary shrink-0 px-2 py-1';
			remove.textContent = '✕';

			li.append(openBtn, remove);
			return li;
		}),
	);
}

async function copyRoutineToClipboard(): Promise<void> {
	const activeRoutine = store.getActiveRoutine();
	if (activeRoutine.exercises.length === 0) return;

	const lines: string[] = [
		`${activeRoutine.name.toUpperCase()} — MAPA ANATÓMICO ITAN GYM`,
		'',
	];

	activeRoutine.exercises.forEach((entry, i) => {
		const m = muscleById.get(entry.muscleId);
		const ex = m?.exercises[entry.exerciseIndex];
		if (!m || !ex) return;
		lines.push(`${i + 1}. ${ex.name} (${m.title} · ${MUSCLE_CATEGORIES[m.category].label})`);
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
