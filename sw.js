/* Service worker de "Cuentas de la compra".

   Sin esto la app no abre sin cobertura, que es justo donde se usa: dentro del
   súper. Guarda una copia de la página y de las fuentes, y las sirve cuando la
   red no responde.

   La página se pide primero a la red, para que un despliegue nuevo llegue solo;
   si no hay red, se sirve la copia. Lo demás (fuentes, icono) se sirve de la
   copia al instante y se refresca por detrás.

   Al cambiar VERSION se borran las copias viejas.                              */

const VERSION = "cuentas-v1";
const ESENCIALES = ["./", "./index.html", "./manifest.webmanifest", "./icon-180.png"];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(VERSION)
      // allSettled: que un archivo que falle no tumbe la instalación entera
      .then(c => Promise.allSettled(ESENCIALES.map(u => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function guarda(req, res){
  if(!res) return res;
  // las respuestas opacas (fuentes de Google) no se pueden inspeccionar, pero sí guardar
  if(res.ok || res.type === "opaque"){
    const copia = res.clone();
    caches.open(VERSION).then(c => c.put(req, copia)).catch(()=>{});
  }
  return res;
}

self.addEventListener("fetch", e => {
  const req = e.request;
  if(req.method !== "GET") return;

  // la página: primero la red, así los cambios que subo llegan al móvil
  if(req.mode === "navigate"){
    e.respondWith(
      fetch(req)
        .then(r => guarda(req, r))
        .catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
    );
    return;
  }

  // el resto: la copia manda (instantáneo) y se refresca por detrás
  e.respondWith(
    caches.match(req).then(copia => {
      const red = fetch(req).then(r => guarda(req, r)).catch(() => copia);
      return copia || red;
    })
  );
});
