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

// Geometría biomecánica (vista lateral, TORSO VERTICAL 90° para enfoque total en tríceps)
const HAND: Vec2 = { x: 176, y: 126 };
const SHOULDER_TOP: Vec2 = { x: 185, y: 68 };
const SHOULDER_BOTTOM: Vec2 = { x: 187, y: 108 };

const UPPER_ARM_LEN = 32;
const FOREARM_LEN = 31;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Desciende en línea vertical manteniendo el torso erguido y los codos cerrados junto al cuerpo.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'ESTIRAMIENTO',
		start: 0.42,
		end: 0.54,
		cue: 'Baja hasta flexionar los codos a ~90° manteniendo hombros deprimidos y lejos de las orejas.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0.54,
		end: 0.86,
		cue: 'Empuja hacia abajo extendiendo los codos con el tríceps sin inclinarte hacia adelante.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.86,
		end: 1.0,
		cue: 'Completa la extensión del codo apretando las tres cabezas del tríceps arriba.',
		emphasis: 'neutral',
	},
];

function computeDepth(t: number): number {
	if (t < 0.42) return easeInOutSine(t / 0.42);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutCubic((t - 0.54) / 0.32);
	return 0;
}

export const fondosParalelasTricepsAnimation: ExerciseAnimation = {
	id: 'fondos-paralelas-triceps',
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
			'Animación biomecánica de fondos en paralelas para tríceps en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estación de barras paralelas (fondo) ----------
		const stationBack = svgEl('g', { id: 'dip-station-back' });
		stationBack.append(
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
			svgEl('rect', {
				x: 112,
				y: FLOOR_Y - 6,
				width: 146,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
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

		// ---------- 2. Guía vertical 90° (diferencia clave frente a fondos de pecho) ----------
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
			svgEl('circle', { cx: SHOULDER_TOP.x, cy: SHOULDER_TOP.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: SHOULDER_BOTTOM.x, cy: SHOULDER_BOTTOM.y, r: 2.3, fill: '#abd600', opacity: 0.72 }),
		);

		// ---------- 3. Cuerpo móvil del atleta (erguido vertical) ----------
		const bodyGroup = svgEl('g', { id: 'athlete-dip-tricep' });
		bodyGroup.append(
			// Pierna trasera
			svgEl('path', {
				d: 'M 181 116 L 180 148 L 160 156',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Cabeza y cuello verticales
			svgEl('line', {
				x1: 186,
				y1: 60,
				x2: 187,
				y2: 51,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 188,
				cy: 43,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso vertical erguido
			svgEl('path', {
				d: [
					'M 176 62',
					'C 186 59, 197 63, 198 76',
					'C 198 92, 196 106, 193 118',
					'C 186 122, 176 121, 174 113',
					'C 173 96, 173 78, 176 62 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Pierna delantera vertical con rodilla ligeramente flexionada atrás
			svgEl('path', {
				d: 'M 184 116 L 184 148 L 162 156',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 184 116 L 184 148 L 162 156',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('circle', {
				cx: 184,
				cy: 148,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// Indicador HUD de eje vertical 90°
		const axisLabel = svgEl('text', {
			x: 204,
			y: 88,
			fill: accentColor,
			'fill-opacity': 0.78,
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'font-weight': 700,
		});
		axisLabel.textContent = '90°';
		bodyGroup.append(axisLabel);
		svg.append(bodyGroup);

		// ---------- 4. Barra paralela delantera ----------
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

		// ---------- 5. Brazo articulado (2-bone IK) + resaltado principal en TRÍCEPS ----------
		const armGroup = svgEl('g', { id: 'dip-tricep-arm' });
		const tricepGlow = svgEl('line', {
			x1: SHOULDER_TOP.x,
			y1: SHOULDER_TOP.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: accentColor,
			'stroke-width': 16,
			'stroke-linecap': 'round',
			'stroke-opacity': 0.3,
			filter: 'url(#muscle-glow)',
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
			stroke: 'rgba(229,226,225,0.45)',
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
			r: 3.2,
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
			tricepGlow,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
			handGrip,
		);
		svg.append(armGroup);

		// ---------- 6. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · TORSO VERTICAL 90° · TRÍCEPS';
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

				bodyGroup.setAttribute('transform', `translate(${dx.toFixed(2)} ${dy.toFixed(2)})`);

				const { joint: elbow } = solve2BoneIK(
					shoulder,
					HAND,
					UPPER_ARM_LEN,
					FOREARM_LEN,
					1,
				);

				setAttrs(tricepGlow, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(upperArm, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });

				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: HAND.x, y2: HAND.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: HAND.x, y2: HAND.y });

				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				const concBoost = phase.id === 'concentric' ? 0.18 : 0;
				const activation = clamp(0.2 + depth * 0.7 + concBoost, 0.2, 1);
				tricepGlow.setAttribute('stroke-opacity', (0.2 + activation * 0.72).toFixed(2));
				tricepGlow.setAttribute('stroke-width', (13 + activation * 6).toFixed(1));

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

				tensionMeter.update(activation, phase.id === 'concentric');
			},
		};
	},
};
