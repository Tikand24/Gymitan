/**
 * MUSCLE_DATABASE
 * Base de datos anatómica en español para el mapa muscular interactivo.
 * Contenido sincronizado con los markdown de `src/data/content/`
 * (tren_superior / tren_inferior / core_zona_media).
 * Los colores de categoría provienen de DESIGN.md (muscle-accents).
 */

export type MuscleCategory =
	| 'pecho'
	| 'hombros'
	| 'brazos'
	| 'espalda'
	| 'core'
	| 'cuadriceps'
	| 'cadena-posterior'
	| 'pantorrillas';

export interface Exercise {
	name: string;
	/** ID estable de animación registrada (si este ejercicio ya cuenta con animación) */
	animationId?: string;
	/** Equipamiento específico del ejercicio */
	equipment: string;
	/** Músculos involucrados */
	muscles: string;
	/** Técnica / ejecución */
	technique: string;
}

export interface Muscle {
	id: string;
	title: string;
	latin: string;
	category: MuscleCategory;
	categoryColor: string;
	/** Descripción anatómica y función (viñetas) */
	description: string[];
	/** Equipamiento y elementos necesarios */
	equipment: string[];
	exercises: Exercise[];
	/** Consejos de entrenamiento */
	tips: string[];
}

export const MUSCLE_CATEGORIES: Record<MuscleCategory, { label: string; color: string }> = {
	pecho: { label: 'Pecho', color: '#00fbfb' },
	hombros: { label: 'Hombros', color: '#a855f7' },
	brazos: { label: 'Brazos', color: '#ec4899' },
	espalda: { label: 'Espalda', color: '#10b981' },
	core: { label: 'Core', color: '#abd600' },
	cuadriceps: { label: 'Cuádriceps', color: '#ff4d4d' },
	'cadena-posterior': { label: 'Cadena Posterior', color: '#c90e1e' },
	pantorrillas: { label: 'Pantorrillas', color: '#14b8a6' },
};

