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

// Geometría biomecánica (vista lateral, torso ligeramente inclinado frente a polea alta)
const SHOULDER: Vec2 = { x: 152, y: 94 };
const PULLEY: Vec2 = { x: 286, y: 50 };

const UPPER_ARM_LEN = 36;
const FOREARM_LEN = 34;

// Ángulos del brazo en radianes desde el eje +X (0 = horizontal derecha, +PI/2 = abajo)
const ANGLE_START = -0.52; // ~ -30° (brazos elevados hacia la polea)
const ANGLE_PEAK = 1.44; // ~ +82° (manos junto a los muslos)
const ELBOW_BEND = 0.22; // Ligera semiflexión constante del codo

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ARCO DESCENDENTE',
		start: 0,
		end: 0.42,
		cue: 'Lleva la barra hacia los muslos en un arco amplio manteniendo los codos casi extendidos y fijos.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Aprieta los dorsales abajo con el pecho orgulloso sin redondear los hombros.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Acompaña el retorno hacia arriba con tensión continua evitando que el cable tire del torso.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.88,
		end: 1.0,
		cue: 'Alcanza la máxima elongación del dorsal arriba sin flexionar los codos para compensar.',
		emphasis: 'neutral',
	},
];

/** 0 = brazos arriba estirados, 1 = barra junto a muslos */
function computePull(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

function armPoint(angle: number): { elbow: Vec2; hand: Vec2 } {
	const elbow: Vec2 = {
		x: SHOULDER.x + Math.cos(angle) * UPPER_ARM_LEN,
		y: SHOULDER.y + Math.sin(angle) * UPPER_ARM_LEN,
	};
	const foreAngle = angle + ELBOW_BEND;
	const hand: Vec2 = {
		x: elbow.x + Math.cos(foreAngle) * FOREARM_LEN,
		y: elbow.y + Math.sin(foreAngle) * FOREARM_LEN,
	};
	return { elbow, hand };
}

export const pulloverPoleaAltaAnimation: ExerciseAnimation = {
	id: 'pullover-polea-alta',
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
			'Animación biomecánica de pullover en polea alta con brazos extendidos en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea alta ----------
		const tower = svgEl('g', { id: 'pullover-pulley-tower' });
		tower.append(
			svgEl('rect', {
				x: 300,
				y: 30,
				width: 12,
				height: FLOOR_Y - 30,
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
				'stroke-opacity': 0.72,
				'stroke-width': 1.3,
			}),
			svgEl('circle', { cx: PULLEY.x, cy: PULLEY.y, r: 2.2, fill: '#e5e2e1' }),
		);

		const weightStack = svgEl('g', { id: 'pullover-weight-stack' });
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

		// ---------- 2. Guía de arco de trayectoria ----------
		const startPt = armPoint(ANGLE_START).hand;
		const midPt = armPoint((ANGLE_START + ANGLE_PEAK) * 0.5).hand;
		const peakPt = armPoint(ANGLE_PEAK).hand;

		svg.append(
			svgEl('path', {
				d: `M ${startPt.x.toFixed(1)} ${startPt.y.toFixed(1)} Q ${(midPt.x + 14).toFixed(1)} ${(midPt.y + 4).toFixed(1)} ${peakPt.x.toFixed(1)} ${peakPt.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: startPt.x,
				cy: startPt.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: peakPt.x,
				cy: peakPt.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.78,
			}),
		);

		// ---------- 3. Cable y barra recta ----------
		const cableLine = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: startPt.x,
			y2: startPt.y,
			stroke: 'rgba(229,226,225,0.74)',
			'stroke-width': 1.4,
		});
		const barHandle = svgEl('g', { id: 'pullover-bar' });
		barHandle.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 4.5,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.4,
			}),
			svgEl('circle', { cx: 0, cy: 0, r: 1.6, fill: '#e5e2e1' }),
		);
		svg.append(cableLine);

		// ---------- 4. Silueta del atleta (inclinado ~25° hacia la polea) ----------
		const athlete = svgEl('g', { id: 'athlete-pullover' });
		athlete.append(
			// Pierna trasera
			svgEl('path', {
				d: 'M 116 148 L 122 182 L 116 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pierna delantera
			svgEl('path', {
				d: 'M 124 148 L 136 181 L 130 214',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 124 148 L 136 181 L 130 214',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.25)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 123 213 L 137 213 L 152 217 L 152 220 L 122 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 136,
				cy: 181,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			// Torso inclinado hacia adelante con espalda neutra
			svgEl('path', {
				d: [
					'M 140 86',
					'C 154 83, 166 90, 165 104',
					'C 158 122, 146 138, 134 150',
					'C 124 155, 113 151, 113 142',
					'C 120 123, 130 103, 140 86 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: 158,
				y1: 86,
				x2: 166,
				y2: 76,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 173,
				cy: 67,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Resaltado muscular: DORSAL ANCHO (costado del torso bajo la axila)
		const latGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const latShape = svgEl('path', {
			d: 'M 146 98 C 154 100, 156 114, 146 132 C 138 142, 127 146, 122 140 C 126 124, 135 107, 146 98 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const latFibers = svgEl('path', {
			d: 'M 146 105 Q 140 120 128 136 M 151 112 Q 144 125 134 139',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		latGroup.append(latShape, latFibers);

		// Brazo extendido (semiflexión constante)
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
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
			r: 3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			latGroup,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete, barHandle);

		// ---------- 5. Vector de fuerza tangencial al arco ----------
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
		viewTag.textContent = 'VISTA LATERAL · POLEA ALTA · DORSAL ANCHO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);
				const angle = lerp(ANGLE_START, ANGLE_PEAK, pull);
				const { elbow, hand } = armPoint(angle);

				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				setAttrs(cableLine, { x2: hand.x, y2: hand.y });
				barHandle.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`,
				);

				const stackLift = -lerp(0, 38, pull);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				const peakBoost = phase.id === 'peak' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.24 + pull * 0.66 + peakBoost, 0.24, 1);
				latShape.setAttribute('fill-opacity', (0.2 + activation * 0.66).toFixed(2));
				latShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				latFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const tangentDeg = (angle * 180) / Math.PI + (isConc ? 90 : -90);
					const arrowX = hand.x + Math.cos(angle) * 20;
					const arrowY = hand.y + Math.sin(angle) * 20;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowX.toFixed(1)} ${arrowY.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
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
