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

// Geometría biomecánica (vista lateral en cuadrupedia sobre colchoneta, columna horizontal fija)
const HIP: Vec2 = { x: 160, y: 152 };
const SHOULDER: Vec2 = { x: 232, y: 152 };

// Brazo móvil (empieza apoyado en el suelo y se extiende recto al frente)
const ELBOW_START: Vec2 = { x: 232, y: 183 };
const ELBOW_EXT: Vec2 = { x: 268, y: 151 };
const HAND_START: Vec2 = { x: 232, y: 214 };
const HAND_EXT: Vec2 = { x: 304, y: 150 };

// Pierna móvil contralateral (empieza apoyada de rodilla y se extiende recta atrás)
const KNEE_START: Vec2 = { x: 160, y: 211 };
const KNEE_EXT: Vec2 = { x: 116, y: 152 };
const ANKLE_START: Vec2 = { x: 114, y: 213 };
const ANKLE_EXT: Vec2 = { x: 72, y: 153 };

const PHASES: ExercisePhase[] = [
	{
		id: 'extend',
		label: 'EXTENSIÓN CRUZADA',
		start: 0,
		end: 0.34,
		cue: 'Extiende brazo derecho al frente y pierna izquierda atrás en línea recta sin arquear la espalda baja.',
		emphasis: 'primary',
	},
	{
		id: 'hold',
		label: 'ESTABILIZACIÓN',
		start: 0.34,
		end: 0.62,
		cue: 'Mantén una línea horizontal continua de mano a talón activando erectores espinales, glúteo y core.',
		emphasis: 'primary',
	},
	{
		id: 'return',
		label: 'RETORNO',
		start: 0.62,
		end: 0.88,
		cue: 'Regresa mano y rodilla a la colchoneta con control sin rotar la pelvis ni hundir los hombros.',
		emphasis: 'secondary',
	},
	{
		id: 'quadruped',
		label: 'CUADRUPEDIA',
		start: 0.88,
		end: 1.0,
		cue: 'Apoyo estable en cuatro puntos con muñecas bajo hombros y rodillas bajo caderas.',
		emphasis: 'neutral',
	},
];

/** 0 = cuadrupedia apoyada, 1 = extensión cruzada horizontal completa */
function computeExtension(t: number): number {
	if (t < 0.34) return easeInOutCubic(t / 0.34);
	if (t < 0.62) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.62) / 0.26);
	return 0;
}

