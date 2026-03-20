
"use client";

import { useState, useEffect, useMemo } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Trophy, Medal, Star, ShieldCheck, Zap, Award, Crown, Loader2, Target, ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useUser, useFirestore, useCollection, useMemoFirebase, useDoc } from "@/firebase";
import { collection, query, orderBy, doc } from "firebase/firestore";
import { addMinutes, isAfter } from "date-fns";

export default function ChestPage() {
  const [mounted, setMounted] = useState(false);
  const { user } = useUser();
  const db = useFirestore();

  useEffect(() => { setMounted(true); }, []);

  const userDocRef = useMemoFirebase(() => (!db || !user) ? null : doc(db, "userProfiles", user.uid), [db, user]);
  const { data: profile } = useDoc(userDocRef);

  const missionsQuery = useMemoFirebase(() => {
    if (!db || !user) return null;
    return query(collection(db, "missions"), orderBy("createdAt", "desc"));
  }, [db, user]);

  const { data: allMissions } = useCollection(missionsQuery);

  const stats = useMemo(() => {
    if (!allMissions || !user || !profile) return { finished: 0, onTime: 0, trophies: 0, medals: 0, hasInvicto: false, hasVeloz: false, hasElite: false };
    
    const myFinishedMissions = allMissions.filter(m => 
      (m.assignedLeaderId === user.uid || m.leaderName === (profile.fullName || user.displayName)) && 
      ["Concluída", "Avaliada", "Revisão Admin"].includes(m.status)
    );
    
    const finished = myFinishedMissions.length;
    const onTime = myFinishedMissions.filter(m => {
      if (!m.deliveredAt) return false;
      const limit = addMinutes(new Date(m.createdAt), parseInt(m.urgency) || 180);
      return !isAfter(new Date(m.deliveredAt), limit);
    }).length;

    const hasInvicto = finished >= 10;
    const hasVeloz = onTime > 0;
    const hasElite = finished >= 20 && onTime >= 20;

    const trophies = Math.floor(finished / 5);
    const medals = Math.floor(onTime / 3);

    return { finished, onTime, trophies, medals, hasInvicto, hasVeloz, hasElite };
  }, [allMissions, user, profile]);
  
  if (!mounted) return (
    <div className="p-8 flex items-center justify-center min-h-[400px]">
      <Loader2 className="w-12 h-12 text-primary animate-spin" />
    </div>
  );

  const achievements = [
    { name: "Invicto", icon: ShieldCheck, color: "text-blue-400", border: "border-blue-500/20", bg: "bg-blue-500/5", desc: "10 missões sem falhas", active: stats.hasInvicto },
    { name: "Veloz", icon: Zap, color: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/5", desc: "Entrega antes do prazo determinado", active: stats.hasVeloz },
    { name: "Elite", icon: Crown, color: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5", desc: "20 missões sem falhas e antes do tempo", active: stats.hasElite },
  ];

  return (
    <div className="space-y-10 animate-in fade-in duration-700 max-w-5xl mx-auto">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border-b border-white/5 pb-8">
        <div>
          <h1 className="text-3xl font-headline text-white tracking-tighter uppercase">BAÚ DIGITAL</h1>
          <p className="text-muted-foreground uppercase text-[9px] font-black tracking-[0.3em] mt-2 opacity-50">Repositório de Conquistas e Ativos Estratégicos</p>
        </div>
        <Badge variant="outline" className="bg-white/5 border-white/10 px-5 py-2 rounded-2xl flex items-center gap-3 shadow-xl">
          <Target className="w-4 h-4 text-primary" />
          <span className="text-[10px] font-black text-white uppercase tracking-widest">Sincronizado em Tempo Real</span>
        </Badge>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <Card className="glass-card border-none p-8 flex flex-col items-center text-center shadow-xl group transition-performance rounded-2xl hover:translate-y-[-4px] relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-logo-gradient" />
          <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-5 group-hover:scale-110 transition-performance shadow-lg border border-primary/10">
            <Zap className="w-8 h-8 text-primary fill-primary" />
          </div>
          <h3 className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-1 opacity-60">Saldo Atual</h3>
          <div className="text-3xl font-black text-white tracking-tighter italic">₵ {profile?.coins || 0}</div>
        </Card>
        <Card className="glass-card border-none p-8 flex flex-col items-center text-center shadow-xl group transition-performance rounded-2xl hover:translate-y-[-4px] relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-blue-500/50" />
          <div className="w-16 h-16 rounded-2xl bg-blue-500/10 flex items-center justify-center mb-5 group-hover:scale-110 transition-performance shadow-lg border border-blue-500/10">
            <Trophy className="w-8 h-8 text-blue-400 fill-blue-400" />
          </div>
          <h3 className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-1 opacity-60">Troféus</h3>
          <div className="text-3xl font-black text-white tracking-tighter">{stats.trophies}</div>
        </Card>
        <Card className="glass-card border-none p-8 flex flex-col items-center text-center shadow-xl group transition-performance rounded-2xl hover:translate-y-[-4px] relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500/50" />
          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mb-5 group-hover:scale-110 transition-performance shadow-lg border border-emerald-500/10">
            <Medal className="w-8 h-8 text-emerald-400 fill-emerald-400" />
          </div>
          <h3 className="text-[9px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-1 opacity-60">Medalhas</h3>
          <div className="text-3xl font-black text-white tracking-tighter">{stats.medals}</div>
        </Card>
      </div>

      <div className="space-y-6 pt-6">
        <div className="flex items-center gap-4">
          <div className="p-2.5 bg-logo-gradient rounded-xl shadow-lg"><Award className="text-white w-5 h-5" /></div>
          <div><h2 className="text-lg font-headline text-white uppercase tracking-tight">Selos de Performance</h2><p className="text-[8px] text-muted-foreground uppercase font-black tracking-widest opacity-50">Certificações de competência técnica</p></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {achievements.map((i) => (
            <div key={i.name} className={`p-6 ${i.active ? i.bg : 'bg-white/5 opacity-30'} rounded-2xl border ${i.active ? i.border : 'border-white/5'} flex flex-col items-center text-center gap-4 hover:bg-white/5 transition-performance group shadow-lg relative overflow-hidden`}>
              <div className="absolute top-0 right-0 w-12 h-12 bg-white/5 rounded-full blur-xl" />
              <i.icon className={`w-10 h-10 ${i.active ? i.color : 'text-muted-foreground'} group-hover:scale-110 transition-performance drop-shadow-[0_0_10px_rgba(255,255,255,0.1)]`} />
              <div className="space-y-1 relative z-10"><span className="text-sm font-black text-white uppercase tracking-widest block group-hover:text-logo-gradient transition-colors">{i.name}</span><span className="text-[10px] text-muted-foreground font-medium leading-tight opacity-70 italic">"{i.desc}"</span></div>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-10 flex justify-center opacity-30 border-t border-white/5"><div className="flex items-center gap-2 text-[8px] font-black text-muted-foreground uppercase tracking-[0.4em]">Ambiente de Ativos Sincronizado <ChevronRight className="w-3 h-3" /> Connecta Cloud</div></div>
    </div>
  );
}
