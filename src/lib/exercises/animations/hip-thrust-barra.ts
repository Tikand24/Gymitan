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

// Geometría biomecánica (vista lateral, escápulas sobre banco, barra sobre pelvis)
const PIVOT: Vec2 = { x: 132, y: 150 };
const ANKLE: Vec2 = { x: 256, y: 214 };
const TORSO_LEN = 66;
const THIGH_LEN = 62;
const SHIN_LEN = 58;

// Ángulo del torso respecto a la horizontal (rad): 0° = alineación horizontal en cima
const TORSO_ANGLE_BOTTOM = 0.72; // ~41° abajo
const TORSO_ANGLE_PEAK = 0.0; // 0° horizontal

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'EMPUJE',
		start: 0,
		end: 0.38,
		cue: 'Empuja desde los talones elevando la cadera hasta alinear hombros, pelvis y rodillas.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'EXTENSIÓN',
		start: 0.38,
		end: 0.54,
		cue: 'Aprieta los glúteos 1 segundo en la cima con retroversión pélvica y tibias verticales a 90°.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.54,
		end: 0.86,
		cue: 'Desciende la cadera con control manteniendo el mentón recogido y el torso en bloque.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'BASE',
		start: 0.86,
		end: 1.0,
		cue: 'Pausa breve abajo sin perder tensión ni arquear la zona lumbar antes del siguiente empuje.',
		emphasis: 'neutral',
	},
];

/** 0 = cadera abajo, 1 = extensión completa horizontal */
function computeThrust(t: number): number {
	if (t < 0.38) return easeInOutCubic(t / 0.38);
	if (t < 0.54) return 1;
	if (t < 0.86) return 1 - easeInOutSine((t - 0.54) / 0.32);
	return 0;
}

