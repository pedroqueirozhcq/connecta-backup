
"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Edit3, ShieldCheck, Camera, User, Settings, Mail, Phone, Save, X, Loader2, Briefcase, Bell, BellRing, CheckCircle2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useUser, useFirestore, useDoc, useMemoFirebase, setDocumentNonBlocking } from "@/firebase";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { getFcmToken } from "@/firebase/messaging";

export default function ProfilePage() {
  const [mounted, setMounted] = useState(false);
  const { user, isUserLoading } = useUser();
  const db = useFirestore();
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTestingPush, setIsTestingPush] = useState(false);
  
  useEffect(() => {
    setMounted(true);
  }, []);

  const userDocRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, "userProfiles", user.uid);
  }, [db, user]);

  const { data: profile, isLoading: isProfileLoading } = useDoc(userDocRef);

  const [formData, setFormData] = useState({
    fullName: "",
    jobTitle: "",
    email: "",
    phone: ""
  });

  useEffect(() => {
    if (user) {
      console.log(`[LeaderProfile] auth email: ${user.email}`);
    }
    if (profile) {
      console.log(`[LeaderProfile] loaded profile:`, profile);
      console.log(`[LeaderProfile] loaded team: "${profile.team || 'Não vinculada'}"`);
      console.log(`[LeaderProfile] loaded unit: "${profile.team || 'Não vinculada'}"`);
      
      setFormData({
        fullName: profile.fullName || "",
        jobTitle: profile.jobTitle || "",
        email: profile.email || user?.email || "",
        phone: profile.phone || "+55 (11) 98765-4321"
      });
    } else if (user && !isProfileLoading) {
        setFormData({
            fullName: user.displayName || user.email?.split('@')[0].toUpperCase() || "",
            jobTitle: "Membro Connecta",
            email: user.email || "",
            phone: "+55 (11) 98765-4321"
        });
    }
  }, [profile, user, isProfileLoading]);

  const handleToggleEdit = () => {
    if (isEditing && userDocRef) {
      setIsSaving(true);
      setDocumentNonBlocking(userDocRef, {
        fullName: formData.fullName,
        phone: formData.phone,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      
      setTimeout(() => {
        toast({
          title: "Perfil Atualizado!",
          description: "Suas informações foram salvas na nuvem.",
        });
        setIsSaving(false);
        setIsEditing(false);
      }, 800);
    } else {
      setIsEditing(true);
    }
  };

  const handleTestNotification = async () => {
    setIsTestingPush(true);
    
    // Teste de permissão
    if (Notification.permission !== "granted") {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        toast({ 
          variant: "destructive", 
          title: "Acesso Negado", 
          description: "Ative as notificações no navegador para testar." 
        });
        setIsTestingPush(false);
        return;
      }
    }

    // Disparar notificação local
    new Notification("🔔 Teste de Sistema CONNECTA", {
      body: "Se você está vendo isso, as notificações nativas estão funcionando corretamente.",
      icon: "/branding/logo.png"
    });

    // Tentar registrar token se necessário
    try {
      const res = await getFcmToken();
      if (res.ok && res.token && user) {
        const tokenRef = doc(db, "users", user.uid, "fcmTokens", res.token);
        await setDoc(tokenRef, {
          token: res.token,
          platform: "web",
          updatedAt: serverTimestamp(),
        }, { merge: true });
        
        toast({ title: "Sincronização OK", description: "Dispositivo registrado para receber alertas push." });
      }
    } catch (e) {
      console.error(e);
    }

    setIsTestingPush(false);
  };

  if (!mounted || isUserLoading || isProfileLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  const roleLabel = profile?.profileType || "Leader";
  const roleInfo = roleLabel === "Admin" 
    ? { icon: ShieldCheck, color: "text-primary", label: "Administrador Master", bg: "bg-primary" }
    : roleLabel === "Coordinator" 
    ? { icon: Settings, color: "text-accent", label: "Coordenador Tático", bg: "bg-blue-600" }
    : { icon: User, color: "text-blue-400", label: "Líder Operacional", bg: "bg-emerald-600" };

  return (
    <div className="p-4 md:p-6 max-w-4xl mx-auto space-y-6 md:space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8 bg-card p-6 md:p-8 rounded-2xl md:rounded-3xl shadow-xl relative overflow-hidden border border-white/5">
        <div className="absolute top-0 right-0 w-32 h-32 bg-primary/10 rounded-full blur-3xl -mr-16 -mt-16" />
        
        <div className="relative group">
          <Avatar className="h-24 w-24 md:h-32 md:w-32 ring-4 ring-white/5 ring-offset-4 ring-offset-background shadow-2xl">
            <AvatarImage src={profile?.profilePictureUrl} alt="User" />
            <AvatarFallback className={`${roleInfo.bg} text-white text-3xl md:text-4xl font-black`}>
              {formData.fullName?.[0] || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
            <Camera className="w-6 h-6 md:w-8 md:h-8 text-white" />
          </div>
        </div>

        <div className="flex-1 text-center md:text-left">
          <h1 className="text-2xl md:text-3xl font-headline text-white mb-1">
            {formData.fullName || "Usuário"}
          </h1>
          <div className="flex flex-wrap justify-center md:justify-start items-center gap-3 md:gap-4 mt-3">
            <div className={`flex items-center gap-1.5 font-black uppercase text-[9px] md:text-[10px] tracking-[0.2em] ${roleInfo.color}`}>
              <roleInfo.icon className="w-3.5 h-3.5 md:w-4 md:h-4" />
              {roleInfo.label}
            </div>
            {profile?.team && (
              <div className="text-muted-foreground flex items-center gap-1.5 text-[10px] md:xs font-bold uppercase tracking-widest opacity-60">
                <Briefcase className="w-3.5 h-3.5" />
                {profile.team}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 bg-card border-none shadow-2xl overflow-hidden rounded-3xl">
          <CardHeader className="bg-secondary/20 border-b border-white/5 flex flex-col sm:flex-row items-center justify-between py-6 px-8">
            <CardTitle className="text-xl font-headline">Informações Cadastrais</CardTitle>
            <div className="flex gap-2 w-full sm:w-auto">
              {isEditing && (
                <Button variant="ghost" onClick={() => setIsEditing(false)} className="text-muted-foreground font-black uppercase text-[10px] tracking-widest">Cancelar</Button>
              )}
              <Button onClick={handleToggleEdit} className="bg-primary text-white font-black uppercase text-[10px] tracking-widest h-10 px-6 rounded-xl">
                {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : isEditing ? "Salvar" : "Editar"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-muted-foreground opacity-60">Nome Completo</Label>
                <Input value={formData.fullName} onChange={(e) => setFormData({...formData, fullName: e.target.value})} readOnly={!isEditing} className="bg-secondary/40 border-none h-12 font-bold" />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-muted-foreground opacity-60">Telefone</Label>
                <Input value={formData.phone} onChange={(e) => setFormData({...formData, phone: e.target.value})} readOnly={!isEditing} className="bg-secondary/40 border-none h-12 font-bold" />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-muted-foreground opacity-60">E-mail Corporativo</Label>
                <Input value={formData.email} readOnly className="bg-secondary/20 border-none h-12 font-bold text-muted-foreground" />
              </div>
              <div className="space-y-2">
                <Label className="text-[10px] font-black uppercase text-muted-foreground opacity-60">Equipe / Unidade</Label>
                <Input value={profile?.team || "Não vinculada"} readOnly className="bg-secondary/20 border-none h-12 font-bold text-muted-foreground" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-card border-none shadow-2xl overflow-hidden rounded-3xl border-t-4 border-accent">
          <CardHeader className="bg-accent/5 pb-4">
            <CardTitle className="text-lg font-headline flex items-center gap-2">
              <Bell className="w-5 h-5 text-accent" /> Central de Alertas
            </CardTitle>
            <CardDescription className="text-[10px] font-bold uppercase">Configurações de Notificação</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            <div className="p-4 bg-secondary/30 rounded-2xl border border-white/5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-2 h-2 rounded-full ${Notification.permission === 'granted' ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-red-500'}`} />
                  <span className="text-[10px] font-black uppercase tracking-widest">Status do Navegador</span>
                </div>
                {Notification.permission === 'granted' && <CheckCircle2 className="w-4 h-4 text-green-500" />}
              </div>
              <p className="text-[10px] text-muted-foreground leading-relaxed italic">
                {Notification.permission === 'granted' 
                  ? "Seu dispositivo está pronto para receber missões e mensagens em tempo real." 
                  : "Ative as notificações para não perder comandos operacionais críticos."}
              </p>
            </div>

            <Button 
              onClick={handleTestNotification} 
              disabled={isTestingPush}
              className="w-full bg-accent hover:bg-accent/90 text-white font-black h-14 rounded-2xl gap-3 shadow-lg shadow-accent/20 transition-transform active:scale-95 uppercase text-[10px] tracking-widest"
            >
              {isTestingPush ? <Loader2 className="w-5 h-5 animate-spin" /> : <BellRing className="w-5 h-5" />}
              Testar Notificação
            </Button>

            <div className="pt-4 border-t border-white/5">
              <div className="flex items-center gap-2 text-[8px] font-black text-muted-foreground uppercase tracking-widest opacity-40">
                <ShieldCheck className="w-3 h-3" /> Conexão Segura Ativa
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
