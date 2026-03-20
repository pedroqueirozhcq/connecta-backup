import { onDocumentCreated, onDocumentUpdated } from "firebase-functions/v2/firestore";
import * as admin from "firebase-admin";

admin.initializeApp();

const db = admin.firestore();

/**
 * Registra um evento de auditoria no sistema.
 */
async function recordAudit(data: {
  type: 'MISSION' | 'CHAT' | 'REWARD' | 'USER' | 'AUTH' | 'SYSTEM' | 'WARNING';
  action: string;
  actorId: string;
  actorName: string;
  targetId: string;
  targetType: string;
  details: string;
  metadata?: any;
}) {
  try {
    await db.collection("auditEvents").add({
      ...data,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });
  } catch (e) {
    console.error("Falha ao registrar auditoria:", e);
  }
}

/**
 * Atualiza contadores de analytics de forma atômica.
 */
async function updateCounters(paths: string[], field: string, value: number) {
  const batch = db.batch();
  for (const path of paths) {
    const ref = db.doc(`analytics/${path}`);
    batch.set(ref, {
      [field]: admin.firestore.FieldValue.increment(value),
      updatedAt: admin.firestore.FieldValue.serverTimestamp()
    }, { merge: true });
  }
  await batch.commit();
}

/**
 * Envia notificações push para todos os dispositivos de um usuário.
 */
async function sendToUser(uid: string, payload: { title: string, body: string, data?: any }) {
  if (!uid || uid === "global" || uid.startsWith("team_")) return;

  const tokensSnapshot = await db.collection(`users/${uid}/fcmTokens`).get();
  if (tokensSnapshot.empty) return;

  const tokens = tokensSnapshot.docs.map(doc => doc.id);
  const message = {
    notification: {
      title: payload.title,
      body: payload.body,
    },
    data: payload.data || {},
    tokens: tokens,
  };

  try {
    const response = await admin.messaging().sendEachForMulticast(message);
    console.log(`Notificações enviadas para ${uid}: ${response.successCount} sucesso, ${response.failureCount} falha.`);
  } catch (e) {
    console.error(`Erro ao notificar usuário ${uid}:`, e);
  }
}

/**
 * TRIGGER: Monitoramento de Missões (Criação)
 * Atualiza Analytics Global, por Equipe e por Líder.
 */
export const onMissionCreate = onDocumentCreated("missions/{missionId}", async (event) => {
  const data = event.data?.data();
  if (!data) return;

  // Auditoria
  await recordAudit({
    type: 'MISSION',
    action: 'CREATE',
    actorId: 'SYSTEM_ADMIN',
    actorName: 'Administração',
    targetId: event.params.missionId,
    targetType: 'mission',
    details: `Nova missão lançada: ${data.title}`,
    metadata: data
  });

  // Analytics
  const paths = ['global'];
  if (data.assignedLeaderId && data.assignedLeaderId !== "global") {
    paths.push(`user_${data.assignedLeaderId}`);
    // Buscar equipe do usuário para analytics por time
    const userDoc = await db.doc(`userProfiles/${data.assignedLeaderId}`).get();
    const userData = userDoc.data();
    if (userData?.team) paths.push(`team_${userData.team.replace(/\s+/g, '_')}`);
  }
  
  await updateCounters(paths, 'totalMissions', 1);
  if (data.status === 'Em Andamento') await updateCounters(paths, 'pendingMissions', 1);

  // Notificação
  if (data.assignedLeaderId && data.assignedLeaderId !== "global") {
    await sendToUser(data.assignedLeaderId, {
      title: "🚀 Nova Missão Atribuída",
      body: `Você recebeu: ${data.title}`,
      data: { missionId: event.params.missionId, type: "mission" }
    });
  }
});

/**
 * TRIGGER: Monitoramento de Missões (Atualização)
 * Gerencia transições de status nos Analytics.
 */
export const onMissionUpdate = onDocumentUpdated("missions/{missionId}", async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;

  if (before.status !== after.status) {
    // Auditoria
    await recordAudit({
      type: 'MISSION',
      action: 'STATUS_CHANGE',
      actorId: after.assignedLeaderId || 'SYSTEM',
      actorName: after.leaderName || 'Sistema',
      targetId: event.params.missionId,
      targetType: 'mission',
      details: `Status alterado de ${before.status} para ${after.status}`,
      metadata: { oldStatus: before.status, newStatus: after.status }
    });

    // Atualizar Analytics se mudou para Concluída
    if (after.status === "Concluída" && before.status === "Em Andamento") {
      const paths = ['global'];
      if (after.assignedLeaderId) {
        paths.push(`user_${after.assignedLeaderId}`);
        const userDoc = await db.doc(`userProfiles/${after.assignedLeaderId}`).get();
        if (userDoc.data()?.team) paths.push(`team_${userDoc.data()?.team.replace(/\s+/g, '_')}`);
      }
      await updateCounters(paths, 'pendingMissions', -1);
      await updateCounters(paths, 'completedMissions', 1);
      await updateCounters(paths, 'totalRewards', after.reward || 0);
    }

    // Notificações Push existentes preservadas...
    if (after.status === "Concluída") {
      const admins = await db.collection("userProfiles").where("profileType", "==", "Admin").get();
      for (const doc of admins.docs) {
        await sendToUser(doc.id, {
          title: "📥 Entrega de Missão",
          body: `${after.leaderName} entregou: ${after.title}`,
          data: { missionId: event.params.missionId, type: "audit" }
        });
      }
    }
  }
});

/**
 * TRIGGER: Solicitação de Recompensa
 */
export const onRewardRequestCreate = onDocumentCreated("rewardRequests/{reqId}", async (event) => {
  const data = event.data?.data();
  if (!data) return;

  await recordAudit({
    type: 'REWARD',
    action: 'REQUEST',
    actorId: data.userId,
    actorName: data.userName,
    targetId: event.params.reqId,
    targetType: 'rewardRequest',
    details: `Solicitação de resgate: ${data.rewardName}`,
    metadata: data
  });

  await updateCounters(['global', `user_${data.userId}`], 'totalRedemptions', 1);

  const admins = await db.collection("userProfiles").where("profileType", "==", "Admin").get();
  for (const doc of admins.docs) {
    await sendToUser(doc.id, {
      title: "🎁 Nova Solicitação de Loja",
      body: `${data.userName} quer resgatar: ${data.rewardName}`,
      data: { requestId: event.params.reqId, type: "reward" }
    });
  }
});

// Outros triggers existentes (Chat, Warning) preservados...
export const onMessageCreate = onDocumentCreated("chats/{chatId}/messages/{msgId}", async (event) => {
  const msgData = event.data?.data();
  if (!msgData) return;
  const chatDoc = await db.doc(`chats/${event.params.chatId}`).get();
  const chatData = chatDoc.data();
  if (!chatData || !chatData.participants) return;
  const recipientId = chatData.participants.find((id: string) => id !== msgData.senderId);
  if (recipientId) {
    await sendToUser(recipientId, {
      title: `💬 Mensagem de ${msgData.senderName}`,
      body: msgData.text.length > 60 ? msgData.text.substring(0, 57) + "..." : msgData.text,
      data: { chatId: event.params.chatId, type: "chat" }
    });
  }
});
