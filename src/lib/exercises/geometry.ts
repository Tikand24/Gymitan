/**
 * Utilidades matemáticas, de cinemática inversa 2D (2-bone IK) y de primitivas SVG
 * compartidas entre todas las animaciones biomecánicas de ejercicios.
 */

export const SVG_NS = 'http://www.w3.org/2000/svg';

export interface Vec2 {
	x: number;
	y: number;
}

export function svgEl<K extends keyof SVGElementTagNameMap>(
	tag: K,
	attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
	const el = document.createElementNS(SVG_NS, tag);
	for (const [k, v] of Object.entries(attrs)) {
		el.setAttribute(k, String(v));
	}
	return el;
}

export function setAttrs(el: Element, attrs: Record<string, string | number>): void {
	for (const [k, v] of Object.entries(attrs)) {
		el.setAttribute(k, String(v));
	}
}

export function clamp(value: number, min: number, max: number): number {
	return Math.max(min, Math.min(max, value));
}

export function lerp(a: number, b: number, t: number): number {
	return a + (b - a) * t;
}

export function easeInOutSine(t: number): number {
	const u = clamp(t, 0, 1);
	return -(Math.cos(Math.PI * u) - 1) / 2;
}

export function easeOutCubic(t: number): number {
	const u = clamp(t, 0, 1);
	return 1 - (1 - u) ** 3;
}

export function easeInOutCubic(t: number): number {
	const u = clamp(t, 0, 1);
	return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
}

/**
 * Resuelve cinemática inversa analítica de 2 segmentos (ej. hombro -> codo -> muñeca).
 * Devuelve la posición de la articulación intermedia (`joint`) manteniendo
 * estrictamente las longitudes `len1` y `len2`.
 *
 * `bendDir`: +1 o -1 para elegir el lado de flexión del codo/rodilla.
 */
export function solve2BoneIK(
	root: Vec2,
	target: Vec2,
	len1: number,
	len2: number,
	bendDir: 1 | -1 = 1,
): { joint: Vec2; end: Vec2 } {
	const dx = target.x - root.x;
	const dy = target.y - root.y;
	const rawDist = Math.hypot(dx, dy);
	const maxDist = len1 + len2 - 0.001;
	const minDist = Math.abs(len1 - len2) + 0.001;
	const dist = clamp(rawDist, minDist, maxDist);

	const baseAngle = Math.atan2(dy, dx);
	const cosAngle = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
	const offsetAngle = Math.acos(cosAngle);
	const jointAngle = baseAngle + bendDir * offsetAngle;

	const joint: Vec2 = {
		x: root.x + Math.cos(jointAngle) * len1,
		y: root.y + Math.sin(jointAngle) * len1,
	};

	// Si el objetivo superaba el alcance máximo, clampea el extremo al límite real
	const end: Vec2 =
		rawDist > maxDist && rawDist > 0
			? {
					x: root.x + (dx / rawDist) * maxDist,
					y: root.y + (dy / rawDist) * maxDist,
				}
			: { ...target };

	return { joint, end };
}

/**
 * Dibuja el fondo HUD técnico común (grilla sutil, esquinas de visor, línea de suelo)
 * siguiendo la estética Kinetic Obsidian.
 */
