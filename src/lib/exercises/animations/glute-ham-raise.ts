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

// Geometría biomecánica (vista lateral, Glute-Ham Raise en aparato GHD)
const ANKLE: Vec2 = { x: 96, y: 164 };
const KNEE: Vec2 = { x: 150, y: 160 };
const THIGH_LEN = 46;
const TORSO_LEN = 54;

// Ángulo del bloque muslo+torso respecto a la vertical (10° = erguido arriba, 88° = horizontal)
const BODY_DEG_TOP = 10;
const BODY_DEG_BOTTOM = 88;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0,
		end: 0.44,
		cue: 'Desciende controlado extendiendo las rodillas sobre la almohadilla manteniendo cadera y tronco alineados.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'EXTENSIÓN',
		start: 0.44,
		end: 0.56,
		cue: 'Alcanza la horizontal con glúteos apretados y abdomen firme evitando que la cadera se quiebre.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0.56,
		end: 0.88,
		cue: 'Presiona los pies contra la placa y flexiona las rodillas tirando con los isquiotibiales para subir.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Finaliza erguido sobre las rodillas contrayendo isquiotibiales y glúteos al máximo.',
		emphasis: 'neutral',
	},
];

/** 0 = erguido vertical sobre rodillas, 1 = extendido horizontalmente */
function computeExtension(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.56) / 0.32);
	return 0;
}

function pointFromVertical(origin: Vec2, len: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.sin(rad) * len,
		y: origin.y - Math.cos(rad) * len,
	};
}

