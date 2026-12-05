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

// Geometría biomecánica (vista frontal 3/4, sentado en colchoneta con torso a ~45° y pies elevados)
const PELVIS: Vec2 = { x: 192, y: 188 };
const UPPER_ARM_LEN = 34;
const FOREARM_LEN = 32;

const PHASES: ExercisePhase[] = [
	{
		id: 'twist-right',
		label: 'GIRO DERECHA',
		start: 0,
		end: 0.3,
		cue: 'Rota la caja torácica y el disco hacia la derecha manteniendo la cadera fija y la columna larga.',
		emphasis: 'primary',
	},
	{
		id: 'twist-left',
		label: 'GIRO IZQUIERDA',
		start: 0.3,
		end: 0.7,
		cue: 'Cruza por el centro con control y gira los hombros hacia la izquierda sin balancear las piernas.',
		emphasis: 'primary',
	},
	{
		id: 'return',
		label: 'RETORNO',
		start: 0.7,
		end: 0.9,
		cue: 'Vuelve al eje central sosteniendo el tronco inclinado a 45° y el abdomen compacto.',
		emphasis: 'secondary',
	},
	{
		id: 'hold',
		label: 'ESTABILIZACIÓN',
		start: 0.9,
		end: 1.0,
		cue: 'Mantén los talones ligeramente elevados y el core activo antes del siguiente ciclo.',
		emphasis: 'neutral',
	},
];

/** -1 = giro completo izquierda, 0 = centro, +1 = giro completo derecha */
function computeTwist(t: number): number {
	if (t < 0.3) return easeInOutCubic(t / 0.3);
	if (t < 0.7) return lerp(1, -1, easeInOutSine((t - 0.3) / 0.4));
	if (t < 0.9) return lerp(-1, 0, easeInOutCubic((t - 0.7) / 0.2));
	return 0;
}

