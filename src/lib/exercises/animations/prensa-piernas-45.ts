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

// Geometría biomecánica (vista lateral, prensa a 45° hacia arriba-derecha)
const HIP: Vec2 = { x: 146, y: 174 };
const THIGH_LEN = 58;
const SHIN_LEN = 54;

// Eje de deslizamiento de la plataforma a 45° (dx = +cos45, dy = -sin45)
const FOOT_BOTTOM: Vec2 = { x: 202, y: 120 };
const FOOT_TOP: Vec2 = { x: 244, y: 78 };

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0,
		end: 0.44,
		cue: 'Desciende la plataforma con control hasta ~90° en rodillas sin despegar el glúteo ni la zona lumbar.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'PROFUNDIDAD',
		start: 0.44,
		end: 0.56,
		cue: 'Pausa breve abajo manteniendo los talones firmes sobre la plataforma y rodillas alineadas.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EMPUJE',
		start: 0.56,
		end: 0.88,
		cue: 'Empuja el carro a 45° extendiendo rodillas y caderas con potencia desde todo el pie.',
		emphasis: 'primary',
	},
	{
		id: 'top',
		label: 'EXTENSIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Detén el empuje justo antes de bloquear las rodillas para mantener tensión y proteger la articulación.',
		emphasis: 'neutral',
	},
];

/** 0 = piernas extendidas (carro arriba), 1 = flexión profunda ~90° (carro abajo) */
function computeDepth(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.56) / 0.32);
	return 0;
}

