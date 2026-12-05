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

// Geometría biomecánica (vista lateral, barra partiendo desde el suelo con discos olímpicos)
const PLATE_R = 21;
const BAR_X = 204;
const BAR_BOTTOM_Y = FLOOR_Y - PLATE_R; // 199: discos apoyados en el suelo

const ANKLE: Vec2 = { x: 184, y: 213 };
const KNEE_BOTTOM: Vec2 = { x: 202, y: 170 };
const KNEE_TOP: Vec2 = { x: 188, y: 168 };

const HIP_BOTTOM: Vec2 = { x: 152, y: 156 };
const HIP_TOP: Vec2 = { x: 182, y: 120 };

const TORSO_LEN = 62;
const TORSO_DEG_BOTTOM = 54;
const TORSO_DEG_TOP = 5;
const ARM_LEN = 76;

const PHASES: ExercisePhase[] = [
	{
		id: 'setup',
		label: 'POSICIÓN INICIAL',
		start: 0,
		end: 0.14,
		cue: 'Barra sobre el mediopié, cadera más baja que en el rumano, dorsales tensos y columna lumbar neutra.',
		emphasis: 'neutral',
	},
	{
		id: 'concentric',
		label: 'EMPUJE Y BLOQUEO',
		start: 0.14,
		end: 0.52,
		cue: 'Empuja el suelo con las piernas y extiende cadera al unísono manteniendo la barra pegada al cuerpo.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.52,
		end: 0.64,
		cue: 'Erguido con glúteos contraídos y espalda neutra, sin hiperextender la zona lumbar.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'DESCENSO',
		start: 0.64,
		end: 1.0,
		cue: 'Inicia el descenso llevando la cadera atrás y flexiona rodillas al pasar la barra hasta apoyar en el suelo.',
		emphasis: 'secondary',
	},
];

/** 0 = barra apoyada en el suelo (inicio), 1 = bloqueo erguido arriba */
function computeLift(t: number): number {
	if (t < 0.14) return 0;
	if (t < 0.52) return easeInOutCubic((t - 0.14) / 0.38);
	if (t < 0.64) return 1;
	return 1 - easeInOutSine((t - 0.64) / 0.36);
}

function shoulderFromHip(hip: Vec2, torsoDeg: number): Vec2 {
	const rad = (torsoDeg * Math.PI) / 180;
	return {
		x: hip.x + Math.sin(rad) * TORSO_LEN,
		y: hip.y - Math.cos(rad) * TORSO_LEN,
	};
}

