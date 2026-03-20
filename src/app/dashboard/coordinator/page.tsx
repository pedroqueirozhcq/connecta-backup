
"use client";

import { Suspense, useState, useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardFooter, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Users, Activity, Clock, Star, Inbox, Send, Briefcase, MessageSquare, Check, ClipboardList, Loader2, TrendingUp, ShieldAlert, AlertTriangle, Trophy, Zap, Eye, ExternalLink, Camera, FileUp, UploadCloud, Calendar, Mail, Crown, Medal, Award, Search, CheckCircle } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { differenceInMinutes, isAfter, format, addMinutes } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useUser, useFirestore, useFirebase, useCollection, useMemoFirebase, useDoc, updateDocumentNonBlocking } from "@/firebase";
import { collection, query, where, doc, orderBy, limit, getDocs, getDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, YAxis, Tooltip } from "recharts";
import { chatService, Message } from "@/services/chatService";
import { analyticsService, AnalyticsStats } from "@/services/analyticsService";
import { diagnosisService, OperationalDiagnosis } from "@/services/diagnosisService";
import { missionsService } from "@/services/missions.service";

function StatusBadge({ a }: { a: any }) {
  const status = String(a.status || "").toLowerCase();
  const totalMinutes = parseInt(a.urgency) || 180;
  const deadline = addMinutes(new Date(a.createdAt), totalMinutes);
  const isConcluded = ["concluída", "avaliada", "revisão admin", "finalizada"].includes(status);
  const isExpired = !isConcluded && isAfter(new Date(), deadline);

  if (status === "concluída" || status === "finalizada") 
    return <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 text-[8px] font-black uppercase">CONCLUÍDA</Badge>;
  if (status === "avaliada") 
    return <Badge className="bg-purple-500/10 text-purple-500 border-purple-500/20 text-[8px] font-black uppercase">AVALIADA</Badge>;
  if (status === "revisão admin") 
    return <Badge className="bg-blue-500/10 text-blue-500 border-blue-500/20 text-[8px] font-black uppercase">REVISÃO ADMIN</Badge>;
  if (isExpired) 
    return <Badge className="bg-red-500/10 text-red-500 border-red-500/20 text-[8px] font-black uppercase">EXPIRADA</Badge>;
  
  return <Badge className="bg-orange-500/10 text-orange-500 border-orange-500/20 text-[8px] font-black uppercase">EM ANDAMENTO</Badge>;
}

