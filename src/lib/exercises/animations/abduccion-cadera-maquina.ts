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
const FLOOR_Y = 224;

// Geometría biomecánica (vista superior / cenital, atleta sentado mirando hacia arriba)
const CX = 188;
const HIP_L: Vec2 = { x: 171, y: 158 };
const HIP_R: Vec2 = { x: 205, y: 158 };
const THIGH_LEN = 74;
const PAD_OFFSET = 58;

// Ángulos de abducción de cadera en grados (90° = frente/arriba, >90° = izquierda, <90° = derecha)
const CLOSE_DEG_L = 96;
const OPEN_DEG_L = 136;
const CLOSE_DEG_R = 84;
const OPEN_DEG_R = 44;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ABDUCCIÓN',
		start: 0,
		end: 0.4,
		cue: 'Separa los muslos hacia afuera empujando las almohadillas desde la cadera sin balancear el torso.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.4,
		end: 0.56,
		cue: 'Sostén 1 segundo en apertura máxima apretando el glúteo medio y menor con pelvis estable.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Regresa las rodillas al centro de forma lenta y controlada resistiendo la carga.',
		emphasis: 'secondary',
	},
	{
		id: 'reset',
		label: 'TENSIÓN BASE',
		start: 0.9,
		end: 1.0,
		cue: 'Evita que las placas choquen abajo para mantener tensión continua en los abductores.',
		emphasis: 'neutral',
	},
];

function polarPoint(origin: Vec2, radius: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.cos(rad) * radius,
		y: origin.y - Math.sin(rad) * radius,
	};
}

