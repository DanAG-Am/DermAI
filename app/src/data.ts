export type SkinType = 'seca' | 'mixta' | 'grasa' | 'sensible';

export type Profile = {
  skinType: SkinType | null;
  sensitivity: 'baja' | 'media' | 'alta' | null;
  reactions: boolean;
  reactionDetail: string;
  products: string[];
  sunExposure: 'baja' | 'media' | 'alta' | null;
  medications: string[];
  pregnancyPossible: boolean | null;
  currentRoutine: 'sencilla' | 'activa' | 'ninguna' | null;
  diet: 'balanceada' | 'variable' | 'no_indica' | null;
  geneticStatus: 'no_iniciado' | 'pendiente_laboratorio' | 'disponible' | 'no_disponible';
  pharmacogenomicStatus: 'no_iniciado' | 'pendiente_laboratorio' | 'disponible' | 'no_disponible';
  hormonalContext: 'no_indica' | 'variaciones_ciclicas' | 'condicion_diagnosticada' | 'no_aplica' | null;
  personalFormulaConsent: boolean;
  geneticVariants: Array<{ gen: string; alelo_o_genotipo: string }>;
  pharmacogeneticMatches: Array<{
    farmaco: string;
    alelo_o_genotipo: string;
    recomendacion_resumida: string;
    fuente: string;
    url: string;
    es_ejemplo: boolean;
  }>;
};

export type MatchCard = {
  id: string;
  type: 'protector' | 'retinol';
  name: string;
  category: string;
  score: number;
  reason: string;
  caution: string;
  source: string;
  version: string;
  url: string;
  fecha_consulta: string;
  es_ejemplo: true;
};

export const matchCards: MatchCard[] = [
  {
    id: 'spf-1',
    type: 'protector',
    name: 'Protector solar ligero',
    category: 'Protección diaria',
    score: 92,
    reason: 'Combina bien con piel mixta y exposición solar media.',
    caution: 'Reaplica según indicaciones del producto y evita la piel lesionada.',
    source: 'Guía de fotoprotección revisada',
    version: '1.0',
    url: 'https://www.gob.mx/cofepris',
    fecha_consulta: '2026-12-26',
    es_ejemplo: true,
  },
  {
    id: 'retinol-1',
    type: 'retinol',
    name: 'Retinol de concentración baja',
    category: 'Textura y apariencia',
    score: 76,
    reason: 'Puede ser una opción gradual si tu piel no ha mostrado irritación.',
    caution: 'Puede irritar piel sensible; no combina con el embarazo ni con ciertos medicamentos.',
    source: 'Revisión educativa de activos tópicos',
    version: '1.0',
    url: 'https://www.gob.mx/cofepris',
    fecha_consulta: '2026-12-26',
    es_ejemplo: true,
  },
  {
    id: 'spf-2',
    type: 'protector',
    name: 'Protector sin fragancia',
    category: 'Piel sensible',
    score: 84,
    reason: 'Una opción sencilla para rutinas con sensibilidad declarada.',
    caution: 'Prueba una pequeña zona antes de incorporarlo ampliamente.',
    source: 'Criterios de cuidado de piel sensible',
    version: '1.0',
    url: 'https://www.gob.mx/cofepris',
    fecha_consulta: '2026-12-26',
    es_ejemplo: true,
  },
  {
    id: 'spf-3',
    type: 'protector',
    name: 'Protector mineral ligero',
    category: 'Cobertura diaria',
    score: 88,
    reason: 'Puede servir como opción de protección simple para piel sensible.',
    caution: 'Compara textura y reaplicación; realiza una prueba pequeña si la piel es reactiva.',
    source: 'Criterios de fotoprotección para piel sensible',
    version: '1.0',
    url: 'https://www.gob.mx/cofepris',
    fecha_consulta: '2026-12-26',
    es_ejemplo: true,
  },
  {
    id: 'spf-4',
    type: 'protector',
    name: 'Protector de amplio espectro',
    category: 'Uso exterior',
    score: 90,
    reason: 'Una opción educativa para exposición solar moderada o alta.',
    caution: 'Reaplica según etiqueta y evita usarlo como única medida de protección.',
    source: 'Guía de fotoprotección revisada',
    version: '1.0',
    url: 'https://www.gob.mx/cofepris',
    fecha_consulta: '2026-12-26',
    es_ejemplo: true,
  },
  {
    id: 'spf-5',
    type: 'protector',
    name: 'Protector en gel',
    category: 'Piel grasa',
    score: 86,
    reason: 'Puede sentirse más ligero en rutinas para piel grasa.',
    caution: 'La experiencia puede variar; verifica ingredientes y posibles irritantes.',
    source: 'Criterios generales de formulación dermatológica',
    version: '1.0',
    url: 'https://www.gob.mx/cofepris',
    fecha_consulta: '2026-12-26',
    es_ejemplo: true,
  },
  {
    id: 'retinol-2',
    type: 'retinol',
    name: 'Retinol iniciación gradual',
    category: 'Textura y apariencia',
    score: 72,
    reason: 'Puede plantearse de forma gradual si no existe sensibilidad previa.',
    caution: 'No iniciar si hay embarazo, reacciones previas o medicamentos que requieran revisión.',
    source: 'Revisión educativa de activos tópicos',
    version: '1.0',
    url: 'https://www.gob.mx/cofepris',
    fecha_consulta: '2026-12-26',
    es_ejemplo: true,
  },
  {
    id: 'spf-6',
    type: 'protector',
    name: 'Protector con formato compacto',
    category: 'Rutina portátil',
    score: 80,
    reason: 'Puede facilitar llevar protección durante el día.',
    caution: 'No sustituye reaplicación ni barreras físicas como sombrero y sombra.',
    source: 'Criterios generales de fotoprotección',
    version: '1.0',
    url: 'https://www.gob.mx/cofepris',
    fecha_consulta: '2026-12-26',
    es_ejemplo: true,
  },
];
