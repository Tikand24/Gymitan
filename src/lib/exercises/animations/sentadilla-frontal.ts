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

// Geometría biomecánica (vista lateral, sentadilla frontal con barra en rack anterior)
const ANKLE: Vec2 = { x: 194, y: 213 };
const SHIN_LEN = 46;
const THIGH_LEN = 48;
const TORSO_LEN = 58;

// Mayor dorsiflexión de tobillo y torso mucho más vertical que en sentadilla trasera
const SHIN_DEG_TOP = 4;
const SHIN_DEG_BOTTOM = 40;
const THIGH_DEG_TOP = -6;
const THIGH_DEG_BOTTOM = -108;
const TORSO_DEG_TOP = 4;
const TORSO_DEG_BOTTOM = 18;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0,
		end: 0.44,
		cue: 'Desciende verticalmente manteniendo los codos altos y la barra apoyada sobre los deltoides anteriores.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'FONDO',
		start: 0.44,
		end: 0.56,
		cue: 'Alcanza máxima profundidad con el torso erguido, core en tensión y rodillas proyectadas hacia adelante.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'SUBIDA',
		start: 0.56,
		end: 0.88,
		cue: 'Dirige los codos hacia arriba y extiende las rodillas con potencia mediante los cuádriceps.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.88,
		end: 1.0,
		cue: 'Estabiliza arriba con el pecho alto y la zona media bloqueada antes de bajar de nuevo.',
		emphasis: 'neutral',
	},
];

/** 0 = erguido arriba, 1 = sentadilla profunda abajo */
function computeDepth(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.56) / 0.32);
	return 0;
}

function pointFromVertical(origin: Vec2, len: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.sin(rad) * len,
		y: origin.y - Math.cos(rad) * len,
	};
}

function computePose(depth: number): {
	knee: Vec2;
	hip: Vec2;
	shoulder: Vec2;
	bar: Vec2;
	elbow: Vec2;
	torsoDeg: number;
} {
	const shinDeg = lerp(SHIN_DEG_TOP, SHIN_DEG_BOTTOM, depth);
	const thighDeg = lerp(THIGH_DEG_TOP, THIGH_DEG_BOTTOM, depth);
	const torsoDeg = lerp(TORSO_DEG_TOP, TORSO_DEG_BOTTOM, depth);

	const knee = pointFromVertical(ANKLE, SHIN_LEN, shinDeg);
	const hip = pointFromVertical(knee, THIGH_LEN, thighDeg);
	const shoulder = pointFromVertical(hip, TORSO_LEN, torsoDeg);

	// Barra en rack frontal sobre deltoides anteriores, con codos altos apuntando adelante
	const bar: Vec2 = {
		x: shoulder.x + 11,
		y: shoulder.y - 2,
	};
	const elbow: Vec2 = {
		x: shoulder.x + 30,
		y: shoulder.y - 3 + depth * 2,
	};

	return { knee, hip, shoulder, bar, elbow, torsoDeg };
}

