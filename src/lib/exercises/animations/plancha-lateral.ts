import {
	clamp,
	createTensionMeter,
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
const MAT_Y = FLOOR_Y - 5;

// Geometría biomecánica (perfil frontal de plancha lateral: antebrazo izquierdo apoyado, pies a la derecha)
const ELBOW: Vec2 = { x: 112, y: MAT_Y - 4 };
const HAND: Vec2 = { x: 146, y: MAT_Y - 3 };
const FOOT_EDGE: Vec2 = { x: 298, y: MAT_Y - 3 };
const SHOULDER_BASE: Vec2 = { x: 118, y: 144 };
const HIP_BASE: Vec2 = { x: 196, y: 168 };
const KNEE_BASE: Vec2 = { x: 248, y: 186 };

const PHASES: ExercisePhase[] = [
	{
		id: 'lift-lock',
		label: 'ELEVACIÓN LATERAL',
		start: 0,
		end: 0.28,
		cue: 'Empuja el suelo con el antebrazo y eleva la cadera alineando tobillos, pelvis y hombros en diagonal.',
		emphasis: 'primary',
	},
	{
		id: 'peak-hold',
		label: 'ANTI-FLEXIÓN LATERAL',
		start: 0.28,
		end: 0.62,
		cue: 'Contrae con fuerza el oblicuo inferior y el glúteo medio impidiendo que la cadera caiga hacia el suelo.',
		emphasis: 'primary',
	},
	{
		id: 'exhale',
		label: 'BRACING OBLICUO',
		start: 0.62,
		end: 0.85,
		cue: 'Exhala suave manteniendo las caderas apiladas en vertical sin rotar el torso hacia adelante.',
		emphasis: 'secondary',
	},
	{
		id: 'sustain',
		label: 'ESTABILIZACIÓN',
		start: 0.85,
		end: 1.0,
		cue: 'Mantén el hombro inferior estable lejos de la oreja y la cabeza alineada con la columna.',
		emphasis: 'neutral',
	},
];

/** Ciclo isométrico de bracing lateral en [0, 1] */
function computeSideBrace(t: number): number {
	if (t < 0.28) return easeInOutSine(t / 0.28);
	if (t < 0.62) return 0.92 + Math.sin(((t - 0.28) / 0.34) * Math.PI) * 0.08;
	if (t < 0.85) return lerp(0.92, 0.72, easeInOutSine((t - 0.62) / 0.23));
	return lerp(0.72, 0.54, easeInOutSine((t - 0.85) / 0.15));
}

export const planchaLateralAnimation: ExerciseAnimation = {
	id: 'plancha-lateral',
	durationMs: 4000,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.45,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de plancha lateral isométrica en perfil frontal',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Colchoneta ----------
		svg.append(
			svgEl('rect', {
				x: 68,
				y: MAT_Y,
				width: 254,
				height: 5,
				rx: 2,
				fill: '#232323',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 0.9,
			}),
		);

		// ---------- 2. Línea guía diagonal de alineación (tobillo -> cadera -> hombro) ----------
		const alignLine = svgEl('line', {
			x1: SHOULDER_BASE.x - 16,
			y1: SHOULDER_BASE.y - 16,
			x2: FOOT_EDGE.x + 2,
			y2: FOOT_EDGE.y - 16,
			stroke: '#00fbfb',
			'stroke-opacity': 0.48,
			'stroke-width': 1.25,
			'stroke-dasharray': '4 4',
		});
		const alignTag = svgEl('text', {
			x: 214,
			y: 128,
			'text-anchor': 'middle',
			fill: 'rgba(0,251,251,0.68)',
			'font-family': 'Space Mono, monospace',
			'font-size': 6.5,
			'letter-spacing': '0.1em',
		});
		alignTag.textContent = 'EJE LATERAL RECTO';
		svg.append(alignLine, alignTag);

		// ---------- 3. Silueta del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-side-plank' });

		// Piernas apiladas (borde externo del pie en el suelo)
		const legPath = svgEl('path', {
			fill: 'none',
			stroke: '#262626',
			'stroke-width': 14,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const legBone = svgEl('path', {
			fill: 'none',
			stroke: 'rgba(229,226,225,0.28)',
			'stroke-width': 1.15,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Pies apilados apoyados por el canto externo
		athlete.append(
			svgEl('path', {
				d: `M ${FOOT_EDGE.x - 8} ${MAT_Y - 12} L ${FOOT_EDGE.x + 6} ${MAT_Y - 1} L ${FOOT_EDGE.x - 10} ${MAT_Y}`,
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
				'stroke-linejoin': 'round',
			}),
		);

		// Brazo inferior apoyado (hombro sobre el codo, antebrazo en colchoneta)
		const supportUpperArm = svgEl('line', {
			stroke: '#2c2c2c',
			'stroke-width': 10,
			'stroke-linecap': 'round',
		});
		const supportUpperBone = svgEl('line', {
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.2,
			'stroke-linecap': 'round',
		});
		const supportForearm = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: '#292929',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const supportForeBone = svgEl('line', {
			x1: ELBOW.x,
			y1: ELBOW.y,
			x2: HAND.x,
			y2: HAND.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
		});

		// Torso visto de frente en diagonal
		const torsoPath = svgEl('path', {
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Resaltado muscular: OBLICUO INFERIOR Y CUADRADO LUMBAR (borde inferior del tronco)
		const obliqueGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const obliqueShape = svgEl('path', {
			fill: accentColor,
			'fill-opacity': 0.45,
			stroke: accentColor,
			'stroke-width': 1.5,
		});
		const obliqueFibers = svgEl('path', {
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.54,
			'stroke-width': 0.9,
		});
		obliqueGroup.append(obliqueShape, obliqueFibers);

		// Cuello y cabeza alineados con el eje corporal
		const neckLine = svgEl('line', {
			stroke: '#2a2a2a',
			'stroke-width': 8.5,
			'stroke-linecap': 'round',
		});
		const headCircle = svgEl('circle', {
			r: 11.5,
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});

		// Brazo superior apoyado en la cadera superior (silueta limpia de plancha lateral)
		const topArmPath = svgEl('path', {
			fill: 'none',
			stroke: '#2a2a2a',
			'stroke-width': 8.2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		const topArmBone = svgEl('path', {
			fill: 'none',
			stroke: 'rgba(229,226,225,0.38)',
			'stroke-width': 1.1,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});

		// Articulaciones
		const elbowJoint = svgEl('circle', {
			cx: ELBOW.x,
			cy: ELBOW.y,
			r: 3,
			fill: '#0e0e0e',
			stroke: '#abd600',
			'stroke-width': 1.3,
		});
		const shoulderJoint = svgEl('circle', {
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
			legPath,
			legBone,
			supportUpperArm,
			supportUpperBone,
			supportForearm,
			supportForeBone,
			torsoPath,
			obliqueGroup,
			neckLine,
			headCircle,
			topArmPath,
			topArmBone,
			elbowJoint,
			shoulderJoint,
			hipJoint,
			kneeJoint,
		);
		svg.append(athlete);

		// ---------- 4. Vector anti-caída de cadera (fuerza ascendente bajo el oblicuo inferior) ----------
		const forceArrow = svgEl('g', { id: 'side-plank-antidrop' });
		const arrowShaft = svgEl('line', {
			x1: 0,
			y1: 12,
			x2: 0,
			y2: -10,
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
		});
		const arrowHead = svgEl('path', {
			d: 'M -4.8 -4 L 0 -10.5 L 4.8 -4',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowShaft, arrowHead);
		svg.append(forceArrow);

		// ---------- 5. Medidor HUD de tensión ----------
		const tensionMeter = createTensionMeter(svg, accentColor, 'TENSIÓN');

		const viewTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		viewTag.textContent = 'VISTA FRONTAL · ISOMÉTRICO · OBLICUOS Y CUADRADO LUMBAR';
		svg.append(viewTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const brace = computeSideBrace(t);
				// Micro-elevación isométrica de cadera durante el bracing máximo
				const hipLift = (brace - 0.5) * 4.0;

				const shoulder: Vec2 = { x: SHOULDER_BASE.x, y: SHOULDER_BASE.y - hipLift * 0.4 };
				const hip: Vec2 = { x: HIP_BASE.x, y: HIP_BASE.y - hipLift };
				const knee: Vec2 = { x: KNEE_BASE.x, y: KNEE_BASE.y - hipLift * 0.5 };

				// Piernas extendidas hacia el pie apoyado
				const legD = `M ${hip.x.toFixed(1)} ${hip.y.toFixed(1)} L ${knee.x.toFixed(1)} ${knee.y.toFixed(1)} L ${FOOT_EDGE.x - 4} ${FOOT_EDGE.y - 6}`;
				legPath.setAttribute('d', legD);
				legBone.setAttribute('d', legD);

				// Vector unitario del tronco (hombro -> cadera) y normal hacia arriba
				const dx = hip.x - shoulder.x;
				const dy = hip.y - shoulder.y;
				const len = Math.hypot(dx, dy) || 1;
				const ux = dx / len;
				const uy = dy / len;
				const nx = uy; // apunta hacia arriba del perfil
				const ny = -ux;

				const sTop: Vec2 = { x: shoulder.x + nx * 13, y: shoulder.y + ny * 13 };
				const sBot: Vec2 = { x: shoulder.x - nx * 11, y: shoulder.y - ny * 11 };
				const hTop: Vec2 = { x: hip.x + nx * 11, y: hip.y + ny * 11 };
				const hBot: Vec2 = { x: hip.x - nx * 11, y: hip.y - ny * 11 };

				torsoPath.setAttribute(
					'd',
					`M ${sTop.x.toFixed(1)} ${sTop.y.toFixed(1)} L ${hTop.x.toFixed(1)} ${hTop.y.toFixed(1)} L ${hBot.x.toFixed(1)} ${hBot.y.toFixed(1)} L ${sBot.x.toFixed(1)} ${sBot.y.toFixed(1)} Z`,
				);

				// Oblicuo inferior + cuadrado lumbar (banda brillante en el flanco inferior)
				const o1: Vec2 = { x: lerp(sBot.x, hBot.x, 0.16), y: lerp(sBot.y, hBot.y, 0.16) };
				const o2: Vec2 = { x: lerp(sBot.x, hBot.x, 0.92), y: lerp(sBot.y, hBot.y, 0.92) };
				const o2in: Vec2 = { x: o2.x + nx * 9.5, y: o2.y + ny * 9.5 };
				const o1in: Vec2 = { x: o1.x + nx * 9.5, y: o1.y + ny * 9.5 };

				obliqueShape.setAttribute(
					'd',
					`M ${o1.x.toFixed(1)} ${o1.y.toFixed(1)} L ${o2.x.toFixed(1)} ${o2.y.toFixed(1)} L ${o2in.x.toFixed(1)} ${o2in.y.toFixed(1)} L ${o1in.x.toFixed(1)} ${o1in.y.toFixed(1)} Z`,
				);

				// Fibras diagonales del oblicuo inferior
				const f1a: Vec2 = { x: lerp(o1.x, o2.x, 0.22), y: lerp(o1.y, o2.y, 0.22) };
				const f1b: Vec2 = { x: lerp(o1in.x, o2in.x, 0.44), y: lerp(o1in.y, o2in.y, 0.44) };
				const f2a: Vec2 = { x: lerp(o1.x, o2.x, 0.52), y: lerp(o1.y, o2.y, 0.52) };
				const f2b: Vec2 = { x: lerp(o1in.x, o2in.x, 0.76), y: lerp(o1in.y, o2in.y, 0.76) };
				obliqueFibers.setAttribute(
					'd',
					[
						`M ${f1a.x.toFixed(1)} ${f1a.y.toFixed(1)} L ${f1b.x.toFixed(1)} ${f1b.y.toFixed(1)}`,
						`M ${f2a.x.toFixed(1)} ${f2a.y.toFixed(1)} L ${f2b.x.toFixed(1)} ${f2b.y.toFixed(1)}`,
					].join(' '),
				);

				// Cuello y cabeza alineados con el tronco
				const neckEnd: Vec2 = { x: shoulder.x - ux * 11, y: shoulder.y - uy * 11 };
				const headCenter: Vec2 = { x: shoulder.x - ux * 24, y: shoulder.y - uy * 24 };
				setAttrs(neckLine, { x1: shoulder.x, y1: shoulder.y, x2: neckEnd.x, y2: neckEnd.y });
				setAttrs(headCircle, { cx: headCenter.x, cy: headCenter.y });

				// Brazo de soporte inferior
				setAttrs(supportUpperArm, { x1: sBot.x + 2, y1: sBot.y, x2: ELBOW.x, y2: ELBOW.y });
				setAttrs(supportUpperBone, { x1: sBot.x + 2, y1: sBot.y, x2: ELBOW.x, y2: ELBOW.y });

				// Brazo superior descansando sobre la cadera superior
				const topElbow: Vec2 = {
					x: lerp(sTop.x, hTop.x, 0.48) + nx * 16,
					y: lerp(sTop.y, hTop.y, 0.48) + ny * 16,
				};
				const topArmD = `M ${sTop.x.toFixed(1)} ${sTop.y.toFixed(1)} L ${topElbow.x.toFixed(1)} ${topElbow.y.toFixed(1)} L ${(hTop.x - 2).toFixed(1)} ${(hTop.y - 1).toFixed(1)}`;
				topArmPath.setAttribute('d', topArmD);
				topArmBone.setAttribute('d', topArmD);

				// Articulaciones
				setAttrs(shoulderJoint, { cx: sBot.x + 2, cy: sBot.y });
				setAttrs(hipJoint, { cx: hip.x, cy: hip.y });
				setAttrs(kneeJoint, { cx: knee.x, cy: knee.y });

				// Guía diagonal de alineación
				setAttrs(alignLine, {
					y1: (shoulder.y - 16).toFixed(1),
					'stroke-opacity': (0.34 + brace * 0.34).toFixed(2),
				});

				// Activación isométrica sostenida
				const activation = clamp(0.56 + brace * 0.42, 0.52, 1);
				obliqueShape.setAttribute('fill-opacity', (0.24 + activation * 0.62).toFixed(2));
				obliqueShape.setAttribute('stroke-width', (1.2 + activation * 1.0).toFixed(2));
				obliqueFibers.setAttribute('stroke-opacity', (0.28 + activation * 0.58).toFixed(2));

				// Vector anti-caída bajo la cadera
				const isPeak = phase.id === 'lift-lock' || phase.id === 'peak-hold';
				const vecColor = isPeak ? '#abd600' : accentColor;
				const arrowY = (198 - brace * 4).toFixed(1);
				forceArrow.setAttribute('transform', `translate(${(hip.x - 10).toFixed(1)} ${arrowY})`);
				arrowShaft.setAttribute('stroke', vecColor);
				arrowHead.setAttribute('stroke', vecColor);
				forceArrow.setAttribute('opacity', (0.45 + brace * 0.5).toFixed(2));

				tensionMeter.update(activation, isPeak);
			},
		};
	},
};
