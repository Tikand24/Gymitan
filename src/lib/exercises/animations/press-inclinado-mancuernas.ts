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

// Geometría biomecánica (vista lateral, banco inclinado a ~35°)
const SHOULDER: Vec2 = { x: 147, y: 122 };
const UPPER_ARM_LEN = 43;
const FOREARM_LEN = 41;

// Trayectoria en arco convergente de mancuernas (mayor ROM que la barra)
const DB_TOP: Vec2 = { x: 149, y: 42 };
const DB_CTRL: Vec2 = { x: 158, y: 78 };
const DB_BOTTOM: Vec2 = { x: 175, y: 112 };

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Desciende las mancuernas con control hacia el pecho superior manteniendo los codos a ~45°.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.42,
		end: 0.54,
		cue: 'Aprovecha el rango profundo de las mancuernas sin perder la retracción escapular.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0.54,
		end: 0.86,
		cue: 'Empuja en arco convergente activando la cabeza clavicular sin chocar las mancuernas.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.86,
		end: 1.0,
		cue: 'Estabiliza sobre la línea de los hombros manteniendo tensión constante en el pectoral.',
		emphasis: 'neutral',
	},
];

function evalDumbbellCurve(u: number): Vec2 {
	const t = clamp(u, 0, 1);
	const inv = 1 - t;
	return {
		x: inv * inv * DB_TOP.x + 2 * inv * t * DB_CTRL.x + t * t * DB_BOTTOM.x,
		y: inv * inv * DB_TOP.y + 2 * inv * t * DB_CTRL.y + t * t * DB_BOTTOM.y,
	};
}

function computeDepth(t: number): number {
	if (t < 0.42) return easeInOutSine(t / 0.42);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutCubic((t - 0.54) / 0.32);
	return 0;
}

