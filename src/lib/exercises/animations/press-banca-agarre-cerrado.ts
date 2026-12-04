import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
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

// Geometría biomecánica (vista lateral, press de banca agarre cerrado -> codos pegados, énfasis tríceps)
const SHOULDER: Vec2 = { x: 146, y: 151 };
const UPPER_ARM_LEN = 44;
const FOREARM_LEN = 43;

// Trayectoria ligeramente más baja hacia el esternón inferior para maximizar la flexión de codo
const BAR_TOP: Vec2 = { x: 152, y: 70 };
const BAR_CTRL: Vec2 = { x: 162, y: 108 };
const BAR_BOTTOM: Vec2 = { x: 182, y: 132 };

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Desciende la barra al esternón con manos a anchura de hombros y codos pegados al torso.',
		emphasis: 'secondary',
	},
	{
		id: 'pause',
		label: 'PAUSA EN ESTERNÓN',
		start: 0.42,
		end: 0.54,
		cue: 'Controla el toque inferior manteniendo las muñecas neutras y sin abrir los codos.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0.54,
		end: 0.86,
		cue: 'Empuja verticalmente enfocando la extensión de codo con los tríceps.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.86,
		end: 1.0,
		cue: 'Bloquea con control apretando los tríceps en la parte superior del recorrido.',
		emphasis: 'neutral',
	},
];

function evalBarCurve(u: number): Vec2 {
	const t = clamp(u, 0, 1);
	const inv = 1 - t;
	return {
		x: inv * inv * BAR_TOP.x + 2 * inv * t * BAR_CTRL.x + t * t * BAR_BOTTOM.x,
		y: inv * inv * BAR_TOP.y + 2 * inv * t * BAR_CTRL.y + t * t * BAR_BOTTOM.y,
	};
}

function computeDepth(t: number): number {
	if (t < 0.42) return easeInOutSine(t / 0.42);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutCubic((t - 0.54) / 0.32);
	return 0;
}

export const pressBancaAgarreCerradoAnimation: ExerciseAnimation = {
	id: 'press-banca-agarre-cerrado',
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
			'Animación biomecánica de press de banca con agarre cerrado para tríceps en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco plano y rack ----------
		const equipment = svgEl('g', { id: 'close-grip-bench' });
		equipment.append(
			svgEl('rect', {
				x: 92,
				y: 58,
				width: 8,
				height: FLOOR_Y - 58,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 78,
				y: FLOOR_Y - 6,
				width: 38,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('path', {
				d: 'M 100 84 L 114 84 L 114 91 L 106 91 L 106 88 L 100 88 Z',
				fill: '#353534',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 0.8,
			}),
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
				x: 244,
				y: FLOOR_Y - 5,
				width: 24,
				height: 5,
				fill: '#2a2a2a',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 0.8,
			}),
			svgEl('rect', {
				x: 82,
				y: 166,
				width: 196,
				height: 13,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1.2,
			}),
		);
		svg.append(equipment);

		// ---------- 2. Guía de trayectoria ----------
		svg.append(
			svgEl('path', {
				d: `M ${BAR_TOP.x} ${BAR_TOP.y} Q ${BAR_CTRL.x} ${BAR_CTRL.y} ${BAR_BOTTOM.x} ${BAR_BOTTOM.y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.35,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: BAR_TOP.x, cy: BAR_TOP.y, r: 2.5, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: BAR_BOTTOM.x, cy: BAR_BOTTOM.y, r: 2.5, fill: '#abd600', opacity: 0.7 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-close-grip' });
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
				x1: 115,
				y1: 155,
				x2: 128,
				y2: 156,
				stroke: '#2a2a2a',
				'stroke-width': 9,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 105,
				cy: 152,
				r: 13.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: [
					'M 125 152',
					'C 134 142, 146 134, 160 134',
					'C 175 134, 190 140, 212 144',
					'C 226 146, 238 148, 248 151',
					'C 252 158, 248 165, 238 165',
					'L 130 165',
					'C 124 164, 122 158, 125 152 Z',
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

		// Resaltado secundario sutil del pectoral medio
		const pecSecondary = svgEl('path', {
			d: 'M 140 152 C 145 141, 156 137, 170 139 C 176 140, 179 144, 176 149 C 170 154, 154 155, 140 152 Z',
			fill: '#00fbfb',
			'fill-opacity': 0.14,
			stroke: '#00fbfb',
			'stroke-opacity': 0.35,
			'stroke-width': 0.9,
		});
		athlete.append(pecSecondary);

		// ---------- 4. Brazo articulado (2-bone IK) + TRÍCEPS protagonista ----------
		const tricepGlow = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: accentColor,
			'stroke-width': 16,
			'stroke-linecap': 'round',
			'stroke-opacity': 0.3,
			filter: 'url(#muscle-glow)',
		});
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#2c2c2c',
			'stroke-width': 11,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.4,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#292929',
			'stroke-width': 9,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.3,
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
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			tricepGlow,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 5. Barra olímpica y disco ----------
		const barbellGroup = svgEl('g', { id: 'close-grip-barbell' });
		barbellGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 23,
				fill: 'rgba(18, 18, 18, 0.74)',
				stroke: 'rgba(229, 226, 225, 0.55)',
				'stroke-width': 2.1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 15.5,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.5,
				'stroke-width': 1,
				'stroke-dasharray': '9 5',
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 6.5,
				fill: '#2a2a2a',
				stroke: 'rgba(255,255,255,0.4)',
				'stroke-width': 1,
			}),
			svgEl('circle', { cx: 0, cy: 0, r: 3.3, fill: '#e5e2e1' }),
		);
		svg.append(barbellGroup);

		// ---------- 6. Vector de fuerza ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowShaft = svgEl('line', {
			x1: 0,
			y1: -14,
			x2: 0,
			y2: 14,
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
		});
		const arrowHead = svgEl('path', {
			d: 'M -5 -7 L 0 -15 L 5 -7',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowShaft, arrowHead);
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
		viewTag.textContent = 'VISTA LATERAL · AGARRE CERRADO · TRÍCEPS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const barPos = evalBarCurve(depth);

				const { joint: elbow, end: hand } = solve2BoneIK(
					SHOULDER,
					barPos,
					UPPER_ARM_LEN,
					FOREARM_LEN,
					1,
				);

				setAttrs(tricepGlow, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });

				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				barbellGroup.setAttribute('transform', `translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`);

				const concBoost = phase.id === 'concentric' ? 0.2 : phase.id === 'lockout' ? 0.1 : 0;
				const tricepActivation = clamp(0.22 + depth * 0.68 + concBoost, 0.22, 1);
				tricepGlow.setAttribute('stroke-opacity', (0.22 + tricepActivation * 0.72).toFixed(2));
				tricepGlow.setAttribute('stroke-width', (13 + tricepActivation * 6).toFixed(1));
				pecSecondary.setAttribute('fill-opacity', (0.1 + depth * 0.18).toFixed(2));

				if (phase.id === 'eccentric') {
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 34).toFixed(1)} ${hand.y.toFixed(1)}) rotate(180)`,
					);
					forceArrow.setAttribute('opacity', '0.85');
					arrowShaft.setAttribute('stroke', accentColor);
					arrowHead.setAttribute('stroke', accentColor);
				} else if (phase.id === 'concentric') {
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 34).toFixed(1)} ${hand.y.toFixed(1)})`,
					);
					forceArrow.setAttribute('opacity', '0.95');
					arrowShaft.setAttribute('stroke', '#abd600');
					arrowHead.setAttribute('stroke', '#abd600');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(tricepActivation, phase.id === 'concentric');
			},
		};
	},
};
