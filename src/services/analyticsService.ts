
import { doc, getDoc, Firestore } from "firebase/firestore";

export interface AnalyticsStats {
  total: number;
  completed: number;
  pending: number;
  inReview: number;
  totalRewards: number;
  totalRedemptions: number;
}

export const analyticsService = {
  /**
   * Recupera métricas materializadas para performance SaaS.
   * @param db Instância do Firestore
   * @param scope 'global', o nome da equipe ou o ID do usuário
   */
  getMissionStats: async (db: Firestore, scope: string = 'global'): Promise<AnalyticsStats> => {
    let docPath = 'global';
    
    // Determinar o caminho do documento baseado no escopo
    if (scope && scope !== 'global') {
      if (scope.includes('@') || scope.length > 20) { // Provável UID de usuário
        docPath = `user_${scope}`;
      } else { // Provável nome de equipe
        // Normalização agressiva para garantir compatibilidade com paths do Firestore
        docPath = `team_${scope.trim().replace(/\s+/g, '_')}`;
      }
    }

    try {
      const snap = await getDoc(doc(db, "analytics", docPath));
      if (!snap.exists()) {
        console.warn(`[AnalyticsService] Documento não encontrado: ${docPath}. Retornando zeros.`);
        return { total: 0, completed: 0, pending: 0, inReview: 0, totalRewards: 0, totalRedemptions: 0 };
      }

      const data = snap.data();
      return {
        total: data.totalMissions || 0,
        completed: data.completedMissions || 0,
        pending: data.pendingMissions || 0,
        inReview: data.inReview || 0,
        totalRewards: data.totalRewards || 0,
        totalRedemptions: data.totalRedemptions || 0
      };
    } catch (e) {
      console.error("Erro ao carregar analytics materializado:", e);
      return { total: 0, completed: 0, pending: 0, inReview: 0, totalRewards: 0, totalRedemptions: 0 };
    }
  }
};
