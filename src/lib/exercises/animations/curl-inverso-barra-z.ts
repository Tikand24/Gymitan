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

// Geometría biomecánica (vista lateral de pie, agarre prono con barra Z)
const SHOULDER: Vec2 = { x: 178, y: 86 };
const ELBOW_BASE: Vec2 = { x: 180, y: 126 };
const FOREARM_LEN = 38;

const ANGLE_EXTENDED = 80;
const ANGLE_CURLED = -54;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Flexiona los codos con agarre prono manteniendo las muñecas neutras y firmes sin doblarlas hacia atrás.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Aprieta el braquiorradial y los extensores del antebrazo en la cima con los codos pegados al torso.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende la barra Z de forma controlada resistiendo la gravedad para cargar todo el antebrazo.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.9,
		end: 1.0,
		cue: 'Extiende casi por completo sin balancear la espalda ni perder la firmeza del agarre prono.',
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

export const curlInversoBarraZAnimation: ExerciseAnimation = {
	id: 'curl-inverso-barra-z',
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
			'Animación biomecánica de curl inverso con barra Z en vista lateral',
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
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 2. Silueta biomecánica de pie ----------
		const athlete = svgEl('g', { id: 'athlete-reverse-curl' });

		athlete.append(
			// Pierna trasera
			svgEl('path', {
				d: 'M 172 146 L 168 182 L 164 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Cuello y cabeza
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
			// Torso erguido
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
			// Pierna delantera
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

		// ---------- 3. Brazo articulado + resaltado del braquiorradial y extensores ----------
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

		const forearm = svgEl('line', {
			x1: ELBOW_BASE.x,
			y1: ELBOW_BASE.y,
			x2: pBottom.x,
			y2: pBottom.y,
			stroke: '#292929',
			'stroke-width': 9,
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

		// Vientre muscular brillante del braquiorradial y extensores (cara superior/radial del antebrazo)
		const brachioGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const brachioShape = svgEl('path', {
			d: '',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const brachioFibers = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.85,
		});
		brachioGroup.append(brachioShape, brachioFibers);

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
			forearm,
			forearmBone,
			brachioGroup,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 4. Barra Z con disco ----------
		const barGroup = svgEl('g', { id: 'ez-reverse-barbell' });
		barGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 17,
				fill: 'rgba(18, 18, 18, 0.8)',
				stroke: 'rgba(229, 226, 225, 0.6)',
				'stroke-width': 2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 11,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
				'stroke-dasharray': '7 4',
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 3.5,
				fill: '#e5e2e1',
			}),
		);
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
		barGroup.append(plateLabel);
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
		viewTag.textContent = 'VISTA LATERAL · AGARRE PRONO · BRAQUIORRADIAL Y ANTEBRAZO';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const flex = computeFlexion(t);
				const elbow: Vec2 = {
					x: ELBOW_BASE.x + lerp(0, 2.5, flex),
					y: ELBOW_BASE.y - lerp(0, 1.5, flex),
				};
				const angleDeg = lerp(ANGLE_EXTENDED, ANGLE_CURLED, flex);
				const hand = polar(elbow, FOREARM_LEN, angleDeg);

				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });

				barGroup.setAttribute('transform', `translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`);

				// Forma dinámica del braquiorradial (desde distal del húmero hacia el borde radial/superior del antebrazo)
				const rad = (angleDeg * Math.PI) / 180;
				const nx = Math.sin(rad); // normal hacia el lado dorsal/radial
				const ny = -Math.cos(rad);
				const bulge = lerp(5.5, 10.5, flex);
				const p0: Vec2 = { x: elbow.x + Math.cos(rad) * 2, y: elbow.y + Math.sin(rad) * 2 };
				const p1: Vec2 = { x: elbow.x + Math.cos(rad) * 32, y: elbow.y + Math.sin(rad) * 32 };
				const ctrl: Vec2 = {
					x: elbow.x + Math.cos(rad) * 14 + nx * bulge,
					y: elbow.y + Math.sin(rad) * 14 + ny * bulge,
				};
				const innerCtrl: Vec2 = {
					x: elbow.x + Math.cos(rad) * 16 - nx * 2.5,
					y: elbow.y + Math.sin(rad) * 16 - ny * 2.5,
				};
				const fiberCtrl: Vec2 = {
					x: elbow.x + Math.cos(rad) * 15 + nx * (bulge * 0.55),
					y: elbow.y + Math.sin(rad) * 15 + ny * (bulge * 0.55),
				};

				brachioShape.setAttribute(
					'd',
					`M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Q ${ctrl.x.toFixed(1)} ${ctrl.y.toFixed(1)} ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${innerCtrl.x.toFixed(1)} ${innerCtrl.y.toFixed(1)} ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} Z`,
				);
				brachioFibers.setAttribute(
					'd',
					`M ${(p0.x + Math.cos(rad) * 3).toFixed(1)} ${(p0.y + Math.sin(rad) * 3).toFixed(1)} Q ${fiberCtrl.x.toFixed(1)} ${fiberCtrl.y.toFixed(1)} ${(p1.x - Math.cos(rad) * 4).toFixed(1)} ${(p1.y - Math.sin(rad) * 4).toFixed(1)}`,
				);

				const squeezeBoost = phase.id === 'squeeze' ? 0.16 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.2 + flex * 0.68 + squeezeBoost, 0.2, 1);
				brachioShape.setAttribute('fill-opacity', (0.2 + activation * 0.65).toFixed(2));
				brachioShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				brachioFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.65).toFixed(2));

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
