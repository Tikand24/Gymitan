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

// Geometría biomecánica (vista frontal 3/4, de costado a polea media a la derecha)
const PULLEY: Vec2 = { x: 288, y: 112 };
const LEFT_SHOULDER: Vec2 = { x: 146, y: 94 };
const RIGHT_SHOULDER: Vec2 = { x: 180, y: 96 };

// Proyección 3/4: las manos se extienden hacia adelante-izquierda desde el esternón
const HAND_IN: Vec2 = { x: 162, y: 114 };
const HAND_OUT: Vec2 = { x: 120, y: 124 };

const UPPER_ARM_LEN = 31;
const FOREARM_LEN = 30;

const PHASES: ExercisePhase[] = [
	{
		id: 'press',
		label: 'EXTENSIÓN',
		start: 0,
		end: 0.34,
		cue: 'Empuja el agarre recto desde el pecho resistiendo el tirón lateral del cable sin girar el tronco.',
		emphasis: 'primary',
	},
	{
		id: 'hold',
		label: 'ANTI-ROTACIÓN',
		start: 0.34,
		end: 0.62,
		cue: 'Mantén brazos extendidos y hombros cuadrados: el brazo de palanca maximiza el torque en oblicuos y transverso.',
		emphasis: 'primary',
	},
	{
		id: 'return',
		label: 'RETORNO',
		start: 0.62,
		end: 0.88,
		cue: 'Regresa las manos al centro del pecho con control manteniendo pelvis y costillas bloqueadas.',
		emphasis: 'secondary',
	},
	{
		id: 'reset',
		label: 'POSICIÓN BASE',
		start: 0.88,
		end: 1.0,
		cue: 'Sostén la tensión lateral en el esternón con rodillas semidobladas y abdomen firme.',
		emphasis: 'neutral',
	},
];

/** 0 = manos en el pecho, 1 = brazos completamente extendidos en anti-rotación */
function computeExtension(t: number): number {
	if (t < 0.34) return easeInOutCubic(t / 0.34);
	if (t < 0.62) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.62) / 0.26);
	return 0;
}

