self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(fetch(event.request).catch(() => new Response(
    "<!doctype html><html lang='en'><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'><title>MATCH offline</title><main><h1>MATCH is offline</h1><p>Reconnect to access your account and deadlines.</p><a href='/'>Try again</a></main></html>",
    { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
  )));
});
