import {
	clamp,
	easeInOutCubic,
	easeInOutSine,
	lerp,
	renderHudBackdrop,
	setAttrs,
	solve2BoneIK,
	svgEl,
	type Vec2,
} from '../geometry';
import type { ExerciseAnimation, ExercisePhase, ExerciseSceneHandle } from '../types';

const WIDTH = 400;
const HEIGHT = 250;
const FLOOR_Y = 220;

// Geometría biomecánica (vista lateral, cabeza a la izquierda, pies a la derecha)
const SHOULDER: Vec2 = { x: 146, y: 151 };
const UPPER_ARM_LEN = 44;
const FOREARM_LEN = 43;

// Trayectoria realista en ligera curva "J" (esternón inferior -> vertical sobre hombros)
const BAR_TOP: Vec2 = { x: 149, y: 70 };
const BAR_CTRL: Vec2 = { x: 155, y: 108 };
const BAR_BOTTOM: Vec2 = { x: 176, y: 129 };

const PHASES: ExercisePhase[] = [
	{
		id: 'eccentric',
		label: 'EXCÉNTRICA',
		start: 0,
		end: 0.42,
		cue: 'Desciende la barra de forma controlada hacia el esternón con escápulas retraídas.',
		emphasis: 'secondary',
	},
	{
		id: 'pause',
		label: 'PAUSA EN PECHO',
		start: 0.42,
		end: 0.54,
		cue: 'Toca suavemente el esternón sin rebotar; antebrazos verticales y codos a ~45°.',
		emphasis: 'primary',
	},
	{
		id: 'concentric',
		label: 'CONCÉNTRICA',
		start: 0.54,
		end: 0.86,
		cue: 'Empuja con firmeza desde los pies describiendo una leve curva hacia los hombros.',
		emphasis: 'primary',
	},
	{
		id: 'lockout',
		label: 'BLOQUEO',
		start: 0.86,
		end: 1.0,
		cue: 'Estabiliza la barra sobre los hombros manteniendo la retracción escapular.',
		emphasis: 'neutral',
	},
];

/** Evalúa un punto sobre la curva cuadrática de la trayectoria de la barra (u=0 arriba, u=1 abajo) */
function evalBarCurve(u: number): Vec2 {
	const t = clamp(u, 0, 1);
	const inv = 1 - t;
	return {
		x: inv * inv * BAR_TOP.x + 2 * inv * t * BAR_CTRL.x + t * t * BAR_BOTTOM.x,
		y: inv * inv * BAR_TOP.y + 2 * inv * t * BAR_CTRL.y + t * t * BAR_BOTTOM.y,
	};
}

/** Calcula la profundidad de la repetición (0 = arriba/bloqueo, 1 = abajo/pecho) */
function computeDepth(t: number): number {
	if (t < 0.42) {
		return easeInOutSine(t / 0.42);
	}
	if (t < 0.54) {
		return 1;
	}
	if (t < 0.86) {
		return 1 - easeInOutCubic((t - 0.54) / 0.32);
	}
	return 0;
}

