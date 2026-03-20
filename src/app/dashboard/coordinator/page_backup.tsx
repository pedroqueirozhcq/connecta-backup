"use client";

import { Suspense, useState, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { 
  Users, 
  Target, 
  Activity, 
  Clock, 
  Trophy, 
  Star, 
  Inbox, 
  Send, 
  Briefcase, 
  Search, 
  CheckCircle2, 
  MessageSquare,
  Filter,
  Check,
  ClipboardList,
  AlertCircle,
  Medal,
  Award,
  ShieldCheck,
  Zap,
  Crown,
  ShieldAlert
} from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { addHours, differenceInMinutes, isAfter } from "date-fns";
import { useUser, useFirestore, useCollection, useMemoFirebase, useDoc } from "@/firebase";
import { collection, query, where, doc, orderBy, onSnapshot } from "firebase/firestore";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ptBR } from "date-fns/locale";
import { format } from "date-fns";

function MissionTimer({ createdAt, urgency }: { createdAt: string; urgency: string }) {
  const [timeLeft, setTimeLeft] = useState<string>("");

  useEffect(() => {
    const updateTimer = () => {
      const totalMinutes = parseInt(urgency) || 180;
      const deadline = addMinutes(new Date(createdAt), totalMinutes);
      const now = new Date();
      
      if (isAfter(now, deadline)) {
        setTimeLeft("ATRASADA");
        return;
      }

      const diff = differenceInMinutes(deadline, now);
      const h = Math.floor(diff / 60);
      const m = diff % 60;
      setTimeLeft(`${h}h ${m}m restantes`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 60000);
    return () => clearInterval(interval);
  }, [createdAt, urgency]);

  return (
    <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1">
      <Clock className="w-3.5 h-3.5 text-orange-400" /> 
      Prazo: <span className={timeLeft === "ATRASADA" ? "text-red-500" : "text-accent ml-1"}>{timeLeft}</span>
    </div>
  );
}

function addMinutes(date: Date, minutes: number) {
  return new Date(date.getTime() + minutes * 60000);
}

function StarRating({ rating, onRate }: { rating: number, onRate: (n: number) => void }) {
  return (
    <div className="flex gap-1.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          onClick={() => onRate(n)}
          className="transition-all hover:scale-125 focus:outline-none"
        >
          <Star 
            className={`w-4.5 h-4.5 ${n <= rating ? "text-accent fill-accent" : "text-muted-foreground opacity-30"}`} 
          />
        </button>
      ))}
    </div>
  );
}

