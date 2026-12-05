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

// Geometría biomecánica (vista frontal / tres cuartos junto a polea alta a la derecha)
const PULLEY: Vec2 = { x: 294, y: 52 };
const CENTER_X = 166;
const HIP_Y = 142;

const HAND_START: Vec2 = { x: 242, y: 74 };
const HAND_END: Vec2 = { x: 112, y: 164 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ROTACIÓN DIAGONAL',
		start: 0,
		end: 0.42,
		cue: 'Rota el torso en diagonal de arriba hacia abajo con brazos extendidos, pivotando el pie trasero.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'BLOQUEO OBLICUO',
		start: 0.42,
		end: 0.56,
		cue: 'Frena el impulso abajo apretando con fuerza los oblicuos y manteniendo los hombros lejos de las orejas.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'ANTI-ROTACIÓN',
		start: 0.56,
		end: 0.88,
		cue: 'Resiste la tracción del cable regresando de forma controlada sin dejarte girar bruscamente.',
		emphasis: 'secondary',
	},
	{
		id: 'start',
		label: 'PRE-TENSIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Alinea el torso hacia la polea alta con el core firme antes de iniciar el siguiente corte.',
		emphasis: 'neutral',
	},
];

/** 0 = brazos arriba hacia la polea, 1 = corte diagonal abajo al lado opuesto */
function computeChop(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const lenadorPoleaAnimation: ExerciseAnimation = {
	id: 'lenador-polea',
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
			'Animación biomecánica de leñador en polea alta en vista frontal tres cuartos',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea alta (derecha) ----------
		const tower = svgEl('g', { id: 'woodchop-pulley-tower' });
		tower.append(
			svgEl('rect', {
				x: 308,
				y: 34,
				width: 12,
				height: FLOOR_Y - 34,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 292,
				y: FLOOR_Y - 6,
				width: 44,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 308,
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

		const weightStack = svgEl('g', { id: 'woodchop-weight-stack' });
		for (let i = 0; i < 5; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 303,
					y: 164 + i * 7.2,
					width: 22,
					height: 5.2,
					fill: '#2a2a2a',
					stroke: 'rgba(255,255,255,0.2)',
					'stroke-width': 0.7,
				}),
			);
		}
		tower.append(weightStack);
		svg.append(tower);

		// ---------- 2. Guía diagonal de trayectoria ----------
		svg.append(
			svgEl('path', {
				d: `M ${HAND_START.x} ${HAND_START.y} Q 186 126 ${HAND_END.x} ${HAND_END.y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: HAND_START.x, cy: HAND_START.y, r: 2.2, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: HAND_END.x, cy: HAND_END.y, r: 2.5, fill: '#abd600', opacity: 0.75 }),
		);

		// ---------- 3. Cable y agarre ----------
		const cableLine = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: HAND_START.x,
			y2: HAND_START.y,
			stroke: 'rgba(229,226,225,0.72)',
			'stroke-width': 1.4,
		});
		const handleGroup = svgEl('g', { id: 'woodchop-handle' });
		handleGroup.append(
			svgEl('rect', {
				x: -5,
				y: -7,
				width: 10,
				height: 14,
				rx: 3,
				fill: '#1f1f1f',
				stroke: '#abd600',
				'stroke-width': 1.4,
			}),
		);
		svg.append(cableLine);

		// ---------- 4. Silueta del atleta (vista frontal/3/4 con rotación axial) ----------
		const athlete = svgEl('g', { id: 'athlete-woodchop' });

		// Pierna izquierda (ancla estable a la izquierda)
		const leftLeg = svgEl('path', {
			d: `M ${CENTER_X - 13} ${HIP_Y} L ${CENTER_X - 24} 178 L ${CENTER_X - 28} 213`,
			fill: 'none',
			stroke: '#262626',
			'stroke-width': 13.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const leftLegBone = svgEl('path', {
			d: `M ${CENTER_X - 13} ${HIP_Y} L ${CENTER_X - 24} 178 L ${CENTER_X - 28} 213`,
			fill: 'none',
			stroke: 'rgba(229,226,225,0.26)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const leftFoot = svgEl('path', {
			d: `M ${CENTER_X - 36} 214 L ${CENTER_X - 20} 214 L ${CENTER_X - 18} ${FLOOR_Y} L ${CENTER_X - 38} ${FLOOR_Y} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1,
		});

		// Pierna derecha (pivota el talón durante la rotación del torso)
		const rightLeg = svgEl('path', {
			fill: 'none',
			stroke: '#242424',
			'stroke-width': 13.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const rightLegBone = svgEl('path', {
			fill: 'none',
			stroke: 'rgba(229,226,225,0.26)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const rightFoot = svgEl('path', {
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1,
		});

		// Torso dinámico (simula rotación 3/4 de derecha a izquierda)
		const torsoPath = svgEl('path', {
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Resaltado muscular: BANDA OBLICUA (oblicuo externo + interno en diagonal)
		const obliqueGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const obliqueShape = svgEl('path', {
			fill: accentColor,
			'fill-opacity': 0.38,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const obliqueFibers = svgEl('path', {
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.5,
			'stroke-width': 0.9,
		});
		obliqueGroup.append(obliqueShape, obliqueFibers);

		// Cuello y cabeza
		const neckLine = svgEl('line', {
			stroke: '#2a2a2a',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const headCircle = svgEl('circle', {
			r: 12,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Brazos extendidos (izquierdo y derecho convergen en el agarre)
		const backArm = svgEl('line', {
			stroke: '#242424',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const frontArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 9.5,
			'stroke-linecap': 'round',
		});
		const frontArmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.44)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const leftShoulderJoint = svgEl('circle', {
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const rightShoulderJoint = svgEl('circle', {
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			leftLeg,
			leftLegBone,
			leftFoot,
			rightLeg,
			rightLegBone,
			rightFoot,
			torsoPath,
			obliqueGroup,
			neckLine,
			headCircle,
			backArm,
			frontArm,
			frontArmBone,
			leftShoulderJoint,
			rightShoulderJoint,
		);
		svg.append(athlete, handleGroup);

		// ---------- 5. Vector de fuerza diagonal ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -11 0 L 11 0 M 5 -4.5 L 11 0 L 5 4.5',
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
		viewTag.textContent = 'VISTA FRONTAL 3/4 · POLEA ALTA · OBLICUOS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const chop = computeChop(t);

				// Posición de las manos en arco diagonal
				const hand: Vec2 = {
					x: lerp(HAND_START.x, HAND_END.x, chop) + Math.sin(chop * Math.PI) * 8,
					y: lerp(HAND_START.y, HAND_END.y, chop) + Math.sin(chop * Math.PI) * 6,
				};

				// Rotación del torso: hombros giran desde abiertos a la derecha hacia abajo-izquierda
				const torsoLeanX = lerp(8, -10, chop);
				const shoulderCenter: Vec2 = {
					x: CENTER_X + torsoLeanX,
					y: lerp(88, 95, chop),
				};
				const leftShoulder: Vec2 = {
					x: shoulderCenter.x - lerp(17, 13, chop),
					y: shoulderCenter.y + lerp(3, 5, chop),
				};
				const rightShoulder: Vec2 = {
					x: shoulderCenter.x + lerp(17, 20, chop),
					y: shoulderCenter.y - lerp(4, 2, chop),
				};

				const hipShiftX = lerp(3, -5, chop);
				const hipLeft: Vec2 = { x: CENTER_X - 15 + hipShiftX, y: HIP_Y };
				const hipRight: Vec2 = { x: CENTER_X + 15 + hipShiftX, y: HIP_Y };

				// Contorno del torso rotando
				torsoPath.setAttribute(
					'd',
					[
						`M ${leftShoulder.x.toFixed(1)} ${leftShoulder.y.toFixed(1)}`,
						`L ${rightShoulder.x.toFixed(1)} ${rightShoulder.y.toFixed(1)}`,
						`C ${(rightShoulder.x - 1).toFixed(1)} 114, ${(hipRight.x + 2).toFixed(1)} 128, ${hipRight.x.toFixed(1)} ${hipRight.y}`,
						`L ${hipLeft.x.toFixed(1)} ${hipLeft.y}`,
						`C ${(hipLeft.x - 2).toFixed(1)} 128, ${(leftShoulder.x + 1).toFixed(1)} 114, ${leftShoulder.x.toFixed(1)} ${leftShoulder.y.toFixed(1)} Z`,
					].join(' '),
				);

				// Banda muscular oblicua diagonal (costilla derecha -> cresta ilíaca izquierda)
				const obTopR: Vec2 = {
					x: lerp(rightShoulder.x - 3, rightShoulder.x - 6, chop),
					y: rightShoulder.y + 18,
				};
				const obBotL: Vec2 = {
					x: hipLeft.x + 5,
					y: hipLeft.y - 4,
				};
				const obTopL: Vec2 = {
					x: lerp(leftShoulder.x + 6, leftShoulder.x + 3, chop),
					y: leftShoulder.y + 22,
				};
				const obBotR: Vec2 = {
					x: hipRight.x - 6,
					y: hipRight.y - 6,
				};
				obliqueShape.setAttribute(
					'd',
					[
						`M ${obTopR.x.toFixed(1)} ${obTopR.y.toFixed(1)}`,
						`Q ${(CENTER_X + torsoLeanX * 0.5 + 8).toFixed(1)} 120 ${obBotR.x.toFixed(1)} ${obBotR.y.toFixed(1)}`,
						`L ${obBotL.x.toFixed(1)} ${obBotL.y.toFixed(1)}`,
						`Q ${(CENTER_X + torsoLeanX * 0.5 - 6).toFixed(1)} 118 ${obTopL.x.toFixed(1)} ${obTopL.y.toFixed(1)}`,
						'Z',
					].join(' '),
				);

				// Fibras diagonales de los oblicuos
				obliqueFibers.setAttribute(
					'd',
					[
						`M ${(obTopR.x - 2).toFixed(1)} ${(obTopR.y + 4).toFixed(1)} L ${(obBotL.x + 4).toFixed(1)} ${(obBotL.y - 3).toFixed(1)}`,
						`M ${(obTopR.x - 8).toFixed(1)} ${(obTopR.y + 10).toFixed(1)} L ${(obBotL.x + 12).toFixed(1)} ${(obBotL.y - 2).toFixed(1)}`,
						`M ${(obTopL.x + 3).toFixed(1)} ${(obTopL.y + 4).toFixed(1)} L ${(obBotR.x - 3).toFixed(1)} ${(obBotR.y - 3).toFixed(1)}`,
					].join(' '),
				);

				// Pierna trasera (derecha) con pivote de rodilla y elevación sutil de talón
				const rKnee: Vec2 = {
					x: CENTER_X + lerp(24, 16, chop),
					y: lerp(178, 180, chop),
				};
				const rAnkle: Vec2 = {
					x: CENTER_X + 28,
					y: lerp(213, 208, chop),
				};
				const rLegD = `M ${hipRight.x.toFixed(1)} ${HIP_Y} L ${rKnee.x.toFixed(1)} ${rKnee.y.toFixed(1)} L ${rAnkle.x} ${rAnkle.y.toFixed(1)}`;
				rightLeg.setAttribute('d', rLegD);
				rightLegBone.setAttribute('d', rLegD);

				const heelLift = lerp(0, 5, chop);
				rightFoot.setAttribute(
					'd',
					`M ${rAnkle.x - 8} ${(214 - heelLift).toFixed(1)} L ${rAnkle.x + 8} 214 L ${rAnkle.x + 10} ${FLOOR_Y} L ${rAnkle.x - 8} ${(FLOOR_Y - heelLift * 0.6).toFixed(1)} Z`,
				);

				// Cuello y cabeza siguiendo suavemente la rotación
				const headX = shoulderCenter.x + lerp(4, -5, chop);
				const headY = shoulderCenter.y - 23;
				setAttrs(neckLine, {
					x1: shoulderCenter.x,
					y1: shoulderCenter.y - 2,
					x2: lerp(shoulderCenter.x, headX, 0.6),
					y2: shoulderCenter.y - 12,
				});
				setAttrs(headCircle, { cx: headX, cy: headY });

				// Brazos extendidos hacia el agarre
				setAttrs(backArm, {
					x1: leftShoulder.x,
					y1: leftShoulder.y,
					x2: hand.x,
					y2: hand.y,
				});
				setAttrs(frontArm, {
					x1: rightShoulder.x,
					y1: rightShoulder.y,
					x2: hand.x,
					y2: hand.y,
				});
				setAttrs(frontArmBone, {
					x1: rightShoulder.x,
					y1: rightShoulder.y,
					x2: hand.x,
					y2: hand.y,
				});
				setAttrs(leftShoulderJoint, { cx: leftShoulder.x, cy: leftShoulder.y });
				setAttrs(rightShoulderJoint, { cx: rightShoulder.x, cy: rightShoulder.y });

				// Cable, agarre y pila de pesas
				setAttrs(cableLine, { x2: hand.x, y2: hand.y });
				const cableAngleDeg =
					(Math.atan2(hand.y - PULLEY.y, hand.x - PULLEY.x) * 180) / Math.PI;
				handleGroup.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${cableAngleDeg.toFixed(1)})`,
				);
				const stackLift = -lerp(0, 44, chop);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				// Activación de oblicuos
				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.24 + chop * 0.64 + peakBoost, 0.24, 1);
				obliqueShape.setAttribute('fill-opacity', (0.22 + activation * 0.64).toFixed(2));
				obliqueShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				obliqueFibers.setAttribute('stroke-opacity', (0.24 + activation * 0.62).toFixed(2));

				// Vector de fuerza diagonal
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? 144 : -36;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 10).toFixed(1)} ${(hand.y + 20).toFixed(1)}) rotate(${dirDeg})`,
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
