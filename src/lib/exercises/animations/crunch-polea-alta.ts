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

// Geometría biomecánica (vista lateral, arrodillado frente a polea alta a la derecha)
const PULLEY: Vec2 = { x: 284, y: 52 };
const HIP: Vec2 = { x: 146, y: 162 };
const KNEE: Vec2 = { x: 186, y: 211 };
const ANKLE: Vec2 = { x: 120, y: 212 };

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'FLEXIÓN ESPINAL',
		start: 0,
		end: 0.42,
		cue: 'Enrolla la columna llevando las costillas hacia la pelvis y los codos hacia las rodillas sin mover la cadera.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Exhala por completo abajo y aprieta el recto abdominal manteniendo la cuerda pegada junto a la cabeza.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.88,
		cue: 'Desenrolla el tronco vértebra a vértebra controlando la tracción del cable sin hiperextender la zona lumbar.',
		emphasis: 'secondary',
	},
	{
		id: 'start',
		label: 'EXTENSIÓN NEUTRA',
		start: 0.88,
		end: 1.0,
		cue: 'Mantén tensión constante en el abdomen arriba antes de iniciar la siguiente flexión.',
		emphasis: 'neutral',
	},
];

/** 0 = tronco erguido con ligera inclinación inicial, 1 = flexión espinal máxima */
function computeCurl(t: number): number {
	if (t < 0.42) return easeInOutCubic(t / 0.42);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutSine((t - 0.56) / 0.32);
	return 0;
}

