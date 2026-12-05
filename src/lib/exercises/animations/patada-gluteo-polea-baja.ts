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

// Geometría biomecánica (vista lateral mirando a la izquierda hacia la torre de polea baja)
const PULLEY: Vec2 = { x: 114, y: 204 };
const HIP: Vec2 = { x: 204, y: 122 };
const SUPPORT_ANKLE: Vec2 = { x: 196, y: 214 };
const THIGH_LEN = 50;
const SHIN_LEN = 46;

// Barrido angular del tobillo con tobillera (en radianes respecto a la cadera)
const ANKLE_ANGLE_START = 1.78; // ~102° (ligeramente adelantado/debajo de la cadera)
const ANKLE_ANGLE_PEAK = 0.34; // ~19° (extensión trasera sin hiperextensión lumbar)
const ANKLE_DIST_START = 88;
const ANKLE_DIST_PEAK = 93.5;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0,
		end: 0.38,
		cue: 'Extiende la pierna hacia atrás desde el glúteo manteniendo el tronco estable y el core firme.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.38,
		end: 0.54,
		cue: 'Sostén 1 segundo la máxima extensión apretando el glúteo mayor sin arquear la espalda baja.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'RETORNO',
		start: 0.54,
		end: 0.86,
		cue: 'Regresa el tobillo de forma controlada resistiendo la tracción constante de la polea baja.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'CONTROL',
		start: 0.86,
		end: 1.0,
		cue: 'Detén el retorno manteniendo tensión en el cable antes de iniciar la siguiente patada.',
		emphasis: 'neutral',
	},
];

/** 0 = tobillo adelante/abajo, 1 = extensión máxima trasera */
function computeKick(t: number): number {
	if (t < 0.38) return easeInOutCubic(t / 0.38);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutSine((t - 0.54) / 0.32);
	return 0;
}

