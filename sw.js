/* Helper for 111 Days notifications.
   Put this file in the same folder as the website (HTTPS).
   Android Chrome needs it to show notifications. It caches nothing. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) { event.waitUntil(self.clients.claim()); });

self.addEventListener("notificationclick", function (event) {
  var note = event.notification, data = note.data || {};
  note.close();
  var base = data.url || "./";
  var deep = !!data.taskId && (event.action === "focus" || !event.action);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (windows) {
      if (windows.length) {
        var win = windows[0];
        if (deep) win.postMessage({ type: "focus", taskId: data.taskId });
        return win.focus();
      }
      return self.clients.openWindow(deep ? base + "#focus-" + data.taskId : base);
    })
  );
});
