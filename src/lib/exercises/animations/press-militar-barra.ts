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

// Geometría biomecánica (vista lateral de pie, press militar vertical con barra)
const SHOULDER: Vec2 = { x: 180, y: 98 };
const UPPER_ARM_LEN = 36;
const FOREARM_LEN = 34;

// Recorrido vertical de la barra desde clavículas hasta bloqueo sobre el eje medio
const HAND_BOTTOM: Vec2 = { x: 194, y: 98 };
const HAND_TOP: Vec2 = { x: 182, y: 30 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'EMPUJE VERTICAL',
		start: 0,
		end: 0.4,
		cue: 'Empuja la barra en línea recta hacia arriba activando glúteos y abdomen para evitar arquear la espalda.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'BLOQUEO',
		start: 0.4,
		end: 0.55,
		cue: 'Alínea la barra sobre hombros y mediopié asomando ligeramente la cabeza al frente bajo el eje.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.55,
		end: 0.88,
		cue: 'Desciende la barra con control retrayendo brevemente el mentón hasta la parte superior del pecho.',
		emphasis: 'secondary',
	},
	{
		id: 'rack',
		label: 'POSICIÓN INICIAL',
		start: 0.88,
		end: 1.0,
		cue: 'Mantén los codos ligeramente por delante de la barra y las muñecas firmes antes de volver a empujar.',
		emphasis: 'neutral',
	},
];

/** 0 = barra en pecho superior/clavículas, 1 = bloqueo vertical sobre la cabeza */
function computePress(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.55) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.55) / 0.33);
	return 0;
}

export const pressMilitarBarraAnimation: ExerciseAnimation = {
	id: 'press-militar-barra',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.47,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de press militar de pie con barra en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guía vertical de trayectoria de la barra ----------
		svg.append(
			svgEl('line', {
				x1: HAND_TOP.x,
				y1: HAND_TOP.y,
				x2: HAND_BOTTOM.x,
				y2: HAND_BOTTOM.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: HAND_BOTTOM.x,
				cy: HAND_BOTTOM.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: HAND_TOP.x,
				cy: HAND_TOP.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.78,
			}),
		);

		// ---------- 2. Silueta del atleta de pie ----------
		const athlete = svgEl('g', { id: 'athlete-ohp' });
		athlete.append(
			// Pierna trasera
			svgEl('path', {
				d: 'M 176 152 L 178 184 L 176 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pierna delantera firme
			svgEl('path', {
				d: 'M 182 152 L 185 184 L 183 214',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 182 152 L 185 184 L 183 214',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 175 213 L 190 213 L 204 217 L 204 220 L 174 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 185,
				cy: 184,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
			// Torso erguido con core bloqueado
			svgEl('path', {
				d: [
					'M 168 92',
					'C 180 88, 192 94, 194 109',
					'C 194 126, 191 141, 188 154',
					'C 179 158, 170 156, 168 148',
					'C 167 129, 167 110, 168 92 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Cabeza y cuello (se retraen levemente al pasar la barra y avanzan en el bloqueo)
		const headGroup = svgEl('g', { id: 'ohp-head' });
		headGroup.append(
			svgEl('line', {
				x1: 180,
				y1: 80,
				x2: 180,
				y2: 91,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 181,
				cy: 68,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);
		athlete.append(headGroup);

		// ---------- 3. Resaltado muscular: DELTOIDES ANTERIOR ----------
		const deltGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const deltShape = svgEl('path', {
			d: 'M 178 90 C 188 89, 196 96, 195 106 C 192 114, 184 116, 178 111 C 175 104, 175 95, 178 90 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const deltFibers = svgEl('path', {
			d: 'M 181 94 Q 188 99 191 107 M 185 92 Q 191 97 193 103',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		deltGroup.append(deltShape, deltFibers);

		// ---------- 4. Brazo articulado (2-bone IK) ----------
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			stroke: '#2c2c2c',
			'stroke-width': 10.5,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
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
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			deltGroup,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);

		// ---------- 5. Barra olímpica (vista lateral del disco) ----------
		const barbellPlate = svgEl('g', { id: 'ohp-barbell' });
		barbellPlate.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 16,
				fill: '#1e1e1e',
				'fill-opacity': 0.88,
				stroke: '#abd600',
				'stroke-width': 1.5,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 11,
				fill: 'none',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 3.6,
				fill: '#a8a8a8',
				stroke: '#0e0e0e',
				'stroke-width': 1,
			}),
		);

		svg.append(athlete, barbellPlate);

		// ---------- 6. Vector de fuerza vertical ----------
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
		viewTag.textContent = 'VISTA LATERAL · BARRA DE PIE · DELTOIDES ANTERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const press = computePress(t);

				const hand: Vec2 = {
					x: lerp(HAND_BOTTOM.x, HAND_TOP.x, press),
					y: lerp(HAND_BOTTOM.y, HAND_TOP.y, press),
				};

				// Ligero gesto biomecánico de cabeza: atrás al despejar el rostro, adelante al bloquear
				const headShiftX = -Math.sin(press * Math.PI) * 4.5 + Math.max(0, press - 0.65) * 9;
				headGroup.setAttribute('transform', `translate(${headShiftX.toFixed(2)} 0)`);

				const ik = solve2BoneIK(SHOULDER, hand, UPPER_ARM_LEN, FOREARM_LEN, 1);

				setAttrs(upperArm, { x2: ik.joint.x, y2: ik.joint.y });
				setAttrs(upperArmBone, { x2: ik.joint.x, y2: ik.joint.y });
				setAttrs(forearm, { x1: ik.joint.x, y1: ik.joint.y, x2: ik.end.x, y2: ik.end.y });
				setAttrs(forearmBone, { x1: ik.joint.x, y1: ik.joint.y, x2: ik.end.x, y2: ik.end.y });
				setAttrs(elbowJoint, { cx: ik.joint.x, cy: ik.joint.y });

				barbellPlate.setAttribute(
					'transform',
					`translate(${ik.end.x.toFixed(2)} ${ik.end.y.toFixed(2)})`,
				);

				const peakBoost = phase.id === 'peak' ? 0.14 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.24 + press * 0.64 + peakBoost, 0.24, 1);
				deltShape.setAttribute('fill-opacity', (0.22 + activation * 0.66).toFixed(2));
				deltShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				deltFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					forceArrow.setAttribute(
						'transform',
						`translate(${(ik.end.x + 36).toFixed(1)} ${ik.end.y.toFixed(1)}) rotate(${isConc ? 0 : 180})`,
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
