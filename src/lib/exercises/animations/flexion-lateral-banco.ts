import {
	clamp,
	createTensionMeter,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	svgEl,
	type Vec2,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista frontal del atleta de costado sobre banco de hiperextensiones 45°)
const HIP: Vec2 = { x: 184, y: 128 };
const ANKLE: Vec2 = { x: 94, y: 196 };

// Ángulo del torso respecto a la horizontal derecha (0° = horizontal, -36° = alineado con banco, +28° = flexión lateral hacia abajo)
const TORSO_DEG_TOP = -38;
const TORSO_DEG_BOTTOM = 28;
const TORSO_LEN = 62;

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'DESCENSO LATERAL',
		start: 0,
		end: 0.44,
		cue: 'Desciende el torso de lado hacia el suelo en plano frontal puro, sin rotar hombros ni cadera.',
		emphasis: 'secondary',
	},
	{
		id: 'stretch',
		label: 'ESTIRAMIENTO',
		start: 0.44,
		end: 0.56,
		cue: 'Siente el estiramiento controlado en el oblicuo superior y cuadrado lumbar sin desplomarte.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'FLEXIÓN LATERAL',
		start: 0.56,
		end: 0.88,
		cue: 'Contrae el flanco superior para elevar el torso con control hasta recuperar la línea del cuerpo.',
		emphasis: 'primary',
	},
	{
		id: 'peak',
		label: 'ALINEACIÓN',
		start: 0.88,
		end: 1.0,
		cue: 'Mantén una línea firme desde tobillos hasta cabeza sin sobre-inclinar hacia arriba.',
		emphasis: 'neutral',
	},
];

/** 0 = alineado arriba, 1 = flexión lateral abajo */
function computeFlexion(t: number): number {
	if (t < 0.44) return easeInOutSine(t / 0.44);
	if (t < 0.56) return 1;
	if (t < 0.88) return 1 - easeInOutCubic((t - 0.56) / 0.32);
	return 0;
}

function pointFromHip(deg: number, dist: number): Vec2 {
	const rad = (deg * Math.PI) / 180;
	return {
		x: HIP.x + Math.cos(rad) * dist,
		y: HIP.y + Math.sin(rad) * dist,
	};
}

