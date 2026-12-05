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

// Geometría biomecánica (vista lateral, buenos días con barra en trapecios superiores)
const ANKLE: Vec2 = { x: 188, y: 213 };
const KNEE_TOP: Vec2 = { x: 193, y: 168 };
const KNEE_BOTTOM: Vec2 = { x: 190, y: 170 };
const THIGH_LEN = 47;
const TORSO_LEN = 62;

const HIP_TOP: Vec2 = { x: 184, y: 121 };
const HIP_BOTTOM: Vec2 = { x: 146, y: 138 };

// Ángulo del torso en grados respecto a la vertical (6° = erguido, 80° = bisagra profunda)
const TORSO_DEG_TOP = 6;
const TORSO_DEG_BOTTOM = 80;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'BISAGRA',
		start: 0,
		end: 0.44,
		cue: 'Lleva la cadera hacia atrás con rodillas semiflexionadas y la barra firme sobre el trapecio.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.44,
		end: 0.56,
		cue: 'Detente casi paralelo al suelo sintiendo máxima tensión en isquiotibiales y zona lumbar neutra.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0.56,
		end: 0.88,
		cue: 'Extiende la cadera con potencia contrayendo isquiotibiales, glúteos y erectores espinales.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.88,
		end: 1.0,
		cue: 'Vuelve a la vertical completa con abdomen firme y sin hiperextender la espalda baja.',
		emphasis: 'neutral',
	},
];

/** 0 = erguido arriba, 1 = bisagra profunda adelante */
function computeHinge(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.56) / 0.32);
	return 0;
}

function barFromPose(hip: Vec2, torsoDeg: number): { shoulder: Vec2; bar: Vec2 } {
	const rad = (torsoDeg * Math.PI) / 180;
	const shoulder: Vec2 = {
		x: hip.x + Math.sin(rad) * TORSO_LEN,
		y: hip.y - Math.cos(rad) * TORSO_LEN,
	};
	// Barra apoyada detrás de los hombros sobre el trapecio superior
	const bar: Vec2 = {
		x: shoulder.x - Math.cos(rad) * 7,
		y: shoulder.y - Math.sin(rad) * 7,
	};
	return { shoulder, bar };
}

