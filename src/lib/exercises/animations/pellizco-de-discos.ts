import {
	clamp,
	createTensionMeter,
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

// Geometría biomecánica (primer plano de agarre en pinza sosteniendo dos discos lisos juntos)
const CX = 188;
const ELBOW_Y = 30;
const WRIST_Y = 112;
const PLATE_TOP_Y = 122;
const PLATE_H = 82;
const PLATE_W = 13;

const PHASES: ExercisePhase[] = [
	{
		id: 'clamp',
		label: 'COMPRESIÓN',
		start: 0,
		end: 0.25,
		cue: 'Presiona ambos discos lisos entre el pulgar y los dedos largos manteniendo la muñeca neutra.',
		emphasis: 'primary',
	},
	{
		id: 'hold-peak',
		label: 'ISOMETRÍA MÁX',
		start: 0.25,
		end: 0.55,
		cue: 'Sostén la pinza con máxima fuerza isométrica en los flexores de los dedos sin doblar los nudillos.',
		emphasis: 'primary',
	},
	{
		id: 'stabilize',
		label: 'ESTABILIZACIÓN',
		start: 0.55,
		end: 0.82,
		cue: 'Controla el micro-balanceo resistiendo la gravedad con los hombros relajados y brazo vertical.',
		emphasis: 'secondary',
	},
	{
		id: 'sustain',
		label: 'RESISTENCIA',
		start: 0.82,
		end: 1.0,
		cue: 'Mantén los discos completamente juntos evitando que se deslicen antes de apoyar la carga.',
		emphasis: 'neutral',
	},
];

function computePinchIntensity(t: number): number {
	if (t < 0.25) return lerp(0.68, 0.96, easeInOutSine(t / 0.25));
	if (t < 0.55) return 0.96 + Math.sin(((t - 0.25) / 0.3) * Math.PI) * 0.04;
	if (t < 0.82) return lerp(0.96, 0.84, easeInOutSine((t - 0.55) / 0.27));
	return lerp(0.84, 0.72, easeInOutSine((t - 0.82) / 0.18));
}

export const pellizcoDeDiscosAnimation: ExerciseAnimation = {
	id: 'pellizco-de-discos',
	durationMs: 3000,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.4,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de pellizco de discos en primer plano mostrando agarre en pinza isométrico',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Línea vertical de aplomo biomecánico ----------
		svg.append(
			svgEl('line', {
				x1: CX,
				y1: 24,
				x2: CX,
				y2: FLOOR_Y - 4,
				stroke: 'rgba(255,255,255,0.1)',
				'stroke-width': 1,
				'stroke-dasharray': '3 3',
			}),
		);

		// ---------- 2. Grupo móvil completo (micro-estabilización isométrica) ----------
		const rig = svgEl('g', { id: 'pinch-rig' });

		// Antebrazo descendiendo verticalmente
		rig.append(
			svgEl('path', {
				d: `M ${CX - 18} ${ELBOW_Y} C ${CX - 21} 62, ${CX - 14} 90, ${CX - 11} ${WRIST_Y} L ${CX + 11} ${WRIST_Y} C ${CX + 14} 90, ${CX + 21} 62, ${CX + 18} ${ELBOW_Y} Z`,
				fill: '#252525',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Eje óseo del antebrazo (radio y cúbito)
			svgEl('line', {
				x1: CX - 5,
				y1: ELBOW_Y + 4,
				x2: CX - 4,
				y2: WRIST_Y,
				stroke: 'rgba(229,226,225,0.38)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: CX + 5,
				y1: ELBOW_Y + 4,
				x2: CX + 4,
				y2: WRIST_Y,
				stroke: 'rgba(229,226,225,0.38)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
		);

		// ---------- 3. Resaltado muscular: Flexores de dedos y antebrazo ----------
		const flexorGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const flexorL = svgEl('path', {
			d: `M ${CX - 14} 38 Q ${CX - 22} 66 ${CX - 10} 102 Q ${CX - 6} 70 ${CX - 14} 38 Z`,
			fill: accentColor,
			'fill-opacity': 0.5,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const flexorR = svgEl('path', {
			d: `M ${CX + 14} 38 Q ${CX + 22} 66 ${CX + 10} 102 Q ${CX + 6} 70 ${CX + 14} 38 Z`,
			fill: accentColor,
			'fill-opacity': 0.5,
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const flexorFibers = svgEl('path', {
			d: `M ${CX - 14} 46 Q ${CX - 16} 70 ${CX - 10} 96 M ${CX + 14} 46 Q ${CX + 16} 70 ${CX + 10} 96 M ${CX} 50 L ${CX} 104`,
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.5,
			'stroke-width': 0.9,
		});
		flexorGroup.append(flexorL, flexorR, flexorFibers);
		rig.append(flexorGroup);

		// ---------- 4. Dos discos lisos presionados cara contra cara ----------
		const plateL = svgEl('rect', {
			x: CX - PLATE_W - 1,
			y: PLATE_TOP_Y,
			width: PLATE_W,
			height: PLATE_H,
			rx: 2,
			fill: '#181818',
			stroke: 'rgba(229,226,225,0.68)',
			'stroke-width': 1.4,
		});
		const plateR = svgEl('rect', {
			x: CX + 1,
			y: PLATE_TOP_Y,
			width: PLATE_W,
			height: PLATE_H,
			rx: 2,
			fill: '#181818',
			stroke: 'rgba(229,226,225,0.68)',
			'stroke-width': 1.4,
		});
		// Línea brillante de fricción central entre ambos discos
		const frictionSeam = svgEl('line', {
			x1: CX,
			y1: PLATE_TOP_Y + 4,
			x2: CX,
			y2: PLATE_TOP_Y + PLATE_H - 4,
			stroke: '#abd600',
			'stroke-opacity': 0.7,
			'stroke-width': 1.2,
			'stroke-dasharray': '3 3',
		});
		// Detalle de orificio central en los cantos de los discos
		const plateDetailL = svgEl('line', {
			x1: CX - PLATE_W + 2,
			y1: PLATE_TOP_Y + PLATE_H / 2 - 8,
			x2: CX - PLATE_W + 2,
			y2: PLATE_TOP_Y + PLATE_H / 2 + 8,
			stroke: accentColor,
			'stroke-opacity': 0.5,
			'stroke-width': 1.2,
		});
		const plateDetailR = svgEl('line', {
			x1: CX + PLATE_W - 2,
			y1: PLATE_TOP_Y + PLATE_H / 2 - 8,
			x2: CX + PLATE_W - 2,
			y2: PLATE_TOP_Y + PLATE_H / 2 + 8,
			stroke: accentColor,
			'stroke-opacity': 0.5,
			'stroke-width': 1.2,
		});
		rig.append(plateL, plateR, frictionSeam, plateDetailL, plateDetailR);

		// ---------- 5. Mano en pinza (pulgar a la izquierda, dedos largos a la derecha) ----------
		const palm = svgEl('path', {
			d: `M ${CX - 11} ${WRIST_Y} L ${CX + 11} ${WRIST_Y} L ${CX + 18} 124 L ${CX - 18} 124 Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
		});
		const thumb = svgEl('path', {
			d: `M ${CX - 17} 123 L ${CX - 19} 142 L ${CX - 15} 156`,
			fill: 'none',
			stroke: '#2e2e2e',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const thumbBone = svgEl('path', {
			d: `M ${CX - 17} 123 L ${CX - 19} 142 L ${CX - 15} 156`,
			fill: 'none',
			stroke: '#abd600',
			'stroke-opacity': 0.7,
			'stroke-width': 1.4,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const fingers = svgEl('path', {
			d: `M ${CX + 17} 123 L ${CX + 19} 146 L ${CX + 15} 166`,
			fill: 'none',
			stroke: '#2e2e2e',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const fingersBone = svgEl('path', {
			d: `M ${CX + 17} 123 L ${CX + 19} 146 L ${CX + 15} 166`,
			fill: 'none',
			stroke: '#abd600',
			'stroke-opacity': 0.7,
			'stroke-width': 1.4,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const wristJoint = svgEl('circle', {
			cx: CX,
			cy: WRIST_Y,
			r: 3.6,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.35,
		});
		const pinchPadL = svgEl('circle', {
			cx: CX - 15,
			cy: 152,
			r: 3.2,
			fill: accentColor,
			'fill-opacity': 0.65,
			filter: 'url(#muscle-glow)',
		});
		const pinchPadR = svgEl('circle', {
			cx: CX + 15,
			cy: 158,
			r: 3.2,
			fill: accentColor,
			'fill-opacity': 0.65,
			filter: 'url(#muscle-glow)',
		});

		rig.append(palm, thumb, thumbBone, fingers, fingersBone, wristJoint, pinchPadL, pinchPadR);

		// ---------- 6. Vectores opuestos de compresión en pinza ----------
		const pinchArrowL = svgEl('path', {
			d: 'M -14 0 L 6 0 M 0 -4.5 L 6 0 L 0 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const pinchArrowR = svgEl('path', {
			d: 'M 14 0 L -6 0 M 0 -4.5 L -6 0 L 0 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		rig.append(pinchArrowL, pinchArrowR);
		svg.append(rig);

		// ---------- 7. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor, 'PINZA');

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'PRIMER PLANO · AGARRE EN PINZA · FLEXORES DE DEDOS';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const intensity = computePinchIntensity(t);

				// Micro-estabilización isométrica realista
				const microY = Math.sin(t * Math.PI * 4) * 2.2;
				const microX = Math.sin(t * Math.PI * 6) * 0.6;
				rig.setAttribute('transform', `translate(${microX.toFixed(2)} ${microY.toFixed(2)})`);

				// Flechas de compresión acercándose a los discos según la intensidad de pinza
				const arrowOffset = lerp(38, 29, intensity);
				pinchArrowL.setAttribute('transform', `translate(${(CX - arrowOffset).toFixed(1)} 154)`);
				pinchArrowR.setAttribute('transform', `translate(${(CX + arrowOffset).toFixed(1)} 154)`);
				const arrowColor = phase.id === 'clamp' || phase.id === 'hold-peak' ? '#abd600' : accentColor;
				setAttrs(pinchArrowL, { stroke: arrowColor, opacity: (0.55 + intensity * 0.45).toFixed(2) });
				setAttrs(pinchArrowR, { stroke: arrowColor, opacity: (0.55 + intensity * 0.45).toFixed(2) });

				// Activación muscular isométrica sostenida
				const activation = clamp(intensity, 0.65, 1);
				const fillOp = (0.24 + activation * 0.62).toFixed(2);
				const strokeW = (1.1 + activation * 1.1).toFixed(2);
				flexorL.setAttribute('fill-opacity', fillOp);
				flexorR.setAttribute('fill-opacity', fillOp);
				flexorL.setAttribute('stroke-width', strokeW);
				flexorR.setAttribute('stroke-width', strokeW);
				flexorFibers.setAttribute('stroke-opacity', (0.25 + activation * 0.65).toFixed(2));
				frictionSeam.setAttribute('stroke-opacity', (0.35 + activation * 0.6).toFixed(2));
				pinchPadL.setAttribute('r', (2.6 + activation * 1.4).toFixed(1));
				pinchPadR.setAttribute('r', (2.6 + activation * 1.4).toFixed(1));

				tensionMeter.update(activation, phase.id === 'clamp' || phase.id === 'hold-peak');
			},
		};
	},
};