function MissionTimer({ createdAt, urgency, status }: { createdAt: string; urgency: string; status: string }) {
  const [timeLeft, setTimeLeft] = useState<string>("");
  const isConcluded = ["concluída", "avaliada", "revisão admin", "finalizada"].includes(String(status || "").toLowerCase());

  useEffect(() => {
    if (isConcluded) return;
    const updateTimer = () => {
      const totalMinutes = parseInt(urgency) || 180;
      const deadline = addMinutes(new Date(createdAt), totalMinutes);
      const now = new Date();
      if (isAfter(now, deadline)) { setTimeLeft("ATRASADA"); return; }
      const diff = differenceInMinutes(deadline, now);
      setTimeLeft(`${Math.floor(diff / 60)}h ${diff % 60}m restantes`);
    };
    updateTimer();
    const interval = setInterval(updateTimer, 60000);
    return () => clearInterval(interval);
  }, [createdAt, urgency, status, isConcluded]);

  if (isConcluded) return <span className="text-emerald-500 font-black uppercase text-[9px]">FINALIZADA</span>;
  return (<div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-muted-foreground mt-1"><Clock className="w-3.5 h-3.5 text-orange-400" /> Prazo: <span className={timeLeft === "ATRASADA" ? "text-red-500" : "text-accent ml-1"}>{timeLeft}</span></div>);
}

function StarRating({ rating, onRate }: { rating: number, onRate: (n: number) => void }) {
  return (<div className="flex gap-1.5">{[1, 2, 3, 4, 5].map((n) => (<button key={n} onClick={() => onRate(n)} className="transition-all hover:scale-125 focus:outline-none"><Star className={`w-4 w-4 ${n <= rating ? "text-accent fill-accent" : "text-muted-foreground opacity-30"}`} /></button>))}</div>);
}

function CoordinatorDashboardContent() {
  const [mounted, setMounted] = useState(false);
  const db = useFirestore();
  const { storage } = useFirebase();
  const { user, isUserLoading } = useUser();
  const searchParams = useSearchParams();
  const currentTab = searchParams.get("tab") || "bi";
  
  const [receivedAssignments, setReceivedAssignments] = useState<any[]>([]);
  const [evaluations, setEvaluations] = useState<any[]>([]);
  const [isLoadingMissions, setIsLoadingMissions] = useState(true);
  
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatMsg, setChatMsg] = useState("");
  const [selectedChatTarget, setSelectedChatTarget] = useState<any>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [localRatings, setLocalRatings] = useState<Record<string, number>>({});
  const [stats, setStats] = useState<AnalyticsStats | null>(null);
  const [diagnosis, setDiagnosis] = useState<OperationalDiagnosis | null>(null);

  const [isSubmitDialogOpen, setIsSubmitDialogOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
  const [coordFeedback, setCoordFeedback] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => { setMounted(true); }, []);

  const userDocRef = useMemoFirebase(() => (!db || !user) ? null : doc(db, "userProfiles", user.uid), [db, user]);
  const { data: profile, isLoading: isProfileLoading } = useDoc(userDocRef);

  useEffect(() => {
    if (db && profile?.team) {
      analyticsService.getMissionStats(db, profile.team).then(res => {
        setStats(res);
        setDiagnosis(diagnosisService.getDiagnosis(res));
      });
    }
  }, [db, profile?.team]);

  const teamMembersQuery = useMemoFirebase(() => {
    if (!db || !user || !profile?.team) return null;
    return query(collection(db, "userProfiles"), where("team", "==", profile.team));
  }, [db, user, profile?.team]);
  
  const { data: allUsers } = useCollection(teamMembersQuery);

  const teamMembers = useMemo(() => {
    if (!allUsers) return [];
    return [...allUsers].sort((a, b) => (a.fullName || "").localeCompare(b.fullName || ""));
  }, [allUsers]);

  useEffect(() => {
    const profileLoaded = !isProfileLoading && !!profile;
    if (db && user && profileLoaded && profile?.team) {
      const unsubMine = missionsService.subscribeUserAssignments(db, user.uid, (data) => {
        setReceivedAssignments(data);
      });
      const unsubTeam = missionsService.subscribeTeamAssignmentsForEvaluation(db, profile.team, (data) => {
        setEvaluations(data);
        setIsLoadingMissions(false);
      });
      return () => { unsubMine(); unsubTeam(); };
    }
  }, [db, user, profile, isProfileLoading]);

  // CHAT LISTENER
  useEffect(() => {
    if (db && activeChatId) return chatService.listenToMessages(db, activeChatId, setMessages);
  }, [db, activeChatId]);

  const handleOpenChat = async (target: any) => {
    setSelectedChatTarget(target);
    const chatId = await chatService.getOrCreateChat(db, user!.uid, target.id);
    setActiveChatId(chatId);
  };

  /**
   * RECURSO RESTAURADO: Envio de Mensagem Normal (Isolado)
   */
  const handleSendMessage = async () => {
    if (!chatMsg.trim() || !activeChatId || !user || !profile) return;
    
    setIsSendingChat(true);
    try {
      await chatService.sendMessage(
        db, 
        activeChatId, 
        user.uid, 
        profile.fullName || "COORDENADOR", 
        chatMsg, 
        'text'
      );
      setChatMsg("");
    } catch (e) { 
      console.error("[CHAT UI ERROR]", e);
      toast({ variant: "destructive", title: "Erro ao enviar mensagem" }); 
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleConfirmSubmission = async () => {
    if (!selectedAssignment || !user || !profile || !storage) return;
    if (!coordFeedback.trim() || attachedFiles.length === 0) return toast({ variant: "destructive", title: "Campos Obrigatórios" });
    setIsSubmitting(true);
    try {
      const file = attachedFiles[0];
      const storageRef = ref(storage, `missions/${selectedAssignment.missionId}/coordinator/${Date.now()}_${file.name}`);
      const uploadResult = await uploadBytes(storageRef, file);
      const downloadUrl = await getDownloadURL(uploadResult.ref);
      const timestamp = new Date().toISOString();
      await updateDocumentNonBlocking(doc(db, "missionAssignments", selectedAssignment.id), {
        status: "Revisão Admin",
        reportText: coordFeedback,
        attachmentUrl: downloadUrl,
        attachmentName: file.name,
        submittedAt: timestamp,
        updatedAt: timestamp
      });
      toast({ title: "Protocolo Individual Transmitido!" });
      setIsSubmitDialogOpen(false);
    } catch (e) { toast({ variant: "destructive", title: "Falha na Transmissão" }); }
    finally { setIsSubmitting(false); }
  };

  if (!mounted || (isUserLoading && !user)) return null;

  return (
    <div className="w-full space-y-6 animate-in fade-in duration-500 h-full flex flex-col min-h-0 text-foreground">
      <div className="border-b border-white/5 pb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <div><h1 className="text-2xl font-headline text-white tracking-tight uppercase">COORDENAÇÃO OPERACIONAL</h1><p className="text-muted-foreground text-[10px] uppercase tracking-widest font-black opacity-60">UNIDADE: {profile?.team?.toUpperCase() || "NÃO ATRIBUÍDA"}</p></div>
        {profile?.team && <Badge variant="secondary" className="bg-accent/10 text-accent border border-accent/20 h-9 px-5 rounded-lg font-black uppercase text-[11px] shadow-sm"><Briefcase className="w-4 h-4 mr-2" /> {profile.team}</Badge>}
      </div>

      <Tabs value={currentTab} className="w-full flex-1 flex flex-col min-h-0">
        <TabsList className="hidden"><TabsTrigger value="bi">BI</TabsTrigger><TabsTrigger value="team">Equipe</TabsTrigger><TabsTrigger value="missions">Missões</TabsTrigger><TabsTrigger value="chat">Chat</TabsTrigger></TabsList>

        <TabsContent value="bi" className="space-y-6 flex-1 overflow-y-auto pr-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <MetricCard title="Efetivo Local" value={teamMembers?.length || 0} color="text-primary" icon={Users} description="Operadores" />
            <MetricCard title="Minhas Missões" value={receivedAssignments.length} color="text-accent" icon={Activity} description="Total Recebido" />
            <MetricCard title="Equipe Concluídas" value={stats?.completed || 0} color="text-emerald-500" icon={Check} description="Total Geral" />
            <MetricCard title="Saldo Ativos" value={`₵ ${profile?.coins || 0}`} color="text-orange-500" icon={Zap} description="Moedas" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2 bg-card border-none shadow-xl overflow-hidden">
              <CardHeader className="bg-white/5 pb-6"><CardTitle className="text-xl font-headline text-white uppercase tracking-tighter">FLUXO DE PERFORMANCE</CardTitle></CardHeader>
              <CardContent className="h-[350px] p-6">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={[{name: 'Base', val: 0}, {name: 'Real', val: stats?.completed || 0}]}>
                    <defs><linearGradient id="colorPerf" x1="0" x1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.3}/><stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0}/></linearGradient></defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false}/><XAxis dataKey="name" stroke="#888" fontSize={10}/><YAxis stroke="#888" fontSize={10}/><Tooltip contentStyle={{backgroundColor: '#111', border: 'none', borderRadius: '12px'}}/><Area type="monotone" dataKey="val" stroke="hsl(var(--accent))" fillOpacity={1} fill="url(#colorPerf)"/></AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card className={`bg-card border-none shadow-xl overflow-hidden border-t-4 ${diagnosis?.riskLevel === 'high' ? 'border-red-500' : 'border-green-500'}`}>
              <CardHeader className="bg-white/5"><CardTitle className="text-sm font-headline text-white uppercase">Saúde Operacional</CardTitle></CardHeader>
              <CardContent className="p-6 space-y-6"><div><p className="text-[9px] font-black text-muted-foreground uppercase mb-1">Status</p><p className="text-sm font-bold text-white uppercase">{diagnosis?.status || "ANALISANDO..."}</p></div><div className="bg-white/5 p-4 rounded-xl border border-white/5"><p className="text-[9px] font-black text-muted-foreground uppercase mb-2">Recomendação</p><p className="text-xs text-white italic leading-relaxed">"{diagnosis?.recommendation}"</p></div></CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="missions" className="space-y-10 flex-1 overflow-y-auto pr-2">
          <div className="space-y-6">
            <h2 className="text-xl font-headline text-white uppercase flex items-center gap-3"><ClipboardList className="w-6 h-6 text-primary" /> Minhas Missões</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {receivedAssignments.map(a => (
                <Card key={a.id} className="bg-card border-none border-l-4 border-primary shadow-xl hover:bg-white/5 flex flex-col">
                  <CardContent className="p-5 space-y-4 flex-1 text-white">
                    <div className="flex justify-between items-start"><h3 className="text-sm font-bold text-white uppercase truncate">{a.missionTitle}</h3><StatusBadge a={a} /></div>
                    <p className="text-xs text-muted-foreground line-clamp-2 italic">"{a.missionDescription}"</p>
                    <div className="pt-3 border-t border-white/5 flex items-center justify-between"><MissionTimer createdAt={a.createdAt} urgency={a.urgency} status={a.status} /><div className="text-primary font-black text-xs">₵ {a.reward}</div></div>
                  </CardContent>
                  <CardFooter className="px-5 pb-5 pt-0">
                    {["em andamento", "pendente"].includes(String(a.status || "").toLowerCase()) ? (
                      <Button onClick={() => { setSelectedAssignment(a); setIsSubmitDialogOpen(true); }} className="w-full bg-primary text-white font-black text-[10px] uppercase h-9 rounded-xl">Enviar Devolutiva</Button>
                    ) : (
                      <Button disabled className="w-full bg-white/5 text-muted-foreground font-black text-[10px] uppercase h-9 rounded-xl">Sincronizado</Button>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>
          </div>

          <div className="space-y-6 pt-10 border-t border-white/5">
            <h2 className="text-xl font-headline text-white uppercase flex items-center gap-3"><Inbox className="w-6 h-6 text-accent" /> Avaliações Pendentes (Equipe)</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {evaluations.map(a => (
                <Card key={a.id} className="bg-card border-none border-l-4 border-accent shadow-xl">
                  <CardContent className="p-5 space-y-4 text-white">
                    <div className="flex justify-between items-start"><h3 className="text-sm font-bold text-white uppercase truncate flex-1 mr-2">{a.missionTitle}</h3><Badge className="bg-accent/10 text-accent border-none text-[8px] uppercase font-black">{a.recipientName}</Badge></div>
                    <div className="flex justify-between items-center"><span className="text-[9px] text-muted-foreground font-black uppercase">{format(new Date(a.createdAt), "dd/MM HH:mm")}</span><StatusBadge a={a} /></div>
                    {a.attachmentUrl && (<Button size="sm" variant="ghost" className="h-8 w-full text-[9px] font-black uppercase text-accent border border-accent/10 rounded-lg" onClick={() => window.open(a.attachmentUrl, '_blank')}><ExternalLink className="w-3.5 h-3.5 mr-2" /> Ver Evidência</Button>)}
                    <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                      <StarRating rating={localRatings[a.id] || a.rating || 0} onRate={(n) => setLocalRatings(prev => ({...prev, [a.id]: n}))} />
                      {["concluída", "revisão admin", "submitted"].includes(String(a.status || "").toLowerCase()) ? (
                        <Button onClick={() => { if(!localRatings[a.id]) return toast({title:"Atribua uma nota primeiro."}); updateDocumentNonBlocking(doc(db,"missionAssignments",a.id), {status:"Avaliada", rating:localRatings[a.id], reviewedAt:new Date().toISOString()}); toast({title:"Atribuição Avaliada"}); }} className="bg-accent text-white h-8 px-4 rounded-lg uppercase text-[9px] font-black">Validar</Button>
                      ) : (
                        <span className="text-[8px] text-muted-foreground font-black uppercase">Aguardando</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="chat" className="flex-1 flex flex-col min-h-0">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 h-full">
            <Card className="lg:col-span-1 bg-card border-none shadow-xl rounded-2xl flex flex-col overflow-hidden">
              <div className="p-4 border-b border-white/5 bg-white/5 flex items-center gap-2"><MessageSquare className="w-4 h-4 text-primary" /><h3 className="text-xs font-black uppercase tracking-widest opacity-60">Operadores</h3></div>
              <div className="flex-1 overflow-y-auto p-2 space-y-1">
                {teamMembers?.filter(u => u.id !== user?.uid).map(u => (
                  <button key={u.id} onClick={() => handleOpenChat(u)} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all ${selectedChatTarget?.id === u.id ? 'bg-primary text-white shadow-lg' : 'hover:bg-white/5 text-muted-foreground'}`}>
                    <Avatar className="h-8 w-8 border-2 border-white/10"><AvatarFallback className="text-[10px] font-black">{u.fullName[0]}</AvatarFallback></Avatar>
                    <div className="text-left"><p className="text-[11px] font-black uppercase leading-none">{u.fullName}</p><p className="text-[8px] opacity-60 font-bold uppercase mt-1">{u.profileType}</p></div>
                  </button>
                ))}
              </div>
            </Card>
            <Card className="lg:col-span-3 bg-card border-none shadow-xl rounded-2xl flex flex-col overflow-hidden">
              {selectedChatTarget ? (<>
                <div className="p-4 border-b border-white/5 bg-white/5 flex justify-between items-center text-white"><div className="flex items-center gap-3"><Avatar className="h-8 w-8"><AvatarFallback>{selectedChatTarget.fullName[0]}</AvatarFallback></Avatar><div><p className="text-xs font-black uppercase">{selectedChatTarget.fullName}</p><p className="text-[8px] text-green-500 font-black uppercase tracking-widest">Sincronizado</p></div></div></div>
                <div ref={scrollAreaRef} className="flex-1 overflow-y-auto p-6 space-y-4 bg-black/20">
                  {messages.map((m, i) => (
                    <div key={i} className={`flex ${m.senderId === user?.uid ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[70%] p-4 rounded-2xl shadow-lg ${m.type === 'warning' ? 'bg-destructive/30 border border-destructive/50 text-white' : m.senderId === user?.uid ? 'bg-primary text-white' : 'bg-secondary/50 text-white'}`}>
                        {m.type === 'warning' && <p className="text-[8px] font-black uppercase text-destructive-foreground mb-2 flex items-center gap-1"><AlertTriangle className="w-2.5 h-2.5" /> ADVERTÊNCIA OFICIAL</p>}
                        <p className="text-sm font-medium leading-relaxed">{m.text}</p>
                        <p className="text-[8px] opacity-40 font-black text-right mt-2 uppercase">{m.createdAt ? format(m.createdAt.toDate(), "HH:mm") : '...'}</p>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="p-4 bg-white/5 border-t border-white/5">
                  <div className="flex gap-2 items-center">
                    <Input 
                      value={chatMsg} 
                      onChange={(e) => setChatMsg(e.target.value)} 
                      onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()} 
                      placeholder="Transmitir diretrizes..." 
                      className="flex-1 bg-secondary/50 border-none h-12 rounded-xl text-white" 
                    />
                    <Button onClick={handleSendMessage} disabled={isSendingChat} className="h-12 w-12 rounded-xl bg-primary shadow-lg p-0">
                      {isSendingChat ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                    </Button>
                  </div>
                </div>
              </>) : (<div className="flex-1 flex flex-col items-center justify-center text-muted-foreground opacity-20"><MessageSquare className="w-16 h-16 mb-4" /><p className="text-xs font-black uppercase tracking-widest">Selecione um operador</p></div>)}
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      <Dialog open={isSubmitDialogOpen} onOpenChange={setIsSubmitDialogOpen}>
        <DialogContent className="bg-card border-white/10 text-white rounded-3xl">
          <DialogHeader><DialogTitle className="text-xl font-headline flex items-center gap-3 uppercase tracking-tighter"><UploadCloud className="w-6 h-6 text-primary" /> Transmitir Protocolo</DialogTitle></DialogHeader>
          <div className="space-y-6 py-4">
            <div className="space-y-3"><Label className="text-[9px] font-black uppercase opacity-60">Evidência Visual</Label><div className="flex gap-3"><label className="flex-1 flex flex-col items-center gap-3 p-6 rounded-2xl border-2 border-dashed border-primary/20 bg-primary/5 cursor-pointer"><Camera className="w-6 h-6 text-primary" /><span className="text-[9px] font-black uppercase">Captura</span><input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files && setAttachedFiles(Array.from(e.target.files))} /></label></div></div>
            <div className="space-y-2"><Label className="text-[9px] font-black uppercase opacity-60">Relatório</Label><Textarea placeholder="Resultados individuais..." className="bg-secondary/50 border-white/5 min-h-[120px] rounded-2xl p-4 text-white" value={coordFeedback} onChange={(e) => setCoordFeedback(e.target.value)} /></div>
          </div>
          <DialogFooter><Button onClick={handleConfirmSubmission} disabled={isSubmitting} className="w-full bg-primary text-white font-black h-12 rounded-xl">{isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : "TRANSMITIR AGORA"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function MetricCard({ title, value, color, icon: Icon, description }: any) {
  return (
    <Card className="bg-card border-none shadow-xl border-b-4 border-primary/20 overflow-hidden group w-full flex-1">
      <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
        <CardTitle className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em]">{title}</CardTitle>
        <div className={`p-2.5 rounded-xl bg-white/5 ${color} group-hover:scale-110 transition-performance shadow-lg`}><Icon className="h-4 w-4" /></div>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-headline text-white tracking-tighter italic">{value}</div>
        <div className="flex items-center gap-2 mt-1"><span className="text-[9px] text-muted-foreground uppercase font-black tracking-widest opacity-60">{description}</span></div>
      </CardContent>
    </Card>
  );
}

export default function CoordinatorDashboard() {
  return (<Suspense fallback={<div className="p-12 flex justify-center text-white"><Loader2 className="w-10 h-10 animate-spin text-primary" /></div>}><CoordinatorDashboardContent /></Suspense>);
}
