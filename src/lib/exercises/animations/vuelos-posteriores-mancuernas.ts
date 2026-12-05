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

// Geometría biomecánica (vista 3/4 lateral con bisagra de cadera, torso casi paralelo al suelo)
const HIP: Vec2 = { x: 140, y: 132 };
const SHOULDER_NEAR: Vec2 = { x: 214, y: 112 };
const SHOULDER_FAR: Vec2 = { x: 224, y: 108 };
const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

// Ángulos SVG (+X derecha, +Y abajo):
// Brazo cercano barre desde colgando abajo (90°) hacia atrás y arriba (164°)
const START_DEG_NEAR = 90;
const END_DEG_NEAR = 164;
// Brazo lejano (perspectiva 3/4) se abre hacia el lado opuesto (84° -> 16°)
const START_DEG_FAR = 84;
const END_DEG_FAR = 16;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'APERTURA',
		start: 0,
		end: 0.42,
		cue: 'Abre los brazos en arco amplio hacia afuera y atrás con los codos ligeramente flexionados.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Pausa breve a la altura de los hombros apretando el deltoides posterior sin encoger el cuello.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende las mancuernas con control manteniendo la columna neutra y el torso fijo.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Detén el descenso bajo el pecho sin balancear la cadera ni perder la tensión posterior.',
		emphasis: 'neutral',
	},
];