/** 0 = piernas cerradas al frente, 1 = abducción máxima */
function computeAbduction(t: number): number {
	if (t < 0.4) return easeInOutCubic(t / 0.4);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const abduccionCaderaMaquinaAnimation: ExerciseAnimation = {
	id: 'abduccion-cadera-maquina',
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
			'Animación biomecánica de abducción de cadera en máquina vista desde arriba',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de la máquina de abducción (vista superior) ----------
		const machine = svgEl('g', { id: 'abduction-machine' });
		machine.append(
			// Torre de placas frontal
			svgEl('rect', {
				x: CX - 28,
				y: 34,
				width: 56,
				height: 20,
				rx: 2,
				fill: '#1b1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: CX - 18,
				y: 39,
				width: 36,
				height: 10,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 0.8,
			}),
			// Bastidor central hacia el asiento
			svgEl('rect', {
				x: CX - 7,
				y: 54,
				width: 14,
				height: 76,
				fill: '#191919',
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
			}),
			// Asiento acolchado
			svgEl('rect', {
				x: CX - 30,
				y: 126,
				width: 60,
				height: 52,
				rx: 8,
				fill: 'rgba(28,27,27,0.75)',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1.1,
			}),
			// Respaldo trasero
			svgEl('rect', {
				x: CX - 28,
				y: 178,
				width: 56,
				height: 14,
				rx: 4,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Agarraderas laterales del asiento
			svgEl('line', {
				x1: CX - 36,
				y1: 140,
				x2: CX - 36,
				y2: 168,
				stroke: '#353534',
				'stroke-width': 4,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: CX + 36,
				y1: 140,
				x2: CX + 36,
				y2: 168,
				stroke: '#353534',
				'stroke-width': 4,
				'stroke-linecap': 'round',
			}),
		);
		svg.append(machine);

		// ---------- 2. Guías de arco de abducción ----------
		const pCloseL = polarPoint(HIP_L, THIGH_LEN, CLOSE_DEG_L);
		const pOpenL = polarPoint(HIP_L, THIGH_LEN, OPEN_DEG_L);
		const pCloseR = polarPoint(HIP_R, THIGH_LEN, CLOSE_DEG_R);
		const pOpenR = polarPoint(HIP_R, THIGH_LEN, OPEN_DEG_R);

		svg.append(
			svgEl('path', {
				d: `M ${pCloseL.x.toFixed(1)} ${pCloseL.y.toFixed(1)} A ${THIGH_LEN} ${THIGH_LEN} 0 0 0 ${pOpenL.x.toFixed(1)} ${pOpenL.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('path', {
				d: `M ${pCloseR.x.toFixed(1)} ${pCloseR.y.toFixed(1)} A ${THIGH_LEN} ${THIGH_LEN} 0 0 1 ${pOpenR.x.toFixed(1)} ${pOpenR.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pOpenL.x, cy: pOpenL.y, r: 2.5, fill: '#abd600', opacity: 0.75 }),
			svgEl('circle', { cx: pOpenR.x, cy: pOpenR.y, r: 2.5, fill: '#abd600', opacity: 0.75 }),
		);

		// ---------- 3. Brazos mecánicos + almohadillas laterales ----------
		const leverL = svgEl('line', {
			x1: HIP_L.x,
			y1: HIP_L.y,
			x2: pCloseL.x,
			y2: pCloseL.y,
			stroke: '#353534',
			'stroke-width': 5,
			'stroke-linecap': 'round',
		});
		const leverR = svgEl('line', {
			x1: HIP_R.x,
			y1: HIP_R.y,
			x2: pCloseR.x,
			y2: pCloseR.y,
			stroke: '#353534',
			'stroke-width': 5,
			'stroke-linecap': 'round',
		});
		const padL = svgEl('rect', {
			x: -11,
			y: -5,
			width: 22,
			height: 10,
			rx: 3,
			fill: '#201f1f',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const padR = svgEl('rect', {
			x: -11,
			y: -5,
			width: 22,
			height: 10,
			rx: 3,
			fill: '#201f1f',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		svg.append(leverL, leverR, padL, padR);

		// ---------- 4. Silueta del atleta (vista superior) ----------
		const athlete = svgEl('g', { id: 'athlete-abduction' });

		// Muslos articulados (izquierdo y derecho)
		const thighL = svgEl('line', {
			x1: HIP_L.x,
			y1: HIP_L.y,
			x2: pCloseL.x,
			y2: pCloseL.y,
			stroke: '#272727',
			'stroke-width': 16,
			'stroke-linecap': 'round',
		});
		const thighLBone = svgEl('line', {
			x1: HIP_L.x,
			y1: HIP_L.y,
			x2: pCloseL.x,
			y2: pCloseL.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});
		const thighR = svgEl('line', {
			x1: HIP_R.x,
			y1: HIP_R.y,
			x2: pCloseR.x,
			y2: pCloseR.y,
			stroke: '#272727',
			'stroke-width': 16,
			'stroke-linecap': 'round',
		});
		const thighRBone = svgEl('line', {
			x1: HIP_R.x,
			y1: HIP_R.y,
			x2: pCloseR.x,
			y2: pCloseR.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		const kneeL = svgEl('circle', {
			cx: pCloseL.x,
			cy: pCloseL.y,
			r: 5.5,
			fill: '#242424',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
		});
		const kneeR = svgEl('circle', {
			cx: pCloseR.x,
			cy: pCloseR.y,
			r: 5.5,
			fill: '#242424',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
		});

		athlete.append(thighL, thighLBone, thighR, thighRBone, kneeL, kneeR);

		// Pelvis y torso vistos desde arriba
		athlete.append(
			svgEl('path', {
				d: [
					`M ${CX - 33} 158`,
					`C ${CX - 33} 144, ${CX - 19} 139, ${CX} 139`,
					`C ${CX + 19} 139, ${CX + 33} 144, ${CX + 33} 158`,
					`C ${CX + 33} 171, ${CX + 21} 176, ${CX} 176`,
					`C ${CX - 21} 176, ${CX - 33} 171, ${CX - 33} 158 Z`,
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 5. Resaltado muscular bilateral: Glúteo medio y menor ----------
		const gluteGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const gluteLeft = svgEl('path', {
			d: `M ${CX - 29} 148 C ${CX - 35} 153, ${CX - 35} 164, ${CX - 27} 171 C ${CX - 20} 170, ${CX - 17} 163, ${CX - 18} 153 C ${CX - 21} 148, ${CX - 25} 147, ${CX - 29} 148 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const gluteRight = svgEl('path', {
			d: `M ${CX + 29} 148 C ${CX + 35} 153, ${CX + 35} 164, ${CX + 27} 171 C ${CX + 20} 170, ${CX + 17} 163, ${CX + 18} 153 C ${CX + 21} 148, ${CX + 25} 147, ${CX + 29} 148 Z`,
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const gluteFibers = svgEl('path', {
			d: `M ${CX - 29} 154 Q ${CX - 24} 158 ${CX - 23} 166 M ${CX + 29} 154 Q ${CX + 24} 158 ${CX + 23} 166`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		gluteGroup.append(gluteLeft, gluteRight, gluteFibers);
		athlete.append(gluteGroup);

		// Cabeza y articulaciones de cadera
		athlete.append(
			svgEl('ellipse', {
				cx: CX,
				cy: 162,
				rx: 12,
				ry: 13.5,
				fill: '#262626',
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: `M ${CX - 3} 148 L ${CX} 144 L ${CX + 3} 148`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: HIP_L.x,
				cy: HIP_L.y,
				r: 3.2,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: HIP_R.x,
				cy: HIP_R.y,
				r: 3.2,
				fill: '#0e0e0e',
				stroke: accentColor,
				'stroke-width': 1.2,
			}),
		);

		svg.append(athlete);

		// ---------- 6. Vectores tangenciales de fuerza ----------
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
			d: 'M -8 0 L 8 0 M 2 -4 L 8 0 L 2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.8,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceGroup.append(arrowL, arrowR);
		svg.append(forceGroup);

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
		viewTag.textContent = 'VISTA SUPERIOR · ABDUCCIÓN DE CADERA · GLÚTEO MEDIO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const abd = computeAbduction(t);

				const degL = lerp(CLOSE_DEG_L, OPEN_DEG_L, abd);
				const degR = lerp(CLOSE_DEG_R, OPEN_DEG_R, abd);

				const kneePosL = polarPoint(HIP_L, THIGH_LEN, degL);
				const kneePosR = polarPoint(HIP_R, THIGH_LEN, degR);
				const padPosL = polarPoint(HIP_L, PAD_OFFSET, degL);
				const padPosR = polarPoint(HIP_R, PAD_OFFSET, degR);

				// Palancas y almohadillas laterales (desplazadas hacia afuera del muslo)
				const outerOffsetL = polarPoint(padPosL, 12, degL + 90);
				const outerOffsetR = polarPoint(padPosR, 12, degR - 90);

				setAttrs(leverL, { x2: outerOffsetL.x, y2: outerOffsetL.y });
				setAttrs(leverR, { x2: outerOffsetR.x, y2: outerOffsetR.y });
				padL.setAttribute(
					'transform',
					`translate(${outerOffsetL.x.toFixed(1)} ${outerOffsetL.y.toFixed(1)}) rotate(${(90 - degL + 90).toFixed(1)})`,
				);
				padR.setAttribute(
					'transform',
					`translate(${outerOffsetR.x.toFixed(1)} ${outerOffsetR.y.toFixed(1)}) rotate(${(90 - degR - 90).toFixed(1)})`,
				);

				// Muslos y rodillas
				setAttrs(thighL, { x2: kneePosL.x, y2: kneePosL.y });
				setAttrs(thighLBone, { x2: kneePosL.x, y2: kneePosL.y });
				setAttrs(kneeL, { cx: kneePosL.x, cy: kneePosL.y });

				setAttrs(thighR, { x2: kneePosR.x, y2: kneePosR.y });
				setAttrs(thighRBone, { x2: kneePosR.x, y2: kneePosR.y });
				setAttrs(kneeR, { cx: kneePosR.x, cy: kneePosR.y });

				// Activación muscular del glúteo medio/menor
				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.22 + abd * 0.68 + peakBoost, 0.22, 1);
				const fillOp = (0.18 + activation * 0.66).toFixed(2);
				const strokeW = (1.1 + activation * 1.1).toFixed(2);
				gluteLeft.setAttribute('fill-opacity', fillOp);
				gluteRight.setAttribute('fill-opacity', fillOp);
				gluteLeft.setAttribute('stroke-width', strokeW);
				gluteRight.setAttribute('stroke-width', strokeW);
				gluteFibers.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				// Vectores de fuerza tangenciales
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPosL = polarPoint(HIP_L, THIGH_LEN + 14, degL);
					const arrowPosR = polarPoint(HIP_R, THIGH_LEN + 14, degR);
					const angleL = isConc ? 270 - degL : 90 - degL;
					const angleR = isConc ? 90 - degR : 270 - degR;
					arrowL.setAttribute(
						'transform',
						`translate(${arrowPosL.x.toFixed(1)} ${arrowPosL.y.toFixed(1)}) rotate(${angleL.toFixed(1)})`,
					);
					arrowR.setAttribute(
						'transform',
						`translate(${arrowPosR.x.toFixed(1)} ${arrowPosR.y.toFixed(1)}) rotate(${angleR.toFixed(1)})`,
					);
					arrowL.setAttribute('stroke', color);
					arrowR.setAttribute('stroke', color);
					forceGroup.setAttribute('opacity', isConc ? '0.92' : '0.78');
				} else {
					forceGroup.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'peak');
			},
		};
	},
};
