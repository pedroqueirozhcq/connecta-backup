"use client";

import Link from "next/link";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { ChevronRight, ShieldCheck, Zap, Target } from "lucide-react";
import { useState } from "react";

export default function WelcomePage() {
  const [logoSrc, setLogoSrc] = useState("/branding/logo.png");

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-[#0B0F1A] relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[700px] aspect-square bg-logo-gradient opacity-[0.06] rounded-full blur-[100px]" />
      </div>

      <div className="z-10 flex flex-col items-center text-center space-y-6 w-full max-w-4xl mx-auto px-6">
        <div className="relative h-20 w-20">
          <div className="absolute inset-0 bg-primary/20 rounded-3xl blur-xl" />
          <Image
            src={logoSrc}
            alt="Connecta Logo"
            fill
            priority
            className="object-contain rounded-2xl md:rounded-3xl shadow-2xl relative z-10"
            onError={() => setLogoSrc("/logo.png")}
            data-ai-hint="company logo"
          />
        </div>

        <div className="space-y-4 w-full">
          <h1 className="text-4xl md:text-5xl font-headline tracking-tighter text-white uppercase leading-none">
            CONNECT<span className="text-logo-gradient">A</span>
          </h1>

          <div className="flex flex-wrap justify-center gap-4 md:gap-6 items-center">
            <div className="flex items-center gap-2 text-[10px] md:text-[11px] font-black text-white/40 uppercase tracking-[0.3em]">
              <ShieldCheck className="w-3.5 h-3.5 text-primary" />
              Segurança
            </div>
            <div className="hidden sm:block w-1 h-1 bg-white/10 rounded-full" />
            <div className="flex items-center gap-2 text-[10px] md:text-[11px] font-black text-white/40 uppercase tracking-[0.3em]">
              <Target className="w-3.5 h-3.5 text-primary" />
              Precisão
            </div>
            <div className="hidden sm:block w-1 h-1 bg-white/10 rounded-full" />
            <div className="flex items-center gap-2 text-[10px] md:text-[11px] font-black text-white/40 uppercase tracking-[0.3em]">
              <Zap className="w-3.5 h-3.5 text-primary" />
              Performance
            </div>
          </div>

          <p className="text-sm md:text-base text-muted-foreground font-medium max-w-xl mx-auto leading-relaxed opacity-70 italic">
            Onde metas viram missões e resultados viram conquistas
          </p>
        </div>

        <div className="w-full flex justify-center">
          <Button
            asChild
            size="lg"
            className="w-full max-w-sm bg-logo-gradient hover:opacity-90 text-white font-black h-12 text-sm md:text-base rounded-2xl shadow-2xl shadow-primary/30 active:scale-95 transition-all border-none uppercase tracking-[0.2em] flex items-center justify-center"
          >
            <Link href="/login">
              ENTRAR NO SISTEMA
              <ChevronRight className="ml-2 w-5 h-5 transition-transform" />
            </Link>
          </Button>
        </div>

        <footer className="pt-4 space-y-4 w-full">
          <p className="text-logo-gradient tracking-[0.2em] font-black uppercase text-[9px] md:text-[10px]">
            Desenvolvido por Pedro Queiroz
          </p>
        </footer>
      </div>
    </div>
  );
}