export const flexionLateralBancoAnimation: ExerciseAnimation = {
	id: 'flexion-lateral-banco',
	durationMs: 3400,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.5,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de flexión lateral del torso en banco de hiperextensiones a 45 grados',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco de hiperextensiones a 45° ----------
		const bench = svgEl('g', { id: 'side-bend-bench' });
		bench.append(
			// Base en el suelo
			svgEl('rect', {
				x: 78,
				y: FLOOR_Y - 5,
				width: 152,
				height: 5,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Pata trasera (izquierda) y soporte frontal (derecha)
			svgEl('line', {
				x1: 96,
				y1: FLOOR_Y - 5,
				x2: 112,
				y2: 184,
				stroke: '#2e2e2e',
				'stroke-width': 7,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: 210,
				y1: FLOOR_Y - 5,
				x2: 174,
				y2: 144,
				stroke: '#2e2e2e',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			// Viga inclinada 45°
			svgEl('line', {
				x1: 88,
				y1: 204,
				x2: 178,
				y2: 138,
				stroke: '#353534',
				'stroke-width': 7,
				'stroke-linecap': 'round',
			}),
			// Plataforma de pies
			svgEl('line', {
				x1: 76,
				y1: 194,
				x2: 96,
				y2: 214,
				stroke: '#444444',
				'stroke-width': 5,
				'stroke-linecap': 'round',
			}),
			// Almohadilla de cadera/muslo lateral
			svgEl('rect', {
				x: 156,
				y: 128,
				width: 34,
				height: 16,
				rx: 5,
				transform: 'rotate(-36 173 136)',
				fill: '#262626',
				stroke: accentColor,
				'stroke-opacity': 0.55,
				'stroke-width': 1.2,
			}),
		);
		svg.append(bench);

		// ---------- 2. Guías de trayectoria (arco lateral + línea neutra) ----------
		const topGuide = pointFromHip(TORSO_DEG_TOP, TORSO_LEN + 20);
		const midGuide = pointFromHip((TORSO_DEG_TOP + TORSO_DEG_BOTTOM) / 2, TORSO_LEN + 26);
		const botGuide = pointFromHip(TORSO_DEG_BOTTOM, TORSO_LEN + 20);

		svg.append(
			// Línea de alineación neutra del cuerpo
			svgEl('line', {
				x1: ANKLE.x,
				y1: ANKLE.y,
				x2: topGuide.x + 12,
				y2: topGuide.y - 8,
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Arco de trayectoria de flexión lateral
			svgEl('path', {
				d: `M ${topGuide.x.toFixed(1)} ${topGuide.y.toFixed(1)} Q ${midGuide.x.toFixed(1)} ${midGuide.y.toFixed(1)} ${botGuide.x.toFixed(1)} ${botGuide.y.toFixed(1)}`,
				fill: 'none',
				stroke: accentColor,
				'stroke-opacity': 0.36,
				'stroke-width': 1.5,
				'stroke-dasharray': '4 4',
			}),
			svgEl('circle', { cx: topGuide.x, cy: topGuide.y, r: 2.3, fill: accentColor, opacity: 0.6 }),
			svgEl('circle', { cx: botGuide.x, cy: botGuide.y, r: 2.5, fill: '#abd600', opacity: 0.78 }),
		);

		// ---------- 3. Silueta del atleta (de costado, mirando al espectador) ----------
		const athlete = svgEl('g', { id: 'athlete-side-bend' });

		// Pierna inferior (apoyada) y pierna superior (estabilizadora) bloqueadas en el banco
		athlete.append(
			svgEl('line', {
				x1: HIP.x - 4,
				y1: HIP.y + 6,
				x2: ANKLE.x + 4,
				y2: ANKLE.y + 4,
				stroke: '#1e1e1e',
				'stroke-width': 13,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: ANKLE.x,
				y2: ANKLE.y,
				stroke: '#272727',
				'stroke-width': 14,
				'stroke-linecap': 'round',
			}),
			svgEl('line', {
				x1: HIP.x,
				y1: HIP.y,
				x2: ANKLE.x,
				y2: ANKLE.y,
				stroke: 'rgba(229,226,225,0.38)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			// Rodillo de anclaje sobre tobillos
			svgEl('circle', {
				cx: ANKLE.x + 6,
				cy: ANKLE.y - 10,
				r: 7,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1.1,
			}),
		);

		// Grupo articulado del torso (pivota en HIP, vista frontal del pecho mirando al frente)
		const torsoGroup = svgEl('g', { id: 'side-bend-torso' });
		torsoGroup.append(
			// Silueta de torso en plano frontal (eje +X es hacia la cabeza)
			svgEl('path', {
				d: 'M -4 -14 C 14 -16, 40 -17, 58 -15 C 66 -12, 67 12, 58 15 C 40 17, 14 16, -4 14 C -10 9, -10 -9, -4 -14 Z',
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
			// Línea media del esternón / columna
			svgEl('line', {
				x1: 2,
				y1: 0,
				x2: 56,
				y2: 0,
				stroke: 'rgba(229,226,225,0.24)',
				'stroke-width': 1.1,
				'stroke-dasharray': '3 3',
			}),
			// Brazos cruzados sobre el pecho
			svgEl('path', {
				d: 'M 54 -15 L 40 -22 L 32 -4',
				fill: 'none',
				stroke: '#2c2c2c',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 54 15 L 40 22 L 32 4',
				fill: 'none',
				stroke: '#292929',
				'stroke-width': 8.5,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			svgEl('path', {
				d: 'M 54 -15 L 40 -22 L 32 -4',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
			// Cuello y cabeza
			svgEl('line', {
				x1: 62,
				y1: 0,
				x2: 72,
				y2: 0,
				stroke: '#2a2a2a',
				'stroke-width': 8,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 84,
				cy: 0,
				r: 11.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// ---------- 4. Resaltado muscular: Oblicuo superior + Cuadrado lumbar ----------
		const obliqueGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const obliqueShape = svgEl('path', {
			d: 'M 2 -14 C 14 -17, 30 -17, 42 -15 C 40 -7, 30 -5, 16 -5 C 6 -5, 1 -8, 2 -14 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		const obliqueFibers = svgEl('path', {
			d: 'M 8 -13 Q 22 -14 36 -13 M 10 -9 Q 22 -10 34 -9',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		obliqueGroup.append(obliqueShape, obliqueFibers);
		torsoGroup.append(obliqueGroup);

		// Articulación de cadera (eje de bisagra lateral)
		const hipJoint = svgEl('circle', {
			cx: HIP.x,
			cy: HIP.y,
			r: 3.4,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(torsoGroup, hipJoint);
		svg.append(athlete);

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
		viewTag.textContent = 'VISTA FRONTAL · BANCO 45° · FLEXIÓN LATERAL';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const flex = computeFlexion(t);
				const torsoDeg = lerp(TORSO_DEG_TOP, TORSO_DEG_BOTTOM, flex);

				torsoGroup.setAttribute(
					'transform',
					`translate(${HIP.x} ${HIP.y}) rotate(${torsoDeg.toFixed(1)})`,
				);

				// Activación muscular del oblicuo superior y cuadrado lumbar
				const phaseBoost =
					phase.id === 'concentric' ? 0.16 : phase.id === 'stretch' ? 0.14 : 0;
				const activation = clamp(0.24 + flex * 0.66 + phaseBoost, 0.24, 1);

				obliqueShape.setAttribute('fill-opacity', (0.18 + activation * 0.68).toFixed(2));
				obliqueShape.setAttribute('stroke-width', (1.1 + activation * 1.1).toFixed(2));
				obliqueFibers.setAttribute('stroke-opacity', (0.22 + activation * 0.64).toFixed(2));

				// Vector de fuerza tangencial al arco del torso
				if (phase.id === 'concentric' || phase.id === 'eccentric') {
					const isConc = phase.id === 'concentric';
					const color = isConc ? '#abd600' : accentColor;
					const arrowPos = pointFromHip(torsoDeg, TORSO_LEN + 34);
					const tangentDeg = isConc ? torsoDeg - 90 : torsoDeg + 90;
					forceArrow.setAttribute(
						'transform',
						`translate(${arrowPos.x.toFixed(1)} ${arrowPos.y.toFixed(1)}) rotate(${tangentDeg.toFixed(1)})`,
					);
					arrowPath.setAttribute('stroke', color);
					forceArrow.setAttribute('opacity', isConc ? '0.94' : '0.82');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				tensionMeter.update(activation, phase.id === 'concentric' || phase.id === 'stretch');
			},
		};
	},
};
