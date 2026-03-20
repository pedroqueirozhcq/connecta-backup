"use client";

import { useState } from "react";
// ✅ Import por caminho relativo (não depende do alias "@/")
// Ajuste se necessário, mas pelo seu print: src/app/push-test/page.tsx → src/firebase/messaging.ts
import { getFcmToken } from "../../firebase/messaging";

export default function PushTestPage() {
  const [out, setOut] = useState("");

  async function handle() {
    setOut("Gerando token...");

    const res = await getFcmToken();

    if (res.ok) {
      console.log("FCM TOKEN:", res.token);
      setOut(res.token);
    } else {
      setOut(`Erro: ${res.reason}${res.error ? " | " + res.error : ""}`);
    }
  }

  return (
    <div style={{ padding: 20 }}>
      <h1>Push Test</h1>
      <button onClick={handle}>Gerar token</button>
      <pre style={{ whiteSpace: "pre-wrap", marginTop: 12 }}>{out}</pre>
    </div>
  );
}