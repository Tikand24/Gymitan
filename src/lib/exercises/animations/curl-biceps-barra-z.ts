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

// Geometría biomecánica (vista lateral, atleta de pie mirando a la derecha)
const SHOULDER: Vec2 = { x: 178, y: 86 };
const ELBOW_BASE: Vec2 = { x: 180, y: 126 };
const FOREARM_LEN = 38;

// Ángulos del antebrazo respecto a +X (grados SVG: +90 abajo, 0 frente, -90 arriba)
const ANGLE_EXTENDED = 80;
const ANGLE_CURLED = -56;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Flexiona los codos pegados a los costados llevando la barra Z hacia el pecho sin balancear el torso.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Aprieta el bíceps en la cima manteniendo las muñecas firmes y los hombros estables.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende la barra de forma lenta y controlada resistiendo la gravedad en todo el arco.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Extiende casi por completo sin relajar la tensión ni impulsar con la cadera.',
		emphasis: 'neutral',
	},
];

function polar(origin: Vec2, len: number, deg: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: origin.x + Math.cos(rad) * len,
		y: origin.y + Math.sin(rad) * len,
	};
}

function computeFlexion(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.9) return 1 - easeInOutSine((t - 0.56) / 0.34);
	return 0;
}

export const curlBicepsBarraZAnimation: ExerciseAnimation = {
	id: 'curl-biceps-barra-z',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.49,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de curl de bíceps con barra Z en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guía de arco de flexión ----------
		const pBottom = polar(ELBOW_BASE, FOREARM_LEN, ANGLE_EXTENDED);
		const pTop = polar(ELBOW_BASE, FOREARM_LEN, ANGLE_CURLED);
		svg.append(
			svgEl('path', {
				d: `M ${pBottom.x.toFixed(1)} ${pBottom.y.toFixed(1)} A ${FOREARM_LEN} ${FOREARM_LEN} 0 0 0 ${pTop.x.toFixed(1)} ${pTop.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.4,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: pBottom.x, cy: pBottom.y, r: 2.3, fill: accentColor, opacity: 0.5 }),
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.5, fill: '#abd600', opacity: 0.7 }),
		);

		// ---------- 2. Silueta biomecánica de pie ----------
		const athlete = svgEl('g', { id: 'athlete-standing' });

		// Pierna trasera (profundidad)
		athlete.append(
			svgEl('path', {
				d: 'M 172 146 L 168 182 L 164 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Cabeza y cuello
		athlete.append(
			svgEl('line', {
				x1: 178,
				y1: 72,
				x2: 180,
				y2: 82,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 180,
				cy: 59,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Torso erguido y estable
		athlete.append(
			svgEl('path', {
				d: [
					'M 168 82',
					'C 178 79, 190 83, 192 96',
					'C 192 114, 189 130, 186 146',
					'C 179 151, 168 150, 165 142',
					'C 164 122, 164 100, 168 82 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Pierna delantera
		athlete.append(
			svgEl('path', {
				d: 'M 176 146 L 180 182 L 176 213',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 176 146 L 180 182 L 176 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 169 213 L 183 213 L 198 217 L 198 220 L 168 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 180,
				cy: 182,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// ---------- 3. Brazo articulado + vientre muscular del bíceps ----------
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW_BASE.x,
			y2: ELBOW_BASE.y,
			stroke: '#2c2c2c',
			'stroke-width': 11,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW_BASE.x,
			y2: ELBOW_BASE.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		// Resaltado dinámico del bíceps braquial (cara anterior del brazo)
		const bicepGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const bicepShape = svgEl('path', {
			d: '',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const bicepFiber = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		bicepGroup.append(bicepShape, bicepFiber);

		const forearmGlow = svgEl('line', {
			x1: ELBOW_BASE.x,
			y1: ELBOW_BASE.y,
			x2: pBottom.x,
			y2: pBottom.y,
			stroke: accentColor,
			'stroke-width': 12,
			'stroke-linecap': 'round',
			'stroke-opacity': 0.14,
		});
		const forearm = svgEl('line', {
			x1: ELBOW_BASE.x,
			y1: ELBOW_BASE.y,
			x2: pBottom.x,
			y2: pBottom.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: ELBOW_BASE.x,
			y1: ELBOW_BASE.y,
			x2: pBottom.x,
			y2: pBottom.y,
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
			cx: ELBOW_BASE.x,
			cy: ELBOW_BASE.y,
			r: 3.2,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			upperArm,
			upperArmBone,
			bicepGroup,
			forearmGlow,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 4. Barra Z y disco ----------
		const barGroup = svgEl('g', { id: 'ez-barbell' });
		const plateOuter = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 17,
			fill: 'rgba(18, 18, 18, 0.8)',
			stroke: 'rgba(229, 226, 225, 0.6)',
			'stroke-width': 2,
		});
		const plateInner = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 11,
			fill: 'none',
			stroke: accentColor,
			'stroke-opacity': 0.55,
			'stroke-width': 1,
			'stroke-dasharray': '7 4',
		});
		const barEnd = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 3.5,
			fill: '#e5e2e1',
		});
		const plateLabel = svgEl('text', {
			x: 0,
			y: -6.5,
			'text-anchor': 'middle',
			fill: 'rgba(229,226,225,0.65)',
			'font-family': 'Space Mono, monospace',
			'font-size': 4.8,
			'font-weight': 700,
		});
		plateLabel.textContent = 'EZ';
		barGroup.append(plateOuter, plateInner, barEnd, plateLabel);
		svg.append(barGroup);

		// ---------- 5. Vector de fuerza tangencial ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -8 0 L 8 0 M 2 -4 L 8 0 L 2 4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.9,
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
		viewTag.textContent = 'VISTA LATERAL · CODOS FIJOS · BARRA Z';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const flex = computeFlexion(t); // 0 extendido, 1 contraído
				const elbow: Vec2 = {
					x: ELBOW_BASE.x + lerp(0, 2.5, flex),
					y: ELBOW_BASE.y - lerp(0, 1.5, flex),
				};
				const angleDeg = lerp(ANGLE_EXTENDED, ANGLE_CURLED, flex);
				const hand = polar(elbow, FOREARM_LEN, angleDeg);

				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				setAttrs(forearmGlow, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });

				barGroup.setAttribute('transform', `translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`);

				// Pico del bíceps que se abulta suavemente al contraerse
				const bulge = lerp(4.5, 9.5, flex);
				const midY = (SHOULDER.y + elbow.y) / 2;
				const midX = (SHOULDER.x + elbow.x) / 2;
				bicepShape.setAttribute(
					'd',
					`M ${(SHOULDER.x + 2).toFixed(1)} ${(SHOULDER.y + 6).toFixed(1)} Q ${(midX + bulge + 3).toFixed(1)} ${midY.toFixed(1)} ${(elbow.x + 2).toFixed(1)} ${(elbow.y - 5).toFixed(1)} Q ${(midX + 1).toFixed(1)} ${midY.toFixed(1)} ${(SHOULDER.x + 2).toFixed(1)} ${(SHOULDER.y + 6).toFixed(1)} Z`,
				);
				bicepFiber.setAttribute(
					'd',
					`M ${(SHOULDER.x + 3.5).toFixed(1)} ${(SHOULDER.y + 10).toFixed(1)} Q ${(midX + bulge * 0.7 + 2).toFixed(1)} ${midY.toFixed(1)} ${(elbow.x + 3).toFixed(1)} ${(elbow.y - 9).toFixed(1)}`,
				);

				// Activación dinámica
				const squeezeBoost = phase.id === 'squeeze' ? 0.16 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.18 + flex * 0.7 + squeezeBoost, 0.18, 1);
				bicepShape.setAttribute('fill-opacity', (0.2 + activation * 0.65).toFixed(2));
				bicepShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				bicepFiber.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));
				forearmGlow.setAttribute('stroke-opacity', (0.08 + activation * 0.22).toFixed(2));

				// Vector tangencial
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polar(elbow, FOREARM_LEN + 24, angleDeg);
					const tangentDeg = isConc ? angleDeg - 90 : angleDeg + 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.92' : '0.8');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'squeeze');
			},
		};
	},
};