export const pesoMuertoConvencionalAnimation: ExerciseAnimation = {
	id: 'peso-muerto-convencional',
	durationMs: 3600,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.34,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de peso muerto convencional desde el suelo en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Guías de trayectoria vertical de barra ----------
		const barTopY = shoulderFromHip(HIP_TOP, TORSO_DEG_TOP).y + ARM_LEN;

		svg.append(
			svgEl('line', {
				x1: BAR_X,
				y1: barTopY,
				x2: BAR_X,
				y2: BAR_BOTTOM_Y,
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: BAR_X, cy: barTopY, r: 2.5, fill: '#abd600', opacity: 0.8 }),
			svgEl('circle', { cx: BAR_X, cy: BAR_BOTTOM_Y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			// Guía de trayectoria de cadera
			svgEl('line', {
				x1: HIP_BOTTOM.x,
				y1: HIP_BOTTOM.y,
				x2: HIP_TOP.x,
				y2: HIP_TOP.y,
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
		);

		// ---------- 2. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-conventional-deadlift' });

		// Pierna trasera (profundidad)
		const backLeg = svgEl('path', {
			d: '',
			fill: 'none',
			stroke: '#1d1d1d',
			'stroke-width': 13,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Pierna delantera (espinilla + muslo)
		const shin = svgEl('line', {
			x1: KNEE_BOTTOM.x,
			y1: KNEE_BOTTOM.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: '#252525',
			'stroke-width': 12,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			x1: KNEE_BOTTOM.x,
			y1: KNEE_BOTTOM.y,
			x2: ANKLE.x,
			y2: ANKLE.y,
			stroke: 'rgba(229,226,225,0.4)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const thigh = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: KNEE_BOTTOM.x,
			y2: KNEE_BOTTOM.y,
			stroke: '#282828',
			'stroke-width': 16,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			x1: HIP_BOTTOM.x,
			y1: HIP_BOTTOM.y,
			x2: KNEE_BOTTOM.x,
			y2: KNEE_BOTTOM.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		// Pie fijo en el suelo
		const foot = svgEl('path', {
			d: `M ${ANKLE.x - 8} ${ANKLE.y} L ${ANKLE.x + 8} ${ANKLE.y} L ${ANKLE.x + 25} ${FLOOR_Y - 3} L ${ANKLE.x + 25} ${FLOOR_Y} L ${ANKLE.x - 9} ${FLOOR_Y} Z`,
			fill: '#2b2b2b',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.1,
		});

		// Resaltado secundario: Glúteo / cadena posterior en la cadera
		const gluteGlow = svgEl('circle', {
			cx: HIP_BOTTOM.x - 6,
			cy: HIP_BOTTOM.y + 2,
			r: 10,
			fill: accentColor,
			'fill-opacity': 0.24,
			stroke: accentColor,
			'stroke-width': 1.1,
			filter: 'url(#muscle-glow)',
		});

		// Torso rígido con columna lumbar neutra resaltada
		const torsoGroup = svgEl('g', { id: 'deadlift-torso' });
		torsoGroup.append(
			svgEl('path', {
				d: 'M -10 4 C -11 -18, -9 -44, -7 -62 C -1 -68, 10 -66, 11 -56 C 11 -36, 10 -14, 9 4 C 5 10, -7 10, -10 4 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Línea de columna neutra (referencia técnica)
			svgEl('line', {
				x1: -4,
				y1: -4,
				x2: -3,
				y2: -58,
				stroke: 'rgba(229,226,225,0.3)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Cuello y cabeza alineados con la columna
			svgEl('line', {
				x1: 1,
				y1: -64,
				x2: 2,
				y2: -74,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 3,
				cy: -85,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 3. Resaltado muscular principal: Erectores espinales (zona lumbar/torácica) ----------
		const erectorGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const erectorShape = svgEl('path', {
			d: 'M -10 -4 C -12 -18, -11 -38, -8 -52 C -2 -51, -1 -38, -2 -20 C -2 -10, -4 -3, -10 -4 Z',
			fill: accentColor,
			'fill-opacity': 0.38,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const erectorFibers = svgEl('path', {
			d: 'M -8 -9 Q -9 -28 -6 -47 M -5 -11 Q -6 -28 -4 -45',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.48,
			'stroke-width': 0.9,
		});
		erectorGroup.append(erectorShape, erectorFibers);
		torsoGroup.append(erectorGroup);

		// Brazo extendido sujetando la barra
		const arm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 9.5,
			'stroke-linecap': 'round',
		});
		const armBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});

		const hipJoint = svgEl('circle', {
			r: 3.3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const kneeJoint = svgEl('circle', {
			r: 2.9,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.55)',
			'stroke-width': 1.1,
		});
		const shoulderJoint = svgEl('circle', {
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});

		athlete.append(
			backLeg,
			shin,
			shinBone,
			thigh,
			thighBone,
			foot,
			gluteGlow,
			torsoGroup,
			arm,
			armBone,
			hipJoint,
			kneeJoint,
			shoulderJoint,
		);
		svg.append(athlete);

		// ---------- 4. Barra y disco olímpico (toca el suelo al inicio) ----------
		const barbellGroup = svgEl('g', { id: 'deadlift-barbell' });
		barbellGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: PLATE_R,
				fill: 'rgba(20,20,20,0.9)',
				stroke: 'rgba(229,226,225,0.68)',
				'stroke-width': 2,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 14,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.58,
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 4,
				fill: '#e5e2e1',
				stroke: '#0e0e0e',
				'stroke-width': 1.2,
			}),
		);
		const plateText = svgEl('text', {
			x: 0,
			y: -15,
			'text-anchor': 'middle',
			fill: 'rgba(229,226,225,0.6)',
			'font-family': 'Space Mono, monospace',
			'font-size': 4.8,
			'font-weight': 700,
		});
		plateText.textContent = '20KG';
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
		viewTag.textContent = 'VISTA LATERAL · DESDE EL SUELO · PESO MUERTO CONVENCIONAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const lift = computeLift(t);

				const knee: Vec2 = {
					x: lerp(KNEE_BOTTOM.x, KNEE_TOP.x, lift),
					y: lerp(KNEE_BOTTOM.y, KNEE_TOP.y, lift),
				};
				const hip: Vec2 = {
					x: lerp(HIP_BOTTOM.x, HIP_TOP.x, lift),
					y: lerp(HIP_BOTTOM.y, HIP_TOP.y, lift),
				};
				const torsoDeg = lerp(TORSO_DEG_BOTTOM, TORSO_DEG_TOP, lift);
				const shoulder = shoulderFromHip(hip, torsoDeg);

				// La barra sube en línea vertical pegada a espinillas y muslos
				const hand: Vec2 = {
					x: lerp(BAR_X, BAR_X - 4, lift),
					y: lerp(BAR_BOTTOM_Y, barTopY, lift),
				};

				setAttrs(shin, { x1: knee.x, y1: knee.y });
				setAttrs(shinBone, { x1: knee.x, y1: knee.y });
				setAttrs(thigh, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(thighBone, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });

				backLeg.setAttribute(
					'd',
					`M ${(hip.x - 5).toFixed(1)} ${(hip.y + 1).toFixed(1)} L ${(knee.x - 5).toFixed(1)} ${(knee.y + 1).toFixed(1)} L ${ANKLE.x - 5} ${ANKLE.y}`,
				);

				torsoGroup.setAttribute(
					'transform',
					`translate(${hip.x.toFixed(1)} ${hip.y.toFixed(1)}) rotate(${torsoDeg.toFixed(1)})`,
				);

				setAttrs(arm, { x1: shoulder.x, y1: shoulder.y, x2: hand.x, y2: hand.y });
				setAttrs(armBone, { x1: shoulder.x, y1: shoulder.y, x2: hand.x, y2: hand.y });
				setAttrs(gluteGlow, { cx: hip.x - 6, cy: hip.y + 2 });

				barbellGroup.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(1)} ${hand.y.toFixed(1)})`,
				);

				// Activación máxima de erectores espinales al despegar la barra del suelo y mantener columna neutra
				const torqueFactor = Math.sin((torsoDeg * Math.PI) / 180);
				const phaseBoost =
					phase.id === 'concentric' ? 0.24 : phase.id === 'lockout' ? 0.1 : 0;
				const activation = clamp(0.24 + torqueFactor * 0.62 + phaseBoost, 0.24, 1);

				erectorShape.setAttribute('fill-opacity', (0.2 + activation * 0.68).toFixed(2));
				erectorShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				erectorFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.65).toFixed(2));
				gluteGlow.setAttribute('fill-opacity', (0.14 + activation * 0.42).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? -90 : 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${(hand.x + 31).toFixed(1)} ${hand.y.toFixed(1)}) rotate(${dirDeg})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'lockout');
			},
		};
	},
};