export const crunchPoleaAltaAnimation: ExerciseAnimation = {
	id: 'crunch-polea-alta',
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
			'Animación biomecánica de crunch en polea alta con cuerda en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Colchoneta y torre de polea alta ----------
		const equipment = svgEl('g', { id: 'cable-crunch-equipment' });
		equipment.append(
			// Colchoneta para rodillas
			svgEl('rect', {
				x: 98,
				y: FLOOR_Y - 5,
				width: 112,
				height: 5,
				rx: 2,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 0.9,
			}),
			// Torre vertical de polea
			svgEl('rect', {
				x: 298,
				y: 34,
				width: 12,
				height: FLOOR_Y - 34,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 282,
				y: FLOOR_Y - 6,
				width: 44,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			svgEl('line', {
				x1: 298,
				y1: PULLEY.y,
				x2: PULLEY.x,
				y2: PULLEY.y,
				stroke: '#353534',
				'stroke-width': 4,
			}),
			svgEl('circle', {
				cx: PULLEY.x,
				cy: PULLEY.y,
				r: 7,
				fill: '#242424',
				stroke: accentColor,
				'stroke-opacity': 0.7,
				'stroke-width': 1.3,
			}),
			svgEl('circle', { cx: PULLEY.x, cy: PULLEY.y, r: 2.2, fill: '#e5e2e1' }),
		);

		const weightStack = svgEl('g', { id: 'cable-crunch-weight-stack' });
		for (let i = 0; i < 5; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 293,
					y: 164 + i * 7.2,
					width: 22,
					height: 5.2,
					fill: '#2a2a2a',
					stroke: 'rgba(255,255,255,0.2)',
					'stroke-width': 0.7,
				}),
			);
		}
		equipment.append(weightStack);
		svg.append(equipment);

		// ---------- 2. Guía de arco de flexión espinal ----------
		svg.append(
			svgEl('path', {
				d: 'M 192 92 Q 214 128 206 168',
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.34,
				'stroke-width': 1.35,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: 192, cy: 92, r: 2.2, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: 206, cy: 168, r: 2.5, fill: '#abd600', opacity: 0.75 }),
		);

		// ---------- 3. Cable y cuerda ----------
		const cableLine = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: 194,
			y2: 92,
			stroke: 'rgba(229,226,225,0.72)',
			'stroke-width': 1.4,
		});
		const ropeHandle = svgEl('g', { id: 'cable-crunch-rope' });
		ropeHandle.append(
			svgEl('line', {
				x1: -2,
				y1: -8,
				x2: 2,
				y2: 7,
				stroke: '#d4d4d4',
				'stroke-width': 4,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: -2,
				cy: -9,
				r: 3,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: 2,
				cy: 8,
				r: 3,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.2,
			}),
		);
		svg.append(cableLine);

		// ---------- 4. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-cable-crunch' });

		// Tren inferior fijo (cadera fija, rodillas en colchoneta)
		athlete.append(
			svgEl('path', {
				d: `M ${HIP.x} ${HIP.y} L ${KNEE.x} ${KNEE.y} L ${ANKLE.x} ${ANKLE.y}`,
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 14,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: `M ${HIP.x} ${HIP.y} L ${KNEE.x} ${KNEE.y} L ${ANKLE.x} ${ANKLE.y}`,
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Pie apoyado atrás
			svgEl('path', {
				d: `M ${ANKLE.x} ${ANKLE.y - 4} L ${ANKLE.x - 14} ${ANKLE.y + 4} L ${ANKLE.x - 6} ${ANKLE.y + 7}`,
				fill: 'none',
				stroke: '#2b2b2b',
				'stroke-width': 7,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Marcador de cadera fija (ancla)
			svgEl('circle', {
				cx: HIP.x,
				cy: HIP.y,
				r: 3.2,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.55)',
				'stroke-width': 1.2,
			}),
			svgEl('circle', {
				cx: KNEE.x,
				cy: KNEE.y,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// Torso dinámico (se flexiona en arco espinal)
		const torsoPath = svgEl('path', {
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});
		const spineGuide = svgEl('path', {
			fill: 'none',
			stroke: 'rgba(229,226,225,0.26)',
			'stroke-width': 1.1,
			'stroke-dasharray': '3 3',
		});

		// Resaltado muscular: RECTO ABDOMINAL (cara anterior del tronco)
		const absGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const absShape = svgEl('path', {
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const absFibers = svgEl('path', {
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.48,
			'stroke-width': 0.9,
		});
		absGroup.append(absShape, absFibers);

		// Cuello y cabeza dinámicos
		const neckLine = svgEl('line', {
			stroke: '#2a2a2a',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const headCircle = svgEl('circle', {
			r: 12,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Brazo sujetando la cuerda junto a la cabeza
		const upperArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 10,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const forearm = svgEl('line', {
			stroke: '#292929',
			'stroke-width': 8.2,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});
		const shoulderJoint = svgEl('circle', {
			r: 3,
			fill: '#0e0e0e',
			stroke: '#e5e2e1',
			'stroke-width': 1.2,
		});
		const elbowJoint = svgEl('circle', {
			r: 3,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			torsoPath,
			spineGuide,
			absGroup,
			neckLine,
			headCircle,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete, ropeHandle);

		// ---------- 5. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · POLEA ALTA · FLEXIÓN ESPINAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const curl = computeCurl(t);

				// Hombro describe arco de flexión espinal (cadera fija)
				const shoulder: Vec2 = {
					x: lerp(164, 198, curl),
					y: lerp(104, 146, curl) - Math.sin(curl * Math.PI) * 5,
				};

				// Puntos de control de columna (espalda se redondea al flexionar)
				const backCtrl: Vec2 = {
					x: lerp(136, 152, curl),
					y: lerp(130, 118, curl),
				};
				const frontCtrl: Vec2 = {
					x: lerp(168, 178, curl),
					y: lerp(136, 156, curl),
				};

				// Contorno del torso
				const hipBack: Vec2 = { x: HIP.x - 10, y: HIP.y - 2 };
				const hipFront: Vec2 = { x: HIP.x + 12, y: HIP.y + 4 };
				const shBack: Vec2 = { x: shoulder.x - 10, y: shoulder.y - 4 };
				const shFront: Vec2 = { x: shoulder.x + 10, y: shoulder.y + 6 };

				torsoPath.setAttribute(
					'd',
					[
						`M ${hipBack.x.toFixed(1)} ${hipBack.y.toFixed(1)}`,
						`Q ${backCtrl.x.toFixed(1)} ${backCtrl.y.toFixed(1)} ${shBack.x.toFixed(1)} ${shBack.y.toFixed(1)}`,
						`L ${shFront.x.toFixed(1)} ${shFront.y.toFixed(1)}`,
						`Q ${frontCtrl.x.toFixed(1)} ${frontCtrl.y.toFixed(1)} ${hipFront.x.toFixed(1)} ${hipFront.y.toFixed(1)}`,
						'Z',
					].join(' '),
				);

				spineGuide.setAttribute(
					'd',
					`M ${(HIP.x - 5).toFixed(1)} ${HIP.y.toFixed(1)} Q ${(backCtrl.x + 5).toFixed(1)} ${(backCtrl.y + 3).toFixed(1)} ${(shoulder.x - 4).toFixed(1)} ${shoulder.y.toFixed(1)}`,
				);

				// Recto abdominal (borde anterior del torso)
				const absTop: Vec2 = {
					x: lerp(shFront.x - 2, shFront.x - 3, curl),
					y: lerp(shFront.y + 7, shFront.y + 3, curl),
				};
				const absBot: Vec2 = { x: hipFront.x - 1, y: hipFront.y - 5 };
				const absInnerCtrl: Vec2 = {
					x: frontCtrl.x - 10,
					y: frontCtrl.y - 2,
				};
				absShape.setAttribute(
					'd',
					[
						`M ${absTop.x.toFixed(1)} ${absTop.y.toFixed(1)}`,
						`Q ${(frontCtrl.x + 2).toFixed(1)} ${(frontCtrl.y + 1).toFixed(1)} ${absBot.x.toFixed(1)} ${absBot.y.toFixed(1)}`,
						`Q ${absInnerCtrl.x.toFixed(1)} ${absInnerCtrl.y.toFixed(1)} ${absTop.x.toFixed(1)} ${absTop.y.toFixed(1)}`,
						'Z',
					].join(' '),
				);

				// Segmentos del recto abdominal (se acercan al contraer)
				const seg1x = lerp(absTop.x, absBot.x, 0.32);
				const seg1y = lerp(absTop.y, absBot.y, 0.32);
				const seg2x = lerp(absTop.x, absBot.x, 0.64);
				const seg2y = lerp(absTop.y, absBot.y, 0.64);
				absFibers.setAttribute(
					'd',
					[
						`M ${(seg1x - 5).toFixed(1)} ${(seg1y - 2).toFixed(1)} L ${(seg1x + 3).toFixed(1)} ${(seg1y + 1).toFixed(1)}`,
						`M ${(seg2x - 5).toFixed(1)} ${(seg2y - 2).toFixed(1)} L ${(seg2x + 3).toFixed(1)} ${(seg2y + 1).toFixed(1)}`,
					].join(' '),
				);

				// Cuello y cabeza siguiendo la flexión
				const headAngle = lerp(-0.95, 0.35, curl);
				const neckEnd: Vec2 = {
					x: shoulder.x + Math.cos(headAngle) * 12,
					y: shoulder.y + Math.sin(headAngle) * 12,
				};
				const headCenter: Vec2 = {
					x: shoulder.x + Math.cos(headAngle) * 24,
					y: shoulder.y + Math.sin(headAngle) * 24,
				};
				setAttrs(neckLine, { x1: shoulder.x, y1: shoulder.y, x2: neckEnd.x, y2: neckEnd.y });
				setAttrs(headCircle, { cx: headCenter.x, cy: headCenter.y });

				// Codo baja hacia la rodilla; mano sostiene cuerda pegada junto a la cabeza
				const elbow: Vec2 = {
					x: lerp(196, 206, curl),
					y: lerp(120, 176, curl),
				};
				const hand: Vec2 = {
					x: headCenter.x + lerp(10, 6, curl),
					y: headCenter.y + lerp(2, -4, curl),
				};

				setAttrs(upperArm, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x1: shoulder.x, y1: shoulder.y, x2: elbow.x, y2: elbow.y });
				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(shoulderJoint, { cx: shoulder.x, cy: shoulder.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				// Cable, cuerda y pila de pesas
				setAttrs(cableLine, { x2: hand.x, y2: hand.y });
				const ropeAngle = lerp(24, 52, curl);
				ropeHandle.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${ropeAngle.toFixed(1)})`,
				);
				const stackLift = -lerp(0, 42, curl);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				// Activación del recto abdominal
				const peakBoost = phase.id === 'peak' ? 0.18 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.24 + curl * 0.64 + peakBoost, 0.24, 1);
				absShape.setAttribute('fill-opacity', (0.2 + activation * 0.66).toFixed(2));
				absShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				absFibers.setAttribute('stroke-opacity', (0.24 + activation * 0.62).toFixed(2));

				// Vector de fuerza
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const dirDeg = isConc ? 98 : -82;
					forceArrow.setAttribute(
						'transform',
						`translate(${(elbow.x + 22).toFixed(1)} ${(elbow.y - 6).toFixed(1)}) rotate(${dirDeg})`,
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
