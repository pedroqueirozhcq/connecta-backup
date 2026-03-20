"use client";

import { useState, Suspense, useEffect, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { 
  Camera, 
  Timer, 
  Zap, 
  Trophy, 
  ClipboardList, 
  Loader2, 
  Clock, 
  Calendar, 
  Briefcase, 
  Medal, 
  MessageSquare, 
  Send,
  ShieldCheck,
  Star,
  Crown,
  FileUp,
  UploadCloud,
  CheckCircle2,
  Filter,
  Activity,
  Target,
  ShieldAlert
} from "lucide-react";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter,
  DialogDescription
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { Tabs, TabsContent } from "@/components/ui/tabs";
import { useFirestore, useCollection, useMemoFirebase, useUser, updateDocumentNonBlocking, useDoc } from "@/firebase";
import { collection, query, orderBy, doc, limit, onSnapshot } from "firebase/firestore";
import { format, addHours, differenceInMinutes, isAfter } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";

const TEAMS = ["Equipe da Comunicação", "Equipe do Externo"];

function CountdownTimer({ createdAt, urgency, status }: { createdAt: string; urgency: string; status: string }) {
  const [timeLeft, setTimeLeft] = useState<string>("");

  useEffect(() => {
    if (status === "Concluída" || status === "Finalizada") return;

    const updateTimer = () => {
      const hoursToAdd = parseInt(urgency.split("h")[0]) || 3;
      const deadline = addHours(new Date(createdAt), hoursToAdd);
      const now = new Date();
      
      if (isAfter(now, deadline)) {
        setTimeLeft("EXPIRADA");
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
  }, [createdAt, urgency, status]);

  if (status === "Concluída" || status === "Finalizada") {
    return (
      <span className="text-green-500 font-black flex items-center gap-1 text-sm">
        <CheckCircle2 className="w-4 h-4" /> ENTREGUE
      </span>
    );
  }

  return (
    <span className={`font-black flex items-center gap-1 text-sm ${timeLeft === "EXPIRADA" ? "text-red-500" : "text-primary"}`}>
      <Clock className="w-4 h-4" /> {timeLeft || "Calculando..."}
    </span>
  );
}

function LeaderDashboardContent() {
  const [isMounted, setIsMounted] = useState(false);
  const db = useFirestore();
  const { user } = useUser();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") || "missions";
  
  const [isSubmitDialogOpen, setIsSubmitDialogOpen] = useState(false);
  const [selectedMission, setSelectedMission] = useState<any>(null);
  const [proofDescription, setProofDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [rankingTeam, setRankingTeam] = useState<string>("Todos");
  
  const [chatTarget, setChatTarget] = useState<"Coordenador" | "Equipe">("Coordenador");
  const [chatMsg, setChatMsg] = useState("");
  const [sessionMessages, setSessionMessages] = useState<Record<string, any[]>>({
    "Coordenador": [
      { id: 'init-1', text: "Olá! Como está o progresso das atividades hoje?", sender: "Coordenador", time: "14:20", isMe: false }
    ],
    "Equipe": [
      { id: 'init-2', text: "Líderes, vamos focar nas missões urgentes do ciclo.", sender: "Equipe", time: "09:15", isMe: false }
    ]
  });
  
  const [broadcastMessages, setBroadcastMessages] = useState<any[]>([]);
  const [showDiagnostic, setShowDiagnostic] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [diagnosticData, setDiagnosticData] = useState<any>(null);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const userDocRef = useMemoFirebase(() => {
    if (!db || !user) return null;
    return doc(db, "userProfiles", user.uid);
  }, [db, user]);

  const { data: profile } = useDoc(userDocRef);

  // Monitorar comunicados da Administração
  useEffect(() => {
    if (!db || !user || !profile) return;

    const q = query(collection(db, "globalMessages"), orderBy("createdAt", "asc"));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const messages = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      const filtered = messages.filter((m: any) => {
        if (m.targetType === "all") return true;
        if (m.targetType === "role" && m.targetValue === "Leader") return true;
        if (m.targetType === "team" && m.targetValue === profile.team) return true;
        if (m.targetType === "user" && m.targetValue === user.uid) return true;
        return false;
      });
      setBroadcastMessages(filtered);
    });

    return () => unsubscribe();
  }, [db, user, profile]);

  const missionsQuery = useMemoFirebase(() => {
    if (!user) return null;
    return query(collection(db, "missions"), orderBy("createdAt", "desc"), limit(4));
  }, [db, user]);

  const { data: missions, isLoading } = useCollection(missionsQuery);

  const [coins, setCoins] = useState(1250);

  const handleOpenSubmit = (mission: any) => {
    setSelectedMission(mission);
    setProofDescription("");
    setAttachedFiles([]);
    setIsSubmitDialogOpen(true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setAttachedFiles(Array.from(e.target.files));
      toast({
        title: "Arquivo Anexado",
        description: `${e.target.files.length} arquivo(s) prontos para upload.`,
      });
    }
  };

  const handleConfirmSubmission = () => {
    if (!selectedMission) return;
    if (!proofDescription.trim()) {
      toast({ variant: "destructive", title: "Descrição Obrigatória", description: "Por favor, detalhe como a missão foi concluída." });
      return;
    }
    if (attachedFiles.length === 0) {
      toast({ variant: "destructive", title: "Evidência Ausente", description: "É necessário anexar pelo menos um arquivo ou foto como prova." });
      return;
    }

    setIsSubmitting(true);

    setTimeout(() => {
      updateDocumentNonBlocking(doc(db, "missions", selectedMission.id), {
        status: "Concluída",
        deliveredAt: new Date().toISOString(),
        proofDescription: proofDescription,
        updatedAt: new Date().toISOString()
      });

      toast({
        title: "Missão Sincronizada! ☁️",
        description: `As evidências de "${selectedMission.title}" foram enviadas para avaliação.`,
      });
      
      setCoins(prev => prev + (selectedMission.reward || 0));
      setIsSubmitDialogOpen(false);
      setSelectedMission(null);
      setProofDescription("");
      setAttachedFiles([]);
      setIsSubmitting(false);
    }, 1500);
  };

  const handleSendChat = () => {
    if (!chatMsg.trim()) return;

    const newMessage = {
      id: Date.now().toString(),
      text: chatMsg,
      sender: "Você",
      time: format(new Date(), "HH:mm"),
      isMe: true
    };

    setSessionMessages(prev => ({
      ...prev,
      [chatTarget]: [...prev[chatTarget], newMessage]
    }));

    toast({
      title: "Mensagem enviada",
      description: `Sua mensagem foi transmitida para ${chatTarget.toLowerCase()}.`,
    });
    setChatMsg("");
  };

  const handleGenerateDiagnostic = () => {
    setIsGenerating(true);
    setShowDiagnostic(false);

    setTimeout(() => {
      setDiagnosticData({
        ciclo: "Em andamento",
        pontoForte: "Entregas no prazo",
        pontoMelhoria: "Constância diária",
        emRisco: "0",
        acao: "Priorize as missões com prazo mais próximo hoje"
      });
      setIsGenerating(false);
      setShowDiagnostic(true);
      toast({
        title: "Relatório Sincronizado",
        description: "Seu diagnóstico de performance foi gerado com base no ciclo atual.",
      });
    }, 2000);
  };

  const rankingData = useMemo(() => {
    const list = [
      { id: "1", name: user?.displayName || "Você", team: profile?.team || "Equipe da Comunicação", level: 12, missionsDone: 42 },
      { id: "2", name: "Ricardo Silva", team: "Equipe da Comunicação", level: 10, missionsDone: 38 },
      { id: "3", name: "Juliana Mendes", team: "Equipe do Externo", level: 11, missionsDone: 35 },
      { id: "4", name: "Marcos Vinícius", team: "Equipe da Comunicação", level: 8, missionsDone: 22 },
      { id: "5", name: "Ana Paula", team: "Equipe do Externo", level: 14, missionsDone: 51 },
    ];

    let filtered = [...list];
    if (rankingTeam !== "Todos") {
      filtered = list.filter(item => item.team === rankingTeam);
    }
    return filtered.sort((a, b) => b.missionsDone - a.missionsDone);
  }, [user, profile, rankingTeam]);

  const tabTitle = useMemo(() => {
    if (currentTab === "missions") return "Minhas Missões";
    if (currentTab === "chat") return "Chat Operacional";
    if (currentTab === "ranking") return "Ranking Geral";
    if (currentTab === "operational") return "Status de Líder";
    return "";
  }, [currentTab]);

  if (!isMounted) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-8 animate-in slide-in-from-bottom-4 duration-700">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-white/5 pb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-headline text-white tracking-tight uppercase">
            {tabTitle.split(' ')[0]} <span className="text-primary">{tabTitle.split(' ').slice(1).join(' ')}</span>
          </h1>
          <p className="text-muted-foreground text-[10px] uppercase tracking-widest font-black opacity-60">
            Sincronização de Ativos em Tempo Real
          </p>
        </div>
        {profile?.team && (
          <Badge variant="secondary" className={`${profile.team === 'Equipe da Comunicação' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-accent/10 text-accent border-accent/20'} border h-10 px-6 rounded-xl font-black uppercase tracking-widest text-[10px] gap-2 shadow-lg`}>
            <Briefcase className="w-4 h-4" /> {profile.team}
          </Badge>
        )}
      </div>

      <Tabs value={currentTab} className="w-full">
        <TabsContent value="missions" className="space-y-8 m-0 outline-none">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4 max-w-3xl mx-auto">
            <h2 className="text-xl font-headline flex items-center gap-2 text-white uppercase tracking-tighter">
              <ClipboardList className="w-5 h-5 text-primary" /> Painel de Missões
            </h2>
            <div className="flex items-center gap-4 bg-white/5 px-6 py-2 rounded-full border border-primary/20 shadow-lg">
              <Zap className="w-4 h-4 text-primary fill-primary" />
              <span className="text-white font-black">₵ {coins}</span>
            </div>
          </div>

          {isLoading ? (
            <div className="flex justify-center p-20"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>
          ) : (
            <div className="flex flex-col gap-4 max-w-2xl mx-auto">
              {missions?.map((mission) => (
                <Card key={mission.id} className="bg-card border-none hover:ring-1 hover:ring-primary/30 transition-all overflow-hidden group border-l-4 border-primary shadow-xl">
                  <CardHeader className="py-4 px-5">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="bg-primary/20 text-primary-foreground font-mono text-[8px] px-1.5 h-4 border border-primary/20 uppercase tracking-tighter">ID: {mission.id.slice(0,8)}</Badge>
                          <span className="text-[9px] text-muted-foreground font-black uppercase flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-primary" /> {format(new Date(mission.createdAt), "dd/MM HH:mm", { locale: ptBR })}
                          </span>
                        </div>
                        <CardTitle className="text-base font-headline text-white tracking-tight group-hover:text-primary transition-colors">{mission.title}</CardTitle>
                      </div>
                      <div className="flex items-center gap-1.5 text-primary font-black text-sm">
                        <Zap className="w-3.5 h-3.5 fill-primary" /> ₵ {mission.reward}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 pb-4 px-5">
                    <p className="text-xs text-muted-foreground leading-relaxed line-clamp-2 opacity-80">{mission.description}</p>
                    
                    <div className="flex items-center justify-between gap-4 p-3 bg-white/5 rounded-xl border border-white/5">
                      <div className="flex gap-4 items-center">
                        <CountdownTimer createdAt={mission.createdAt} urgency={mission.urgency} status={mission.status} />
                        <Badge variant="outline" className={`font-black text-[8px] px-2 h-4 ${mission.urgency?.includes("1h") ? "border-red-500/50 text-red-500" : "border-primary/50 text-primary"}`}>
                          {mission.urgency}
                        </Badge>
                      </div>

                      {mission.status !== "Concluída" && mission.status !== "Finalizada" ? (
                        <Button 
                          onClick={() => handleOpenSubmit(mission)}
                          className="bg-primary text-primary-foreground font-black px-4 h-8 rounded-lg text-[9px] uppercase tracking-widest border-b-2 border-black/20 hover:scale-105 transition-transform"
                        >
                          ENTREGAR
                        </Button>
                      ) : (
                        <Badge className="bg-green-500/10 text-green-500 border-none text-[8px] font-black uppercase tracking-widest px-3">SINCRONIZADA</Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="chat" className="space-y-6 m-0 outline-none">
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <h2 className="text-xl font-headline flex items-center gap-2 text-white uppercase tracking-tighter">
                <MessageSquare className="w-5 h-5 text-primary" /> Transmissão Operacional
              </h2>
              <div className="flex gap-2 bg-white/5 p-1 rounded-xl border border-white/5 w-full md:w-auto">
                <Button 
                  variant={chatTarget === "Coordenador" ? "default" : "ghost"}
                  onClick={() => setChatTarget("Coordenador")}
                  className={`flex-1 md:flex-none h-8 text-[9px] font-black uppercase tracking-widest px-4 rounded-lg ${chatTarget === "Coordenador" ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'text-muted-foreground'}`}
                >
                  Coordenador
                </Button>
                <Button 
                  variant={chatTarget === "Equipe" ? "default" : "ghost"}
                  onClick={() => setChatTarget("Equipe")}
                  className={`flex-1 md:flex-none h-8 text-[9px] font-black uppercase tracking-widest px-4 rounded-lg ${chatTarget === "Equipe" ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'text-muted-foreground'}`}
                >
                  Equipe
                </Button>
              </div>
            </div>

            <Card className="bg-card border-none shadow-2xl overflow-hidden border-t-4 border-primary">
              <div className="p-6 h-[350px] md:h-[400px] flex flex-col gap-4 overflow-y-auto bg-[#05070A]/50 scroll-smooth">
                {/* Comunicados da Administração */}
                {broadcastMessages.map((m) => (
                  <div key={m.id} className="flex flex-col items-center my-4 animate-in zoom-in-95 duration-500">
                    <div className="bg-primary/10 border border-primary/30 rounded-2xl p-4 max-w-[90%] text-center shadow-lg shadow-primary/5">
                      <div className="flex items-center justify-center gap-2 text-primary font-black text-[9px] uppercase tracking-[0.2em] mb-2">
                        <ShieldAlert className="w-3.5 h-3.5" /> Transmissão Oficial
                      </div>
                      <h4 className="text-white font-headline text-sm mb-1 uppercase">{m.title}</h4>
                      <p className="text-xs text-muted-foreground leading-relaxed italic">"{m.content}"</p>
                      <span className="text-[8px] text-muted-foreground/50 mt-3 block font-black">{m.senderName} • {format(new Date(m.createdAt), "HH:mm", { locale: ptBR })}</span>
                    </div>
                  </div>
                ))}

                {/* Mensagens de Chat */}
                {sessionMessages[chatTarget].map((m) => (
                  <div key={m.id} className={`flex items-start gap-3 ${m.isMe ? 'flex-row-reverse' : ''} animate-in fade-in slide-in-from-bottom-1`}>
                    <Avatar className="h-8 w-8 ring-1 ring-white/5">
                      <AvatarFallback className={`${m.isMe ? 'bg-accent/20 text-accent' : 'bg-primary/20 text-primary'} font-black text-[10px]`}>
                        {m.sender[0]}
                      </AvatarFallback>
                    </Avatar>
                    <div className={`${m.isMe ? 'bg-accent/10 border-accent/20 rounded-tr-none' : 'bg-primary/10 border-primary/20 rounded-tl-none'} p-3.5 rounded-2xl max-w-[85%] border shadow-sm`}>
                      <p className="text-sm text-white leading-relaxed">{m.text}</p>
                      <span className="text-[8px] text-muted-foreground mt-2 block text-right font-black uppercase">{m.sender} • {m.time}</span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="p-4 border-t border-white/5 bg-white/5">
                <div className="flex gap-3">
                  <Textarea 
                    placeholder={`Enviar mensagem para ${chatTarget.toLowerCase()}...`}
                    className="bg-background border-white/10 min-h-[60px] text-xs focus:ring-primary rounded-xl p-4"
                    value={chatMsg}
                    onChange={(e) => setChatMsg(e.target.value)}
                  />
                  <Button onClick={handleSendChat} className="bg-primary text-primary-foreground h-auto aspect-square p-0 w-14 rounded-xl shadow-xl border-b-2 border-black/20 hover:scale-105 transition-transform">
                    <Send className="w-5 h-5" />
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="ranking" className="space-y-8 m-0 outline-none">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 max-w-5xl mx-auto">
            <h2 className="text-xl font-headline flex items-center gap-2 text-white uppercase tracking-tighter">
              <Trophy className="w-5 h-5 text-primary" /> Classificação Operacional
            </h2>
            <div className="flex gap-2 bg-white/5 p-1 rounded-xl border border-white/5 overflow-x-auto w-full md:auto">
              {["Todos", ...TEAMS].map((team) => (
                <Button 
                  key={team} 
                  variant={rankingTeam === team ? "default" : "ghost"}
                  onClick={() => setRankingTeam(team)}
                  className={`h-8 text-[9px] font-black uppercase tracking-widest px-4 rounded-lg flex-shrink-0 ${rankingTeam === team ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20' : 'text-muted-foreground'}`}
                >
                  {team}
                </Button>
              ))}
            </div>
          </div>

          <Card className="bg-card border-none overflow-hidden border-t-4 border-primary max-w-5xl mx-auto shadow-2xl">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-white/5">
                  <TableRow className="border-white/5">
                    <TableHead className="w-20 px-6 py-4 text-[10px] font-black uppercase tracking-widest">Rank</TableHead>
                    <TableHead className="text-[10px] font-black uppercase tracking-widest">Operador</TableHead>
                    <TableHead className="text-[10px] font-black uppercase tracking-widest">Unidade</TableHead>
                    <TableHead className="text-right px-6 py-4 text-[10px] font-black uppercase tracking-widest">Métricas</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rankingData.map((item, idx) => (
                    <TableRow key={item.id} className={`border-white/5 ${item.name.includes("Você") ? "bg-primary/5 shadow-inner" : "hover:bg-white/5 transition-colors"}`}>
                      <TableCell className="font-black text-lg px-6">
                        <div className="flex items-center gap-2">
                          <span className={idx === 0 ? "text-primary" : "text-muted-foreground opacity-50"}>#{idx + 1}</span>
                          {idx === 0 && <Crown className="w-4 h-4 text-primary animate-bounce" />}
                        </div>
                      </TableCell>
                      <TableCell className="text-white font-bold text-sm">{item.name}</TableCell>
                      <TableCell>
                        <Badge variant="secondary" className={`${item.team === 'Equipe da Comunicação' ? 'bg-primary/10 text-primary border-primary/20' : 'bg-accent/10 text-accent border-accent/20'} border uppercase text-[8px] font-black tracking-widest`}>
                          {item.team}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right px-6 text-primary font-black text-sm">
                        {item.missionsDone} <span className="text-[8px] text-muted-foreground uppercase opacity-50 ml-1">Missões</span>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="operational" className="space-y-8 m-0 outline-none">
          <div className="max-w-3xl mx-auto space-y-8">
            <h2 className="text-xl font-headline flex items-center gap-2 text-white uppercase tracking-tighter">
              <ShieldCheck className="w-5 h-5 text-primary" /> Diagnóstico de Status
            </h2>
            
            <Card className="bg-card border-none border-l-4 border-primary shadow-2xl overflow-hidden rounded-2xl">
              <CardContent className="p-6 md:p-10 relative">
                <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-3xl -mr-16 -mt-16" />
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-8 relative z-10">
                  <div className="space-y-6">
                    <div className="flex items-center gap-3">
                      <h3 className="text-2xl font-headline text-white uppercase tracking-tighter">Status Operacional</h3>
                      <Badge className="bg-green-500/10 text-green-500 border border-green-500/20 uppercase text-[9px] font-black px-3 py-1">Ativo e Sincronizado</Badge>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-10">
                      <div className="space-y-1">
                        <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest opacity-60">Performance Ciclo</p>
                        <p className="text-2xl font-black text-white italic">0%</p>
                      </div>
                      <div className="space-y-1">
                        <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest opacity-60">Patente Atual</p>
                        <p className="text-2xl font-black text-primary italic">LVL 12</p>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white/5 p-8 rounded-3xl border border-white/5 flex flex-col items-center justify-center min-w-[180px] shadow-inner">
                    <Zap className="w-10 h-10 text-primary fill-primary mb-3 shadow-primary/20 drop-shadow-xl" />
                    <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest opacity-60 mb-1">Saldo de Ativos</p>
                    <p className="text-3xl font-black text-white italic">₵ {coins}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-center">
              <Button 
                onClick={handleGenerateDiagnostic}
                disabled={isGenerating}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-black h-16 px-12 rounded-2xl shadow-2xl shadow-primary/30 transition-all active:scale-95 gap-3 uppercase tracking-widest text-xs border-b-4 border-black/20"
              >
                {isGenerating ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Activity className="w-5 h-5" />
                )}
                {isGenerating ? "PROCESSANDO DADOS..." : "GERAR DIAGNÓSTICO CLOUD"}
              </Button>
            </div>

            {showDiagnostic && diagnosticData && (
              <Card className="bg-white/5 border border-white/10 shadow-2xl animate-in slide-in-from-top-4 duration-500 rounded-3xl overflow-hidden">
                <CardHeader className="bg-white/5 border-b border-white/5">
                  <CardTitle className="text-lg font-headline flex items-center gap-2 uppercase tracking-tighter text-white">
                    <Target className="w-5 h-5 text-primary" /> Relatório de Performance Técnica
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-8 p-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-1 p-4 rounded-2xl bg-white/5 border border-white/5">
                      <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest opacity-60">Status do Ciclo</p>
                      <p className="text-sm font-bold text-white uppercase">{diagnosticData.ciclo}</p>
                    </div>
                    <div className="space-y-1 p-4 rounded-2xl bg-white/5 border border-white/5">
                      <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest opacity-60">Operações em Risco</p>
                      <p className="text-sm font-bold text-red-500 uppercase">{diagnosticData.emRisco} DETECTADAS</p>
                    </div>
                    <div className="space-y-1 p-4 rounded-2xl bg-white/5 border border-white/5">
                      <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest opacity-60">Vantagem Tática</p>
                      <p className="text-sm font-bold text-green-400 uppercase">{diagnosticData.pontoForte}</p>
                    </div>
                    <div className="space-y-1 p-4 rounded-2xl bg-white/5 border border-white/5">
                      <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest opacity-60">Gargalo Detectado</p>
                      <p className="text-sm font-bold text-orange-400 uppercase">{diagnosticData.pontoMelhoria}</p>
                    </div>
                  </div>
                  
                  <div className="pt-6 border-t border-white/5">
                    <p className="text-[9px] font-black uppercase text-muted-foreground tracking-widest mb-3 opacity-60">Plano de Ação Recomendado</p>
                    <div className="bg-primary/10 border border-primary/20 p-6 rounded-2xl shadow-inner">
                      <p className="text-sm text-white italic font-medium leading-relaxed">"{diagnosticData.acao}"</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={isSubmitDialogOpen} onOpenChange={setIsSubmitDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white sm:max-w-[500px] p-0 overflow-hidden rounded-3xl shadow-2xl">
          <div className="p-6 bg-white/5 border-b border-white/5">
            <DialogHeader>
              <DialogTitle className="text-xl font-headline flex items-center gap-3 uppercase tracking-tighter">
                <UploadCloud className="w-6 h-6 text-primary" /> Sincronizar Evidências
              </DialogTitle>
              <DialogDescription className="text-muted-foreground text-[10px] uppercase font-black tracking-widest mt-2 opacity-60">
                Operação Cloud: <span className="text-white opacity-100">{selectedMission?.title}</span>
              </DialogDescription>
            </DialogHeader>
          </div>
          
          <div className="p-6 space-y-6">
            <div className="space-y-3">
              <Label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground ml-1 opacity-60">Anexos Técnicos (OBRIGATÓRIO)</Label>
              <div className="flex gap-3">
                <label className="flex-1 flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-dashed border-primary/20 bg-primary/5 hover:bg-primary/10 transition-all cursor-pointer text-center group">
                  <Camera className="w-6 h-6 text-primary group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] font-black uppercase tracking-widest">Câmera Real</span>
                  <input type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFileChange} />
                </label>
                <label className="flex-1 flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-dashed border-white/5 bg-white/5 hover:bg-white/10 transition-all cursor-pointer text-center group">
                  <FileUp className="w-6 h-6 text-muted-foreground group-hover:scale-110 transition-transform" />
                  <span className="text-[9px] font-black uppercase tracking-widest">Upload Local</span>
                  <input type="file" multiple className="hidden" onChange={handleFileChange} />
                </label>
              </div>
              {attachedFiles.length > 0 && (
                <p className="text-[9px] text-green-500 font-black uppercase flex items-center gap-2 ml-1 animate-in fade-in">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {attachedFiles.length} ARQUIVO(S) VINCULADO(S) AO PROTOCOLO.
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-[9px] font-black uppercase tracking-[0.2em] text-muted-foreground ml-1 opacity-60">Relatório de Conclusão</Label>
              <Textarea 
                placeholder="Detalhe os resultados técnicos da operação..." 
                className="bg-secondary/50 border-white/5 min-h-[120px] text-xs focus:ring-primary rounded-2xl p-4 shadow-inner"
                value={proofDescription}
                onChange={(e) => setProofDescription(e.target.value)}
              />
            </div>
          </div>

          <div className="p-6 bg-white/5 border-t border-white/5">
            <DialogFooter className="gap-3">
              <Button variant="ghost" onClick={() => setIsSubmitDialogOpen(false)} className="rounded-xl h-12 uppercase text-[10px] font-black tracking-widest">Cancelar</Button>
              <Button onClick={handleConfirmSubmission} disabled={isSubmitting} className="flex-1 bg-primary text-primary-foreground font-black px-8 rounded-xl h-12 gap-3 shadow-xl shadow-primary/20 uppercase tracking-widest text-[10px]">
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Send className="w-4 h-4" /> TRANSMITIR E ENCERRAR</>}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function LeaderDashboard() {
  return (
    <Suspense fallback={<div className="p-6 text-white animate-pulse">Sincronizando Protocolos de Líder...</div>}>
      <LeaderDashboardContent />
    </Suspense>
  );
}