export const hipThrustBarraAnimation: ExerciseAnimation = {
	id: 'hip-thrust-barra',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.46,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de hip thrust con barra en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco plano de apoyo ----------
		const bench = svgEl('g', { id: 'hip-thrust-bench' });
		bench.append(
			// Patas del banco
			svgEl('rect', {
				x: 72,
				y: 162,
				width: 9,
				height: FLOOR_Y - 162,
				fill: '#1f1f1f',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 118,
				y: 162,
				width: 9,
				height: FLOOR_Y - 162,
				fill: '#1f1f1f',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Travesaño inferior
			svgEl('rect', {
				x: 72,
				y: 204,
				width: 55,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
			}),
			// Cojín superior del banco
			svgEl('rect', {
				x: 62,
				y: 150,
				width: 74,
				height: 14,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.28)',
				'stroke-width': 1.2,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guía de trayectoria de la cadera ----------
		const hipBottomX = PIVOT.x + Math.cos(TORSO_ANGLE_BOTTOM) * TORSO_LEN;
		const hipBottomY = PIVOT.y + Math.sin(TORSO_ANGLE_BOTTOM) * TORSO_LEN;
		const hipPeakX = PIVOT.x + TORSO_LEN;
		const hipPeakY = PIVOT.y;

		svg.append(
			svgEl('path', {
				d: `M ${hipBottomX.toFixed(1)} ${hipBottomY.toFixed(1)} A ${TORSO_LEN} ${TORSO_LEN} 0 0 0 ${hipPeakX.toFixed(1)} ${hipPeakY.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			// Línea horizontal de alineación en cima
			svgEl('line', {
				x1: PIVOT.x,
				y1: hipPeakY,
				x2: 266,
				y2: hipPeakY,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
			svgEl('circle', { cx: hipPeakX, cy: hipPeakY, r: 2.5, fill: '#abd600', opacity: 0.8 }),
			svgEl('circle', {
				cx: hipBottomX.toFixed(1),
				cy: hipBottomY.toFixed(1),
				r: 2.3,
				fill: accentColor,
				opacity: 0.6,
			}),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-hip-thrust' });

		// Pierna trasera (profundidad)
		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Torso (escápulas -> cadera)
		const torso = svgEl('line', {
			x1: PIVOT.x,
			y1: PIVOT.y,
			x2: hipPeakX,
			y2: hipPeakY,
			stroke: '#262626',
			'stroke-width': 19,
			'stroke-linecap': 'round',
		});
		const torsoBone = svgEl('line', {
			x1: PIVOT.x,
			y1: PIVOT.y,
			x2: hipPeakX,
			y2: hipPeakY,
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Cabeza (mentón recogido mirando al frente)
		const head = svgEl('circle', {
			cx: PIVOT.x - 20,
			cy: PIVOT.y - 12,
			r: 11.5,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Muslo y tibia delanteros
		const thigh = svgEl('line', {
			x1: hipPeakX,
			y1: hipPeakY,
			x2: hipPeakX,
			y2: hipPeakY,
			stroke: '#282828',
			'stroke-width': 16,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: hipPeakX,
			y1: hipPeakY,
			x2: hipPeakX,
			y2: hipPeakY,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const shin = svgEl('line', {
			x1: hipPeakX,
			y1: hipPeakY,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: '#252525',
			'stroke-width': 11.5,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: hipPeakX,
			y1: hipPeakY,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		// Pie plantado firme en el suelo
		const foot = svgEl('path', {
			d: `M ${ANKLE.x - 7} ${ANKLE.y - 4} L ${ANKLE.x + 8} ${ANKLE.y - 1} L ${ANKLE.x + 22} ${FLOOR_Y - 1} L ${ANKLE.x - 8} ${FLOOR_Y - 1} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linejoin': 'round',
		});

		// Resaltado muscular: Glúteo mayor (inferior-posterior en la cadera)
		const gluteGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const gluteShape = svgEl('path', {
			d: 'M -14 2 C -12 14, 4 17, 16 11 C 21 7, 18 -1, 10 -3 C 0 -5, -12 -4, -14 2 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const gluteFibers = svgEl('path', {
			d: 'M -9 5 Q 2 11 13 7 M -7 1 Q 3 6 12 3',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		gluteGroup.append(gluteShape, gluteFibers);

		// Brazo sujetando la barra sobre la pelvis
		const arm = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#2c2c2c',
			'stroke-width': 7.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Articulaciones
		const shoulderJoint = svgEl('circle', {
			cx: PIVOT.x,
			cy: PIVOT.y,
			r: 2.9,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.55)',
			'stroke-width': 1.1,
		});
		const hipJoint = svgEl('circle', {
			cx: hipPeakX,
			cy: hipPeakY,
			r: 3.4,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const kneeJoint = svgEl('circle', {
			cx: hipPeakX,
			cy: hipPeakY,
			r: 3.1,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			backLeg,
			torso,
			torsoBone,
			head,
			thigh,
			thighBone,
			shin,
			shinBone,
			foot,
			gluteGroup,
			arm,
			shoulderJoint,
			hipJoint,
			kneeJoint,
		);
		svg.append(athlete);

		// ---------- 4. Barra acolchada con disco olímpico sobre la pelvis ----------
		const barbellGroup = svgEl('g', { id: 'hip-thrust-barbell' });
		barbellGroup.append(
			// Almohadilla protectora sobre la cadera
			svgEl('rect', {
				x: -10,
				y: -7,
				width: 20,
				height: 11,
				rx: 5,
				fill: '#1b1b1b',
				stroke: accentColor,
				'stroke-opacity': 0.75,
				'stroke-width': 1.2,
			}),
			// Disco olímpico 20KG (vista lateral)
			svgEl('circle', {
				cx: 0,
				cy: -2,
				r: 22,
				fill: 'rgba(18,18,18,0.88)',
				stroke: 'rgba(229,226,225,0.7)',
				'stroke-width': 2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: -2,
				r: 14,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: -2,
				r: 4,
				fill: '#e5e2e1',
			}),
		);
		svg.append(barbellGroup);

		// ---------- 5. Vector de fuerza vertical en la cadera ----------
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
		viewTag.textContent = 'VISTA LATERAL · EXTENSIÓN DE CADERA · GLÚTEO MAYOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const thrust = computeThrust(t);
				const torsoAngle = lerp(TORSO_ANGLE_BOTTOM, TORSO_ANGLE_PEAK, thrust);

				const hip: Vec2 = {
					x: PIVOT.x + Math.cos(torsoAngle) * TORSO_LEN,
					y: PIVOT.y + Math.sin(torsoAngle) * TORSO_LEN,
				};

				// 2-bone IK para pierna (rodilla hacia arriba-derecha: bendDir = -1)
				const { joint: knee } = solve2BoneIK(hip, ANKLE, THIGH_LEN, SHIN_LEN, -1);

				setAttrs(torso, { x2: hip.x.toFixed(1), y2: hip.y.toFixed(1) });
				setAttrs(torsoBone, { x2: hip.x.toFixed(1), y2: hip.y.toFixed(1) });

				// Cabeza pivota con el tronco pero mantiene mirada al frente
				const headX = PIVOT.x - Math.cos(torsoAngle) * 20 + 3;
				const headY = PIVOT.y - Math.sin(torsoAngle) * 20 - 11;
				setAttrs(head, { cx: headX.toFixed(1), cy: headY.toFixed(1) });

				setAttrs(thigh, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: knee.x.toFixed(1),
					y2: knee.y.toFixed(1),
				});
				setAttrs(thighBone, {
					x1: hip.x.toFixed(1),
					y1: hip.y.toFixed(1),
					x2: knee.x.toFixed(1),
					y2: knee.y.toFixed(1),
				});
				setAttrs(shin, {
					x1: knee.x.toFixed(1),
					y1: knee.y.toFixed(1),
					x2: ANKLE.x,
					y2: ANKLE.y,
				});
				setAttrs(shinBone, {
					x1: knee.x.toFixed(1),
					y1: knee.y.toFixed(1),
					x2: ANKLE.x,
					y2: ANKLE.y,
				});

				backLeg.setAttribute(
					'd',
					`M ${(hip.x - 4).toFixed(1)} ${(hip.y - 4).toFixed(1)} L ${(knee.x - 6).toFixed(1)} ${(knee.y - 3).toFixed(1)} L ${ANKLE.x - 6} ${ANKLE.y - 2}`,
				);

				setAttrs(hipJoint, { cx: hip.x.toFixed(1), cy: hip.y.toFixed(1) });
				setAttrs(kneeJoint, { cx: knee.x.toFixed(1), cy: knee.y.toFixed(1) });

				// Brazo desde hombro hasta la barra sobre la pelvis
				const barX = hip.x + 2;
				const barY = hip.y - 10;
				const elbowX = (PIVOT.x + barX) * 0.5;
				const elbowY = (PIVOT.y + barY) * 0.5 - 10;
				arm.setAttribute(
					'd',
					`M ${PIVOT.x + 4} ${PIVOT.y - 2} L ${elbowX.toFixed(1)} ${elbowY.toFixed(1)} L ${barX.toFixed(1)} ${barY.toFixed(1)}`,
				);

				// Posicionar barra acolchada
				barbellGroup.setAttribute('transform', `translate(${barX.toFixed(1)} ${barY.toFixed(1)})`);

				// Orientar resaltado de glúteo mayor con la cadera
				const torsoDeg = (torsoAngle * 180) / Math.PI;
				gluteGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${(torsoDeg * 0.65).toFixed(1)})`,
				);

				// Activación muscular (pico máximo en extensión horizontal)
				const peakBoost = phase.id === 'peak' ? 0.22 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.18 + thrust * 0.72 + peakBoost, 0.18, 1);
				gluteShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				gluteShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				gluteFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vector de fuerza vertical sobre la barra
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${barX.toFixed(1)} ${(barY - 36).toFixed(1)}) rotate(${dirDeg})`,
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
