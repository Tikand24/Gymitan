import { MUSCLE_CATEGORIES, type Exercise, type Muscle } from '../../data/muscles';
import type { Routine } from '../store';
import { ExercisePlayer } from './player';
import { getExerciseAnimation } from './registry';
import type { ExercisePhase, PlaybackSpeed } from './types';

function $(id: string): HTMLElement {
	const el = document.getElementById(id);
	if (!el) throw new Error(`Elemento #${id} no encontrado`);
	return el;
}

let supportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
	if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
	if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
		return false;
	}
	const probe = document.createElement('div');
	probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
	document.body.appendChild(probe);
	getComputedStyle(probe).display;
	probe.style.display = 'none';
	supportsDisplayTransition = getComputedStyle(probe).display === 'block';
	probe.remove();
	return supportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
	return Boolean(window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay());
}

async function closeTopLayer(dialog: HTMLDialogElement): Promise<void> {
	if (!dialog.open) return;

	if (!supportsTopLayerExit()) {
		dialog.setAttribute('data-closing', '');
		const animations = dialog.getAnimations({ subtree: true });
		if (animations.length > 0) {
			await Promise.race([
				Promise.allSettled(animations.map((a) => a.finished)),
				new Promise((r) => setTimeout(r, 1000)),
			]);
		}
		if (!dialog.hasAttribute('data-closing')) return;
		dialog.removeAttribute('data-closing');
	}

	if (dialog.open) dialog.close();
}

export interface ExerciseModalCallbacks {
	onDismiss: () => void;
	onToggleRoutine: () => void;
	onSelectRoutine: (routineId: string) => void;
}

export interface ExerciseModalController {
	open(muscle: Muscle, exercise: Exercise, exerciseIndex: number): void;
	syncRoutineControls(
		routines: readonly Routine[],
		activeRoutineId: string,
		inRoutine: boolean,
	): void;
	close(): void;
}