export const birdDogAnimation: ExerciseAnimation = {
	id: 'bird-dog',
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
			'Animación biomecánica de Bird-Dog en cuadrupedia sobre colchoneta en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Colchoneta ----------
		svg.append(
			svgEl('rect', {
				x: 64,
				y: FLOOR_Y - 5,
				width: 266,
				height: 5,
				rx: 1.5,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
			}),
		);

		// ---------- 2. Guía horizontal de alineación neutra (sin arqueo lumbar) ----------
		svg.append(
			svgEl('line', {
				x1: ANKLE_EXT.x - 8,
				y1: HIP.y,
				x2: HAND_EXT.x + 8,
				y2: SHOULDER.y - 2,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: ANKLE_EXT.x, cy: ANKLE_EXT.y, r: 2.5, fill: '#abd600', opacity: 0.8 }),
			svgEl('circle', { cx: HAND_EXT.x, cy: HAND_EXT.y, r: 2.5, fill: '#abd600', opacity: 0.8 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-birddog' });

		// Extremidades de apoyo fijas (capa trasera de profundidad)
		athlete.append(
			// Pierna de apoyo (rodilla y empeine en colchoneta)
			svgEl('path', {
				d: `M ${HIP.x + 4} ${HIP.y + 4} L ${HIP.x + 4} 211 L ${HIP.x - 42} 214`,
				fill: 'none',
				stroke: '#1d1d1d',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Brazo de apoyo (mano firme bajo hombro)
			svgEl('line', {
				x1: SHOULDER.x - 4,
				y1: SHOULDER.y + 4,
				x2: SHOULDER.x - 4,
				y2: 214,
				stroke: '#1e1e1e',
				'stroke-width': 9,
				'stroke-linecap': 'round',
			}),
			// Torso horizontal rígido (columna neutra inmóvil)
			svgEl('path', {
				d: `M ${HIP.x - 8} ${HIP.y - 10} C ${HIP.x + 18} ${HIP.y - 11}, ${SHOULDER.x - 16} ${SHOULDER.y - 11}, ${SHOULDER.x + 8} ${SHOULDER.y - 9} C ${SHOULDER.x + 14} ${SHOULDER.y - 2}, ${SHOULDER.x + 12} ${SHOULDER.y + 10}, ${SHOULDER.x + 4} ${SHOULDER.y + 12} C ${SHOULDER.x - 18} ${SHOULDER.y + 12}, ${HIP.x + 16} ${HIP.y + 11}, ${HIP.x - 6} ${HIP.y + 9} C ${HIP.x - 13} ${HIP.y + 5}, ${HIP.x - 13} ${HIP.y - 6}, ${HIP.x - 8} ${HIP.y - 10} Z`,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Línea de columna neutra
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y - 4,
				x2: SHOULDER.x,
				y2: SHOULDER.y - 4,
				stroke: 'rgba(229,226,225,0.3)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Cuello y cabeza neutra (mirada a la colchoneta)
			svgEl('line', {
				x1: SHOULDER.x + 10,
				y1: SHOULDER.y - 2,
				x2: SHOULDER.x + 20,
				y2: SHOULDER.y - 4,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: SHOULDER.x + 31,
				cy: SHOULDER.y - 5,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Resaltado muscular: Erectores espinales + Glúteo ----------
		const erectorGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const erectorShape = svgEl('path', {
			d: `M ${HIP.x + 2} ${HIP.y - 10} C ${HIP.x + 22} ${HIP.y - 12}, ${SHOULDER.x - 20} ${SHOULDER.y - 12}, ${SHOULDER.x - 6} ${SHOULDER.y - 9} C ${SHOULDER.x - 6} ${SHOULDER.y - 3}, ${SHOULDER.x - 22} ${SHOULDER.y - 3}, ${HIP.x + 16} ${HIP.y - 3} C ${HIP.x + 6} ${HIP.y - 3}, ${HIP.x + 1} ${HIP.y - 6}, ${HIP.x + 2} ${HIP.y - 10} Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const erectorFibers = svgEl('path', {
			d: `M ${HIP.x + 7} ${HIP.y - 8} L ${SHOULDER.x - 10} ${SHOULDER.y - 8} M ${HIP.x + 9} ${HIP.y - 5} L ${SHOULDER.x - 12} ${SHOULDER.y - 5}`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		erectorGroup.append(erectorShape, erectorFibers);

		const gluteGlow = svgEl('ellipse', {
			cx: HIP.x - 6,
			cy: HIP.y - 4,
			rx: 12,
			ry: 8,
			fill: accentColor,
			'fill-opacity': 0.28,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});

		// Extremidades móviles (brazo delantero + pierna trasera contralateral)
		const movingLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#282828',
			'stroke-width': 13.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const movingLegBone = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		const movingArm = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#2c2c2c',
			'stroke-width': 9.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const movingArmBone = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.46)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Articulaciones clave
		const hipJoint = svgEl('circle', {
			cx: HIP.x,
			cy: HIP.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const shoulderJoint = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const movingKneeJoint = svgEl('circle', {
			r: 2.8,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.55)',
			'stroke-width': 1.1,
		});
		const movingElbowJoint = svgEl('circle', {
			r: 2.7,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.55)',
			'stroke-width': 1.1,
		});

		athlete.append(
			gluteGlow,
			erectorGroup,
			movingLeg,
			movingLegBone,
			movingArm,
			movingArmBone,
			hipJoint,
			shoulderJoint,
			movingKneeJoint,
			movingElbowJoint,
		);
		svg.append(athlete);

		// ---------- 5. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · CUADRUPEDIA · BIRD-DOG';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const ext = computeExtension(t);

				// Trayectoria en arco suave para brazo y pierna al despegar de la colchoneta
				const elbow: Vec2 = {
					x: lerp(ELBOW_START.x, ELBOW_EXT.x, ext),
					y: lerp(ELBOW_START.y, ELBOW_EXT.y, ext) + Math.sin(ext * Math.PI) * 5,
				};
				const hand: Vec2 = {
					x: lerp(HAND_START.x, HAND_EXT.x, ext),
					y: lerp(HAND_START.y, HAND_EXT.y, ext) + Math.sin(ext * Math.PI) * 8,
				};

				const knee: Vec2 = {
					x: lerp(KNEE_START.x, KNEE_EXT.x, ext),
					y: lerp(KNEE_START.y, KNEE_EXT.y, ext) + Math.sin(ext * Math.PI) * 5,
				};
				const ankle: Vec2 = {
					x: lerp(ANKLE_START.x, ANKLE_EXT.x, ext),
					y: lerp(ANKLE_START.y, ANKLE_EXT.y, ext) + Math.sin(ext * Math.PI) * 8,
				};

				const armD = `M ${SHOULDER.x} ${SHOULDER.y} L ${elbow.x.toFixed(1)} ${elbow.y.toFixed(1)} L ${hand.x.toFixed(1)} ${hand.y.toFixed(1)}`;
				movingArm.setAttribute('d', armD);
				movingArmBone.setAttribute('d', armD);

				const legD = `M ${HIP.x} ${HIP.y} L ${knee.x.toFixed(1)} ${knee.y.toFixed(1)} L ${ankle.x.toFixed(1)} ${ankle.y.toFixed(1)}`;
				movingLeg.setAttribute('d', legD);
				movingLegBone.setAttribute('d', legD);

				setAttrs(movingElbowJoint, { cx: elbow.x, cy: elbow.y });
				setAttrs(movingKneeJoint, { cx: knee.x, cy: knee.y });

				// Activación de erectores espinales y glúteo en estabilización anti-rotacional
				const holdBoost = phase.id === 'hold' ? 0.16 : phase.id === 'extend' ? 0.1 : 0;
				const activation = clamp(0.2 + ext * 0.66 + holdBoost, 0.2, 1);

				erectorShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				erectorShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				erectorFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.65).toFixed(2));
				gluteGlow.setAttribute('fill-opacity', (0.16 + activation * 0.5).toFixed(2));

				if (phase.id === 'extend' || phase.id === 'return') {
					const isExt = phase.id === 'extend';
					const color = isExt ? '#abd600' : accentColor;
					const dirDeg = isExt ? -18 : 162;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x - 4).toFixed(1)} ${(hand.y - 22).toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isExt ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'extend' || phase.id === 'hold');
			},
		};
	},
};
