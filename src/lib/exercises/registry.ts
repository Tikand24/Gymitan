import { abduccionCaderaMaquinaAnimation } from './animations/abduccion-cadera-maquina';
import { crucesPoleasAnimation } from './animations/cruces-poleas';
import { curlAlternoMancuernasAnimation } from './animations/curl-alterno-mancuernas';
import { curlBancoScottAnimation } from './animations/curl-banco-scott';
import { curlBicepsBarraZAnimation } from './animations/curl-biceps-barra-z';
import { curlInclinadoMancuernasAnimation } from './animations/curl-inclinado-mancuernas';
import { curlMartilloMancuernasAnimation } from './animations/curl-martillo-mancuernas';
import { curlPoleaBajaCuerdaAnimation } from './animations/curl-polea-baja-cuerda';
import { dominadasAnimation } from './animations/dominadas';
import { elevacionTalonesPieMaquinaAnimation } from './animations/elevacion-talones-pie-maquina';
import { elevacionesLateralesMancuernasAnimation } from './animations/elevaciones-laterales-mancuernas';
import { extensionPiernasMaquinaAnimation } from './animations/extension-piernas-maquina';
import { extensionTricepsCopaAnimation } from './animations/extension-triceps-copa';
import { extensionTricepsPoleaAltaAnimation } from './animations/extension-triceps-polea-alta';
import { facePullPoleaAltaAnimation } from './animations/face-pull-polea-alta';
import { fondosParalelasPechoAnimation } from './animations/fondos-paralelas-pecho';
import { fondosParalelasTricepsAnimation } from './animations/fondos-paralelas-triceps';
import { pecDeckContractorAnimation } from './animations/pec-deck-contractor';
import { pesoMuertoRumanoAnimation } from './animations/peso-muerto-rumano';
import { prensaPiernas45Animation } from './animations/prensa-piernas-45';
import { pressBancaAgarreCerradoAnimation } from './animations/press-banca-agarre-cerrado';
import { pressBancaPlanoBarraAnimation } from './animations/press-banca-plano-barra';
import { pressFrancesBarraZAnimation } from './animations/press-frances-barra-z';
import { pressInclinadoMancuernasAnimation } from './animations/press-inclinado-mancuernas';
import { remoBancoInclinadoPechoApoyadoAnimation } from './animations/remo-banco-inclinado-pecho-apoyado';
import { remoConBarraAnimation } from './animations/remo-con-barra';
import { sentadillaHackaAnimation } from './animations/sentadilla-hacka';
import type { ExerciseAnimation } from './types';

/**
 * Registro central de animaciones de ejercicios.
 * Para añadir un nuevo ejercicio animado, crear su módulo en `./animations/`
 * y registrarlo aquí por su `animationId` de `src/data/muscles.ts`.
 */
const REGISTRY: Record<string, ExerciseAnimation> = {
	[pressBancaPlanoBarraAnimation.id]: pressBancaPlanoBarraAnimation,
	[pressInclinadoMancuernasAnimation.id]: pressInclinadoMancuernasAnimation,
	[crucesPoleasAnimation.id]: crucesPoleasAnimation,
	[pecDeckContractorAnimation.id]: pecDeckContractorAnimation,
	[fondosParalelasPechoAnimation.id]: fondosParalelasPechoAnimation,
	[curlBicepsBarraZAnimation.id]: curlBicepsBarraZAnimation,
	[curlAlternoMancuernasAnimation.id]: curlAlternoMancuernasAnimation,
	[curlMartilloMancuernasAnimation.id]: curlMartilloMancuernasAnimation,
	[curlBancoScottAnimation.id]: curlBancoScottAnimation,
	[curlInclinadoMancuernasAnimation.id]: curlInclinadoMancuernasAnimation,
	[curlPoleaBajaCuerdaAnimation.id]: curlPoleaBajaCuerdaAnimation,
	[extensionTricepsPoleaAltaAnimation.id]: extensionTricepsPoleaAltaAnimation,
	[pressFrancesBarraZAnimation.id]: pressFrancesBarraZAnimation,
	[extensionTricepsCopaAnimation.id]: extensionTricepsCopaAnimation,
	[fondosParalelasTricepsAnimation.id]: fondosParalelasTricepsAnimation,
	[pressBancaAgarreCerradoAnimation.id]: pressBancaAgarreCerradoAnimation,
	[dominadasAnimation.id]: dominadasAnimation,
	[remoConBarraAnimation.id]: remoConBarraAnimation,
	[facePullPoleaAltaAnimation.id]: facePullPoleaAltaAnimation,
	[remoBancoInclinadoPechoApoyadoAnimation.id]: remoBancoInclinadoPechoApoyadoAnimation,
	[abduccionCaderaMaquinaAnimation.id]: abduccionCaderaMaquinaAnimation,
	[pesoMuertoRumanoAnimation.id]: pesoMuertoRumanoAnimation,
	[prensaPiernas45Animation.id]: prensaPiernas45Animation,
	[sentadillaHackaAnimation.id]: sentadillaHackaAnimation,
	[extensionPiernasMaquinaAnimation.id]: extensionPiernasMaquinaAnimation,
	[elevacionesLateralesMancuernasAnimation.id]: elevacionesLateralesMancuernasAnimation,
	[elevacionTalonesPieMaquinaAnimation.id]: elevacionTalonesPieMaquinaAnimation,
};

export function getExerciseAnimation(animationId?: string): ExerciseAnimation | null {
	if (!animationId) return null;
	return REGISTRY[animationId] ?? null;
}

export function hasExerciseAnimation(animationId?: string): boolean {
	return Boolean(animationId && animationId in REGISTRY);
}
