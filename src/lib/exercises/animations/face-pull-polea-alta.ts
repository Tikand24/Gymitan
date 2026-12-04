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

// Geometría biomecánica (vista lateral, polea alta a la derecha, tracción hacia el rostro)
const SHOULDER: Vec2 = { x: 148, y: 92 };
const PULLEY: Vec2 = { x: 286, y: 66 };

// Posiciones de codo y mano (proyección lateral con abducción horizontal + rotación externa final)
const ELBOW_START: Vec2 = { x: 188, y: 84 };
const ELBOW_PEAK: Vec2 = { x: 112, y: 88 };

const HAND_START: Vec2 = { x: 226, y: 74 };
const HAND_PEAK: Vec2 = { x: 146, y: 60 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0,
		end: 0.42,
		cue: 'Jala la cuerda hacia la frente manteniendo los codos altos y abriendo las manos hacia afuera.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'ROTACIÓN EXTERNA',
		start: 0.42,
		end: 0.56,
		cue: 'Aprieta escápulas atrás y rota externamente los hombros llevando las manos a la altura de las orejas.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Devuelve la cuerda con control manteniendo el torso estable sin dejarte arrastrar hacia adelante.',
		emphasis: 'secondary',
	},
	{
		id: 'start',
		label: 'EXTENSIÓN INICIAL',
		start: 0.9,
		end: 1.0,
		cue: 'Extiende los brazos frente a la polea manteniendo ligera tensión en deltoides posterior y trapecio.',
		emphasis: 'neutral',
	},
];

/** 0 = brazos extendidos hacia la polea, 1 = tracción máxima con rotación externa */
function computePull(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const facePullPoleaAltaAnimation: ExerciseAnimation = {
	id: 'face-pull-polea-alta',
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
			'Animación biomecánica de Face Pull en polea alta con cuerda en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea alta ----------
		const tower = svgEl('g', { id: 'facepull-pulley-tower' });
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

		const weightStack = svgEl('g', { id: 'facepull-weight-stack' });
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

		// ---------- 2. Guía de trayectoria ----------
		svg.append(
			svgEl('path', {
				d: `M ${HAND_START.x} ${HAND_START.y} Q 188 64 ${HAND_PEAK.x} ${HAND_PEAK.y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: HAND_START.x,
				cy: HAND_START.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: HAND_PEAK.x,
				cy: HAND_PEAK.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.75,
			}),
		);

		// ---------- 3. Cable y cuerda ----------
		const cableLine = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: HAND_START.x,
			y2: HAND_START.y,
			stroke: 'rgba(229,226,225,0.72)',
			'stroke-width': 1.4,
		});

		const ropeHandle = svgEl('g', { id: 'facepull-rope' });
		ropeHandle.append(
			svgEl('line', {
				x1: -2,
				y1: -8,
				x2: 2,
				y2: 8,
				stroke: '#d4d4d4',
				'stroke-width': 4.2,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: -2.5,
				cy: -9.5,
				r: 3.2,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: 2.5,
				cy: 9.5,
				r: 3.2,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.2,
			}),
		);
		svg.append(cableLine);

		// ---------- 4. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-facepull' });
		athlete.append(
			// Pierna retrasada (apoyo de estabilidad)
			svgEl('path', {
				d: 'M 140 150 L 130 184 L 122 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: 146,
				y1: 76,
				x2: 149,
				y2: 86,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 150,
				cy: 63,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso ligeramente inclinado hacia atrás para contrapeso
			svgEl('path', {
				d: [
					'M 136 86',
					'C 148 83, 160 88, 162 103',
					'C 162 121, 158 136, 155 150',
					'C 146 155, 136 154, 134 145',
					'C 134 126, 134 104, 136 86 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Pierna adelantada
			svgEl('path', {
				d: 'M 148 150 L 160 183 L 158 213',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 148 150 L 160 183 L 158 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 151 213 L 165 213 L 180 217 L 180 220 L 150 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 160,
				cy: 183,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// Resaltado muscular: Trapecio medio/romboides + deltoides posterior
		const upperBackGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const upperBackShape = svgEl('path', {
			d: 'M 136 88 C 144 85, 152 88, 152 98 C 150 109, 142 117, 135 113 C 133 105, 134 95, 136 88 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const upperBackFibers = svgEl('path', {
			d: 'M 137 94 Q 144 95 150 94 M 137 101 Q 143 102 149 100 M 137 108 Q 142 108 146 106',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		upperBackGroup.append(upperBackShape, upperBackFibers);

		// Brazo articulado
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW_START.x,
			y2: ELBOW_START.y,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW_START.x,
			y2: ELBOW_START.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			x1: ELBOW_START.x,
			y1: ELBOW_START.y,
			x2: HAND_START.x,
			y2: HAND_START.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: ELBOW_START.x,
			y1: ELBOW_START.y,
			x2: HAND_START.x,
			y2: HAND_START.y,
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
			cx: ELBOW_START.x,
			cy: ELBOW_START.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			upperBackGroup,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete, ropeHandle);

		// ---------- 5. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · POLEA ALTA · ROTACIÓN EXTERNA';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);

				const elbow: Vec2 = {
					x: lerp(ELBOW_START.x, ELBOW_PEAK.x, pull),
					y: lerp(ELBOW_START.y, ELBOW_PEAK.y, pull) + Math.sin(pull * Math.PI) * 3,
				};
				const hand: Vec2 = {
					x: lerp(HAND_START.x, HAND_PEAK.x, pull),
					y: lerp(HAND_START.y, HAND_PEAK.y, pull) - Math.sin(pull * Math.PI) * 4,
				};

				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				setAttrs(cableLine, { x2: hand.x, y2: hand.y });
				const ropeAngle = lerp(12, -24, pull);
				ropeHandle.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${ropeAngle.toFixed(1)})`,
				);

				const stackLift = -lerp(0, 34, pull);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.24 + pull * 0.64 + peakBoost, 0.24, 1);
				upperBackShape.setAttribute('fill-opacity', (0.2 + activation * 0.66).toFixed(2));
				upperBackShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				upperBackFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? 186 : 6;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 4).toFixed(1)} ${(hand.y - 22).toFixed(1)}) rotate(${dirDeg})`,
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
