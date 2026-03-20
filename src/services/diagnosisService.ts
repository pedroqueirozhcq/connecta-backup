import { AnalyticsStats } from "./analyticsService";

export type RiskLevel = 'low' | 'medium' | 'high' | 'neutral';

export interface OperationalDiagnosis {
  status: string;
  riskLevel: RiskLevel;
  recommendation: string;
  insights: string[];
  score: number; // 0 a 100
}

export const diagnosisService = {
  /**
   * Gera um diagnóstico operacional baseado em heurísticas reais de performance.
   */
  getDiagnosis: (stats: AnalyticsStats): OperationalDiagnosis => {
    if (!stats || stats.total === 0) {
      return {
        status: "DADOS INSUFICIENTES",
        riskLevel: 'neutral',
        recommendation: "Inicie novas missões para gerar dados de diagnóstico.",
        insights: ["O sistema aguarda a primeira sincronização de atividades."],
        score: 0
      };
    }

    const completionRate = stats.completed / stats.total;
    const pendingRate = stats.pending / stats.total;
    const inReviewRate = stats.inReview / stats.total;
    
    // Cálculo de Score Base
    let score = Math.round(completionRate * 100);
    
    // Regras de Risco
    if (pendingRate > 0.6 && stats.total > 3) {
      return {
        status: "RISCO OPERACIONAL CRÍTICO",
        riskLevel: 'high',
        recommendation: "Intervenção imediata necessária. Reduza a carga de novas missões e foque no encerramento das pendências.",
        insights: [
          `Taxa de pendência alarmante: ${Math.round(pendingRate * 100)}%`,
          "Possível sobrecarga ou bloqueio técnico detectado.",
          `${stats.pending} missões aguardando ação imediata.`
        ],
        score
      };
    }

    if (pendingRate > 0.35 || score < 50) {
      return {
        status: "ATENÇÃO OPERACIONAL",
        riskLevel: 'medium',
        recommendation: "Identifique gargalos nas missões em andamento. Priorize as entregas com prazos mais curtos.",
        insights: [
          "Aumento no volume de atividades não finalizadas.",
          "Estabilidade moderada, mas com tendência de queda.",
          `${stats.inReview} missões em fase de auditoria.`
        ],
        score
      };
    }

    if (completionRate > 0.7) {
      return {
        status: "ALTA PERFORMANCE",
        riskLevel: 'low',
        recommendation: "Mantenha o ritmo atual. O fluxo de entregas está otimizado e saudável.",
        insights: [
          `Taxa de entrega excelente: ${Math.round(completionRate * 100)}%`,
          "Sincronização cloud operando em regime de eficiência.",
          "Baixo índice de fricção operacional."
        ],
        score
      };
    }

    return {
      status: "OPERAÇÃO ESTÁVEL",
      riskLevel: 'low',
      recommendation: "Continue monitorando o ciclo atual. Não há riscos imediatos detectados.",
      insights: [
        "Fluxo de trabalho equilibrado.",
        "Indicadores dentro da margem de segurança."
      ],
      score
    };
  }
};
