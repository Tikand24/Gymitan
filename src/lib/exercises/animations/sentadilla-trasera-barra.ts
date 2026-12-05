import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	setAttrs,
	svgEl,
	type Vec2,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista lateral, sentadilla trasera con barra)
const ANKLE: Vec2 = { x: 194, y: 213 };
const SHIN_LEN = 46;
const THIGH_LEN = 48;
const TORSO_LEN = 58;

// Ángulos respecto a la vertical (0° = arriba, + = adelante/derecha, - = atrás/izquierda)
const SHIN_DEG_TOP = 4;
const SHIN_DEG_BOTTOM = 34;
const THIGH_DEG_TOP = -8;
const THIGH_DEG_BOTTOM = -102;
const TORSO_DEG_TOP = 8;
const TORSO_DEG_BOTTOM = 38;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0,
		end: 0.44,
		cue: 'Desciende controlado flexionando rodillas y cadera a la vez con la barra sobre el mediopié.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'PROFUNDIDAD',
		start: 0.44,
		end: 0.56,
		cue: 'Rompe el paralelo manteniendo la columna neutra, el core firme y los talones pegados al suelo.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EMPUJE',
		start: 0.56,
		end: 0.88,
		cue: 'Empuja el suelo con toda la planta extendiendo rodillas y cadera al unísono sin perder verticalidad.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.88,
		end: 1.0,
		cue: 'Extiende por completo con glúteos y cuádriceps activos antes de la siguiente repetición.',
		emphasis: 'neutral',
	},
];

/** 0 = erguido arriba, 1 = profundidad bajo el paralelo */
function computeDepth(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.56) / 0.32);
	return 0;
}

function pointFromVertical(origin: Vec2, len: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.sin(rad) * len,
		y: origin.y - Math.cos(rad) * len,
	};
}

function computePose(depth: number): {
	knee: Vec2;
	hip: Vec2;
	shoulder: Vec2;
	bar: Vec2;
	torsoDeg: number;
} {
	const shinDeg = lerp(SHIN_DEG_TOP, SHIN_DEG_BOTTOM, depth);
	const thighDeg = lerp(THIGH_DEG_TOP, THIGH_DEG_BOTTOM, depth);
	const torsoDeg = lerp(TORSO_DEG_TOP, TORSO_DEG_BOTTOM, depth);

	const knee = pointFromVertical(ANKLE, SHIN_LEN, shinDeg);
	const hip = pointFromVertical(knee, THIGH_LEN, thighDeg);
	const shoulder = pointFromVertical(hip, TORSO_LEN, torsoDeg);

	// Barra apoyada sobre el trapecio superior (ligeramente detrás del eje del hombro)
	const torsoRad = (torsoDeg * Math.PI) / 180;
	const bar: Vec2 = {
		x: shoulder.x - Math.cos(torsoRad) * 6,
		y: shoulder.y - Math.sin(torsoRad) * 6 - 1,
	};

	return { knee, hip, shoulder, bar, torsoDeg };
}

