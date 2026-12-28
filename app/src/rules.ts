import { MatchCard, Profile } from './data';

export type SafetyResult = {
  allowed: boolean;
  reason: string;
  referral: boolean;
  confidence: 'alta' | 'media' | 'baja';
};

export function evaluateCard(card: MatchCard, profile: Profile): SafetyResult {
  const text = `${profile.reactionDetail || ''} ${(profile.products || []).join(' ')}`.toLowerCase();
  const medicationText = (profile.medications || []).join(' ').toLowerCase();

  if (
    profile.pregnancyPossible === true &&
    (card.type === 'retinol' || /isotretinoina|retinoide|recetado/.test(medicationText))
  ) {
    return {
      allowed: false,
      reason: 'Este contexto requiere revisión profesional antes de usar retinoides.',
      referral: true,
      confidence: 'baja',
    };
  }

  if (
    /embarazo|embarazada|medicamento recetado|isotretinoina|retinoide/.test(text)
  ) {
    if (card.type === 'retinol') {
      return {
        allowed: false,
        reason: 'Esta opción requiere revisión profesional por tu contexto declarado.',
        referral: true,
        confidence: 'baja',
      };
    }
  }

  if (profile.reactions && card.type === 'retinol') {
    return {
      allowed: false,
      reason: 'Reportaste reacciones previas. La recomendación se bloquea hasta confirmar tolerancia.',
      referral: true,
      confidence: 'baja',
    };
  }

  if (profile.sensitivity === 'alta' && card.type === 'retinol') {
    return {
      allowed: true,
      reason: 'Existe compatibilidad limitada. Prioriza tolerancia y aplicación gradual.',
      referral: false,
      confidence: 'media',
    };
  }

  return {
    allowed: true,
    reason: 'No encontramos una contraindicación declarada.',
    referral: false,
    confidence: profile.skinType ? 'alta' : 'media',
  };
}
