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

// Geometría biomecánica (primer plano lateral, antebrazo apoyado en banco en supinación)
const ELBOW: Vec2 = { x: 96, y: 134 };
const WRIST: Vec2 = { x: 232, y: 134 };
const HAND_LEN = 42;

// Ángulo de la mano desde la muñeca (+36° extendida abajo, -52° flexionada arriba)
const START_ANGLE_DEG = 36;
const END_ANGLE_DEG = -52;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'FLEXIÓN',
		start: 0,
		end: 0.42,
		cue: 'Flexiona las muñecas hacia arriba enrollando la barra con los flexores sin despegar los antebrazos.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Sostén la flexión máxima apretando la cara anterior del antebrazo con movimiento estricto.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende la barra lentamente controlando la extensión hasta la punta de los dedos.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Extiende la muñeca por debajo del borde del banco para estirar por completo los flexores.',
		emphasis: 'neutral',
	},
];

function polar(origin: Vec2, len: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.cos(rad) * len,
		y: origin.y + Math.sin(rad) * len,
	};
}

function computeFlexion(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const curlMunecaSupinacionAnimation: ExerciseAnimation = {
	id: 'curl-muneca-supinacion',
	durationMs: 3000,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.49,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de curl de muñeca con barra en supinación apoyado en banco',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco plano de apoyo ----------
		const bench = svgEl('g', { id: 'wrist-curl-bench' });
		bench.append(
			// Patas metálicas
			svgEl('rect', {
				x: 68,
				y: 162,
				width: 10,
				height: FLOOR_Y - 162,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 204,
				y: 162,
				width: 10,
				height: FLOOR_Y - 162,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Base del banco
			svgEl('rect', {
				x: 52,
				y: FLOOR_Y - 6,
				width: 178,
				height: 6,
				rx: 1.5,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
			}),
			// Tapizado horizontal donde apoya el antebrazo
			svgEl('rect', {
				x: 42,
				y: 146,
				width: 186,
				height: 18,
				rx: 5,
				fill: '#191919',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guía de arco de flexión de muñeca ----------
		const pBottom = polar(WRIST, HAND_LEN, START_ANGLE_DEG);
		const pTop = polar(WRIST, HAND_LEN, END_ANGLE_DEG);
		svg.append(
			svgEl('path', {
				d: `M ${pBottom.x.toFixed(1)} ${pBottom.y.toFixed(1)} A ${HAND_LEN} ${HAND_LEN} 0 0 0 ${pTop.x.toFixed(1)} ${pTop.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.38,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pBottom.x, cy: pBottom.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.6, fill: '#abd600', opacity: 0.8 }),
		);

		// ---------- 3. Brazo y antebrazo en primer plano ----------
		const arm = svgEl('g', { id: 'forearm-supinated' });

		// Brazo superior descendiendo hacia el codo
		arm.append(
			svgEl('line', {
				x1: 68,
				y1: 42,
				x2: ELBOW.x,
				y2: ELBOW.y,
				stroke: '#252525',
				'stroke-width': 24,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 68,
				y1: 42,
				x2: ELBOW.x,
				y2: ELBOW.y,
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1.3,
				'stroke-linecap': 'round',
			}),
			// Silueta del antebrazo apoyado sobre el banco (cara posterior abajo, flexores arriba)
			svgEl('path', {
				d: `M ${ELBOW.x} 118 C 134 114, 186 121, ${WRIST.x} 125 L ${WRIST.x} 145 L ${ELBOW.x} 146 C 84 146, 82 122, ${ELBOW.x} 118 Z`,
				fill: '#262626',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Eje óseo del antebrazo (radio/cúbito)
			svgEl('line', {
				x1: ELBOW.x,
				y1: ELBOW.y,
				x2: WRIST.x,
				y2: WRIST.y,
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.35,
				'stroke-linecap': 'round',
			}),
		);

		// ---------- 4. Resaltado muscular dinámico: Flexores del antebrazo ----------
		const flexorGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const flexorShape = svgEl('path', {
			d: '',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const flexorFibers = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		flexorGroup.append(flexorShape, flexorFibers);
		arm.append(flexorGroup);

		// ---------- 5. Mano en supinación (palma hacia arriba) + articulaciones ----------
		const handLimb = svgEl('line', {
			x1: WRIST.x,
			y1: WRIST.y,
			x2: pBottom.x,
			y2: pBottom.y,
			stroke: '#2c2c2c',
			'stroke-width': 14,
			'stroke-linecap': 'round',
		});
		const handBone = svgEl('line', {
			x1: WRIST.x,
			y1: WRIST.y,
			x2: pBottom.x,
			y2: pBottom.y,
			stroke: 'rgba(229,226,225,0.52)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const elbowJoint = svgEl('circle', {
			cx: ELBOW.x,
			cy: ELBOW.y,
			r: 4,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.3,
		});
		const wristJoint = svgEl('circle', {
			cx: WRIST.x,
			cy: WRIST.y,
			r: 4,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.4,
		});

		arm.append(handLimb, handBone, elbowJoint, wristJoint);
		svg.append(arm);

		// ---------- 6. Barra con disco en vista lateral ----------
		const barGroup = svgEl('g', { id: 'wrist-barbell' });
		barGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 22,
				fill: 'rgba(18,18,18,0.82)',
				stroke: 'rgba(229,226,225,0.62)',
				'stroke-width': 2.2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 14,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
				'stroke-dasharray': '7 4',
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 4,
				fill: '#e5e2e1',
			}),
		);
		svg.append(barGroup);

		// ---------- 7. Vector de fuerza tangencial ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -8 0 L 8 0 M 2 -4 L 8 0 L 2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.9,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 8. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · SUPINACIÓN EN BANCO · FLEXORES DE MUÑECA';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const flex = computeFlexion(t);
				const angleDeg = lerp(START_ANGLE_DEG, END_ANGLE_DEG, flex);
				const grip = polar(WRIST, HAND_LEN, angleDeg);

				setAttrs(handLimb, { x2: grip.x, y2: grip.y });
				setAttrs(handBone, { x2: grip.x, y2: grip.y });

				// Barra apoyada sobre la palma (lado superior de la mano en supinación)
				const normalRad = ((angleDeg - 90) * Math.PI) / 180;
				const barPos: Vec2 = {
					x: grip.x + Math.cos(normalRad) * 6,
					y: grip.y + Math.sin(normalRad) * 6,
				};
				barGroup.setAttribute('transform', `translate(${barPos.x.toFixed(1)} ${barPos.y.toFixed(1)})`);

				// Vientre de flexores del antebrazo abultándose al contraerse
				const bulge = lerp(4, 11.5, flex);
				flexorShape.setAttribute(
					'd',
					`M 106 128 Q 148 ${(118 - bulge).toFixed(1)} 214 128 Q 158 134 106 128 Z`,
				);
				flexorFibers.setAttribute(
					'd',
					`M 114 126 Q 150 ${(120 - bulge * 0.65).toFixed(1)} 204 127 M 120 129 Q 154 ${(124 - bulge * 0.4).toFixed(1)} 198 129`,
				);

				const squeezeBoost = phase.id === 'squeeze' ? 0.16 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.18 + flex * 0.7 + squeezeBoost, 0.18, 1);
				flexorShape.setAttribute('fill-opacity', (0.2 + activation * 0.65).toFixed(2));
				flexorShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				flexorFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.65).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polar(WRIST, HAND_LEN + 32, angleDeg);
					const tangentDeg = isConc ? angleDeg - 90 : angleDeg + 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.92' : '0.78');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'squeeze');
			},
		};
	},
};
