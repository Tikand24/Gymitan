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

// Geometría biomecánica (vista lateral de pie, arco frontal con mancuerna)
const SHOULDER: Vec2 = { x: 158, y: 94 };
const UPPER_ARM_LEN = 36;
const FOREARM_LEN = 34;

// Ángulos del brazo en radianes desde +X (0 = horizontal al frente, +PI/2 = abajo)
const ANGLE_BOTTOM = 1.46; // ~ 84° (frente a los muslos)
const ANGLE_TOP = -0.08; // ~ -5° (altura de hombros / ojos)
const ELBOW_BEND = -0.2; // Ligera semiflexión constante del codo

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN FRONTAL',
		start: 0,
		end: 0.42,
		cue: 'Eleva la mancuerna al frente en un arco limpio manteniendo una ligera flexión fija en el codo.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'NIVEL OCULAR',
		start: 0.42,
		end: 0.56,
		cue: 'Pausa brevemente a la altura de los ojos sin encoger el trapecio ni inclinar el torso hacia atrás.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Desciende la mancuerna con control resistiendo la gravedad hasta justo delante de los muslos.',
		emphasis: 'secondary',
	},
	{
		id: 'start',
		label: 'BASE',
		start: 0.88,
		end: 1.0,
		cue: 'Mantén el abdomen firme y evita el impulso con la cadera antes de iniciar la siguiente repetición.',
		emphasis: 'neutral',
	},
];

/** 0 = brazo abajo frente al muslo, 1 = elevación frontal a nivel ocular */
function computeRaise(t: number): number {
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

export const elevacionesFrontalesMancuernasAnimation: ExerciseAnimation = {
	id: 'elevaciones-frontales-mancuernas',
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
			'Animación biomecánica de elevaciones frontales con mancuernas en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guía de arco circular de elevación ----------
		const startPt = armPoint(ANGLE_BOTTOM).hand;
		const midPt = armPoint((ANGLE_BOTTOM + ANGLE_TOP) * 0.5).hand;
		const peakPt = armPoint(ANGLE_TOP).hand;

		svg.append(
			svgEl('path', {
				d: `M ${startPt.x.toFixed(1)} ${startPt.y.toFixed(1)} Q ${(midPt.x + 14).toFixed(1)} ${(midPt.y + 8).toFixed(1)} ${peakPt.x.toFixed(1)} ${peakPt.y.toFixed(1)}`,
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

		// ---------- 2. Silueta del atleta de pie ----------
		const athlete = svgEl('g', { id: 'athlete-front-raise-db' });
		athlete.append(
			// Brazo trasero en reposo
			svgEl('line', {
				x1: 154,
				y1: 96,
				x2: 162,
				y2: 158,
				stroke: '#1c1c1c',
				'stroke-width': 9,
				'stroke-linecap': 'round',
			}),
			// Pierna trasera
			svgEl('path', {
				d: 'M 152 152 L 154 184 L 152 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pierna delantera
			svgEl('path', {
				d: 'M 158 152 L 161 184 L 159 214',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 158 152 L 161 184 L 159 214',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 151 213 L 166 213 L 181 217 L 181 220 L 150 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 161,
				cy: 184,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			// Torso erguido estable
			svgEl('path', {
				d: [
					'M 146 89',
					'C 158 85, 170 91, 172 106',
					'C 172 124, 169 139, 166 154',
					'C 157 158, 148 156, 146 147',
					'C 145 128, 145 108, 146 89 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: 158,
				y1: 77,
				x2: 158,
				y2: 88,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 160,
				cy: 65,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 3. Resaltado muscular: DELTOIDES ANTERIOR ----------
		const deltGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const deltShape = svgEl('path', {
			d: 'M 155 87 C 165 86, 173 93, 172 103 C 169 111, 161 113, 155 108 C 152 101, 152 92, 155 87 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltFibers = svgEl('path', {
			d: 'M 158 91 Q 165 96 168 104 M 162 89 Q 168 94 170 100',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		deltGroup.append(deltShape, deltFibers);

		// ---------- 4. Brazo articulado ----------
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
			deltGroup,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);

		// ---------- 5. Mancuerna (vista de extremo hexagonal en agarre prono) ----------
		const dumbbell = svgEl('g', { id: 'front-raise-dumbbell' });
		dumbbell.append(
			svgEl('polygon', {
				points: '-7,-10 7,-10 10.5,0 7,10 -7,10 -10.5,0',
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
			svgEl('polygon', {
				points: '-4.2,-6 4.2,-6 6.2,0 4.2,6 -4.2,6 -6.2,0',
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 0.9,
			}),
			svgEl('circle', { cx: 0, cy: 0, r: 2.2, fill: '#a8a8a8' }),
		);

		svg.append(athlete, dumbbell);

		// ---------- 6. Vector de fuerza tangencial ----------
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
		viewTag.textContent = 'VISTA LATERAL · MANCUERNAS · DELTOIDES ANTERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const angle = lerp(ANGLE_BOTTOM, ANGLE_TOP, raise);
				const { elbow, hand } = armPoint(angle);

				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				dumbbell.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`,
				);

				// Brazo de momento máximo en la horizontal (~cos(angle))
				const leverFactor = clamp(Math.cos(angle), 0, 1);
				const peakBoost = phase.id === 'peak' ? 0.14 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.18 + leverFactor * 0.7 + peakBoost, 0.18, 1);
				deltShape.setAttribute('fill-opacity', (0.2 + activation * 0.66).toFixed(2));
				deltShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				deltFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const tangentDeg = (angle * 180) / Math.PI + (isConc ? -90 : 90);
					const arrowX = hand.x + Math.cos(angle) * 24;
					const arrowY = hand.y + Math.sin(angle) * 24;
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
