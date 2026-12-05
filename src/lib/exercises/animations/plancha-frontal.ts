import {
	clamp,
	createTensionMeter,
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
const MAT_Y = FLOOR_Y - 5;

// Geometría biomecánica (vista lateral sobre colchoneta, antebrazos a la derecha y puntas de pies a la izquierda)
const TOE: Vec2 = { x: 84, y: MAT_Y - 2 };
const ANKLE: Vec2 = { x: 90, y: 198 };
const KNEE_BASE: Vec2 = { x: 136, y: 184 };
const HIP_BASE: Vec2 = { x: 184, y: 170 };
const SHOULDER_BASE: Vec2 = { x: 256, y: 158 };
const ELBOW: Vec2 = { x: 256, y: MAT_Y - 4 };
const HAND: Vec2 = { x: 294, y: MAT_Y - 3 };

const PHASES: ExercisePhase[] = [
	{
		id: 'brace-in',
		label: 'ACTIVACIÓN CORE',
		start: 0,
		end: 0.28,
		cue: 'Empuja el suelo con los antebrazos, activa glúteos y lleva el ombligo hacia la columna bloqueando la pelvis.',
		emphasis: 'primary',
	},
	{
		id: 'peak-hold',
		label: 'ISOMETRÍA MÁXIMA',
		start: 0.28,
		end: 0.62,
		cue: 'Mantén una línea rígida de talones a cabeza resistiendo la gravedad sin dejar caer la cadera.',
		emphasis: 'primary',
	},
	{
		id: 'exhale',
		label: 'EXHALACIÓN TENSA',
		start: 0.62,
		end: 0.85,
		cue: 'Exhala lentamente por la boca cerrando costillas hacia la pelvis para intensificar el transverso.',
		emphasis: 'secondary',
	},
	{
		id: 'sustain',
		label: 'ESTABILIZACIÓN',
		start: 0.85,
		end: 1.0,
		cue: 'Inhala corto manteniendo el cinturón abdominal activo y la mirada hacia el espacio entre tus manos.',
		emphasis: 'neutral',
	},
];

/** Ciclo de pulso isométrico (bracing) en [0, 1] */
function computeBrace(t: number): number {
	if (t < 0.28) return easeInOutSine(t / 0.28);
	if (t < 0.62) return 0.92 + Math.sin(((t - 0.28) / 0.34) * Math.PI) * 0.08;
	if (t < 0.85) return lerp(0.92, 0.72, easeInOutSine((t - 0.62) / 0.23));
	return lerp(0.72, 0.52, easeInOutSine((t - 0.85) / 0.15));
}

export const planchaFrontalAnimation: ExerciseAnimation = {
	id: 'plancha-frontal',
	durationMs: 4000,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.45,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de plancha frontal isométrica en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Colchoneta ----------
		svg.append(
			svgEl('rect', {
				x: 64,
				y: MAT_Y,
				width: 256,
				height: 5,
				rx: 2,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 0.9,
			}),
		);

		// ---------- 2. Línea guía de alineación postural (talón -> cadera -> hombro -> cabeza) ----------
		const alignLine = svgEl('line', {
			x1: ANKLE.x - 4,
			y1: ANKLE.y - 12,
			x2: SHOULDER_BASE.x + 34,
			y2: SHOULDER_BASE.y - 16,
			stroke: '#00fbfb',
			'stroke-opacity': 0.48,
			'stroke-width': 1.25,
			'stroke-dasharray': '4 4',
		});
		const alignTag = svgEl('text', {
			x: 176,
			y: 136,
			'text-anchor': 'middle',
			fill: 'rgba(0,251,251,0.68)',
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'letter-spacing': '0.1em',
		});
		alignTag.textContent = 'ALINEACIÓN NEUTRA 180°';
		svg.append(alignLine, alignTag);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-front-plank' });

		// Pierna extendida (tobillo -> rodilla -> cadera)
		const legPath = svgEl('path', {
			fill: 'none',
			stroke: '#262626',
			'stroke-width': 13.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const legBone = svgEl('path', {
			fill: 'none',
			stroke: 'rgba(229,226,225,0.28)',
			'stroke-width': 1.15,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Pie apoyado en puntas
		athlete.append(
			svgEl('path', {
				d: `M ${ANKLE.x} ${ANKLE.y} L ${TOE.x} ${TOE.y} L ${TOE.x + 12} ${MAT_Y}`,
				fill: 'none',
				stroke: '#2b2b2b',
				'stroke-width': 7.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Torso en línea rígida
		const torsoPath = svgEl('path', {
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Resaltado muscular: RECTO ABDOMINAL + TRANSVERSO (faja abdominal brillante)
		const coreGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const absShape = svgEl('path', {
			fill: accentColor,
			'fill-opacity': 0.45,
			stroke: accentColor,
			'stroke-width': 1.5,
		});
		const coreFibers = svgEl('path', {
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.55,
			'stroke-width': 0.9,
		});
		coreGroup.append(absShape, coreFibers);

		// Cuello y cabeza alineados mirando al suelo
		const neckLine = svgEl('line', {
			stroke: '#2a2a2a',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const headCircle = svgEl('circle', {
			r: 11.5,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Brazo apoyado en antebrazo (hombro vertical sobre el codo)
		const upperArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 10,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});

		// Articulaciones
		const kneeJoint = svgEl('circle', {
			r: 2.8,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1,
		});
		const hipJoint = svgEl('circle', {
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const shoulderJoint = svgEl('circle', {
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: ELBOW.x,
			cy: ELBOW.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#abd600',
			'stroke-width': 1.3,
		});

		athlete.append(
			legPath,
			legBone,
			torsoPath,
			coreGroup,
			neckLine,
			headCircle,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			kneeJoint,
			hipJoint,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 4. Vectores anti-caída (fuerza isométrica hacia arriba bajo core y cadera) ----------
		const forceVectors = svgEl('g', { id: 'plank-antisag-vectors' });
		const createUpArrow = (x: number) => {
			const g = svgEl('g', { transform: `translate(${x} 200)` });
			const shaft = svgEl('line', {
				x1: 0,
				y1: 9,
				x2: 0,
				y2: -9,
				stroke: '#abd600',
				'stroke-width': 1.8,
				'stroke-linecap': 'round',
			});
			const head = svgEl('path', {
				d: 'M -4.2 -3.5 L 0 -9.5 L 4.2 -3.5',
				fill: 'none',
				stroke: '#abd600',
				'stroke-width': 1.8,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			});
			g.append(shaft, head);
			return { g, shaft, head };
		};
		const vecHip = createUpArrow(186);
		const vecCore = createUpArrow(218);
		forceVectors.append(vecHip.g, vecCore.g);
		svg.append(forceVectors);

		// ---------- 5. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor, 'TENSIÓN');

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · ISOMÉTRICO · RECTO Y TRANSVERSO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const brace = computeBrace(t);
				// Micro-pulso biomecánico sutil de bracing y respiración (sin perder rigidez)
				const liftMicro = (brace - 0.5) * 3.2;

				const knee: Vec2 = { x: KNEE_BASE.x, y: KNEE_BASE.y - liftMicro * 0.45 };
				const hip: Vec2 = { x: HIP_BASE.x, y: HIP_BASE.y - liftMicro };
				const shoulder: Vec2 = { x: SHOULDER_BASE.x, y: SHOULDER_BASE.y - liftMicro * 0.55 };

				const legD = `M ${ANKLE.x} ${ANKLE.y} L ${knee.x.toFixed(1)} ${knee.y.toFixed(1)} L ${hip.x.toFixed(1)} ${hip.y.toFixed(1)}`;
				legPath.setAttribute('d', legD);
				legBone.setAttribute('d', legD);

				// Vector unitario del torso
				const dx = shoulder.x - hip.x;
				const dy = shoulder.y - hip.y;
				const len = Math.hypot(dx, dy) || 1;
				const ux = dx / len;
				const uy = dy / len;
				const nx = uy; // hacia arriba (espalda)
				const ny = -ux;

				const hTop: Vec2 = { x: hip.x + nx * 9.5, y: hip.y + ny * 9.5 };
				const sTop: Vec2 = { x: shoulder.x + nx * 10.5, y: shoulder.y + ny * 10.5 };
				const sBot: Vec2 = { x: shoulder.x - nx * 10.5, y: shoulder.y - ny * 10.5 };
				const hBot: Vec2 = { x: hip.x - nx * 9.5, y: hip.y - ny * 9.5 };

				torsoPath.setAttribute(
					'd',
					`M ${hTop.x.toFixed(1)} ${hTop.y.toFixed(1)} L ${sTop.x.toFixed(1)} ${sTop.y.toFixed(1)} L ${sBot.x.toFixed(1)} ${sBot.y.toFixed(1)} L ${hBot.x.toFixed(1)} ${hBot.y.toFixed(1)} Z`,
				);

				// Faja abdominal (recto + transverso) con ligero estrechamiento al exhalar/activar
				const cinch = brace * 1.4;
				const a1: Vec2 = { x: lerp(hBot.x, sBot.x, 0.08), y: lerp(hBot.y, sBot.y, 0.08) + cinch * ny };
				const a2: Vec2 = { x: lerp(hBot.x, sBot.x, 0.78), y: lerp(hBot.y, sBot.y, 0.78) + cinch * ny };
				const a2in: Vec2 = { x: a2.x + nx * 10.5, y: a2.y + ny * 10.5 };
				const a1in: Vec2 = { x: a1.x + nx * 10.5, y: a1.y + ny * 10.5 };

				absShape.setAttribute(
					'd',
					`M ${a1.x.toFixed(1)} ${a1.y.toFixed(1)} L ${a2.x.toFixed(1)} ${a2.y.toFixed(1)} L ${a2in.x.toFixed(1)} ${a2in.y.toFixed(1)} L ${a1in.x.toFixed(1)} ${a1in.y.toFixed(1)} Z`,
				);

				// Líneas del recto (longitudinal) y transverso (cinturón transversal)
				const midA: Vec2 = { x: lerp(a1.x, a2.x, 0.33), y: lerp(a1.y, a2.y, 0.33) };
				const midB: Vec2 = { x: lerp(a1.x, a2.x, 0.66), y: lerp(a1.y, a2.y, 0.66) };
				coreFibers.setAttribute(
					'd',
					[
						`M ${(a1.x + nx * 4.5).toFixed(1)} ${(a1.y + ny * 4.5).toFixed(1)} L ${(a2.x + nx * 4.5).toFixed(1)} ${(a2.y + ny * 4.5).toFixed(1)}`,
						`M ${midA.x.toFixed(1)} ${midA.y.toFixed(1)} L ${(midA.x + nx * 10).toFixed(1)} ${(midA.y + ny * 10).toFixed(1)}`,
						`M ${midB.x.toFixed(1)} ${midB.y.toFixed(1)} L ${(midB.x + nx * 10).toFixed(1)} ${(midB.y + ny * 10).toFixed(1)}`,
					].join(' '),
				);

				// Cuello y cabeza
				const neckEnd: Vec2 = { x: shoulder.x + ux * 11, y: shoulder.y + uy * 11 };
				const headCenter: Vec2 = { x: shoulder.x + ux * 23, y: shoulder.y + uy * 23 + 1.5 };
				setAttrs(neckLine, { x1: shoulder.x, y1: shoulder.y, x2: neckEnd.x, y2: neckEnd.y });
				setAttrs(headCircle, { cx: headCenter.x, cy: headCenter.y });

				// Brazo superior vertical sobre el codo
				setAttrs(upperArm, { x1: shoulder.x, y1: shoulder.y, x2: ELBOW.x, y2: ELBOW.y });
				setAttrs(upperArmBone, { x1: shoulder.x, y1: shoulder.y, x2: ELBOW.x, y2: ELBOW.y });

				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });
				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });

				// Línea de alineación neutra
				setAttrs(alignLine, {
					y1: (ANKLE.y - 12 - liftMicro * 0.2).toFixed(1),
					y2: (shoulder.y - 14).toFixed(1),
					'stroke-opacity': (0.34 + brace * 0.34).toFixed(2),
				});

				// Activación isométrica sostenida
				const activation = clamp(0.56 + brace * 0.42, 0.52, 1);
				absShape.setAttribute('fill-opacity', (0.24 + activation * 0.62).toFixed(2));
				absShape.setAttribute('stroke-width', (1.2 + activation * 1.0).toFixed(2));
				coreFibers.setAttribute('stroke-opacity', (0.28 + activation * 0.58).toFixed(2));

				// Vectores anti-caída pulsando suavemente con el bracing
				const isPeak = phase.id === 'brace-in' || phase.id === 'peak-hold';
				const vecColor = isPeak ? '#abd600' : accentColor;
				const vecOp = (0.42 + brace * 0.52).toFixed(2);
				const vecShiftY = (200 - brace * 4).toFixed(1);
				vecHip.g.setAttribute('transform', `translate(186 ${vecShiftY})`);
				vecCore.g.setAttribute('transform', `translate(218 ${(Number(vecShiftY) - 4).toFixed(1)})`);
				vecHip.shaft.setAttribute('stroke', vecColor);
				vecHip.head.setAttribute('stroke', vecColor);
				vecCore.shaft.setAttribute('stroke', vecColor);
				vecCore.head.setAttribute('stroke', vecColor);
				forceVectors.setAttribute('opacity', vecOp);

				tensionMeter.update(activation, isPeak);
			},
		};
	},
};
