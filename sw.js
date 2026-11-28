/* Service worker for 111 Days.
   Keep it in the same folder as index.html (HTTPS).
   Phones need it to show notifications. It caches nothing. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) { event.waitUntil(self.clients.claim()); });

/* tapping a notification opens the website */
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || self.registration.scope;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (windows) {
      return windows.length ? windows[0].focus() : self.clients.openWindow(url);
    })
  );
});
