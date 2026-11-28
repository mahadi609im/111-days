/* Optional helper for 111 Days.
   Put this file in the same folder as the website (HTTPS).
   Android Chrome needs it to show notifications. It caches nothing. */
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var url = (event.notification.data && event.notification.data.url) || "./";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (windows) {
      return windows.length ? windows[0].focus() : self.clients.openWindow(url);
    })
  );
});
