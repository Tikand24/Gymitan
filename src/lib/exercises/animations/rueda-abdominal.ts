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

// Geometría biomecánica (vista lateral, rodillas fijas en colchoneta, rueda avanzando a la derecha)
const KNEE: Vec2 = { x: 106, y: 211 };
const ANKLE: Vec2 = { x: 66, y: 210 };
const WHEEL_R = 11;
const WHEEL_Y = FLOOR_Y - WHEEL_R;
const WHEEL_X_START = 180;
const WHEEL_X_EXT = 298;

const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'EXTENSIÓN',
		start: 0,
		end: 0.44,
		cue: 'Rueda hacia adelante activando el abdomen y glúteos en retroversión pélvica para evitar arquear la espalda baja.',
		emphasis: 'secondary',
	},
	{
		id: 'peak',
		label: 'ANTI-EXTENSIÓN',
		start: 0.44,
		end: 0.58,
		cue: 'Mantén una línea recta desde rodillas hasta hombros con máxima tensión isométrica en el recto abdominal.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0.58,
		end: 0.9,
		cue: 'Regresa jalando desde el core y dorsales antes de llevar la cadera hacia atrás.',
		emphasis: 'primary',
	},
	{
		id: 'reset',
		label: 'INICIO',
		start: 0.9,
		end: 1.0,
		cue: 'Reajusta la postura neutra con hombros sobre la rueda y abdomen firme antes de la siguiente repetición.',
		emphasis: 'neutral',
	},
];

/** 0 = posición inicial compacta, 1 = extensión máxima horizontal */
function computeRollout(t: number): number {
	if (t < 0.44) return easeInOutCubic(t / 0.44);
	if (t < 0.58) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.58) / 0.32);
	return 0;
}