export const prensaPiernas45Animation: ExerciseAnimation = {
	id: 'prensa-piernas-45',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.5,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de prensa de piernas a 45 grados en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de la máquina de prensa a 45° ----------
		const machine = svgEl('g', { id: 'leg-press-machine' });
		machine.append(
			// Base horizontal
			svgEl('rect', {
				x: 68,
				y: 211,
				width: 226,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Soporte delantero alto (sostiene los rieles a 45°)
			svgEl('rect', {
				x: 270,
				y: 52,
				width: 10,
				height: 159,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Soporte trasero del respaldo
			svgEl('line', {
				x1: 92,
				y1: 211,
				x2: 112,
				y2: 152,
				stroke: '#2a2a2a',
				'stroke-width': 7,
				'stroke-linecap': 'round',
			}),
			// Rieles guía inclinados a 45°
			svgEl('line', {
				x1: 158,
				y1: 196,
				x2: 296,
				y2: 58,
				stroke: '#353534',
				'stroke-width': 6,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 158,
				y1: 196,
				x2: 296,
				y2: 58,
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1,
			}),
			// Respaldo acolchado reclinado
			svgEl('path', {
				d: 'M 88 122 L 98 114 L 146 178 L 136 186 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Asiento
			svgEl('path', {
				d: 'M 138 184 L 172 178 L 174 188 L 140 194 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Referencia angular 45°
			svgEl('path', {
				d: 'M 192 211 A 34 34 0 0 0 182 187',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
		);
		const angleLabel = svgEl('text', {
			x: 196,
			y: 204,
			fill: accentColor,
			'fill-opacity': 0.78,
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'font-weight': 700,
		});
		angleLabel.textContent = '45°';
		machine.append(angleLabel);
		svg.append(machine);

		// ---------- 2. Guía de trayectoria del carro ----------
		svg.append(
			svgEl('line', {
				x1: FOOT_BOTTOM.x,
				y1: FOOT_BOTTOM.y,
				x2: FOOT_TOP.x,
				y2: FOOT_TOP.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: FOOT_BOTTOM.x, cy: FOOT_BOTTOM.y, r: 2.4, fill: '#abd600', opacity: 0.75 }),
			svgEl('circle', { cx: FOOT_TOP.x, cy: FOOT_TOP.y, r: 2.4, fill: accentColor, opacity: 0.55 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-leg-press' });

		// Cabeza y torso apoyados en el respaldo
		athlete.append(
			svgEl('circle', {
				cx: 95,
				cy: 108,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 102 122 C 110 116, 120 120, 134 140 C 145 156, 154 166, 152 178 C 146 184, 134 182, 126 172 C 114 156, 102 138, 98 130 C 96 126, 98 124, 102 122 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Brazo sujetando las asas laterales
			svgEl('path', {
				d: 'M 112 132 L 128 164 L 154 184',
				fill: 'none',
				stroke: '#2b2b2b',
				'stroke-width': 7.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Pierna trasera (profundidad)
		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		athlete.append(backLeg);

		// Pierna delantera articulada (2-bone IK)
		const thigh = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x,
			y2: HIP.y,
			stroke: '#282828',
			'stroke-width': 16,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x,
			y2: HIP.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		// Resaltado muscular: Cuádriceps (se posiciona sobre el muslo dinámicamente)
		const quadGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const quadShape = svgEl('path', {
			d: 'M 8 -7 C 20 -11, 38 -10, 50 -5 C 50 0, 38 3, 22 2 C 12 1, 6 -2, 8 -7 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const quadFibers = svgEl('path', {
			d: 'M 12 -5 Q 29 -7 46 -4 M 15 -2 Q 30 -3 44 -1',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		quadGroup.append(quadShape, quadFibers);

		const shin = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x,
			y2: HIP.y,
			stroke: '#252525',
			'stroke-width': 11.5,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: HIP.x,
			y1: HIP.y,
			x2: HIP.x,
			y2: HIP.y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const foot = svgEl('path', {
			d: 'M -5 -4 L 4 -14 L 9 -10 L 3 6 L -5 4 Z',
			fill: '#2c2c2c',
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.1,
		});
		const hipJoint = svgEl('circle', {
			cx: HIP.x,
			cy: HIP.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const kneeJoint = svgEl('circle', {
			cx: HIP.x,
			cy: HIP.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(thigh, thighBone, quadGroup, shin, shinBone, foot, hipJoint, kneeJoint);
		svg.append(athlete);

		// ---------- 4. Carro deslizante + plataforma + discos ----------
		const sledGroup = svgEl('g', { id: 'leg-press-sled' });
		sledGroup.append(
			// Plataforma inclinada perpendicular al riel 45°
			svgEl('rect', {
				x: -4,
				y: -30,
				width: 9,
				height: 54,
				rx: 2,
				fill: '#2a2a2a',
				stroke: 'rgba(229,226,225,0.6)',
				'stroke-width': 1.4,
				transform: 'rotate(-45)',
			}),
			// Brazo del carro hacia el soporte de discos
			svgEl('line', {
				x1: 6,
				y1: -6,
				x2: 26,
				y2: -26,
				stroke: '#353534',
				'stroke-width': 5,
				'stroke-linecap': 'round',
			}),
			// Disco olímpico 20KG
			svgEl('circle', {
				cx: 26,
				cy: -26,
				r: 17,
				fill: 'rgba(20,20,20,0.9)',
				stroke: 'rgba(229,226,225,0.65)',
				'stroke-width': 1.8,
			}),
			svgEl('circle', {
				cx: 26,
				cy: -26,
				r: 11,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
			}),
			svgEl('circle', {
				cx: 26,
				cy: -26,
				r: 3.5,
				fill: '#e5e2e1',
			}),
		);
		svg.append(sledGroup);

		// ---------- 5. Vector de fuerza a 45° ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -11 0 L 11 0 M 5 -4.5 L 11 0 L 5 4.5',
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
		viewTag.textContent = 'VISTA LATERAL · PRENSA A 45° · CUÁDRICEPS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const footPos: Vec2 = {
					x: lerp(FOOT_TOP.x, FOOT_BOTTOM.x, depth),
					y: lerp(FOOT_TOP.y, FOOT_BOTTOM.y, depth),
				};

				// 2-bone IK para pierna (rodilla flexiona hacia arriba/izquierda: bendDir = -1)
				const { joint: knee, end: ankle } = solve2BoneIK(HIP, footPos, THIGH_LEN, SHIN_LEN, -1);

				setAttrs(thigh, { x2: knee.x, y2: knee.y });
				setAttrs(thighBone, { x2: knee.x, y2: knee.y });
				setAttrs(shin, { x1: knee.x, y1: knee.y, x2: ankle.x, y2: ankle.y });
				setAttrs(shinBone, { x1: knee.x, y1: knee.y, x2: ankle.x, y2: ankle.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });

				backLeg.setAttribute(
					'd',
					`M ${HIP.x - 5} ${HIP.y - 3} L ${(knee.x - 6).toFixed(1)} ${(knee.y - 3).toFixed(1)} L ${(ankle.x - 4).toFixed(1)} ${(ankle.y - 4).toFixed(1)}`,
				);

				// Orientar resaltado de cuádriceps a lo largo del muslo
				const thighDeg = (Math.atan2(knee.y - HIP.y, knee.x - HIP.x) * 180) / Math.PI;
				quadGroup.setAttribute(
					'transform',
					`translate(${HIP.x} ${HIP.y}) rotate(${thighDeg.toFixed(1)})`,
				);

				// Pie apoyado sobre la plataforma
				foot.setAttribute(
					'transform',
					`translate(${(ankle.x + 2).toFixed(1)} ${(ankle.y + 1).toFixed(1)})`,
				);

				// Carro deslizante
				sledGroup.setAttribute(
					'transform',
					`translate(${(ankle.x + 8).toFixed(1)} ${(ankle.y - 6).toFixed(1)})`,
				);

				// Activación muscular
				const concBoost = phase.id === 'concentric' ? 0.16 : phase.id === 'bottom' ? 0.12 : 0;
				const activation = clamp(0.2 + depth * 0.7 + concBoost, 0.2, 1);
				quadShape.setAttribute('fill-opacity', (0.18 + activation * 0.66).toFixed(2));
				quadShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				quadFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector de fuerza paralelo al riel de 45°
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -45 : 135;
					forceArrow.setAttribute(
						'transform',
						`translate(${(ankle.x - 18).toFixed(1)} ${(ankle.y - 24).toFixed(1)}) rotate(${dirDeg})`,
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
