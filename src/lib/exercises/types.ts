/**
 * Contrato común para las animaciones biomecánicas 2D (SVG) de ejercicios.
 * Cada ejercicio registrado implementa `ExerciseAnimation` para ser reproducido
 * por `ExercisePlayer` con control de velocidad, pausa, scrubbing y fases en vivo.
 */

export type PhaseEmphasis = 'primary' | 'secondary' | 'neutral';

export interface ExercisePhase {
	id: string;
	/** Etiqueta corta en mayúsculas para el badge HUD (ej. "EXCÉNTRICA") */
	label: string;
	/** Inicio normalizado dentro del ciclo [0, 1) */
	start: number;
	/** Fin normalizado dentro del ciclo (0, 1] */
	end: number;
	/** Indicación técnica corta mostrada en vivo durante esta fase */
	cue: string;
	/** Acento visual para el badge de fase */
	emphasis: PhaseEmphasis;
}

export interface ExerciseSceneHandle {
	/** Actualiza el SVG para el progreso normalizado `t` en [0, 1] */
	render(t: number, phase: ExercisePhase): void;
	/** Limpieza opcional al desmontar la animación */
	destroy?(): void;
}

export interface ExerciseAnimation {
	id: string;
	/** Duración de 1 repetición completa a velocidad 1x (ms) */
	durationMs: number;
	/** ViewBox SVG (por defecto "0 0 400 250") */
	viewBox: string;
	/** Progreso inicial [0, 1] cuando el usuario prefiere movimiento reducido */
	staticPreviewT: number;
	/** Fases ordenadas cubriendo [0, 1] */
	phases: ExercisePhase[];
	/** Construye la escena SVG inicial y devuelve el controlador por frame */
	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle;
}

export type PlaybackSpeed = 0.5 | 1 | 1.5;

export interface PlayerFrameInfo {
	progress: number;
	phase: ExercisePhase;
	reps: number;
}

export interface PlayerStateInfo {
	playing: boolean;
	speed: PlaybackSpeed;
}