export const patadaGluteoPoleaBajaAnimation: ExerciseAnimation = {
	id: 'patada-gluteo-polea-baja',
	durationMs: 3000,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.46,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de patada de glúteo en polea baja en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea baja ----------
		const tower = svgEl('g', { id: 'low-pulley-tower' });
		tower.append(
			// Base de la torre
			svgEl('rect', {
				x: 68,
				y: 212,
				width: 58,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Estructura vertical de la torre
			svgEl('rect', {
				x: 78,
				y: 38,
				width: 34,
				height: 174,
				rx: 2,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1.1,
			}),
			// Riel interno de placas
			svgEl('line', {
				x1: 95,
				y1: 44,
				x2: 95,
				y2: 206,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1.5,
			}),
			// Barra de sujeción frontal para manos
			svgEl('path', {
				d: 'M 112 96 L 128 96 L 128 124 L 112 124',
				fill: 'none',
				stroke: '#353534',
				'stroke-width': 4,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Polea baja (rueda)
			svgEl('circle', {
				cx: PULLEY.x,
				cy: PULLEY.y,
				r: 7,
				fill: '#242424',
				stroke: accentColor,
				'stroke-opacity': 0.7,
				'stroke-width': 1.3,
			}),
			svgEl('circle', {
				cx: PULLEY.x,
				cy: PULLEY.y,
				r: 2.2,
				fill: '#e5e2e1',
			}),
		);
		svg.append(tower);

		// ---------- 2. Pila de placas móvil ----------
		const weightStack = svgEl('rect', {
			x: 83,
			y: 146,
			width: 24,
			height: 46,
			rx: 1,
			fill: '#2b2b2b',
			stroke: accentColor,
			'stroke-opacity': 0.6,
			'stroke-width': 1.1,
		});
		svg.append(weightStack);

		// ---------- 3. Arco guía de trayectoria del tobillo ----------
		const startX = HIP.x + Math.cos(ANKLE_ANGLE_START) * ANKLE_DIST_START;
		const startY = HIP.y + Math.sin(ANKLE_ANGLE_START) * ANKLE_DIST_START;
		const peakX = HIP.x + Math.cos(ANKLE_ANGLE_PEAK) * ANKLE_DIST_PEAK;
		const peakY = HIP.y + Math.sin(ANKLE_ANGLE_PEAK) * ANKLE_DIST_PEAK;

		svg.append(
			svgEl('path', {
				d: `M ${startX.toFixed(1)} ${startY.toFixed(1)} A 91 91 0 0 0 ${peakX.toFixed(1)} ${peakY.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: peakX.toFixed(1),
				cy: peakY.toFixed(1),
				r: 2.5,
				fill: '#abd600',
				opacity: 0.8,
			}),
			svgEl('circle', {
				cx: startX.toFixed(1),
				cy: startY.toFixed(1),
				r: 2.3,
				fill: accentColor,
				opacity: 0.6,
			}),
		);

		// ---------- 4. Cable de tensión (polea baja -> tobillera) ----------
		const cable = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: startX,
			y2: startY,
			stroke: '#e5e2e1',
			'stroke-opacity': 0.75,
			'stroke-width': 1.5,
		});
		svg.append(cable);

		// ---------- 5. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-cable-kickback' });

		// Pierna de apoyo (profundidad)
		athlete.append(
			svgEl('path', {
				d: `M ${HIP.x - 4} ${HIP.y} L 194 168 L ${SUPPORT_ANKLE.x} ${SUPPORT_ANKLE.y}`,
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pie de apoyo mirando a la izquierda
			svgEl('path', {
				d: `M ${SUPPORT_ANKLE.x + 7} ${SUPPORT_ANKLE.y - 3} L ${SUPPORT_ANKLE.x - 8} ${SUPPORT_ANKLE.y - 1} L ${SUPPORT_ANKLE.x - 20} ${FLOOR_Y - 1} L ${SUPPORT_ANKLE.x + 8} ${FLOOR_Y - 1} Z`,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			// Torso ligeramente inclinado hacia la torre
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: 168,
				y2: 78,
				stroke: '#252525',
				'stroke-width': 18,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: 168,
				y2: 78,
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			// Cabeza
			svgEl('circle', {
				cx: 155,
				cy: 61,
				r: 11,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Brazos sujetando el soporte de la torre
			svgEl('path', {
				d: 'M 166 84 L 148 104 L 128 108',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 7.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Pierna activa (2-bone IK)
		const thigh = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x,
			y2: HIP.y,
			stroke: '#282828',
			'stroke-width': 15.5,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x,
			y2: HIP.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const shin = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x,
			y2: HIP.y,
			stroke: '#262626',
			'stroke-width': 11.5,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x,
			y2: HIP.y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Tobillera + pie activo
		const cuffAndFoot = svgEl('g', { id: 'ankle-cuff-foot' });
		cuffAndFoot.append(
			svgEl('path', {
				d: 'M -5 -3 L 7 -3 L 9 6 L -12 7 L -10 2 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.1,
			}),
			svgEl('rect', {
				x: -6,
				y: -7,
				width: 12,
				height: 6,
				rx: 2,
				fill: '#1b1b1b',
				stroke: accentColor,
				'stroke-width': 1.3,
			}),
		);

		// Resaltado muscular: Glúteo mayor (zona posterior derecha de la cadera)
		const gluteGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const gluteShape = svgEl('path', {
			d: 'M 202 111 C 216 109, 224 119, 220 131 C 215 137, 205 135, 201 128 C 199 121, 199 114, 202 111 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const gluteFibers = svgEl('path', {
			d: 'M 206 116 Q 214 119 216 127 M 204 121 Q 211 124 212 130',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		gluteGroup.append(gluteShape, gluteFibers);

		// Articulaciones
		const hipJoint = svgEl('circle', {
			cx: HIP.x,
			cy: HIP.y,
			r: 3.4,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const kneeJoint = svgEl('circle', {
			cx: HIP.x,
			cy: HIP.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			thigh,
			thighBone,
			shin,
			shinBone,
			cuffAndFoot,
			gluteGroup,
			hipJoint,
			kneeJoint,
		);
		svg.append(athlete);

		// ---------- 6. Vector de fuerza tangencial al arco ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -11 0 L 11 0 M 5 -4.5 L 11 0 L 5 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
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
		viewTag.textContent = 'VISTA LATERAL · POLEA BAJA · GLÚTEO MAYOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const kick = computeKick(t);
				const angle = lerp(ANKLE_ANGLE_START, ANKLE_ANGLE_PEAK, kick);
				const dist = lerp(ANKLE_DIST_START, ANKLE_DIST_PEAK, kick);

				const ankleTarget: Vec2 = {
					x: HIP.x + Math.cos(angle) * dist,
					y: HIP.y + Math.sin(angle) * dist,
				};

				// 2-bone IK: atleta mirando a la izquierda, flexión natural de rodilla hacia izquierda-abajo (+1)
				const { joint: knee, end: ankle } = solve2BoneIK(HIP, ankleTarget, THIGH_LEN, SHIN_LEN, 1);

				setAttrs(thigh, { x2: knee.x.toFixed(1), y2: knee.y.toFixed(1) });
				setAttrs(thighBone, { x2: knee.x.toFixed(1), y2: knee.y.toFixed(1) });
				setAttrs(shin, {
					x1: knee.x.toFixed(1),
					y1: knee.y.toFixed(1),
					x2: ankle.x.toFixed(1),
					y2: ankle.y.toFixed(1),
				});
				setAttrs(shinBone, {
					x1: knee.x.toFixed(1),
					y1: knee.y.toFixed(1),
					x2: ankle.x.toFixed(1),
					y2: ankle.y.toFixed(1),
				});
				setAttrs(kneeJoint, { cx: knee.x.toFixed(1), cy: knee.y.toFixed(1) });

				// Orientar tobillera + pie según el ángulo de la tibia
				const shinDeg = (Math.atan2(ankle.y - knee.y, ankle.x - knee.x) * 180) / Math.PI;
				cuffAndFoot.setAttribute(
					'transform',
					`translate(${ankle.x.toFixed(1)} ${ankle.y.toFixed(1)}) rotate(${(shinDeg - 90).toFixed(1)})`,
				);

				// Cable y pila de placas
				setAttrs(cable, { x2: ankle.x.toFixed(1), y2: ankle.y.toFixed(1) });
				setAttrs(weightStack, { y: (152 - kick * 40).toFixed(1) });

				// Activación muscular (tensión continua por polea, pico máximo en extensión trasera)
				const peakBoost = phase.id === 'peak' ? 0.2 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.24 + kick * 0.66 + peakBoost, 0.24, 1);
				gluteShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				gluteShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				gluteFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector de fuerza tangencial al movimiento del tobillo
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const tangentDeg = ((angle - Math.PI / 2) * 180) / Math.PI;
					const dirDeg = isConc ? tangentDeg : tangentDeg + 180;
					forceArrow.setAttribute(
						'transform',
						`translate(${(ankle.x + 16).toFixed(1)} ${(ankle.y - 14).toFixed(1)}) rotate(${dirDeg.toFixed(1)})`,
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
