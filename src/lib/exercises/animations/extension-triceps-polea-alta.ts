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

// Geometría biomecánica (vista lateral, polea alta a la derecha, codos fijos)
const SHOULDER: Vec2 = { x: 156, y: 86 };
const ELBOW: Vec2 = { x: 164, y: 126 };
const FOREARM_LEN = 38;
const PULLEY: Vec2 = { x: 286, y: 46 };

// Ángulos del antebrazo respecto a +X (grados SVG: -40 arriba flexionado -> +78 extendido abajo)
const ANGLE_FLEXED = -40;
const ANGLE_EXTENDED = 78;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0,
		end: 0.42,
		cue: 'Extiende los codos hacia abajo manteniéndolos pegados a los costados sin balancear el torso.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.42,
		end: 0.56,
		cue: 'Separa ligeramente los extremos de la cuerda abajo y aprieta las cabezas lateral y medial.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Sube de forma controlada resistiendo la polea sin despegar los codos del tronco.',
		emphasis: 'secondary',
	},
	{
		id: 'top',
		label: 'FLEXIÓN INICIAL',
		start: 0.9,
		end: 1.0,
		cue: 'Detén el ascenso cerca de los 90°-100° para mantener tensión constante en el tríceps.',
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

/** 0 = flexionado arriba, 1 = extendido abajo */
function computeExtension(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const extensionTricepsPoleaAltaAnimation: ExerciseAnimation = {
	id: 'extension-triceps-polea-alta',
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
			'Animación biomecánica de extensión de tríceps en polea alta con cuerda en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea alta ----------
		const tower = svgEl('g', { id: 'high-pulley-tower' });
		tower.append(
			svgEl('rect', {
				x: 300,
				y: 34,
				width: 12,
				height: FLOOR_Y - 34,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 284,
				y: FLOOR_Y - 6,
				width: 44,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 300,
				y1: PULLEY.y,
				x2: PULLEY.x,
				y2: PULLEY.y,
				stroke: '#353534',
				'stroke-width': 4,
			}),
			svgEl('circle', {
				cx: PULLEY.x,
				cy: PULLEY.y,
				r: 7,
				fill: '#242424',
				stroke: accentColor,
				'stroke-opacity': 0.7,
				'stroke-width': 1.3,
			}),
			svgEl('circle', { cx: PULLEY.x, cy: PULLEY.y, r: 2.2, fill: '#e5e2e1' }),
		);

		const weightStack = svgEl('g', { id: 'tricep-weight-stack' });
		for (let i = 0; i < 5; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 295,
					y: 162 + i * 7.5,
					width: 22,
					height: 5.5,
					fill: '#2a2a2a',
					stroke: 'rgba(255,255,255,0.2)',
					'stroke-width': 0.7,
				}),
			);
		}
		tower.append(weightStack);
		svg.append(tower);

		// ---------- 2. Guía de arco de extensión ----------
		const pTop = polar(ELBOW, FOREARM_LEN, ANGLE_FLEXED);
		const pBottom = polar(ELBOW, FOREARM_LEN, ANGLE_EXTENDED);
		svg.append(
			svgEl('path', {
				d: `M ${pTop.x.toFixed(1)} ${pTop.y.toFixed(1)} A ${FOREARM_LEN} ${FOREARM_LEN} 0 0 1 ${pBottom.x.toFixed(1)} ${pBottom.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pBottom.x, cy: pBottom.y, r: 2.5, fill: '#abd600', opacity: 0.75 }),
		);

		// ---------- 3. Cable tenso y cuerda ----------
		const cableLine = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: pTop.x,
			y2: pTop.y,
			stroke: 'rgba(229,226,225,0.72)',
			'stroke-width': 1.4,
		});
		const ropeHandle = svgEl('g', { id: 'tricep-rope' });
		ropeHandle.append(
			svgEl('line', {
				x1: 0,
				y1: -7,
				x2: 0,
				y2: 7,
				stroke: '#d4d4d4',
				'stroke-width': 4.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 0,
				cy: 8.5,
				r: 3.4,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
			svgEl('circle', {
				cx: 0,
				cy: -8.5,
				r: 3.4,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
		);
		svg.append(cableLine);

		// ---------- 4. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-pushdown' });
		athlete.append(
			svgEl('path', {
				d: 'M 148 146 L 144 182 L 140 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('line', {
				x1: 158,
				y1: 72,
				x2: 160,
				y2: 82,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 162,
				cy: 59,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: [
					'M 148 82',
					'C 158 79, 170 84, 172 98',
					'C 170 116, 166 132, 162 146',
					'C 154 151, 144 150, 142 141',
					'C 143 122, 144 100, 148 82 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 152 146 L 158 182 L 154 213',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 152 146 L 158 182 L 154 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 147 213 L 161 213 L 176 217 L 176 220 L 146 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 158,
				cy: 182,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// Brazo + resaltado dinámico del TRÍCEPS (cara posterior del brazo)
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
		svg.append(athlete, ropeHandle);

		// ---------- 5. Vector de fuerza tangencial ----------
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
		viewTag.textContent = 'VISTA LATERAL · POLEA ALTA · CODOS FIJOS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const ext = computeExtension(t); // 0 arriba, 1 extendido abajo
				const angleDeg = lerp(ANGLE_FLEXED, ANGLE_EXTENDED, ext);
				const hand = polar(ELBOW, FOREARM_LEN, angleDeg);

				setAttrs(forearm, { x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x2: hand.x, y2: hand.y });

				setAttrs(cableLine, { x2: hand.x, y2: hand.y });
				ropeHandle.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${angleDeg.toFixed(1)})`,
				);
				const stackLift = -lerp(0, 32, ext);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				// Vientre del tríceps (cara POSTERIOR/izquierda del húmero)
				const bulge = lerp(4.5, 10, ext);
				const midX = (SHOULDER.x + ELBOW.x) / 2;
				const midY = (SHOULDER.y + ELBOW.y) / 2;
				tricepShape.setAttribute(
					'd',
					`M ${(SHOULDER.x - 2).toFixed(1)} ${(SHOULDER.y + 5).toFixed(1)} Q ${(midX - bulge - 3).toFixed(1)} ${midY.toFixed(1)} ${(ELBOW.x - 2).toFixed(1)} ${(ELBOW.y - 4).toFixed(1)} Q ${(midX - 1).toFixed(1)} ${midY.toFixed(1)} ${(SHOULDER.x - 2).toFixed(1)} ${(SHOULDER.y + 5).toFixed(1)} Z`,
				);
				tricepFiber.setAttribute(
					'd',
					`M ${(SHOULDER.x - 3.5).toFixed(1)} ${(SHOULDER.y + 9).toFixed(1)} Q ${(midX - bulge * 0.7 - 2).toFixed(1)} ${midY.toFixed(1)} ${(ELBOW.x - 3).toFixed(1)} ${(ELBOW.y - 8).toFixed(1)}`,
				);

				const lockBoost = phase.id === 'lockout' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.26 + ext * 0.64 + lockBoost, 0.26, 1);
				tricepShape.setAttribute('fill-opacity', (0.22 + activation * 0.64).toFixed(2));
				tricepShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				tricepFiber.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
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

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'lockout');
			},
		};
	},
};
