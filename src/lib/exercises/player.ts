import type {
	ExerciseAnimation,
	ExercisePhase,
	ExerciseSceneHandle,
	PlaybackSpeed,
	PlayerFrameInfo,
	PlayerStateInfo,
} from './types';

export interface ExercisePlayerCallbacks {
	onFrame?: (info: PlayerFrameInfo) => void;
	onStateChange?: (state: PlayerStateInfo) => void;
}

/**
 * Reproductor unificado para cualquier `ExerciseAnimation`.
 * Gestiona el loop `requestAnimationFrame`, velocidad variable, pausa,
 * scrubbing manual y respeto a `prefers-reduced-motion`.
 */
export class ExercisePlayer {
	private animation: ExerciseAnimation;
	private handle: ExerciseSceneHandle;
	private callbacks: ExercisePlayerCallbacks;

	private playing = false;
	private speed: PlaybackSpeed = 1;
	private progress = 0;
	private reps = 1;
	private rafId: number | null = null;
	private lastTimestamp: number | null = null;

	constructor(
		svg: SVGSVGElement,
		animation: ExerciseAnimation,
		accentColor: string,
		callbacks: ExercisePlayerCallbacks = {},
	) {
		this.animation = animation;
		this.callbacks = callbacks;
		this.handle = animation.mount(svg, accentColor);

		const prefersReduced =
			typeof window !== 'undefined' &&
			window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		if (prefersReduced) {
			this.progress = animation.staticPreviewT;
			this.playing = false;
			this.renderCurrent();
			this.emitState();
		} else {
			this.progress = 0;
			this.play();
		}
	}

	private findPhase(t: number): ExercisePhase {
		for (const phase of this.animation.phases) {
			if (t >= phase.start && t < phase.end) return phase;
		}
		return this.animation.phases[this.animation.phases.length - 1];
	}

	private renderCurrent(): void {
		const phase = this.findPhase(this.progress);
		this.handle.render(this.progress, phase);
		this.callbacks.onFrame?.({
			progress: this.progress,
			phase,
			reps: this.reps,
		});
	}

	private emitState(): void {
		this.callbacks.onStateChange?.({
			playing: this.playing,
			speed: this.speed,
		});
	}

	private tick = (timestamp: number): void => {
		if (!this.playing) return;

		if (this.lastTimestamp !== null) {
			const dt = Math.min(timestamp - this.lastTimestamp, 100);
			const next = this.progress + (dt * this.speed) / this.animation.durationMs;
			if (next >= 1) {
				this.progress = next % 1;
				this.reps += 1;
			} else {
				this.progress = next;
			}
		}
		this.lastTimestamp = timestamp;
		this.renderCurrent();
		this.rafId = requestAnimationFrame(this.tick);
	};

	play(): void {
		if (this.playing) return;
		this.playing = true;
		this.lastTimestamp = null;
		this.renderCurrent();
		this.emitState();
		this.rafId = requestAnimationFrame(this.tick);
	}

	pause(): void {
		if (!this.playing) return;
		this.playing = false;
		if (this.rafId !== null) {
			cancelAnimationFrame(this.rafId);
			this.rafId = null;
		}
		this.lastTimestamp = null;
		this.emitState();
	}

	toggle(): void {
		if (this.playing) {
			this.pause();
		} else {
			this.play();
		}
	}

	setSpeed(speed: PlaybackSpeed): void {
		this.speed = speed;
		this.emitState();
	}

	seek(t: number): void {
		this.progress = Math.max(0, Math.min(0.9999, t));
		this.lastTimestamp = null;
		this.renderCurrent();
	}

	destroy(): void {
		this.pause();
		this.handle.destroy?.();
	}
}