export const sentadillaFrontalAnimation: ExerciseAnimation = {
	id: 'sentadilla-frontal',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.5,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de sentadilla frontal con barra en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías técnicas (vertical de barra + línea de profundidad) ----------
		const poseTop = computePose(0);
		const poseBottom = computePose(1);
		const barGuideX = (poseTop.bar.x + poseBottom.bar.x) / 2;

		svg.append(
			svgEl('line', {
				x1: barGuideX,
				y1: poseTop.bar.y,
				x2: barGuideX,
				y2: poseBottom.bar.y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: barGuideX,
				cy: poseTop.bar.y,
				r: 2.3,
				fill: accentColor,
				opacity: 0.55,
			}),
			svgEl('circle', {
				cx: barGuideX,
				cy: poseBottom.bar.y,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.78,
			}),
			svgEl('line', {
				x1: 138,
				y1: poseBottom.knee.y,
				x2: 248,
				y2: poseBottom.knee.y,
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
		);

		// ---------- 2. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-front-squat' });

		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		const shin = svgEl('line', {
			x1: poseTop.knee.x,
			y1: poseTop.knee.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: '#252525',
			'stroke-width': 12,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: poseTop.knee.x,
			y1: poseTop.knee.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const thigh = svgEl('line', {
			x1: poseTop.hip.x,
			y1: poseTop.hip.y,
			x2: poseTop.knee.x,
			y2: poseTop.knee.y,
			stroke: '#282828',
			'stroke-width': 16.5,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: poseTop.hip.x,
			y1: poseTop.hip.y,
			x2: poseTop.knee.x,
			y2: poseTop.knee.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		const foot = svgEl('path', {
			d: `M ${ANKLE.x - 8} ${ANKLE.y} L ${ANKLE.x + 8} ${ANKLE.y} L ${ANKLE.x + 24} ${FLOOR_Y - 3} L ${ANKLE.x + 24} ${FLOOR_Y} L ${ANKLE.x - 9} ${FLOOR_Y} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.1,
		});

		// ---------- 3. Resaltado muscular: Cuádriceps (primario) + Core (estabilizador) ----------
		const quadGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const quadShape = svgEl('path', {
			d: `M 6 -5 C 16 -12, 32 -11, ${THIGH_LEN - 5} -6 C ${THIGH_LEN - 6} -1, 30 0, 16 0 C 9 0, 5 -2, 6 -5 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const quadFibers = svgEl('path', {
			d: `M 10 -5 Q 24 -9 ${THIGH_LEN - 8} -5 M 13 -3 Q 24 -5 ${THIGH_LEN - 9} -3`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		quadGroup.append(quadShape, quadFibers);

		// Torso vertical con resaltado de core en la pared abdominal anterior
		const torsoGroup = svgEl('g', { id: 'front-squat-torso' });
		const coreShape = svgEl('path', {
			d: 'M 3 -4 C 9 -10, 10 -24, 9 -36 C 5 -38, 2 -34, 2 -22 C 2 -12, 1 -6, 3 -4 Z',
			fill: accentColor,
			'fill-opacity': 0.25,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});

		torsoGroup.append(
			svgEl('path', {
				d: 'M -10 4 C -11 -16, -9 -40, -7 -58 C -1 -64, 10 -62, 11 -52 C 11 -34, 10 -12, 9 4 C 5 10, -7 10, -10 4 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('line', {
				x1: -4,
				y1: -4,
				x2: -3,
				y2: -54,
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			coreShape,
			svgEl('line', {
				x1: 1,
				y1: -60,
				x2: 2,
				y2: -69,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 3,
				cy: -80,
				r: 11,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Brazo en rack frontal (hombro -> codo alto adelante -> muñeca en barra)
		const frontRackArm = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#2c2c2c',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const frontRackBone = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		const hipJoint = svgEl('circle', {
			cx: poseTop.hip.x,
			cy: poseTop.hip.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const kneeJoint = svgEl('circle', {
			cx: poseTop.knee.x,
			cy: poseTop.knee.y,
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const shoulderJoint = svgEl('circle', {
			cx: poseTop.shoulder.x,
			cy: poseTop.shoulder.y,
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			cx: poseTop.elbow.x,
			cy: poseTop.elbow.y,
			r: 2.5,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.1,
		});

		athlete.append(
			backLeg,
			shin,
			shinBone,
			thigh,
			thighBone,
			foot,
			quadGroup,
			torsoGroup,
			frontRackArm,
			frontRackBone,
			hipJoint,
			kneeJoint,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 4. Barra olímpica en rack frontal ----------
		const barbellGroup = svgEl('g', { id: 'front-squat-barbell' });
		barbellGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 18,
				fill: 'rgba(20,20,20,0.88)',
				stroke: 'rgba(229,226,225,0.65)',
				'stroke-width': 2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 12,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 3.8,
				fill: '#e5e2e1',
				stroke: '#0e0e0e',
				'stroke-width': 1.2,
			}),
		);
		const plateText = svgEl('text', {
			x: 0,
			y: -12.8,
			'text-anchor': 'middle',
			fill: 'rgba(229,226,225,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 4.4,
			'font-weight': 700,
		});
		plateText.textContent = '15KG';
		barbellGroup.append(plateText);
		svg.append(barbellGroup);

		// ---------- 5. Vector de fuerza vertical ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -10 0 L 10 0 M 4 -4.5 L 10 0 L 4 4.5',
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
		viewTag.textContent = 'VISTA LATERAL · RACK FRONTAL · CUÁDRICEPS Y CORE';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t);
				const { knee, hip, shoulder, bar, elbow, torsoDeg } = computePose(depth);

				setAttrs(shin, { x1: knee.x, y1: knee.y });
				setAttrs(shinBone, { x1: knee.x, y1: knee.y });
				setAttrs(thigh, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(thighBone, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				backLeg.setAttribute(
					'd',
					`M ${(hip.x - 5).toFixed(1)} ${(hip.y + 1).toFixed(1)} L ${(knee.x - 5).toFixed(1)} ${(knee.y + 1).toFixed(1)} L ${ANKLE.x - 5} ${ANKLE.y}`,
				);

				torsoGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${torsoDeg.toFixed(1)})`,
				);

				const armPath = `M ${shoulder.x.toFixed(1)} ${shoulder.y.toFixed(1)} L ${elbow.x.toFixed(1)} ${elbow.y.toFixed(1)} L ${bar.x.toFixed(1)} ${bar.y.toFixed(1)}`;
				frontRackArm.setAttribute('d', armPath);
				frontRackBone.setAttribute('d', armPath);

				barbellGroup.setAttribute(
					'transform',
					`translate(${bar.x.toFixed(1)} ${bar.y.toFixed(1)})`,
				);

				// Orientar resaltado de cuádriceps sobre la cara anterior del muslo
				const thighAngleDeg = (Math.atan2(knee.y - hip.y, knee.x - hip.x) * 180) / Math.PI;
				quadGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${thighAngleDeg.toFixed(1)})`,
				);

				// Activación muscular (cuádriceps + estabilidad del core)
				const phaseBoost = phase.id === 'bottom' ? 0.18 : phase.id === 'concentric' ? 0.16 : 0;
				const activation = clamp(0.18 + depth * 0.7 + phaseBoost, 0.18, 1);
				quadShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				quadShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				quadFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));
				coreShape.setAttribute('fill-opacity', (0.14 + activation * 0.44).toFixed(2));

				// Vector de fuerza vertical
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${(bar.x + 34).toFixed(1)} ${bar.y.toFixed(1)}) rotate(${dirDeg})`,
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
