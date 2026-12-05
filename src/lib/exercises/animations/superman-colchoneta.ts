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

// Geometría biomecánica (vista lateral, decúbito prono en colchoneta)
const PELVIS: Vec2 = { x: 190, y: 205 };

const SHOULDER_REST: Vec2 = { x: 248, y: 204 };
const SHOULDER_PEAK: Vec2 = { x: 244, y: 174 };

const HAND_REST: Vec2 = { x: 318, y: 208 };
const HAND_PEAK: Vec2 = { x: 312, y: 146 };

const KNEE_REST: Vec2 = { x: 138, y: 208 };
const KNEE_PEAK: Vec2 = { x: 140, y: 189 };

const ANKLE_REST: Vec2 = { x: 86, y: 210 };
const ANKLE_PEAK: Vec2 = { x: 90, y: 168 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.34,
		cue: 'Eleva simultáneamente brazos, pecho y piernas desde glúteos y erectores espinales sin tirones.',
		emphasis: 'primary',
	},
	{
		id: 'hold',
		label: 'ISOMÉTRICO',
		start: 0.34,
		end: 0.6,
		cue: 'Sostén la extensión lumbar controlada con mirada hacia la colchoneta para proteger las cervicales.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.6,
		end: 0.88,
		cue: 'Desciende brazos y piernas de manera uniforme manteniendo el abdomen conectado.',
		emphasis: 'secondary',
	},
	{
		id: 'rest',
		label: 'RELAJACIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Apoya brevemente sobre la colchoneta y prepara la siguiente contracción posterior.',
		emphasis: 'neutral',
	},
];

/** 0 = tumbado en colchoneta, 1 = extensión máxima controlada */
function computeLift(t: number): number {
	if (t < 0.34) return easeInOutCubic(t / 0.34);
	if (t < 0.6) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.6) / 0.28);
	return 0;
}