export const pressPallofAnimation: ExerciseAnimation = {
	id: 'press-pallof',
	durationMs: 3600,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.48,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de Press Pallof anti-rotación en polea media',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea media (derecha) ----------
		const tower = svgEl('g', { id: 'pallof-pulley-tower' });
		tower.append(
			svgEl('rect', {
				x: 302,
				y: 34,
				width: 12,
				height: FLOOR_Y - 34,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 286,
				y: FLOOR_Y - 6,
				width: 44,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 302,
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

		const weightStack = svgEl('g', { id: 'pallof-weight-stack' });
		for (let i = 0; i < 5; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 297,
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

		// ---------- 2. Guía de trayectoria recta del press ----------
		svg.append(
			svgEl('line', {
				x1: HAND_IN.x,
				y1: HAND_IN.y,
				x2: HAND_OUT.x,
				y2: HAND_OUT.y,
				stroke: accentColor,
				'stroke-opacity': 0.4,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: HAND_IN.x, cy: HAND_IN.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: HAND_OUT.x, cy: HAND_OUT.y, r: 2.6, fill: '#abd600', opacity: 0.8 }),
		);

		// ---------- 3. Silueta del atleta (postura atlética estable, sin rotación) ----------
		const athlete = svgEl('g', { id: 'athlete-pallof' });
		athlete.append(
			// Piernas en base amplia semidoblada
			svgEl('path', {
				d: 'M 150 152 L 142 184 L 138 214',
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 150 152 L 142 184 L 138 214',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 176 152 L 184 184 L 188 214',
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 176 152 L 184 184 L 188 214',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pies firmes en el suelo
			svgEl('path', {
				d: 'M 130 214 L 145 214 L 146 220 L 128 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			svgEl('path', {
				d: 'M 181 214 L 196 214 L 198 220 L 180 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: 163,
				y1: 79,
				x2: 163,
				y2: 89,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 163,
				cy: 67,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso rígido bloqueado frente al espectador
			svgEl('path', {
				d: 'M 143 92 C 154 87, 172 87, 183 92 C 185 112, 183 134, 179 152 C 170 158, 156 158, 147 152 C 143 134, 141 112, 143 92 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Eje central vertical (referencia de torso inmóvil)
			svgEl('line', {
				x1: 163,
				y1: 90,
				x2: 163,
				y2: 152,
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
		);

		// ---------- 4. Resaltado muscular: Oblicuos + faja de transverso abdominal ----------
		const coreGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const coreShape = svgEl('path', {
			d: 'M 145 114 C 155 112, 171 112, 181 114 C 182 128, 180 142, 177 148 C 169 151, 157 151, 149 148 C 146 142, 144 128, 145 114 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const coreFibers = svgEl('path', {
			d: 'M 147 121 Q 163 123 179 121 M 147 130 Q 163 132 179 130 M 148 139 Q 163 141 178 139',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		coreGroup.append(coreShape, coreFibers);

		// Indicador HUD de torque anti-rotación (arcos opuestos alrededor de la cintura)
		const torqueGroup = svgEl('g', { id: 'pallof-torque-hud', opacity: 0.75 });
		const cableTorqueArc = svgEl('path', {
			d: 'M 188 124 A 24 10 0 0 1 168 138 M 172 135 L 167 138 L 172 141',
			fill: 'none',
			stroke: '#c90e1e',
			'stroke-width': 1.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const coreCounterArc = svgEl('path', {
			d: 'M 138 124 A 24 10 0 0 0 158 138 M 154 135 L 159 138 L 154 141',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.6,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		torqueGroup.append(cableTorqueArc, coreCounterArc);

		// Brazos articulados (ambas manos al agarre)
		const rightUpperArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 9,
			'stroke-linecap': 'round',
		});
		const rightUpperBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});
		const rightForearm = svgEl('line', {
			stroke: '#292929',
			'stroke-width': 7.5,
			'stroke-linecap': 'round',
		});
		const rightForearmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.46)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});

		const leftUpperArm = svgEl('line', {
			stroke: '#2e2e2e',
			'stroke-width': 9.5,
			'stroke-linecap': 'round',
		});
		const leftUpperBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.44)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const leftForearm = svgEl('line', {
			stroke: '#2a2a2a',
			'stroke-width': 8,
			'stroke-linecap': 'round',
		});
		const leftForearmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});

		const leftShoulderJoint = svgEl('circle', {
			cx: LEFT_SHOULDER.x,
			cy: LEFT_SHOULDER.y,
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const rightShoulderJoint = svgEl('circle', {
			cx: RIGHT_SHOULDER.x,
			cy: RIGHT_SHOULDER.y,
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const leftElbowJoint = svgEl('circle', {
			r: 2.7,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.2,
		});
		const rightElbowJoint = svgEl('circle', {
			r: 2.7,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.2,
		});

		athlete.append(
			coreGroup,
			torqueGroup,
			rightUpperArm,
			rightUpperBone,
			rightForearm,
			rightForearmBone,
			leftUpperArm,
			leftUpperBone,
			leftForearm,
			leftForearmBone,
			leftShoulderJoint,
			rightShoulderJoint,
			leftElbowJoint,
			rightElbowJoint,
		);

		// ---------- 5. Cable lateral y agarre D ----------
		const cableLine = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: HAND_IN.x,
			y2: HAND_IN.y,
			stroke: 'rgba(229,226,225,0.75)',
			'stroke-width': 1.5,
		});
		const handleGroup = svgEl('g', { id: 'pallof-handle' });
		handleGroup.append(
			svgEl('rect', {
				x: -4,
				y: -7,
				width: 8,
				height: 14,
				rx: 2,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.4,
			}),
			svgEl('circle', { cx: 4, cy: 0, r: 2, fill: '#e5e2e1' }),
		);

		svg.append(athlete, cableLine, handleGroup);

		// ---------- 6. Vector de fuerza lateral del cable ----------
		const forceArrow = svgEl('g', { opacity: 0.85 });
		const arrowPath = svgEl('path', {
			d: 'M -12 0 L 12 0 M 6 -4.5 L 12 0 L 6 4.5',
			fill: 'none',
			stroke: accentColor,
			'stroke-width': 1.9,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 7. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor, 'TORQUE');

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA FRONTAL 3/4 · POLEA MEDIA · PRESS PALLOF';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const ext = computeExtension(t);

				const hand: Vec2 = {
					x: lerp(HAND_IN.x, HAND_OUT.x, ext),
					y: lerp(HAND_IN.y, HAND_OUT.y, ext),
				};

				const leftIK = solve2BoneIK(LEFT_SHOULDER, hand, UPPER_ARM_LEN, FOREARM_LEN, 1);
				const rightIK = solve2BoneIK(RIGHT_SHOULDER, hand, UPPER_ARM_LEN, FOREARM_LEN, -1);

				setAttrs(leftUpperArm, {
					x1: LEFT_SHOULDER.x,
					y1: LEFT_SHOULDER.y,
					x2: leftIK.joint.x,
					y2: leftIK.joint.y,
				});
				setAttrs(leftUpperBone, {
					x1: LEFT_SHOULDER.x,
					y1: LEFT_SHOULDER.y,
					x2: leftIK.joint.x,
					y2: leftIK.joint.y,
				});
				setAttrs(leftForearm, {
					x1: leftIK.joint.x,
					y1: leftIK.joint.y,
					x2: leftIK.end.x,
					y2: leftIK.end.y,
				});
				setAttrs(leftForearmBone, {
					x1: leftIK.joint.x,
					y1: leftIK.joint.y,
					x2: leftIK.end.x,
					y2: leftIK.end.y,
				});

				setAttrs(rightUpperArm, {
					x1: RIGHT_SHOULDER.x,
					y1: RIGHT_SHOULDER.y,
					x2: rightIK.joint.x,
					y2: rightIK.joint.y,
				});
				setAttrs(rightUpperBone, {
					x1: RIGHT_SHOULDER.x,
					y1: RIGHT_SHOULDER.y,
					x2: rightIK.joint.x,
					y2: rightIK.joint.y,
				});
				setAttrs(rightForearm, {
					x1: rightIK.joint.x,
					y1: rightIK.joint.y,
					x2: rightIK.end.x,
					y2: rightIK.end.y,
				});
				setAttrs(rightForearmBone, {
					x1: rightIK.joint.x,
					y1: rightIK.joint.y,
					x2: rightIK.end.x,
					y2: rightIK.end.y,
				});

				setAttrs(leftElbowJoint, { cx: leftIK.joint.x, cy: leftIK.joint.y });
				setAttrs(rightElbowJoint, { cx: rightIK.joint.x, cy: rightIK.joint.y });

				// Cable y pilas de peso
				setAttrs(cableLine, { x2: hand.x, y2: hand.y });
				handleGroup.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(1)} ${hand.y.toFixed(1)})`,
				);
				const stackLift = -lerp(6, 26, ext);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				// Activación del core por aumento del brazo de palanca anti-rotación
				const holdBoost = phase.id === 'hold' ? 0.16 : phase.id === 'press' ? 0.08 : 0;
				const activation = clamp(0.28 + ext * 0.58 + holdBoost, 0.28, 1);

				coreShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				coreShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				coreFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));
				torqueGroup.setAttribute('opacity', (0.32 + ext * 0.65).toFixed(2));

				// Vector de tracción lateral del cable (hacia la polea) vs empuje
				if (phase.id === 'press' || phase.id === 'return') {
					const isPress = phase.id === 'press';
					const color = isPress ? '#abd600' : accentColor;
					const dirDeg = isPress ? 166 : -14;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x - 4).toFixed(1)} ${(hand.y + 24).toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isPress ? '0.94' : '0.8');
				} else if (phase.id === 'hold') {
					// Muestra la tracción lateral constante hacia la polea que el core resiste
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 56).toFixed(1)} ${(hand.y - 16).toFixed(1)}) rotate(-4)`,
					);
					arrowPath.setAttribute('stroke', '#c90e1e');
					forceArrow.setAttribute('opacity', '0.88');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'press' || phase.id === 'hold');
			},
		};
	},
};
