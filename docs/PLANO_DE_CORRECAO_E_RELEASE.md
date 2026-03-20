# Plano de Correção e Release — CONNECTA

Este documento detalha as fases necessárias para levar o sistema CONNECTA da fase de protótipo/uso interno para a publicação oficial nas lojas (App Store e Play Store).

---

## 📅 FASE 1 — CRÍTICOS DE PUBLICAÇÃO (Bloqueadores)
*Prioridade: Altíssima. Sem estes itens, o app será rejeitado ou falhará em produção.*

| Item | Local/Arquivo | Impacto | Correção Recomendada |
| :--- | :--- | :--- | :--- |
| **Assinatura Release** | `android/app` | Impossibilidade de instalar no Android | Gerar Keystore de produção e configurar `build.gradle`. |
| **Bundle Identifier** | `app.json` / `Info.plist` | Conflito de IDs na loja | Definir padrão `com.connecta.enterprise`. |
| **Build Number** | `app.json` | Rejeição no upload | Implementar incremento automático a cada build. |
| **Auth Google Prod** | `firebase/config.ts` | Login falha em aparelhos reais | Adicionar SHA-1 de release no Firebase Console. |
| **Package de Prod** | `package.json` | Performance reduzida | Validar scripts de build e remoção de `console.log`. |

---

## 🔐 FASE 2 — SEGURANÇA E ESTABILIDADE
*Prioridade: Alta. Garante que o app não expire e que os dados estejam protegidos.*

### 1. Dinamização de Datas
- **Problema**: Uso de anos hardcoded (ex: "2026") detectado em logs e mocks.
- **Correção**: Substituir instâncias fixas por `new Date().getFullYear()`. Centralizar no `missionsService.ts`.

### 2. Centralização de Regras (Agenda/Missões)
- **Problema**: Lógica de "Missão Expirada" espalhada em 3 dashboards diferentes.
- **Refatoração**: Mover cálculo de status para um helper em `src/lib/date-utils.ts` ou `missions.service.ts`.

### 3. Validação de Formulários
- **Problema**: Envio de evidências permite campos vazios ou arquivos inválidos.
- **Proteção**: Implementar `Zod` schemas em todos os modais de "Transmitir Protocolo".

### 4. Armazenamento Seguro
- **Problema**: `user_role` salvo em `localStorage` (vulnerável).
- **Proteção**: Utilizar apenas o estado do `useAuth()` e claims do Firebase para navegação protegida.

---

## 🧪 FASE 3 — QUALIDADE E TESTES
*Fluxo de regressão mínima obrigatório antes de cada deploy.*

### Testes Manuais Obrigatórios:
1. **Login Sincronizado**: Logar como Líder e validar se a unidade (equipe) aparece no Header.
2. **Caminho Feliz da Missão**: Admin cria -> Líder entrega -> Coordenador valida -> Saldo de moedas aumenta.
3. **Persistência Offline**: Abrir o app sem internet e verificar se as missões cacheadas são visíveis.

### Testes de Regressão:
- Editar perfil e verificar se o Chat não perde o `senderName`.
- Enviar advertência e validar se a cor `bg-destructive` aparece para o alvo.

---

## 🚀 FASE 4 — POLIMENTO FINAL DE LOJA
*Checklist de Ativos e Identidade Visual.*

- [ ] **Branding**: Ícone oficial 1024x1024 (sem transparência para iOS).
- [ ] **Splash Screen**: Versão adaptativa para Dark Mode.
- [ ] **Permissões**: Strings claras em `Info.plist` explicando o uso da Câmera (Evidências).
- [ ] **Assets**: Substituir todos os links de `picsum.photos` por imagens reais no `placeholder-images.json`.
- [ ] **Responsividade**: Validar o layout do Chat em aparelhos pequenos (iPhone SE / Android de entrada).

---

## 💡 Recomendação do Auditor

1. **O que corrigir primeiro**: FASE 1 (Configs Mobile) e FASE 2 (Datas Dinâmicas).
2. **O que pode esperar**: Testes automatizados complexos (focar nos manuais da FASE 3).
3. **Obrigatório antes da loja**: Validação de permissões da Câmera e SHA-1 de Produção.

*Documento gerado em conformidade com a auditoria técnica do ecossistema CONNECTA.*
