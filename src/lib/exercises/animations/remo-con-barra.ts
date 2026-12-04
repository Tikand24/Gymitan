import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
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

// Geometría biomecánica (vista lateral, bisagra de cadera con torso a ~45°)
const SHOULDER: Vec2 = { x: 204, y: 92 };
const UPPER_ARM_LEN = 43;
const FOREARM_LEN = 41;

// Trayectoria de la barra: colgada bajo hombros -> tracción hacia la zona del ombligo
const BAR_BOTTOM: Vec2 = { x: 214, y: 172 };
const BAR_CTRL: Vec2 = { x: 198, y: 158 };
const BAR_TOP: Vec2 = { x: 176, y: 136 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'TRACCIÓN',
		start: 0,
		end: 0.4,
		cue: 'Lleva la barra hacia la zona del ombligo dirigiendo los codos hacia atrás pegados al torso.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.4,
		end: 0.54,
		cue: 'Aprieta dorsales, romboides y trapecio medio en la cima manteniendo la columna lumbar neutra.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.54,
		end: 0.88,
		cue: 'Desciende la barra con control sin redondear la espalda ni perder la inclinación de 45°.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.88,
		end: 1.0,
		cue: 'Extiende los brazos abajo manteniendo tensión constante en dorsales y core estabilizado.',
		emphasis: 'neutral',
	},
];

function evalBarCurve(u: number): Vec2 {
	const t = clamp(u, 0, 1);
	const inv = 1 - t;
	return {
		x: inv * inv * BAR_BOTTOM.x + 2 * inv * t * BAR_CTRL.x + t * t * BAR_TOP.x,
		y: inv * inv * BAR_BOTTOM.y + 2 * inv * t * BAR_CTRL.y + t * t * BAR_TOP.y,
	};
}

/** 0 = barra abajo, 1 = barra tocando zona abdominal/ombligo */
function computePull(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.54) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.54) / 0.34);
	return 0;
}

export const remoConBarraAnimation: ExerciseAnimation = {
	id: 'remo-con-barra',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.47,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de remo con barra con torso inclinado a 45 grados en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Referencia angular de bisagra 45° ----------
		const angleRef = svgEl('g', { id: 'torso-angle-ref', opacity: 0.75 });
		angleRef.append(
			svgEl('line', {
				x1: 146,
				y1: 140,
				x2: 204,
				y2: 140,
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			svgEl('path', {
				d: 'M 172 140 A 26 26 0 0 0 165 121',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
		);
		const angleLabel = svgEl('text', {
			x: 176,
			y: 133,
			fill: accentColor,
			'fill-opacity': 0.78,
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'font-weight': 700,
		});
		angleLabel.textContent = '45°';
		angleRef.append(angleLabel);
		svg.append(angleRef);

		// ---------- 2. Guía de trayectoria ----------
		svg.append(
			svgEl('path', {
				d: `M ${BAR_BOTTOM.x} ${BAR_BOTTOM.y} Q ${BAR_CTRL.x} ${BAR_CTRL.y} ${BAR_TOP.x} ${BAR_TOP.y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: BAR_BOTTOM.x,
				cy: BAR_BOTTOM.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: BAR_TOP.x,
				cy: BAR_TOP.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.75,
			}),
		);

		// ---------- 3. Silueta del atleta (bisagra de cadera 45°) ----------
		const athlete = svgEl('g', { id: 'athlete-barbell-row' });

		// Pierna trasera (profundidad)
		athlete.append(
			svgEl('path', {
				d: 'M 140 142 L 158 179 L 150 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Torso inclinado a ~45° con columna neutra
		athlete.append(
			svgEl('path', {
				d: [
					'M 138 134',
					'C 155 117, 178 97, 200 84',
					'C 210 81, 217 88, 213 98',
					'C 196 116, 178 134, 158 148',
					'C 148 153, 134 146, 138 134 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza alineados con la columna
			svgEl('line', {
				x1: 208,
				y1: 86,
				x2: 221,
				y2: 76,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 230,
				cy: 70,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Pierna delantera (rodilla ligeramente flexionada)
		athlete.append(
			svgEl('path', {
				d: 'M 146 140 L 168 178 L 160 213',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 14,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 146 140 L 168 178 L 160 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 153 213 L 168 213 L 185 217 L 185 220 L 152 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 168,
				cy: 178,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			svgEl('circle', {
				cx: 146,
				cy: 140,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// ---------- 4. Resaltado muscular: Dorsal ancho + espalda media ----------
		const latGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const latShape = svgEl('path', {
			d: 'M 150 126 C 166 111, 184 96, 198 92 C 204 97, 200 107, 188 118 C 175 129, 161 136, 150 126 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const latFibers = svgEl('path', {
			d: 'M 156 125 Q 176 111 195 97 M 162 128 Q 179 116 194 104',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		latGroup.append(latShape, latFibers);
		athlete.append(latGroup);

		// ---------- 5. Brazo articulado (2-bone IK) ----------
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const shoulderJoint = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 6. Disco olímpico y barra (vista lateral) ----------
		const barbellGroup = svgEl('g', { id: 'row-barbell' });
		barbellGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 20,
				fill: 'rgba(20, 20, 20, 0.85)',
				stroke: 'rgba(229, 226, 225, 0.65)',
				'stroke-width': 2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 13.5,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 4,
				fill: '#e5e2e1',
				stroke: '#0e0e0e',
				'stroke-width': 1.2,
			}),
		);
		const plateText = svgEl('text', {
			x: 0,
			y: -14.5,
			'text-anchor': 'middle',
			fill: 'rgba(229,226,225,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 4.8,
			'font-weight': 700,
		});
		plateText.textContent = '20KG';
		barbellGroup.append(plateText);
		svg.append(barbellGroup);

		// ---------- 7. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · TORSO 45° · REMO CON BARRA';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const pull = computePull(t);
				const barPos = evalBarCurve(pull);

				const { joint: elbow, end: hand } = solve2BoneIK(
					SHOULDER,
					barPos,
					UPPER_ARM_LEN,
					FOREARM_LEN,
					1,
				);

				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				barbellGroup.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`,
				);

				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.2 + pull * 0.68 + peakBoost, 0.2, 1);
				latShape.setAttribute('fill-opacity', (0.18 + activation * 0.66).toFixed(2));
				latShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				latFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -136 : 44;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 30).toFixed(1)} ${(hand.y - 4).toFixed(1)}) rotate(${dirDeg})`,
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
