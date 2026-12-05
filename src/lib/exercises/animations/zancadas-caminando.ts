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

// Geometría biomecánica (vista lateral, zancada con mancuernas en postura dividida)
const FRONT_ANKLE: Vec2 = { x: 230, y: 213 };
const REAR_ANKLE_TOP: Vec2 = { x: 142, y: 205 };
const REAR_ANKLE_BOTTOM: Vec2 = { x: 138, y: 207 };

const HIP_TOP: Vec2 = { x: 186, y: 132 };
const HIP_BOTTOM: Vec2 = { x: 186, y: 168 };

const THIGH_LEN = 48;
const SHIN_LEN = 46;
const TORSO_LEN = 56;
const ARM_LEN = 54;

const TORSO_DEG_TOP = 6;
const TORSO_DEG_BOTTOM = 10;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0,
		end: 0.44,
		cue: 'Baja la cadera en vertical manteniendo el torso erguido y las mancuernas colgadas a los lados.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'FONDO 90°',
		start: 0.44,
		end: 0.56,
		cue: 'Acerca la rodilla trasera al suelo logrando ~90° en ambas piernas sin golpear el piso.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EMPUJE',
		start: 0.56,
		end: 0.88,
		cue: 'Empuja fuerte con el talón y mediopié delantero activando cuádriceps y glúteo para subir.',
		emphasis: 'primary',
	},
	{
		id: 'top',
		label: 'ESTABILIZACIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Recupera la postura erguida con el core firme antes de iniciar el siguiente paso.',
		emphasis: 'neutral',
	},
];

/** 0 = postura dividida arriba, 1 = fondo de zancada 90°/90° */
function computeDepth(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.56) / 0.32);
	return 0;
}

function shoulderFromHip(hip: Vec2, torsoDeg: number): Vec2 {
	const rad = (torsoDeg * Math.PI) / 180;
	return {
		x: hip.x + Math.sin(rad) * TORSO_LEN,
		y: hip.y - Math.cos(rad) * TORSO_LEN,
	};
}

