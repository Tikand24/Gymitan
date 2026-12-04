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

// Geometría biomecánica (vista frontal, estación de doble polea alta a baja)
const CX = 192;
const PULLEY_L: Vec2 = { x: 64, y: 44 };
const PULLEY_R: Vec2 = { x: 320, y: 44 };

const SHOULDER_L: Vec2 = { x: 162, y: 98 };
const SHOULDER_R: Vec2 = { x: 222, y: 98 };
const UPPER_ARM_LEN = 36;
const FOREARM_LEN = 35;

// Arco de aducción bilateral (u=0 apertura alta -> u=1 cruce suave frente a la línea media)
const HAND_L_OPEN: Vec2 = { x: 100, y: 94 };
const HAND_L_CTRL: Vec2 = { x: 122, y: 148 };
const HAND_L_CLOSE: Vec2 = { x: 197, y: 146 };

const HAND_R_OPEN: Vec2 = { x: 284, y: 94 };
const HAND_R_CTRL: Vec2 = { x: 262, y: 148 };
const HAND_R_CLOSE: Vec2 = { x: 187, y: 146 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ADUCCIÓN',
		start: 0,
		end: 0.44,
		cue: 'Lleva los manerales hacia abajo y al centro manteniendo los codos levemente flexionados.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.44,
		end: 0.6,
		cue: 'Cruza ligeramente las manos frente a la cadera y aprieta el pectoral durante un instante.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.6,
		end: 0.92,
		cue: 'Regresa en arco controlado resistiendo la tracción de los cables hasta estirar el pecho.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'APERTURA',
		start: 0.92,
		end: 1.0,
		cue: 'Estiramiento controlado sin llevar los hombros por detrás de la línea articular.',
		emphasis: 'neutral',
	},
];

function evalQuad(p0: Vec2, p1: Vec2, p2: Vec2, u: number): Vec2 {
	const t = clamp(u, 0, 1);
	const inv = 1 - t;
	return {
		x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
		y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
	};
}

/** Calcula la aducción (0 = brazos abiertos, 1 = cruce en línea media) */
function computeAdduction(t: number): number {
	if (t < 0.44) return easeInOutCubic(t / 0.44);
	if (t < 0.6) return 1;
	if (t < 0.92) return 1 - easeInOutSine((t - 0.6) / 0.32);
	return 0;
}