export const ruedaAbdominalAnimation: ExerciseAnimation = {
	id: 'rueda-abdominal',
	durationMs: 3600,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.51,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de rueda abdominal en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Colchoneta y pista de rodamiento ----------
		const equip = svgEl('g', { id: 'abwheel-floor-setup' });
		equip.append(
			// Almohadilla para rodillas
			svgEl('rect', {
				x: 56,
				y: FLOOR_Y - 5,
				width: 72,
				height: 5,
				rx: 2,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 0.9,
			}),
			// Guía horizontal de recorrido de la rueda
			svgEl('line', {
				x1: WHEEL_X_START,
				y1: WHEEL_Y,
				x2: WHEEL_X_EXT,
				y2: WHEEL_Y,
				stroke: accentColor,
				'stroke-opacity': 0.3,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: WHEEL_X_START, cy: WHEEL_Y, r: 2.2, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: WHEEL_X_EXT, cy: WHEEL_Y, r: 2.4, fill: '#abd600', opacity: 0.75 }),
		);
		svg.append(equip);

		// Línea guía de alineación lumbar neutra (rodilla -> cadera -> hombro)
		const alignGuide = svgEl('line', {
			stroke: '#00fbfb',
			'stroke-opacity': 0.35,
			'stroke-width': 1.1,
			'stroke-dasharray': '3 3',
		});
		svg.append(alignGuide);

		// ---------- 2. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-abwheel' });

		// Espinilla y pie apoyados fijos
		athlete.append(
			svgEl('line', {
				x1: KNEE.x,
				y1: KNEE.y,
				x2: ANKLE.x,
				y2: ANKLE.y,
				stroke: '#252525',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: KNEE.x,
				y1: KNEE.y,
				x2: ANKLE.x,
				y2: ANKLE.y,
				stroke: 'rgba(229,226,225,0.24)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: `M ${ANKLE.x} ${ANKLE.y - 3} L ${ANKLE.x - 10} ${ANKLE.y + 7}`,
				fill: 'none',
				stroke: '#2b2b2b',
				'stroke-width': 7,
				'stroke-linecap': 'round',
			}),
		);

		// Muslo dinámico (rodilla -> cadera)
		const thigh = svgEl('line', {
			stroke: '#262626',
			'stroke-width': 14,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.28)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});

		// Torso dinámico
		const torsoPath = svgEl('path', {
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Resaltado muscular: RECTO ABDOMINAL (cara inferior/anterior del tronco en anti-extensión)
		const absGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const absShape = svgEl('path', {
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const absFibers = svgEl('path', {
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.48,
			'stroke-width': 0.9,
		});
		absGroup.append(absShape, absFibers);

		// Cuello y cabeza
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

		// Brazo articulado (hombro -> codo -> rueda)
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
			stroke: '#292929',
			'stroke-width': 8.2,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});

		// Articulaciones
		const kneeJoint = svgEl('circle', {
			cx: KNEE.x,
			cy: KNEE.y,
			r: 2.8,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1,
		});
		const hipJoint = svgEl('circle', {
			r: 3,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.55)',
			'stroke-width': 1.1,
		});
		const shoulderJoint = svgEl('circle', {
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			r: 2.9,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.25,
		});

		athlete.append(
			thigh,
			thighBone,
			torsoPath,
			absGroup,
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

		// ---------- 3. Rueda abdominal ----------
		const wheelGroup = svgEl('g', { id: 'abwheel-wheel' });
		const wheelSpokes = svgEl('g');
		wheelSpokes.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: WHEEL_R,
				fill: '#1b1b1b',
				stroke: '#e5e2e1',
				'stroke-width': 2.4,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: WHEEL_R - 4,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: -WHEEL_R + 3,
				y1: 0,
				x2: WHEEL_R - 3,
				y2: 0,
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.2,
			}),
			svgEl('line', {
				x1: 0,
				y1: -WHEEL_R + 3,
				x2: 0,
				y2: WHEEL_R - 3,
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.2,
			}),
		);
		const wheelAxle = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 3.3,
			fill: '#232323',
			stroke: '#abd600',
			'stroke-width': 1.4,
		});
		wheelGroup.append(wheelSpokes, wheelAxle);

		svg.append(athlete, wheelGroup);

		// ---------- 4. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · RUEDA ABDOMINAL · ANTI-EXTENSIÓN';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const roll = computeRollout(t);

				// Posición de la rueda y rotación real por distancia recorrida
				const wheelX = lerp(WHEEL_X_START, WHEEL_X_EXT, roll);
				const wheelPos: Vec2 = { x: wheelX, y: WHEEL_Y };
				const wheelRotDeg = ((wheelX - WHEEL_X_START) / WHEEL_R) * (180 / Math.PI);
				wheelGroup.setAttribute('transform', `translate(${wheelX.toFixed(2)} ${WHEEL_Y})`);
				wheelSpokes.setAttribute('transform', `rotate(${wheelRotDeg.toFixed(1)})`);

				// Cadera avanza y desciende manteniendo alineación neutra sin hundirse
				const hip: Vec2 = {
					x: lerp(112, 168, roll),
					y: lerp(156, 184, roll),
				};
				// Hombro avanza casi hasta alinearse horizontalmente con cadera y rodilla
				const shoulder: Vec2 = {
					x: lerp(164, 240, roll),
					y: lerp(136, 165, roll),
				};

				// Vector unitario del tronco y normal hacia arriba/abajo
				const tdx = shoulder.x - hip.x;
				const tdy = shoulder.y - hip.y;
				const tLen = Math.hypot(tdx, tdy) || 1;
				const ux = tdx / tLen;
				const uy = tdy / tLen;
				// Normal apuntando hacia la espalda (arriba)
				const nx = uy;
				const ny = -ux;

				// Guía de alineación rodilla -> hombro
				setAttrs(alignGuide, {
					x1: KNEE.x,
					y1: KNEE.y - 4,
					x2: shoulder.x,
					y2: shoulder.y,
					'stroke-opacity': (0.14 + roll * 0.42).toFixed(2),
				});

				// Muslo
				setAttrs(thigh, { x1: KNEE.x, y1: KNEE.y, x2: hip.x, y2: hip.y });
				setAttrs(thighBone, { x1: KNEE.x, y1: KNEE.y, x2: hip.x, y2: hip.y });

				// Contorno del torso (espalda plana/ligeramente neutra)
				const hBack: Vec2 = { x: hip.x + nx * 9, y: hip.y + ny * 9 };
				const sBack: Vec2 = { x: shoulder.x + nx * 10, y: shoulder.y + ny * 10 };
				const sFront: Vec2 = { x: shoulder.x - nx * 10, y: shoulder.y - ny * 10 };
				const hFront: Vec2 = { x: hip.x - nx * 9, y: hip.y - ny * 9 };

				torsoPath.setAttribute(
					'd',
					[
						`M ${hBack.x.toFixed(1)} ${hBack.y.toFixed(1)}`,
						`L ${sBack.x.toFixed(1)} ${sBack.y.toFixed(1)}`,
						`L ${sFront.x.toFixed(1)} ${sFront.y.toFixed(1)}`,
						`L ${hFront.x.toFixed(1)} ${hFront.y.toFixed(1)}`,
						'Z',
					].join(' '),
				);

				// Recto abdominal en la cara ventral (inferior) del tronco
				const a1: Vec2 = {
					x: lerp(hFront.x, sFront.x, 0.14),
					y: lerp(hFront.y, sFront.y, 0.14),
				};
				const a2: Vec2 = {
					x: lerp(hFront.x, sFront.x, 0.78),
					y: lerp(hFront.y, sFront.y, 0.78),
				};
				const a2in: Vec2 = { x: a2.x + nx * 7.5, y: a2.y + ny * 7.5 };
				const a1in: Vec2 = { x: a1.x + nx * 7.5, y: a1.y + ny * 7.5 };

				absShape.setAttribute(
					'd',
					`M ${a1.x.toFixed(1)} ${a1.y.toFixed(1)} L ${a2.x.toFixed(1)} ${a2.y.toFixed(1)} L ${a2in.x.toFixed(1)} ${a2in.y.toFixed(1)} L ${a1in.x.toFixed(1)} ${a1in.y.toFixed(1)} Z`,
				);

				// Fibras longitudinales del recto abdominal bajo tensión anti-extensión
				const fStart: Vec2 = { x: a1.x + nx * 3.8, y: a1.y + ny * 3.8 };
				const fEnd: Vec2 = { x: a2.x + nx * 3.8, y: a2.y + ny * 3.8 };
				const mid1: Vec2 = { x: lerp(a1.x, a2.x, 0.35), y: lerp(a1.y, a2.y, 0.35) };
				const mid2: Vec2 = { x: lerp(a1.x, a2.x, 0.68), y: lerp(a1.y, a2.y, 0.68) };
				absFibers.setAttribute(
					'd',
					[
						`M ${fStart.x.toFixed(1)} ${fStart.y.toFixed(1)} L ${fEnd.x.toFixed(1)} ${fEnd.y.toFixed(1)}`,
						`M ${mid1.x.toFixed(1)} ${mid1.y.toFixed(1)} L ${(mid1.x + nx * 7).toFixed(1)} ${(mid1.y + ny * 7).toFixed(1)}`,
						`M ${mid2.x.toFixed(1)} ${mid2.y.toFixed(1)} L ${(mid2.x + nx * 7).toFixed(1)} ${(mid2.y + ny * 7).toFixed(1)}`,
					].join(' '),
				);

				// Cuello y cabeza alineados con la columna
				const neckEnd: Vec2 = { x: shoulder.x + ux * 11, y: shoulder.y + uy * 11 };
				const headCenter: Vec2 = { x: shoulder.x + ux * 23, y: shoulder.y + uy * 23 };
				setAttrs(neckLine, { x1: shoulder.x, y1: shoulder.y, x2: neckEnd.x, y2: neckEnd.y });
				setAttrs(headCircle, { cx: headCenter.x, cy: headCenter.y });

				// Brazo articulado con IK hacia el eje de la rueda
				const armIK = solve2BoneIK(shoulder, wheelPos, UPPER_ARM_LEN, FOREARM_LEN, -1);
				setAttrs(upperArm, {
					x1: shoulder.x,
					y1: shoulder.y,
					x2: armIK.joint.x,
					y2: armIK.joint.y,
				});
				setAttrs(upperArmBone, {
					x1: shoulder.x,
					y1: shoulder.y,
					x2: armIK.joint.x,
					y2: armIK.joint.y,
				});
				setAttrs(forearm, {
					x1: armIK.joint.x,
					y1: armIK.joint.y,
					x2: armIK.end.x,
					y2: armIK.end.y,
				});
				setAttrs(forearmBone, {
					x1: armIK.joint.x,
					y1: armIK.joint.y,
					x2: armIK.end.x,
					y2: armIK.end.y,
				});

				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(elbowJoint, { cx: armIK.joint.x, cy: armIK.joint.y });

				// Activación máxima en extensión completa (brazo de palanca máximo)
				const peakBoost = phase.id === 'peak' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.22 + roll * 0.68 + peakBoost, 0.22, 1);
				absShape.setAttribute('fill-opacity', (0.2 + activation * 0.66).toFixed(2));
				absShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				absFibers.setAttribute('stroke-opacity', (0.24 + activation * 0.62).toFixed(2));

				// Vector de fuerza
				if (phase.id === 'eccentric' || phase.id === 'concentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? 180 : 0;
					forceArrow.setAttribute(
						'transform',
						`translate(${wheelX.toFixed(1)} ${(WHEEL_Y - 26).toFixed(1)}) rotate(${dirDeg})`,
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