export const pressBancaPlanoBarraAnimation: ExerciseAnimation = {
	id: 'press-banca-plano-barra',
	durationMs: 3200,
	viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
	staticPreviewT: 0.48,
	phases: PHASES,

	mount(svg: SVGSVGElement, accentColor: string): ExerciseSceneHandle {
		svg.replaceChildren();
		svg.setAttribute('viewBox', this.viewBox);
		svg.setAttribute('role', 'img');
		svg.setAttribute(
			'aria-label',
			'Animación biomecánica de press de banca plano con barra en vista lateral',
		);

		renderHudBackdrop(svg, WIDTH, HEIGHT, FLOOR_Y, accentColor);

		// ---------- 1. Banco plano y rack olímpico ----------
		const equipment = svgEl('g', { id: 'bench-equipment' });

		// Poste vertical del rack (lado cabeza) + gancho J-cup
		equipment.append(
			svgEl('rect', {
				x: 92,
				y: 58,
				width: 8,
				height: FLOOR_Y - 58,
				fill: '#1e1e1e',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Base del rack
			svgEl('rect', {
				x: 78,
				y: FLOOR_Y - 6,
				width: 38,
				height: 6,
				fill: '#262626',
				stroke: 'rgba(255,255,255,0.18)',
				'stroke-width': 1,
			}),
			// Gancho J-cup
			svgEl('path', {
				d: 'M 100 84 L 114 84 L 114 91 L 106 91 L 106 88 L 100 88 Z',
				fill: '#353534',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 0.8,
			}),
			// Larguero inferior del banco
			svgEl('rect', {
				x: 98,
				y: 179,
				width: 172,
				height: 6,
				fill: '#242424',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 1,
			}),
			// Pata trasera y pata delantera
			svgEl('rect', {
				x: 112,
				y: 185,
				width: 8,
				height: FLOOR_Y - 185,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 1,
			}),
			svgEl('rect', {
				x: 252,
				y: 185,
				width: 8,
				height: FLOOR_Y - 185,
				fill: '#1c1b1b',
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 1,
			}),
			// Base de goma delantera
			svgEl('rect', {
				x: 244,
				y: FLOOR_Y - 5,
				width: 24,
				height: 5,
				fill: '#2a2a2a',
				stroke: 'rgba(255,255,255,0.16)',
				'stroke-width': 0.8,
			}),
			// Acolchado del banco plano
			svgEl('rect', {
				x: 82,
				y: 166,
				width: 196,
				height: 13,
				rx: 3,
				fill: '#181818',
				stroke: 'rgba(255,255,255,0.22)',
				'stroke-width': 1.2,
			}),
			// Borde superior luminoso del banco
			svgEl('line', {
				x1: 86,
				y1: 167.5,
				x2: 274,
				y2: 167.5,
				stroke: 'rgba(255,255,255,0.12)',
				'stroke-width': 1,
			}),
		);
		svg.append(equipment);

		// ---------- 2. Guía de trayectoria (curva J) ----------
		const guidePath = svgEl('path', {
			d: `M ${BAR_TOP.x} ${BAR_TOP.y} Q ${BAR_CTRL.x} ${BAR_CTRL.y} ${BAR_BOTTOM.x} ${BAR_BOTTOM.y}`,
			fill: 'none',
			stroke: accentColor,
			'stroke-opacity': 0.35,
			'stroke-width': 1.5,
			'stroke-dasharray': '4 4',
		});
		const topMarker = svgEl('circle', {
			cx: BAR_TOP.x,
			cy: BAR_TOP.y,
			r: 2.5,
			fill: accentColor,
			opacity: 0.5,
		});
		const bottomMarker = svgEl('circle', {
			cx: BAR_BOTTOM.x,
			cy: BAR_BOTTOM.y,
			r: 2.5,
			fill: '#abd600',
			opacity: 0.65,
		});
		svg.append(guidePath, topMarker, bottomMarker);

		// ---------- 3. Silueta biomecánica del atleta ----------
		const athlete = svgEl('g', { id: 'athlete-body' });

		// Pierna trasera (profundidad sutil)
		athlete.append(
			svgEl('path', {
				d: 'M 240 158 L 288 164 L 278 214 L 304 218',
				fill: 'none',
				stroke: '#1e1e1e',
				'stroke-width': 13,
				'stroke-linecap': 'round',
				'stroke-linejoin': 'round',
			}),
		);

		// Cabeza y cuello
		athlete.append(
			svgEl('line', {
				x1: 115,
				y1: 155,
				x2: 128,
				y2: 156,
				stroke: '#2a2a2a',
				'stroke-width': 9,
				'stroke-linecap': 'round',
			}),
			svgEl('circle', {
				cx: 105,
				cy: 152,
				r: 13.5,
				fill: '#232323',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.3,
			}),
		);

		// Torso con retracción escapular y leve arco torácico natural
		const torsoPath = svgEl('path', {
			d: [
				'M 125 152',
				'C 134 142, 146 134, 160 134',
				'C 175 134, 190 140, 212 144',
				'C 226 146, 238 148, 248 151',
				'C 252 158, 248 165, 238 165',
				'L 214 165',
				'C 196 161, 178 160, 160 165',
				'L 130 165',
				'C 124 164, 122 158, 125 152 Z',
			].join(' '),
			fill: '#232323',
			stroke: 'rgba(229,226,225,0.35)',
			'stroke-width': 1.3,
		});
		athlete.append(torsoPath);

		// Pierna delantera (apoyo firme de pies)
		athlete.append(
			// Muslo
			svgEl('path', {
				d: 'M 242 157 Q 272 155 294 163',
				fill: 'none',
				stroke: '#262626',
				'stroke-width': 16,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 242 157 Q 272 155 294 163',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.28)',
				'stroke-width': 1.2,
				'stroke-linecap': 'round',
			}),
			// Pantorrilla
			svgEl('path', {
				d: 'M 294 163 L 284 212',
				fill: 'none',
				stroke: '#242424',
				'stroke-width': 12,
				'stroke-linecap': 'round',
			}),
			svgEl('path', {
				d: 'M 294 163 L 284 212',
				fill: 'none',
				stroke: 'rgba(229,226,225,0.26)',
				'stroke-width': 1.1,
				'stroke-linecap': 'round',
			}),
			// Pie firme sobre el suelo
			svgEl('path', {
				d: 'M 277 212 L 292 212 L 311 216 L 311 220 L 276 220 Z',
				fill: '#2b2b2b',
				stroke: 'rgba(229,226,225,0.35)',
				'stroke-width': 1.1,
			}),
			// Articulación rodilla (detalle técnico HUD)
			svgEl('circle', {
				cx: 294,
				cy: 163,
				r: 3,
				fill: '#0e0e0e',
				stroke: 'rgba(229,226,225,0.45)',
				'stroke-width': 1,
			}),
		);

		// ---------- 4. Resaltado muscular dinámico ----------
		// Pectoral mayor (músculo primario — color de categoría)
		const pecGroup = svgEl('g', { filter: 'url(#muscle-glow)' });
		const pecShape = svgEl('path', {
			d: 'M 138 153 C 143 139, 155 135, 172 137 C 180 138, 184 143, 181 149 C 174 155, 154 157, 138 153 Z',
			fill: accentColor,
			'fill-opacity': 0.35,
			stroke: accentColor,
			'stroke-width': 1.4,
		});
		// Estrías de fibras pectorales
		const pecFibers = svgEl('path', {
			d: 'M 145 149 Q 160 142 177 142 M 148 152 Q 162 147 178 147',
			fill: 'none',
			stroke: '#ffffff',
			'stroke-opacity': 0.45,
			'stroke-width': 0.9,
		});
		pecGroup.append(pecShape, pecFibers);
		athlete.append(pecGroup);

		// ---------- 5. Brazo articulado (2-bone IK) ----------
		const upperArmGlow = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#abd600',
			'stroke-width': 14,
			'stroke-linecap': 'round',
			'stroke-opacity': 0.12,
		});
		const upperArm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#2c2c2c',
			'stroke-width': 11,
			'stroke-linecap': 'round',
		});
		const upperArmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.42)',
			'stroke-width': 1.4,
			'stroke-linecap': 'round',
		});

		const forearm = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: '#292929',
			'stroke-width': 9,
			'stroke-linecap': 'round',
		});
		const forearmBone = svgEl('line', {
			x1: SHOULDER.x,
			y1: SHOULDER.y,
			x2: SHOULDER.x,
			y2: SHOULDER.y,
			stroke: 'rgba(229,226,225,0.48)',
			'stroke-width': 1.3,
			'stroke-linecap': 'round',
		});

		// Deltoides anterior (activación secundaria en hombro)
		const deltoidDot = svgEl('circle', {
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 7,
			fill: accentColor,
			'fill-opacity': 0.2,
			stroke: accentColor,
			'stroke-width': 1,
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
			cx: SHOULDER.x,
			cy: SHOULDER.y,
			r: 3.2,
			fill: '#0e0e0e',
			stroke: accentColor,
			'stroke-width': 1.3,
		});

		athlete.append(
			upperArmGlow,
			upperArm,
			upperArmBone,
			forearm,
			forearmBone,
			deltoidDot,
			shoulderJoint,
			elbowJoint,
		);
		svg.append(athlete);

		// ---------- 6. Barra olímpica y disco ----------
		const barbellGroup = svgEl('g', { id: 'barbell' });
		const plateOuter = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 25,
			fill: 'rgba(18, 18, 18, 0.72)',
			stroke: 'rgba(229, 226, 225, 0.55)',
			'stroke-width': 2.2,
		});
		const plateInner = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 17,
			fill: 'none',
			stroke: accentColor,
			'stroke-opacity': 0.45,
			'stroke-width': 1,
			'stroke-dasharray': '10 6',
		});
		const plateHub = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 7,
			fill: '#2a2a2a',
			stroke: 'rgba(255,255,255,0.4)',
			'stroke-width': 1,
		});
		const barEnd = svgEl('circle', {
			cx: 0,
			cy: 0,
			r: 3.5,
			fill: '#e5e2e1',
		});
		const plateLabel = svgEl('text', {
			x: 0,
			y: -11,
			'text-anchor': 'middle',
			fill: 'rgba(229,226,225,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 5.5,
			'font-weight': 700,
			'letter-spacing': '0.08em',
		});
		plateLabel.textContent = '20KG';

		barbellGroup.append(plateOuter, plateInner, plateHub, barEnd, plateLabel);
		svg.append(barbellGroup);

		// ---------- 7. Vector de fuerza animado ----------
		const forceArrow = svgEl('g', { opacity: 0 });
		const arrowShaft = svgEl('line', {
			x1: 0,
			y1: -14,
			x2: 0,
			y2: 14,
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
		});
		const arrowHead = svgEl('path', {
			d: 'M -5 -7 L 0 -15 L 5 -7',
			fill: 'none',
			stroke: '#abd600',
			'stroke-width': 2,
			'stroke-linecap': 'round',
			'stroke-linejoin': 'round',
		});
		forceArrow.append(arrowShaft, arrowHead);
		svg.append(forceArrow);

		// ---------- 8. Medidor HUD de tensión pectoral (lado derecho) ----------
		const hudX = 368;
		const meterTop = 58;
		const meterH = 112;
		const hudGroup = svgEl('g', { id: 'hud-tension' });
		const meterLabel = svgEl('text', {
			x: hudX + 4,
			y: meterTop - 8,
			'text-anchor': 'middle',
			fill: 'rgba(196,201,172,0.75)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'font-weight': 700,
			'letter-spacing': '0.1em',
		});
		meterLabel.textContent = 'CARGA';

		const meterTrack = svgEl('rect', {
			x: hudX,
			y: meterTop,
			width: 8,
			height: meterH,
			fill: 'rgba(255,255,255,0.06)',
			stroke: 'rgba(255,255,255,0.16)',
			'stroke-width': 0.8,
		});
		const meterFill = svgEl('rect', {
			x: hudX + 1,
			y: meterTop + meterH,
			width: 6,
			height: 0,
			fill: accentColor,
		});
		const meterPct = svgEl('text', {
			x: hudX + 4,
			y: meterTop + meterH + 13,
			'text-anchor': 'middle',
			fill: accentColor,
			'font-family': 'Space Mono, monospace',
			'font-size': 7.5,
			'font-weight': 700,
		});
		meterPct.textContent = '0%';

		hudGroup.append(meterLabel, meterTrack, meterFill, meterPct);
		svg.append(hudGroup);

		// Etiqueta anatómica sutil junto al pecho
		const pecTag = svgEl('text', {
			x: 34,
			y: 237,
			fill: 'rgba(196,201,172,0.55)',
			'font-family': 'Space Mono, monospace',
			'font-size': 7,
			'letter-spacing': '0.1em',
		});
		pecTag.textContent = 'VISTA LATERAL · TRAYECTORIA EN J';
		svg.append(pecTag);

		// ---------- Render por frame ----------
		return {
			render(t: number, phase: ExercisePhase): void {
				const depth = computeDepth(t); // 0 arriba, 1 abajo en esternón
				const barPos = evalBarCurve(depth);

				// Cinemática inversa de 2 huesos: hombro -> codo -> muñeca/barra
				const { joint: elbow, end: hand } = solve2BoneIK(
					SHOULDER,
					barPos,
					UPPER_ARM_LEN,
					FOREARM_LEN,
					1,
				);

				setAttrs(upperArmGlow, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArm, { x2: elbow.x, y2: elbow.y });
				setAttrs(upperArmBone, { x2: elbow.x, y2: elbow.y });

				setAttrs(forearm, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(forearmBone, { x1: elbow.x, y1: elbow.y, x2: hand.x, y2: hand.y });
				setAttrs(elbowJoint, { cx: elbow.x, cy: elbow.y });

				// Posición de la barra y disco
				barbellGroup.setAttribute('transform', `translate(${hand.x.toFixed(2)} ${hand.y.toFixed(2)})`);

				// Activación muscular dinámica
				// Pectoral mayor: tensión máxima en estiramiento inferior + fase concéntrica
				const concentricBoost = phase.id === 'concentric' ? 0.18 : 0;
				const pecActivation = clamp(0.18 + depth * 0.72 + concentricBoost, 0.18, 1);
				pecShape.setAttribute('fill-opacity', (0.18 + pecActivation * 0.62).toFixed(2));
				pecShape.setAttribute('stroke-width', (1.1 + pecActivation * 1.1).toFixed(2));
				pecFibers.setAttribute('stroke-opacity', (0.2 + pecActivation * 0.65).toFixed(2));

				// Tríceps / deltoides: mayor activación durante empuje concéntrico y bloqueo
				const tricepActive =
					phase.id === 'concentric'
						? lerp(0.55, 0.3, depth)
						: phase.id === 'lockout'
							? 0.25
							: 0.1;
				upperArmGlow.setAttribute('stroke-opacity', tricepActive.toFixed(2));
				deltoidDot.setAttribute('fill-opacity', (0.12 + pecActivation * 0.28).toFixed(2));

				// Vector de fuerza direccional junto a la barra
				if (phase.id === 'eccentric') {
					const arrowX = hand.x + 36;
					const arrowY = hand.y;
					forceArrow.setAttribute('transform', `translate(${arrowX.toFixed(1)} ${arrowY.toFixed(1)}) rotate(180)`);
					forceArrow.setAttribute('opacity', '0.85');
					arrowShaft.setAttribute('stroke', accentColor);
					arrowHead.setAttribute('stroke', accentColor);
				} else if (phase.id === 'concentric') {
					const arrowX = hand.x + 36;
					const arrowY = hand.y;
					forceArrow.setAttribute('transform', `translate(${arrowX.toFixed(1)} ${arrowY.toFixed(1)})`);
					forceArrow.setAttribute('opacity', '0.95');
					arrowShaft.setAttribute('stroke', '#abd600');
					arrowHead.setAttribute('stroke', '#abd600');
				} else {
					forceArrow.setAttribute('opacity', '0');
				}

				// Medidor HUD de carga pectoral
				const fillH = Math.round(meterH * pecActivation);
				setAttrs(meterFill, {
					y: meterTop + meterH - fillH,
					height: fillH,
					fill: phase.id === 'concentric' ? '#abd600' : accentColor,
				});
				meterPct.textContent = `${Math.round(pecActivation * 100)}%`;
				meterPct.setAttribute('fill', phase.id === 'concentric' ? '#abd600' : accentColor);
			},
		};
	},
};
