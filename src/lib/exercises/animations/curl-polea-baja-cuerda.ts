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

// Geometría biomecánica (vista lateral, polea baja a la derecha con tensión continua)
const SHOULDER: Vec2 = { x: 152, y: 86 };
const ELBOW_BASE: Vec2 = { x: 156, y: 126 };
const FOREARM_LEN = 38;
const PULLEY: Vec2 = { x: 294, y: 202 };

const ANGLE_EXTENDED = 66;
const ANGLE_CURLED = -56;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Tracciona la cuerda hacia arriba manteniendo los codos fijos y el cable siempre tenso.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Separa ligeramente los extremos de la cuerda en la cima para maximizar el estímulo.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Controla el descenso sintiendo la tensión constante que ofrece la polea baja.',
		emphasis: 'secondary',
	},
	{
		id: 'tension',
		label: 'TENSIÓN INFERIOR',
		start: 0.9,
		end: 1.0,
		cue: 'A diferencia del peso libre, el cable mantiene carga activa incluso abajo.',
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

export const curlPoleaBajaCuerdaAnimation: ExerciseAnimation = {
	id: 'curl-polea-baja-cuerda',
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
			'Animación biomecánica de curl en polea baja con cuerda en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Torre de polea baja ----------
		const tower = svgEl('g', { id: 'low-pulley-tower' });
		tower.append(
			// Columna vertical
			svgEl('rect', {
				x: 304,
				y: 34,
				width: 12,
				height: FLOOR_Y - 34,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Base de suelo
			svgEl('rect', {
				x: 288,
				y: FLOOR_Y - 6,
				width: 44,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Soporte de polea baja
			svgEl('line', {
				x1: 304,
				y1: PULLEY.y,
				x2: PULLEY.x,
				y2: PULLEY.y,
				stroke: '#353534',
				'stroke-width': 4,
			}),
			// Rueda de polea baja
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

		// Bloques de placas animados
		const weightStack = svgEl('g', { id: 'cable-weight-stack' });
		for (let i = 0; i < 5; i++) {
			weightStack.append(
				svgEl('rect', {
					x: 299,
					y: 160 + i * 7.5,
					width: 22,
					height: 5.5,
					fill: '#2a2a2a',
					stroke: 'rgba(255,255,255,0.2)',
					'stroke-width': 0.7,
				}),
			);
		}
		tower.append(weightStack);
		svg.append(tower);

		// ---------- 2. Guía de arco de flexión ----------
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
			svgEl('circle', { cx: pBottom.x, cy: pBottom.y, r: 2.3, fill: accentColor, opacity: 0.55 }),
			svgEl('circle', { cx: pTop.x, cy: pTop.y, r: 2.5, fill: '#abd600', opacity: 0.72 }),
		);

		// ---------- 3. Cable tenso y accesorio de cuerda ----------
		const cableLine = svgEl('line', {
			x1: PULLEY.x,
			y1: PULLEY.y,
			x2: pBottom.x,
			y2: pBottom.y,
			stroke: 'rgba(229,226,225,0.72)',
			'stroke-width': 1.4,
		});
		const ropeHandle = svgEl('g', { id: 'rope-handle' });
		ropeHandle.append(
			svgEl('line', {
				x1: 0,
				y1: -7,
				x2: 0,
				y2: 7,
				stroke: '#d4d4d4',
				'stroke-width': 4.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 0,
				cy: 8.5,
				r: 3.5,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
			svgEl('circle', {
				cx: 0,
				cy: -8.5,
				r: 3.5,
				fill: '#1b1b1b',
				stroke: '#abd600',
				'stroke-width': 1.3,
			}),
		);
		svg.append(cableLine);

		// ---------- 4. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-cable-curl' });
		athlete.append(
			svgEl('path', {
				d: 'M 146 146 L 142 182 L 138 214',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 12,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('line', {
				x1: 152,
				y1: 72,
				x2: 154,
				y2: 82,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 154,
				cy: 59,
				r: 12.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: [
					'M 142 82',
					'C 152 79, 164 83, 166 96',
					'C 166 114, 163 130, 160 146',
					'C 153 151, 142 150, 139 142',
					'C 138 122, 138 100, 142 82 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			svgEl('path', {
				d: 'M 150 146 L 154 182 L 150 213',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 13.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 150 146 L 154 182 L 150 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 143 213 L 157 213 L 172 217 L 172 220 L 142 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			svgEl('circle', {
				cx: 154,
				cy: 182,
				r: 2.8,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// Brazo + bíceps y braquial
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
			forearm,
			forearmBone,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete, ropeHandle);

		// ---------- 5. Vector de fuerza ----------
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
		viewTag.textContent = 'VISTA LATERAL · POLEA BAJA · TENSIÓN CONSTANTE';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const flex = computeFlexion(t);
				const elbow: Vec2 = {
					x: ELBOW_BASE.x + lerp(0, 2, flex),
					y: ELBOW_BASE.y - lerp(0, 1.5, flex),
				};
				const angleDeg = lerp(ANGLE_EXTENDED, ANGLE_CURLED, flex);
				const hand = polar(elbow, FOREARM_LEN, angleDeg);

				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });

				// Cable tenso y desplazamiento del bloque de placas
				setAttrs(cableLine, { x2: hand.x, y2: hand.y });
				ropeHandle.setAttribute(
					'transform',
					`translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)}) rotate(${angleDeg.toFixed(1)})`,
				);
				const stackLift = -lerp(0, 32, flex);
				weightStack.setAttribute('transform', `translate(0 ${stackLift.toFixed(1)})`);

				const bulge = lerp(4.5, 9.5, flex);
				const midX = (SHOULDER.x + elbow.x) / 2;
				const midY = (SHOULDER.y + elbow.y) / 2;
				bicepShape.setAttribute(
					'd',
					`M ${(SHOULDER.x + 2).toFixed(1)} ${(SHOULDER.y + 6).toFixed(1)} Q ${(midX + bulge + 3).toFixed(1)} ${midY.toFixed(1)} ${(elbow.x + 2).toFixed(1)} ${(elbow.y - 5).toFixed(1)} Q ${(midX + 1).toFixed(1)} ${midY.toFixed(1)} ${(SHOULDER.x + 2).toFixed(1)} ${(SHOULDER.y + 6).toFixed(1)} Z`,
				);
				bicepFiber.setAttribute(
					'd',
					`M ${(SHOULDER.x + 3.5).toFixed(1)} ${(SHOULDER.y + 10).toFixed(1)} Q ${(midX + bulge * 0.7 + 2).toFixed(1)} ${midY.toFixed(1)} ${(elbow.x + 3).toFixed(1)} ${(elbow.y - 9).toFixed(1)}`,
				);

				// Tensión constante alta gracias a la línea de tracción de la polea baja
				const squeezeBoost = phase.id === 'squeeze' ? 0.14 : phase.id === 'concentric' ? 0.1 : 0;
				const activation = clamp(0.34 + flex * 0.56 + squeezeBoost, 0.34, 1);
				bicepShape.setAttribute('fill-opacity', (0.24 + activation * 0.62).toFixed(2));
				bicepShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				bicepFiber.setAttribute('stroke-opacity', (0.24 + activation * 0.62).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polar(elbow, FOREARM_LEN + 22, angleDeg);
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
