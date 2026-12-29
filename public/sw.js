self.addEventListener("push", function (event) {
  if (!event.data) return;
  let data = {};
  try {
    data = event.data.json() || {};
  } catch {
    data = { title: "Library Update", body: "New content is available." };
  }

  const title = typeof data.title === "string" ? data.title.slice(0, 80) : "Calculator";
  const body = typeof data.body === "string" ? data.body.slice(0, 200) : "New books are updated, go see on the calculator";

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      vibrate: [100, 50, 100],
      data: { url: "/" },
    })
  );
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          return client.focus();
        }
      }
      return clients.openWindow("/");
    })
  );
});
