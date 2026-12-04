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

// Geometría biomecánica (vista lateral, banco Scott / predicador a 45°)
const SHOULDER: Vec2 = { x: 184, y: 100 };
const ELBOW: Vec2 = { x: 214, y: 130 }; // Fijo sobre el almohadón inclinado
const FOREARM_LEN = 38;

// Rango seguro: sin hiperextensión total del codo en el punto bajo
const ANGLE_EXTENDED = 36;
const ANGLE_CURLED = -86;

const PHASES: ExercisePhase[] = [
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Flexiona con el brazo pegado al almohadón aislando la cabeza corta del bíceps.',
		emphasis: 'primary',
	},
	{
		id: 'squeeze',
		label: 'CONTRACCIÓN',
		start: 0.42,
		end: 0.56,
		cue: 'Aprieta arriba sin despegar los codos ni levantar el pecho del soporte.',
		emphasis: 'primary',
	},
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0.56,
		end: 0.9,
		cue: 'Desciende con control resistiendo el peso a lo largo de la fase negativa.',
		emphasis: 'secondary',
	},
	{
		id: 'bottom',
		label: 'CONTROL INFERIOR',
		start: 0.9,
		end: 1.0,
		cue: 'Evita bloquear completamente el codo abajo para proteger el tendón distal del bíceps.',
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

export const curlBancoScottAnimation: ExerciseAnimation = {
	id: 'curl-banco-scott',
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
			'Animación biomecánica de curl en banco Scott o predicador en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco Scott / Predicador ----------
		const bench = svgEl('g', { id: 'scott-bench' });
		bench.append(
			// Base de suelo
			svgEl('rect', {
				x: 112,
				y: FLOOR_Y - 6,
				width: 146,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Columna del asiento
			svgEl('rect', {
				x: 136,
				y: 168,
				width: 8,
				height: FLOOR_Y - 174,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.15)',
				'stroke-width': 1,
			}),
			// Asiento acolchado
			svgEl('rect', {
				x: 116,
				y: 158,
				width: 50,
				height: 11,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.24)',
				'stroke-width': 1.2,
			}),
			// Columna frontal del predicador
			svgEl('rect', {
				x: 214,
				y: 136,
				width: 8,
				height: FLOOR_Y - 142,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Gancho reposabarra
			svgEl('path', {
				d: 'M 222 146 L 238 146 L 238 153 L 232 153 L 232 150 L 222 150 Z',
				fill: '#353534',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 0.8,
			}),
			// Almohadón inclinado a 45° (soporte estricto de brazos)
			svgEl('path', {
				d: 'M 185 113 L 195 103 L 236 144 L 226 154 Z',
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.26)',
				'stroke-width': 1.2,
				'stroke-linejoin': 'round',
			}),
			// Línea de apoyo superior del almohadón
			svgEl('line', {
				x1: 194,
				y1: 105,
				x2: 234,
				y2: 145,
				stroke: accentColor,
				'stroke-opacity': 0.35,
				'stroke-width': 1.1,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guía de trayectoria ----------
		const pBottom = polar(ELBOW, FOREARM_LEN, ANGLE_EXTENDED);
		const pTop = polar(ELBOW, FOREARM_LEN, ANGLE_CURLED);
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

		// ---------- 3. Silueta del atleta sentado en banco Scott ----------
		const athlete = svgEl('g', { id: 'athlete-scott' });
		athlete.append(
			// Pierna apoyada firmemente en el suelo
			svgEl('path', {
				d: 'M 142 156 Q 168 156 184 170 L 178 213',
				fill: 'none',
				stroke: '#252525',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 142 156 Q 168 156 184 170 L 178 213',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.25)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 171 213 L 185 213 L 200 217 L 200 220 L 170 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			// Cabeza y cuello ligeramente inclinados sobre el almohadón
			svgEl('line', {
				x1: 184,
				y1: 92,
				x2: 192,
				y2: 83,
				stroke: '#2a2a2a',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 197,
				cy: 74,
				r: 12,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Torso apoyado contra el borde superior del predicador
			svgEl('path', {
				d: [
					'M 176 92',
					'C 186 90, 194 98, 190 112',
					'C 182 128, 168 146, 152 158',
					'C 142 160, 134 156, 135 147',
					'C 145 128, 160 108, 176 92 Z',
				].join(' '),
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Brazo fijado al almohadón + bíceps (cabeza corta) ----------
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW.x,
			y2: ELBOW.y,
			stroke: '#2c2c2c',
			'stroke-width': 11,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: ELBOW.x,
			y2: ELBOW.y,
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
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: pBottom.x,
			y2: pBottom.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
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
			cx: ELBOW.x,
			cy: ELBOW.y,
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
		svg.append(athlete);

		// ---------- 5. Barra Z ----------
		const barGroup = svgEl('g', { id: 'scott-bar' });
		barGroup.append(
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 15,
				fill: 'rgba(18, 18, 18, 0.82)',
				stroke: 'rgba(229, 226, 225, 0.6)',
				'stroke-width': 1.9,
			}),
			svgEl('circle', {
				cx: 0,
				cy: 0,
				r: 9.5,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1,
				'stroke-dasharray': '6 4',
			}),
			svgEl('circle', { cx: 0, cy: 0, r: 3.2, fill: '#e5e2e1' }),
		);
		svg.append(barGroup);

		// ---------- 6. Vector de fuerza tangencial ----------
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
		viewTag.textContent = 'VISTA LATERAL · BANCO SCOTT · CABEZA CORTA';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const flex = computeFlexion(t);
				const angleDeg = lerp(ANGLE_EXTENDED, ANGLE_CURLED, flex);
				const hand = polar(ELBOW, FOREARM_LEN, angleDeg);

				setAttrs(forearm, { x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x2: hand.x, y2: hand.y });
				barGroup.setAttribute('transform', `translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`);

				// Vientre muscular del bíceps sobre la cara antero-superior del brazo a 45°
				const bulge = lerp(4, 9.5, flex);
				const midX = (SHOULDER.x + ELBOW.x) / 2;
				const midY = (SHOULDER.y + ELBOW.y) / 2;
				// Normal perpendicular hacia arriba-derecha (+0.707, -0.707)
				const nx = 0.707;
				const ny = -0.707;
				bicepShape.setAttribute(
					'd',
					`M ${(SHOULDER.x + 5).toFixed(1)} ${(SHOULDER.y + 4).toFixed(1)} Q ${(midX + nx * (bulge + 4)).toFixed(1)} ${(midY + ny * (bulge + 4)).toFixed(1)} ${(ELBOW.x - 3).toFixed(1)} ${(ELBOW.y - 4).toFixed(1)} Q ${(midX + nx * 1.5).toFixed(1)} ${(midY + ny * 1.5).toFixed(1)} ${(SHOULDER.x + 5).toFixed(1)} ${(SHOULDER.y + 4).toFixed(1)} Z`,
				);
				bicepFiber.setAttribute(
					'd',
					`M ${(SHOULDER.x + 7).toFixed(1)} ${(SHOULDER.y + 5).toFixed(1)} Q ${(midX + nx * (bulge * 0.7 + 2)).toFixed(1)} ${(midY + ny * (bulge * 0.7 + 2)).toFixed(1)} ${(ELBOW.x - 5).toFixed(1)} ${(ELBOW.y - 6).toFixed(1)}`,
				);

				// En banco Scott la tensión es alta ya desde la parte baja del recorrido
				const squeezeBoost = phase.id === 'squeeze' ? 0.14 : phase.id === 'concentric' ? 0.12 : 0;
				const activation = clamp(0.28 + flex * 0.62 + squeezeBoost, 0.28, 1);
				bicepShape.setAttribute('fill-opacity', (0.2 + activation * 0.65).toFixed(2));
				bicepShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				bicepFiber.setAttribute('stroke-opacity', (0.2 + activation * 0.65).toFixed(2));

				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = polar(ELBOW, FOREARM_LEN + 23, angleDeg);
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