export const sentadillaTraseraBarraAnimation: ExerciseAnimation = {
	id: 'sentadilla-trasera-barra',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.5,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de sentadilla trasera con barra en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías técnicas (trayectoria vertical de barra + línea de paralelo) ----------
		const poseTop = computePose(0);
		const poseBottom = computePose(1);
		const barGuideX = (poseTop.bar.x + poseBottom.bar.x) / 2;

		svg.append(
			// Trayectoria vertical de la barra sobre el mediopié
			svgEl('line', {
				x1: barGuideX,
				y1: poseTop.bar.y,
				x2: barGuideX,
				y2: poseBottom.bar.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: barGuideX,
				cy: poseTop.bar.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: barGuideX,
				cy: poseBottom.bar.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.78,
			}),
			// Referencia horizontal de profundidad paralela a la rodilla
			svgEl('line', {
				x1: 136,
				y1: poseBottom.knee.y,
				x2: 248,
				y2: poseBottom.knee.y,
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
		);

		const parallelTag = svgEl('text', {
			x: 136,
			y: poseBottom.knee.y - 4,
			fill: 'rgba(196,201,172,0.5)',
			'font-family': 'Space Mono, monospace',
			'font-size': 6,
			'letter-spacing': '0.08em',
		});
		parallelTag.textContent = 'PARALELO';
		svg.append(parallelTag);

		// ---------- 2. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-back-squat' });

		// Pierna trasera (profundidad)
		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Pierna delantera (espinilla + muslo)
		const shin = svgEl('line', {
			x1: poseTop.knee.x,
			y1: poseTop.knee.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: '#252525',
			'stroke-width': 12,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: poseTop.knee.x,
			y1: poseTop.knee.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const thigh = svgEl('line', {
			x1: poseTop.hip.x,
			y1: poseTop.hip.y,
			x2: poseTop.knee.x,
			y2: poseTop.knee.y,
			stroke: '#282828',
			'stroke-width': 16.5,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: poseTop.hip.x,
			y1: poseTop.hip.y,
			x2: poseTop.knee.x,
			y2: poseTop.knee.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		// Pie fijo en el suelo
		const foot = svgEl('path', {
			d: `M ${ANKLE.x - 8} ${ANKLE.y} L ${ANKLE.x + 8} ${ANKLE.y} L ${ANKLE.x + 24} ${FLOOR_Y - 3} L ${ANKLE.x + 24} ${FLOOR_Y} L ${ANKLE.x - 9} ${FLOOR_Y} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.1,
		});

		// ---------- 3. Resaltado muscular: Cuádriceps (cara anterior del muslo) + Glúteo ----------
		const quadGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const quadShape = svgEl('path', {
			d: `M 6 -5 C 16 -12, 32 -11, ${THIGH_LEN - 5} -6 C ${THIGH_LEN - 6} -1, 30 0, 16 0 C 9 0, 5 -2, 6 -5 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const quadFibers = svgEl('path', {
			d: `M 10 -5 Q 24 -9 ${THIGH_LEN - 8} -5 M 13 -3 Q 24 -5 ${THIGH_LEN - 9} -3`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		quadGroup.append(quadShape, quadFibers);

		const gluteGlow = svgEl('circle', {
			cx: poseTop.hip.x - 6,
			cy: poseTop.hip.y + 2,
			r: 9.5,
			fill: accentColor,
			'fill-opacity': 0.22,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});

		// Torso rígido (columna neutra) rotando desde la cadera
		const torsoGroup = svgEl('g', { id: 'back-squat-torso' });
		torsoGroup.append(
			svgEl('path', {
				d: 'M -10 4 C -11 -16, -9 -40, -7 -58 C -1 -64, 10 -62, 11 -52 C 11 -34, 10 -12, 9 4 C 5 10, -7 10, -10 4 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Línea de columna neutra
			svgEl('line', {
				x1: -4,
				y1: -4,
				x2: -3,
				y2: -54,
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Cuello y cabeza alineados con el torso
			svgEl('line', {
				x1: 1,
				y1: -60,
				x2: 2,
				y2: -69,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 3,
				cy: -80,
				r: 11,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Brazo doblado sujetando la barra sobre el trapecio
			svgEl('path', {
				d: 'M 2 -54 L -11 -36 L -6 -59',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 2 -54 L -11 -36 L -6 -59',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		const hipJoint = svgEl('circle', {
			cx: poseTop.hip.x,
			cy: poseTop.hip.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const kneeJoint = svgEl('circle', {
			cx: poseTop.knee.x,
			cy: poseTop.knee.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const shoulderJoint = svgEl('circle', {
			cx: poseTop.shoulder.x,
			cy: poseTop.shoulder.y,
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			backLeg,
			shin,
			shinBone,
			thigh,
			thighBone,
			foot,
			gluteGlow,
			quadGroup,
			torsoGroup,
			hipJoint,
			kneeJoint,
			shoulderJoint,
		);
		svg.append(athlete);

		// ---------- 4. Barra olímpica y disco (vista lateral) ----------
		const barbellGroup = svgEl('g', { id: 'back-squat-barbell' });
		barbellGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 19,
				fill: 'rgba(20,20,20,0.88)',
				stroke: 'rgba(229,226,225,0.65)',
				'stroke-width': 2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 13,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 4,
				fill: '#e5e2e1',
				stroke: '#0e0e0e',
				'stroke-width': 1.2,
			}),
		);
		const plateText = svgEl('text', {
			x: 0,
			y: -13.8,
			'text-anchor': 'middle',
			fill: 'rgba(229,226,225,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 4.6,
			'font-weight': 700,
		});
		plateText.textContent = '20KG';
		barbellGroup.append(plateText);
		svg.append(barbellGroup);

		// ---------- 5. Vector de fuerza vertical ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -10 0 L 10 0 M 4 -4.5 L 10 0 L 4 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 6. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · DOMINANTE DE RODILLA · SENTADILLA TRASERA';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const { knee, hip, shoulder, bar, torsoDeg } = computePose(depth);

				setAttrs(shin, { x1: knee.x, y1: knee.y });
				setAttrs(shinBone, { x1: knee.x, y1: knee.y });
				setAttrs(thigh, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(thighBone, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });

				backLeg.setAttribute(
					'd',
					`M ${(hip.x - 5).toFixed(1)} ${(hip.y + 1).toFixed(1)} L ${(knee.x - 5).toFixed(1)} ${(knee.y + 1).toFixed(1)} L ${ANKLE.x - 5} ${ANKLE.y}`,
				);

				torsoGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${torsoDeg.toFixed(1)})`,
				);

				barbellGroup.setAttribute(
					'transform',
					`translate(${bar.x.toFixed(1)} ${bar.y.toFixed(1)})`,
				);

				// Orientar resaltado de cuádriceps sobre la cara anterior del muslo
				const thighAngleDeg = (Math.atan2(knee.y - hip.y, knee.x - hip.x) * 180) / Math.PI;
				quadGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${thighAngleDeg.toFixed(1)})`,
				);
				setAttrs(gluteGlow, { cx: hip.x - 6, cy: hip.y + 2 });

				// Activación muscular (pico en profundidad y empuje concéntrico)
				const phaseBoost = phase.id === 'bottom' ? 0.18 : phase.id === 'concentric' ? 0.16 : 0;
				const activation = clamp(0.18 + depth * 0.7 + phaseBoost, 0.18, 1);
				quadShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				quadShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				quadFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));
				gluteGlow.setAttribute('fill-opacity', (0.12 + activation * 0.36).toFixed(2));

				// Vector de fuerza vertical
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${(bar.x + 32).toFixed(1)} ${bar.y.toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'bottom');
			},
		};
	},
};
