/**
 * MUSCLE_DATABASE
 * Base de datos anatómica en español para el mapa muscular interactivo.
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

export type AxialLoad = 'bajo' | 'medio' | 'alto';

export interface Exercise {
	name: string;
	/** Explicación biomecánica del ejercicio */
	biomechanics: string;
}

/** Lexicón regional del equipamiento */
export interface RegionalLexicon {
	/** España */
	es: string;
	/** México / Centroamérica */
	mx: string;
	/** Argentina / Uruguay */
	ar: string;
	/** Colombia / Chile / Andina */
	co: string;
}

export interface Muscle {
	id: string;
	title: string;
	latin: string;
	category: MuscleCategory;
	categoryColor: string;
	heads: string[];
	origin: string;
	insertion: string;
	/** Función biomecánica */
	action: string;
	/** Nivel de carga sobre la columna vertebral */
	axialLoad: AxialLoad;
	exercises: Exercise[];
	regional: RegionalLexicon;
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
	{
		id: 'pectoralis-major',
		title: 'Pectoral Mayor',
		latin: 'Pectoralis major',
		category: 'pecho',
		categoryColor: '#00fbfb',
		heads: ['Cabeza clavicular', 'Cabeza esternocostal'],
		origin: 'Mitad medial de la clavícula (cabeza clavicular); cara anterior del esternón y cartílagos costales 1.º-6.º (cabeza esternocostal).',
		insertion: 'Cresta del tubérculo mayor del húmero (labio lateral del surco intertubercular).',
		action: 'Aducción horizontal, rotación interna y aducción del húmero. La cabeza clavicular participa en la flexión del hombro; la esternocostal en la extensión desde posición flexionada.',
		axialLoad: 'bajo',
		exercises: [
			{
				name: 'Press de banca plano con barra',
				biomechanics:
					'Empuje horizontal con escápulas retraídas y fijadas al banco. El arco lumbar natural reduce el recorrido y traslada la carga a la cabeza esternocostal; la trayectoria ligeramente en J protege la cápsula anterior del hombro.',
			},
			{
				name: 'Press inclinado con mancuernas',
				biomechanics:
					'El banco a 30-45° desplaza el énfasis hacia la cabeza clavicular. Las mancuernas permiten mayor aducción final y exigen estabilización escapular, reduciendo la compensación del deltoide anterior.',
			},
			{
				name: 'Aperturas con mancuernas',
				biomechanics:
					'Movimiento de aducción horizontal con codo semirígido (~15°). Maximiza el estiramiento bajo carga del pectoral; el torque máximo aparece en el punto de mayor apertura del brazo.',
			},
		],
		regional: {
			es: 'Banco de press, mancuernas, multipower, máquina de contractora (peck deck)',
			mx: 'Banca de pesas, pesas, máquina Smith, máquina de aperturas',
			ar: 'Banco plano, mancuernas, máquina Smith, contractora',
			co: 'Banca, pesas, máquina Smith, máquina de mariposa',
		},
	},
	{
		id: 'deltoideus',
		title: 'Deltoide',
		latin: 'Deltoideus',
		category: 'hombros',
		categoryColor: '#a855f7',
		heads: ['Cabeza anterior (clavicular)', 'Cabeza lateral (acromial)', 'Cabeza posterior (espinal)'],
		origin: 'Tercio lateral de la clavícula (anterior), acromion (lateral) y espina de la escápula (posterior).',
		insertion: 'Tuberosidad deltoidea, cara lateral del húmero.',
		action: 'La cabeza lateral abduce el brazo; la anterior flexiona y rota internamente el húmero; la posterior extiende y rota externamente. Actúa en conjunto para elevar el brazo en todos los planos.',
		axialLoad: 'medio',
		exercises: [
			{
				name: 'Press militar de pie',
				biomechanics:
					'Empuje vertical multiarticular. El trayecto de la barra alrededor de la cabeza exige retroversión escapular y activación de las tres cabezas; al realizarlo de pie, la columna soporta carga axial moderada y el core estabiliza.',
			},
			{
				name: 'Elevaciones laterales',
				biomechanics:
					'Abducción en el plano escapular (~30° por delante del plano frontal) con pulgar hacia arriba. Aísla la cabeza lateral y minimiza el pinzamiento subacromial; el brazo de palanca largo exige cargas moderadas.',
			},
			{
				name: 'Pájaros en banco inclinado (peck-deck invertido)',
				biomechanics:
					'Abducción horizontal con tronco apoyado, que elimina el impulso del tren inferior. La resistencia máxima coincide con la contracción de la cabeza posterior, clave para el equilibrio rotador-cuff.',
			},
		],
		regional: {
			es: 'Mancuernas, multipower, máquina de elevaciones laterales, polea baja',
			mx: 'Pesas, máquina Smith, máquina de laterales, cable',
			ar: 'Mancuernas, máquina Smith, polea',
			co: 'Pesas, máquina Smith, polea baja',
		},
	},
	{
		id: 'biceps-brachii',
		title: 'Bíceps Braquial',
		latin: 'Biceps brachii',
		category: 'brazos',
		categoryColor: '#ec4899',
		heads: ['Cabeza larga', 'Cabeza corta'],
		origin: 'Cabeza larga: tubérculo supraglenoideo de la escápula. Cabeza corta: apófisis coracoides de la escápula.',
		insertion: 'Tuberosidad del radio y aponeurosis bicipital (fascia del antebrazo).',
		action: 'Flexión del codo, supinación del antebrazo (es el supinador más potente con el codo a 90°) y asistencia en la flexión del hombro.',
		axialLoad: 'bajo',
		exercises: [
			{
				name: 'Curl con barra Z de pie',
				biomechanics:
					'Flexión de codo con agarre semisupino que reduce la tensión en la muñeca. Los codos fijos al tronco impiden la asistencia del hombro; el pico de torque se da a ~90° de flexión.',
			},
			{
				name: 'Curl martillo con mancuernas',
				biomechanics:
					'Agarre neutro que transfiere parte del trabajo al braquial y braquiorradial. Reduce la supinación y permite cargas mayores con menor estrés capsular del codo.',
			},
			{
				name: 'Curl en banco inclinado',
				biomechanics:
					'Con el brazo por detrás del plano corporal, la cabeza larga se estira al máximo. El trabajo en posición elongada aumenta la tensión mecánica y el estímulo hipertrófico distal.',
			},
		],
		regional: {
			es: 'Barra Z, mancuernas, banco Scott (predicador), polea baja',
			mx: 'Barra Z, pesas, banco predicador, cable',
			ar: 'Barra W, mancuernas, banco Scott, polea',
			co: 'Barra Z, pesas, banco de predicador, polea',
		},
	},
	{
		id: 'triceps-brachii',
		title: 'Tríceps Braquial',
		latin: 'Triceps brachii',
		category: 'brazos',
		categoryColor: '#ec4899',
		heads: ['Cabeza larga', 'Cabeza lateral', 'Cabeza medial'],
		origin: 'Cabeza larga: tubérculo infraglenoideo de la escápula. Cabeza lateral: cara posterior del húmero, por encima del surco del nervio radial. Cabeza medial: cara posterior del húmero, por debajo del surco.',
		insertion: 'Olécranon del cúbito (cara proximal posterior).',
		action: 'Extensión del codo. La cabeza larga, al cruzar el hombro, también participa en la extensión y aducción del brazo.',
		axialLoad: 'bajo',
		exercises: [
			{
				name: 'Fondos en paralelas',
				biomechanics:
					'Extensión de codo con peso corporal y tronco inclinado hacia delante para equilibrar pecho y tríceps. El hombro no debe descender por debajo del codo para proteger la cápsula glenohumeral.',
			},
			{
				name: 'Extensión sobre la cabeza con mancuerna',
				biomechanics:
					'Con el hombro flexionado, la cabeza larga se estira completamente. El torque máximo aparece con el codo cerrado, lo que exige control excéntrico y codos apuntando al frente.',
			},
			{
				name: 'Extensión en polea alta con cuerda',
				biomechanics:
					'Resistencia constante en todo el recorrido. La cuerda permite separar las manos al final, aumentando la contracción de la cabeza lateral mediante ligera extensión de muñeca.',
			},
		],
		regional: {
			es: 'Paralelas (barras de fondos), polea alta con cuerda, barra Z',
			mx: 'Barras paralelas, polea con cuerda, barra Z',
			ar: 'Barras de fondos, polea con soga, barra W',
			co: 'Paralelas, polea con cuerda, barra Z',
		},
	},
	{
		id: 'latissimus-dorsi',
		title: 'Dorsal Ancho',
		latin: 'Latissimus dorsi',
		category: 'espalda',
		categoryColor: '#10b981',
		heads: ['Porción vertebral', 'Porción ilíaca', 'Porción costal'],
		origin: 'Apófisis espinosas T7-L5, fascia toracolumbar, cresta ilíaca posterior y caras externas de las últimas 3-4 costillas.',
		insertion: 'Fondo del surco intertubercular del húmero.',
		action: 'Extensión, aducción y rotación interna del húmero; lleva el brazo hacia el tronco (tracción). Deprime la cintura escapular y participa en la espiración forzada.',
		axialLoad: 'medio',
		exercises: [
			{
				name: 'Dominadas con agarre prono',
				biomechanics:
					'Tracción vertical con el peso corporal. El agarre prono amplio prioriza el dorsal ancho sobre el bíceps; iniciar con depresión escapular evita que el trapecio superior domine el movimiento.',
			},
			{
				name: 'Jalón al pecho en polea',
				biomechanics:
					'Variante asistible de la tracción vertical. La trayectoria de la barra hacia la clavícula mantiene el codo en el plano escapular y la carga axial sobre la columna es mínima al estar sentado y fijado.',
			},
			{
				name: 'Remo con barra inclinado',
				biomechanics:
					'Tracción horizontal con torso a ~45°. Combina dorsal ancho, romboides y porción media del trapecio; la posición de bisagra de cadera exige estabilidad lumbar isométrica.',
			},
		],
		regional: {
			es: 'Barra de dominadas, polea alta (jalón), barra olímpica',
			mx: 'Barra de dominadas, máquina de jalones, barra',
			ar: 'Barra de dominadas, polea, barra olímpica',
			co: 'Barra de dominadas, polea de jalón, barra',
		},
	},
	{
		id: 'trapezius',
		title: 'Trapecio',
		latin: 'Trapezius',
		category: 'espalda',
		categoryColor: '#10b981',
		heads: ['Porción descendente (superior)', 'Porción transversa (media)', 'Porción ascendente (inferior)'],
		origin: 'Protuberancia occipital externa, ligamento nucal y apófisis espinosas de C7 a T12.',
		insertion: 'Tercio lateral de la clavícula, acromion y espina de la escápula.',
		action: 'La porción superior eleva la escápula, la media la retrae (aduce) y la inferior la deprime. En conjunto rotan la escápula hacia arriba para permitir la elevación del brazo.',
		axialLoad: 'alto',
		exercises: [
			{
				name: 'Encogimientos con barra',
				biomechanics:
					'Elevación escapular pura con carga axial directa sobre la columna; por eso su carga axial es alta. El recorrido es corto y vertical, sin rotación del cuello, y el pico de contracción se sostiene 1-2 s.',
			},
			{
				name: 'Remo al mentón con agarre amplio',
				biomechanics:
					'Tracción vertical con codos altos que combina porciones superior y media con deltoide lateral. El agarre amplio reduce la rotación interna del húmero y el riesgo de pinzamiento subacromial.',
			},
			{
				name: 'Face pull en polea',
				biomechanics:
					'Tracción hacia la cara con rotación externa final. Refuerza la porción media e inferior junto al manguito rotador, contrarrestando la postura de hombros adelantada.',
			},
		],
		regional: {
			es: 'Barra olímpica, mancuernas, polea con cuerda, multipower',
			mx: 'Barra, pesas, polea con cuerda, máquina Smith',
			ar: 'Barra, mancuernas, polea con soga',
			co: 'Barra, pesas, polea con cuerda, Smith',
		},
	},
	{
		id: 'rectus-abdominis',
		title: 'Recto Abdominal',
		latin: 'Rectus abdominis',
		category: 'core',
		categoryColor: '#abd600',
		heads: ['Segmentos separados por 3-4 intersecciones tendinosas'],
		origin: 'Cresta y sínfisis del pubis.',
		insertion: 'Apófisis xifoides del esternón y caras externas de los cartílagos costales 5.º-7.º.',
		action: 'Flexión del tronco aproximando la caja torácica a la pelvis (o viceversa), retroversión pélvica y control excéntrico de la extensión lumbar. Estabiliza la presión intraabdominal.',
		axialLoad: 'bajo',
		exercises: [
			{
				name: 'Crunch con retroversión pélvica',
				biomechanics:
					'Flexión torácica corta iniciando con retroversión de la pelvis para pre-activar el recto. La zona lumbar permanece apoyada, evitando que el psoas ilíaco tome el control.',
			},
			{
				name: 'Elevación de piernas colgado',
				biomechanics:
					'Flexión inversa (la pelvis se acerca al tórax) colgado de una barra. Exige anti-extensión lumbar y control del impulso; doblar las rodillas reduce la demanda del psoas.',
			},
			{
				name: 'Plancha frontal',
				biomechanics:
					'Contracción isométrica anti-extensión con pelvis neutra y glúteos activos. Transfiere la estabilidad del core a patrones de carga como sentadilla y peso muerto.',
			},
		],
		regional: {
			es: 'Esterilla (colchoneta), barra de dominadas, rueda abdominal',
			mx: 'Colchoneta, barra de dominadas, rueda para abdomen',
			ar: 'Colchoneta, barra de dominadas, rueda de abdominales',
			co: 'Colchoneta, barra, rueda abdominal',
		},
	},
	{
		id: 'obliquus',
		title: 'Oblicuos',
		latin: 'Obliquus externus e internus abdominis',
		category: 'core',
		categoryColor: '#abd600',
		heads: ['Oblicuo externo', 'Oblicuo interno'],
		origin: 'Externo: caras externas de las costillas 5.ª-12.ª. Interno: fascia toracolumbar, cresta ilíaca y ligamento inguinal.',
		insertion: 'Externo: línea alba, tubérculo púbico y mitad anterior de la cresta ilíaca. Interno: línea alba, cartílagos costales 10.º-12.º y cresta púbica.',
		action: 'Rotación y flexión lateral del tronco (el externo rota hacia el lado contrario, el interno hacia el mismo lado). Generan y controlan la presión intraabdominal y la anti-rotación.',
		axialLoad: 'bajo',
		exercises: [
			{
				name: 'Plancha lateral',
				biomechanics:
					'Isométrico anti-flexión lateral apoyado sobre antebrazo y borde del pie. El oblicuo interno del lado inferior mantiene la cadera elevada; progresa elevando la pierna superior.',
			},
			{
				name: 'Pallof press en polea',
				biomechanics:
					'Anti-rotación: se empuja la manija al frente mientras la polea intenta rotar el tronco. Cuanto más se extienden los brazos, mayor es el brazo de palanca y la demanda sobre los oblicuos.',
			},
			{
				name: 'Giros rusos con carga',
				biomechanics:
					'Rotación torácica controlada con columna neutra (no flexionada) y carga ligera. El estímulo útil proviene del frenado excéntrico al final de cada giro, no de la velocidad.',
			},
		],
		regional: {
			es: 'Polea, balón medicinal, disco (disco olímpico), esterilla',
			mx: 'Cable, balón medicinal, disco, colchoneta',
			ar: 'Polea, pelota medicinal, disco, colchoneta',
			co: 'Polea, balón medicinal, disco, colchoneta',
		},
	},
	{
		id: 'quadriceps-femoris',
		title: 'Cuádriceps Femoral',
		latin: 'Quadriceps femoris',
		category: 'cuadriceps',
		categoryColor: '#ff4d4d',
		heads: ['Recto femoral', 'Vasto lateral', 'Vasto medial', 'Vasto intermedio'],
		origin: 'Recto femoral: espina ilíaca anteroinferior. Vastos: caras anterior y lateral del fémur y labios de la línea áspera.',
		insertion: 'Base de la rótula y, a través del tendón rotuliano, tuberosidad de la tibia.',
		action: 'Extensión de la rodilla (las cuatro cabezas). El recto femoral, al cruzar la cadera, también asiste en la flexión de la cadera.',
		axialLoad: 'alto',
		exercises: [
			{
				name: 'Sentadilla trasera con barra',
				biomechanics:
					'Extensión simultánea de cadera y rodilla con carga axial directa sobre la columna (carga axial alta). Romper el paralelo aumenta el torque de rodilla y el reclutamiento del vasto medial; el core mantiene la columna neutra.',
			},
			{
				name: 'Prensa de piernas 45°',
				biomechanics:
					'Empuje inclinado con la espalda soportada, lo que elimina la carga axial. Pies altos en la plataforma desplazan el trabajo a glúteo e isquiotibial; pies bajos, al cuádriceps.',
			},
			{
				name: 'Extensión de cuádriceps en máquina',
				biomechanics:
					'Cadena cinética abierta con torque máximo cerca de la extensión completa. Aísla el cuádriceps sin demanda estabilizadora; útil para congestión final y trabajo del vasto medial oblicuo.',
			},
		],
		regional: {
			es: 'Rack de sentadillas, barra olímpica, prensa de piernas, máquina de extensiones',
			mx: 'Rack, barra, prensa de piernas, máquina de extensión de cuádriceps',
			ar: 'Rack, barra, prensa 45°, máquina de cuádriceps',
			co: 'Rack de sentadilla, barra, prensa, máquina de extensiones',
		},
	},
	{
		id: 'isquiotibiales',
		title: 'Isquiotibiales',
		latin: 'Biceps femoris, semitendinosus, semimembranosus',
		category: 'cadena-posterior',
		categoryColor: '#c90e1e',
		heads: ['Bíceps femoral (cabeza larga y corta)', 'Semitendinoso', 'Semimembranoso'],
		origin: 'Tuberosidad isquiática (cabeza larga del bíceps, semitendinoso y semimembranoso) y labio lateral de la línea áspera del fémur (cabeza corta del bíceps).',
		insertion: 'Cabeza del peroné (bíceps femoral), cara medial superior de la tibia — pata de ganso (semitendinoso) y cóndilo medial posterior de la tibia (semimembranoso).',
		action: 'Flexión de la rodilla y extensión de la cadera. Controlan excéntricamente la flexión de cadera y la extensión de rodilla en la carrera; producen retroversión pélvica.',
		axialLoad: 'alto',
		exercises: [
			{
				name: 'Peso muerto rumano',
				biomechanics:
					'Bisagra de cadera con rodillas semirígidas y barra pegada a las piernas. Los isquiotibiales trabajan en estiramiento bajo carga (extensión de cadera) mientras la columna se mantiene neutra: carga axial alta pero bien distribuida.',
			},
			{
				name: 'Curl femoral tumbado en máquina',
				biomechanics:
					'Flexión de rodilla en cadena abierta con cadera estabilizada. El pico de torque se da al inicio de la flexión; apuntar las puntas de los pies hacia dentro enfatiza el semimembranoso.',
			},
			{
				name: 'Buenos días con barra',
				biomechanics:
					'Bisagra de cadera con la barra alta sobre la espalda, que alarga el brazo de palanca y multiplica el torque sobre la cadera. Exige cargas conservadoras y control lumbar estricto.',
			},
		],
		regional: {
			es: 'Barra olímpica, máquina de curl femoral, rack',
			mx: 'Barra, máquina de curl de piernas acostado, rack',
			ar: 'Barra, máquina de camilla isquiotibial, rack',
			co: 'Barra, máquina de femoral acostado, rack',
		},
	},
	{
		id: 'gluteus-maximus',
		title: 'Glúteo Mayor',
		latin: 'Gluteus maximus',
		category: 'cadena-posterior',
		categoryColor: '#c90e1e',
		heads: ['Porción superficial', 'Porción profunda'],
		origin: 'Cara glútea posterior del ilion, cara posterior del sacro y cóccix, y ligamento sacrotuberoso.',
		insertion: 'Tracto iliotibial (fibras superiores) y tuberosidad glútea del fémur (fibras inferiores).',
		action: 'Extensor más potente de la cadera; también rota externamente el muslo y estabiliza la pelvis en bipedestación. Las fibras superiores asisten en la abducción y las inferiores en la aducción.',
		axialLoad: 'alto',
		exercises: [
			{
				name: 'Hip thrust con barra',
				biomechanics:
					'Extensión de cadera con escápulas apoyadas en banco y barra sobre el pliegue de la cadera. El pico de torque coincide con la extensión completa, donde el glúteo se acorta: máxima contracción bajo carga sin carga axial vertebral directa.',
			},
			{
				name: 'Sentadilla profunda',
				biomechanics:
					'Al descender por debajo del paralelo, el glúteo mayor se estira y asume más torque extensor de cadera. La carga axial es alta, por lo que la técnica de bracing del core es determinante.',
			},
			{
				name: 'Zancada búlgara',
				biomechanics:
					'Extensión de cadera y rodilla unipodal con la pierna trasera elevada. La base de apoyo reducida obliga al glúteo mayor y medio a estabilizar la pelvis en el plano frontal.',
			},
		],
		regional: {
			es: 'Banco, barra olímpica, discos, rack',
			mx: 'Banca, barra, discos, rack',
			ar: 'Banco, barra, discos, rack',
			co: 'Banca, barra, discos, rack',
		},
	},
	{
		id: 'gastrocnemius',
		title: 'Gemelos (Gastrocnemio)',
		latin: 'Gastrocnemius',
		category: 'pantorrillas',
		categoryColor: '#14b8a6',
		heads: ['Cabeza medial', 'Cabeza lateral'],
		origin: 'Caras posteriores de los cóndilos femorales medial y lateral, y cápsula posterior de la rodilla.',
		insertion: 'Cara posterior del calcáneo, a través del tendón de Aquiles (formando el tríceps sural con el sóleo).',
		action: 'Flexión plantar del tobillo y, al cruzar la rodilla, asistencia en su flexión. Clave en la propulsión al caminar, correr y saltar.',
		axialLoad: 'medio',
		exercises: [
			{
				name: 'Elevación de talones de pie en máquina',
				biomechanics:
					'Flexión plantar con rodilla extendida, que recluta al gastrocnemio en su máxima longitud. La almohadilla sobre los hombros introduce carga axial moderada; la pausa en estiramiento elimina el rebote del tendón.',
			},
			{
				name: 'Elevación de talones sentado',
				biomechanics:
					'Con la rodilla a 90° el gastrocnemio se acorta y pierde eficiencia (insuficiencia activa), por lo que el trabajo se traslada al sóleo. Recorrido completo y tempo lento.',
			},
			{
				name: 'Saltos al cajón',
				biomechanics:
					'Pliometría del tríceps sural: ciclo estiramiento-acortamiento rápido que entrena la rigidez del tendón de Aquiles y la potencia reactiva de tobillo.',
			},
		],
		regional: {
			es: 'Máquina de gemelos de pie, máquina de gemelos sentado, cajón pliométrico',
			mx: 'Máquina de pantorrilla parado, máquina sentado, cajón para saltos',
			ar: 'Máquina de gemelos, máquina de pantorrillas sentado, cajón',
			co: 'Máquina de pantorrillas, máquina sentada, cajón pliométrico',
		},
	},
];

/** Devuelve el texto de búsqueda completo de un músculo */
export function getSearchableText(m: Muscle): string {
	return [
		m.title,
		m.latin,
		m.category,
		...m.heads,
		m.action,
		...m.exercises.map((e) => e.name),
		m.regional.es,
		m.regional.mx,
		m.regional.ar,
		m.regional.co,
	].join(' ');
}