function CoordinatorDashboardContent() {
  const db = useFirestore();
  const { user } = useUser();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") || "bi";
  const [message, setMessage] = useState("");
  const [sessionMessages, setSessionMessages] = useState<Record<string, string[]>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [deliverySearch, setDeliverySearch] = useState("");
  const [participantSearch, setParticipantSearch] = useState("");
  const [broadcastMessages, setBroadcastMessages] = useState<any[]>([]);

  const [rankingCategory, setRankingCategory] = useState<"Coordinator" | "Leader">("Leader");
  const [rankingTeam, setRankingTeam] = useState<string>("Todos");

  const userDocRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, "userProfiles", user.uid);
  }, [db, user]);

  const { data: profile } = useDoc(userDocRef);

  const teamLeadersQuery = useMemoFirebase(() => {
    if (!db || !profile?.team) return null;
    return query(
      collection(db, "userProfiles"), 
      where("team", "==", profile.team),
      where("profileType", "==", "Leader")
    );
  }, [db, profile?.team]);

  const { data: leaders } = useCollection(teamLeadersQuery);

  // Monitorar comunicados da Administração
  useEffect(() => {
    if (!db || !user || !profile) return;

    const q = query(collection(db, "globalMessages"), orderBy("createdAt", "asc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const messages = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      const filtered = messages.filter((m: any) => {
        if (m.targetType === "all") return true;
        if (m.targetType === "role" && m.targetValue === "Coordinator") return true;
        if (m.targetType === "team" && m.targetValue === profile.team) return true;
        if (m.targetType === "user" && m.targetValue === user.uid) return true;
        return false;
      });
      setBroadcastMessages(filtered);
    });

    return () => unsubscribe();
  }, [db, user, profile]);

  const metrics = [
    { name: "Líderes", value: leaders?.length?.toString() || "0", icon: Users, iconColor: "text-blue-400" },
    { name: "Missões em Curso", value: "2", icon: Activity, iconColor: "text-orange-400" },
    { name: "Meta Semanal", value: "64%", icon: Target, iconColor: "text-emerald-400", description: "Missões realizadas" },
    { name: "Média Resposta", value: "23m", icon: Clock, iconColor: "text-accent" },
  ];

  const simulatedLeaders = [
    { id: "s1", name: "Ricardo Silva", email: "ricardo@connecta.com", progress: 42, status: "ATIVO", missionsDone: 15, totalMissions: 20 },
    { id: "s2", name: "Juliana Mendes", email: "juliana@connecta.com", progress: 58, status: "ATIVO", missionsDone: 22, totalMissions: 25 },
    { id: "s3", name: "Marcos Vinícius", email: "marcos@connecta.com", progress: 35, status: "ATIVO", missionsDone: 10, totalMissions: 18 },
    { id: "s4", name: "Ana Paula", email: "ana@connecta.com", progress: 67, status: "ATIVO", missionsDone: 30, totalMissions: 35 },
  ];

  const filteredLeaders = useMemo(() => {
    return simulatedLeaders.filter(l => 
      l.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      l.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  const [teamDeliveries, setTeamDeliveries] = useState([
    { id: "DEL-01", leaderName: "Ricardo Silva", missionTitle: "Auditoria Setor A", createdAt: new Date(Date.now() - 3600000).toISOString(), rating: 0, status: "Pendente" },
    { id: "DEL-02", leaderName: "Juliana Mendes", missionTitle: "Otimização Cloud", createdAt: new Date(Date.now() - 7200000).toISOString(), rating: 0, status: "Pendente" },
    { id: "DEL-03", leaderName: "Marcos Vinícius", missionTitle: "Sincronização de Dados", createdAt: new Date(Date.now() - 10800000).toISOString(), rating: 0, status: "Pendente" },
    { id: "DEL-04", leaderName: "Ana Paula", missionTitle: "Segurança de Redes", createdAt: new Date(Date.now() - 14400000).toISOString(), rating: 0, status: "Pendente" },
  ]);

  const operationalMissions = [
    { id: "OP-01", title: "Designar Tarefas do Ciclo de Equipe", description: "Organizar e distribuir as missões operacionais para os líderes da unidade.", urgency: "180", reward: 800, createdAt: new Date().toISOString() },
    { id: "OP-02", title: "Criar Projeto de Aplicativo Interno", description: "Desenvolver o escopo técnico do novo sistema de gerenciamento de ativos.", urgency: "60", reward: 1500, createdAt: new Date().toISOString() }
  ];

  const filteredDeliveries = useMemo(() => {
    return teamDeliveries.filter(d => 
      d.missionTitle.toLowerCase().includes(deliverySearch.toLowerCase()) &&
      d.leaderName.toLowerCase().includes(participantSearch.toLowerCase())
    );
  }, [deliverySearch, participantSearch, teamDeliveries]);

  const handleRate = (id: string, rate: number) => {
    setTeamDeliveries(prev => prev.map(d => d.id === id ? { ...d, rating: rate } : d));
  };

  const handleSendEvaluation = (id: string) => {
    const delivery = teamDeliveries.find(d => d.id === id);
    if (!delivery || delivery.rating === 0) {
      toast({ variant: "destructive", title: "Erro na Avaliação", description: "Selecione uma nota em estrelas antes de enviar." });
      return;
    }
    setTeamDeliveries(prev => prev.map(d => d.id === id ? { ...d, status: "Avaliada" } : d));
    toast({ title: "Missão Avaliada", description: `A nota de ${delivery.leaderName} foi registrada no sistema.` });
  };

  const handleSendMessage = (leaderId: string, leaderName: string) => {
    if (!message.trim()) return;
    
    setSessionMessages(prev => ({
      ...prev,
      [leaderId]: [...(prev[leaderId] || []), message]
    }));

    toast({
      title: "Mensagem enviada",
      description: `As orientações foram transmitidas para ${leaderName}.`,
    });
    setMessage("");
  };

  const rankingData = useMemo(() => {
    const baseData = [
      { id: "r1", name: "Ricardo Silva", role: "Leader", team: "Equipe da Comunicação", missions: 45 },
      { id: "r2", name: "Juliana Mendes", role: "Leader", team: "Equipe do Externo", missions: 38 },
      { id: "r3", name: "Marcos Vinícius", role: "Leader", team: "Equipe da Comunicação", missions: 22 },
      { id: "r4", name: "Ana Paula", role: "Leader", team: "Equipe do Externo", missions: 51 },
      { id: "c1", name: "Pedro Queiroz", role: "Coordinator", team: "Equipe da Comunicação", missions: 85 },
      { id: "c2", name: "Carla Souza", role: "Coordinator", team: "Equipe do Externo", missions: 79 },
    ];

    return baseData
      .filter(item => item.role === rankingCategory)
      .filter(item => rankingTeam === "Todos" || item.team === rankingTeam)
      .sort((a, b) => b.missions - a.missions);
  }, [rankingCategory, rankingTeam]);

  const pageTitle = useMemo(() => {
    switch (currentTab) {
      case "bi": return <>Painel <span className="text-primary">Tático</span></>;
      case "team": return <>Minha <span className="text-primary">Equipe</span></>;
      case "missions": return <>Avaliação de <span className="text-primary">Entregas</span></>;
      case "ranking": return <>Classificação <span className="text-primary">Geral</span></>;
      case "chat": return <>Chat <span className="text-primary">Operacional</span></>;
      default: return <>Painel <span className="text-primary">Tático</span></>;
    }
  }, [currentTab]);

  return (
    <div className="p-4 md:p-6 space-y-6 animate-in fade-in duration-500">
      <div className="border-b border-white/5 pb-6 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-headline text-white tracking-tight">{pageTitle}</h1>
          <p className="text-muted-foreground text-[10px] uppercase tracking-widest font-bold opacity-60">Gestão de Equipe e Performance</p>
        </div>
        {profile?.team && (
          <Badge variant="secondary" className={`${profile.team === 'Equipe da Comunicação' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-accent/10 text-accent border-accent/20'} border h-9 px-5 rounded-lg font-black uppercase tracking-widest text-[11px] gap-2 shadow-md`}>
            <Briefcase className="w-4 h-4" /> {profile.team}
          </Badge>
        )}
      </div>

      <Tabs value={currentTab} className="w-full">
        <TabsContent value="bi" className="space-y-4 m-0 outline-none">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {metrics.map((metric) => (
              <Card key={metric.name} className="bg-card border-none shadow-lg border-b-2 border-accent min-h-[100px] flex flex-col justify-center p-6">
                <CardHeader className="flex flex-row items-center justify-between pb-1 space-y-0 p-0 mb-3">
                  <div className="flex flex-col">
                    <CardTitle className="text-xs font-black text-muted-foreground uppercase tracking-widest">{metric.name}</CardTitle>
                    {metric.description && <span className="text-[10px] text-accent font-bold uppercase mt-1">{metric.description}</span>}
                  </div>
                  <div className={`p-2.5 rounded-lg bg-secondary/50 ${metric.iconColor}`}>
                    <metric.icon className="h-5 w-5" />
                  </div>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="text-2xl font-black text-white">{metric.value}</div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="bg-card border-none border-l-4 border-primary shadow-xl">
            <CardHeader className="py-4 px-6">
              <CardTitle className="text-base font-headline">Desempenho da Equipe</CardTitle>
              <CardDescription className="text-xs">Monitoramento em tempo real dos líderes ativos.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 py-2 px-6 pb-8">
              {simulatedLeaders.map((leader) => (
                <div key={leader.id} className="space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="flex items-center gap-2.5">
                      <Avatar className="h-6 w-6">
                        <AvatarFallback className="bg-accent/10 text-accent font-bold text-[10px]">{leader.name[0]}</AvatarFallback>
                      </Avatar>
                      <span className="text-xs text-white font-medium">{leader.name}</span>
                    </div>
                    <span className="text-xs text-accent font-black">{leader.progress}% Concluído</span>
                  </div>
                  <Progress value={leader.progress} className="h-1.5" indicatorClassName="bg-accent" />
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team" className="space-y-4 m-0 outline-none">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
            <h2 className="text-xl font-headline text-white flex items-center gap-2">
              <Users className="w-6 h-6 text-blue-400" /> Líderes
            </h2>
            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input 
                placeholder="Filtrar por nome ou e-mail..." 
                className="bg-card border-white/5 pl-10 h-10 text-sm focus:ring-accent"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4">
            {filteredLeaders.map((leader) => (
              <Card key={leader.id} className="bg-card border-none p-5 hover:border-accent/20 transition-all border border-transparent shadow-md">
                <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex items-center gap-4 flex-1">
                    <Avatar className="h-11 w-11 rounded-lg ring-1 ring-accent/20">
                      <AvatarFallback className="bg-accent/10 text-accent font-bold text-xs">{leader.name[0]}</AvatarFallback>
                    </Avatar>
                    <div className="space-y-1">
                      <h4 className="text-white font-bold text-sm">{leader.name}</h4>
                      <p className="text-[10px] text-muted-foreground uppercase font-black">{leader.email}</p>
                      <Badge className={`${leader.status === 'ATIVO' ? 'bg-green-500/10 text-green-500' : 'bg-red-500/10 text-red-500'} border-none text-[9px] px-2 h-4 font-black uppercase tracking-widest mt-1`}>
                        {leader.status}
                      </Badge>
                    </div>
                  </div>

                  <div className="flex-1 space-y-2 px-6 md:border-l border-white/5">
                    <div className="flex justify-between text-[10px] font-black text-muted-foreground uppercase tracking-widest">
                      <span>Missões Concluídas</span>
                      <span className="text-accent">{Math.round((leader.missionsDone / leader.totalMissions) * 100)}%</span>
                    </div>
                    <Progress value={(leader.missionsDone / leader.totalMissions) * 100} className="h-1.5" indicatorClassName="bg-accent" />
                    <div className="text-[11px] text-muted-foreground mt-1">
                      Finalizadas: <span className="text-white font-bold">{leader.missionsDone}/{leader.totalMissions}</span>
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="missions" className="space-y-8 m-0 outline-none">
          <div className="space-y-6">
            <h2 className="text-xl font-headline text-white flex items-center gap-2">
              <ClipboardList className="w-6 h-6 text-blue-400" /> Missões Designadas
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {operationalMissions.map(m => {
                const totalMins = parseInt(m.urgency) || 0;
                const badgeColor = totalMins <= 60 ? "bg-red-500/10 text-red-500 border-red-500/20" : totalMins <= 180 ? "bg-yellow-500/10 text-yellow-500 border-yellow-500/20" : "bg-green-500/10 text-green-500 border-green-500/20";
                const borderColor = totalMins <= 60 ? "border-red-500" : totalMins <= 180 ? "border-yellow-500" : "border-green-500";

                return (
                  <Card key={m.id} className={`bg-card border-none border-b-2 ${borderColor} overflow-hidden group`}>
                    <CardContent className="p-5 space-y-4">
                      <div className="flex justify-between items-start">
                        <div className="space-y-1">
                          <h3 className="text-sm font-bold text-white group-hover:text-primary transition-colors">{m.title}</h3>
                        </div>
                        <Badge variant="outline" className={`${badgeColor} text-[10px] font-black uppercase tracking-widest px-2 h-5`}>
                          {Math.floor(totalMins / 60)}h {totalMins % 60}m
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">{m.description}</p>
                      <div className="pt-3 border-t border-white/5 flex items-center justify-between">
                        <MissionTimer createdAt={m.createdAt} urgency={m.urgency} />
                        <div className="text-accent font-black text-xs">₵ {m.reward}</div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          <div className="space-y-6 pt-10 border-t border-white/5">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <h2 className="text-xl font-headline text-white flex items-center gap-2">
                <Inbox className="w-6 h-6 text-accent" /> Avaliação de Entregas
              </h2>
              <div className="flex gap-3 w-full md:auto">
                <div className="relative flex-1 md:w-48">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input 
                    placeholder="Filtrar Missão..." 
                    className="bg-card border-white/5 pl-10 h-10 text-xs focus:ring-accent"
                    value={deliverySearch}
                    onChange={(e) => setDeliverySearch(e.target.value)}
                  />
                </div>
                <div className="relative flex-1 md:w-48">
                  <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                  <Input 
                    placeholder="Filtrar Líder..." 
                    className="bg-card border-white/5 pl-10 h-10 text-xs focus:ring-accent"
                    value={participantSearch}
                    onChange={(e) => setParticipantSearch(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 overflow-x-auto">
              {filteredDeliveries.map(delivery => (
                <Card key={delivery.id} className={`bg-secondary/5 border-white/5 border-l-4 transition-all ${delivery.status === 'Avaliada' ? 'border-green-500 opacity-60' : 'border-accent'} min-w-[600px] md:min-w-0`}>
                  <CardContent className="p-6 flex flex-col md:flex-row justify-between items-center gap-8">
                    <div className="flex-1 space-y-3">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-black text-sm">{delivery.leaderName[0]}</div>
                        <div>
                          <h3 className="text-sm font-bold text-white">{delivery.missionTitle}</h3>
                          <p className="text-[10px] text-white font-black uppercase tracking-widest">{delivery.leaderName}</p>
                        </div>
                      </div>
                      <p className="text-xs text-muted-foreground italic line-clamp-1">"Evidências sincronizadas no repositório. Aguardando validação tática."</p>
                    </div>

                    <div className="flex flex-col md:flex-row items-center gap-8">
                      <div className="flex flex-col items-center md:items-end gap-2">
                        <span className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">Critério de Performance</span>
                        <StarRating 
                          rating={delivery.rating} 
                          onRate={(n) => delivery.status !== 'Avaliada' && handleRate(delivery.id, n)} 
                        />
                      </div>

                      {delivery.status === 'Avaliada' ? (
                        <div className="flex items-center gap-2 bg-green-500/10 text-green-500 px-6 py-3 rounded-lg text-xs font-black uppercase tracking-widest border border-green-500/20">
                          <Check className="w-4 h-4" /> AVALIADA
                        </div>
                      ) : (
                        <Button 
                          onClick={() => handleSendEvaluation(delivery.id)}
                          className="bg-accent text-accent-foreground font-black text-xs uppercase tracking-widest h-11 px-8 rounded-lg shadow-lg hover:scale-105 transition-transform gap-2"
                        >
                          <Send className="w-4 h-4" /> ENVIAR NOTA
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="chat" className="space-y-6 m-0 outline-none pb-10">
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <h2 className="text-xl font-headline flex items-center gap-2 text-white uppercase tracking-tighter">
                <MessageSquare className="w-5 h-5 text-primary" /> Transmissão Operacional
              </h2>
              <div className="flex gap-2 bg-white/5 p-1 rounded-xl border border-white/5 w-full md:w-auto overflow-x-auto">
                <Button 
                  variant={chatTarget === "Equipe" ? "default" : "ghost"}
                  onClick={() => setChatTarget("Equipe")}
                  className={`h-8 text-[9px] font-black uppercase tracking-widest px-4 rounded-lg flex-shrink-0 ${chatTarget === "Equipe" ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'text-muted-foreground'}`}
                >
                  CHAT DA EQUIPE
                </Button>
                {simulatedLeaders.map(l => (
                  <Button 
                    key={l.id}
                    variant={chatTarget === l.name ? "default" : "ghost"}
                    onClick={() => setChatTarget(l.name)}
                    className={`h-8 text-[9px] font-black uppercase tracking-widest px-4 rounded-lg flex-shrink-0 ${chatTarget === l.name ? 'bg-accent text-accent-foreground shadow-lg shadow-accent/20' : 'text-muted-foreground'}`}
                  >
                    {l.name.split(' ')[0]}
                  </Button>
                ))}
              </div>
            </div>

            <Card className="bg-card border-none shadow-2xl overflow-hidden border-t-4 border-primary rounded-2xl">
              <div className="p-6 h-[400px] flex flex-col gap-4 overflow-y-auto bg-[#05070A]/50 scroll-smooth custom-scrollbar">
                {/* Comunicados da Administração */}
                {filteredBroadcastMessages.map((m) => (
                  <div key={m.id} className="flex flex-col items-center my-4 animate-in zoom-in-95 duration-500">
                    <div className="bg-primary/10 border border-primary/30 rounded-2xl p-4 max-w-[90%] text-center shadow-lg shadow-primary/5">
                      <div className="flex items-center justify-center gap-2 text-primary font-black text-[9px] uppercase tracking-[0.2em] mb-2">
                        <ShieldAlert className="w-3.5 h-3.5" /> Transmissão Oficial
                      </div>
                      <h4 className="text-white font-headline text-sm mb-1 uppercase">{m.title}</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed italic">"{m.content}"</p>
                      <span className="text-[8px] text-muted-foreground/50 mt-3 block font-black uppercase">{m.senderName} • {format(new Date(m.createdAt), "HH:mm", { locale: ptBR })}</span>
                    </div>
                  </div>
                ))}

                {/* Mensagens de Chat */}
                {(sessionMessages[chatTarget] || []).map((m) => (
                  <div key={m.id} className={`flex items-start gap-3 ${m.isMe ? 'flex-row-reverse' : ''} animate-in fade-in slide-in-from-bottom-1`}>
                    <Avatar className="h-8 w-8 ring-1 ring-white/5">
                      <AvatarFallback className={`${m.isMe ? 'bg-primary/20 text-primary' : 'bg-accent/20 text-accent'} font-black text-[10px]`}>
                        {m.sender[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className={`${m.isMe ? 'bg-primary/10 border-primary/20 rounded-tr-none' : 'bg-accent/10 border-accent/20 rounded-tl-none'} p-3.5 rounded-2xl max-w-[85%] border shadow-sm`}>
                      <p className="text-sm text-white leading-relaxed">{m.text}</p>
                      <span className="text-[8px] text-muted-foreground mt-2 block text-right font-black uppercase">{m.sender} • {m.time}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-white/5 bg-white/5">
                <div className="flex gap-3">
                  <Textarea 
                    placeholder={`Enviar mensagem para ${chatTarget}...`}
                    className="bg-background border-white/10 min-h-[60px] text-xs focus:ring-primary rounded-xl p-4 shadow-inner"
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                  />
                  <Button onClick={handleSendMessage} className="bg-primary text-primary-foreground h-auto aspect-square p-0 w-14 rounded-xl shadow-xl border-b-4 border-black/20 hover:scale-105 transition-transform active:scale-95">
                    <Send className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ranking" className="space-y-6 m-0 outline-none">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            <div>
              <h2 className="text-2xl font-headline text-white flex items-center gap-3">
                <Trophy className="w-7 h-7 text-yellow-500" /> Classificação
              </h2>
              <p className="text-muted-foreground text-[11px] uppercase font-bold tracking-widest mt-1">Classificação Tática por Missões Realizadas</p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Button 
                variant={rankingCategory === "Coordinator" ? "default" : "secondary"} 
                onClick={() => { setRankingCategory("Coordinator"); setRankingTeam("Todos"); }}
                size="sm"
                className={`h-9 text-[11px] font-black uppercase tracking-widest ${rankingCategory === "Coordinator" ? "bg-accent text-accent-foreground shadow-lg shadow-accent/20" : "bg-white/5"}`}
              >
                Coordenadores
              </Button>
              <Button 
                variant={rankingCategory === "Leader" ? "default" : "secondary"} 
                onClick={() => setRankingCategory("Leader")}
                size="sm"
                className={`h-9 text-[11px] font-black uppercase tracking-widest ${rankingCategory === "Leader" ? "bg-accent text-accent-foreground shadow-lg shadow-accent/20" : "bg-white/5"}`}
              >
                Líderes
              </Button>
            </div>
          </div>

          {rankingCategory === "Leader" && (
            <div className="flex gap-3 border-b border-white/5 pb-5 overflow-x-auto">
              {["Todos", "Equipe da Comunicação", "Equipe do Externo"].map(team => (
                <Button 
                  key={team}
                  variant={rankingTeam === team ? "outline" : "ghost"}
                  onClick={() => setRankingTeam(team)}
                  size="sm"
                  className={`h-8 text-[10px] font-bold uppercase tracking-widest flex-shrink-0 ${rankingTeam === team ? 'border-accent text-accent bg-accent/5' : 'text-muted-foreground'}`}
                >
                  {team}
                </Button>
              ))}
            </div>
          )}

          <Card className="bg-card border-none overflow-hidden shadow-2xl rounded-2xl">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-secondary/30">
                  <TableRow className="border-white/5">
                    <TableHead className="w-20 text-center">Pos</TableHead>
                    <TableHead>Operador</TableHead>
                    <TableHead>Equipe</TableHead>
                    <TableHead className="text-right px-10">Performance</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rankingData.map((item, index) => (
                    <TableRow key={item.id} className="border-white/5 hover:bg-white/5 transition-colors group">
                      <TableCell className="text-center">
                        <div className="flex flex-col items-center">
                          <span className={`text-base font-black ${index === 0 ? "text-yellow-500" : index === 1 ? "text-slate-400" : index === 2 ? "text-amber-700" : "text-muted-foreground"}`}>
                            #{index + 1}
                          </span>
                          {index === 0 && <Trophy className="w-4 h-4 text-yellow-500 mt-1" />}
                          {index === 1 && <Medal className="w-4 h-4 text-slate-400 mt-1" />}
                          {index === 2 && <Award className="w-4 h-4 text-amber-700 mt-1" />}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-4">
                          <div className="relative">
                            <Avatar className="h-12 w-12 border border-white/10 group-hover:border-accent/50 transition-colors">
                              <AvatarFallback className="bg-accent/10 text-accent font-black text-sm">{item.name[0]}</AvatarFallback>
                            </Avatar>
                            <div className="absolute -bottom-1 -right-1 bg-background rounded-full p-1 shadow-sm">
                              {item.role === "Coordinator" ? <ShieldCheck className="w-4 h-4 text-primary" /> : <Star className="w-4 h-4 text-accent fill-accent" />}
                            </div>
                          </div>
                          <div className="flex flex-col">
                            <span className="text-white font-bold text-base">{item.name}</span>
                            <span className="text-[10px] text-muted-foreground uppercase font-black tracking-widest">{item.role === 'Coordinator' ? 'Coordenador Master' : 'Líder Operacional'}</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`${item.team === 'Equipe da Comunicação' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-accent/10 text-accent border-accent/20'} border text-xs font-black uppercase tracking-widest`}>
                          {item.team}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right px-10">
                        <div className="flex flex-col items-end">
                          <span className="text-accent font-black text-sm uppercase tracking-widest">{item.missions} MISSÕES</span>
                          <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-tighter">Realizadas</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

export default function CoordinatorDashboard() {
  return (
    <Suspense fallback={<div className="p-6 text-white animate-pulse flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-accent" /></div>}>
      <CoordinatorDashboardContent />
    </Suspense>
  );
}