export const MUSCLE_DATABASE: Muscle[] = [
	// ================= Tren Superior =================
	{
		id: 'pectorales',
		title: 'Pectorales',
		latin: 'Pectoralis major',
		category: 'pecho',
		categoryColor: '#00fbfb',
		description: [
			'Músculo ancho y potente ubicado en la parte anterior del tórax. Se divide funcionalmente en dos cabezas principales.',
			'Cabeza clavicular (pectoral superior): flexión del hombro y aducción horizontal hacia arriba.',
			'Cabeza esternocostal (pectoral medio e inferior): aducción horizontal y rotación interna del brazo.',
		],
		equipment: [
			'Barra olímpica, discos y mancuernas',
			'Banco plano, inclinado y declinado regulable',
			'Estación de doble polea regulable en altura',
			'Máquina Pec Deck / Contractor y press de pecho',
			'Barras paralelas para fondos y colchoneta para flexiones',
		],
		exercises: [
			{
				name: 'Press de banca plano con barra',
				animationId: 'press-banca-plano-barra',
				equipment: 'Barra olímpica, discos, banco plano con soporte.',
				muscles: 'Pectoral mayor (global), deltoides anterior, tríceps braquial.',
				technique:
					'Apoyo firme de pies, escápulas retraídas y deprimidas, bajada controlada de la barra al esternón y empuje vertical.',
			},
			{
				name: 'Press inclinado con mancuernas',
				animationId: 'press-inclinado-mancuernas',
				equipment: 'Mancuernas, banco inclinado (30° a 45°).',
				muscles: 'Cabeza clavicular (pectoral superior), deltoides anterior.',
				technique:
					'Mantener codos a ~45° respecto al torso. Permite mayor rango de movimiento que la barra.',
			},
			{
				name: 'Cruces de poleas (Cable Crossover)',
				animationId: 'cruces-poleas',
				equipment: 'Estación de poleas dobles con agarres individuales (manerales).',
				muscles: 'Pectoral mayor según la altura de la polea.',
				technique:
					'Ligera inclinación del torso, codos levemente flexionados, cruzar ligeramente las manos al final. Variaciones: polea alta a baja (pectoral inferior/medio), polea media (pectoral medio), polea baja a alta (pectoral superior).',
			},
			{
				name: 'Pec Deck / Máquina Contractor',
				animationId: 'pec-deck-contractor',
				equipment: 'Máquina Pec Deck.',
				muscles: 'Pectoral mayor (aislamiento).',
				technique:
					'Mantener hombros abajo y atrás, apretar en el centro y controlar el estiramiento en la fase excéntrica.',
			},
			{
				name: 'Fondos en paralelas para pecho (Dips)',
				animationId: 'fondos-paralelas-pecho',
				equipment: 'Barras paralelas / estación de fondos (opcional: cinturón de lastre).',
				muscles: 'Pectoral inferior, tríceps, deltoides anterior.',
				technique:
					'Inclinación del torso hacia adelante (~30°), codos abriéndose ligeramente hacia fuera para enfatizar el pecho.',
			},
		],
		tips: [
			'Mantén siempre una postura con escápulas retraídas y hombros alejados de las orejas para proteger la articulación glenohumeral.',
			'Varía los ángulos de inclinación (plano, inclinado, declinado) para estimular la musculatura en su totalidad.',
		],
	},
	{
		id: 'dorsal-ancho',
		title: 'Dorsal Ancho',
		latin: 'Latissimus dorsi',
		category: 'espalda',
		categoryColor: '#10b981',
		description: [
			'El músculo más extenso del torso superior; es el principal responsable de dar la forma en "V" a la espalda.',
			'Funciones principales: extensión, aducción y rotación interna del brazo en la articulación del hombro, así como tracción de la escápula hacia abajo.',
		],
		equipment: [
			'Barra de dominadas / jaula de potencia',
			'Máquina de jalón al pecho (Lat Pulldown) y estación de polea baja',
			'Barra olímpica, mancuernas y barra T',
			'Agarres: ancho, estrecho/neutro (v-bar), prono, supino y cuerda',
		],
		exercises: [
			{
				name: 'Dominadas (Pull-ups / Chin-ups)',
				animationId: 'dominadas',
				equipment: 'Barra de dominadas (opcional: bandas elásticas para asistencia o cinturón de lastre).',
				muscles: 'Dorsal ancho, redondo mayor, bíceps, braquial.',
				technique:
					'Agarre prono un poco más ancho que los hombros. Iniciar el movimiento retrayendo escápulas y llevando el pecho hacia la barra.',
			},
			{
				name: 'Jalón al pecho en polea alta (Lat Pulldown)',
				animationId: 'jalon-pecho-polea-alta',
				equipment: 'Máquina de jalón al pecho con barra o manerales.',
				muscles: 'Dorsal ancho, redondo mayor, antebrazos.',
				technique:
					'Espalda con ligera inclinación posterior, traccionar la barra hacia la parte superior del pecho dirigiendo los codos hacia abajo y hacia las caderas.',
			},
			{
				name: 'Remo unilateral con mancuerna',
				animationId: 'remo-unilateral-mancuerna',
				equipment: 'Mancuerna, banco plano para apoyo de rodilla/mano.',
				muscles: 'Dorsal ancho, redondo mayor, romboides, bíceps.',
				technique:
					'Espalda paralela al suelo y recta. Llevar el codo rozando el costado hacia la cadera, contrayendo el dorsal en la cima del movimiento.',
			},
			{
				name: 'Remo con barra (Barbell Row)',
				animationId: 'remo-con-barra',
				equipment: 'Barra olímpica, discos.',
				muscles: 'Dorsal ancho, trapecio medio/inferior, romboides, erectores espinales.',
				technique:
					'Inclinar el torso a ~45°, mantener zona lumbar neutra, llevar la barra hacia la zona del ombligo.',
			},
			{
				name: 'Pullover en polea alta con cuerda o barra recta',
				animationId: 'pullover-polea-alta',
				equipment: 'Polea alta, barra recta o cuerda.',
				muscles: 'Dorsal ancho (aislamiento sin participación intensiva del bíceps).',
				technique:
					'Brazos casi extendidos con ligera flexión de codos, empujar la barra/cuerda en un arco hacia los muslos manteniendo el torso estable.',
			},
		],
		tips: [
			'Evita tirar con los bíceps: piensa en tus manos como meros ganchos y enfócate en mover los codos hacia atrás y hacia abajo.',
			'Prioriza el rango completo de movimiento, sintiendo el estiramiento máximo en la posición inicial.',
		],
	},
	{
		id: 'trapecios-romboides',
		title: 'Trapecios y Romboides',
		latin: 'Trapezius / Rhomboideus',
		category: 'espalda',
		categoryColor: '#10b981',
		description: [
			'Trapecio: músculo grande en forma de diamante que cubre la zona superior e intermedia de la espalda y cuello. Se divide en superior (elevación de escápula), medio (retracción) e inferior (depresión escapular).',
			'Romboides (mayor y menor): situados debajo del trapecio, conectan la columna vertebral con el borde medial de la escápula. Su función principal es aducir (retraer) y fijar la escápula.',
		],
		equipment: [
			'Mancuernas, barra olímpica, discos y barra multipower (Smith)',
			'Estación de polea alta y media con cuerda o manerales',
			'Banco reclinable / inclinado para apoyo pectoral',
		],
		exercises: [
			{
				name: 'Encogimientos de hombros con barra (Barbell Shrugs)',
				animationId: 'encogimientos-hombros-barra',
				equipment: 'Barra olímpica o máquina Smith.',
				muscles: 'Trapecio superior.',
				technique:
					'De pie, sujetar la barra a la anchura de hombros, elevar los hombros verticalmente hacia las orejas sin rotar la articulación. Mantener 1 segundo arriba.',
			},
			{
				name: 'Encogimientos con mancuernas',
				animationId: 'encogimientos-mancuernas',
				equipment: 'Mancuernas pesadas.',
				muscles: 'Trapecio superior.',
				technique:
					'Mantener las palmas enfrentadas (agarre neutro), lo que permite una trayectoria biomecánica más natural para los hombros.',
			},
			{
				name: 'Face Pull en polea alta',
				animationId: 'face-pull-polea-alta',
				equipment: 'Polea alta con cuerda.',
				muscles: 'Trapecio medio e inferior, romboides, deltoides posterior, manguito rotador.',
				technique:
					'Jalar la cuerda hacia el rostro/frente, separando las puntas de la cuerda y haciendo una rotación externa de hombros al final.',
			},
			{
				name: 'Remo en banco inclinado con pecho apoyado (Chest-Supported Row)',
				animationId: 'remo-banco-inclinado-pecho-apoyado',
				equipment: 'Banco inclinado a 30°-45°, mancuernas o barra.',
				muscles: 'Romboides, trapecio medio, deltoides posterior.',
				technique:
					'Apoyar el pecho en el respaldo elimina la compensación de la espalda baja. Jalar llevando los codos bien atrás y juntando las escápulas.',
			},
			{
				name: 'Remo al mentón / Remo alto (Upright Row)',
				animationId: 'remo-al-menton',
				equipment: 'Barra Z o mancuernas.',
				muscles: 'Trapecio superior y medio, deltoides lateral.',
				technique:
					'Elevar el peso cerca del cuerpo hasta la altura del pecho/esternón, manteniendo los codos siempre más altos que las manos.',
			},
		],
		tips: [
			'No rotes los hombros al hacer encogimientos; la articulación no está diseñada para cargar peso en rotación sin apoyo.',
			'En los romboides y trapecio medio, la clave está en el apretón isométrico (retracción escapular) en cada repetición.',
		],
	},
	{
		id: 'deltoides-anterior',
		title: 'Deltoides Anterior',
		latin: 'Deltoideus (pars clavicularis)',
		category: 'hombros',
		categoryColor: '#a855f7',
		description: [
			'Se origina en la parte clavicular y se inserta en la tuberosidad deltoidea del húmero (hombro frontal).',
			'Función: flexión del hombro (elevar el brazo hacia adelante), aducción horizontal y rotación interna del brazo.',
		],
		equipment: [
			'Barra olímpica, mancuernas y discos',
			'Máquina de press de hombros y multipower (Smith)',
			'Polea baja con barra recta, cuerda o maneral individual',
			'Banco con respaldo vertical o ajustable (80° - 90°)',
		],
		exercises: [
			{
				name: 'Press militar de pie con barra (Overhead Press / OHP)',
				animationId: 'press-militar-barra',
				equipment: 'Barra olímpica, jaula de potencia.',
				muscles: 'Deltoides anterior, tríceps, pectoral superior, core (estabilizador).',
				technique:
					'De pie, glúteos y abdomen contraídos. Empujar la barra desde la parte superior del pecho hacia arriba por encima de la cabeza, bloqueando los codos de forma controlada.',
			},
			{
				name: 'Press de hombros sentado con mancuernas',
				animationId: 'press-hombros-sentado-mancuernas',
				equipment: 'Mancuernas, banco vertical (80°-85°).',
				muscles: 'Deltoides anterior, deltoides lateral, tríceps.',
				technique:
					'Sentado con la espalda apoyada, bajar las mancuernas hasta la altura de las orejas/mentón y empujar verticalmente sin chocar las mancuernas arriba.',
			},
			{
				name: 'Press Arnold',
				animationId: 'press-arnold',
				equipment: 'Mancuernas, banco vertical.',
				muscles: 'Deltoides anterior, deltoides lateral.',
				technique:
					'Iniciar con palmas mirando hacia ti a la altura del pecho; conforme empujas hacia arriba, rotas las muñecas 180° finalizando en agarre prono.',
			},
			{
				name: 'Elevaciones frontales con mancuernas o disco',
				animationId: 'elevaciones-frontales-mancuernas',
				equipment: 'Mancuernas o un disco de pesa.',
				muscles: 'Deltoides anterior (aislamiento).',
				technique:
					'Elevar la carga al frente con codos levemente flexionados hasta la altura de la vista o ligeramente por encima. Bajada lenta.',
			},
			{
				name: 'Elevaciones frontales en polea baja',
				animationId: 'elevaciones-frontales-polea-baja',
				equipment: 'Polea baja con cuerda o barra recta.',
				muscles: 'Deltoides anterior.',
				technique:
					'La polea mantiene una tensión continua durante todo el rango de movimiento, especialmente en la parte inicial.',
			},
		],
		tips: [
			'Ten en cuenta que el deltoides anterior ya recibe una carga de trabajo muy alta durante los ejercicios de empuje de pecho (press plano e inclinado).',
			'Mantén la zona lumbar neutra y evita arquear la espalda en exceso al levantar peso sobre la cabeza.',
		],
	},
	{
		id: 'deltoides-lateral',
		title: 'Deltoides Lateral',
		latin: 'Deltoideus (pars acromialis)',
		category: 'hombros',
		categoryColor: '#a855f7',
		description: [
			'Se ubica en la cara externa del hombro. Es el músculo clave para aportar anchura corporal y dar el aspecto redondeado ("hombros en 3D").',
			'Función: abducción del brazo (elevar el brazo de manera lateral hacia afuera en el plano frontal).',
		],
		equipment: [
			'Mancuernas',
			'Estación de poleas ajustables',
			'Máquina de elevaciones laterales (Lateral Raise Machine)',
			'Banco reclinable',
		],
		exercises: [
			{
				name: 'Elevaciones laterales con mancuernas',
				animationId: 'elevaciones-laterales-mancuernas',
				equipment: 'Mancuernas.',
				muscles: 'Deltoides lateral.',
				technique:
					'De pie o sentado, elevar los brazos hacia los costados en el plano escapular (30° hacia adelante del torso), meñiques ligeramente elevados o muñecas neutras, sin usar impulso del cuerpo.',
			},
			{
				name: 'Elevaciones laterales en polea baja (unilateral)',
				animationId: 'elevaciones-laterales-polea-baja',
				equipment: 'Polea baja, maneral individual.',
				muscles: 'Deltoides lateral.',
				technique:
					'Pasar el cable por detrás o por delante del cuerpo y elevar el brazo lateralmente. Ofrece tensión uniforme en todo el recorrido a diferencia de la mancuerna.',
			},
			{
				name: 'Elevaciones laterales recostado en banco inclinado',
				animationId: 'elevaciones-laterales-banco-inclinado',
				equipment: 'Banco inclinado a 45°-60°, mancuerna.',
				muscles: 'Deltoides lateral.',
				technique:
					'Tumbarse de lado sobre el banco e iniciar la elevación lateral. Aumenta la resistencia en el punto de máximo estiramiento inicial.',
			},
			{
				name: 'Elevaciones laterales en máquina',
				animationId: 'elevaciones-laterales-maquina',
				equipment: 'Máquina específica de deltoides lateral.',
				muscles: 'Deltoides lateral.',
				technique:
					'Los cojines se apoyan directamente en los antebrazos/codos, eliminando el agarre de la mano y aislando el deltoides por completo.',
			},
		],
		tips: [
			'No uses un peso excesivo que te obligue a balancear la cadera o trapecios. La clave de la hipertrofia del deltoides lateral es la técnica estricta y el volumen de trabajo.',
			'Mantén los hombros deprimidos (lejos de las orejas) durante todo el recorrido para no involucrar al trapecio superior.',
		],
	},
	{
		id: 'deltoides-posterior',
		title: 'Deltoides Posterior',
		latin: 'Deltoideus (pars spinalis)',
		category: 'hombros',
		categoryColor: '#a855f7',
		description: [
			'Ubicado en la cara trasera de la articulación del hombro. Es crucial para la salud articular del hombro, la postura erguida y el equilibrio con la cadena anterior.',
			'Función: extensión horizontal del hombro, rotación externa y extensión del brazo hacia atrás.',
		],
		equipment: [
			'Mancuernas',
			'Máquina Pec Deck invertida (Reverse Fly / Rear Delt Machine)',
			'Estación de doble polea cruzada y polea alta con cuerda',
			'Banco plano o inclinado',
		],
		exercises: [
			{
				name: 'Vuelos posteriores con mancuernas (Pájaro)',
				animationId: 'vuelos-posteriores-mancuernas',
				equipment: 'Mancuernas, opcional: banco inclinado para apoyar el pecho.',
				muscles: 'Deltoides posterior, romboides, trapecio medio.',
				technique:
					'Inclinarse hacia adelante con el torso paralelo al suelo (o apoyado en banco). Elevar las mancuernas abriendo los brazos en cruz con codos levemente flexionados.',
			},
			{
				name: 'Aperturas invertidas en máquina (Reverse Pec Deck)',
				animationId: 'aperturas-invertidas-maquina',
				equipment: 'Máquina Pec Deck ajustada en posición invertida.',
				muscles: 'Deltoides posterior.',
				technique:
					'Sentado mirando a la máquina, agarrar las empuñaduras y empujar hacia atrás manteniendo los brazos extendidos pero no bloqueados.',
			},
			{
				name: 'Cruces de polea alta para deltoides posterior',
				animationId: 'cruces-polea-alta-deltoides-posterior',
				equipment: 'Estación de doble polea alta (sin agarres o con manerales).',
				muscles: 'Deltoides posterior.',
				technique:
					'Cruzar los cables (mano derecha agarra polea izquierda y viceversa), y tirar hacia atrás abriendo los brazos a la altura de los hombros.',
			},
			{
				name: 'Face Pull enfocado en hombro posterior',
				animationId: 'face-pull-polea-alta',
				equipment: 'Polea alta con cuerda.',
				muscles: 'Deltoides posterior, manguito rotador, trapecio superior/medio.',
				technique:
					'Jalar la cuerda hacia la altura de los ojos/frente, separando las manos y asegurando rotación externa del hombro.',
			},
		],
		tips: [
			'Es un grupo muscular que suele responder mejor a rangos de repeticiones de moderados a altos (12 a 20 repeticiones) con control técnico estricto.',
			'Evita juntar excesivamente las escápulas si quieres priorizar el deltoides posterior sobre los romboides.',
		],
	},
	{
		id: 'biceps',
		title: 'Bíceps',
		latin: 'Biceps brachii',
		category: 'brazos',
		categoryColor: '#ec4899',
		description: [
			'Se ubica en la cara anterior del brazo y posee dos cabezas: cabeza larga (cara externa, aporta el pico) y cabeza corta (cara interna, aporta grosor).',
			'El músculo braquial anterior, situado debajo del bíceps, contribuye a la anchura del brazo.',
			'Funciones: flexión de codo y supinación del antebrazo (girar la palma hacia arriba).',
		],
		equipment: [
			'Barra Z (curva), barra recta olímpica y mancuernas',
			'Banco Scott (predicador) y banco inclinado (45°-60°)',
			'Polea baja con barra recta, cuerda o manerales',
		],
		exercises: [
			{
				name: 'Curl de bíceps con barra Z o barra recta',
				animationId: 'curl-biceps-barra-z',
				equipment: 'Barra Z o barra recta, discos.',
				muscles: 'Bíceps braquial (cabeza larga y corta), braquial anterior.',
				technique:
					'De pie, codos pegados a los costados, flexionar los codos llevando la barra hacia el pecho. La barra Z reduce el estrés en las muñecas.',
			},
			{
				name: 'Curl alterno / simultáneo con mancuernas',
				animationId: 'curl-alterno-mancuernas',
				equipment: 'Mancuernas.',
				muscles: 'Bíceps braquial.',
				technique:
					'Iniciar en posición neutra (palmas mirándose) y rotar la muñeca a supinación (palma hacia arriba) a medida que se eleva el peso.',
			},
			{
				name: 'Curl martillo con mancuernas (Hammer Curl)',
				animationId: 'curl-martillo-mancuernas',
				equipment: 'Mancuernas.',
				muscles: 'Braquiorradial (antebrazo), braquial anterior, bíceps (cabeza larga).',
				technique:
					'Mantener el agarre neutro (palmas mirándose) durante todo el movimiento. Excelente para dar grosor al brazo.',
			},
			{
				name: 'Curl en banco Scott / Predicador',
				animationId: 'curl-banco-scott',
				equipment: 'Banco Scott, barra Z o mancuerna.',
				muscles: 'Cabeza corta del bíceps (aislamiento estricto).',
				technique:
					'Brazos apoyados firmemente en el almohadón. Evita bloquear completamente los codos en el punto más bajo para proteger los tendones.',
			},
			{
				name: 'Curl inclinado con mancuernas',
				animationId: 'curl-inclinado-mancuernas',
				equipment: 'Banco inclinado a 45°-60°, mancuernas.',
				muscles: 'Cabeza larga del bíceps (máximo estiramiento).',
				technique:
					'Sentado en el banco reclinado, dejar colgar los brazos por detrás del torso y realizar el curl manteniendo los codos fijos atrás.',
			},
			{
				name: 'Curl en polea baja con cuerda',
				animationId: 'curl-polea-baja-cuerda',
				equipment: 'Polea baja, accesorio de cuerda.',
				muscles: 'Bíceps y braquial.',
				technique: 'Mantiene la tensión constante tanto al subir como al bajar el peso.',
			},
		],
		tips: [
			'Evita mover los codos hacia adelante o impulsarte con la cadera para levantar el peso.',
			'Para un desarrollo equilibrado, combina ejercicios con el codo por detrás del torso (curl inclinado), neutral (curl de pie) y por delante (banco Scott).',
		],
	},
	{
		id: 'triceps',
		title: 'Tríceps',
		latin: 'Triceps brachii',
		category: 'brazos',
		categoryColor: '#ec4899',
		description: [
			'Se ubica en la cara posterior del brazo y conforma aproximadamente el 60% del volumen total del brazo.',
			'Posee tres cabezas: cabeza larga (origen en la escápula, cruza la articulación del hombro), cabeza lateral (cara externa, forma la "herradura") y cabeza medial (cara profunda y baja).',
			'Función: extensión del codo y (la cabeza larga) extensión de hombro.',
		],
		equipment: [
			'Polea alta con cuerda, barra recta, barra en V o maneral unilateral',
			'Barra Z y mancuernas',
			'Barras paralelas, estación de fondos y banco plano',
		],
		exercises: [
			{
				name: 'Extensión de tríceps en polea alta con cuerda',
				animationId: 'extension-triceps-polea-alta',
				equipment: 'Polea alta, accesorio de cuerda.',
				muscles: 'Cabeza lateral y medial del tríceps.',
				technique:
					'Codos pegados a los costados, extender los brazos hacia abajo y separar los extremos de la cuerda al final de la contracción.',
			},
			{
				name: 'Press francés con barra Z en banco plano (Skullcrushers)',
				animationId: 'press-frances-barra-z',
				equipment: 'Barra Z, banco plano.',
				muscles: 'Cabeza larga y lateral del tríceps.',
				technique:
					'Tumbado boca arriba, flexionar los codos llevando la barra hacia la frente o justo detrás de la cabeza, extender manteniendo los codos fijos.',
			},
			{
				name: 'Extensión por encima de la cabeza con mancuerna (Copa)',
				animationId: 'extension-triceps-copa',
				equipment: 'Mancuerna pesada (o cuerda en polea baja), banco sentado.',
				muscles: 'Cabeza larga del tríceps (máximo estiramiento por elevación del hombro).',
				technique:
					'Sostener una mancuerna verticalmente con ambas manos por detrás de la cabeza y extender los codos verticalmente.',
			},
			{
				name: 'Fondos en paralelas para tríceps',
				animationId: 'fondos-paralelas-triceps',
				equipment: 'Barras paralelas / máquina asistida de fondos.',
				muscles: 'Tríceps (enfoque total), deltoides anterior, pectoral.',
				technique:
					'Mantener el torso erguido / vertical (a diferencia del fondo de pecho) y codos cerrados junto al cuerpo durante la flexión y extensión.',
			},
			{
				name: 'Press de banca con agarre cerrado',
				animationId: 'press-banca-agarre-cerrado',
				equipment: 'Barra olímpica, banco plano.',
				muscles: 'Tríceps, pectoral medio, deltoides anterior.',
				technique:
					'Sujetar la barra con manos separadas a la anchura de los hombros (no demasiado juntas para cuidar las muñecas), bajar al esternón y empujar con los tríceps.',
			},
		],
		tips: [
			'No abras los codos hacia los lados durante ejercicios como el press francés o las extensiones por encima de la cabeza.',
			'Incluye al menos un ejercicio con el brazo elevado por encima del hombro para estimular adecuadamente la cabeza larga del tríceps.',
		],
	},
	{
		id: 'antebrazos',
		title: 'Antebrazos',
		latin: 'Musculi antebrachii',
		category: 'brazos',
		categoryColor: '#ec4899',
		description: [
			'El antebrazo contiene una alta cantidad de músculos pequeños organizados en compartimentos: flexores de la muñeca y dedos (cara interna/palmar) y extensores de la muñeca y dedos (cara externa/dorsal).',
			'El braquiorradial, músculo grande en la cara superior externa, es responsable de flexionar el codo en pronación/agarre neutro.',
			'Funciones: agarre (fuerza de prensión), flexión, extensión, pronación y supinación de la muñeca.',
		],
		equipment: [
			'Barra recta, barra Z, mancuernas y discos de pesa sin agarre',
			'Rodillo de muñeca (Wrist Roller)',
			'Agarres gruesos (Fat Gripz)',
		],
		exercises: [
			{
				name: 'Curl de muñeca con barra en supinación (Flexiones de muñeca)',
				animationId: 'curl-muneca-supinacion',
				equipment: 'Barra recta o mancuernas, banco plano.',
				muscles: 'Músculos flexores del antebrazo.',
				technique:
					'Apoyar los antebrazos en un banco con las palmas mirando hacia arriba. Dejar rodar la barra hasta los dedos y flexionar las muñecas hacia arriba.',
			},
			{
				name: 'Curl de muñeca inverso con barra (Extensiones de muñeca)',
				animationId: 'curl-muneca-inverso',
				equipment: 'Barra o mancuernas, banco plano.',
				muscles: 'Músculos extensores del antebrazo.',
				technique:
					'Apoyar los antebrazos con las palmas mirando hacia abajo. Elevar la barra hacia arriba extendiendo las muñecas.',
			},
			{
				name: 'Curl inverso con barra Z',
				animationId: 'curl-inverso-barra-z',
				equipment: 'Barra Z, discos.',
				muscles: 'Braquiorradial, braquial anterior, extensores de la muñeca.',
				technique:
					'Sujetar la barra Z en pronación (palmas mirando hacia abajo) y hacer un curl de bíceps tradicional.',
			},
			{
				name: "Paseo del granjero (Farmer's Carry)",
				animationId: 'paseo-del-granjero',
				equipment: 'Mancuernas muy pesadas, pesas rusas (Kettlebells) o barras de granjero.',
				muscles: 'Músculos de agarre (isométrico), trapecios, core.',
				technique:
					'Caminar erguido manteniendo los pesos a los costados durante una distancia o tiempo determinado manteniendo el agarre máximo.',
			},
			{
				name: 'Pellizco de discos (Pinch Grip)',
				animationId: 'pellizco-de-discos',
				equipment: 'Dos discos lisos de pesas.',
				muscles: 'Flexores de los dedos y pulgar.',
				technique:
					'Juntar dos discos cara a cara y sostenerlos suspendidos utilizando únicamente las yemas de los dedos durante un tiempo objetivo.',
			},
		],
		tips: [
			'Los antebrazos reciben mucho estímulo indirecto al realizar pesos muertos, dominadas y remos pesados.',
			'Se recomienda entrenarlos al final de la sesión para no agotar la fuerza de agarre antes de tus ejercicios principales.',
		],
	},
	// ================= Tren Inferior =================
	{
		id: 'cuadriceps',
		title: 'Cuádriceps',
		latin: 'Quadriceps femoris',
		category: 'cuadriceps',
		categoryColor: '#ff4d4d',
		description: [
			'El grupo muscular más voluminoso del cuerpo humano, situado en la cara anterior del muslo.',
			'Consta de 4 cabezas: vasto lateral (cara externa), vasto medial (cara interna, "gota de agua"), vasto intermedio (cara profunda) y recto femoral (cara central, cruza la cadera y la rodilla).',
			'Función: extensión de la rodilla y flexión de cadera (recto femoral).',
		],
		equipment: [
			'Barra olímpica, jaula de sentadillas (Squat Rack) y mancuernas',
			'Prensa de piernas a 45°',
			'Máquina Hacka (Hack Squat)',
			'Máquina de extensión de piernas (Leg Extension)',
		],
		exercises: [
			{
				name: 'Sentadilla trasera con barra (Back Squat)',
				animationId: 'sentadilla-trasera-barra',
				equipment: 'Barra olímpica, discos, jaula de potencia.',
				muscles: 'Cuádriceps (global), glúteo mayor, aductores, erectores espinales.',
				technique:
					'Colocar la barra sobre los trapecios, descender flexionando cadera y rodillas hasta romper el paralelo (90° o más), mantener la espalda neutra y subir con potencia.',
			},
			{
				name: 'Sentadilla frontal (Front Squat)',
				animationId: 'sentadilla-frontal',
				equipment: 'Barra olímpica, jaula.',
				muscles: 'Cuádriceps (mayor demanda en el recto femoral) y core.',
				technique:
					'Apoyar la barra sobre los deltoides anteriores con codos elevados. Permite un torso más vertical reduciendo cizalla lumbar.',
			},
			{
				name: 'Prensa de piernas a 45° (Leg Press)',
				animationId: 'prensa-piernas-45',
				equipment: 'Máquina de prensa a 45°.',
				muscles: 'Cuádriceps, glúteos.',
				technique:
					'Colocar los pies a la anchura de caderas en el centro de la plataforma. Descender hasta formar 90° en las rodillas sin despegar la pelvis de la almohadilla (guiño de cadera).',
			},
			{
				name: 'Sentadilla Hacka (Hack Squat Machine)',
				animationId: 'sentadilla-hacka',
				equipment: 'Máquina Hacka.',
				muscles: 'Cuádriceps (con alto grado de aislamiento y estabilidad).',
				technique:
					'Con la espalda apoyada en el respaldo inclinado, descender profundamente. Excelente para llevar las piernas al fallo con seguridad.',
			},
			{
				name: 'Extensión de piernas en máquina (Leg Extension)',
				animationId: 'extension-piernas-maquina',
				equipment: 'Máquina de extensión de piernas.',
				muscles: 'Cuádriceps (aislamiento, con énfasis en el recto femoral).',
				technique:
					'Ajustar el rodillo sobre los tobillos. Extender las rodillas por completo, pausar 1 segundo arriba y controlar la bajada.',
			},
			{
				name: 'Zancadas / Lunges caminando',
				animationId: 'zancadas-caminando',
				equipment: 'Mancuernas o barra sobre los hombros.',
				muscles: 'Cuádriceps, glúteo mayor, isquiotibiales.',
				technique:
					'Dar pasos largos hacia adelante, bajando la rodilla trasera hacia el suelo manteniendo el torso estable.',
			},
		],
		tips: [
			'Asegúrate de trabajar en todo el rango de movimiento que tus articulaciones permitan de forma segura.',
			'Evita que las rodillas colapsen hacia adentro (valgo de rodilla) durante la subida en las sentadillas.',
		],
	},
	{
		id: 'isquiotibiales',
		title: 'Isquiotibiales (Femorales)',
		latin: 'Biceps femoris, semitendinosus, semimembranosus',
		category: 'cadena-posterior',
		categoryColor: '#c90e1e',
		description: [
			'Grupo muscular ubicado en la cara posterior del muslo, compuesto por tres músculos: bíceps femoral (cabeza larga y corta, cara externa), semitendinoso (cara interna) y semimembranoso (cara interna profunda).',
			'Funciones: flexión de la rodilla y extensión de la cadera.',
		],
		equipment: [
			'Máquina de curl femoral tumbado (Lying Leg Curl)',
			'Máquina de curl femoral sentado (Seated Leg Curl)',
			'Barra olímpica y mancuernas',
			'Máquina GHD (Glute-Ham Raise)',
		],
		exercises: [
			{
				name: 'Peso muerto rumano (Romanian Deadlift - RDL)',
				animationId: 'peso-muerto-rumano',
				equipment: 'Barra olímpica o mancuernas pesadas.',
				muscles: 'Isquiotibiales (énfasis en extensión de cadera), glúteo mayor, erectores espinales.',
				technique:
					'Rodillas levemente flexionadas (fijas), llevar la cadera hacia atrás (bisagra de cadera) bajando el peso cerca de las espinillas hasta sentir un estiramiento profundo en femorales.',
			},
			{
				name: 'Curl femoral sentado en máquina',
				animationId: 'curl-femoral-sentado',
				equipment: 'Máquina de curl femoral sentado.',
				muscles: 'Isquiotibiales (flexión de rodilla).',
				technique:
					'Ajustar el respaldo y el rodillo sobre los tobillos. Al estar la cadera flexionada a 90°, coloca a los isquiotibiales en un estiramiento previo eficiente para hipertrofia.',
			},
			{
				name: 'Curl femoral tumbado en máquina',
				animationId: 'curl-femoral-tumbado',
				equipment: 'Máquina de curl femoral tumbado.',
				muscles: 'Isquiotibiales.',
				technique:
					'Acostarse boca abajo, flexionar las piernas llevando los talones hacia los glúteos, evitando levantar la cadera del banco.',
			},
			{
				name: 'Buenos días (Good Mornings)',
				animationId: 'buenos-dias',
				equipment: 'Barra olímpica.',
				muscles: 'Isquiotibiales, glúteos, zona lumbar.',
				technique:
					'Colocar la barra sobre los trapecios. Inclinar el torso hacia adelante mediante bisagra de cadera manteniendo la columna neutra.',
			},
			{
				name: 'Glute-Ham Raise (GHR)',
				animationId: 'glute-ham-raise',
				equipment: 'Estación GHD.',
				muscles: 'Isquiotibiales, glúteos, gemelos.',
				technique:
					'Fijar los pies en la máquina y descender el torso mediante extensión de rodillas/cadera y volver a subir tirando con los isquiotibiales.',
			},
		],
		tips: [
			'Para un desarrollo completo, combina siempre un ejercicio basado en la bisagra de cadera (como el Peso Muerto Rumano) con uno basado en la flexión de rodilla (como el Curl Femoral Sentado).',
		],
	},
	{
		id: 'gluteos',
		title: 'Glúteos',
		latin: 'Gluteus maximus, medius et minimus',
		category: 'cadena-posterior',
		categoryColor: '#c90e1e',
		description: [
			'El complejo de los glúteos es la masa muscular más potente del cuerpo humano.',
			'Glúteo mayor: el más grande y superficial; responsable de la extensión y rotación externa de la cadera.',
			'Glúteo medio: cara lateral de la pelvis; abductor de la cadera y estabilizador pélvico al caminar o estar en un solo pie.',
			'Glúteo menor: situado debajo del medio; colabora en la abducción y rotación.',
		],
		equipment: [
			'Barra olímpica, discos, mancuernas y pesas rusas',
			'Banco plano y almohadilla protectora para barra (Hip Thrust Pad)',
			'Polea baja con tobillera y máquina de abducción de cadera',
			'Bandas de resistencia elásticas (Booty bands)',
		],
		exercises: [
			{
				name: 'Hip Thrust con barra (Empuje de cadera)',
				animationId: 'hip-thrust-barra',
				equipment: 'Barra olímpica, almohadilla protectora, banco plano firmemente apoyado.',
				muscles: 'Glúteo mayor (máxima tensión en acortamiento), isquiotibiales, cuádriceps.',
				technique:
					'Escápulas apoyadas en el banco, barra sobre la pelvis. Empujar con los talones hasta alinear la pelvis con los hombros y rodillas (90° en rodillas arriba). Reorganizar la mirada hacia adelante.',
			},
			{
				name: 'Sentadilla búlgara (Bulgarian Split Squat)',
				animationId: 'sentadilla-bulgara',
				equipment: 'Banco o cajón, mancuernas.',
				muscles: 'Glúteo mayor/medio, cuádriceps.',
				technique:
					'Apoyar el empeine del pie trasero en el banco. Para enfatizar glúteo: inclinar ligeramente el torso hacia adelante e inclinarse en bisagra.',
			},
			{
				name: 'Patada de glúteo en polea baja (Cable Kickback)',
				animationId: 'patada-gluteo-polea-baja',
				equipment: 'Polea baja, tobillera con mosquetón.',
				muscles: 'Glúteo mayor.',
				technique:
					'Torso inclinado, sujetarse de la estructura de la polea y extender la pierna hacia atrás de forma controlada.',
			},
			{
				name: 'Abducción de cadera en máquina o polea',
				animationId: 'abduccion-cadera-maquina',
				equipment: 'Máquina de abducción o polea baja con tobillera.',
				muscles: 'Glúteo medio y menor.',
				technique:
					'Separar las piernas hacia los lados contra la resistencia de las almohadillas/polea. Crucial para la estabilidad y forma lateral.',
			},
			{
				name: 'Step-Ups (Subidas al cajón)',
				animationId: 'step-ups-cajon',
				equipment: 'Cajón firme o banco, mancuernas.',
				muscles: 'Glúteo mayor, cuádriceps.',
				technique:
					'Subir al cajón empujando activamente con el pie de arriba sin dar impulso con la pierna del suelo.',
			},
		],
		tips: [
			'En el Hip Thrust, realiza una retroversión pélvica en la cima (apretar los glúteos fuertemente sin arquear la zona lumbar).',
		],
	},
	{
		id: 'gemelos-pantorrillas',
		title: 'Gemelos y Pantorrillas',
		latin: 'Triceps surae',
		category: 'pantorrillas',
		categoryColor: '#14b8a6',
		description: [
			'El tríceps sural se encuentra en la parte posterior de la pierna y está formado por dos músculos principales.',
			'Gastrocnemio (gemelos): músculo biarticular con dos cabezas (medial y lateral). Cruza la rodilla y el tobillo.',
			'Sóleo: músculo profundo monoarticular situado debajo del gastrocnemio.',
			'Función: flexión plantar del pie (ponerse de puntillas) y asistencia en la flexión de rodilla.',
		],
		equipment: [
			'Máquina de elevación de talones de pie (Standing Calf Raise)',
			'Máquina de elevación de talones sentado (Seated Calf Raise)',
			'Prensa de piernas',
			'Mancuernas y escalón / step elevado',
		],
		exercises: [
			{
				name: 'Elevación de talones de pie en máquina',
				animationId: 'elevacion-talones-pie-maquina',
				equipment: 'Máquina de gemelo de pie.',
				muscles: 'Gastrocnemio (cabeza medial y lateral), sóleo.',
				technique:
					'Con las rodillas completamente extendidas (sin bloquear), apoyar la parte delantera de los pies en el escalón. Descender los talones al máximo para estirar y subir lo más alto posible.',
			},
			{
				name: 'Elevación de talones sentado en máquina',
				animationId: 'elevacion-talones-sentado',
				equipment: 'Máquina de gemelo sentado.',
				muscles: 'Sóleo (al estar la rodilla flexionada a 90°, el gastrocnemio se desactiva en gran medida).',
				technique:
					'Colocar el soporte sobre los muslos, bajar los talones profundamente y elevar de forma pausada.',
			},
			{
				name: 'Elevación de talones en prensa de piernas',
				animationId: 'elevacion-talones-prensa',
				equipment: 'Prensa de piernas a 45°.',
				muscles: 'Gastrocnemio y sóleo.',
				technique:
					'Colocar las puntas de los pies en el borde inferior de la plataforma con rodillas casi extendidas y realizar la flexión/extensión de tobillos.',
			},
			{
				name: 'Elevación unilateral de talones con mancuerna en step',
				animationId: 'elevacion-talones-unilateral-step',
				equipment: 'Step o escalón, una mancuerna.',
				muscles: 'Gastrocnemio, sóleo, estabilizadores del tobillo.',
				technique: 'Trabajar una pierna a la vez sosteniendo la mancuerna del mismo lado.',
			},
		],
		tips: [
			'Evita el efecto "rebote" (aprovechamiento de la elasticidad del tendón de Aquiles). Pausa 1-2 segundos en el punto de estiramiento abajo antes de subir.',
		],
	},
	// ================= Core / Zona Media =================
	{
		id: 'abdominales',
		title: 'Abdominales',
		latin: 'Rectus abdominis',
		category: 'core',
		categoryColor: '#abd600',
		description: [
			'El recto abdominal es un músculo par y vertical que se extiende a lo largo del frente del abdomen (conocido como el "six-pack").',
			'Función: flexión del tronco/columna vertebral, compresión de la cavidad abdominal y estabilización pélvica.',
		],
		equipment: [
			'Barra de dominadas / estación de fondos para elevación de piernas',
			'Polea alta con cuerda',
			'Rueda abdominal (Ab Wheel)',
			'Colchoneta de entrenamiento',
		],
		exercises: [
			{
				name: 'Crunch en polea alta (Cable Crunch)',
				animationId: 'crunch-polea-alta',
				equipment: 'Polea alta con cuerda, colchoneta.',
				muscles: 'Recto abdominal (con posibilidad de sobrecarga progresiva).',
				technique:
					'Arrodillado frente a la polea, sostener la cuerda al lado de la cabeza. Flexionar el tronco curvando la espina dorsal llevando los codos hacia las rodillas.',
			},
			{
				name: 'Rueda abdominal (Ab Wheel Rollout)',
				animationId: 'rueda-abdominal',
				equipment: 'Rueda abdominal, colchoneta para rodillas.',
				muscles: 'Recto abdominal (antiextensión), dorsal, serrato anterior.',
				technique:
					'Desde posición arrodillada, rodar la rueda hacia adelante manteniendo la espalda ligeramente curvada (no ahuecar la zona lumbar) y regresar contrayendo el abdomen.',
			},
			{
				name: 'Elevaciones de piernas colgado en barra',
				animationId: 'elevaciones-piernas-barra',
				equipment: 'Barra de dominadas.',
				muscles: 'Recto abdominal inferior, flexores de cadera.',
				technique:
					'Colgado de la barra, elevar las piernas o rodillas hacia el pecho, asegurándose de bascular la pelvis hacia arriba para activar el abdomen y no solo los flexores de cadera.',
			},
			{
				name: 'Crunch abdominal tradicional en colchoneta',
				animationId: 'crunch-abdominal-colchoneta',
				equipment: 'Colchoneta.',
				muscles: 'Recto abdominal superior.',
				technique:
					'Acostado boca arriba con rodillas flexionadas, despegar las escápulas del suelo contrayendo el abdomen sin tirar del cuello con las manos.',
			},
			{
				name: 'Plancha frontal isométrica (Plank)',
				animationId: 'plancha-frontal',
				equipment: 'Colchoneta.',
				muscles: 'Recto abdominal, transverso del abdomen, glúteos.',
				technique:
					'Apoyar antebrazos y puntas de pie. Mantener una línea recta desde la cabeza a los talones en contracción isométrica.',
			},
		],
		tips: [
			'Los abdominales son un músculo como cualquier otro: responden a la sobrecarga progresiva con peso (ej. crunch en polea) y no solo a repeticiones infinitas sin resistencia.',
		],
	},
	{
		id: 'oblicuos',
		title: 'Oblicuos',
		latin: 'Obliquus externus et internus abdominis',
		category: 'core',
		categoryColor: '#abd600',
		description: [
			'Los músculos oblicuos se encuentran a los costados de la pared abdominal: oblicuo externo (capa más superficial) y oblicuo interno (capa profunda debajo del externo).',
			'Funciones: rotación del torso, flexión lateral del tronco y estabilización (anti-rotación y anti-flexión lateral).',
		],
		equipment: [
			'Estación de polea ajustable en altura',
			'Mancuernas, discos y balones medicinales',
			'Banco de hiperextensión de 45° o colchoneta',
		],
		exercises: [
			{
				name: 'Leñador en polea (Cable Woodchopper)',
				animationId: 'lenador-polea',
				equipment: 'Polea ajustable con maneral individual o cuerda.',
				muscles: 'Oblicuos internos y externos, recto abdominal.',
				technique:
					'De alto a bajo: girar el torso diagonalmente hacia abajo. De bajo a alto: girar el torso diagonalmente hacia arriba. Mantener los brazos extendidos y pivotar con la pierna trasera.',
			},
			{
				name: 'Plancha lateral (Side Plank)',
				animationId: 'plancha-lateral',
				equipment: 'Colchoneta.',
				muscles: 'Oblicuo externo e interno, cuadrado lumbar.',
				technique:
					'Apoyar un antebrazo de lado y el lateral del pie, manteniendo la cadera elevada y el cuerpo alineado durante un tiempo determinado.',
			},
			{
				name: 'Giros rusos (Russian Twists) con disco',
				animationId: 'giros-rusos',
				equipment: 'Disco, mancuerna o balón medicinal, colchoneta.',
				muscles: 'Oblicuos, recto abdominal.',
				technique:
					'Sentado en el suelo con el torso inclinado a 45° y pies elevados opcionalmente, rotar el torso de izquierda a derecha llevando el peso a cada lado.',
			},
			{
				name: 'Flexión lateral del torso en banco de hiperextensiones',
				animationId: 'flexion-lateral-banco',
				equipment: 'Banco de hiperextensión a 45°.',
				muscles: 'Oblicuos, cuadrado lumbar.',
				technique:
					'Posicionarse de lado en el banco de hiperextensión, bajar el torso lateralmente hacia el suelo y subir mediante la contracción del oblicuo.',
			},
			{
				name: 'Press Pallof (Anti-rotación)',
				animationId: 'press-pallof',
				equipment: 'Polea a la altura del pecho o banda de resistencia.',
				muscles: 'Oblicuos, transverso del abdomen (estabilidad pura).',
				technique:
					'De pie y de lado a la polea, sostener el cable en el centro del pecho y extender los brazos hacia adelante resistiendo la fuerza del cable que intenta rotar el torso.',
			},
		],
		tips: [
			'Combina ejercicios de rotación activa (como leñadores) con ejercicios de anti-rotación (como el Press Pallof) para una cintura fuerte y funcional.',
		],
	},
	{
		id: 'zona-lumbar',
		title: 'Zona Lumbar',
		latin: 'Erector spinae / Quadratus lumborum',
		category: 'core',
		categoryColor: '#abd600',
		description: [
			'La zona lumbar está dominada por los erectores de la columna (Erector Spinae: espinoso, longísimo e iliocostales) y el cuadrado lumbar.',
			'Función: extensión de la columna vertebral, inclinación lateral y prevención de la flexión indebida de la columna bajo carga.',
		],
		equipment: [
			'Banco de hiperextensión a 45° u horizontal',
			'Barra olímpica, discos y mancuernas',
			'Colchoneta para suelo',
		],
		exercises: [
			{
				name: 'Hiperextensiones en banco a 45°',
				animationId: 'hiperextensiones-banco-45',
				equipment: 'Banco de hiperextensión a 45° (opcional: sostener un disco contra el pecho).',
				muscles: 'Erectores espinales, glúteo mayor, isquiotibiales.',
				technique:
					'Colocar el soporte justo debajo de las crestas ilíacas. Flexionar la cadera hacia abajo y extender el torso hasta alinear la columna de forma neutra (evitar la hiperextensión excesiva al final).',
			},
			{
				name: 'Peso muerto convencional',
				animationId: 'peso-muerto-convencional',
				equipment: 'Barra olímpica, discos.',
				muscles:
					'Erectores espinales (estabilización isométrica masiva), glúteos, isquiotibiales, dorsales, trapecios.',
				technique:
					'Levantar la barra desde el suelo mediante extensión simultánea de rodilla y cadera, manteniendo en todo momento la espalda recta y el core bloqueado.',
			},
			{
				name: 'Buenos días enfocado en espalda baja',
				animationId: 'buenos-dias',
				equipment: 'Barra liviana.',
				muscles: 'Erectores espinales, isquiotibiales, glúteos.',
				technique:
					'Con la barra asentada sobre los trapecios, inclinar la parte superior del cuerpo hacia adelante manteniendo la columna completamente neutra.',
			},
			{
				name: 'Superman en colchoneta',
				animationId: 'superman-colchoneta',
				equipment: 'Colchoneta.',
				muscles: 'Erectores de la columna (ejercicio de bajo impacto).',
				technique:
					'Tumbado boca abajo, elevar simultáneamente los brazos, el pecho y las piernas del suelo durante 2-3 segundos y descender.',
			},
			{
				name: 'Bird-Dog',
				animationId: 'bird-dog',
				equipment: 'Colchoneta.',
				muscles: 'Erectores espinales, glúteo; estabiliza el núcleo sin compresión vertebral.',
				technique:
					'En cuadrupedia (manos y rodillas en el suelo), extender la pierna derecha hacia atrás y el brazo izquierdo hacia adelante en línea recta. Alternar lados.',
			},
		],
		tips: [
			'En ejercicios lumbales, el objetivo principal es la estabilidad e isometría (mantener la curva neutra de la espalda) más que flexionar o extender bruscamente la columna con cargas elevadas.',
		],
	},
];

/** Devuelve el texto de búsqueda completo de un músculo */
export function getSearchableText(m: Muscle): string {
	return [
		m.title,
		m.latin,
		m.category,
		...m.description,
		...m.equipment,
		...m.exercises.flatMap((e) => [e.name, e.equipment, e.muscles, e.technique]),
		...m.tips,
	].join(' ');
}
