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

// Geometría biomecánica (atleta recostado de costado sobre banco inclinado a 45°)
const SHOULDER: Vec2 = { x: 194, y: 108 };
const UPPER_ARM_LEN = 38;
const FOREARM_LEN = 36;

// Ángulos SVG (+X = 0°, +Y = 90° abajo, -Y = -90° arriba)
// Inicio: brazo colgando estirado hacia abajo (94°); fin: elevado por encima de la horizontal (-18°)
const START_ANGLE_DEG = 94;
const END_ANGLE_DEG = -18;
const ELBOW_BEND_DEG = -12;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.42,
		cue: 'Eleva la mancuerna desde el estiramiento inferior en un arco controlado sin rotar el tronco.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Detén la subida ligeramente antes de la vertical para mantener carga constante sobre el deltoides.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende con control aprovechando el perfil de resistencia máximo en el tramo inferior.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Mantén el hombro estable sobre el banco sin perder la tensión en la posición estirada.',
		emphasis: 'neutral',
	},
];

function computeRaise(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

function armPoints(angleDeg: number): { elbow: Vec2; hand: Vec2 } {
	const rad1 = (angleDeg * Math.PI) / 180;
	const elbow: Vec2 = {
		x: SHOULDER.x + Math.cos(rad1) * UPPER_ARM_LEN,
		y: SHOULDER.y + Math.sin(rad1) * UPPER_ARM_LEN,
	};
	const rad2 = ((angleDeg + ELBOW_BEND_DEG) * Math.PI) / 180;
	const hand: Vec2 = {
		x: elbow.x + Math.cos(rad2) * FOREARM_LEN,
		y: elbow.y + Math.sin(rad2) * FOREARM_LEN,
	};
	return { elbow, hand };
}

export const elevacionesLateralesBancoInclinadoAnimation: ExerciseAnimation = {
	id: 'elevaciones-laterales-banco-inclinado',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.49,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de elevaciones laterales recostado en banco inclinado a 45 grados',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco inclinado a 45° ----------
		const bench = svgEl('g', { id: 'incline-bench' });
		bench.append(
			// Base horizontal en el suelo
			svgEl('rect', {
				x: 92,
				y: FLOOR_Y - 6,
				width: 144,
				height: 6,
				rx: 1.5,
				fill: '#1f1f1f',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
			}),
			// Soporte trasero vertical
			svgEl('line', {
				x1: 204,
				y1: 122,
				x2: 204,
				y2: FLOOR_Y - 6,
				stroke: '#2a2a2a',
				'stroke-width': 6,
				'stroke-linecap': 'round',
			}),
			// Soporte delantero
			svgEl('line', {
				x1: 124,
				y1: 186,
				x2: 124,
				y2: FLOOR_Y - 6,
				stroke: '#2a2a2a',
				'stroke-width': 6,
				'stroke-linecap': 'round',
			}),
			// Respaldo inclinado 45°
			svgEl('line', {
				x1: 132,
				y1: 186,
				x2: 218,
				y2: 100,
				stroke: '#1b1b1b',
				'stroke-width': 14,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 132,
				y1: 186,
				x2: 218,
				y2: 100,
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			// Asiento bajo
			svgEl('line', {
				x1: 104,
				y1: 188,
				x2: 136,
				y2: 194,
				stroke: '#1b1b1b',
				'stroke-width': 11,
				'stroke-linecap': 'round',
			}),
			// Etiqueta 45°
			svgEl('path', {
				d: 'M 154 214 A 24 24 0 0 0 148 197',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.45,
				'stroke-width': 1,
			}),
		);
		const degTag = svgEl('text', {
			x: 158,
			y: 208,
			fill: 'rgba(196,201,172,0.6)',
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
		});
		degTag.textContent = '45°';
		bench.append(degTag);
		svg.append(bench);

		// ---------- 2. Guía de arco de elevación ----------
		const pStart = armPoints(START_ANGLE_DEG).hand;
		const pEnd = armPoints(END_ANGLE_DEG).hand;
		const arcR = UPPER_ARM_LEN + FOREARM_LEN - 2;

		svg.append(
			svgEl('path', {
				d: `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${arcR} ${arcR} 0 0 0 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pStart.x, cy: pStart.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pEnd.x, cy: pEnd.y, r: 2.6, fill: '#abd600', opacity: 0.8 }),
		);

		// ---------- 3. Silueta del atleta recostado lateralmente ----------
		const athlete = svgEl('g', { id: 'athlete-side-incline' });

		// Pierna inferior y superior estabilizando en el suelo
		athlete.append(
			svgEl('path', {
				d: 'M 142 164 L 112 184 L 98 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 146 160 L 122 182 L 114 214',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 146 160 L 122 182 L 114 214',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pies
			svgEl('rect', {
				x: 92,
				y: 214,
				width: 14,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 108,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			// Brazo inferior de apoyo sobre el banco
			svgEl('path', {
				d: 'M 200 124 L 220 112 L 228 96',
				fill: 'none',
				stroke: '#1f1f1f',
				'stroke-width': 8,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Torso lateral inclinado a 45°
			svgEl('path', {
				d: 'M 186 102 C 198 96, 210 106, 206 118 L 160 164 C 150 172, 136 164, 142 152 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: 204,
				y1: 100,
				x2: 214,
				y2: 90,
				stroke: '#282828',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 222,
				cy: 81,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Resaltado muscular: Deltoides lateral superior ----------
		const deltGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const deltShape = svgEl('path', {
			d: `M ${SHOULDER.x - 10} ${SHOULDER.y + 4} C ${SHOULDER.x - 8} ${SHOULDER.y - 10}, ${SHOULDER.x + 8} ${SHOULDER.y - 11}, ${SHOULDER.x + 12} ${SHOULDER.y + 2} C ${SHOULDER.x + 6} ${SHOULDER.y + 9}, ${SHOULDER.x - 4} ${SHOULDER.y + 9}, ${SHOULDER.x - 10} ${SHOULDER.y + 4} Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltFibers = svgEl('path', {
			d: `M ${SHOULDER.x - 4} ${SHOULDER.y - 4} Q ${SHOULDER.x + 1} ${SHOULDER.y + 1} ${SHOULDER.x + 5} ${SHOULDER.y + 5} M ${SHOULDER.x + 2} ${SHOULDER.y - 6} Q ${SHOULDER.x + 6} ${SHOULDER.y - 1} ${SHOULDER.x + 9} ${SHOULDER.y + 3}`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		deltGroup.append(deltShape, deltFibers);
		athlete.append(deltGroup);

		// ---------- 5. Brazo superior activo + mancuerna ----------
		const upper = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#2c2c2c',
			'stroke-width': 10,
			'stroke-linecap': 'round',
		});
		const upperBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.25,
			'stroke-linecap': 'round',
		});
		const fore = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#292929',
			'stroke-width': 8.2,
			'stroke-linecap': 'round',
		});
		const foreBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.15,
			'stroke-linecap': 'round',
		});
		const shoulderJoint = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.25,
		});

		const dumbbell = svgEl('g');
		dumbbell.append(
			svgEl('line', {
				x1: -11,
				y1: 0,
				x2: 11,
				y2: 0,
				stroke: '#e5e2e1',
				'stroke-width': 2.5,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: -14,
				y: -6,
				width: 6,
				height: 12,
				rx: 1.5,
				fill: '#1a1a1a',
				stroke: 'rgba(229,226,225,0.72)',
				'stroke-width': 1.2,
			}),
			svgEl('rect', {
				x: 8,
				y: -6,
				width: 6,
				height: 12,
				rx: 1.5,
				fill: '#1a1a1a',
				stroke: 'rgba(229,226,225,0.72)',
				'stroke-width': 1.2,
			}),
		);

		athlete.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint, dumbbell);
		svg.append(athlete);

		// ---------- 6. Vector de fuerza tangencial ----------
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
		viewTag.textContent = 'VISTA FRONTAL · BANCO INCLINADO 45° · DELTOIDES LATERAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const raise = computeRaise(t);
				const angleDeg = lerp(START_ANGLE_DEG, END_ANGLE_DEG, raise);
				const { elbow, hand } = armPoints(angleDeg);

				setAttrs(upper, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(fore, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(foreBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				dumbbell.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(1)} ${hand.y.toFixed(1)}) rotate(${(angleDeg + 90).toFixed(1)})`,
				);

				// Perfil de resistencia inclinado: pico fuerte en el tramo medio-bajo y sostenido arriba
				const leverage = Math.abs(Math.cos((angleDeg * Math.PI) / 180));
				const peakBoost = phase.id === 'peak' ? 0.14 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.28 + leverage * 0.56 + raise * 0.12 + peakBoost, 0.28, 1);
				deltShape.setAttribute('fill-opacity', (0.22 + activation * 0.64).toFixed(2));
				deltShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				deltFibers.setAttribute('stroke-opacity', (0.24 + activation * 0.65).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const rad = (angleDeg * Math.PI) / 180;
					const rArrow = arcR + 15;
					const pos: Vec2 = {
						x: SHOULDER.x + Math.cos(rad) * rArrow,
						y: SHOULDER.y + Math.sin(rad) * rArrow,
					};
					const tangentDeg = isConc ? angleDeg - 90 : angleDeg + 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${pos.x.toFixed(1)} ${pos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.92' : '0.78');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
