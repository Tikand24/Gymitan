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

// Geometría biomecánica (vista lateral colgado en barra fija, mirando a la derecha)
const BAR: Vec2 = { x: 158, y: 38 };
const SHOULDER: Vec2 = { x: 158, y: 78 };
const THIGH_LEN = 38;
const SHIN_LEN = 36;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'ELEVACIÓN',
		start: 0,
		end: 0.42,
		cue: 'Eleva las piernas juntas superando los 90° e inicia la retroversión pélvica enrollando la pelvis hacia el pecho.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'RETROVERSIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Pausa arriba con la pelvis curvada hacia adelante exprimiendo la porción inferior del recto abdominal.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Desciende despacio frenando la inercia para evitar cualquier balanceo del torso.',
		emphasis: 'secondary',
	},
	{
		id: 'hang',
		label: 'SUSPENSIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Mantén hombros activos y piernas quietas en vertical antes de iniciar la siguiente repetición.',
		emphasis: 'neutral',
	},
];

/** 0 = colgado vertical, 1 = piernas elevadas >90° con retroversión pélvica */
function computeLift(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const elevacionesPiernasBarraAnimation: ExerciseAnimation = {
	id: 'elevaciones-piernas-barra',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.49,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de elevaciones de piernas colgado en barra en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Estructura de barra fija (vista lateral) ----------
		const rack = svgEl('g', { id: 'hanging-leg-raise-rack' });
		rack.append(
			// Poste vertical trasero
			svgEl('rect', {
				x: 112,
				y: 32,
				width: 11,
				height: FLOOR_Y - 32,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Base en el suelo
			svgEl('rect', {
				x: 96,
				y: FLOOR_Y - 6,
				width: 56,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Brazo voladizo hacia la barra
			svgEl('line', {
				x1: 123,
				y1: BAR.y,
				x2: BAR.x,
				y2: BAR.y,
				stroke: '#353534',
				'stroke-width': 5,
			}),
			svgEl('line', {
				x1: 123,
				y1: BAR.y + 18,
				x2: BAR.x - 10,
				y2: BAR.y + 2,
				stroke: '#2a2a2a',
				'stroke-width': 3.5,
			}),
			// Sección transversal de la barra
			svgEl('circle', {
				cx: BAR.x,
				cy: BAR.y,
				r: 5.5,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.5)',
				'stroke-width': 1.3,
			}),
		);
		svg.append(rack);

		// ---------- 2. Guía de arco de elevación (>90°) ----------
		svg.append(
			svgEl('path', {
				d: 'M 164 206 A 74 74 0 0 0 228 106',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.35,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: 164, cy: 206, r: 2.2, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: 228, cy: 106, r: 2.5, fill: '#abd600', opacity: 0.75 }),
		);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-hanging-leg-raise' });

		// Brazo extendido sujetando la barra (fijo)
		athlete.append(
			svgEl('line', {
				x1: SHOULDER.x,
				y1: SHOULDER.y,
				x2: BAR.x,
				y2: BAR.y,
				stroke: '#2b2b2b',
				'stroke-width': 9.5,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: SHOULDER.x,
				y1: SHOULDER.y,
				x2: BAR.x,
				y2: BAR.y,
				stroke: 'rgba(229,226,225,0.42)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			// Puño sobre la barra
			svgEl('circle', {
				cx: BAR.x,
				cy: BAR.y,
				r: 4.5,
				fill: '#232323',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
			// Cuello y cabeza (ligeramente adelantada mirando al frente)
			svgEl('line', {
				x1: SHOULDER.x + 2,
				y1: SHOULDER.y - 4,
				x2: SHOULDER.x + 6,
				y2: SHOULDER.y - 12,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: SHOULDER.x + 8,
				cy: SHOULDER.y - 23,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Torso dinámico (parte inferior se curva hacia adelante por retroversión pélvica)
		const torsoPath = svgEl('path', {
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Resaltado muscular: RECTO ABDOMINAL INFERIOR
		const lowerAbsGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const lowerAbsShape = svgEl('path', {
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const lowerAbsFibers = svgEl('path', {
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.48,
			'stroke-width': 0.9,
		});
		lowerAbsGroup.append(lowerAbsShape, lowerAbsFibers);

		// Piernas articuladas (muslo + pantorrilla + pie)
		const thigh = svgEl('line', {
			stroke: '#262626',
			'stroke-width': 13.5,
			'stroke-linecap': 'round',
		});
		const thighBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.3)',
			'stroke-width': 1.15,
			'stroke-linecap': 'round',
		});
		const shin = svgEl('line', {
			stroke: '#242424',
			'stroke-width': 11,
			'stroke-linecap': 'round',
		});
		const shinBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.34)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});
		const footLine = svgEl('line', {
			stroke: '#2b2b2b',
			'stroke-width': 7.5,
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
		const hipJoint = svgEl('circle', {
			r: 3.1,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});
		const kneeJoint = svgEl('circle', {
			r: 2.8,
			fill: '#0e0e0e',
			stroke: 'rgba(229,226,225,0.45)',
			'stroke-width': 1,
		});

		athlete.append(
			torsoPath,
			lowerAbsGroup,
			thigh,
			thighBone,
			shin,
			shinBone,
			footLine,
			shoulderJoint,
			hipJoint,
			kneeJoint,
		);
		svg.append(athlete);

		// ---------- 4. Vector de fuerza ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowPath = svgEl('path', {
			d: 'M -10 0 L 10 0 M 4 -4.5 L 10 0 L 4 4.5',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 1.9,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowPath);
		svg.append(forceArrow);

		// ---------- 5. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor);

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA LATERAL · BARRA FIJA · RECTO ABDOMINAL INFERIOR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const lift = computeLift(t);

				// Retroversión pélvica en la parte superior del recorrido (curl lumbar/pélvico)
				const pelvicCurl = clamp((lift - 0.35) / 0.65, 0, 1);
				const hip: Vec2 = {
					x: lerp(158, 174, pelvicCurl),
					y: lerp(134, 126, pelvicCurl),
				};

				// Contorno del torso con curva pélvica inferior
				const backCtrl: Vec2 = {
					x: lerp(146, 149, pelvicCurl),
					y: lerp(108, 114, pelvicCurl),
				};
				const frontCtrl: Vec2 = {
					x: lerp(169, 176, pelvicCurl),
					y: lerp(108, 110, pelvicCurl),
				};
				torsoPath.setAttribute(
					'd',
					[
						`M ${SHOULDER.x - 10} ${SHOULDER.y}`,
						`Q ${backCtrl.x.toFixed(1)} ${backCtrl.y.toFixed(1)} ${(hip.x - 10).toFixed(1)} ${(hip.y + 4).toFixed(1)}`,
						`L ${(hip.x + 9).toFixed(1)} ${(hip.y + 2).toFixed(1)}`,
						`Q ${frontCtrl.x.toFixed(1)} ${frontCtrl.y.toFixed(1)} ${SHOULDER.x + 11} ${SHOULDER.y + 4}`,
						'Z',
					].join(' '),
				);

				// Recto abdominal inferior (zona umbilical a pubis en cara anterior)
				const absTop: Vec2 = {
					x: lerp(167, 172, pelvicCurl),
					y: lerp(106, 104, pelvicCurl),
				};
				const absBot: Vec2 = {
					x: hip.x + 8,
					y: hip.y,
				};
				lowerAbsShape.setAttribute(
					'd',
					[
						`M ${absTop.x.toFixed(1)} ${absTop.y.toFixed(1)}`,
						`Q ${(absTop.x + 3).toFixed(1)} ${((absTop.y + absBot.y) / 2).toFixed(1)} ${absBot.x.toFixed(1)} ${absBot.y.toFixed(1)}`,
						`L ${(absBot.x - 9).toFixed(1)} ${(absBot.y + 1).toFixed(1)}`,
						`Q ${(absTop.x - 7).toFixed(1)} ${((absTop.y + absBot.y) / 2).toFixed(1)} ${(absTop.x - 8).toFixed(1)} ${absTop.y.toFixed(1)}`,
						'Z',
					].join(' '),
				);
				const fMidY = (absTop.y + absBot.y) / 2;
				const fMidX = (absTop.x + absBot.x) / 2 - 4;
				lowerAbsFibers.setAttribute(
					'd',
					[
						`M ${(absTop.x - 4).toFixed(1)} ${(absTop.y + 3).toFixed(1)} Q ${(fMidX + 1).toFixed(1)} ${fMidY.toFixed(1)} ${(absBot.x - 4).toFixed(1)} ${(absBot.y - 2).toFixed(1)}`,
						`M ${(fMidX - 3).toFixed(1)} ${fMidY.toFixed(1)} L ${(fMidX + 4).toFixed(1)} ${(fMidY - 1).toFixed(1)}`,
					].join(' '),
				);

				// Ángulo de las piernas: de 88° (colgando abajo) a -22° (por encima de la horizontal)
				const thighAngle = lerp(Math.PI * 0.49, -0.36, lift);
				const kneeBend = lerp(0.06, 0.14, lift); // rodillas casi extendidas con ligera flexión natural
				const shinAngle = thighAngle + kneeBend;

				const knee: Vec2 = {
					x: hip.x + Math.cos(thighAngle) * THIGH_LEN,
					y: hip.y + Math.sin(thighAngle) * THIGH_LEN,
				};
				const ankle: Vec2 = {
					x: knee.x + Math.cos(shinAngle) * SHIN_LEN,
					y: knee.y + Math.sin(shinAngle) * SHIN_LEN,
				};
				const toe: Vec2 = {
					x: ankle.x + Math.cos(shinAngle - 0.55) * 12,
					y: ankle.y + Math.sin(shinAngle - 0.55) * 12,
				};

				setAttrs(thigh, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(thighBone, { x1: hip.x, y1: hip.y, x2: knee.x, y2: knee.y });
				setAttrs(shin, { x1: knee.x, y1: knee.y, x2: ankle.x, y2: ankle.y });
				setAttrs(shinBone, { x1: knee.x, y1: knee.y, x2: ankle.x, y2: ankle.y });
				setAttrs(footLine, { x1: ankle.x, y1: ankle.y, x2: toe.x, y2: toe.y });

				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });

				// Activación del recto abdominal inferior
				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.2 + lift * 0.68 + peakBoost, 0.2, 1);
				lowerAbsShape.setAttribute('fill-opacity', (0.2 + activation * 0.66).toFixed(2));
				lowerAbsShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				lowerAbsFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				// Vector tangencial al arco de elevación
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const tangentDeg = ((thighAngle - Math.PI / 2) * 180) / Math.PI;
					const dirDeg = isConc ? tangentDeg : tangentDeg + 180;
					const arrowPos: Vec2 = {
						x: ankle.x + Math.cos(thighAngle) * 16,
						y: ankle.y + Math.sin(thighAngle) * 16,
					};
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${dirDeg.toFixed(1)})`,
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