export const pressInclinadoMancuernasAnimation: ExerciseAnimation = {
	id: 'press-inclinado-mancuernas',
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
			'Animación biomecánica de press inclinado con mancuernas en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco inclinado regulable (35°) ----------
		const equipment = svgEl('g', { id: 'incline-bench' });
		equipment.append(
			// Larguero base del banco
			svgEl('rect', {
				x: 108,
				y: 211,
				width: 152,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Pata trasera y delantera
			svgEl('rect', {
				x: 118,
				y: 178,
				width: 8,
				height: 33,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 242,
				y: 174,
				width: 8,
				height: 37,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			// Larguero central horizontal
			svgEl('rect', {
				x: 118,
				y: 174,
				width: 132,
				height: 6,
				fill: '#252525',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Puntal telescópico del respaldo
			svgEl('line', {
				x1: 140,
				y1: 134,
				x2: 162,
				y2: 176,
				stroke: '#353534',
				'stroke-width': 6,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 140,
				y1: 134,
				x2: 162,
				y2: 176,
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
			}),
			// Respaldo acolchado inclinado (~35°)
			svgEl('path', {
				d: 'M 98 112 L 106 101 L 204 170 L 196 181 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Asiento inclinado
			svgEl('path', {
				d: 'M 206 173 L 260 164 L 262 175 L 208 184 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Pivote de bisagra
			svgEl('circle', {
				cx: 202,
				cy: 176,
				r: 3.5,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.1,
			}),
			// Indicador angular HUD 35°
			svgEl('path', {
				d: 'M 176 174 A 26 26 0 0 1 181 159',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
		);

		const angleLabel = svgEl('text', {
			x: 165,
			y: 169,
			fill: accentColor,
			'fill-opacity': 0.75,
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'font-weight': 700,
		});
		angleLabel.textContent = '35°';
		equipment.append(angleLabel);
		svg.append(equipment);

		// ---------- 2. Guía de trayectoria ----------
		const guidePath = svgEl('path', {
			d: `M ${DB_TOP.x} ${DB_TOP.y} Q ${DB_CTRL.x} ${DB_CTRL.y} ${DB_BOTTOM.x} ${DB_BOTTOM.y}`,
			fill: 'none',
			stroke: accentColor,
			'stroke-opacity': 0.35,
			'stroke-width': 1.5,
			'stroke-dasharray': '4 4',
		});
		const topMarker = svgEl('circle', {
			cx: DB_TOP.x,
			cy: DB_TOP.y,
			r: 2.5,
			fill: accentColor,
			opacity: 0.5,
		});
		const bottomMarker = svgEl('circle', {
			cx: DB_BOTTOM.x,
			cy: DB_BOTTOM.y,
			r: 2.5,
			fill: '#abd600',
			opacity: 0.65,
		});
		svg.append(guidePath, topMarker, bottomMarker);

		// ---------- 3. Silueta biomecánica del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-body' });

		// Pierna trasera (profundidad)
		athlete.append(
			svgEl('path', {
				d: 'M 218 164 L 272 158 L 266 213 L 292 218',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Cabeza y cuello apoyados en el respaldo
		athlete.append(
			svgEl('line', {
				x1: 122,
				y1: 104,
				x2: 135,
				y2: 114,
				stroke: '#2a2a2a',
				'stroke-width': 9,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 115,
				cy: 96,
				r: 13,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Torso reclinado a 35° con pecho alto
		athlete.append(
			svgEl('path', {
				d: [
					'M 131 112',
					'C 144 106, 158 108, 174 119',
					'C 188 129, 200 140, 219 152',
					'C 226 158, 224 167, 213 168',
					'L 196 168',
					'C 178 156, 158 143, 134 127',
					'C 127 122, 126 116, 131 112 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Pierna delantera (apoyo firme de pies)
		athlete.append(
			svgEl('path', {
				d: 'M 216 164 Q 250 154 282 162',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 15,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 216 164 Q 250 154 282 162',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 282 162 L 274 212',
				fill: 'none',
				stroke: '#242424',
				'stroke-width': 12,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 282 162 L 274 212',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 267 212 L 282 212 L 301 216 L 301 220 L 266 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 282,
				cy: 162,
				r: 3,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// ---------- 4. Resaltado muscular: Cabeza clavicular (pectoral superior) ----------
		const pecGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const pecShape = svgEl('path', {
			d: 'M 140 120 C 149 111, 163 113, 178 124 C 183 128, 182 135, 174 137 C 162 136, 148 129, 140 120 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const pecFibers = svgEl('path', {
			d: 'M 146 121 Q 160 120 175 127 M 149 125 Q 162 126 174 132',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		pecGroup.append(pecShape, pecFibers);
		athlete.append(pecGroup);

		// ---------- 5. Brazo articulado (2-bone IK) ----------
		const upperArmGlow = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#abd600',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-opacity': 0.12,
		});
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
		const deltoidDot = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 7,
			fill: accentColor,
			'fill-opacity': 0.2,
			stroke: accentColor,
			'stroke-width': 1,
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
			upperArmGlow,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			deltoidDot,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 6. Mancuerna hexagonal (vista lateral) ----------
		const dumbbellGroup = svgEl('g', { id: 'dumbbell' });
		const dbOuter = svgEl('polygon', {
			points: '0,-15 13,-7.5 13,7.5 0,15 -13,7.5 -13,-7.5',
			fill: 'rgba(20, 20, 20, 0.85)',
			stroke: 'rgba(229, 226, 225, 0.65)',
			'stroke-width': 1.8,
			'stroke-linejoin': 'round',
		});
		const dbInner = svgEl('polygon', {
			points: '0,-9.5 8.2,-4.7 8.2,4.7 0,9.5 -8.2,4.7 -8.2,-4.7',
			fill: 'none',
			stroke: accentColor,
			'stroke-opacity': 0.55,
			'stroke-width': 1,
		});
		const dbCore = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 3.2,
			fill: '#e5e2e1',
		});
		dumbbellGroup.append(dbOuter, dbInner, dbCore);
		svg.append(dumbbellGroup);

		// ---------- 7. Vector de fuerza animado ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowShaft = svgEl('line', {
			x1: 0,
			y1: -13,
			x2: 0,
			y2: 13,
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
		});
		const arrowHead = svgEl('path', {
			d: 'M -5 -6 L 0 -14 L 5 -6',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowShaft, arrowHead);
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
		viewTag.textContent = 'VISTA LATERAL · BANCO 35° · HAZ CLAVICULAR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const dbPos = evalDumbbellCurve(depth);

				const { joint: elbow, end: hand } = solve2BoneIK(
					SHOULDER,
					dbPos,
					UPPER_ARM_LEN,
					FOREARM_LEN,
					1,
				);

				setAttrs(upperArmGlow, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });

				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				// Ligera rotación natural de la mancuerna según la inclinación del recorrido
				const tilt = lerp(-4, 8, depth);
				dumbbellGroup.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${tilt.toFixed(1)})`,
				);

				// Activación muscular dinámica
				const concentricBoost = phase.id === 'concentric' ? 0.18 : 0;
				const pecActivation = clamp(0.18 + depth * 0.72 + concentricBoost, 0.18, 1);
				pecShape.setAttribute('fill-opacity', (0.18 + pecActivation * 0.64).toFixed(2));
				pecShape.setAttribute('stroke-width', (1.1 + pecActivation * 1.1).toFixed(2));
				pecFibers.setAttribute('stroke-opacity', (0.2 + pecActivation * 0.65).toFixed(2));

				const tricepActive =
					phase.id === 'concentric'
						? lerp(0.55, 0.28, depth)
						: phase.id === 'lockout'
							? 0.24
							: 0.1;
				upperArmGlow.setAttribute('stroke-opacity', tricepActive.toFixed(2));
				deltoidDot.setAttribute('fill-opacity', (0.16 + pecActivation * 0.32).toFixed(2));

				// Vector de fuerza
				if (phase.id === 'eccentric') {
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 28).toFixed(1)} ${hand.y.toFixed(1)}) rotate(180)`,
					);
					forceArrow.setAttribute('opacity', '0.85');
					arrowShaft.setAttribute('stroke', accentColor);
					arrowHead.setAttribute('stroke', accentColor);
				} else if (phase.id === 'concentric') {
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 28).toFixed(1)} ${hand.y.toFixed(1)})`,
					);
					forceArrow.setAttribute('opacity', '0.95');
					arrowShaft.setAttribute('stroke', '#abd600');
					arrowHead.setAttribute('stroke', '#abd600');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(pecActivation, phase.id === 'concentric');
			},
		};
	},
};
