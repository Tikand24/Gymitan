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

// Geometría biomecánica (vista lateral, pie líder sobre cajón pliométrico, mancuernas)
const BOX_TOP_Y = 176;
const LEAD_ANKLE: Vec2 = { x: 236, y: BOX_TOP_Y - 6 };
const TRAIL_ANKLE_BOTTOM: Vec2 = { x: 162, y: 214 };
const TRAIL_ANKLE_TOP: Vec2 = { x: 218, y: 164 };

const HIP_BOTTOM: Vec2 = { x: 180, y: 140 };
const HIP_TOP: Vec2 = { x: 234, y: 88 };

const THIGH_LEN = 44;
const SHIN_LEN = 42;
const TORSO_LEN = 38;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'SUBIDA',
		start: 0,
		end: 0.38,
		cue: 'Empuja el cajón con la pierna delantera sin impulsarte desde la pierna trasera del suelo.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'EXTENSIÓN',
		start: 0.38,
		end: 0.52,
		cue: 'Extiende completamente cadera y rodilla sobre el cajón apretando el glúteo con control.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.52,
		end: 0.86,
		cue: 'Desciende despacio flexionando la cadera hacia atrás y frenando la bajada con la pierna líder.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'APOYO',
		start: 0.86,
		end: 1.0,
		cue: 'Toca suavemente el suelo con el pie trasero sin descargar todo el peso ni rebotar.',
		emphasis: 'neutral',
	},
];

/** 0 = pie trasero en el suelo, 1 = erguido sobre el cajón */
function computeDrive(t: number): number {
	if (t < 0.38) return easeInOutCubic(t / 0.38);
	if (t < 0.52) return 1;
	if (t < 0.86) return 1 - easeInOutSine((t - 0.52) / 0.34);
	return 0;
}