export function createExerciseModalController(
	callbacks: ExerciseModalCallbacks,
): ExerciseModalController {
	const dialog = $('exercise-modal') as HTMLDialogElement;
	const closeBtn = $('em-close');
	const catChip = $('em-category');
	const numChip = $('em-number');
	const titleEl = $('em-title');
	const muscleEl = $('em-muscle');

	const stageSection = $('em-stage');
	const placeholderSection = $('em-placeholder');
	const svg = $('em-svg') as unknown as SVGSVGElement;
	const phaseBadge = $('em-phase-badge');
	const repBadge = $('em-rep-badge');
	const phaseCue = $('em-phase-cue');
	const scrubber = $('em-scrubber') as HTMLInputElement;
	const progressPct = $('em-progress-pct');
	const playBtn = $('em-play-btn') as HTMLButtonElement;
	const speedButtons = Array.from(
		dialog.querySelectorAll<HTMLButtonElement>('button[data-speed]'),
	);

	const equipmentEl = $('em-equipment');
	const musclesEl = $('em-muscles');
	const techniqueEl = $('em-technique');
	const routineSelect = $('em-routine-select') as HTMLSelectElement;
	const routineBtn = $('em-routine-btn') as HTMLButtonElement;

	let player: ExercisePlayer | null = null;
	let currentKey: string | null = null;

	function destroyPlayer(): void {
		if (player) {
			player.destroy();
			player = null;
		}
	}

	function applyPhaseBadge(phase: ExercisePhase, accentColor: string): void {
		phaseBadge.textContent = phase.label;
		if (phase.emphasis === 'primary') {
			phaseBadge.style.color = '#abd600';
			phaseBadge.style.borderColor = '#abd600';
		} else if (phase.emphasis === 'secondary') {
			phaseBadge.style.color = accentColor;
			phaseBadge.style.borderColor = accentColor;
		} else {
			phaseBadge.style.color = '#c4c9ac';
			phaseBadge.style.borderColor = 'rgba(255,255,255,0.2)';
		}
		phaseCue.textContent = phase.cue;
	}

	function syncSpeedButtons(speed: PlaybackSpeed): void {
		for (const btn of speedButtons) {
			btn.dataset.active = String(Number(btn.dataset.speed) === speed);
		}
	}

	// Botón cerrar explícito
	closeBtn.addEventListener('click', () => {
		void closeTopLayer(dialog);
	});

	// Intercepta Esc / close request para animar salida en navegadores sin overlay/display transition
	dialog.addEventListener('cancel', (event) => {
		if (!supportsTopLayerExit()) {
			event.preventDefault();
			void closeTopLayer(dialog);
		}
	});

	// Fallback de light-dismiss para navegadores sin soporte de `closedby` (ej. Safari)
	if (!('closedBy' in HTMLDialogElement.prototype)) {
		dialog.addEventListener('click', (event) => {
			if (event.target !== dialog) return;
			const rect = dialog.getBoundingClientRect();
			const isInside =
				rect.top <= event.clientY &&
				event.clientY <= rect.top + rect.height &&
				rect.left <= event.clientX &&
				event.clientX <= rect.left + rect.width;
			if (isInside) return;
			void closeTopLayer(dialog);
		});
	}

	// Al cerrarse definitivamente el <dialog>, limpia el reproductor y sincroniza el store
	dialog.addEventListener('close', () => {
		dialog.removeAttribute('data-closing');
		destroyPlayer();
		currentKey = null;
		callbacks.onDismiss();
	});

	// Acciones de rutina dentro del modal
	routineBtn.addEventListener('click', () => {
		callbacks.onToggleRoutine();
	});

	routineSelect.addEventListener('change', () => {
		callbacks.onSelectRoutine(routineSelect.value);
	});

	// Controles de reproducción
	playBtn.addEventListener('click', () => {
		player?.toggle();
	});

	for (const btn of speedButtons) {
		btn.addEventListener('click', () => {
			const speed = Number(btn.dataset.speed) as PlaybackSpeed;
			player?.setSpeed(speed);
		});
	}

	scrubber.addEventListener('input', () => {
		if (!player) return;
		player.pause();
		const t = Number(scrubber.value) / 1000;
		player.seek(t);
	});

	return {
		open(muscle, exercise, exerciseIndex) {
			const key = `${muscle.id}:${exerciseIndex}`;
			if (currentKey === key && dialog.open) return;
			currentKey = key;

			destroyPlayer();

			const cat = MUSCLE_CATEGORIES[muscle.category];
			catChip.textContent = cat.label;
			catChip.style.color = cat.color;
			catChip.style.borderColor = cat.color;

			numChip.textContent = `EJERCICIO ${String(exerciseIndex + 1).padStart(2, '0')}`;
			titleEl.textContent = exercise.name;
			muscleEl.textContent = `${muscle.title} · ${muscle.latin}`;

			equipmentEl.textContent = exercise.equipment;
			musclesEl.textContent = exercise.muscles;
			techniqueEl.textContent = exercise.technique;

			const animation = getExerciseAnimation(exercise.animationId);
			if (animation) {
				stageSection.classList.remove('hidden');
				placeholderSection.classList.add('hidden');
				placeholderSection.classList.remove('flex');

				player = new ExercisePlayer(svg, animation, cat.color, {
					onFrame({ progress, phase, reps }) {
						scrubber.value = String(Math.round(progress * 1000));
						progressPct.textContent = `${Math.round(progress * 100)}%`;
						repBadge.textContent = `REP ${String(reps).padStart(2, '0')}`;
						applyPhaseBadge(phase, cat.color);
					},
					onStateChange({ playing, speed }) {
						playBtn.textContent = playing ? '❚❚ Pausar' : '▶ Reproducir';
						syncSpeedButtons(speed);
					},
				});
			} else {
				stageSection.classList.add('hidden');
				placeholderSection.classList.remove('hidden');
				placeholderSection.classList.add('flex');
			}

			dialog.removeAttribute('data-closing');
			if (!dialog.open) {
				dialog.showModal();
			}
		},

		syncRoutineControls(routines, activeRoutineId, inRoutine) {
			routineSelect.replaceChildren(
				...routines.map((r) => {
					const opt = document.createElement('option');
					opt.value = r.id;
					opt.textContent = `${r.name} (${r.exercises.length})`;
					return opt;
				}),
			);
			routineSelect.value = activeRoutineId;

			const active = routines.find((r) => r.id === activeRoutineId) ?? routines[0];
			const routineName = active?.name ?? 'rutina';

			routineBtn.className = inRoutine ? 'btn-danger w-full' : 'btn-primary w-full';
			routineBtn.textContent = inRoutine
				? `✕ Quitar de "${routineName}"`
				: `+ Añadir a "${routineName}"`;
		},

		close() {
			if (dialog.open) {
				void closeTopLayer(dialog);
			}
		},
	};
}