export const gluteHamRaiseAnimation: ExerciseAnimation = {
	id: 'glute-ham-raise',
	durationMs: 3500,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.5,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de Glute-Ham Raise en aparato GHD en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura del aparato GHD (Glute-Ham Developer) ----------
		const ghd = svgEl('g', { id: 'ghd-apparatus' });
		ghd.append(
			// Base horizontal de acero
			svgEl('rect', {
				x: 64,
				y: 211,
				width: 178,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Soporte trasero de la placa de pies
			svgEl('rect', {
				x: 80,
				y: 136,
				width: 9,
				height: 75,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Barra horizontal de ajuste entre pies y almohadilla
			svgEl('rect', {
				x: 89,
				y: 184,
				width: 92,
				height: 8,
				fill: '#202020',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			// Placa vertical metálica de apoyo de pies
			svgEl('rect', {
				x: 78,
				y: 140,
				width: 6,
				height: 46,
				rx: 1,
				fill: '#2c2c2c',
				stroke: 'rgba(229,226,225,0.38)',
				'stroke-width': 1.1,
			}),
			// Columna delantera de la almohadilla semicircular
			svgEl('rect', {
				x: 174,
				y: 164,
				width: 11,
				height: 47,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Soporte delantero de estabilidad / asidero
			svgEl('path', {
				d: 'M 224 211 L 224 188 L 210 188',
				fill: 'none',
				stroke: '#2b2b2b',
				'stroke-width': 6,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Almohadilla semicircular (half-moon pad) bajo muslos/rodillas
			svgEl('path', {
				d: 'M 150 176 A 28 24 0 0 1 206 176 L 206 184 L 150 184 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1.3,
			}),
		);
		svg.append(ghd);

		// ---------- 2. Guía de arco de trayectoria del torso ----------
		const shoulderRadius = THIGH_LEN + TORSO_LEN;
		const pTop = pointFromVertical(KNEE, shoulderRadius, BODY_DEG_TOP);
		const pBottom = pointFromVertical(KNEE, shoulderRadius, BODY_DEG_BOTTOM);
		svg.append(
			svgEl('path', {
				d: `M ${pTop.x.toFixed(1)} ${pTop.y.toFixed(1)} A ${shoulderRadius} ${shoulderRadius} 0 0 1 ${pBottom.x.toFixed(1)} ${pBottom.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pBottom.x, cy: pBottom.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-ghr' });

		// Pie fijo contra la placa trasera + tibia horizontal anclada
		athlete.append(
			svgEl('path', {
				d: `M ${ANKLE.x - 11} ${ANKLE.y - 12} L ${ANKLE.x - 5} ${ANKLE.y - 12} L ${ANKLE.x} ${ANKLE.y + 6} L ${ANKLE.x - 11} ${ANKLE.y + 8} Z`,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.38)',
				'stroke-width': 1.1,
			}),
			svgEl('line', {
				x1: ANKLE.x,
				y1: ANKLE.y,
				x2: KNEE.x,
				y2: KNEE.y,
				stroke: '#252525',
				'stroke-width': 12,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: ANKLE.x,
				y1: ANKLE.y,
				x2: KNEE.x,
				y2: KNEE.y,
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			// Rodillos de anclaje de tobillos (superior e inferior)
			svgEl('circle', {
				cx: ANKLE.x + 2,
				cy: ANKLE.y - 11,
				r: 6,
				fill: '#1c1c1c',
				stroke: '#abd600',
				'stroke-width': 1.4,
			}),
			svgEl('circle', {
				cx: ANKLE.x + 2,
				cy: ANKLE.y + 11,
				r: 6,
				fill: '#1c1c1c',
				stroke: 'rgba(229,226,225,0.38)',
				'stroke-width': 1.2,
			}),
		);

		// Muslo móvil pivotando sobre la rodilla
		const thigh = svgEl('line', {
			x1: KNEE.x,
			y1: KNEE.y,
			x2: KNEE.x,
			y2: KNEE.y - THIGH_LEN,
			stroke: '#282828',
			'stroke-width': 16,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: KNEE.x,
			y1: KNEE.y,
			x2: KNEE.x,
			y2: KNEE.y - THIGH_LEN,
			stroke: 'rgba(229,226,225,0.44)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		// ---------- 4. Resaltado muscular: Isquiotibiales + Glúteo mayor ----------
		const hamGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const hamShape = svgEl('path', {
			d: `M 6 -5 C 16 -11, 30 -11, ${THIGH_LEN - 5} -6 C ${THIGH_LEN - 6} -1, 30 0, 16 0 C 9 0, 5 -2, 6 -5 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const hamFibers = svgEl('path', {
			d: `M 10 -5 Q 24 -8 ${THIGH_LEN - 8} -5 M 13 -3 Q 24 -5 ${THIGH_LEN - 9} -3`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		hamGroup.append(hamShape, hamFibers);

		const gluteGlow = svgEl('circle', {
			cx: KNEE.x,
			cy: KNEE.y - THIGH_LEN,
			r: 10,
			fill: accentColor,
			'fill-opacity': 0.28,
			stroke: accentColor,
			'stroke-width': 1.2,
			filter: 'url(#muscle-glow)',
		});

		// Torso alineado con el muslo (cadera extendida) + brazos cruzados al pecho
		const torsoGroup = svgEl('g', { id: 'ghr-torso' });
		torsoGroup.append(
			svgEl('path', {
				d: 'M -9 4 C -10 -15, -9 -37, -7 -54 C -1 -60, 9 -58, 10 -48 C 10 -31, 9 -12, 8 4 C 5 10, -6 10, -9 4 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Línea de alineación neutra
			svgEl('line', {
				x1: -3,
				y1: -4,
				x2: -2,
				y2: -50,
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Brazo cruzado sobre el pecho
			svgEl('path', {
				d: 'M 2 -48 L 13 -32 L 7 -22',
				fill: 'none',
				stroke: '#2d2d2d',
				'stroke-width': 8,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('line', {
				x1: 1,
				y1: -56,
				x2: 2,
				y2: -65,
				stroke: '#2a2a2a',
				'stroke-width': 7.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 3,
				cy: -75,
				r: 10.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		const kneeJoint = svgEl('circle', {
			cx: KNEE.x,
			cy: KNEE.y,
			r: 3.4,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const hipJoint = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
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
			thigh,
			thighBone,
			gluteGlow,
			hamGroup,
			torsoGroup,
			kneeJoint,
			hipJoint,
			shoulderJoint,
		);
		svg.append(athlete);

		// ---------- 5. Vector tangencial de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · CADENA POSTERIOR · GLUTE-HAM RAISE';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const ext = computeExtension(t);
				const bodyDeg = lerp(BODY_DEG_TOP, BODY_DEG_BOTTOM, ext);

				const hip = pointFromVertical(KNEE, THIGH_LEN, bodyDeg);
				const shoulder = pointFromVertical(hip, TORSO_LEN, bodyDeg);

				setAttrs(thigh, { x2: hip.x, y2: hip.y });
				setAttrs(thighBone, { x2: hip.x, y2: hip.y });
				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });

				torsoGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${bodyDeg.toFixed(1)})`,
				);

				// Orientar isquiotibiales sobre la cara posterior (izquierda/superior) del muslo
				const thighAngleDeg = (Math.atan2(hip.y - KNEE.y, hip.x - KNEE.x) * 180) / Math.PI;
				hamGroup.setAttribute(
					'transform',
					`translate(${KNEE.x.toFixed(1)} ${KNEE.y.toFixed(1)}) rotate(${thighAngleDeg.toFixed(1)})`,
				);

				const bodyRad = (bodyDeg * Math.PI) / 180;
				setAttrs(gluteGlow, {
					cx: hip.x - Math.cos(bodyRad) * 6,
					cy: hip.y - Math.sin(bodyRad) * 6,
				});

				// Activación muscular (máxima en extensión horizontal y tracción concéntrica)
				const phaseBoost = phase.id === 'bottom' ? 0.18 : phase.id === 'concentric' ? 0.16 : 0;
				const activation = clamp(0.2 + ext * 0.68 + phaseBoost, 0.2, 1);
				hamShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				hamShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				hamFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));
				gluteGlow.setAttribute('fill-opacity', (0.16 + activation * 0.44).toFixed(2));

				// Vector tangencial al arco del torso
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = pointFromVertical(KNEE, shoulderRadius + 16, bodyDeg);
					const tangentDeg = isConc ? bodyDeg - 180 : bodyDeg;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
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
