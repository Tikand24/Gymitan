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

// Geometría biomecánica (vista lateral, manos fijas en paralelas, torso inclinado ~30°)
const HAND: Vec2 = { x: 184, y: 126 };
const SHOULDER_TOP: Vec2 = { x: 190, y: 68 };
const SHOULDER_BOTTOM: Vec2 = { x: 202, y: 118 };

const UPPER_ARM_LEN = 32;
const FOREARM_LEN = 31;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Desciende con control inclinando el torso ~30° adelante y abriendo levemente los codos.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'ESTIRAMIENTO',
		start: 0.42,
		end: 0.54,
		cue: 'Baja hasta alinear el hombro cerca del codo sintiendo el estiramiento del pectoral inferior.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0.54,
		end: 0.86,
		cue: 'Empuja las paralelas hacia abajo manteniendo la inclinación del torso hacia adelante.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.86,
		end: 1.0,
		cue: 'Extiende de forma controlada con hombros deprimidos y escápulas estables.',
		emphasis: 'neutral',
	},
];

function computeDepth(t: number): number {
	if (t < 0.42) return easeInOutSine(t / 0.42);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutCubic((t - 0.54) / 0.32);
	return 0;
}

export const fondosParalelasPechoAnimation: ExerciseAnimation = {
	id: 'fondos-paralelas-pecho',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.48,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de fondos en paralelas para pecho en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estación de barras paralelas (fondo) ----------
		const stationBack = svgEl('g', { id: 'dip-station-back' });
		stationBack.append(
			// Barra paralela lejana (profundidad)
			svgEl('rect', {
				x: 126,
				y: 118,
				width: 118,
				height: 5,
				rx: 2,
				fill: '#191919',
				stroke: 'rgba(255,255,255,0.1)',
				'stroke-width': 0.8,
			}),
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
			// Poste vertical trasero y delantero
			svgEl('rect', {
				x: 126,
				y: 124,
				width: 8,
				height: FLOOR_Y - 130,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 234,
				y: 124,
				width: 8,
				height: FLOOR_Y - 130,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
		);
		svg.append(stationBack);

		// ---------- 2. Guía de trayectoria del hombro ----------
		svg.append(
			svgEl('line', {
				x1: SHOULDER_TOP.x,
				y1: SHOULDER_TOP.y,
				x2: SHOULDER_BOTTOM.x,
				y2: SHOULDER_BOTTOM.y,
				stroke: accentColor,
				'stroke-opacity': 0.35,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: SHOULDER_TOP.x,
				cy: SHOULDER_TOP.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: SHOULDER_BOTTOM.x,
				cy: SHOULDER_BOTTOM.y,
				r: 2.3,
				fill: '#abd600',
				opacity: 0.7,
			}),
		);

		// ---------- 3. Cuerpo móvil del atleta (desciende/asciende como grupo) ----------
		const bodyGroup = svgEl('g', { id: 'athlete-body-moving' });

		// Pierna trasera (tuck/cruzada detrás)
		bodyGroup.append(
			svgEl('path', {
				d: 'M 164 114 L 172 146 L 146 156',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Cabeza y cuello (inclinados en línea con el torso)
		bodyGroup.append(
			svgEl('line', {
				x1: 194,
				y1: 62,
				x2: 201,
				y2: 53,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 206,
				cy: 46,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Torso inclinado ~30° hacia adelante (énfasis pectoral inferior)
		bodyGroup.append(
			svgEl('path', {
				d: [
					'M 183 62',
					'C 192 58, 202 62, 204 74',
					'C 202 88, 192 104, 176 118',
					'C 168 122, 158 119, 157 110',
					'C 164 94, 173 76, 183 62 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Pierna delantera (rodillas flexionadas y tobillos recogidos atrás)
		bodyGroup.append(
			svgEl('path', {
				d: 'M 165 113 L 170 146',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 14,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 165 113 L 170 146',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.15,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 170 146 L 142 154',
				fill: 'none',
				stroke: '#242424',
				'stroke-width': 11,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 170 146 L 142 154',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 170,
				cy: 146,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// Resaltado muscular: Pectoral inferior (región esternocostal baja)
		const pecGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const pecShape = svgEl('path', {
			d: 'M 189 72 C 197 71, 203 77, 199 88 C 194 95, 185 95, 182 88 C 181 81, 184 74, 189 72 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const pecFibers = svgEl('path', {
			d: 'M 186 79 Q 193 80 198 83 M 185 85 Q 191 87 196 89',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		pecGroup.append(pecShape, pecFibers);
		bodyGroup.append(pecGroup);

		// Indicador angular HUD de inclinación ~30°
		const leanGuide = svgEl('g', { opacity: 0.7 });
		leanGuide.append(
			svgEl('line', {
				x1: 164,
				y1: 114,
				x2: 164,
				y2: 72,
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1,
				'stroke-dasharray': '2 3',
			}),
			svgEl('path', {
				d: 'M 164 84 A 30 30 0 0 1 178 88',
				fill: 'none',
				stroke: accentColor,
				'stroke-width': 1,
			}),
		);
		const leanText = svgEl('text', {
			x: 150,
			y: 80,
			fill: accentColor,
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'font-weight': 700,
		});
		leanText.textContent = '30°';
		leanGuide.append(leanText);
		bodyGroup.append(leanGuide);

		svg.append(bodyGroup);

		// ---------- 4. Barra paralela delantera (sobre las piernas, debajo de la mano) ----------
		svg.append(
			svgEl('rect', {
				x: 120,
				y: 123,
				width: 130,
				height: 7,
				rx: 3,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1.2,
			}),
			// Zona de empuñadura
			svgEl('rect', {
				x: 170,
				y: 122.5,
				width: 28,
				height: 8,
				rx: 2,
				fill: '#2e2e2e',
				stroke: accentColor,
				'stroke-opacity': 0.45,
				'stroke-width': 1,
			}),
		);

		// ---------- 5. Brazo articulado (2-bone IK desde hombro móvil a mano fija) ----------
		const armGroup = svgEl('g', { id: 'dip-arm' });
		const upperArmGlow = svgEl('line', {
			x1: SHOULDER_TOP.x,
			y1: SHOULDER_TOP.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: '#abd600',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-opacity': 0.12,
		});
		const upperArm = svgEl('line', {
			x1: SHOULDER_TOP.x,
			y1: SHOULDER_TOP.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER_TOP.x,
			y1: SHOULDER_TOP.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			x1: HAND.x,
			y1: HAND.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: HAND.x,
			y1: HAND.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const deltoidDot = svgEl('circle', {
			cx: SHOULDER_TOP.x,
			cy: SHOULDER_TOP.y,
			r: 6.5,
			fill: accentColor,
			'fill-opacity': 0.2,
			stroke: accentColor,
			'stroke-width': 1,
		});
		const shoulderJoint = svgEl('circle', {
			cx: SHOULDER_TOP.x,
			cy: SHOULDER_TOP.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: SHOULDER_TOP.x,
			cy: SHOULDER_TOP.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const handGrip = svgEl('circle', {
			cx: HAND.x,
			cy: HAND.y,
			r: 4.5,
			fill: '#1b1b1b',
			stroke: '#e5e2e1',
			'stroke-width': 1.3,
		});

		armGroup.append(
			upperArmGlow,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			deltoidDot,
			shoulderJoint,
			elbowJoint,
			handGrip,
		);
		svg.append(armGroup);

		// ---------- 6. Vector de fuerza animado ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowShaft = svgEl('line', {
			x1: 0,
			y1: -13,
			x2: 0,
			y2: 13,
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
		});
		const arrowHead = svgEl('path', {
			d: 'M -5 -6 L 0 -14 L 5 -6',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowShaft, arrowHead);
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
		viewTag.textContent = 'VISTA LATERAL · INCLINACIÓN ~30° · PECTORAL INFERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const dx = lerp(0, SHOULDER_BOTTOM.x - SHOULDER_TOP.x, depth);
				const dy = lerp(0, SHOULDER_BOTTOM.y - SHOULDER_TOP.y, depth);
				const shoulder: Vec2 = {
					x: SHOULDER_TOP.x + dx,
					y: SHOULDER_TOP.y + dy,
				};

				// Trasladar el conjunto corporal completo
				bodyGroup.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`);

				// Cinemática inversa desde hombro móvil hasta agarre fijo en la barra
				const { joint: elbow } = solve2BoneIK(
					shoulder,
					HAND,
					UPPER_ARM_LEN,
					FOREARM_LEN,
					1,
				);

				setAttrs(upperArmGlow, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(upperArm, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });

				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: HAND.x, y2: HAND.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: HAND.x, y2: HAND.y });

				setAttrs(deltoidDot, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				// Activación muscular dinámica (pico en estiramiento inferior y empuje)
				const concentricBoost = phase.id === 'concentric' ? 0.18 : 0;
				const pecActivation = clamp(0.18 + depth * 0.72 + concentricBoost, 0.18, 1);
				pecShape.setAttribute('fill-opacity', (0.18 + pecActivation * 0.64).toFixed(2));
				pecShape.setAttribute('stroke-width', (1.1 + pecActivation * 1.1).toFixed(2));
				pecFibers.setAttribute('stroke-opacity', (0.2 + pecActivation * 0.65).toFixed(2));

				const tricepActive =
					phase.id === 'concentric'
						? lerp(0.55, 0.28, depth)
						: phase.id === 'lockout'
							? 0.24
							: 0.12;
				upperArmGlow.setAttribute('stroke-opacity', tricepActive.toFixed(2));
				deltoidDot.setAttribute('fill-opacity', (0.14 + pecActivation * 0.3).toFixed(2));

				// Vector de fuerza junto al torso
				if (phase.id === 'eccentric') {
					forceArrow.setAttribute(
						'transform',
						`translate(${(shoulder.x + 36).toFixed(1)} ${(shoulder.y + 8).toFixed(1)}) rotate(180)`,
					);
					forceArrow.setAttribute('opacity', '0.85');
					arrowShaft.setAttribute('stroke', accentColor);
					arrowHead.setAttribute('stroke', accentColor);
				} else if (phase.id === 'concentric') {
					forceArrow.setAttribute(
						'transform',
						`translate(${(shoulder.x + 36).toFixed(1)} ${(shoulder.y + 8).toFixed(1)})`,
					);
					forceArrow.setAttribute('opacity', '0.95');
					arrowShaft.setAttribute('stroke', '#abd600');
					arrowHead.setAttribute('stroke', '#abd600');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(pecActivation, phase.id === 'concentric');
			},
		};
	},
};
