
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, AlertCircle } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth, useFirestore } from "@/firebase";
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  setPersistence, 
  browserSessionPersistence 
} from "firebase/auth";
import { doc, getDoc, setDoc, collection, query, where, getDocs, deleteDoc } from "firebase/firestore";
import { toast } from "@/hooks/use-toast";

export default function LoginPage() {
  const router = useRouter();
  const auth = useAuth();
  const db = useFirestore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  /**
   * PROTOCOLO DE PROVISIONAMENTO CONNECTA 10.0 (Sincronização Agregada)
   */
  const setupUserPermissions = async (userId: string, userEmail: string) => {
    const emailLow = userEmail.toLowerCase().trim();
    const officialRef = doc(db, "userProfiles", userId);
    const now = new Date().toISOString();
    
    console.log("[LOGIN READ START]", { source: "setupUserPermissions", userId, email: emailLow });

    try {
      // 1. Localizar documentos órfãos criados pelo Admin ou sessões antigas
      const qOrphans = query(collection(db, "userProfiles"), where("email", "==", emailLow));
      console.log("[LOGIN ORPHAN QUERY START]", { email: emailLow });
      const orphanSnap = await getDocs(qOrphans);
      console.log("[LOGIN ORPHAN QUERY SUCCESS]", { count: orphanSnap.size });

      let orphanData: any = {};
      let orphanIds: string[] = [];

      orphanSnap.forEach((d) => {
        if (d.id !== userId) {
          console.log(`[AuthSync] Órfão detectado: ${d.id}`);
          orphanData = { ...orphanData, ...d.data() };
          orphanIds.push(d.id);
        }
      });

      // 2. Normalização de Regras e Equipe
      let role = orphanData?.profileType || (emailLow.includes("admin") ? "Admin" : emailLow.includes("coord") ? "Coordinator" : "Leader");
      
      let team = orphanData?.team || "";
      if (emailLow === "lider@connecta.com" && !team) {
        team = "Equipe da Comunicação";
      } else if (emailLow === "coord@connecta.com" && !team) {
        team = "Equipe da Comunicação";
      }

      const payload = {
        ...orphanData,
        id: userId,
        email: emailLow,
        profileType: role,
        team: team,
        fullName: orphanData?.fullName || emailLow.split('@')[0].toUpperCase(),
        jobTitle: orphanData?.jobTitle || `${role} do Sistema`,
        coins: orphanData?.coins ?? 0,
        createdAt: orphanData?.createdAt || now,
        updatedAt: now
      };

      console.log(`[AuthSync] Gravando documento oficial em userProfiles/${userId}`);

      // 3. Gravação Bloqueante
      await setDoc(officialRef, payload, { merge: true });
      
      console.log(`[AuthSync] Gravando flag em roles_${role.toLowerCase()}/${userId}`);
      await setDoc(doc(db, `roles_${role.toLowerCase()}`, userId), { active: true }, { merge: true });

      // 4. Limpeza de Legados
      for (const oid of orphanIds) {
        try {
          console.log(`[AuthSync] Removendo documento legado: ${oid}`);
          await deleteDoc(doc(db, "userProfiles", oid));
        } catch (e) {
          console.warn(`[AuthSync] Falha ao remover legado: ${oid}`, e);
        }
      }

      // 5. Janela de Consistência
      await new Promise(resolve => setTimeout(resolve, 800));
      
      console.log(`[AuthSync] Sincronização concluída com sucesso.`);
      localStorage.setItem("user_role", role.toLowerCase());
      return role.toLowerCase();
    } catch (err: any) {
      console.error("[LOGIN READ ERROR]", { source: "setupUserPermissions", error: err });
      throw err;
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      await setPersistence(auth, browserSessionPersistence);
      const authPassword = password.length < 6 ? password.padEnd(6, '0') : password;

      let userCredential;
      try {
        userCredential = await signInWithEmailAndPassword(auth, email, authPassword);
      } catch (err: any) {
        if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential' || err.code === 'auth/invalid-email') {
          userCredential = await createUserWithEmailAndPassword(auth, email, authPassword);
        } else { throw err; }
      }

      if (userCredential) {
        const role = await setupUserPermissions(userCredential.user.uid, email);
        toast({ title: "Acesso Autorizado", description: "Perfil e equipe sincronizados." });
        router.push(`/dashboard/${role}`);
      }
    } catch (err: any) {
      console.error("[Login] Erro:", err);
      setError(err.message || "Falha ao provisionar acesso.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#0B0F1A] relative overflow-hidden">
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[800px] aspect-square bg-logo-gradient opacity-[0.05] rounded-full blur-[150px] pointer-events-none" />
      <div className="w-full max-w-sm animate-in slide-in-from-bottom-4 duration-700 relative z-10">
        <div className="flex flex-col items-center mb-8">
          <h1 className="text-3xl font-headline tracking-tighter text-white uppercase">CONNECT<span className="text-logo-gradient">A</span></h1>
          <p className="text-[9px] text-muted-foreground uppercase tracking-[0.3em] font-black opacity-50 mt-2">SaaS Enterprise Protocol</p>
        </div>
        <Card className="border-none bg-white/5 backdrop-blur-3xl shadow-2xl ring-1 ring-white/10 rounded-3xl overflow-hidden">
          <CardHeader className="text-center pb-2 pt-8">
            <CardTitle className="text-lg font-headline text-white uppercase">Autenticação</CardTitle>
          </CardHeader>
          <CardContent className="pt-6 px-8 pb-10">
            <form onSubmit={handleLogin} className="space-y-4">
              {error && <Alert variant="destructive" className="bg-red-500/10 text-red-500 rounded-xl border-none"><AlertDescription className="text-[10px] font-bold uppercase">{error}</AlertDescription></Alert>}
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase opacity-60 ml-2">E-mail Corporativo</Label>
                <Input type="email" placeholder="operador@connecta.com" value={email} onChange={(e) => setEmail(e.target.value)} className="bg-black/20 border-white/5 h-12 rounded-xl text-white focus:ring-primary" required />
              </div>
              <div className="space-y-2">
                <Label className="text-[9px] font-black uppercase opacity-60 ml-2">Chave de Acesso</Label>
                <Input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} className="bg-black/20 border-white/5 h-12 rounded-xl text-white focus:ring-primary" required />
              </div>
              <Button type="submit" disabled={isLoading} className="w-full bg-logo-gradient text-white font-black h-14 rounded-xl mt-4 uppercase tracking-[0.2em] shadow-xl hover:opacity-90 active:scale-[0.98] transition-all">
                {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : "INICIAR SESSÃO"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