function computeFly(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

function bentArmPoints(
	shoulder: Vec2,
	angleDeg: number,
	elbowOffsetDeg: number,
): { elbow: Vec2; hand: Vec2 } {
	const rad1 = (angleDeg * Math.PI) / 180;
	const elbow: Vec2 = {
		x: shoulder.x + Math.cos(rad1) * UPPER_ARM_LEN,
		y: shoulder.y + Math.sin(rad1) * UPPER_ARM_LEN,
	};
	const rad2 = ((angleDeg + elbowOffsetDeg) * Math.PI) / 180;
	const hand: Vec2 = {
		x: elbow.x + Math.cos(rad2) * FOREARM_LEN,
		y: elbow.y + Math.sin(rad2) * FOREARM_LEN,
	};
	return { elbow, hand };
}

export const vuelosPosterioresMancuernasAnimation: ExerciseAnimation = {
	id: 'vuelos-posteriores-mancuernas',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.49,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de vuelos posteriores con mancuernas en bisagra de cadera',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías de arco posterior ----------
		const pStartNear = bentArmPoints(SHOULDER_NEAR, START_DEG_NEAR, -14).hand;
		const pEndNear = bentArmPoints(SHOULDER_NEAR, END_DEG_NEAR, -14).hand;
		const pStartFar = bentArmPoints(SHOULDER_FAR, START_DEG_FAR, 14).hand;
		const pEndFar = bentArmPoints(SHOULDER_FAR, END_DEG_FAR, 14).hand;
		const arcR = UPPER_ARM_LEN + FOREARM_LEN - 2;

		svg.append(
			// Arco brazo lejano (profundidad)
			svgEl('path', {
				d: `M ${pStartFar.x.toFixed(1)} ${pStartFar.y.toFixed(1)} A ${arcR} ${arcR} 0 0 0 ${pEndFar.x.toFixed(1)} ${pEndFar.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.2,
				'stroke-width': 1.2,
				'stroke-dasharray': '4 4',
			}),
			// Arco brazo cercano
			svgEl('path', {
				d: `M ${pStartNear.x.toFixed(1)} ${pStartNear.y.toFixed(1)} A ${arcR} ${arcR} 0 0 1 ${pEndNear.x.toFixed(1)} ${pEndNear.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.38,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pStartNear.x, cy: pStartNear.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pEndNear.x, cy: pEndNear.y, r: 2.6, fill: '#abd600', opacity: 0.8 }),
		);

		// ---------- 2. Brazo lejano (detrás del torso para lectura 3/4) ----------
		const farGroup = svgEl('g', { opacity: 0.58 });
		const farUpper = svgEl('line', {
			x1: SHOULDER_FAR.x,
			y1: SHOULDER_FAR.y,
			x2: SHOULDER_FAR.x,
			y2: SHOULDER_FAR.y,
			stroke: '#202020',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const farFore = svgEl('line', {
			x1: SHOULDER_FAR.x,
			y1: SHOULDER_FAR.y,
			x2: SHOULDER_FAR.x,
			y2: SHOULDER_FAR.y,
			stroke: '#1e1e1e',
			'stroke-width': 7.5,
			'stroke-linecap': 'round',
		});
		const farDumbbell = svgEl('g');
		farDumbbell.append(
			svgEl('rect', {
				x: -11,
				y: -4.5,
				width: 5,
				height: 9,
				rx: 1,
				fill: '#171717',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 6,
				y: -4.5,
				width: 5,
				height: 9,
				rx: 1,
				fill: '#171717',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);
		farGroup.append(farUpper, farFore, farDumbbell);
		svg.append(farGroup);

		// ---------- 3. Silueta del atleta en bisagra de cadera ----------
		const athlete = svgEl('g', { id: 'athlete-bent-over' });

		// Pierna trasera (profundidad)
		athlete.append(
			svgEl('path', {
				d: `M ${HIP.x + 8} ${HIP.y + 4} L 164 174 L 154 214`,
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pierna delantera con ligera flexión de rodilla
			svgEl('path', {
				d: `M ${HIP.x} ${HIP.y} L 156 174 L 146 214`,
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${HIP.x} ${HIP.y} L 156 174 L 146 214`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pie delantero
			svgEl('path', {
				d: 'M 139 214 L 154 214 L 169 217 L 169 220 L 138 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 156,
				cy: 174,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			// Torso inclinado casi horizontal con columna neutra
			svgEl('path', {
				d: [
					`M ${HIP.x - 6} ${HIP.y - 8}`,
					`C 164 114, 192 104, 218 102`,
					`C 226 105, 227 118, 218 124`,
					`C 192 128, 166 136, ${HIP.x + 2} ${HIP.y + 10}`,
					`C ${HIP.x - 10} ${HIP.y + 8}, ${HIP.x - 12} ${HIP.y - 2}, ${HIP.x - 6} ${HIP.y - 8} Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Línea guía de columna neutra
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y - 2,
				x2: SHOULDER_NEAR.x,
				y2: SHOULDER_NEAR.y - 2,
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Cuello y cabeza alineados mirando hacia abajo
			svgEl('line', {
				x1: 222,
				y1: 109,
				x2: 234,
				y2: 105,
				stroke: '#282828',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 244,
				cy: 104,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Articulación de cadera
			svgEl('circle', {
				cx: HIP.x,
				cy: HIP.y,
				r: 3,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.1,
			}),
		);

		// ---------- 4. Resaltado muscular: Deltoides posterior ----------
		const rearDeltGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const rearDelt = svgEl('path', {
			d: `M ${SHOULDER_NEAR.x - 14} ${SHOULDER_NEAR.y - 5} C ${SHOULDER_NEAR.x - 6} ${SHOULDER_NEAR.y - 12}, ${SHOULDER_NEAR.x + 8} ${SHOULDER_NEAR.y - 10}, ${SHOULDER_NEAR.x + 9} ${SHOULDER_NEAR.y + 1} C ${SHOULDER_NEAR.x + 1} ${SHOULDER_NEAR.y + 5}, ${SHOULDER_NEAR.x - 10} ${SHOULDER_NEAR.y + 4}, ${SHOULDER_NEAR.x - 14} ${SHOULDER_NEAR.y - 5} Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const rearDeltFibers = svgEl('path', {
			d: `M ${SHOULDER_NEAR.x - 9} ${SHOULDER_NEAR.y - 4} Q ${SHOULDER_NEAR.x - 2} ${SHOULDER_NEAR.y - 6} ${SHOULDER_NEAR.x + 5} ${SHOULDER_NEAR.y - 2} M ${SHOULDER_NEAR.x - 7} ${SHOULDER_NEAR.y} Q ${SHOULDER_NEAR.x} ${SHOULDER_NEAR.y - 2} ${SHOULDER_NEAR.x + 6} ${SHOULDER_NEAR.y + 1}`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		rearDeltGroup.append(rearDelt, rearDeltFibers);
		athlete.append(rearDeltGroup);

		// ---------- 5. Brazo cercano + mancuerna ----------
		const upper = svgEl('line', {
			x1: SHOULDER_NEAR.x,
			y1: SHOULDER_NEAR.y,
			x2: SHOULDER_NEAR.x,
			y2: SHOULDER_NEAR.y,
			stroke: '#2c2c2c',
			'stroke-width': 10,
			'stroke-linecap': 'round',
		});
		const upperBone = svgEl('line', {
			x1: SHOULDER_NEAR.x,
			y1: SHOULDER_NEAR.y,
			x2: SHOULDER_NEAR.x,
			y2: SHOULDER_NEAR.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.25,
			'stroke-linecap': 'round',
		});
		const fore = svgEl('line', {
			x1: SHOULDER_NEAR.x,
			y1: SHOULDER_NEAR.y,
			x2: SHOULDER_NEAR.x,
			y2: SHOULDER_NEAR.y,
			stroke: '#292929',
			'stroke-width': 8.2,
			'stroke-linecap': 'round',
		});
		const foreBone = svgEl('line', {
			x1: SHOULDER_NEAR.x,
			y1: SHOULDER_NEAR.y,
			x2: SHOULDER_NEAR.x,
			y2: SHOULDER_NEAR.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.15,
			'stroke-linecap': 'round',
		});
		const shoulderJoint = svgEl('circle', {
			cx: SHOULDER_NEAR.x,
			cy: SHOULDER_NEAR.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: SHOULDER_NEAR.x,
			cy: SHOULDER_NEAR.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.25,
		});

		const nearDumbbell = svgEl('g');
		nearDumbbell.append(
			svgEl('line', {
				x1: -11,
				y1: 0,
				x2: 11,
				y2: 0,
				stroke: '#e5e2e1',
				'stroke-width': 2.5,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: -14,
				y: -6,
				width: 6,
				height: 12,
				rx: 1.5,
				fill: '#1a1a1a',
				stroke: 'rgba(229,226,225,0.72)',
				'stroke-width': 1.2,
			}),
			svgEl('rect', {
				x: 8,
				y: -6,
				width: 6,
				height: 12,
				rx: 1.5,
				fill: '#1a1a1a',
				stroke: 'rgba(229,226,225,0.72)',
				'stroke-width': 1.2,
			}),
		);

		athlete.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint, nearDumbbell);
		svg.append(athlete);

		// ---------- 6. Vector de fuerza tangencial ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -8 0 L 8 0 M 2 -4 L 8 0 L 2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.9,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 7. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA 3/4 · BISAGRA DE CADERA · DELTOIDES POSTERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const fly = computeFly(t);
				const degNear = lerp(START_DEG_NEAR, END_DEG_NEAR, fly);
				const degFar = lerp(START_DEG_FAR, END_DEG_FAR, fly);

				const pNear = bentArmPoints(SHOULDER_NEAR, degNear, -14);
				const pFar = bentArmPoints(SHOULDER_FAR, degFar, 14);

				setAttrs(farUpper, { x2: pFar.elbow.x, y2: pFar.elbow.y });
				setAttrs(farFore, { x1: pFar.elbow.x, y1: pFar.elbow.y, x2: pFar.hand.x, y2: pFar.hand.y });
				farDumbbell.setAttribute(
					'transform',
					`translate(${pFar.hand.x.toFixed(1)} ${pFar.hand.y.toFixed(1)}) rotate(${(degFar + 90).toFixed(1)})`,
				);

				setAttrs(upper, { x2: pNear.elbow.x, y2: pNear.elbow.y });
				setAttrs(upperBone, { x2: pNear.elbow.x, y2: pNear.elbow.y });
				setAttrs(fore, { x1: pNear.elbow.x, y1: pNear.elbow.y, x2: pNear.hand.x, y2: pNear.hand.y });
				setAttrs(foreBone, { x1: pNear.elbow.x, y1: pNear.elbow.y, x2: pNear.hand.x, y2: pNear.hand.y });
				setAttrs(elbowJoint, { cx: pNear.elbow.x, cy: pNear.elbow.y });
				nearDumbbell.setAttribute(
					'transform',
					`translate(${pNear.hand.x.toFixed(1)} ${pNear.hand.y.toFixed(1)}) rotate(${(degNear - 90).toFixed(1)})`,
				);

				// Activación del deltoides posterior (pico máximo en horizontal)
				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.18 + fly * 0.72 + peakBoost, 0.18, 1);
				rearDelt.setAttribute('fill-opacity', (0.18 + activation * 0.66).toFixed(2));
				rearDelt.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				rearDeltFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const rad = (degNear * Math.PI) / 180;
					const rArrow = arcR + 14;
					const pos: Vec2 = {
						x: SHOULDER_NEAR.x + Math.cos(rad) * rArrow,
						y: SHOULDER_NEAR.y + Math.sin(rad) * rArrow,
					};
					const tangentDeg = isConc ? degNear + 90 : degNear - 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.92' : '0.78');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