export const crucesPoleasAnimation: ExerciseAnimation = {
	id: 'cruces-poleas',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.52,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de cruces de poleas en vista frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estación de doble polea ----------
		const station = svgEl('g', { id: 'cable-station' });
		station.append(
			// Travesaño superior
			svgEl('rect', {
				x: 46,
				y: 26,
				width: 292,
				height: 5,
				fill: '#1b1b1b',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 0.8,
			}),
			// Columna izquierda y derecha
			svgEl('rect', {
				x: 46,
				y: 26,
				width: 10,
				height: FLOOR_Y - 26,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 328,
				y: 26,
				width: 10,
				height: FLOOR_Y - 26,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Bases de suelo
			svgEl('rect', {
				x: 36,
				y: FLOOR_Y - 5,
				width: 32,
				height: 5,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 0.8,
			}),
			svgEl('rect', {
				x: 316,
				y: FLOOR_Y - 5,
				width: 32,
				height: 5,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 0.8,
			}),
			// Soportes de poleas superiores
			svgEl('line', {
				x1: 56,
				y1: 44,
				x2: PULLEY_L.x,
				y2: PULLEY_L.y,
				stroke: '#353534',
				'stroke-width': 4,
			}),
			svgEl('line', {
				x1: 328,
				y1: 44,
				x2: PULLEY_R.x,
				y2: PULLEY_R.y,
				stroke: '#353534',
				'stroke-width': 4,
			}),
			// Ruedas de poleas superiores
			svgEl('circle', {
				cx: PULLEY_L.x,
				cy: PULLEY_L.y,
				r: 6.5,
				fill: '#242424',
				stroke: accentColor,
				'stroke-opacity': 0.65,
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: PULLEY_L.x,
				cy: PULLEY_L.y,
				r: 2,
				fill: '#e5e2e1',
			}),
			svgEl('circle', {
				cx: PULLEY_R.x,
				cy: PULLEY_R.y,
				r: 6.5,
				fill: '#242424',
				stroke: accentColor,
				'stroke-opacity': 0.65,
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: PULLEY_R.x,
				cy: PULLEY_R.y,
				r: 2,
				fill: '#e5e2e1',
			}),
		);

		// Bloques de placas animados en ambas torres
		const stackLeft = svgEl('g', { id: 'weight-stack-l' });
		const stackRight = svgEl('g', { id: 'weight-stack-r' });
		for (let i = 0; i < 5; i++) {
			const py = 166 + i * 7;
			stackLeft.append(
				svgEl('rect', {
					x: 41,
					y: py,
					width: 20,
					height: 5,
					fill: '#2a2a2a',
					stroke: 'rgba(255,255,255,0.2)',
					'stroke-width': 0.7,
				}),
			);
			stackRight.append(
				svgEl('rect', {
					x: 323,
					y: py,
					width: 20,
					height: 5,
					fill: '#2a2a2a',
					stroke: 'rgba(255,255,255,0.2)',
					'stroke-width': 0.7,
				}),
			);
		}
		station.append(stackLeft, stackRight);
		svg.append(station);

		// ---------- 2. Guías de trayectoria bilaterales ----------
		svg.append(
			svgEl('path', {
				d: `M ${HAND_L_OPEN.x} ${HAND_L_OPEN.y} Q ${HAND_L_CTRL.x} ${HAND_L_CTRL.y} ${HAND_L_CLOSE.x} ${HAND_L_CLOSE.y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.32,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('path', {
				d: `M ${HAND_R_OPEN.x} ${HAND_R_OPEN.y} Q ${HAND_R_CTRL.x} ${HAND_R_CTRL.y} ${HAND_R_CLOSE.x} ${HAND_R_CLOSE.y}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.32,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', {
				cx: CX,
				cy: 146,
				r: 2.5,
				fill: '#abd600',
				opacity: 0.7,
			}),
		);

		// ---------- 3. Cables tensos dinámicos ----------
		const cableL = svgEl('line', {
			x1: PULLEY_L.x,
			y1: PULLEY_L.y,
			x2: HAND_L_OPEN.x,
			y2: HAND_L_OPEN.y,
			stroke: 'rgba(229,226,225,0.65)',
			'stroke-width': 1.35,
		});
		const cableR = svgEl('line', {
			x1: PULLEY_R.x,
			y1: PULLEY_R.y,
			x2: HAND_R_OPEN.x,
			y2: HAND_R_OPEN.y,
			stroke: 'rgba(229,226,225,0.65)',
			'stroke-width': 1.35,
		});
		svg.append(cableL, cableR);

		// ---------- 4. Silueta frontal del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-front' });

		// Piernas en postura estable (un paso adelantado sutil)
		athlete.append(
			svgEl('path', {
				d: 'M 178 162 L 172 192 L 166 218',
				fill: 'none',
				stroke: '#242424',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 206 162 L 214 190 L 218 214',
				fill: 'none',
				stroke: '#1f1f1f',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pies
			svgEl('ellipse', {
				cx: 165,
				cy: 218,
				rx: 8,
				ry: 3,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.32)',
				'stroke-width': 1,
			}),
			svgEl('ellipse', {
				cx: 219,
				cy: 215,
				rx: 7,
				ry: 2.8,
				fill: '#262626',
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1,
			}),
			// Cabeza y cuello
			svgEl('rect', {
				x: CX - 5,
				y: 78,
				width: 10,
				height: 12,
				rx: 3,
				fill: '#2a2a2a',
			}),
			svgEl('circle', {
				cx: CX,
				cy: 67,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso frontal (trapecios, hombros anchos, cintura atlética)
			svgEl('path', {
				d: [
					`M ${CX - 14} 88`,
					`L ${CX - 33} 94`,
					`C ${CX - 36} 102, ${CX - 30} 122, ${CX - 20} 148`,
					`L ${CX - 18} 164`,
					`L ${CX + 18} 164`,
					`L ${CX + 20} 148`,
					`C ${CX + 30} 122, ${CX + 36} 102, ${CX + 33} 94`,
					`L ${CX + 14} 88 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
				'stroke-linejoin': 'round',
			}),
		);

		// ---------- 5. Resaltado muscular bilateral (Pectoral Mayor) ----------
		const pecGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const pecLeft = svgEl('path', {
			d: `M ${CX - 2} 99 C ${CX - 11} 96, ${CX - 25} 98, ${CX - 29} 105 C ${CX - 27} 118, ${CX - 13} 123, ${CX - 2} 119 Z`,
			fill: accentColor,
			'fill-opacity': 0.32,
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const pecRight = svgEl('path', {
			d: `M ${CX + 2} 99 C ${CX + 11} 96, ${CX + 25} 98, ${CX + 29} 105 C ${CX + 27} 118, ${CX + 13} 123, ${CX + 2} 119 Z`,
			fill: accentColor,
			'fill-opacity': 0.32,
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const pecFibers = svgEl('path', {
			d: [
				`M ${CX - 5} 105 Q ${CX - 17} 104 ${CX - 26} 106`,
				`M ${CX - 5} 112 Q ${CX - 16} 112 ${CX - 24} 111`,
				`M ${CX + 5} 105 Q ${CX + 17} 104 ${CX + 26} 106`,
				`M ${CX + 5} 112 Q ${CX + 16} 112 ${CX + 24} 111`,
			].join(' '),
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		pecGroup.append(pecLeft, pecRight, pecFibers);
		athlete.append(pecGroup);

		// ---------- 6. Brazos articulados simétricos (2-bone IK) ----------
		function createArm(shoulder: Vec2) {
			const upper = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: '#2c2c2c',
				'stroke-width': 9.5,
				'stroke-linecap': 'round',
			});
			const upperBone = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			});
			const fore = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: '#292929',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			});
			const foreBone = svgEl('line', {
				x1: shoulder.x,
				y1: shoulder.y,
				x2: shoulder.x,
				y2: shoulder.y,
				stroke: 'rgba(229,226,225,0.48)',
				'stroke-width': 1.15,
				'stroke-linecap': 'round',
			});
			const shoulderJoint = svgEl('circle', {
				cx: shoulder.x,
				cy: shoulder.y,
				r: 3,
				fill: '#0e0e0e',
				stroke: '#e5e2e1',
				'stroke-width': 1.1,
			});
			const elbowJoint = svgEl('circle', {
				cx: shoulder.x,
				cy: shoulder.y,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.2,
			});
			const handle = svgEl('circle', {
				cx: shoulder.x,
				cy: shoulder.y,
				r: 4.5,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.5,
			});
			athlete.append(upper, upperBone, fore, foreBone, shoulderJoint, elbowJoint, handle);
			return { upper, upperBone, fore, foreBone, elbowJoint, handle };
		}

		const armL = createArm(SHOULDER_L);
		const armR = createArm(SHOULDER_R);
		svg.append(athlete);

		// ---------- 7. Vectores de fuerza convergentes ----------
		const forceGroup = svgEl('g', { opacity: 0 });
		const arrowL = svgEl('path', {
			d: 'M -8 0 L 8 0 M 2 -4 L 8 0 L 2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.8,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const arrowR = svgEl('path', {
			d: 'M 8 0 L -8 0 M -2 -4 L -8 0 L -2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.8,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceGroup.append(arrowL, arrowR);
		svg.append(forceGroup);

		// ---------- 8. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA FRONTAL · POLEA ALTA A BAJA';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const add = computeAdduction(t); // 0 abierto, 1 cruce central

				const targetL = evalQuad(HAND_L_OPEN, HAND_L_CTRL, HAND_L_CLOSE, add);
				const targetR = evalQuad(HAND_R_OPEN, HAND_R_CTRL, HAND_R_CLOSE, add);

				const solL = solve2BoneIK(SHOULDER_L, targetL, UPPER_ARM_LEN, FOREARM_LEN, 1);
				const solR = solve2BoneIK(SHOULDER_R, targetR, UPPER_ARM_LEN, FOREARM_LEN, -1);

				// Actualizar brazo izquierdo
				setAttrs(armL.upper, { x2: solL.joint.x, y2: solL.joint.y });
				setAttrs(armL.upperBone, { x2: solL.joint.x, y2: solL.joint.y });
				setAttrs(armL.fore, { x1: solL.joint.x, y1: solL.joint.y, x2: solL.end.x, y2: solL.end.y });
				setAttrs(armL.foreBone, { x1: solL.joint.x, y1: solL.joint.y, x2: solL.end.x, y2: solL.end.y });
				setAttrs(armL.elbowJoint, { cx: solL.joint.x, cy: solL.joint.y });
				setAttrs(armL.handle, { cx: solL.end.x, cy: solL.end.y });

				// Actualizar brazo derecho
				setAttrs(armR.upper, { x2: solR.joint.x, y2: solR.joint.y });
				setAttrs(armR.upperBone, { x2: solR.joint.x, y2: solR.joint.y });
				setAttrs(armR.fore, { x1: solR.joint.x, y1: solR.joint.y, x2: solR.end.x, y2: solR.end.y });
				setAttrs(armR.foreBone, { x1: solR.joint.x, y1: solR.joint.y, x2: solR.end.x, y2: solR.end.y });
				setAttrs(armR.elbowJoint, { cx: solR.joint.x, cy: solR.joint.y });
				setAttrs(armR.handle, { cx: solR.end.x, cy: solR.end.y });

				// Cables tensos + recorrido de placas de peso
				setAttrs(cableL, { x2: solL.end.x, y2: solL.end.y });
				setAttrs(cableR, { x2: solR.end.x, y2: solR.end.y });
				const stackLift = -lerp(0, 26, add);
				stackLeft.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);
				stackRight.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				// Activación pectoral (tensión continua en poleas, pico en contracción/cruce)
				const squeezeBoost = phase.id === 'squeeze' ? 0.16 : phase.id === 'concentric' ? 0.1 : 0;
				const pecActivation = clamp(0.28 + add * 0.62 + squeezeBoost, 0.28, 1);
				const fillOp = (0.2 + pecActivation * 0.62).toFixed(2);
				const strokeW = (1.1 + pecActivation * 1.1).toFixed(2);
				pecLeft.setAttribute('fill-opacity', fillOp);
				pecRight.setAttribute('fill-opacity', fillOp);
				pecLeft.setAttribute('stroke-width', strokeW);
				pecRight.setAttribute('stroke-width', strokeW);
				pecFibers.setAttribute('stroke-opacity', (0.2 + pecActivation * 0.65).toFixed(2));

				// Vectores de fuerza
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const flip = isConc ? 0 : 180;
					arrowL.setAttribute(
						'transform',
						`translate(${(solL.end.x - 16).toFixed(1)} ${(solL.end.y + 16).toFixed(1)}) rotate(${25 + flip})`,
					);
					arrowR.setAttribute(
						'transform',
						`translate(${(solR.end.x + 16).toFixed(1)} ${(solR.end.y + 16).toFixed(1)}) rotate(${-25 + flip})`,
					);
					arrowL.setAttribute('stroke', color);
					arrowR.setAttribute('stroke', color);
					forceGroup.setAttribute('opacity', isConc ? '0.9' : '0.75');
				} else {
					forceGroup.setAttribute('opacity', '0');
				}

				tensionMeter.update(pecActivation, phase.id === 'concentric' || phase.id === 'squeeze');
			},
		};
	},
};
