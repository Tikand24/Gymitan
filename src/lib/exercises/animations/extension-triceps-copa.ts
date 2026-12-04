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

// Geometría biomecánica (vista lateral, sentado, brazo elevado sobre la cabeza)
const SHOULDER: Vec2 = { x: 174, y: 122 };
const ELBOW: Vec2 = { x: 172, y: 80 }; // Hombro en flexión completa -> máximo estiramiento cabeza larga
const FOREARM_LEN = 34;

// Ángulos del antebrazo (-86° arriba bloqueado -> -228° / +132° detrás de la cabeza)
const ANGLE_TOP = -86;
const ANGLE_BOTTOM = -226;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Desciende la mancuerna detrás de la cabeza manteniendo los codos apuntando hacia arriba.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'MÁXIMO ESTIRAMIENTO',
		start: 0.42,
		end: 0.54,
		cue: 'El hombro elevado estira al máximo la cabeza larga del tríceps sin arquear la espalda.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0.54,
		end: 0.86,
		cue: 'Extiende los codos verticalmente elevando la mancuerna con control y abdomen firme.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.86,
		end: 1.0,
		cue: 'Aprieta arriba sin abrir los codos hacia afuera ni perder la postura neutra.',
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

function computeDepth(t: number): number {
	if (t < 0.42) return easeInOutSine(t / 0.42);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutCubic((t - 0.54) / 0.32);
	return 0;
}

export const extensionTricepsCopaAnimation: ExerciseAnimation = {
	id: 'extension-triceps-copa',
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
			'Animación biomecánica de extensión de tríceps por encima de la cabeza con mancuerna en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco sentado con respaldo corto ----------
		const bench = svgEl('g', { id: 'seated-bench' });
		bench.append(
			svgEl('rect', {
				x: 132,
				y: FLOOR_Y - 6,
				width: 112,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 146,
				y: 176,
				width: 8,
				height: FLOOR_Y - 182,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 222,
				y: 176,
				width: 8,
				height: FLOOR_Y - 182,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			// Respaldo vertical corto (deja espacio detrás de la cabeza para la mancuerna)
			svgEl('rect', {
				x: 146,
				y: 126,
				width: 10,
				height: 50,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Asiento acolchado
			svgEl('rect', {
				x: 146,
				y: 168,
				width: 86,
				height: 11,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guía de arco sobre la cabeza ----------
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
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.3, fill: '#abd600', opacity: 0.7 }),
			svgEl('circle', { cx: pBottom.x, cy: pBottom.y, r: 2.5, fill: accentColor, opacity: 0.6 }),
		);

		// ---------- 3. Silueta del atleta sentado ----------
		const athlete = svgEl('g', { id: 'athlete-copa' });
		athlete.append(
			// Pierna apoyada firmemente
			svgEl('path', {
				d: 'M 178 164 Q 214 158 248 166 L 244 213',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 178 164 Q 214 158 248 166 L 244 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 237 213 L 252 213 L 268 217 L 268 220 L 236 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 248,
				cy: 166,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			// Cabeza y cuello erguidos
			svgEl('line', {
				x1: 175,
				y1: 108,
				x2: 177,
				y2: 118,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 179,
				cy: 95,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso erguido contra respaldo
			svgEl('path', {
				d: [
					'M 164 118',
					'C 175 114, 187 119, 188 132',
					'C 188 148, 185 160, 181 167',
					'L 164 167',
					'C 159 152, 160 134, 164 118 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Brazo elevado + cabeza larga del tríceps ----------
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW.x,
			y2: ELBOW.y,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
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

		// ---------- 5. Mancuerna vertical en agarre copa ----------
		const copaDb = svgEl('g', { id: 'copa-dumbbell' });
		copaDb.append(
			svgEl('rect', {
				x: -2.5,
				y: -12,
				width: 5,
				height: 24,
				rx: 1.5,
				fill: '#cfcfcf',
			}),
			svgEl('rect', {
				x: -8.5,
				y: -15,
				width: 17,
				height: 6.5,
				rx: 1.5,
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.72)',
				'stroke-width': 1.4,
			}),
			svgEl('rect', {
				x: -8.5,
				y: 8.5,
				width: 17,
				height: 6.5,
				rx: 1.5,
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.72)',
				'stroke-width': 1.4,
			}),
			svgEl('line', { x1: -5.5, y1: -11.7, x2: 5.5, y2: -11.7, stroke: accentColor, 'stroke-width': 1.2 }),
			svgEl('line', { x1: -5.5, y1: 11.7, x2: 5.5, y2: 11.7, stroke: accentColor, 'stroke-width': 1.2 }),
		);
		svg.append(copaDb);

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
		viewTag.textContent = 'VISTA LATERAL · COPA · CABEZA LARGA';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const angleDeg = lerp(ANGLE_TOP, ANGLE_BOTTOM, depth);
				const hand = polar(ELBOW, FOREARM_LEN, angleDeg);

				setAttrs(forearm, { x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x2: hand.x, y2: hand.y });

				// Mancuerna sostenida verticalmente con ligera inclinación natural
				const dbTilt = lerp(0, -18, depth);
				copaDb.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${dbTilt.toFixed(1)})`,
				);

				// Cabeza larga del tríceps en la cara posterior del brazo elevado
				const bulge = lerp(8.5, 5, depth);
				const midX = (SHOULDER.x + ELBOW.x) / 2;
				const midY = (SHOULDER.y + ELBOW.y) / 2;
				tricepShape.setAttribute(
					'd',
					`M ${(SHOULDER.x - 2).toFixed(1)} ${(SHOULDER.y - 5).toFixed(1)} Q ${(midX - bulge - 4).toFixed(1)} ${midY.toFixed(1)} ${(ELBOW.x - 2).toFixed(1)} ${(ELBOW.y + 5).toFixed(1)} Q ${(midX - 1).toFixed(1)} ${midY.toFixed(1)} ${(SHOULDER.x - 2).toFixed(1)} ${(SHOULDER.y - 5).toFixed(1)} Z`,
				);
				tricepFiber.setAttribute(
					'd',
					`M ${(SHOULDER.x - 3.5).toFixed(1)} ${(SHOULDER.y - 8).toFixed(1)} Q ${(midX - bulge * 0.7 - 2).toFixed(1)} ${midY.toFixed(1)} ${(ELBOW.x - 3).toFixed(1)} ${(ELBOW.y + 8).toFixed(1)}`,
				);

				const concBoost = phase.id === 'concentric' ? 0.16 : 0;
				const activation = clamp(0.28 + depth * 0.62 + concBoost, 0.28, 1);
				tricepShape.setAttribute('fill-opacity', (0.22 + activation * 0.64).toFixed(2));
				tricepShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				tricepFiber.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'eccentric' || phase.id === 'concentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polar(ELBOW, FOREARM_LEN + 22, angleDeg);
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
