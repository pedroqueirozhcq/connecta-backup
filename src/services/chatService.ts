
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  orderBy, 
  onSnapshot, 
  serverTimestamp, 
  doc, 
  updateDoc, 
  getDocs,
  getDoc,
  limit,
  Firestore
} from "firebase/firestore";
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError, type SecurityRuleContext } from '@/firebase/errors';

export interface Message {
  id?: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: any;
  type: 'text' | 'system' | 'warning';
  warningByRole?: 'admin' | 'coordinator';
  warningTargetRole?: 'coordinator' | 'leader';
  targetUserId?: string;
  isOfficialWarning?: boolean;
}

export interface Chat {
  id: string;
  participants: string[];
  lastMessage?: string;
  lastMessageAt?: any;
  updatedAt: any;
}

/**
 * SERVIÇO OFICIAL DE CHAT - CONNECTA ARCHITECTURE
 */
export const chatService = {
  getOrCreateChat: async (db: Firestore, myId: string, targetId: string) => {
    console.log("[CHAT SERVICE] Localizando/Criando conversa...", { myId, targetId });
    const chatsRef = collection(db, "chats");
    const q = query(chatsRef, where("participants", "array-contains", myId));
    const snapshot = await getDocs(q);
    
    // Filtro no client para encontrar o chat que contém exatamente ambos
    let existingChat = snapshot.docs.find(d => d.data().participants.includes(targetId));
    
    if (existingChat) {
      console.log("[CHAT SERVICE] Conversa encontrada:", existingChat.id);
      return existingChat.id;
    }
    
    console.log("[CHAT SERVICE] Criando nova conversa estratégica...");
    const newChatRef = await addDoc(chatsRef, {
      participants: [myId, targetId],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastMessage: "Início da conversa",
      lastMessageAt: serverTimestamp()
    });
    
    return newChatRef.id;
  },

  /**
   * Envio de Mensagem com validação de pai obrigatória
   */
  sendMessage: async (
    db: Firestore, 
    chatId: string, 
    senderId: string, 
    senderName: string, 
    text: string, 
    type: 'text' | 'warning' = 'text',
    extraData: any = {}
  ) => {
    console.log("[CHAT SEND START]", { chatId, text, senderId, type });

    if (!chatId || !text.trim()) {
      console.warn("[CHAT SEND BLOCKED] Dados insuficientes");
      return;
    }

    try {
      // 1. Validar integridade do Chat Pai antes de escrever
      const chatRef = doc(db, "chats", chatId);
      const chatSnap = await getDoc(chatRef);

      if (!chatSnap.exists()) {
        console.error("[CHAT PARENT CHECK] FALHA: Chat não existe no Firestore", chatId);
        return;
      }

      const chatData = chatSnap.data();
      const participants = chatData.participants || [];
      const isAuthorized = participants.includes(senderId);

      if (!isAuthorized) {
        console.error("[CHAT PARENT CHECK] FALHA: Usuário não é participante autorizado");
        return;
      }

      // 2. Preparar Payload
      const messagesRef = collection(db, "chats", chatId, "messages");
      const messagePayload = {
        senderId,
        senderName,
        text,
        type,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...extraData
      };

      console.log("[FIRESTORE WRITE]", messagePayload);

      // 3. Escrita Não-Bloqueante
      addDoc(messagesRef, messagePayload)
        .then((docRef) => {
          console.log("[FIRESTORE WRITE SUCCESS]", { chatId, messageId: docRef.id });
          
          // Update Metadata do Pai
          updateDoc(chatRef, { 
            lastMessage: type === 'warning' ? "ADVERTÊNCIA OFICIAL" : text, 
            lastMessageAt: serverTimestamp(), 
            updatedAt: serverTimestamp() 
          }).catch(e => console.warn("[CHAT META UPDATE ERROR]", e));
        })
        .catch(async (serverError) => {
          console.error("[CHAT FIRESTORE ERROR]", serverError);
          const permissionError = new FirestorePermissionError({
            path: messagesRef.path,
            operation: 'create',
            requestResourceData: messagePayload,
          } satisfies SecurityRuleContext);
          errorEmitter.emit('permission-error', permissionError);
        });

    } catch (e) {
      console.error("[CHAT SEND EXCEPTION]", e);
    }
  },

  listenToMessages: (db: Firestore, chatId: string, callback: (messages: Message[]) => void) => {
    if (!chatId) return () => {};

    const q = query(
      collection(db, "chats", chatId, "messages"), 
      orderBy("createdAt", "asc"), 
      limit(100)
    );

    return onSnapshot(q, 
      (snapshot) => {
        const messages = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Message[];
        console.log("[SNAPSHOT RECEIVED]", { chatId, count: messages.length });
        callback(messages);
      }, 
      async (error) => {
        console.error(`[SNAPSHOT ERROR] Chat: ${chatId}`, error);
        if (error.code !== 'permission-denied') {
          const permissionError = new FirestorePermissionError({
            path: `chats/${chatId}/messages`,
            operation: 'list',
          } satisfies SecurityRuleContext);
          errorEmitter.emit('permission-error', permissionError);
        }
      }
    );
  }
};
