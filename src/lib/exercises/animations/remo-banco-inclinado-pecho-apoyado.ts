import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	setAttrs,
	solve2BoneIK,
	svgEl,
	type Vec2,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista lateral, pecho apoyado en banco inclinado a ~35°)
const SHOULDER: Vec2 = { x: 146, y: 108 };
const UPPER_ARM_LEN = 43;
const FOREARM_LEN = 41;

// Trayectoria de la mancuerna: colgada verticalmente -> tracción hacia la cadera/costillas
const DB_BOTTOM: Vec2 = { x: 146, y: 189 };
const DB_CTRL: Vec2 = { x: 168, y: 172 };
const DB_TOP: Vec2 = { x: 186, y: 146 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0,
		end: 0.4,
		cue: 'Jala las mancuernas llevando los codos hacia atrás y arriba sin despegar el pecho del respaldo.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'RETRACCIÓN',
		start: 0.4,
		end: 0.56,
		cue: 'Junta las escápulas al máximo en la cima para activar romboides, trapecio medio y deltoides posterior.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Desciende con control sintiendo el estiramiento escapular sin soltar la tensión bruscamente.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'PROTRACCIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Deja que los hombros desciendan suavemente abajo antes de iniciar la siguiente tracción.',
		emphasis: 'neutral',
	},
];

function evalRowCurve(u: number): Vec2 {
	const t = clamp(u, 0, 1);
	const inv = 1 - t;
	return {
		x: inv * inv * DB_BOTTOM.x + 2 * inv * t * DB_CTRL.x + t * t * DB_TOP.x,
		y: inv * inv * DB_BOTTOM.y + 2 * inv * t * DB_CTRL.y + t * t * DB_TOP.y,
	};
}

/** 0 = brazos colgando abajo, 1 = tracción máxima arriba */
function computePull(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const remoBancoInclinadoPechoApoyadoAnimation: ExerciseAnimation = {
	id: 'remo-banco-inclinado-pecho-apoyado',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.48,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de remo en banco inclinado con pecho apoyado en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco inclinado (35°) ----------
		const bench = svgEl('g', { id: 'chest-supported-bench' });
		bench.append(
			// Base en el suelo
			svgEl('rect', {
				x: 112,
				y: 211,
				width: 152,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Patas
			svgEl('rect', {
				x: 122,
				y: 176,
				width: 8,
				height: 35,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 244,
				y: 174,
				width: 8,
				height: 37,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			// Larguero horizontal
			svgEl('rect', {
				x: 122,
				y: 174,
				width: 130,
				height: 6,
				fill: '#252525',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Puntal telescópico del respaldo
			svgEl('line', {
				x1: 150,
				y1: 132,
				x2: 172,
				y2: 176,
				stroke: '#353534',
				'stroke-width': 6,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 150,
				y1: 132,
				x2: 172,
				y2: 176,
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
			}),
			// Respaldo acolchado inclinado (~35°)
			svgEl('path', {
				d: 'M 114 114 L 122 103 L 220 171 L 212 182 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Asiento soporte de cadera
			svgEl('path', {
				d: 'M 222 173 L 266 168 L 268 178 L 224 184 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			svgEl('circle', {
				cx: 218,
				cy: 176,
				r: 3.4,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.1,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guía de trayectoria ----------
		svg.append(
			svgEl('path', {
				d: `M ${DB_BOTTOM.x} ${DB_BOTTOM.y} Q ${DB_CTRL.x} ${DB_CTRL.y} ${DB_TOP.x} ${DB_TOP.y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: DB_BOTTOM.x,
				cy: DB_BOTTOM.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: DB_TOP.x,
				cy: DB_TOP.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.75,
			}),
		);

		// ---------- 3. Silueta del atleta (prono, pecho apoyado) ----------
		const athlete = svgEl('g', { id: 'athlete-chest-row' });

		// Pierna trasera (profundidad)
		athlete.append(
			svgEl('path', {
				d: 'M 224 162 L 264 186 L 284 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Cuello y cabeza mirando ligeramente hacia abajo/adelante
		athlete.append(
			svgEl('line', {
				x1: 120,
				y1: 90,
				x2: 134,
				y2: 100,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 112,
				cy: 83,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Torso apoyado boca abajo sobre el respaldo (espalda superior visible arriba)
		athlete.append(
			svgEl('path', {
				d: [
					'M 129 98',
					'C 143 91, 160 94, 178 106',
					'C 194 117, 210 131, 228 148',
					'C 234 155, 230 165, 219 166',
					'L 202 162',
					'C 182 148, 160 132, 134 114',
					'C 126 109, 124 102, 129 98 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Pierna delantera apoyada en el suelo
		athlete.append(
			svgEl('path', {
				d: 'M 222 158 L 262 184 L 278 213',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 222 158 L 262 184 L 278 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 271 213 L 286 213 L 298 217 L 298 220 L 270 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 262,
				cy: 184,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// ---------- 4. Resaltado muscular: Romboides / Trapecio medio ----------
		const backGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const backShape = svgEl('path', {
			d: 'M 140 97 C 154 93, 171 99, 185 112 C 188 117, 184 123, 176 123 C 162 118, 148 110, 140 97 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const backFibers = svgEl('path', {
			d: 'M 146 100 Q 162 103 180 114 M 149 105 Q 163 109 177 119',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		backGroup.append(backShape, backFibers);
		athlete.append(backGroup);

		// ---------- 5. Brazo articulado (2-bone IK) ----------
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const shoulderJoint = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 6. Mancuerna hexagonal ----------
		const dumbbellGroup = svgEl('g', { id: 'row-dumbbell' });
		dumbbellGroup.append(
			svgEl('polygon', {
				points: '0,-14 12,-7 12,7 0,14 -12,7 -12,-7',
				fill: 'rgba(20, 20, 20, 0.88)',
				stroke: 'rgba(229, 226, 225, 0.65)',
				'stroke-width': 1.7,
				'stroke-linejoin': 'round',
			}),
			svgEl('polygon', {
				points: '0,-8.5 7.4,-4.2 7.4,4.2 0,8.5 -7.4,4.2 -7.4,-4.2',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
			}),
			svgEl('circle', { cx: 0, cy: 0, r: 3, fill: '#e5e2e1' }),
		);
		svg.append(dumbbellGroup);

		// ---------- 7. Vector de fuerza ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -10 0 L 10 0 M 4 -4.5 L 10 0 L 4 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.9,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 8. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · BANCO 35° · RETRACCIÓN ESCAPULAR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);
				const dbPos = evalRowCurve(pull);

				const { joint: elbow, end: hand } = solve2BoneIK(
					SHOULDER,
					dbPos,
					UPPER_ARM_LEN,
					FOREARM_LEN,
					-1,
				);

				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				const tilt = lerp(0, -10, pull);
				dumbbellGroup.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${tilt.toFixed(1)})`,
				);

				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.2 + pull * 0.68 + peakBoost, 0.2, 1);
				backShape.setAttribute('fill-opacity', (0.18 + activation * 0.66).toFixed(2));
				backShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				backFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -48 : 132;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x - 24).toFixed(1)} ${(hand.y + 4).toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
