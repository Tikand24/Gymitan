import {
	clamp,
	createTensionMeter,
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

// Geometría biomecánica (vista lateral en marcha cargada con postura erguida)
const CX = 186;
const HIP_BASE_Y = 136;
const SHOULDER_BASE_Y = 82;
const THIGH_LEN = 42;
const SHIN_LEN = 41;
const UPPER_ARM_LEN = 36;
const FOREARM_LEN = 34;

const PHASES: ExercisePhase[] = [
	{
		id: 'stride-r',
		label: 'ZANCADA DER',
		start: 0,
		end: 0.25,
		cue: 'Avanza con pasos cortos y controlados manteniendo el torso erguido y las escápulas encajadas.',
		emphasis: 'primary',
	},
	{
		id: 'stance-mid',
		label: 'ESTABILIDAD',
		start: 0.25,
		end: 0.5,
		cue: 'Activa el core contra la inclinación lateral mientras los antebrazos sostienen la carga en isometría.',
		emphasis: 'primary',
	},
	{
		id: 'stride-l',
		label: 'ZANCADA IZQ',
		start: 0.5,
		end: 0.75,
		cue: 'Aterriza suave de talón a punta sin balancear las pesas ni perder la alineación cervical.',
		emphasis: 'secondary',
	},
	{
		id: 'brace',
		label: 'AGARRE FIRME',
		start: 0.75,
		end: 1.0,
		cue: 'Aprieta con máxima fuerza las empuñaduras manteniendo hombros abajo y tensión continua.',
		emphasis: 'neutral',
	},
];

function strideFoot(hipX: number, cycleRad: number): Vec2 {
	const swingX = Math.sin(cycleRad) * 28;
	const liftY = Math.max(0, -Math.cos(cycleRad)) * 11;
	return {
		x: hipX + swingX,
		y: FLOOR_Y - 5 - liftY,
	};
}

export const paseoDelGranjeroAnimation: ExerciseAnimation = {
	id: 'paseo-del-granjero',
	durationMs: 2600,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.18,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de paseo del granjero en vista lateral con marcha cargada',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Marcadores dinámicos de desplazamiento en el suelo ----------
		const groundTicks: SVGLineElement[] = [];
		const groundGroup = svgEl('g', { id: 'stride-ground-ticks' });
		for (let i = 0; i < 8; i++) {
			const tick = svgEl('line', {
				x1: 40 + i * 44,
				y1: FLOOR_Y,
				x2: 52 + i * 44,
				y2: FLOOR_Y,
				stroke: accentColor,
				'stroke-opacity': 0.42,
				'stroke-width': 1.6,
			});
			groundTicks.push(tick);
			groundGroup.append(tick);
		}
		svg.append(groundGroup);

		// ---------- 2. Silueta lateral del atleta en marcha ----------
		const athlete = svgEl('g', { id: 'athlete-farmers-carry' });

		// Pierna lejana (profundidad)
		const farLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 12.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const farFoot = svgEl('rect', {
			x: 0,
			y: 0,
			width: 17,
			height: 5.5,
			rx: 2,
			fill: '#202020',
			stroke: 'rgba(229,226,225,0.22)',
			'stroke-width': 0.9,
		});

		// Torso, cabeza y trapecio (grupo con micro-oscilación vertical de marcha)
		const upperBody = svgEl('g', { id: 'carry-upper-body' });
		upperBody.append(
			// Cuello y cabeza erguida mirando al frente
			svgEl('line', {
				x1: CX,
				y1: 68,
				x2: CX + 1,
				y2: 79,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: CX + 2,
				cy: 55,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso erguido con core firme
			svgEl('path', {
				d: [
					`M ${CX - 12} 78`,
					`C ${CX - 2} 74, ${CX + 12} 79, ${CX + 14} 92`,
					`C ${CX + 14} 110, ${CX + 11} 124, ${CX + 8} 140`,
					`C ${CX + 1} 145, ${CX - 10} 144, ${CX - 13} 136`,
					`C ${CX - 15} 116, ${CX - 15} 96, ${CX - 12} 78 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Resaltado secundario: Trapecio superior + estabilización del core
		const trapGlow = svgEl('path', {
			d: `M ${CX - 8} 78 Q ${CX - 2} 71 ${CX + 5} 78 L ${CX + 3} 85 L ${CX - 9} 84 Z`,
			fill: accentColor,
			'fill-opacity': 0.34,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});
		const coreGlow = svgEl('rect', {
			x: CX - 7,
			y: 108,
			width: 14,
			height: 22,
			rx: 4,
			fill: accentColor,
			'fill-opacity': 0.2,
			stroke: accentColor,
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		upperBody.append(trapGlow, coreGlow);

		// Pierna cercana
		const nearLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#262626',
			'stroke-width': 13.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const nearLegBone = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.28)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const nearFoot = svgEl('rect', {
			x: 0,
			y: 0,
			width: 19,
			height: 6,
			rx: 2,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.38)',
			'stroke-width': 1.05,
		});
		const kneeJoint = svgEl('circle', {
			cx: CX,
			cy: 176,
			r: 2.8,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1,
		});

		// ---------- 3. Brazo cargado + resaltado isométrico del antebrazo y agarre ----------
		const upperArm = svgEl('line', {
			x1: CX,
			y1: SHOULDER_BASE_Y,
			x2: CX,
			y2: SHOULDER_BASE_Y + UPPER_ARM_LEN,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: CX,
			y1: SHOULDER_BASE_Y,
			x2: CX,
			y2: SHOULDER_BASE_Y + UPPER_ARM_LEN,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.25,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			x1: CX,
			y1: SHOULDER_BASE_Y + UPPER_ARM_LEN,
			x2: CX,
			y2: SHOULDER_BASE_Y + UPPER_ARM_LEN + FOREARM_LEN,
			stroke: '#292929',
			'stroke-width': 9,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: CX,
			y1: SHOULDER_BASE_Y + UPPER_ARM_LEN,
			x2: CX,
			y2: SHOULDER_BASE_Y + UPPER_ARM_LEN + FOREARM_LEN,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Resaltado principal: Antebrazo completo en tensión isométrica
		const forearmGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const forearmMuscle = svgEl('path', {
			d: '',
			fill: accentColor,
			'fill-opacity': 0.55,
			stroke: accentColor,
			'stroke-width': 1.45,
		});
		const forearmFibers = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.55,
			'stroke-width': 0.9,
		});
		const gripPulse = svgEl('circle', {
			cx: CX,
			cy: SHOULDER_BASE_Y + UPPER_ARM_LEN + FOREARM_LEN,
			r: 6.5,
			fill: accentColor,
			'fill-opacity': 0.3,
			stroke: '#abd600',
			'stroke-width': 1.4,
		});
		forearmGroup.append(forearmMuscle, forearmFibers, gripPulse);

		const shoulderJoint = svgEl('circle', {
			cx: CX,
			cy: SHOULDER_BASE_Y,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: CX,
			cy: SHOULDER_BASE_Y + UPPER_ARM_LEN,
			r: 3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.25,
		});

		// ---------- 4. Maleta / Mancuerna pesada de Farmer's Walk ----------
		const handleGroup = svgEl('g', { id: 'farmers-handle' });
		handleGroup.append(
			// Barra horizontal pesada
			svgEl('rect', {
				x: -32,
				y: 5,
				width: 64,
				height: 8,
				rx: 2,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.55)',
				'stroke-width': 1.2,
			}),
			// Discos laterales cargados
			svgEl('rect', {
				x: -36,
				y: -3,
				width: 10,
				height: 24,
				rx: 2,
				fill: '#181818',
				stroke: 'rgba(229,226,225,0.7)',
				'stroke-width': 1.3,
			}),
			svgEl('rect', {
				x: 26,
				y: -3,
				width: 10,
				height: 24,
				rx: 2,
				fill: '#181818',
				stroke: 'rgba(229,226,225,0.7)',
				'stroke-width': 1.3,
			}),
			// Estribo y empuñadura superior
			svgEl('path', {
				d: 'M -12 5 L -12 -1 L 12 -1 L 12 5',
				fill: 'none',
				stroke: '#abd600',
				'stroke-width': 2.4,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		athlete.append(
			farLeg,
			farFoot,
			upperBody,
			nearLeg,
			nearLegBone,
			nearFoot,
			kneeJoint,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			forearmGroup,
			shoulderJoint,
			elbowJoint,
			handleGroup,
		);
		svg.append(athlete);

		// ---------- 5. Vector de carga gravitatoria + línea postural ----------
		const gravityArrow = svgEl('path', {
			d: 'M 0 -7 L 0 9 M -4 4 L 0 9 L 4 4',
			fill: 'none',
			stroke: accentColor,
			'stroke-width': 1.8,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
			opacity: 0.85,
		});
		const forwardArrow = svgEl('path', {
			d: 'M 248 64 L 270 64 M 264 60 L 270 64 L 264 68',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.7,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
			opacity: 0.78,
		});
		svg.append(gravityArrow, forwardArrow);

		// ---------- 6. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor, 'AGARRE');

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · MARCHA CARGADA · AGARRE Y ANTEBRAZO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const cycleRad = t * Math.PI * 2;
				const bob = -Math.abs(Math.sin(cycleRad)) * 3;
				const hip: Vec2 = { x: CX - 2, y: HIP_BASE_Y + bob };
				const shoulder: Vec2 = { x: CX, y: SHOULDER_BASE_Y + bob };

				upperBody.setAttribute('transform', `translate(0 ${bob.toFixed(2)})`);

				// Ciclo de marcha bilateral (2-bone IK)
				const footNear = strideFoot(CX, cycleRad);
				const footFar = strideFoot(CX, cycleRad + Math.PI);

				const solNear = solve2BoneIK(hip, footNear, THIGH_LEN, SHIN_LEN, -1);
				const solFar = solve2BoneIK(hip, footFar, THIGH_LEN, SHIN_LEN, -1);

				const nearD = `M ${hip.x.toFixed(1)} ${hip.y.toFixed(1)} L ${solNear.joint.x.toFixed(1)} ${solNear.joint.y.toFixed(1)} L ${solNear.end.x.toFixed(1)} ${solNear.end.y.toFixed(1)}`;
				const farD = `M ${hip.x.toFixed(1)} ${hip.y.toFixed(1)} L ${solFar.joint.x.toFixed(1)} ${solFar.joint.y.toFixed(1)} L ${solFar.end.x.toFixed(1)} ${solFar.end.y.toFixed(1)}`;
				nearLeg.setAttribute('d', nearD);
				nearLegBone.setAttribute('d', nearD);
				farLeg.setAttribute('d', farD);

				setAttrs(kneeJoint, { cx: solNear.joint.x, cy: solNear.joint.y });
				setAttrs(nearFoot, { x: solNear.end.x - 5, y: solNear.end.y });
				setAttrs(farFoot, { x: solFar.end.x - 4, y: solFar.end.y });

				// Desplazamiento del suelo hacia la izquierda para dar sensación de avance
				const offset = (t * 88) % 44;
				for (let i = 0; i < groundTicks.length; i++) {
					const x = 34 + i * 44 - offset;
					setAttrs(groundTicks[i], { x1: x, x2: x + 12 });
				}

				// Brazo cargado firme con mínima oscilación de estabilización
				const sway = Math.sin(cycleRad) * 2.2;
				const elbow: Vec2 = { x: shoulder.x + sway * 0.4, y: shoulder.y + UPPER_ARM_LEN };
				const hand: Vec2 = { x: shoulder.x + sway, y: elbow.y + FOREARM_LEN };

				setAttrs(upperArm, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });
				setAttrs(gripPulse, { cx: hand.x, cy: hand.y });

				handleGroup.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(1)} ${(hand.y + 2).toFixed(1)})`,
				);
				gravityArrow.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(1)} ${(hand.y + 34).toFixed(1)})`,
				);

				// Vientre muscular isométrico del antebrazo
				const midY = (elbow.y + hand.y) / 2;
				forearmMuscle.setAttribute(
					'd',
					`M ${(elbow.x - 5).toFixed(1)} ${(elbow.y + 2).toFixed(1)} Q ${(elbow.x - 8).toFixed(1)} ${midY.toFixed(1)} ${(hand.x - 3.5).toFixed(1)} ${(hand.y - 2).toFixed(1)} L ${(hand.x + 3.5).toFixed(1)} ${(hand.y - 2).toFixed(1)} Q ${(elbow.x + 8).toFixed(1)} ${midY.toFixed(1)} ${(elbow.x + 5).toFixed(1)} ${(elbow.y + 2).toFixed(1)} Z`,
				);
				forearmFibers.setAttribute(
					'd',
					`M ${(elbow.x - 2).toFixed(1)} ${(elbow.y + 5).toFixed(1)} L ${(hand.x - 1.5).toFixed(1)} ${(hand.y - 5).toFixed(1)} M ${(elbow.x + 2).toFixed(1)} ${(elbow.y + 5).toFixed(1)} L ${(hand.x + 1.5).toFixed(1)} ${(hand.y - 5).toFixed(1)}`,
				);

				// Tensión isométrica alta y sostenida (pulso sutil en cada apoyo)
				const stepPulse = Math.abs(Math.cos(cycleRad)) * 0.14;
				const activation = clamp(0.76 + stepPulse, 0.76, 0.98);
				forearmMuscle.setAttribute('fill-opacity', (0.3 + activation * 0.55).toFixed(2));
				forearmFibers.setAttribute('stroke-opacity', (0.3 + activation * 0.58).toFixed(2));
				gripPulse.setAttribute('r', (6 + stepPulse * 8).toFixed(1));
				trapGlow.setAttribute('fill-opacity', (0.2 + activation * 0.35).toFixed(2));
				coreGlow.setAttribute('fill-opacity', (0.12 + activation * 0.2).toFixed(2));

				tensionMeter.update(activation, phase.id === 'stride-r' || phase.id === 'stance-mid');
			},
		};
	},
};
