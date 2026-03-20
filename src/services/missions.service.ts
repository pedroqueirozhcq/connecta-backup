
import { 
  collection, 
  query, 
  onSnapshot, 
  Firestore,
  addDoc,
  doc,
  setDoc,
  where,
  getDocs,
  getDoc
} from "firebase/firestore";

/**
 * SERVIÇO OFICIAL DE MISSÕES - CONNECTA ARCHITECTURE
 * Gerencia a criação de missões base e a distribuição de atribuições individuais.
 */
export const missionsService = {
  /**
   * Distribui uma missão base para múltiplos destinatários individuais (Fan-out).
   * Garante o isolamento: 1 documento por usuário em missionAssignments.
   */
  distributeMission: async (db: Firestore, missionBase: any, users: any[]) => {
    console.log("[MISSIONS SERVICE] Iniciando distribuição estratégica...");
    
    // 1. Criar missão base (referência)
    const basePayload = {
      ...missionBase,
      status: "ativa",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    
    const baseRef = await addDoc(collection(db, "missions"), basePayload);
    const missionId = baseRef.id;

    // 2. Identificar destinatários baseados no targetType
    let recipients = [];
    if (missionBase.targetType === 'all') {
      recipients = users.filter(u => ['leader', 'coordinator'].includes(String(u.profileType || "").toLowerCase()));
    } else if (missionBase.targetType === 'team') {
      const targetTeam = String(missionBase.targetValue || "").trim().toLowerCase();
      recipients = users.filter(u => String(u.team || "").trim().toLowerCase() === targetTeam);
    } else if (missionBase.targetType === 'user') {
      recipients = users.filter(u => u.id === missionBase.targetValue);
    }

    // 3. Gerar atribuições individuais (missionAssignments)
    const assignmentsCreated = [];
    for (const user of recipients) {
      const normalizedRole = String(user.profileType || "").toLowerCase().includes('coord') ? 'coordinator' : 'leader';

      const assignmentPayload = {
        missionId,
        missionTitle: missionBase.title,
        missionDescription: missionBase.description,
        reward: missionBase.reward,
        urgency: missionBase.urgency,
        recipientUserId: user.id,
        recipientName: user.fullName,
        recipientEmail: user.email,
        recipientRole: normalizedRole, 
        recipientTeam: user.team || "Externo",
        status: "Em Andamento", // Status padronizado
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: missionBase.createdBy,
        createdByRole: missionBase.createdByRole || 'admin'
      };
      
      const assignmentRef = doc(collection(db, "missionAssignments"));
      await setDoc(assignmentRef, { ...assignmentPayload, id: assignmentRef.id });
      assignmentsCreated.push(assignmentPayload);
    }

    console.log(`[MISSIONS SERVICE] ${assignmentsCreated.length} atribuições individuais geradas.`);
    return { missionId, total: assignmentsCreated.length };
  },

  /**
   * Migração de dados legados: converte missões globais antigas em assignments individuais.
   */
  migrateLegacyMissionsToAssignments: async (db: Firestore) => {
    const missionsSnap = await getDocs(collection(db, "missions"));
    const usersSnap = await getDocs(collection(db, "userProfiles"));
    const users = usersSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    
    let totalCreated = 0;
    for (const missionDoc of missionsSnap.docs) {
      const mission = missionDoc.data();
      const missionId = missionDoc.id;
      
      // Apenas missões que ainda não foram migradas (não possuem assignments vinculados)
      const qCheck = query(collection(db, "missionAssignments"), where("missionId", "==", missionId));
      const checkSnap = await getDocs(qCheck);
      
      if (checkSnap.empty) {
        let recipients = users.filter((u: any) => ['leader', 'coordinator'].includes(String(u.profileType || "").toLowerCase()));
        
        for (const user of recipients) {
          const normalizedRole = String(user.profileType || "").toLowerCase().includes('coord') ? 'coordinator' : 'leader';
          const assignmentPayload = {
            missionId,
            missionTitle: mission.title,
            missionDescription: mission.description,
            reward: mission.reward || 0,
            urgency: mission.urgency || "180",
            recipientUserId: user.id,
            recipientName: user.fullName,
            recipientRole: normalizedRole,
            recipientTeam: user.team || "Externo",
            status: mission.status || "Em Andamento",
            createdAt: mission.createdAt || new Date().toISOString(),
            updatedAt: new Date().toISOString()
          };
          const newRef = doc(collection(db, "missionAssignments"));
          await setDoc(newRef, { ...assignmentPayload, id: newRef.id });
          totalCreated++;
        }
      }
    }
    return totalCreated;
  },

  /**
   * Listener para missões individuais do usuário.
   */
  subscribeUserAssignments: (db: Firestore, userId: string, callback: (assignments: any[]) => void) => {
    if (!userId || !db) return () => {};
    const q = query(collection(db, "missionAssignments"), where("recipientUserId", "==", userId));
    
    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      // Ordenação no client para histórico permanente
      const sorted = data.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      console.log("[MISSIONS LOADED] User Assignments:", sorted.length);
      callback(sorted);
    }, (error) => {
      console.error("[SNAPSHOT ERROR] missionAssignments (User)", error);
    });
  },

  /**
   * Listener para entregas da equipe (para avaliação do coordenador).
   * Gate: Apenas para Líderes da mesma equipe.
   */
  subscribeTeamAssignmentsForEvaluation: (db: Firestore, teamName: string, callback: (assignments: any[]) => void) => {
    if (!teamName || !db) return () => {};
    
    const q = query(collection(db, "missionAssignments"), where("recipientTeam", "==", teamName));

    return onSnapshot(q, (snapshot) => {
      const rawDocs = snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id }));
      
      // Removemos o filtro de status para mostrar todas as missões da equipe (incluindo em andamento e expiradas)
      const filtered = rawDocs.filter((a: any) => {
        const role = String(a.recipientRole || "").toLowerCase();
        return role === 'leader';
      }).sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      console.log("[MISSIONS LOADED] Team Evaluation:", filtered.length);
      callback(filtered);
    }, (error) => {
      console.error("[SNAPSHOT ERROR] missionAssignments (Team Evaluation)", error);
    });
  }
};
