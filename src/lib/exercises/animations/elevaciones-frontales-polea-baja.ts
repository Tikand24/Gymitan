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

// Geometría biomecánica (vista lateral de espaldas a la polea baja, tensión continua)
const PULLEY: Vec2 = { x: 92, y: 202 };
const SHOULDER: Vec2 = { x: 186, y: 94 };
const UPPER_ARM_LEN = 36;
const FOREARM_LEN = 34;

// Ángulos del brazo en radianes desde +X (0 = horizontal al frente, +PI/2 = abajo)
const ANGLE_BOTTOM = 1.44; // ~ 82° (cable ya tenso desde atrás)
const ANGLE_TOP = -0.06; // ~ -3.5° (altura de hombros / ojos)
const ELBOW_BEND = -0.2;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN FRONTAL',
		start: 0,
		end: 0.42,
		cue: 'Eleva el agarre al frente en un arco continuo manteniendo el codo semibloqueado y el torso firme.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'TENSIÓN MÁXIMA',
		start: 0.42,
		end: 0.56,
		cue: 'Sostén brevemente a la altura de los ojos sintiendo la resistencia diagonal constante del cable.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Resiste el retorno del cable sin dejarte arrastrar hacia atrás ni perder la postura erguida.',
		emphasis: 'secondary',
	},
	{
		id: 'start',
		label: 'TENSIÓN CONTINUA',
		start: 0.88,
		end: 1.0,
		cue: 'A diferencia de las mancuernas, la polea baja mantiene tensión activa en el deltoides incluso abajo.',
		emphasis: 'neutral',
	},
];

/** 0 = mano abajo con cable tenso desde atrás, 1 = elevación frontal a nivel ocular */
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

export const elevacionesFrontalesPoleaBajaAnimation: ExerciseAnimation = {
	id: 'elevaciones-frontales-polea-baja',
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
			'Animación biomecánica de elevaciones frontales en polea baja de espaldas a la torre en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea baja (detrás del atleta, a la izquierda) ----------
		const tower = svgEl('g', { id: 'front-raise-pulley-tower' });
		tower.append(
			svgEl('rect', {
				x: 66,
				y: 34,
				width: 12,
				height: FLOOR_Y - 34,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 52,
				y: FLOOR_Y - 6,
				width: 44,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 78,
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
				'stroke-opacity': 0.75,
				'stroke-width': 1.3,
			}),
			svgEl('circle', { cx: PULLEY.x, cy: PULLEY.y, r: 2.2, fill: '#e5e2e1' }),
		);

		const weightStack = svgEl('g', { id: 'front-raise-weights' });
		for (let i = 0; i < 5; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 61,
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

		// ---------- 2. Guía de arco de elevación ----------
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

		// ---------- 3. Cable desde polea baja ----------
		const cableLine = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: startPt.x,
			y2: startPt.y,
			stroke: 'rgba(229,226,225,0.74)',
			'stroke-width': 1.4,
		});
		svg.append(cableLine);

		// ---------- 4. Silueta del atleta (de espaldas a la polea baja) ----------
		const athlete = svgEl('g', { id: 'athlete-front-raise-cable' });
		athlete.append(
			// Pierna retrasada (apoyo)
			svgEl('path', {
				d: 'M 178 152 L 172 184 L 164 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pierna adelantada
			svgEl('path', {
				d: 'M 186 152 L 194 184 L 192 214',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 186 152 L 194 184 L 192 214',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 184 213 L 199 213 L 214 217 L 214 220 L 183 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 194,
				cy: 184,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			// Torso erguido estable
			svgEl('path', {
				d: [
					'M 174 89',
					'C 186 85, 198 91, 200 106',
					'C 200 124, 197 139, 194 154',
					'C 185 158, 176 156, 174 147',
					'C 173 128, 173 108, 174 89 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: 186,
				y1: 77,
				x2: 186,
				y2: 88,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 188,
				cy: 65,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 5. Resaltado muscular: DELTOIDES ANTERIOR ----------
		const deltGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const deltShape = svgEl('path', {
			d: 'M 183 87 C 193 86, 201 93, 200 103 C 197 111, 189 113, 183 108 C 180 101, 180 92, 183 87 Z',
			fill: accentColor,
			'fill-opacity': 0.38,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltFibers = svgEl('path', {
			d: 'M 186 91 Q 193 96 196 104 M 190 89 Q 196 94 198 100',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		deltGroup.append(deltShape, deltFibers);

		// ---------- 6. Brazo articulado + agarre en D ----------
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

		const cableHandle = svgEl('g', { id: 'front-raise-handle' });
		cableHandle.append(
			svgEl('path', {
				d: 'M -6 -4 L 2 -4 C 6 -4, 6 4, 2 4 L -6 4 Z',
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.35,
			}),
			svgEl('circle', { cx: -6, cy: 0, r: 2, fill: '#e5e2e1' }),
		);

		athlete.append(
			deltGroup,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete, cableHandle);

		// ---------- 7. Vector de fuerza tangencial ----------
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
		viewTag.textContent = 'VISTA LATERAL · POLEA BAJA · TENSIÓN CONTINUA';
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

				setAttrs(cableLine, { x2: hand.x - 4, y2: hand.y + 1 });
				const cableAngleDeg = (Math.atan2(hand.y - PULLEY.y, hand.x - PULLEY.x) * 180) / Math.PI;
				cableHandle.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${cableAngleDeg.toFixed(1)})`,
				);

				const stackLift = -lerp(0, 38, raise);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				// Tensión alta y constante durante todo el rango gracias al vector diagonal del cable
				const peakBoost = phase.id === 'peak' ? 0.14 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.38 + raise * 0.5 + peakBoost, 0.38, 1);
				deltShape.setAttribute('fill-opacity', (0.22 + activation * 0.64).toFixed(2));
				deltShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				deltFibers.setAttribute('stroke-opacity', (0.24 + activation * 0.62).toFixed(2));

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
