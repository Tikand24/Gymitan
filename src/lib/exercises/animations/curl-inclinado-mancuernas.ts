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

// Geometría biomecánica (vista lateral, banco inclinado a ~55°, brazo por detrás del torso)
const SHOULDER: Vec2 = { x: 162, y: 102 };
const ELBOW: Vec2 = { x: 160, y: 144 }; // Colgando verticalmente por detrás del eje del torso
const FOREARM_LEN = 38;

const ANGLE_EXTENDED = 88;
const ANGLE_CURLED = -36;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Realiza el curl manteniendo el codo fijo por detrás del torso para focalizar la cabeza larga.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Aprieta arriba sin adelantar el codo ni despegar la espalda del respaldo.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende despacio buscando el estiramiento profundo de la cabeza larga del bíceps.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Pausa breve con el brazo colgando verticalmente detrás del hombro bajo control.',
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

export const curlInclinadoMancuernasAnimation: ExerciseAnimation = {
	id: 'curl-inclinado-mancuernas',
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
			'Animación biomecánica de curl inclinado con mancuernas en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco inclinado a 55° ----------
		const bench = svgEl('g', { id: 'incline-curl-bench' });
		bench.append(
			// Base de suelo
			svgEl('rect', {
				x: 112,
				y: FLOOR_Y - 6,
				width: 146,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Patas y estructura
			svgEl('rect', {
				x: 124,
				y: 174,
				width: 8,
				height: FLOOR_Y - 180,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 236,
				y: 172,
				width: 8,
				height: FLOOR_Y - 178,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 124,
				y: 170,
				width: 120,
				height: 6,
				fill: '#252525',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Puntal del respaldo
			svgEl('line', {
				x1: 144,
				y1: 118,
				x2: 158,
				y2: 172,
				stroke: '#353534',
				'stroke-width': 5.5,
				'stroke-linecap': 'round',
			}),
			// Respaldo inclinado ~55°
			svgEl('path', {
				d: 'M 122 86 L 132 79 L 194 166 L 184 173 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Asiento
			svgEl('path', {
				d: 'M 194 166 L 246 158 L 248 169 L 196 177 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Pivote + indicador 55°
			svgEl('circle', {
				cx: 190,
				cy: 170,
				r: 3.3,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.1,
			}),
			svgEl('path', {
				d: 'M 166 170 A 24 24 0 0 1 176 150',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
		);
		const angleLabel = svgEl('text', {
			x: 154,
			y: 164,
			fill: accentColor,
			'fill-opacity': 0.75,
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'font-weight': 700,
		});
		angleLabel.textContent = '55°';
		bench.append(angleLabel);
		svg.append(bench);

		// ---------- 2. Guía de trayectoria ----------
		const pBottom = polar(ELBOW, FOREARM_LEN, ANGLE_EXTENDED);
		const pTop = polar(ELBOW, FOREARM_LEN, ANGLE_CURLED);
		svg.append(
			svgEl('path', {
				d: `M ${pBottom.x.toFixed(1)} ${pBottom.y.toFixed(1)} A ${FOREARM_LEN} ${FOREARM_LEN} 0 0 0 ${pTop.x.toFixed(1)} ${pTop.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pBottom.x, cy: pBottom.y, r: 2.3, fill: accentColor, opacity: 0.6 }),
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.5, fill: '#abd600', opacity: 0.72 }),
		);

		// ---------- 3. Silueta del atleta reclinado ----------
		const athlete = svgEl('g', { id: 'athlete-incline-curl' });
		athlete.append(
			// Pierna delantera apoyada en suelo
			svgEl('path', {
				d: 'M 204 162 Q 238 154 270 164 L 264 213',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 204 162 Q 238 154 270 164 L 264 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 257 213 L 272 213 L 289 217 L 289 220 L 256 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 270,
				cy: 164,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			// Cabeza y cuello apoyados en el respaldo
			svgEl('line', {
				x1: 147,
				y1: 83,
				x2: 156,
				y2: 95,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 142,
				cy: 72,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso reclinado a 55°
			svgEl('path', {
				d: [
					'M 150 93',
					'C 162 88, 174 94, 184 110',
					'C 194 126, 203 142, 211 156',
					'C 212 164, 204 169, 194 166',
					'C 178 148, 162 124, 149 104',
					'C 146 99, 146 95, 150 93 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Brazo colgando detrás del torso + cabeza larga del bíceps ----------
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW.x,
			y2: ELBOW.y,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW.x,
			y2: ELBOW.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		const bicepGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const bicepShape = svgEl('path', {
			d: '',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const bicepFiber = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		bicepGroup.append(bicepShape, bicepFiber);

		const forearm = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: pBottom.x,
			y2: pBottom.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: pBottom.x,
			y2: pBottom.y,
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
			cx: ELBOW.x,
			cy: ELBOW.y,
			r: 3.2,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			upperArm,
			upperArmBone,
			bicepGroup,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 5. Mancuerna hexagonal ----------
		const dbGroup = svgEl('g', { id: 'incline-dumbbell' });
		dbGroup.append(
			svgEl('polygon', {
				points: '0,-11 9.5,-5.5 9.5,5.5 0,11 -9.5,5.5 -9.5,-5.5',
				fill: 'rgba(20, 20, 20, 0.88)',
				stroke: 'rgba(229, 226, 225, 0.65)',
				'stroke-width': 1.6,
				'stroke-linejoin': 'round',
			}),
			svgEl('polygon', {
				points: '0,-6.5 5.6,-3.2 5.6,3.2 0,6.5 -5.6,3.2 -5.6,-3.2',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 0.9,
			}),
			svgEl('circle', { cx: 0, cy: 0, r: 2.6, fill: '#e5e2e1' }),
		);
		svg.append(dbGroup);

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
		viewTag.textContent = 'VISTA LATERAL · BANCO 55° · CABEZA LARGA';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const flex = computeFlexion(t);
				const angleDeg = lerp(ANGLE_EXTENDED, ANGLE_CURLED, flex);
				const hand = polar(ELBOW, FOREARM_LEN, angleDeg);

				setAttrs(forearm, { x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x2: hand.x, y2: hand.y });
				dbGroup.setAttribute('transform', `translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`);

				const bulge = lerp(4, 9.5, flex);
				const midX = (SHOULDER.x + ELBOW.x) / 2;
				const midY = (SHOULDER.y + ELBOW.y) / 2;
				bicepShape.setAttribute(
					'd',
					`M ${(SHOULDER.x + 2).toFixed(1)} ${(SHOULDER.y + 6).toFixed(1)} Q ${(midX + bulge + 3).toFixed(1)} ${midY.toFixed(1)} ${(ELBOW.x + 2).toFixed(1)} ${(ELBOW.y - 5).toFixed(1)} Q ${(midX + 1).toFixed(1)} ${midY.toFixed(1)} ${(SHOULDER.x + 2).toFixed(1)} ${(SHOULDER.y + 6).toFixed(1)} Z`,
				);
				bicepFiber.setAttribute(
					'd',
					`M ${(SHOULDER.x + 3.5).toFixed(1)} ${(SHOULDER.y + 10).toFixed(1)} Q ${(midX + bulge * 0.7 + 2).toFixed(1)} ${midY.toFixed(1)} ${(ELBOW.x + 3).toFixed(1)} ${(ELBOW.y - 9).toFixed(1)}`,
				);

				// Mayor estímulo en estiramiento inicial (cabeza larga pre-estirada) y contracción
				const stretchTension = phase.id === 'stretch' ? 0.2 : 0;
				const squeezeBoost = phase.id === 'squeeze' ? 0.14 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.28 + flex * 0.6 + squeezeBoost + stretchTension, 0.28, 1);
				bicepShape.setAttribute('fill-opacity', (0.22 + activation * 0.64).toFixed(2));
				bicepShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				bicepFiber.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polar(ELBOW, FOREARM_LEN + 22, angleDeg);
					const tangentDeg = isConc ? angleDeg - 90 : angleDeg + 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.92' : '0.8');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'squeeze');
			},
		};
	},
};
