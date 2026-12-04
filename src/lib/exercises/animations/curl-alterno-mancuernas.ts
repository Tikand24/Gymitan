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

// Geometría biomecánica (vista frontal, curl alterno con rotación a supinación)
const CX = 192;
const SHOULDER_L: Vec2 = { x: 162, y: 92 };
const SHOULDER_R: Vec2 = { x: 222, y: 92 };
const ELBOW_L: Vec2 = { x: 158, y: 132 };
const ELBOW_R: Vec2 = { x: 226, y: 132 };

const PHASES: ExercisePhase[] = [
	{
		id: 'left-concentric',
		label: 'IZQ · SUPINACIÓN',
		start: 0,
		end: 0.24,
		cue: 'Eleva la mancuerna izquierda rotando la muñeca de agarre neutro a palma hacia arriba.',
		emphasis: 'primary',
	},
	{
		id: 'left-squeeze',
		label: 'PICO IZQUIERDO',
		start: 0.24,
		end: 0.34,
		cue: 'Aprieta el bíceps en supinación completa con el codo pegado al costado.',
		emphasis: 'primary',
	},
	{
		id: 'left-eccentric',
		label: 'DESCENSO IZQ',
		start: 0.34,
		end: 0.5,
		cue: 'Controla la bajada regresando suavemente a posición neutra junto al muslo.',
		emphasis: 'secondary',
	},
	{
		id: 'right-concentric',
		label: 'DER · SUPINACIÓN',
		start: 0.5,
		end: 0.74,
		cue: 'Alterna con el brazo derecho girando el antebrazo a supinación al subir.',
		emphasis: 'primary',
	},
	{
		id: 'right-squeeze',
		label: 'PICO DERECHO',
		start: 0.74,
		end: 0.84,
		cue: 'Máxima contracción del bíceps derecho sin balancear los hombros.',
		emphasis: 'primary',
	},
	{
		id: 'right-eccentric',
		label: 'DESCENSO DER',
		start: 0.84,
		end: 1.0,
		cue: 'Bajada lenta y controlada manteniendo el torso firme y erguido.',
		emphasis: 'secondary',
	},
];

function computeSingleArmFlex(localT: number): number {
	if (localT < 0 || localT >= 1) return 0;
	if (localT < 0.48) return easeInOutCubic(localT / 0.48);
	if (localT < 0.68) return 1;
	return 1 - easeInOutSine((localT - 0.68) / 0.32);
}

