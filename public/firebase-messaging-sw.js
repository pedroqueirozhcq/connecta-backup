importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.1.0/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyDijgYpg492lCxgJVOMnqvIX1hxZcMRZb8",
  authDomain: "studio-6460757963-3223d.firebaseapp.com",
  projectId: "studio-6460757963-3223d",
  messagingSenderId: "650933802080",
  appId: "1:650933802080:web:527aa6a263f72c90bc9f05",
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Mensagem em background recebida: ', payload);
  
  const notificationTitle = payload.notification?.title || "CONNECTA";
  const notificationOptions = {
    body: payload.notification?.body || "Nova missão ou atualização no ecossistema.",
    icon: "/branding/logo.png",
    badge: "/branding/logo.png",
    data: payload.data
  };

  self.registration.showNotification(notificationTitle, notificationOptions);
});
