"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.onMessageCreate = exports.onMissionCreate = void 0;
const firestore_1 = require("firebase-functions/v2/firestore");
const admin = __importStar(require("firebase-admin"));
admin.initializeApp();
/**
 * Envia notificações push para todos os tokens de um usuário e remove os inválidos.
 */
async function sendToUserTokens(uid, payload) {
    const tokensSnapshot = await admin.firestore().collection(`users/${uid}/fcmTokens`).get();
    if (tokensSnapshot.empty)
        return;
    const tokens = tokensSnapshot.docs.map(doc => doc.id);
    const messages = tokens.map(token => ({
        token,
        notification: payload.notification,
        data: payload.data,
    }));
    const response = await admin.messaging().sendEach(messages);
    // Limpeza de tokens inválidos
    const tokensToRemove = [];
    response.responses.forEach((res, index) => {
        if (!res.success) {
            const error = res.error;
            if (error?.code === 'messaging/invalid-registration-token' ||
                error?.code === 'messaging/registration-token-not-registered') {
                tokensToRemove.push(tokensSnapshot.docs[index].ref.delete());
            }
        }
    });
    if (tokensToRemove.length > 0) {
        await Promise.all(tokensToRemove);
    }
}
/**
 * Gatilho: missions/{missionId} onCreate
 * Envia notificação quando uma nova missão é atribuída.
 */
exports.onMissionCreate = (0, firestore_1.onDocumentCreated)("missions/{missionId}", async (event) => {
    const data = event.data?.data();
    if (!data)
        return;
    const assignedLeaderId = data.assignedLeaderId;
    const missionId = event.params.missionId;
    // Não envia se for global ou sem ID
    if (!assignedLeaderId || assignedLeaderId === "global") {
        return;
    }
    const payload = {
        notification: {
            title: "Nova missão",
            body: "Você recebeu uma nova missão no CONNECTA",
        },
        data: {
            type: "mission",
            missionId: missionId,
        }
    };
    await sendToUserTokens(assignedLeaderId, payload);
});
/**
 * Gatilho: chats/{chatId}/messages/{messageId} onCreate
 * Envia notificação quando uma nova mensagem chega no chat.
 */
exports.onMessageCreate = (0, firestore_1.onDocumentCreated)("chats/{chatId}/messages/{messageId}", async (event) => {
    const messageData = event.data?.data();
    if (!messageData)
        return;
    const senderId = messageData.senderId;
    const chatId = event.params.chatId;
    // Busca o documento do chat para identificar os participantes
    const chatDoc = await admin.firestore().doc(`chats/${chatId}`).get();
    const chatData = chatDoc.data();
    if (!chatData || !chatData.participants || !Array.isArray(chatData.participants)) {
        return;
    }
    // Identifica o destinatário (o participante que não é o sender)
    const recipientId = chatData.participants.find((uid) => uid !== senderId);
    if (!recipientId)
        return;
    const payload = {
        notification: {
            title: "Nova mensagem",
            body: "Você recebeu uma nova mensagem",
        },
        data: {
            type: "chat",
            chatId: chatId,
        }
    };
    await sendToUserTokens(recipientId, payload);
});
