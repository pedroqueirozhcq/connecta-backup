import { collection, query, orderBy, limit, getDocs, Firestore, where, Timestamp } from "firebase/firestore";

export interface AuditEvent {
  id: string;
  type: 'MISSION' | 'CHAT' | 'REWARD' | 'USER' | 'AUTH' | 'SYSTEM';
  action: string;
  actorId: string;
  actorName: string;
  targetId: string;
  targetType: string;
  details: string;
  metadata?: any;
  timestamp: Timestamp;
}

export const auditService = {
  /**
   * Recupera a trilha de auditoria (Apenas Admin via Security Rules)
   */
  getLogs: async (db: Firestore, eventType?: string, count = 50): Promise<AuditEvent[]> => {
    const auditRef = collection(db, "auditEvents");
    let q = query(auditRef, orderBy("timestamp", "desc"), limit(count));

    if (eventType && eventType !== 'ALL') {
      q = query(auditRef, where("type", "==", eventType), orderBy("timestamp", "desc"), limit(count));
    }

    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as AuditEvent[];
  }
};
