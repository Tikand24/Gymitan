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

// Geometría biomecánica (vista lateral, banco plano, húmero ligeramente inclinado atrás)
const SHOULDER: Vec2 = { x: 150, y: 151 };
const ELBOW: Vec2 = { x: 141, y: 109 }; // Fijo con ligera inclinación posterior para tensión continua
const FOREARM_LEN = 40;

// Ángulos del antebrazo respecto a +X (-96° bloqueo arriba -> -212° / 148° detrás de la frente)
const ANGLE_TOP = -94;
const ANGLE_BOTTOM = -208;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Flexiona los codos llevando la barra Z hacia la frente o justo detrás de la cabeza.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.42,
		end: 0.54,
		cue: 'Mantén los codos cerrados y fijos sintiendo el estiramiento de la cabeza larga.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0.54,
		end: 0.86,
		cue: 'Extiende los codos con potencia manteniendo el brazo superior inmóvil.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.86,
		end: 1.0,
		cue: 'Extiende de forma controlada manteniendo una leve inclinación atrás para conservar tensión.',
		emphasis: 'neutral',
	},
];

function polar(origin: Vec2, len: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.cos(rad) * len,
		y: origin.y + Math.sin(rad) * len,
	};
}

/** 0 = arriba/bloqueo, 1 = abajo/estiramiento detrás de la frente */
function computeDepth(t: number): number {
	if (t < 0.42) return easeInOutSine(t / 0.42);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutCubic((t - 0.54) / 0.32);
	return 0;
}

export const pressFrancesBarraZAnimation: ExerciseAnimation = {
	id: 'press-frances-barra-z',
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
			'Animación biomecánica de press francés con barra Z en banco plano en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco plano ----------
		const bench = svgEl('g', { id: 'flat-bench' });
		bench.append(
			svgEl('rect', {
				x: 98,
				y: 179,
				width: 172,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 112,
				y: 185,
				width: 8,
				height: FLOOR_Y - 185,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 252,
				y: 185,
				width: 8,
				height: FLOOR_Y - 185,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 104,
				y: FLOOR_Y - 5,
				width: 24,
				height: 5,
				fill: '#2a2a2a',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 0.8,
			}),
			svgEl('rect', {
				x: 244,
				y: FLOOR_Y - 5,
				width: 24,
				height: 5,
				fill: '#2a2a2a',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 0.8,
			}),
			svgEl('rect', {
				x: 84,
				y: 166,
				width: 194,
				height: 13,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1.2,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guía de arco de la barra Z ----------
		const pTop = polar(ELBOW, FOREARM_LEN, ANGLE_TOP);
		const pBottom = polar(ELBOW, FOREARM_LEN, ANGLE_BOTTOM);
		svg.append(
			svgEl('path', {
				d: `M ${pTop.x.toFixed(1)} ${pTop.y.toFixed(1)} A ${FOREARM_LEN} ${FOREARM_LEN} 0 0 0 ${pBottom.x.toFixed(1)} ${pBottom.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pBottom.x, cy: pBottom.y, r: 2.5, fill: '#abd600', opacity: 0.72 }),
		);

		// ---------- 3. Silueta del atleta acostado ----------
		const athlete = svgEl('g', { id: 'athlete-skullcrusher' });
		athlete.append(
			svgEl('path', {
				d: 'M 240 158 L 288 164 L 278 214 L 304 218',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('line', {
				x1: 120,
				y1: 155,
				x2: 132,
				y2: 156,
				stroke: '#2a2a2a',
				'stroke-width': 9,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 110,
				cy: 152,
				r: 13,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: [
					'M 129 152',
					'C 138 142, 150 135, 164 135',
					'C 179 135, 194 140, 214 144',
					'C 228 146, 240 148, 248 151',
					'C 252 158, 248 165, 238 165',
					'L 134 165',
					'C 128 164, 126 158, 129 152 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 242 157 Q 272 155 294 163 L 284 212',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 242 157 Q 272 155 294 163 L 284 212',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 277 212 L 292 212 L 311 216 L 311 220 L 276 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 294,
				cy: 163,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// ---------- 4. Brazo fijo + tríceps (cabeza larga y lateral) ----------
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW.x,
			y2: ELBOW.y,
			stroke: '#2c2c2c',
			'stroke-width': 11,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW.x,
			y2: ELBOW.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		const tricepGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const tricepShape = svgEl('path', {
			d: '',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const tricepFiber = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		tricepGroup.append(tricepShape, tricepFiber);

		const forearm = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: pTop.x,
			y2: pTop.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: pTop.x,
			y2: pTop.y,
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
			cx: ELBOW.x,
			cy: ELBOW.y,
			r: 3.2,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			upperArm,
			upperArmBone,
			tricepGroup,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 5. Barra Z ----------
		const barGroup = svgEl('g', { id: 'ez-skull-bar' });
		barGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 15.5,
				fill: 'rgba(18, 18, 18, 0.82)',
				stroke: 'rgba(229, 226, 225, 0.6)',
				'stroke-width': 1.9,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 9.8,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
				'stroke-dasharray': '6 4',
			}),
			svgEl('circle', { cx: 0, cy: 0, r: 3.2, fill: '#e5e2e1' }),
		);
		svg.append(barGroup);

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
		viewTag.textContent = 'VISTA LATERAL · PRESS FRANCÉS · BARRA Z';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t); // 0 arriba, 1 abajo detrás de frente
				const angleDeg = lerp(ANGLE_TOP, ANGLE_BOTTOM, depth);
				const hand = polar(ELBOW, FOREARM_LEN, angleDeg);

				setAttrs(forearm, { x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x2: hand.x, y2: hand.y });
				barGroup.setAttribute('transform', `translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`);

				// Tríceps en la cara posterior (lado izquierdo/cabeza del brazo vertical)
				const bulge = lerp(9, 5, depth);
				const midX = (SHOULDER.x + ELBOW.x) / 2;
				const midY = (SHOULDER.y + ELBOW.y) / 2;
				tricepShape.setAttribute(
					'd',
					`M ${(SHOULDER.x - 3).toFixed(1)} ${(SHOULDER.y - 6).toFixed(1)} Q ${(midX - bulge - 4).toFixed(1)} ${midY.toFixed(1)} ${(ELBOW.x - 2).toFixed(1)} ${(ELBOW.y + 5).toFixed(1)} Q ${(midX - 1).toFixed(1)} ${midY.toFixed(1)} ${(SHOULDER.x - 3).toFixed(1)} ${(SHOULDER.y - 6).toFixed(1)} Z`,
				);
				tricepFiber.setAttribute(
					'd',
					`M ${(SHOULDER.x - 4).toFixed(1)} ${(SHOULDER.y - 9).toFixed(1)} Q ${(midX - bulge * 0.7 - 2).toFixed(1)} ${midY.toFixed(1)} ${(ELBOW.x - 3).toFixed(1)} ${(ELBOW.y + 8).toFixed(1)}`,
				);

				const concBoost = phase.id === 'concentric' ? 0.18 : 0;
				const activation = clamp(0.24 + depth * 0.66 + concBoost, 0.24, 1);
				tricepShape.setAttribute('fill-opacity', (0.22 + activation * 0.64).toFixed(2));
				tricepShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				tricepFiber.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'eccentric' || phase.id === 'concentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polar(ELBOW, FOREARM_LEN + 23, angleDeg);
					const tangentDeg = isConc ? angleDeg + 90 : angleDeg - 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.92' : '0.8');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric');
			},
		};
	},
};
