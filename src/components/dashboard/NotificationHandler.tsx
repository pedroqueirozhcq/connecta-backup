
"use client";

import { useEffect, useRef } from "react";
import { useUser, useFirestore } from "@/firebase";
import { collection, query, onSnapshot, limit, orderBy } from "firebase/firestore";
import { toast } from "@/hooks/use-toast";

export default function NotificationHandler() {
  const { user } = useUser();
  const db = useFirestore();
  const mountTime = useRef(new Date());

  useEffect(() => {
    if (!user || !db || typeof window === "undefined") return;
    const myRole = localStorage.getItem("user_role")?.toLowerCase();

    const qMissions = query(collection(db, "missions"), orderBy("createdAt", "desc"), limit(1));
    const unsubscribeMissions = onSnapshot(qMissions, (snapshot) => {
      console.log("[SNAPSHOT OK] notifications (Missions)", snapshot.size);
      snapshot.docChanges().forEach((change) => {
        const data = change.doc.data();
        if (change.type === "added" && new Date(data.createdAt) > mountTime.current) {
          if (data.assignedLeaderId === user.uid || (data.assignedLeaderId === "global" && myRole === "leader")) {
            if (Notification.permission === "granted") {
              new Notification("🚀 Nova Missão CONNECTA", { body: data.title, icon: "/branding/logo.png" });
            }
            toast({ title: "Nova Missão Lançada", description: data.title });
          }
        }
      });
    }, (error) => {
      console.error("[SNAPSHOT ERROR] notifications (Missions)", error);
    });

    const qGlobal = query(collection(db, "globalMessages"), orderBy("createdAt", "desc"), limit(1));
    const unsubscribeGlobal = onSnapshot(qGlobal, (snapshot) => {
      console.log("[SNAPSHOT OK] notifications (Global)", snapshot.size);
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added" && new Date(change.doc.data().createdAt) > mountTime.current) {
          const data = change.doc.data();
          const isTarget = data.targetType === "all" || (data.targetType === "role" && data.targetValue.toLowerCase() === myRole) || (data.targetType === "user" && data.targetValue === user.uid);
          if (isTarget && data.senderId !== user.uid) {
            if (Notification.permission === "granted") {
              new Notification("📣 Comunicado Oficial", { body: data.title, icon: "/branding/logo.png" });
            }
            toast({ title: data.title, description: data.content });
          }
        }
      });
    }, (error) => {
      console.error("[SNAPSHOT ERROR] notifications (Global)", error);
    });

    return () => {
      unsubscribeMissions();
      unsubscribeGlobal();
    };
  }, [user, db]);

  return null;
}
