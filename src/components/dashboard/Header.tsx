
"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Settings, ShieldCheck, Zap, Star, Crown, Loader2, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useEffect, useState } from "react";
import { useUser, useFirestore, useDoc, useMemoFirebase } from "@/firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { getFcmToken } from "@/firebase/messaging";
import { toast } from "@/hooks/use-toast";

function PerformanceSeals() {
  const seals = [
    { name: "Invicto", icon: ShieldCheck, color: "text-blue-400", desc: "10 missões sem falhas" },
    { name: "Veloz", icon: Zap, color: "text-amber-400", desc: "Entrega antes do prazo determinado" },
    { name: "Elite", icon: Crown, color: "text-emerald-400", desc: "20 missões sem falhas e antes do prazo" },
  ];

  return (
    <div className="flex items-center gap-2 mr-2 md:mr-4">
      <TooltipProvider delayDuration={0}>
        <div className="flex gap-1 md:gap-2">
          {seals.map((seal) => (
            <Tooltip key={seal.name}>
              <TooltipTrigger asChild>
                <div className="p-1.5 md:p-2 rounded-lg bg-white/5 border border-white/10 cursor-help hover:scale-110 hover:bg-white/10 transition-performance shadow-md hover:neon-glow-primary">
                  <seal.icon className={`w-3.5 h-3.5 md:w-4 md:h-4 ${seal.color}`} />
                </div>
              </TooltipTrigger>
              <TooltipContent className="bg-card border-white/10 p-3 shadow-2xl rounded-xl max-w-[180px] z-[100]">
                <p className="text-[10px] font-black uppercase tracking-widest text-logo-gradient mb-1">{seal.name}</p>
                <p className="text-[9px] text-muted-foreground leading-tight">{seal.desc}</p>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </TooltipProvider>
    </div>
  );
}

export default function Header() {
  const { user } = useUser();
  const db = useFirestore();
  const [role, setRole] = useState<string | null>(null);
  const [needsPermission, setNeedsPermission] = useState(false);
  const [isActivating, setIsActivating] = useState(false);
  
  const userDocRef = useMemoFirebase(() => (!db || !user) ? null : doc(db, "userProfiles", user.uid), [db, user]);
  const { data: profile, isLoading } = useDoc(userDocRef);

  useEffect(() => { 
    setRole(localStorage.getItem("user_role")); 
    
    // Verificar status de notificação
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission !== "granted") {
        setNeedsPermission(true);
      } else if (user) {
        const isRegistered = localStorage.getItem(`fcm_registered_${user.uid}`);
        if (!isRegistered) setNeedsPermission(true);
      }
    }
  }, [user]);

  const handleActivate = async () => {
    if (!user) return;
    setIsActivating(true);

    try {
      const res = await getFcmToken();

      if (res.ok && res.token) {
        const tokenRef = doc(db, "users", user.uid, "fcmTokens", res.token);
        
        await setDoc(tokenRef, {
          token: res.token,
          platform: "web",
          userAgent: navigator.userAgent,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }, { merge: true });

        localStorage.setItem(`fcm_registered_${user.uid}`, "true");
        setNeedsPermission(false);
        
        toast({ 
          title: "Notificações Ativadas", 
          description: "Seu dispositivo foi sincronizado com sucesso." 
        });
      } else {
        if (res.ok === false && res.reason === "permission_denied") {
          toast({ 
            variant: "destructive", 
            title: "Permissão Negada", 
            description: "Ative as notificações nas configurações do seu navegador." 
          });
        }
      }
    } catch (error) {
      console.error("Erro ao ativar notificações:", error);
    } finally {
      setIsActivating(false);
    }
  };

  const getAvatarStyles = () => {
    const type = profile?.profileType || "Leader";
    if (type === "Admin") return "bg-logo-gradient shadow-xl";
    if (type === "Coordinator") return "bg-blue-600 shadow-xl";
    return "bg-emerald-600 shadow-xl";
  };

  return (
    <header className="h-16 border-b border-white/5 bg-[#0B0F1A]/80 backdrop-blur-2xl flex items-center justify-between px-4 md:px-6 sticky top-0 z-50 w-full shrink-0">
      <div className="flex items-center gap-2 md:gap-4 flex-1 min-w-0">
        <SidebarTrigger className="text-muted-foreground hover:text-white transition-colors h-9 w-9 shrink-0" />
      </div>
      <div className="flex items-center gap-2 md:gap-3 shrink-0">
        <div className="hidden xs:block">
          {role !== "admin" && <PerformanceSeals />}
        </div>

        {needsPermission && (
          <Button 
            onClick={handleActivate} 
            disabled={isActivating}
            variant="outline"
            className="hidden md:flex h-9 px-4 border-primary/20 bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary gap-2 text-[10px] font-black uppercase tracking-widest rounded-xl transition-all neon-glow-primary"
          >
            {isActivating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Bell className="w-3.5 h-3.5" />}
            Ativar Notificações
          </Button>
        )}

        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Link href="/dashboard/profile">
                <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-white rounded-lg h-9 w-9 hover:bg-white/5">
                  <Settings className="w-4.5 h-4.5" />
                </Button>
              </Link>
            </TooltipTrigger>
            <TooltipContent className="bg-card border-white/10 p-2 shadow-2xl rounded-lg z-[100]">
              <p className="text-[10px] font-black uppercase tracking-widest">Meu Perfil</p>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <div className="w-px h-5 bg-white/5 mx-1" />
        
        <Link href="/dashboard/profile">
          {isLoading ? <Loader2 className="w-4 h-4 animate-spin text-primary" /> : (
            <Avatar className="h-8 w-8 md:h-9 md:w-9 ring-2 ring-white/10 hover:ring-primary/50 transition-performance shadow-xl">
              <AvatarImage src={profile?.profilePictureUrl} />
              <AvatarFallback className={`${getAvatarStyles()} text-white font-black text-xs md:text-sm uppercase`}>
                {(profile?.fullName?.[0] || role?.[0] || "L")}
              </AvatarFallback>
            </Avatar>
          )}
        </Link>
      </div>
    </header>
  );
}
