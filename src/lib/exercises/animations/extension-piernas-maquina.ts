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

// Geometría biomecánica (vista lateral, máquina de extensión de piernas sentado)
const HIP: Vec2 = { x: 158, y: 146 };
const KNEE: Vec2 = { x: 218, y: 144 };
const SHIN_LEN = 54;
const ROLLER_DIST = 48;

// Ángulo de la tibia desde la rodilla en grados SVG (90° = abajo vertical, 0° = horizontal derecha)
const START_DEG = 92;
const END_DEG = 4;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'EXTENSIÓN',
		start: 0,
		end: 0.4,
		cue: 'Extiende las rodillas con fluidez manteniendo los muslos firmes y pegados al asiento.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.4,
		end: 0.56,
		cue: 'Pausa 1 segundo arriba apretando el recto femoral y vastos del cuádriceps al máximo.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende el rodillo de forma lenta y controlada sin dejar caer las placas de golpe.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Mantén una ligera tensión en 90° antes de iniciar la siguiente repetición.',
		emphasis: 'neutral',
	},
];

function polarDownRight(origin: Vec2, radius: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.cos(rad) * radius,
		y: origin.y + Math.sin(rad) * radius,
	};
}

/** 0 = rodilla flexionada a 90°, 1 = extensión completa horizontal */
function computeExtension(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const extensionPiernasMaquinaAnimation: ExerciseAnimation = {
	id: 'extension-piernas-maquina',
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
			'Animación biomecánica de extensión de piernas en máquina en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de la máquina Leg Extension ----------
		const machine = svgEl('g', { id: 'leg-extension-machine' });
		machine.append(
			// Base horizontal
			svgEl('rect', {
				x: 78,
				y: 211,
				width: 176,
				height: 8,
				fill: '#222222',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Torre de pesas trasera
			svgEl('rect', {
				x: 84,
				y: 66,
				width: 34,
				height: 145,
				rx: 2,
				fill: '#191919',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Placas de peso
			svgEl('rect', {
				x: 89,
				y: 126,
				width: 24,
				height: 54,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 0.8,
			}),
			// Columna del asiento
			svgEl('rect', {
				x: 168,
				y: 158,
				width: 10,
				height: 53,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			// Soporte delantero hasta la leva de rodilla
			svgEl('line', {
				x1: 218,
				y1: 144,
				x2: 218,
				y2: 211,
				stroke: '#262626',
				'stroke-width': 7,
			}),
			// Respaldo ligeramente reclinado
			svgEl('path', {
				d: 'M 136 86 L 146 84 L 154 150 L 144 152 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Asiento horizontal acolchado
			svgEl('rect', {
				x: 146,
				y: 150,
				width: 72,
				height: 11,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Polea / leva en el eje de la rodilla
			svgEl('circle', {
				cx: KNEE.x,
				cy: KNEE.y + 4,
				r: 9,
				fill: '#1a1a1a',
				stroke: 'rgba(255,255,255,0.25)',
				'stroke-width': 1.2,
			}),
		);
		svg.append(machine);

		// ---------- 2. Guía de arco de extensión ----------
		const pStart = polarDownRight(KNEE, SHIN_LEN, START_DEG);
		const pEnd = polarDownRight(KNEE, SHIN_LEN, END_DEG);
		svg.append(
			svgEl('path', {
				d: `M ${pStart.x.toFixed(1)} ${pStart.y.toFixed(1)} A ${SHIN_LEN} ${SHIN_LEN} 0 0 0 ${pEnd.x.toFixed(1)} ${pEnd.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pStart.x, cy: pStart.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pEnd.x, cy: pEnd.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-leg-extension' });

		// Cabeza y torso sentado erguido
		athlete.append(
			svgEl('circle', {
				cx: 156,
				cy: 66,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 148 82 C 156 79, 166 83, 170 98 C 173 114, 174 134, 170 148 C 164 153, 152 152, 148 144 C 145 128, 144 102, 148 82 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Brazo sujetando el asa del asiento
			svgEl('path', {
				d: 'M 159 94 L 164 128 L 182 154',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 8,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Muslo apoyado horizontalmente
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: KNEE.x,
				y2: KNEE.y,
				stroke: '#282828',
				'stroke-width': 17,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: KNEE.x,
				y2: KNEE.y,
				stroke: 'rgba(229,226,225,0.4)',
				'stroke-width': 1.3,
				'stroke-linecap': 'round',
			}),
		);

		// ---------- 4. Resaltado muscular: Cuádriceps (recto femoral + vastos) ----------
		const quadGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const quadShape = svgEl('path', {
			d: 'M 164 137 C 178 133, 198 134, 212 139 C 211 144, 196 146, 178 145 C 168 144, 162 141, 164 137 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const quadFibers = svgEl('path', {
			d: 'M 168 139 Q 188 137 208 140 M 172 142 Q 189 141 206 142',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		quadGroup.append(quadShape, quadFibers);
		athlete.append(quadGroup);

		// ---------- 5. Pierna inferior + brazo mecánico + rodillo ----------
		const leverArm = svgEl('line', {
			x1: KNEE.x,
			y1: KNEE.y + 4,
			x2: pStart.x,
			y2: pStart.y,
			stroke: '#353534',
			'stroke-width': 5,
			'stroke-linecap': 'round',
		});
		const shin = svgEl('line', {
			x1: KNEE.x,
			y1: KNEE.y,
			x2: pStart.x,
			y2: pStart.y,
			stroke: '#262626',
			'stroke-width': 12,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: KNEE.x,
			y1: KNEE.y,
			x2: pStart.x,
			y2: pStart.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const foot = svgEl('path', {
			d: 'M -4 -3 L 4 -3 L 14 2 L 13 6 L -4 5 Z',
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.1,
		});
		const ankleRoller = svgEl('circle', {
			cx: pStart.x,
			cy: pStart.y,
			r: 6.5,
			fill: '#1e1e1e',
			stroke: '#abd600',
			'stroke-width': 1.6,
		});
		const kneeJoint = svgEl('circle', {
			cx: KNEE.x,
			cy: KNEE.y,
			r: 3.4,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(leverArm, shin, shinBone, foot, ankleRoller, kneeJoint);
		svg.append(athlete);

		// ---------- 6. Vector tangencial de fuerza ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -9 0 L 9 0 M 3 -4.5 L 9 0 L 3 4.5',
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
		viewTag.textContent = 'VISTA LATERAL · EXTENSIÓN DE RODILLA · RECTO FEMORAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const ext = computeExtension(t);
				const deg = lerp(START_DEG, END_DEG, ext);

				const ankle = polarDownRight(KNEE, SHIN_LEN, deg);
				const rollerCenter = polarDownRight(KNEE, ROLLER_DIST, deg - 9);

				setAttrs(leverArm, { x2: rollerCenter.x, y2: rollerCenter.y });
				setAttrs(shin, { x2: ankle.x, y2: ankle.y });
				setAttrs(shinBone, { x2: ankle.x, y2: ankle.y });
				setAttrs(ankleRoller, { cx: rollerCenter.x, cy: rollerCenter.y });

				// Pie perpendicular a la tibia
				foot.setAttribute(
					'transform',
					`translate(${ankle.x.toFixed(1)} ${ankle.y.toFixed(1)}) rotate(${(deg - 90).toFixed(1)})`,
				);

				// Activación muscular (pico en extensión completa)
				const peakBoost = phase.id === 'peak' ? 0.2 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.18 + ext * 0.72 + peakBoost, 0.18, 1);
				quadShape.setAttribute('fill-opacity', (0.18 + activation * 0.66).toFixed(2));
				quadShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				quadFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector tangencial al arco de extensión
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polarDownRight(KNEE, SHIN_LEN + 16, deg);
					const tangentDeg = isConc ? deg - 90 : deg + 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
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
