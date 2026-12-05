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

// Geometría biomecánica (vista frontal sentado en banco vertical, Press Arnold con rotación)
const CENTER_X = 190;
const SHOULDER_HALF_W = 25;
const SHOULDER_Y = 98;

const PHASES: ExercisePhase[] = [
	{
		id: 'open',
		label: 'APERTURA Y ROTACIÓN',
		start: 0,
		end: 0.24,
		cue: 'Abre los codos hacia los lados rotando las palmas desde supinación hacia el frente de forma fluida.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'EMPUJE VERTICAL',
		start: 0.24,
		end: 0.48,
		cue: 'Completa la rotación a pronación mientras empujas las mancuernas sobre la cabeza.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'EXTENSIÓN',
		start: 0.48,
		end: 0.58,
		cue: 'Estabiliza arriba sin chocar las mancuernas manteniendo el abdomen firme contra el respaldo.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO Y CIERRE',
		start: 0.58,
		end: 1.0,
		cue: 'Desciende con control y vuelve a cerrar las mancuernas frente a los hombros con palmas hacia ti.',
		emphasis: 'secondary',
	},
];

/**
 * Devuelve dos factores acoplados:
 * - `open`: 0 = cerrado frente al pecho (supinado), 1 = abierto y rotado al frente
 * - `lift`: 0 = altura de hombros, 1 = extensión sobre la cabeza
 */
function computeArnoldKinematics(t: number): { open: number; lift: number } {
	if (t < 0.24) {
		const u = easeInOutSine(t / 0.24);
		return { open: u, lift: u * 0.14 };
	}
	if (t < 0.48) {
		const u = easeInOutCubic((t - 0.24) / 0.24);
		return { open: 1, lift: lerp(0.14, 1, u) };
	}
	if (t < 0.58) {
		return { open: 1, lift: 1 };
	}
	// Descenso (0.58..0.82) y cierre rotacional (0.76..1.0) solapados fluidamente
	const downU = easeInOutSine(clamp((t - 0.58) / 0.28, 0, 1));
	const closeU = easeInOutSine(clamp((t - 0.76) / 0.24, 0, 1));
	return {
		open: 1 - closeU,
		lift: 1 - downU,
	};
}