export const buenosDiasAnimation: ExerciseAnimation = {
	id: 'buenos-dias',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.5,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de buenos días con barra en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías técnicas (arco de la barra + retroceso de cadera) ----------
		const topBar = barFromPose(HIP_TOP, TORSO_DEG_TOP).bar;
		const midBar = barFromPose(
			{ x: lerp(HIP_TOP.x, HIP_BOTTOM.x, 0.5), y: lerp(HIP_TOP.y, HIP_BOTTOM.y, 0.5) },
			lerp(TORSO_DEG_TOP, TORSO_DEG_BOTTOM, 0.5),
		).bar;
		const bottomBar = barFromPose(HIP_BOTTOM, TORSO_DEG_BOTTOM).bar;

		svg.append(
			svgEl('path', {
				d: `M ${topBar.x.toFixed(1)} ${topBar.y.toFixed(1)} Q ${midBar.x.toFixed(1)} ${(midBar.y - 12).toFixed(1)} ${bottomBar.x.toFixed(1)} ${bottomBar.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: topBar.x, cy: topBar.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', {
				cx: bottomBar.x,
				cy: bottomBar.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.78,
			}),
			svgEl('line', {
				x1: HIP_TOP.x,
				y1: HIP_TOP.y,
				x2: HIP_BOTTOM.x,
				y2: HIP_BOTTOM.y,
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
		);

		// ---------- 2. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-good-mornings' });

		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		const shin = svgEl('line', {
			x1: KNEE_TOP.x,
			y1: KNEE_TOP.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: '#252525',
			'stroke-width': 12,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: KNEE_TOP.x,
			y1: KNEE_TOP.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const thigh = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: KNEE_TOP.x,
			y2: KNEE_TOP.y,
			stroke: '#282828',
			'stroke-width': 16,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: HIP_TOP.x,
			y1: HIP_TOP.y,
			x2: KNEE_TOP.x,
			y2: KNEE_TOP.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		const foot = svgEl('path', {
			d: `M ${ANKLE.x - 8} ${ANKLE.y} L ${ANKLE.x + 8} ${ANKLE.y} L ${ANKLE.x + 24} ${FLOOR_Y - 3} L ${ANKLE.x + 24} ${FLOOR_Y} L ${ANKLE.x - 9} ${FLOOR_Y} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.1,
		});

		// ---------- 3. Resaltado muscular: Isquiotibiales + Erectores lumbares ----------
		const hamGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const hamShape = svgEl('path', {
			d: `M 6 5 C 16 11, 30 11, ${THIGH_LEN - 5} 6 C ${THIGH_LEN - 6} 1, 30 0, 16 0 C 9 0, 5 2, 6 5 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const hamFibers = svgEl('path', {
			d: `M 10 5 Q 24 8 ${THIGH_LEN - 8} 5 M 13 3 Q 24 5 ${THIGH_LEN - 9} 3`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		hamGroup.append(hamShape, hamFibers);

		const gluteGlow = svgEl('circle', {
			cx: HIP_TOP.x - 6,
			cy: HIP_TOP.y + 2,
			r: 9.5,
			fill: accentColor,
			'fill-opacity': 0.22,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});

		// Torso rígido con resaltado de erectores espinales en la zona lumbar
		const torsoGroup = svgEl('g', { id: 'good-mornings-torso' });
		const lumbarGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const lumbarShape = svgEl('path', {
			d: 'M -9 -2 C -11 -14, -10 -28, -8 -40 C -4 -40, -2 -30, -2 -16 C -2 -6, -5 -1, -9 -2 Z',
			fill: accentColor,
			'fill-opacity': 0.32,
			stroke: accentColor,
			'stroke-width': 1.2,
		});
		const lumbarFibers = svgEl('path', {
			d: 'M -7 -5 Q -8 -20 -6 -36 M -5 -6 Q -6 -20 -4 -35',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.42,
			'stroke-width': 0.85,
		});
		lumbarGroup.append(lumbarShape, lumbarFibers);

		torsoGroup.append(
			svgEl('path', {
				d: 'M -10 4 C -11 -18, -9 -44, -7 -62 C -1 -68, 10 -66, 11 -56 C 11 -36, 10 -14, 9 4 C 5 10, -7 10, -10 4 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('line', {
				x1: -4,
				y1: -4,
				x2: -3,
				y2: -58,
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			lumbarGroup,
			svgEl('line', {
				x1: 1,
				y1: -64,
				x2: 2,
				y2: -74,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 3,
				cy: -85,
				r: 11,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Brazo doblado sujetando la barra sobre el trapecio superior
			svgEl('path', {
				d: 'M 2 -58 L -11 -40 L -7 -62',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 2 -58 L -11 -40 L -7 -62',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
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
		const kneeJoint = svgEl('circle', {
			cx: KNEE_TOP.x,
			cy: KNEE_TOP.y,
			r: 2.9,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.55)',
			'stroke-width': 1.1,
		});
		const shoulderJoint = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			backLeg,
			shin,
			shinBone,
			thigh,
			thighBone,
			foot,
			gluteGlow,
			hamGroup,
			torsoGroup,
			hipJoint,
			kneeJoint,
			shoulderJoint,
		);
		svg.append(athlete);

		// ---------- 4. Barra y disco olímpico (sobre trapecios) ----------
		const barbellGroup = svgEl('g', { id: 'good-mornings-barbell' });
		barbellGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 18,
				fill: 'rgba(20,20,20,0.88)',
				stroke: 'rgba(229,226,225,0.65)',
				'stroke-width': 2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 12,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 3.8,
				fill: '#e5e2e1',
				stroke: '#0e0e0e',
				'stroke-width': 1.2,
			}),
		);
		const plateText = svgEl('text', {
			x: 0,
			y: -12.8,
			'text-anchor': 'middle',
			fill: 'rgba(229,226,225,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 4.4,
			'font-weight': 700,
		});
		plateText.textContent = '15KG';
		barbellGroup.append(plateText);
		svg.append(barbellGroup);

		// ---------- 5. Vector de fuerza tangencial al arco de bisagra ----------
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
		viewTag.textContent = 'VISTA LATERAL · BISAGRA DE CADERA · BUENOS DÍAS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const hinge = computeHinge(t);

				const knee: Vec2 = {
					x: lerp(KNEE_TOP.x, KNEE_BOTTOM.x, hinge),
					y: lerp(KNEE_TOP.y, KNEE_BOTTOM.y, hinge),
				};
				const hip: Vec2 = {
					x: lerp(HIP_TOP.x, HIP_BOTTOM.x, hinge),
					y: lerp(HIP_TOP.y, HIP_BOTTOM.y, hinge),
				};
				const torsoDeg = lerp(TORSO_DEG_TOP, TORSO_DEG_BOTTOM, hinge);
				const { shoulder, bar } = barFromPose(hip, torsoDeg);

				setAttrs(shin, { x1: knee.x, y1: knee.y });
				setAttrs(shinBone, { x1: knee.x, y1: knee.y });
				setAttrs(thigh, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(thighBone, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });

				backLeg.setAttribute(
					'd',
					`M ${(hip.x - 5).toFixed(1)} ${(hip.y + 1).toFixed(1)} L ${(knee.x - 5).toFixed(1)} ${(knee.y + 1).toFixed(1)} L ${ANKLE.x - 5} ${ANKLE.y}`,
				);

				torsoGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${torsoDeg.toFixed(1)})`,
				);

				barbellGroup.setAttribute(
					'transform',
					`translate(${bar.x.toFixed(1)} ${bar.y.toFixed(1)})`,
				);

				// Orientar resaltado de isquiotibiales sobre la cara posterior del muslo
				const thighDeg = (Math.atan2(knee.y - hip.y, knee.x - hip.x) * 180) / Math.PI;
				hamGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${thighDeg.toFixed(1)})`,
				);
				setAttrs(gluteGlow, { cx: hip.x - 6, cy: hip.y + 2 });

				// Activación muscular (isquiotibiales + erectores lumbares)
				const phaseBoost = phase.id === 'stretch' ? 0.18 : phase.id === 'concentric' ? 0.15 : 0;
				const activation = clamp(0.18 + hinge * 0.72 + phaseBoost, 0.18, 1);
				hamShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				hamShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				hamFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));
				lumbarShape.setAttribute('fill-opacity', (0.16 + activation * 0.62).toFixed(2));
				lumbarFibers.setAttribute('stroke-opacity', (0.18 + activation * 0.58).toFixed(2));
				gluteGlow.setAttribute('fill-opacity', (0.12 + activation * 0.36).toFixed(2));

				// Vector de fuerza
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? torsoDeg - 180 : torsoDeg;
					forceArrow.setAttribute(
						'transform',
						`translate(${(bar.x + 28).toFixed(1)} ${(bar.y - 10).toFixed(1)}) rotate(${dirDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'stretch');
			},
		};
	},
};