export const girosRusosAnimation: ExerciseAnimation = {
	id: 'giros-rusos',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.28,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de giros rusos con disco en colchoneta',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Colchoneta ----------
		svg.append(
			svgEl('rect', {
				x: 84,
				y: FLOOR_Y - 5,
				width: 216,
				height: 5,
				rx: 1.5,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1,
			}),
		);

		// ---------- 2. Guía de arco de rotación del disco ----------
		svg.append(
			svgEl('path', {
				d: 'M 128 164 Q 192 146 256 164',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.38,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: 128, cy: 164, r: 2.5, fill: '#abd600', opacity: 0.75 }),
			svgEl('circle', { cx: 256, cy: 164, r: 2.5, fill: '#abd600', opacity: 0.75 }),
			svgEl('circle', { cx: 192, cy: 155, r: 2.2, fill: accentColor, opacity: 0.5 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-russian-twist' });

		// Torso inclinado atrás ~45° (escorzo en vista frontal 3/4)
		const torsoPath = svgEl('path', {
			d: 'M 171 184 C 166 162, 165 138, 169 120 C 180 113, 204 113, 215 120 C 219 138, 218 162, 213 184 C 204 192, 180 192, 171 184 Z',
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Línea de eje espinal (referencia de postura neutra)
		const spineAxis = svgEl('line', {
			x1: PELVIS.x,
			y1: PELVIS.y - 6,
			x2: PELVIS.x,
			y2: 118,
			stroke: 'rgba(229,226,225,0.24)',
			'stroke-width': 1.1,
			'stroke-dasharray': '3 3',
		});

		// Cuello y cabeza
		const neck = svgEl('line', {
			x1: PELVIS.x,
			y1: 115,
			x2: PELVIS.x,
			y2: 105,
			stroke: '#2a2a2a',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const head = svgEl('circle', {
			cx: PELVIS.x,
			cy: 93,
			r: 12.5,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// ---------- 4. Resaltado muscular: Oblicuos izquierdo y derecho ----------
		const leftObliqueGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const leftObliqueShape = svgEl('path', {
			d: 'M 169 136 C 176 138, 182 152, 183 176 C 176 178, 170 174, 168 164 C 167 152, 167 143, 169 136 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const leftObliqueFibers = svgEl('path', {
			d: 'M 171 144 L 180 154 M 170 153 L 181 163 M 171 162 L 180 171',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		leftObliqueGroup.append(leftObliqueShape, leftObliqueFibers);

		const rightObliqueGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const rightObliqueShape = svgEl('path', {
			d: 'M 215 136 C 208 138, 202 152, 201 176 C 208 178, 214 174, 216 164 C 217 152, 217 143, 215 136 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const rightObliqueFibers = svgEl('path', {
			d: 'M 213 144 L 204 154 M 214 153 L 203 163 M 213 162 L 204 171',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		rightObliqueGroup.append(rightObliqueShape, rightObliqueFibers);

		// Piernas flexionadas con talones elevados en equilibrio
		const leftLeg = svgEl('path', {
			d: 'M 180 188 L 166 164 L 174 203',
			fill: 'none',
			stroke: '#272727',
			'stroke-width': 12.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const leftLegBone = svgEl('path', {
			d: 'M 180 188 L 166 164 L 174 203',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.34)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const rightLeg = svgEl('path', {
			d: 'M 204 188 L 218 164 L 210 203',
			fill: 'none',
			stroke: '#272727',
			'stroke-width': 12.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const rightLegBone = svgEl('path', {
			d: 'M 204 188 L 218 164 L 210 203',
			fill: 'none',
			stroke: 'rgba(229,226,225,0.34)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const feetGroup = svgEl('g');
		feetGroup.append(
			svgEl('ellipse', {
				cx: 174,
				cy: 206,
				rx: 7,
				ry: 4,
				fill: '#2c2c2c',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
			svgEl('ellipse', {
				cx: 210,
				cy: 206,
				rx: 7,
				ry: 4,
				fill: '#2c2c2c',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
			}),
		);

		// Brazos articulados sosteniendo el disco
		const leftUpperArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 9.5,
			'stroke-linecap': 'round',
		});
		const leftUpperBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const leftForearm = svgEl('line', {
			stroke: '#292929',
			'stroke-width': 8,
			'stroke-linecap': 'round',
		});
		const leftForearmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.46)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});

		const rightUpperArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 9.5,
			'stroke-linecap': 'round',
		});
		const rightUpperBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const rightForearm = svgEl('line', {
			stroke: '#292929',
			'stroke-width': 8,
			'stroke-linecap': 'round',
		});
		const rightForearmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.46)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});

		const leftShoulderJoint = svgEl('circle', {
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.1,
		});
		const rightShoulderJoint = svgEl('circle', {
			r: 2.9,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.1,
		});
		const leftElbowJoint = svgEl('circle', {
			r: 2.6,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.1,
		});
		const rightElbowJoint = svgEl('circle', {
			r: 2.6,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.1,
		});

		athlete.append(
			torsoPath,
			spineAxis,
			leftObliqueGroup,
			rightObliqueGroup,
			neck,
			head,
			leftLeg,
			leftLegBone,
			rightLeg,
			rightLegBone,
			feetGroup,
			leftUpperArm,
			leftUpperBone,
			leftForearm,
			leftForearmBone,
			rightUpperArm,
			rightUpperBone,
			rightForearm,
			rightForearmBone,
			leftShoulderJoint,
			rightShoulderJoint,
			leftElbowJoint,
			rightElbowJoint,
		);
		svg.append(athlete);

		// ---------- 5. Disco de peso ----------
		const plateGroup = svgEl('g', { id: 'russian-twist-plate' });
		plateGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 16.5,
				fill: 'rgba(20,20,20,0.92)',
				stroke: 'rgba(229,226,225,0.7)',
				'stroke-width': 1.8,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 11,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.65,
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 3.4,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1,
			}),
		);
		const plateText = svgEl('text', {
			x: 0,
			y: -11.5,
			'text-anchor': 'middle',
			fill: 'rgba(229,226,225,0.65)',
			'font-family': 'Space Mono, monospace',
			'font-size': 4.4,
			'font-weight': 700,
		});
		plateText.textContent = '10KG';
		plateGroup.append(plateText);
		svg.append(plateGroup);

		// ---------- 6. Vector de fuerza rotacional ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -11 0 L 11 0 M 5 -4.5 L 11 0 L 5 4.5',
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
		viewTag.textContent = 'VISTA FRONTAL 3/4 · ROTACIÓN DE TRONCO · GIROS RUSOS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const twist = computeTwist(t); // -1 (izq) .. +1 (der)
				const absTwist = Math.abs(twist);

				// Rotación sutil de la línea de hombros y cabeza en vista frontal 3/4
				const shoulderSpan = lerp(24, 15, absTwist);
				const shoulderCenterX = PELVIS.x + twist * 7;
				const leftShoulder: Vec2 = {
					x: shoulderCenterX - shoulderSpan,
					y: 124 - twist * 2.5,
				};
				const rightShoulder: Vec2 = {
					x: shoulderCenterX + shoulderSpan,
					y: 124 + twist * 2.5,
				};

				setAttrs(head, { cx: PELVIS.x + twist * 5 });
				setAttrs(neck, { x1: PELVIS.x + twist * 4, x2: PELVIS.x + twist * 5 });
				setAttrs(spineAxis, { x2: PELVIS.x + twist * 6 });

				// Posición del disco en arco de lado a lado
				const platePos: Vec2 = {
					x: PELVIS.x + twist * 64,
					y: 155 + absTwist * 10,
				};
				const leftHand: Vec2 = { x: platePos.x - 13, y: platePos.y };
				const rightHand: Vec2 = { x: platePos.x + 13, y: platePos.y };

				const leftIK = solve2BoneIK(leftShoulder, leftHand, UPPER_ARM_LEN, FOREARM_LEN, 1);
				const rightIK = solve2BoneIK(rightShoulder, rightHand, UPPER_ARM_LEN, FOREARM_LEN, -1);

				setAttrs(leftUpperArm, {
					x1: leftShoulder.x,
					y1: leftShoulder.y,
					x2: leftIK.joint.x,
					y2: leftIK.joint.y,
				});
				setAttrs(leftUpperBone, {
					x1: leftShoulder.x,
					y1: leftShoulder.y,
					x2: leftIK.joint.x,
					y2: leftIK.joint.y,
				});
				setAttrs(leftForearm, {
					x1: leftIK.joint.x,
					y1: leftIK.joint.y,
					x2: leftIK.end.x,
					y2: leftIK.end.y,
				});
				setAttrs(leftForearmBone, {
					x1: leftIK.joint.x,
					y1: leftIK.joint.y,
					x2: leftIK.end.x,
					y2: leftIK.end.y,
				});

				setAttrs(rightUpperArm, {
					x1: rightShoulder.x,
					y1: rightShoulder.y,
					x2: rightIK.joint.x,
					y2: rightIK.joint.y,
				});
				setAttrs(rightUpperBone, {
					x1: rightShoulder.x,
					y1: rightShoulder.y,
					x2: rightIK.joint.x,
					y2: rightIK.joint.y,
				});
				setAttrs(rightForearm, {
					x1: rightIK.joint.x,
					y1: rightIK.joint.y,
					x2: rightIK.end.x,
					y2: rightIK.end.y,
				});
				setAttrs(rightForearmBone, {
					x1: rightIK.joint.x,
					y1: rightIK.joint.y,
					x2: rightIK.end.x,
					y2: rightIK.end.y,
				});

				setAttrs(leftShoulderJoint, { cx: leftShoulder.x, cy: leftShoulder.y });
				setAttrs(rightShoulderJoint, { cx: rightShoulder.x, cy: rightShoulder.y });
				setAttrs(leftElbowJoint, { cx: leftIK.joint.x, cy: leftIK.joint.y });
				setAttrs(rightElbowJoint, { cx: rightIK.joint.x, cy: rightIK.joint.y });

				const plateSkewX = lerp(1, 0.78, absTwist);
				plateGroup.setAttribute(
					'transform',
					`translate(${platePos.x.toFixed(1)} ${platePos.y.toFixed(1)}) scale(${plateSkewX.toFixed(2)} 1)`,
				);

				// Activación alternante de oblicuos (al girar a la derecha se ilumina más el lado derecho/oblicuo interno + externo contralateral)
				const rightAct = clamp(0.24 + Math.max(0, twist) * 0.72 + absTwist * 0.12, 0.24, 1);
				const leftAct = clamp(0.24 + Math.max(0, -twist) * 0.72 + absTwist * 0.12, 0.24, 1);

				rightObliqueShape.setAttribute('fill-opacity', (0.16 + rightAct * 0.72).toFixed(2));
				rightObliqueShape.setAttribute('stroke-width', (1.0 + rightAct * 1.1).toFixed(2));
				rightObliqueFibers.setAttribute('stroke-opacity', (0.2 + rightAct * 0.65).toFixed(2));

				leftObliqueShape.setAttribute('fill-opacity', (0.16 + leftAct * 0.72).toFixed(2));
				leftObliqueShape.setAttribute('stroke-width', (1.0 + leftAct * 1.1).toFixed(2));
				leftObliqueFibers.setAttribute('stroke-opacity', (0.2 + leftAct * 0.65).toFixed(2));

				// Vector de dirección de giro
				if (phase.id === 'twist-right' || phase.id === 'twist-left' || phase.id === 'return') {
					const goingRight = phase.id === 'twist-right' || phase.id === 'return';
					const isPrimary = phase.id === 'twist-right' || phase.id === 'twist-left';
					const color = isPrimary ? '#abd600' : accentColor;
					const dirDeg = goingRight ? 0 : 180;
					forceArrow.setAttribute(
						'transform',
						`translate(${platePos.x.toFixed(1)} ${(platePos.y - 26).toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isPrimary ? '0.92' : '0.78');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				const totalActivation = clamp(0.32 + absTwist * 0.66, 0.32, 1);
				tensionMeter.update(
					totalActivation,
					phase.id === 'twist-right' || phase.id === 'twist-left',
				);
			},
		};
	},
};