export function renderHudBackdrop(
	svg: SVGSVGElement,
	width: number,
	height: number,
	floorY: number,
	accentColor: string,
): void {
	const defs = svgEl('defs');

	// Patrón de grilla técnica 20x20
	const pattern = svgEl('pattern', {
		id: 'hud-grid',
		width: 20,
		height: 20,
		patternUnits: 'userSpaceOnUse',
	});
	pattern.append(
		svgEl('path', {
			d: 'M 20 0 L 0 0 0 20',
			fill: 'none',
			stroke: 'rgba(255,255,255,0.045)',
			'stroke-width': 0.75,
		}),
	);
	defs.append(pattern);

	// Filtro de brillo neón para músculos activos
	const glow = svgEl('filter', {
		id: 'muscle-glow',
		x: '-40%',
		y: '-40%',
		width: '180%',
		height: '180%',
	});
	glow.append(svgEl('feGaussianBlur', { stdDeviation: 4, result: 'blur' }));
	const merge = svgEl('feMerge');
	merge.append(svgEl('feMergeNode', { in: 'blur' }));
	merge.append(svgEl('feMergeNode', { in: 'SourceGraphic' }));
	glow.append(merge);
	defs.append(glow);

	// Gradiente radial sutil detrás de la escena
	const bgGrad = svgEl('radialGradient', {
		id: 'stage-vignette',
		cx: '50%',
		cy: '45%',
		r: '65%',
	});
	bgGrad.append(svgEl('stop', { offset: '0%', 'stop-color': accentColor, 'stop-opacity': '0.07' }));
	bgGrad.append(svgEl('stop', { offset: '100%', 'stop-color': '#0e0e0e', 'stop-opacity': '0' }));
	defs.append(bgGrad);

	svg.append(defs);

	// Fondo base + grilla + viñeta de acento
	svg.append(svgEl('rect', { x: 0, y: 0, width, height, fill: '#0e0e0e' }));
	svg.append(svgEl('rect', { x: 0, y: 0, width, height, fill: 'url(#hud-grid)' }));
	svg.append(svgEl('rect', { x: 0, y: 0, width, height, fill: 'url(#stage-vignette)' }));

	// Línea de suelo con marcas técnicas
	const floorGroup = svgEl('g', { opacity: 0.9 });
	floorGroup.append(
		svgEl('line', {
			x1: 20,
			y1: floorY,
			x2: width - 20,
			y2: floorY,
			stroke: 'rgba(255,255,255,0.16)',
			'stroke-width': 1.25,
		}),
	);
	for (let x = 30; x <= width - 30; x += 20) {
		floorGroup.append(
			svgEl('line', {
				x1: x,
				y1: floorY,
				x2: x,
				y2: floorY + (x % 60 === 0 ? 6 : 3),
				stroke: 'rgba(255,255,255,0.14)',
				'stroke-width': 1,
			}),
		);
	}
	svg.append(floorGroup);

	// Esquinas de visor HUD
	const corner = 12;
	const pad = 10;
	const corners = [
		`M ${pad} ${pad + corner} L ${pad} ${pad} L ${pad + corner} ${pad}`,
		`M ${width - pad - corner} ${pad} L ${width - pad} ${pad} L ${width - pad} ${pad + corner}`,
		`M ${pad} ${height - pad - corner} L ${pad} ${height - pad} L ${pad + corner} ${height - pad}`,
		`M ${width - pad - corner} ${height - pad} L ${width - pad} ${height - pad} L ${width - pad} ${height - pad - corner}`,
	];
	for (const d of corners) {
		svg.append(
			svgEl('path', {
				d,
				fill: 'none',
				stroke: 'rgba(255,255,255,0.2)',
				'stroke-width': 1.25,
			}),
		);
	}
}

export interface TensionMeterHandle {
	update(activation: number, isConcentric: boolean): void;
}

/**
 * Crea el medidor HUD vertical de tensión muscular (lado derecho del escenario)
 * compartido entre las animaciones biomecánicas.
 */
export function createTensionMeter(
	svg: SVGSVGElement,
	accentColor: string,
	label = 'CARGA',
): TensionMeterHandle {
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
	meterLabel.textContent = label;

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

	return {
		update(activation: number, isConcentric: boolean): void {
			const clamped = clamp(activation, 0, 1);
			const fillH = Math.round(meterH * clamped);
			const color = isConcentric ? '#abd600' : accentColor;
			setAttrs(meterFill, {
				y: meterTop + meterH - fillH,
				height: fillH,
				fill: color,
			});
			meterPct.textContent = `${Math.round(clamped * 100)}%`;
			meterPct.setAttribute('fill', color);
		},
	};
}
