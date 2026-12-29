import type { ServiceResult } from '../../types';

/**
 * Contrat d'architecture préparé pour une future évaluation automatisée
 * de l'expression orale fondée sur des critères pédagogiques documentés.
 *
 * IMPORTANT : Aucune note ni aucun commentaire fictif n'est généré.
 */
export interface OralCriterionScore {
  criterionCode: string;
  label: string;
  score: number | null;
  maxScore: number | null;
  comment: string | null;
}

export interface OralEvaluationReport {
  sessionId: string;
  status: 'not_evaluated' | 'pending_review' | 'evaluated';
  evaluatedAt: string | null;
  evaluatorType: 'human' | 'automated' | null;
  criteria: OralCriterionScore[];
  summaryFeedback: string | null;
  isOfficialResult: false;
}

export interface OralEvaluationRequest {
  sessionId: string;
  taskNumber: 1 | 2 | 3;
  audioStoragePath: string;
}

/**
 * Point d'extension serveur réservé à la future intégration d'évaluation EO.
 * Retourne explicitement un état non implémenté sans simuler de score.
 */
export async function requestOralAutomatedEvaluation(
  _request: OralEvaluationRequest
): Promise<ServiceResult<OralEvaluationReport>> {
  return {
    data: null,
    error:
      'L’évaluation automatisée de l’expression orale n’est pas encore activée. Elle sera disponible dès que la grille de critères documentée et le service d’analyse serveur seront connectés.',
    pendingIntegration: true,
  };
}