export const stepUpsCajonAnimation: ExerciseAnimation = {
	id: 'step-ups-cajon',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.45,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de step-ups o subidas al cajón con mancuernas en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Cajón pliométrico ----------
		const box = svgEl('g', { id: 'plyo-box' });
		box.append(
			svgEl('rect', {
				x: 204,
				y: BOX_TOP_Y,
				width: 82,
				height: FLOOR_Y - BOX_TOP_Y,
				rx: 2,
				fill: '#1b1b1b',
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.2,
			}),
			// Superficie antideslizante superior
			svgEl('line', {
				x1: 207,
				y1: BOX_TOP_Y + 3,
				x2: 283,
				y2: BOX_TOP_Y + 3,
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.4,
			}),
			// Refuerzo diagonal interno del cajón
			svgEl('line', {
				x1: 210,
				y1: FLOOR_Y - 4,
				x2: 280,
				y2: BOX_TOP_Y + 8,
				stroke: 'rgba(255,255,255,0.08)',
				'stroke-width': 1.2,
			}),
			// Etiqueta técnica del cajón
			svgEl('rect', {
				x: 256,
				y: BOX_TOP_Y + 14,
				width: 22,
				height: 11,
				fill: 'rgba(255,255,255,0.05)',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 0.8,
			}),
		);
		const boxLabel = svgEl('text', {
			x: 267,
			y: BOX_TOP_Y + 22,
			'text-anchor': 'middle',
			fill: 'rgba(196,201,172,0.65)',
			'font-family': 'Space Mono, monospace',
			'font-size': 6,
			'font-weight': 700,
		});
		boxLabel.textContent = '50CM';
		box.append(boxLabel);
		svg.append(box);

		// ---------- 2. Guía de trayectoria diagonal de la cadera ----------
		svg.append(
			svgEl('line', {
				x1: HIP_BOTTOM.x,
				y1: HIP_BOTTOM.y,
				x2: HIP_TOP.x,
				y2: HIP_TOP.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: HIP_TOP.x, cy: HIP_TOP.y, r: 2.5, fill: '#abd600', opacity: 0.8 }),
			svgEl('circle', {
				cx: HIP_BOTTOM.x,
				cy: HIP_BOTTOM.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.6,
			}),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-step-ups' });

		// Pierna trasera (profundidad)
		const trailThigh = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: TRAIL_ANKLE_BOTTOM.x,
			y2: TRAIL_ANKLE_BOTTOM.y,
			stroke: '#1d1d1d',
			'stroke-width': 12.5,
			'stroke-linecap': 'round',
		});
		const trailShin = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: TRAIL_ANKLE_BOTTOM.x,
			y2: TRAIL_ANKLE_BOTTOM.y,
			stroke: '#1b1b1b',
			'stroke-width': 10,
			'stroke-linecap': 'round',
		});
		const trailFoot = svgEl('path', {
			d: 'M -6 -2 L 6 -1 L 14 4 L -7 4 Z',
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.3)',
			'stroke-width': 1,
		});

		// Torso y cabeza
		const torso = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: HIP_BOTTOM.x,
			y2: HIP_BOTTOM.y - TORSO_LEN,
			stroke: '#252525',
			'stroke-width': 16.5,
			'stroke-linecap': 'round',
		});
		const torsoBone = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: HIP_BOTTOM.x,
			y2: HIP_BOTTOM.y - TORSO_LEN,
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const head = svgEl('circle', {
			cx: HIP_BOTTOM.x,
			cy: HIP_BOTTOM.y - TORSO_LEN - 15,
			r: 9.5,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Pierna líder (sobre el cajón, 2-bone IK)
		const leadThigh = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: LEAD_ANKLE.x,
			y2: LEAD_ANKLE.y,
			stroke: '#282828',
			'stroke-width': 14.5,
			'stroke-linecap': 'round',
		});
		const leadThighBone = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: LEAD_ANKLE.x,
			y2: LEAD_ANKLE.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const leadShin = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: LEAD_ANKLE.x,
			y2: LEAD_ANKLE.y,
			stroke: '#262626',
			'stroke-width': 11,
			'stroke-linecap': 'round',
		});
		const leadShinBone = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: LEAD_ANKLE.x,
			y2: LEAD_ANKLE.y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Pie líder firme sobre el cajón
		const leadFoot = svgEl('path', {
			d: `M ${LEAD_ANKLE.x - 6} ${LEAD_ANKLE.y - 3} L ${LEAD_ANKLE.x + 7} ${LEAD_ANKLE.y - 1} L ${LEAD_ANKLE.x + 19} ${BOX_TOP_Y - 1} L ${LEAD_ANKLE.x - 7} ${BOX_TOP_Y - 1} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linejoin': 'round',
		});

		// Resaltado muscular: Glúteo mayor
		const gluteGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const gluteShape = svgEl('path', {
			d: 'M -12 -5 C -15 3, -9 12, -1 12 C 4 10, 5 2, 1 -5 C -3 -10, -9 -9, -12 -5 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const gluteFibers = svgEl('path', {
			d: 'M -9 -2 Q -9 5 -3 9 M -5 -3 Q -4 4 0 8',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		gluteGroup.append(gluteShape, gluteFibers);

		// Resaltado muscular: Cuádriceps (muslo líder)
		const quadGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const quadShape = svgEl('path', {
			d: 'M 7 -6 C 16 -9, 29 -8, 38 -3 C 38 1, 28 3, 17 2 C 9 1, 5 -2, 7 -6 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const quadFibers = svgEl('path', {
			d: 'M 10 -4 Q 22 -6 35 -2 M 12 -1 Q 23 -2 33 0',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		quadGroup.append(quadShape, quadFibers);

		// Brazo sosteniendo mancuerna
		const arm = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y - TORSO_LEN,
			x2: HIP_BOTTOM.x,
			y2: HIP_BOTTOM.y,
			stroke: '#2c2c2c',
			'stroke-width': 7,
			'stroke-linecap': 'round',
		});
		const dumbbell = svgEl('g', { id: 'step-up-dumbbell' });
		dumbbell.append(
			svgEl('line', {
				x1: -9,
				y1: 0,
				x2: 9,
				y2: 0,
				stroke: '#a8a8a8',
				'stroke-width': 2.8,
				'stroke-linecap': 'round',
			}),
			svgEl('rect', {
				x: -13,
				y: -6,
				width: 5.5,
				height: 12,
				rx: 1.5,
				fill: '#1c1c1c',
				stroke: accentColor,
				'stroke-opacity': 0.75,
				'stroke-width': 1.2,
			}),
			svgEl('rect', {
				x: 7.5,
				y: -6,
				width: 5.5,
				height: 12,
				rx: 1.5,
				fill: '#1c1c1c',
				stroke: accentColor,
				'stroke-opacity': 0.75,
				'stroke-width': 1.2,
			}),
		);

		// Articulaciones
		const hipJoint = svgEl('circle', {
			cx: HIP_BOTTOM.x,
			cy: HIP_BOTTOM.y,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const leadKneeJoint = svgEl('circle', {
			cx: HIP_BOTTOM.x,
			cy: HIP_BOTTOM.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			trailThigh,
			trailShin,
			trailFoot,
			torso,
			torsoBone,
			head,
			leadThigh,
			leadThighBone,
			gluteGroup,
			quadGroup,
			leadShin,
			leadShinBone,
			leadFoot,
			hipJoint,
			leadKneeJoint,
			arm,
			dumbbell,
		);
		svg.append(athlete);

		// ---------- 4. Vector de fuerza diagonal ----------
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

		// ---------- 5. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · SUBIDA AL CAJÓN · GLÚTEO + CUÁDRICEPS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const drive = computeDrive(t);
				const hip: Vec2 = {
					x: lerp(HIP_BOTTOM.x, HIP_TOP.x, drive),
					y: lerp(HIP_BOTTOM.y, HIP_TOP.y, drive),
				};

				// Inclinación del torso: más inclinado abajo para cargar glúteo, erguido arriba
				const leanRad = lerp(0.32, 0.06, drive);
				const shoulder: Vec2 = {
					x: hip.x + Math.sin(leanRad) * TORSO_LEN,
					y: hip.y - Math.cos(leanRad) * TORSO_LEN,
				};

				// Pierna líder (rodilla hacia delante/derecha: bendDir = -1)
				const { joint: leadKnee } = solve2BoneIK(hip, LEAD_ANKLE, THIGH_LEN, SHIN_LEN, -1);

				// Pierna trasera despega suavemente del suelo hacia arriba al subir
				const trailAnkle: Vec2 = {
					x: lerp(TRAIL_ANKLE_BOTTOM.x, TRAIL_ANKLE_TOP.x, drive),
					y: lerp(TRAIL_ANKLE_BOTTOM.y, TRAIL_ANKLE_TOP.y, drive),
				};
				const { joint: trailKnee } = solve2BoneIK(hip, trailAnkle, THIGH_LEN, SHIN_LEN, -1);

				setAttrs(trailThigh, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: trailKnee.x.toFixed(1),
					y2: trailKnee.y.toFixed(1),
				});
				setAttrs(trailShin, {
					x1: trailKnee.x.toFixed(1),
					y1: trailKnee.y.toFixed(1),
					x2: trailAnkle.x.toFixed(1),
					y2: trailAnkle.y.toFixed(1),
				});
				trailFoot.setAttribute(
					'transform',
					`translate(${trailAnkle.x.toFixed(1)} ${trailAnkle.y.toFixed(1)})`,
				);

				setAttrs(torso, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: shoulder.x.toFixed(1),
					y2: shoulder.y.toFixed(1),
				});
				setAttrs(torsoBone, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: shoulder.x.toFixed(1),
					y2: shoulder.y.toFixed(1),
				});
				setAttrs(head, {
					cx: (shoulder.x + Math.sin(leanRad) * 14).toFixed(1),
					cy: (shoulder.y - Math.cos(leanRad) * 14).toFixed(1),
				});

				setAttrs(leadThigh, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: leadKnee.x.toFixed(1),
					y2: leadKnee.y.toFixed(1),
				});
				setAttrs(leadThighBone, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: leadKnee.x.toFixed(1),
					y2: leadKnee.y.toFixed(1),
				});
				setAttrs(leadShin, {
					x1: leadKnee.x.toFixed(1),
					y1: leadKnee.y.toFixed(1),
					x2: LEAD_ANKLE.x,
					y2: LEAD_ANKLE.y,
				});
				setAttrs(leadShinBone, {
					x1: leadKnee.x.toFixed(1),
					y1: leadKnee.y.toFixed(1),
					x2: LEAD_ANKLE.x,
					y2: LEAD_ANKLE.y,
				});

				setAttrs(hipJoint, { cx: hip.x.toFixed(1), cy: hip.y.toFixed(1) });
				setAttrs(leadKneeJoint, { cx: leadKnee.x.toFixed(1), cy: leadKnee.y.toFixed(1) });

				// Brazo y mancuerna colgando en vertical
				const handX = shoulder.x + 2;
				const handY = shoulder.y + 38;
				setAttrs(arm, {
					x1: shoulder.x.toFixed(1),
					y1: (shoulder.y + 3).toFixed(1),
					x2: handX.toFixed(1),
					y2: handY.toFixed(1),
				});
				dumbbell.setAttribute('transform', `translate(${handX.toFixed(1)} ${(handY + 2).toFixed(1)})`);

				// Resaltado muscular: glúteo y cuádriceps líder
				gluteGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${((leanRad * 180) / Math.PI).toFixed(1)})`,
				);
				const thighDeg = (Math.atan2(leadKnee.y - hip.y, leadKnee.x - hip.x) * 180) / Math.PI;
				quadGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${thighDeg.toFixed(1)})`,
				);

				// Activación muscular (alta durante el empuje y control excéntrico)
				const phaseBoost =
					phase.id === 'concentric' ? 0.24 : phase.id === 'peak' ? 0.16 : phase.id === 'eccentric' ? 0.14 : 0;
				const activation = clamp(0.24 + (1 - Math.abs(drive - 0.55) * 1.1) * 0.56 + phaseBoost, 0.22, 1);
				const fillOp = (0.18 + activation * 0.66).toFixed(2);
				const strokeW = (1.1 + activation * 1.05).toFixed(2);
				const fiberOp = (0.2 + activation * 0.64).toFixed(2);

				gluteShape.setAttribute('fill-opacity', fillOp);
				gluteShape.setAttribute('stroke-width', strokeW);
				gluteFibers.setAttribute('stroke-opacity', fiberOp);
				quadShape.setAttribute('fill-opacity', fillOp);
				quadShape.setAttribute('stroke-width', strokeW);
				quadFibers.setAttribute('stroke-opacity', fiberOp);

				// Vector de fuerza a lo largo de la subida diagonal
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -45 : 135;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hip.x - 32).toFixed(1)} ${(hip.y - 12).toFixed(1)}) rotate(${dirDeg})`,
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