export const curlAlternoMancuernasAnimation: ExerciseAnimation = {
	id: 'curl-alterno-mancuernas',
	durationMs: 3800,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.29,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de curl alterno con mancuernas en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías verticales de recorrido bilateral ----------
		svg.append(
			svgEl('line', {
				x1: ELBOW_L.x - 4,
				y1: 168,
				x2: ELBOW_L.x + 2,
				y2: 98,
				stroke: accentColor,
				'stroke-opacity': 0.3,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
			svgEl('line', {
				x1: ELBOW_R.x + 4,
				y1: 168,
				x2: ELBOW_R.x - 2,
				y2: 98,
				stroke: accentColor,
				'stroke-opacity': 0.3,
				'stroke-width': 1.3,
				'stroke-dasharray': '4 4',
			}),
		);

		// ---------- 2. Silueta frontal del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-front' });
		athlete.append(
			// Piernas firmes
			svgEl('path', {
				d: 'M 178 158 L 175 188 L 172 216',
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 206 158 L 209 188 L 212 216',
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('ellipse', {
				cx: 171,
				cy: 217,
				rx: 8,
				ry: 3,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.32)',
				'stroke-width': 1,
			}),
			svgEl('ellipse', {
				cx: 213,
				cy: 217,
				rx: 8,
				ry: 3,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.32)',
				'stroke-width': 1,
			}),
			// Cabeza y cuello
			svgEl('rect', { x: CX - 5, y: 74, width: 10, height: 11, rx: 3, fill: '#2a2a2a' }),
			svgEl('circle', {
				cx: CX,
				cy: 62,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso frontal
			svgEl('path', {
				d: [
					`M ${CX - 14} 84`,
					`L ${CX - 32} 90`,
					`C ${CX - 34} 102, ${CX - 28} 122, ${CX - 19} 146`,
					`L ${CX - 18} 160`,
					`L ${CX + 18} 160`,
					`L ${CX + 19} 146`,
					`C ${CX + 28} 122, ${CX + 34} 102, ${CX + 32} 90`,
					`L ${CX + 14} 84 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
				'stroke-linejoin': 'round',
			}),
		);

		// ---------- 3. Brazos bilaterales con bíceps resaltados y mancuernas rotativas ----------
		function createCurlArm(shoulder: Vec2, elbow: Vec2, side: -1 | 1) {
			const upper = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: elbow.x,
				y2: elbow.y,
				stroke: '#2c2c2c',
				'stroke-width': 10,
				'stroke-linecap': 'round',
			});

			const bicepGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
			const bx = (shoulder.x + elbow.x) / 2;
			const by = (shoulder.y + elbow.y) / 2;
			const bicepOval = svgEl('ellipse', {
				cx: bx,
				cy: by,
				rx: 5.5,
				ry: 13,
				fill: accentColor,
				'fill-opacity': 0.25,
				stroke: accentColor,
				'stroke-width': 1.2,
			});
			bicepGroup.append(bicepOval);

			const fore = svgEl('line', {
				x1: elbow.x,
				y1: elbow.y,
				x2: elbow.x,
				y2: elbow.y + 36,
				stroke: '#292929',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			});
			const foreBone = svgEl('line', {
				x1: elbow.x,
				y1: elbow.y,
				x2: elbow.x,
				y2: elbow.y + 36,
				stroke: 'rgba(229,226,225,0.48)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			});

			const shoulderJoint = svgEl('circle', {
				cx: shoulder.x,
				cy: shoulder.y,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: '#e5e2e1',
				'stroke-width': 1.1,
			});
			const elbowJoint = svgEl('circle', {
				cx: elbow.x,
				cy: elbow.y,
				r: 2.9,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.2,
			});

			// Mancuerna que rota visualmente de agarre neutro (estrecha) a supinación (ancha horizontal)
			const dbGroup = svgEl('g');
			const dbBar = svgEl('rect', {
				x: -10,
				y: -2,
				width: 20,
				height: 4,
				rx: 1,
				fill: '#d4d4d4',
			});
			const dbHeadA = svgEl('rect', {
				x: -14,
				y: -6,
				width: 5,
				height: 12,
				rx: 1.2,
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.7)',
				'stroke-width': 1.2,
			});
			const dbHeadB = svgEl('rect', {
				x: 9,
				y: -6,
				width: 5,
				height: 12,
				rx: 1.2,
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.7)',
				'stroke-width': 1.2,
			});
			dbGroup.append(dbBar, dbHeadA, dbHeadB);

			// Pequeño indicador curvo de rotación de supinación junto a la muñeca
			const supArc = svgEl('path', {
				d: side === -1 ? 'M -10 -12 A 11 11 0 0 1 10 -12' : 'M 10 -12 A 11 11 0 0 0 -10 -12',
				fill: 'none',
				stroke: '#abd600',
				'stroke-width': 1.3,
				'stroke-linecap': 'round',
				opacity: 0,
			});
			dbGroup.append(supArc);

			athlete.append(upper, bicepGroup, fore, foreBone, shoulderJoint, elbowJoint, dbGroup);
			return { bicepOval, fore, foreBone, dbGroup, dbBar, dbHeadA, dbHeadB, supArc, elbow, side };
		}

		const armL = createCurlArm(SHOULDER_L, ELBOW_L, -1);
		const armR = createCurlArm(SHOULDER_R, ELBOW_R, 1);
		svg.append(athlete);

		// ---------- 4. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA FRONTAL · ALTERNO CON SUPINACIÓN';
		svg.append(viewTag);

		function updateArm(arm: ReturnType<typeof createCurlArm>, flex: number, isActiveConcentric: boolean): void {
			// Proyección frontal del arco del antebrazo (en 3D se acerca a la cámara a media altura)
			const handY = lerp(arm.elbow.y + 36, arm.elbow.y - 34, flex);
			const handX = arm.elbow.x + arm.side * lerp(4, -2, flex);

			setAttrs(arm.fore, { x2: handX, y2: handY });
			setAttrs(arm.foreBone, { x2: handX, y2: handY });

			// Efecto 3D de supinación: de agarre neutro (escorzo horizontal reducido) a supinación plena (ancho completo)
			const widthScale = lerp(0.45, 1.05, flex);
			const tilt = arm.side * lerp(8, -6, flex);
			arm.dbGroup.setAttribute(
				'transform',
				`translate(${handX.toFixed(1)} ${handY.toFixed(1)}) rotate(${tilt.toFixed(1)}) scale(${widthScale.toFixed(2)} 1)`,
			);
			arm.supArc.setAttribute('opacity', isActiveConcentric && flex > 0.15 && flex < 0.9 ? '0.85' : '0');

			// Activación del bíceps
			const act = clamp(0.16 + flex * 0.78 + (isActiveConcentric ? 0.1 : 0), 0.16, 1);
			arm.bicepOval.setAttribute('rx', lerp(5.2, 7.6, flex).toFixed(2));
			arm.bicepOval.setAttribute('fill-opacity', (0.16 + act * 0.68).toFixed(2));
			arm.bicepOval.setAttribute('stroke-width', (1 + act * 1.1).toFixed(2));
		}

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const flexL = computeSingleArmFlex(t * 2);
				const flexR = computeSingleArmFlex((t - 0.5) * 2);

				const leftActive = phase.id === 'left-concentric' || phase.id === 'left-squeeze';
				const rightActive = phase.id === 'right-concentric' || phase.id === 'right-squeeze';

				updateArm(armL, flexL, leftActive);
				updateArm(armR, flexR, rightActive);

				const peakFlex = Math.max(flexL, flexR);
				const isConc = leftActive || rightActive;
				const activation = clamp(0.18 + peakFlex * 0.72 + (isConc ? 0.1 : 0), 0.18, 1);
				tensionMeter.update(activation, isConc);
			},
		};
	},
};