export const supermanColchonetaAnimation: ExerciseAnimation = {
	id: 'superman-colchoneta',
	durationMs: 3600,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.47,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de ejercicio Superman en colchoneta en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Colchoneta ----------
		svg.append(
			svgEl('rect', {
				x: 48,
				y: FLOOR_Y - 5,
				width: 294,
				height: 5,
				rx: 1.5,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
			}),
		);

		// ---------- 2. Guías verticales de elevación de manos y tobillos ----------
		svg.append(
			svgEl('line', {
				x1: HAND_PEAK.x,
				y1: HAND_REST.y,
				x2: HAND_PEAK.x,
				y2: HAND_PEAK.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: HAND_PEAK.x, cy: HAND_PEAK.y, r: 2.5, fill: '#abd600', opacity: 0.8 }),
			svgEl('line', {
				x1: ANKLE_PEAK.x,
				y1: ANKLE_REST.y,
				x2: ANKLE_PEAK.x,
				y2: ANKLE_PEAK.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: ANKLE_PEAK.x,
				cy: ANKLE_PEAK.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.8,
			}),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-superman' });

		// Extremidades del lado lejano (profundidad)
		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 11,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const backArm = svgEl('line', {
			stroke: '#1e1e1e',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});

		// Pierna delantera
		const leg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#272727',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const legBone = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Torso flexible (curvatura dorsal suave)
		const torsoPath = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#242424',
			'stroke-width': 19,
			'stroke-linecap': 'round',
		});
		const torsoOutline = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.32)',
			'stroke-width': 1.2,
			'stroke-dasharray': '3 3',
		});

		// Cuello y cabeza (mirada neutra hacia la colchoneta)
		const neck = svgEl('line', {
			stroke: '#2a2a2a',
			'stroke-width': 8,
			'stroke-linecap': 'round',
		});
		const head = svgEl('circle', {
			r: 11.5,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// ---------- 4. Resaltado muscular: Erectores de la columna + glúteo ----------
		const erectorGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const erectorShape = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: accentColor,
			'stroke-width': 7,
			'stroke-linecap': 'round',
			'stroke-opacity': 0.45,
		});
		const erectorFibers = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-width': 1,
			'stroke-linecap': 'round',
			'stroke-opacity': 0.45,
		});
		erectorGroup.append(erectorShape, erectorFibers);

		const gluteGlow = svgEl('ellipse', {
			cx: PELVIS.x - 10,
			cy: PELVIS.y - 4,
			rx: 12,
			ry: 7,
			fill: accentColor,
			'fill-opacity': 0.25,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});

		// Brazo delantero extendido
		const arm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 9,
			'stroke-linecap': 'round',
		});
		const armBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Articulaciones
		const hipJoint = svgEl('circle', {
			cx: PELVIS.x,
			cy: PELVIS.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.2,
		});
		const shoulderJoint = svgEl('circle', {
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const kneeJoint = svgEl('circle', {
			r: 2.7,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.55)',
			'stroke-width': 1.1,
		});

		athlete.append(
			backLeg,
			backArm,
			leg,
			legBone,
			torsoPath,
			torsoOutline,
			gluteGlow,
			erectorGroup,
			neck,
			head,
			arm,
			armBone,
			hipJoint,
			shoulderJoint,
			kneeJoint,
		);
		svg.append(athlete);

		// ---------- 5. Vectores de fuerza de elevación ----------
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
		viewTag.textContent = 'VISTA LATERAL · COLCHONETA · SUPERMAN';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const lift = computeLift(t);

				const shoulder: Vec2 = {
					x: lerp(SHOULDER_REST.x, SHOULDER_PEAK.x, lift),
					y: lerp(SHOULDER_REST.y, SHOULDER_PEAK.y, lift),
				};
				const hand: Vec2 = {
					x: lerp(HAND_REST.x, HAND_PEAK.x, lift),
					y: lerp(HAND_REST.y, HAND_PEAK.y, lift),
				};
				const knee: Vec2 = {
					x: lerp(KNEE_REST.x, KNEE_PEAK.x, lift),
					y: lerp(KNEE_REST.y, KNEE_PEAK.y, lift),
				};
				const ankle: Vec2 = {
					x: lerp(ANKLE_REST.x, ANKLE_PEAK.x, lift),
					y: lerp(ANKLE_REST.y, ANKLE_PEAK.y, lift),
				};

				// Punto de control lumbar para la curva del torso
				const midSpine: Vec2 = {
					x: (PELVIS.x + shoulder.x) / 2,
					y: lerp(PELVIS.y - 2, PELVIS.y - 6, lift),
				};

				const torsoD = `M ${PELVIS.x} ${PELVIS.y} Q ${midSpine.x.toFixed(1)} ${midSpine.y.toFixed(1)} ${shoulder.x.toFixed(1)} ${shoulder.y.toFixed(1)}`;
				torsoPath.setAttribute('d', torsoD);
				torsoOutline.setAttribute('d', torsoD);

				// Erectores espinales corriendo a lo largo de la cara dorsal del torso
				const erectorD = `M ${(PELVIS.x + 2).toFixed(1)} ${(PELVIS.y - 7).toFixed(1)} Q ${midSpine.x.toFixed(1)} ${(midSpine.y - 8).toFixed(1)} ${(shoulder.x - 4).toFixed(1)} ${(shoulder.y - 6).toFixed(1)}`;
				erectorShape.setAttribute('d', erectorD);
				erectorFibers.setAttribute('d', erectorD);

				// Cabeza neutra en línea con el segmento torácico
				const headPos: Vec2 = {
					x: shoulder.x + lerp(22, 20, lift),
					y: shoulder.y - lerp(3, 12, lift),
				};
				setAttrs(neck, {
					x1: shoulder.x + 4,
					y1: shoulder.y - 1,
					x2: headPos.x - 9,
					y2: headPos.y + 3,
				});
				setAttrs(head, { cx: headPos.x, cy: headPos.y });

				// Piernas y brazos
				const legD = `M ${PELVIS.x} ${PELVIS.y} L ${knee.x.toFixed(1)} ${knee.y.toFixed(1)} L ${ankle.x.toFixed(1)} ${ankle.y.toFixed(1)}`;
				leg.setAttribute('d', legD);
				legBone.setAttribute('d', legD);
				backLeg.setAttribute(
					'd',
					`M ${PELVIS.x} ${PELVIS.y - 4} L ${(knee.x - 2).toFixed(1)} ${(knee.y - 5).toFixed(1)} L ${(ankle.x - 3).toFixed(1)} ${(ankle.y - 5).toFixed(1)}`,
				);

				setAttrs(arm, { x1: shoulder.x, y1: shoulder.y, x2: hand.x, y2: hand.y });
				setAttrs(armBone, { x1: shoulder.x, y1: shoulder.y, x2: hand.x, y2: hand.y });
				setAttrs(backArm, {
					x1: shoulder.x,
					y1: shoulder.y - 4,
					x2: hand.x - 3,
					y2: hand.y - 5,
				});

				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });

				// Activación de erectores espinales
				const holdBoost = phase.id === 'hold' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.16 + lift * 0.72 + holdBoost, 0.16, 1);

				erectorShape.setAttribute('stroke-opacity', (0.22 + activation * 0.72).toFixed(2));
				erectorShape.setAttribute('stroke-width', (5.5 + activation * 3.5).toFixed(2));
				erectorFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));
				gluteGlow.setAttribute('fill-opacity', (0.14 + activation * 0.45).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x - 10).toFixed(1)} ${(hand.y - 22).toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'hold');
			},
		};
	},
};
