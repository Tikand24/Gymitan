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

// Geometría biomecánica (vista lateral supina en colchoneta, rodillas flexionadas)
const MAT_Y = FLOOR_Y - 5;
const HIP: Vec2 = { x: 196, y: 204 };
const KNEE: Vec2 = { x: 244, y: 162 };
const ANKLE: Vec2 = { x: 282, y: 208 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'FLEXIÓN TORÁCICA',
		start: 0,
		end: 0.4,
		cue: 'Despega escápulas de la colchoneta acercando las costillas a la pelvis sin tirar del cuello.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.4,
		end: 0.56,
		cue: 'Sostén arriba exhalando el aire y apretando con fuerza la zona superior del recto abdominal.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Desciende despacio apoyando la espalda alta con control sin soltar la tensión abdominal.',
		emphasis: 'secondary',
	},
	{
		id: 'base',
		label: 'APOYO LUMBAR',
		start: 0.88,
		end: 1.0,
		cue: 'Mantén la zona lumbar pegada a la colchoneta y las manos suaves junto a las sienes.',
		emphasis: 'neutral',
	},
];

/** 0 = espalda alta apoyada, 1 = escápulas despegadas en flexión torácica máxima */
function computeCrunch(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const crunchAbdominalColchonetaAnimation: ExerciseAnimation = {
	id: 'crunch-abdominal-colchoneta',
	durationMs: 3000,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.48,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de crunch abdominal tradicional en colchoneta en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Colchoneta ----------
		svg.append(
			svgEl('rect', {
				x: 68,
				y: MAT_Y,
				width: 244,
				height: 5,
				rx: 2,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 0.9,
			}),
		);

		// ---------- 2. Guía de arco de elevación escapular ----------
		svg.append(
			svgEl('path', {
				d: 'M 128 202 Q 134 176 154 162',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.35,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: 128, cy: 202, r: 2.2, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: 154, cy: 162, r: 2.5, fill: '#abd600', opacity: 0.75 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-mat-crunch' });

		// Piernas flexionadas fijas con pies planos en colchoneta
		athlete.append(
			svgEl('path', {
				d: `M ${HIP.x} ${HIP.y} L ${KNEE.x} ${KNEE.y} L ${ANKLE.x} ${ANKLE.y}`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 14,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${HIP.x} ${HIP.y} L ${KNEE.x} ${KNEE.y} L ${ANKLE.x} ${ANKLE.y}`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pie apoyado plano
			svgEl('path', {
				d: `M ${ANKLE.x - 6} ${ANKLE.y + 1} L ${ANKLE.x + 16} ${ANKLE.y + 1} L ${ANKLE.x + 18} ${MAT_Y} L ${ANKLE.x - 8} ${MAT_Y} Z`,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			svgEl('circle', {
				cx: HIP.x,
				cy: HIP.y,
				r: 3,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: KNEE.x,
				cy: KNEE.y,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// Torso dinámico (zona lumbar anclada, zona torácica se enrolla)
		const torsoPath = svgEl('path', {
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Resaltado muscular: RECTO ABDOMINAL SUPERIOR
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
			r: 12,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Brazo con mano suave junto a la sien (sin tirar del cuello)
		const upperArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 9.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			stroke: '#292929',
			'stroke-width': 7.8,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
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
			torsoPath,
			absGroup,
			neckLine,
			headCircle,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 4. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · COLCHONETA · RECTO ABDOMINAL SUPERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const crunch = computeCrunch(t);

				// Hombro despega en arco corto (flexión torácica pura, lumbar fija)
				const shoulder: Vec2 = {
					x: lerp(128, 152, crunch),
					y: lerp(201, 165, crunch),
				};

				// Puntos de control del torso (espalda baja queda pegada a MAT_Y)
				const lumbarBack: Vec2 = { x: 168, y: MAT_Y - 1 };
				const bellyTopCtrl: Vec2 = {
					x: lerp(164, 174, crunch),
					y: lerp(188, 180, crunch),
				};

				torsoPath.setAttribute(
					'd',
					[
						`M ${HIP.x + 6} ${MAT_Y - 1}`,
						`Q ${lumbarBack.x} ${lumbarBack.y} ${(shoulder.x - 4).toFixed(1)} ${(shoulder.y + 8).toFixed(1)}`,
						`L ${(shoulder.x + 6).toFixed(1)} ${(shoulder.y - 10).toFixed(1)}`,
						`Q ${bellyTopCtrl.x.toFixed(1)} ${bellyTopCtrl.y.toFixed(1)} ${HIP.x + 4} ${HIP.y - 10}`,
						'Z',
					].join(' '),
				);

				// Recto abdominal superior (cara superior del abdomen comprimiéndose)
				const absLeft: Vec2 = {
					x: lerp(142, 160, crunch),
					y: lerp(189, 169, crunch),
				};
				const absRight: Vec2 = {
					x: 192,
					y: 193,
				};
				const absCtrlTop: Vec2 = {
					x: lerp(168, 176, crunch),
					y: lerp(187, 180, crunch),
				};
				const absCtrlBot: Vec2 = {
					x: lerp(166, 173, crunch),
					y: lerp(196, 190, crunch),
				};

				absShape.setAttribute(
					'd',
					[
						`M ${absLeft.x.toFixed(1)} ${absLeft.y.toFixed(1)}`,
						`Q ${absCtrlTop.x.toFixed(1)} ${absCtrlTop.y.toFixed(1)} ${absRight.x} ${absRight.y}`,
						`L ${absRight.x - 2} ${absRight.y + 8}`,
						`Q ${absCtrlBot.x.toFixed(1)} ${absCtrlBot.y.toFixed(1)} ${(absLeft.x - 3).toFixed(1)} ${(absLeft.y + 9).toFixed(1)}`,
						'Z',
					].join(' '),
				);

				// Segmentaciones del recto abdominal
				const s1x = lerp(absLeft.x, absRight.x, 0.34);
				const s1y = lerp(absLeft.y, absRight.y, 0.34);
				const s2x = lerp(absLeft.x, absRight.x, 0.66);
				const s2y = lerp(absLeft.y, absRight.y, 0.66);
				absFibers.setAttribute(
					'd',
					[
						`M ${s1x.toFixed(1)} ${(s1y + 1).toFixed(1)} L ${(s1x - 2).toFixed(1)} ${(s1y + 8).toFixed(1)}`,
						`M ${s2x.toFixed(1)} ${(s2y + 1).toFixed(1)} L ${(s2x - 2).toFixed(1)} ${(s2y + 8).toFixed(1)}`,
					].join(' '),
				);

				// Cuello y cabeza con alineación cervical neutra
				const headAngle = lerp(Math.PI + 0.06, Math.PI + 0.72, crunch);
				const neckEnd: Vec2 = {
					x: shoulder.x + Math.cos(headAngle) * 11,
					y: shoulder.y + Math.sin(headAngle) * 11,
				};
				const headCenter: Vec2 = {
					x: shoulder.x + Math.cos(headAngle) * 23,
					y: shoulder.y + Math.sin(headAngle) * 23,
				};
				setAttrs(neckLine, { x1: shoulder.x, y1: shoulder.y, x2: neckEnd.x, y2: neckEnd.y });
				setAttrs(headCircle, { cx: headCenter.x, cy: headCenter.y });

				// Codo abierto y mano apoyada suavemente junto a la sien
				const elbow: Vec2 = {
					x: shoulder.x + lerp(10, 14, crunch),
					y: shoulder.y - lerp(22, 18, crunch),
				};
				const hand: Vec2 = {
					x: headCenter.x + lerp(4, 7, crunch),
					y: headCenter.y - lerp(6, 4, crunch),
				};

				setAttrs(upperArm, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				// Activación del recto abdominal superior
				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.22 + crunch * 0.66 + peakBoost, 0.22, 1);
				absShape.setAttribute('fill-opacity', (0.2 + activation * 0.66).toFixed(2));
				absShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				absFibers.setAttribute('stroke-opacity', (0.24 + activation * 0.62).toFixed(2));

				// Vector de fuerza
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -52 : 128;
					forceArrow.setAttribute(
						'transform',
						`translate(${(shoulder.x - 16).toFixed(1)} ${(shoulder.y - 34).toFixed(1)}) rotate(${dirDeg})`,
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
