import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	setAttrs,
	svgEl,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista frontal de pie, encogimiento vertical puro con barra)
const CENTER_X = 190;
const SHOULDER_HALF_W = 28;
const SHOULDER_Y_BOTTOM = 86;
const SHOULDER_Y_TOP = 69;

const ARM_LEN = 68;
const HAND_HALF_W = 31;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.38,
		cue: 'Eleva los hombros en línea recta hacia las orejas manteniendo los brazos completamente extendidos.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.38,
		end: 0.56,
		cue: 'Mantén una pausa firme arriba apretando el trapecio superior sin rotar los hombros.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.56,
		end: 0.88,
		cue: 'Baja la barra de forma controlada resistiendo el peso hasta deprimir las escápulas.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'DEPRESIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Permite un estiramiento completo del trapecio abajo con el cuello largo y postura neutra.',
		emphasis: 'neutral',
	},
];

/** 0 = hombros deprimidos abajo, 1 = máxima elevación vertical */
function computeShrug(t: number): number {
	if (t < 0.38) return easeInOutCubic(t / 0.38);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const encogimientosHombrosBarraAnimation: ExerciseAnimation = {
	id: 'encogimientos-hombros-barra',
	durationMs: 3000,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.47,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de encogimientos de hombros con barra en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías verticales de recorrido puro ----------
		svg.append(
			svgEl('line', {
				x1: CENTER_X - SHOULDER_HALF_W,
				y1: SHOULDER_Y_TOP - 8,
				x2: CENTER_X - SHOULDER_HALF_W,
				y2: SHOULDER_Y_BOTTOM + 6,
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.2,
				'stroke-dasharray': '3 3',
			}),
			svgEl('line', {
				x1: CENTER_X + SHOULDER_HALF_W,
				y1: SHOULDER_Y_TOP - 8,
				x2: CENTER_X + SHOULDER_HALF_W,
				y2: SHOULDER_Y_BOTTOM + 6,
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.2,
				'stroke-dasharray': '3 3',
			}),
		);

		// ---------- 2. Silueta fija del atleta (cabeza, torso y piernas) ----------
		const athlete = svgEl('g', { id: 'athlete-barbell-shrug' });
		athlete.append(
			// Piernas firmes
			svgEl('path', {
				d: `M ${CENTER_X - 11} 142 L ${CENTER_X - 14} 180 L ${CENTER_X - 15} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 11} 142 L ${CENTER_X + 14} 180 L ${CENTER_X + 15} 214`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X - 11} 142 L ${CENTER_X - 14} 180 L ${CENTER_X - 15} 214`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 11} 142 L ${CENTER_X + 14} 180 L ${CENTER_X + 15} 214`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			}),
			// Pies
			svgEl('rect', {
				x: CENTER_X - 23,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X + 8,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1,
			}),
			// Torso erguido
			svgEl('path', {
				d: [
					`M ${CENTER_X - 24} 84`,
					`C ${CENTER_X - 14} 78, ${CENTER_X + 14} 78, ${CENTER_X + 24} 84`,
					`C ${CENTER_X + 24} 106, ${CENTER_X + 19} 126, ${CENTER_X + 16} 144`,
					`L ${CENTER_X - 16} 144`,
					`C ${CENTER_X - 19} 126, ${CENTER_X - 24} 106, ${CENTER_X - 24} 84 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza fijos
			svgEl('line', {
				x1: CENTER_X,
				y1: 62,
				x2: CENTER_X,
				y2: 80,
				stroke: '#2a2a2a',
				'stroke-width': 9,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: CENTER_X,
				cy: 50,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.36)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 3. Resaltado muscular dinámico: TRAPECIO SUPERIOR ----------
		const trapGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const trapShape = svgEl('path', {
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const trapFibers = svgEl('path', {
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		trapGroup.append(trapShape, trapFibers);
		athlete.append(trapGroup);

		// ---------- 4. Brazos extendidos (se desplazan verticalmente con los hombros) ----------
		const armsGroup = svgEl('g', { id: 'shrug-arms' });

		function createStraightArm() {
			const limb = svgEl('line', {
				stroke: '#2a2a2a',
				'stroke-width': 9.5,
				'stroke-linecap': 'round',
			});
			const bone = svgEl('line', {
				stroke: 'rgba(229,226,225,0.44)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			});
			const shoulderJoint = svgEl('circle', {
				r: 3.1,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.35,
			});
			const elbowJoint = svgEl('circle', {
				r: 2.6,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.55)',
				'stroke-width': 1.1,
			});
			armsGroup.append(limb, bone, shoulderJoint, elbowJoint);
			return { limb, bone, shoulderJoint, elbowJoint };
		}

		const leftArm = createStraightArm();
		const rightArm = createStraightArm();

		// ---------- 5. Barra olímpica con discos ----------
		const barbell = svgEl('g', { id: 'shrug-barbell' });
		barbell.append(
			// Eje de barra
			svgEl('line', {
				x1: -88,
				y1: 0,
				x2: 88,
				y2: 0,
				stroke: '#9b9b9b',
				'stroke-width': 3.5,
				'stroke-linecap': 'round',
			}),
			// Discos izquierdos
			svgEl('rect', {
				x: -74,
				y: -17,
				width: 8,
				height: 34,
				rx: 2,
				fill: '#222222',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
			svgEl('rect', {
				x: -83,
				y: -13,
				width: 6,
				height: 26,
				rx: 1.5,
				fill: '#282828',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1,
			}),
			// Discos derechos
			svgEl('rect', {
				x: 66,
				y: -17,
				width: 8,
				height: 34,
				rx: 2,
				fill: '#222222',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
			svgEl('rect', {
				x: 77,
				y: -13,
				width: 6,
				height: 26,
				rx: 1.5,
				fill: '#282828',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1,
			}),
			// Manos / agarre prono
			svgEl('rect', {
				x: -HAND_HALF_W - 5.5,
				y: -4.5,
				width: 11,
				height: 9,
				rx: 2.5,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.25,
			}),
			svgEl('rect', {
				x: HAND_HALF_W - 5.5,
				y: -4.5,
				width: 11,
				height: 9,
				rx: 2.5,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.25,
			}),
		);

		svg.append(athlete, armsGroup, barbell);

		// ---------- 6. Vector de fuerza vertical ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowShaft = svgEl('line', {
			x1: 0,
			y1: -12,
			x2: 0,
			y2: 12,
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
		});
		const arrowHead = svgEl('path', {
			d: 'M -5 -5 L 0 -13 L 5 -5',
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
		viewTag.textContent = 'VISTA FRONTAL · BARRA RECTA · TRAPECIO SUPERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const shrug = computeShrug(t);
				const shoulderY = lerp(SHOULDER_Y_BOTTOM, SHOULDER_Y_TOP, shrug);
				const barY = shoulderY + ARM_LEN;
				const elbowY = shoulderY + ARM_LEN * 0.48;

				// Forma del trapecio superior elevándose hacia el cuello/orejas
				const neckY = 66;
				const peakCurveY = lerp(77, 63, shrug);
				trapShape.setAttribute(
					'd',
					[
						`M ${CENTER_X - 6} ${neckY}`,
						`Q ${CENTER_X - 18} ${peakCurveY.toFixed(1)} ${CENTER_X - SHOULDER_HALF_W} ${shoulderY.toFixed(1)}`,
						`L ${CENTER_X - 22} ${(shoulderY + 9).toFixed(1)}`,
						`Q ${CENTER_X} ${(shoulderY + 4).toFixed(1)} ${CENTER_X + 22} ${(shoulderY + 9).toFixed(1)}`,
						`L ${CENTER_X + SHOULDER_HALF_W} ${shoulderY.toFixed(1)}`,
						`Q ${CENTER_X + 18} ${peakCurveY.toFixed(1)} ${CENTER_X + 6} ${neckY} Z`,
					].join(' '),
				);
				trapFibers.setAttribute(
					'd',
					[
						`M ${CENTER_X - 7} ${neckY + 3} Q ${CENTER_X - 16} ${(peakCurveY + 3).toFixed(1)} ${CENTER_X - 24} ${(shoulderY + 2).toFixed(1)}`,
						`M ${CENTER_X + 7} ${neckY + 3} Q ${CENTER_X + 16} ${(peakCurveY + 3).toFixed(1)} ${CENTER_X + 24} ${(shoulderY + 2).toFixed(1)}`,
					].join(' '),
				);

				const applyArm = (arm: typeof leftArm, sign: -1 | 1) => {
					const sx = CENTER_X + sign * SHOULDER_HALF_W;
					const hx = CENTER_X + sign * HAND_HALF_W;
					const ex = lerp(sx, hx, 0.48);
					setAttrs(arm.limb, { x1: sx, y1: shoulderY, x2: hx, y2: barY });
					setAttrs(arm.bone, { x1: sx, y1: shoulderY, x2: hx, y2: barY });
					setAttrs(arm.shoulderJoint, { cx: sx, cy: shoulderY });
					setAttrs(arm.elbowJoint, { cx: ex, cy: elbowY });
				};

				applyArm(leftArm, -1);
				applyArm(rightArm, 1);

				barbell.setAttribute('transform', `translate(${CENTER_X} ${barY.toFixed(2)})`);

				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.22 + shrug * 0.66 + peakBoost, 0.22, 1);
				trapShape.setAttribute('fill-opacity', (0.22 + activation * 0.66).toFixed(2));
				trapShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				trapFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					forceArrow.setAttribute(
						'transform',
						`translate(310 ${(shoulderY + 26).toFixed(1)}) rotate(${isConc ? 0 : 180})`,
					);
					arrowShaft.setAttribute('stroke', color);
					arrowHead.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