export const pressArnoldAnimation: ExerciseAnimation = {
	id: 'press-arnold',
	durationMs: 3600,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.36,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de Press Arnold sentado con rotación de hombros en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco vertical ----------
		const bench = svgEl('g', { id: 'arnold-press-bench' });
		bench.append(
			svgEl('rect', {
				x: CENTER_X - 18,
				y: 78,
				width: 36,
				height: 84,
				rx: 4,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1.1,
			}),
			svgEl('rect', {
				x: CENTER_X - 5,
				y: 168,
				width: 10,
				height: FLOOR_Y - 168,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X - 28,
				y: FLOOR_Y - 6,
				width: 56,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X - 28,
				y: 162,
				width: 56,
				height: 8,
				rx: 2,
				fill: '#2c2c2c',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guías de trayectoria en S (apertura + empuje) ----------
		svg.append(
			svgEl('path', {
				d: `M ${CENTER_X - 18} 96 C ${CENTER_X - 46} 96, ${CENTER_X - 54} 78, ${CENTER_X - 29} 34`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 18} 96 C ${CENTER_X + 46} 96, ${CENTER_X + 54} 78, ${CENTER_X + 29} 34`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
		);

		// ---------- 3. Silueta del atleta sentado ----------
		const athlete = svgEl('g', { id: 'athlete-arnold-press' });
		athlete.append(
			svgEl('path', {
				d: `M ${CENTER_X - 13} 160 L ${CENTER_X - 22} 188 L ${CENTER_X - 22} 215`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 13} 160 L ${CENTER_X + 22} 188 L ${CENTER_X + 22} 215`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X - 13} 160 L ${CENTER_X - 22} 188 L ${CENTER_X - 22} 215`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 13} 160 L ${CENTER_X + 22} 188 L ${CENTER_X + 22} 215`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.22)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: CENTER_X - 29,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CENTER_X + 14,
				y: 214,
				width: 15,
				height: 6,
				rx: 2,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.34)',
				'stroke-width': 1,
			}),
			svgEl('path', {
				d: [
					`M ${CENTER_X - 24} 96`,
					`C ${CENTER_X - 14} 90, ${CENTER_X + 14} 90, ${CENTER_X + 24} 96`,
					`C ${CENTER_X + 23} 118, ${CENTER_X + 18} 142, ${CENTER_X + 15} 162`,
					`L ${CENTER_X - 15} 162`,
					`C ${CENTER_X - 18} 142, ${CENTER_X - 23} 118, ${CENTER_X - 24} 96 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('line', {
				x1: CENTER_X,
				y1: 78,
				x2: CENTER_X,
				y2: 92,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: CENTER_X,
				cy: 67,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.36)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Resaltado muscular: DELTOIDES ANTERIOR + LATERAL ----------
		const deltsGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const leftDelt = svgEl('path', {
			d: `M ${CENTER_X - 21} 91 C ${CENTER_X - 33} 92, ${CENTER_X - 35} 105, ${CENTER_X - 27} 114 C ${CENTER_X - 20} 112, ${CENTER_X - 18} 101, ${CENTER_X - 21} 91 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const rightDelt = svgEl('path', {
			d: `M ${CENTER_X + 21} 91 C ${CENTER_X + 33} 92, ${CENTER_X + 35} 105, ${CENTER_X + 27} 114 C ${CENTER_X + 20} 112, ${CENTER_X + 18} 101, ${CENTER_X + 21} 91 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const deltFibers = svgEl('path', {
			d: [
				`M ${CENTER_X - 24} 95 Q ${CENTER_X - 29} 102 ${CENTER_X - 27} 110`,
				`M ${CENTER_X - 28} 96 Q ${CENTER_X - 32} 103 ${CENTER_X - 30} 109`,
				`M ${CENTER_X + 24} 95 Q ${CENTER_X + 29} 102 ${CENTER_X + 27} 110`,
				`M ${CENTER_X + 28} 96 Q ${CENTER_X + 32} 103 ${CENTER_X + 30} 109`,
			].join(' '),
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		deltsGroup.append(leftDelt, rightDelt, deltFibers);
		athlete.append(deltsGroup);

		// ---------- 5. Brazos articulados ----------
		const armsGroup = svgEl('g', { id: 'arnold-press-arms' });

		function createArm() {
			const upper = svgEl('line', {
				stroke: '#2c2c2c',
				'stroke-width': 10,
				'stroke-linecap': 'round',
			});
			const upperBone = svgEl('line', {
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			});
			const fore = svgEl('line', {
				stroke: '#292929',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			});
			const foreBone = svgEl('line', {
				stroke: 'rgba(229,226,225,0.48)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			});
			const shoulderJoint = svgEl('circle', {
				r: 3,
				fill: '#0e0e0e',
				stroke: '#e5e2e1',
				'stroke-width': 1.2,
			});
			const elbowJoint = svgEl('circle', {
				r: 3,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.3,
			});
			armsGroup.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint);
			return { upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint };
		}

		const leftArm = createArm();
		const rightArm = createArm();

		// Mancuernas que reflejan la rotación (supinación -> neutra -> pronación)
		function createRotatingDumbbell() {
			const g = svgEl('g');
			const bar = svgEl('line', {
				x1: -13,
				y1: 0,
				x2: 13,
				y2: 0,
				stroke: '#a8a8a8',
				'stroke-width': 3.2,
				'stroke-linecap': 'round',
			});
			const leftPlate = svgEl('rect', {
				x: -17,
				y: -7.5,
				width: 6,
				height: 15,
				rx: 2,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.2,
			});
			const rightPlate = svgEl('rect', {
				x: 11,
				y: -7.5,
				width: 6,
				height: 15,
				rx: 2,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.2,
			});
			const grip = svgEl('rect', {
				x: -4.5,
				y: -3.5,
				width: 9,
				height: 7,
				rx: 2,
				fill: '#222222',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1,
			});
			g.append(bar, leftPlate, rightPlate, grip);
			return { g, bar, leftPlate, rightPlate };
		}

		const leftDb = createRotatingDumbbell();
		const rightDb = createRotatingDumbbell();

		// Indicador visual de rotación en fase de apertura
		const rotIndicator = svgEl('g', { opacity: 0 });
		rotIndicator.append(
			svgEl('path', {
				d: `M ${CENTER_X - 18} 82 Q ${CENTER_X - 36} 76 ${CENTER_X - 48} 84`,
				fill: 'none',
				stroke: '#abd600',
				'stroke-width': 1.5,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: `M ${CENTER_X + 18} 82 Q ${CENTER_X + 36} 76 ${CENTER_X + 48} 84`,
				fill: 'none',
				stroke: '#abd600',
				'stroke-width': 1.5,
				'stroke-linecap': 'round',
			}),
		);

		svg.append(athlete, armsGroup, leftDb.g, rightDb.g, rotIndicator);

		// ---------- 6. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA FRONTAL · ROTACIÓN 180° · DELTOIDES ANT/LAT';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const { open, lift } = computeArnoldKinematics(t);

				// Posición de manos: cerrado frente al pecho -> abierto lateral -> vertical arriba
				const openDx = lerp(18, 52, open);
				const handDx = lerp(openDx, 29, lift);
				const handY = lerp(lerp(96, 86, open), 34, lift);

				// Posición de codos: adelantados frente al torso -> abiertos -> extendidos arriba
				const openElbowDx = lerp(22, 54, open);
				const elbowDx = lerp(openElbowDx, 36, lift);
				const elbowY = lerp(lerp(126, 114, open), 64, lift);

				const applyArm = (arm: typeof leftArm, sign: -1 | 1) => {
					const shoulder: Vec2 = { x: CENTER_X + sign * SHOULDER_HALF_W, y: SHOULDER_Y };
					const elbow: Vec2 = { x: CENTER_X + sign * elbowDx, y: elbowY };
					const hand: Vec2 = { x: CENTER_X + sign * handDx, y: handY };

					setAttrs(arm.upper, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
					setAttrs(arm.upperBone, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
					setAttrs(arm.fore, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
					setAttrs(arm.foreBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
					setAttrs(arm.shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
					setAttrs(arm.elbowJoint, { cx: elbow.x, cy: elbow.y });
				};

				applyArm(leftArm, -1);
				applyArm(rightArm, 1);

				// Efecto de rotación en perspectiva sobre las mancuernas (se estrechan al pasar por agarre neutro)
				const rotFactor = Math.abs(Math.cos(open * Math.PI));
				const scaleX = lerp(0.55, 1, rotFactor);
				leftDb.g.setAttribute(
					'transform',
					`translate(${(CENTER_X - handDx).toFixed(2)} ${handY.toFixed(2)}) scale(${scaleX.toFixed(2)} 1)`,
				);
				rightDb.g.setAttribute(
					'transform',
					`translate(${(CENTER_X + handDx).toFixed(2)} ${handY.toFixed(2)}) scale(${scaleX.toFixed(2)} 1)`,
				);

				rotIndicator.setAttribute('opacity', phase.id === 'open' ? '0.78' : '0');

				const effort = clamp(open * 0.25 + lift * 0.65, 0, 1);
				const peakBoost = phase.id === 'peak' ? 0.14 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.24 + effort * 0.64 + peakBoost, 0.24, 1);
				const fillOp = (0.2 + activation * 0.66).toFixed(2);
				const strokeW = (1.1 + activation * 1.05).toFixed(2);
				leftDelt.setAttribute('fill-opacity', fillOp);
				rightDelt.setAttribute('fill-opacity', fillOp);
				leftDelt.setAttribute('stroke-width', strokeW);
				rightDelt.setAttribute('stroke-width', strokeW);
				deltFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					forceArrow.setAttribute(
						'transform',
						`translate(310 ${(handY + 12).toFixed(1)}) rotate(${isConc ? 0 : 180})`,
					);
					arrowShaft.setAttribute('stroke', color);
					arrowHead.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(
					activation,
					phase.id === 'open' || phase.id === 'concentric' || phase.id === 'peak',
				);
			},
		};
	},
};