export const zancadasCaminandoAnimation: ExerciseAnimation = {
	id: 'zancadas-caminando',
	durationMs: 3300,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.5,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de zancadas caminando con mancuernas en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guía vertical de desplazamiento de cadera ----------
		svg.append(
			svgEl('line', {
				x1: HIP_TOP.x,
				y1: HIP_TOP.y,
				x2: HIP_BOTTOM.x,
				y2: HIP_BOTTOM.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: HIP_TOP.x, cy: HIP_TOP.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', {
				cx: HIP_BOTTOM.x,
				cy: HIP_BOTTOM.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.78,
			}),
		);

		// ---------- 2. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-lunges' });

		// Brazo y mancuerna trasera (profundidad)
		const backArm = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: 0,
			y2: 0,
			stroke: '#1e1e1e',
			'stroke-width': 8,
			'stroke-linecap': 'round',
		});

		// Pierna trasera (muslo + espinilla + pie sobre metatarso)
		const rearThigh = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: 0,
			y2: 0,
			stroke: '#202020',
			'stroke-width': 14.5,
			'stroke-linecap': 'round',
		});
		const rearShin = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: 0,
			y2: 0,
			stroke: '#1e1e1e',
			'stroke-width': 11,
			'stroke-linecap': 'round',
		});
		const rearBone = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.26)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const rearFoot = svgEl('path', {
			d: '',
			fill: '#242424',
			stroke: 'rgba(229,226,225,0.28)',
			'stroke-width': 1,
		});

		// Pierna delantera (espinilla + muslo + pie plano)
		const frontShin = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: FRONT_ANKLE.x,
			y2: FRONT_ANKLE.y,
			stroke: '#252525',
			'stroke-width': 12,
			'stroke-linecap': 'round',
		});
		const frontShinBone = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: FRONT_ANKLE.x,
			y2: FRONT_ANKLE.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const frontThigh = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: 0,
			y2: 0,
			stroke: '#282828',
			'stroke-width': 16.5,
			'stroke-linecap': 'round',
		});
		const frontThighBone = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: 0,
			y2: 0,
			stroke: 'rgba(229,226,225,0.44)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const frontFoot = svgEl('path', {
			d: `M ${FRONT_ANKLE.x - 8} ${FRONT_ANKLE.y} L ${FRONT_ANKLE.x + 8} ${FRONT_ANKLE.y} L ${FRONT_ANKLE.x + 24} ${FLOOR_Y - 3} L ${FRONT_ANKLE.x + 24} ${FLOOR_Y} L ${FRONT_ANKLE.x - 9} ${FLOOR_Y} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.1,
		});

		// ---------- 3. Resaltado muscular: Cuádriceps delantero + Glúteo ----------
		const quadGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const quadShape = svgEl('path', {
			d: `M 6 -5 C 16 -12, 32 -11, ${THIGH_LEN - 5} -6 C ${THIGH_LEN - 6} -1, 30 0, 16 0 C 9 0, 5 -2, 6 -5 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const quadFibers = svgEl('path', {
			d: `M 10 -5 Q 24 -9 ${THIGH_LEN - 8} -5 M 13 -3 Q 24 -5 ${THIGH_LEN - 9} -3`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		quadGroup.append(quadShape, quadFibers);

		const gluteGlow = svgEl('circle', {
			cx: HIP_TOP.x - 6,
			cy: HIP_TOP.y + 2,
			r: 10,
			fill: accentColor,
			'fill-opacity': 0.25,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});

		// Torso erguido
		const torsoGroup = svgEl('g', { id: 'lunges-torso' });
		torsoGroup.append(
			svgEl('path', {
				d: 'M -10 4 C -11 -16, -9 -38, -7 -56 C -1 -62, 10 -60, 11 -50 C 11 -32, 10 -12, 9 4 C 5 10, -7 10, -10 4 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('line', {
				x1: -4,
				y1: -4,
				x2: -3,
				y2: -52,
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			svgEl('line', {
				x1: 1,
				y1: -58,
				x2: 2,
				y2: -67,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 3,
				cy: -78,
				r: 11,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Brazo delantero colgando con mancuerna
		const frontArm = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: 0,
			y2: 0,
			stroke: '#2c2c2c',
			'stroke-width': 9,
			'stroke-linecap': 'round',
		});
		const frontArmBone = svgEl('line', {
			x1: 0,
			y1: 0,
			x2: 0,
			y2: 0,
			stroke: 'rgba(229,226,225,0.44)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Mancuerna delantera (vista lateral)
		const dumbbell = svgEl('g', { id: 'lunge-dumbbell' });
		dumbbell.append(
			svgEl('rect', {
				x: -11,
				y: -2.2,
				width: 22,
				height: 4.4,
				rx: 1,
				fill: '#9a9a98',
			}),
			svgEl('rect', {
				x: -15,
				y: -7.5,
				width: 6,
				height: 15,
				rx: 1.5,
				fill: '#1e1e1e',
				stroke: 'rgba(229,226,225,0.6)',
				'stroke-width': 1.3,
			}),
			svgEl('rect', {
				x: 9,
				y: -7.5,
				width: 6,
				height: 15,
				rx: 1.5,
				fill: '#1e1e1e',
				stroke: 'rgba(229,226,225,0.6)',
				'stroke-width': 1.3,
			}),
			svgEl('line', {
				x1: -12,
				y1: -5,
				x2: -12,
				y2: 5,
				stroke: accentColor,
				'stroke-opacity': 0.7,
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 12,
				y1: -5,
				x2: 12,
				y2: 5,
				stroke: accentColor,
				'stroke-opacity': 0.7,
				'stroke-width': 1,
			}),
		);

		const hipJoint = svgEl('circle', {
			cx: HIP_TOP.x,
			cy: HIP_TOP.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const frontKneeJoint = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 3.2,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const rearKneeJoint = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 2.7,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.5)',
			'stroke-width': 1.1,
		});
		const shoulderJoint = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			backArm,
			rearThigh,
			rearShin,
			rearBone,
			rearFoot,
			frontShin,
			frontShinBone,
			frontThigh,
			frontThighBone,
			frontFoot,
			gluteGlow,
			quadGroup,
			torsoGroup,
			frontArm,
			frontArmBone,
			dumbbell,
			hipJoint,
			frontKneeJoint,
			rearKneeJoint,
			shoulderJoint,
		);
		svg.append(athlete);

		// ---------- 4. Vector de fuerza vertical ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -10 0 L 10 0 M 4 -4.5 L 10 0 L 4 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 5. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · UNILATERAL 90°/90° · ZANCADAS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);

				const hip: Vec2 = {
					x: lerp(HIP_TOP.x, HIP_BOTTOM.x, depth),
					y: lerp(HIP_TOP.y, HIP_BOTTOM.y, depth),
				};
				const rearAnkle: Vec2 = {
					x: lerp(REAR_ANKLE_TOP.x, REAR_ANKLE_BOTTOM.x, depth),
					y: lerp(REAR_ANKLE_TOP.y, REAR_ANKLE_BOTTOM.y, depth),
				};
				const torsoDeg = lerp(TORSO_DEG_TOP, TORSO_DEG_BOTTOM, depth);
				const shoulder = shoulderFromHip(hip, torsoDeg);

				// Cinemática inversa de ambas piernas
				const frontIK = solve2BoneIK(hip, FRONT_ANKLE, THIGH_LEN, SHIN_LEN, -1);
				const rearIK = solve2BoneIK(hip, rearAnkle, THIGH_LEN, SHIN_LEN, -1);

				const frontKnee = frontIK.joint;
				const rearKnee = rearIK.joint;

				setAttrs(frontShin, { x1: frontKnee.x, y1: frontKnee.y });
				setAttrs(frontShinBone, { x1: frontKnee.x, y1: frontKnee.y });
				setAttrs(frontThigh, { x1: hip.x, y1: hip.y, x2: frontKnee.x, y2: frontKnee.y });
				setAttrs(frontThighBone, { x1: hip.x, y1: hip.y, x2: frontKnee.x, y2: frontKnee.y });

				setAttrs(rearThigh, { x1: hip.x, y1: hip.y, x2: rearKnee.x, y2: rearKnee.y });
				setAttrs(rearShin, { x1: rearKnee.x, y1: rearKnee.y, x2: rearAnkle.x, y2: rearAnkle.y });
				rearBone.setAttribute(
					'd',
					`M ${hip.x.toFixed(1)} ${hip.y.toFixed(1)} L ${rearKnee.x.toFixed(1)} ${rearKnee.y.toFixed(1)} L ${rearAnkle.x.toFixed(1)} ${rearAnkle.y.toFixed(1)}`,
				);
				rearFoot.setAttribute(
					'd',
					`M ${(rearAnkle.x - 5).toFixed(1)} ${(rearAnkle.y - 3).toFixed(1)} L ${(rearAnkle.x + 5).toFixed(1)} ${(rearAnkle.y + 4).toFixed(1)} L ${(rearAnkle.x + 12).toFixed(1)} ${FLOOR_Y} L ${(rearAnkle.x - 1).toFixed(1)} ${FLOOR_Y} Z`,
				);

				torsoGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${torsoDeg.toFixed(1)})`,
				);

				// Brazos colgando verticalmente con mancuernas
				const hand: Vec2 = { x: shoulder.x + 1, y: shoulder.y + ARM_LEN };
				setAttrs(frontArm, { x1: shoulder.x, y1: shoulder.y, x2: hand.x, y2: hand.y });
				setAttrs(frontArmBone, { x1: shoulder.x, y1: shoulder.y, x2: hand.x, y2: hand.y });
				setAttrs(backArm, {
					x1: shoulder.x - 6,
					y1: shoulder.y + 1,
					x2: hand.x - 6,
					y2: hand.y + 1,
				});
				dumbbell.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(1)} ${hand.y.toFixed(1)})`,
				);

				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(frontKneeJoint, { cx: frontKnee.x, cy: frontKnee.y });
				setAttrs(rearKneeJoint, { cx: rearKnee.x, cy: rearKnee.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });

				// Orientar resaltado de cuádriceps en el muslo delantero + glúteo
				const frontThighDeg = (Math.atan2(frontKnee.y - hip.y, frontKnee.x - hip.x) * 180) / Math.PI;
				quadGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${frontThighDeg.toFixed(1)})`,
				);
				setAttrs(gluteGlow, { cx: hip.x - 6, cy: hip.y + 2 });

				// Activación muscular
				const phaseBoost = phase.id === 'bottom' ? 0.18 : phase.id === 'concentric' ? 0.16 : 0;
				const activation = clamp(0.18 + depth * 0.7 + phaseBoost, 0.18, 1);
				quadShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				quadShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				quadFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));
				gluteGlow.setAttribute('fill-opacity', (0.14 + activation * 0.44).toFixed(2));

				// Vector de fuerza vertical junto a la cadera/torso
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${(frontKnee.x + 28).toFixed(1)} ${hip.y.toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'bottom');
			},
		};
	},
};
