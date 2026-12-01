/* Portal SDD con Claude. Sin dependencias: datos y comportamiento en un solo archivo. */
(() => {
  "use strict";

  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const $$ = (sel, raiz = document) => [...raiz.querySelectorAll(sel)];
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const espera = (ms) => new Promise((ok) => setTimeout(ok, sinMovimiento ? 0 : ms));

  /* ------------------------------------------------------------------ */
  /* Datos                                                              */
  /* ------------------------------------------------------------------ */

  const ADIVINA = [
    { p: "¿Quién puede aprobar una compra y hasta qué monto?", r: "Solo un aprobador registrado para ese centro de costo, y dentro de su tope. Si no, la orden se bloquea.", ref: "RC2 y RC3" },
    { p: "¿Qué pasa si la cotización no coincide con la solicitud?", r: "Hasta 2 % de diferencia se acepta. Por encima, el agente se detiene y pide confirmación mostrando ambos valores.", ref: "RC5" },
    { p: "¿Y si el proveedor no existe o está inactivo?", r: "Bloqueo. El agente explica la razón y sugiere crear o reactivar el proveedor.", ref: "RC1" },
    { p: "¿Se puede crear la orden cuando la factura ya llegó?", r: "Sí, pero solo con confirmación, y queda marcada como retroactiva para que la dirección pueda medir ese desvío.", ref: "RC8" },
    { p: "¿Qué hace si falta el IVA en la solicitud?", r: "Toma el indicador por defecto del proveedor, lo declara como valor derivado y pide confirmación.", ref: "RC6" },
    { p: "¿Puede el modelo corregir un monto para que cuadre?", r: "No. Todo valor sale de una herramienta y es trazable a su fuente. El modelo no puede afirmar un dato que no vino de una herramienta.", ref: "Ciclo del agente" },
    { p: "¿Cuándo debe detenerse y preguntar a una persona?", r: "Cuando la regla es de confirmación. Los bloqueos no se pueden saltar, ni siquiera confirmando.", ref: "Confirmación humana" },
    { p: "¿Cómo se demuestra que quedó bien?", r: "Seis casos con resultado esperado, pruebas automáticas y una prueba manual en el navegador con informe.", ref: "Aceptación" },
  ];

  const FLUJO = [
    { n: "Especificar", produce: "PRD.md: qué debe hacer el software y por qué, con reglas y casos de aceptación.", persona: "Define la intención y aprueba la especificación.", agente: "Pregunta lo que falta y señala ambigüedades.", reto: "Diez reglas de control y seis casos con resultado esperado." },
    { n: "Planear", produce: "Plan técnico: arquitectura, tecnologías y restricciones.", persona: "Valida que el plan respete las restricciones reales.", agente: "Investiga en solo lectura y propone el plan.", reto: "Next.js en Vercel, herramientas tipadas con zod y un SAP simulado." },
    { n: "Dividir en tareas", produce: "Lista de tareas pequeñas, cada una comprobable por separado.", persona: "Revisa que sean concretas y estén en buen orden.", agente: "Descompone el plan y traza cada tarea a una regla.", reto: "Primero las reglas y sus pruebas. Después el chat." },
    { n: "Implementar", produce: "Código y pruebas, tarea por tarea.", persona: "Revisa cambios acotados y corrige el rumbo.", agente: "Escribe, ejecuta las pruebas y corrige hasta que pasen.", reto: "El agente conversacional y una demo que corre sin modelo." },
    { n: "Verificar", produce: "Evidencia: pruebas en verde, despliegue e informe de prueba manual.", persona: "Acepta o devuelve la iteración.", agente: "Demuestra con evidencia, no con afirmaciones.", reto: "Cinco pasos en Chrome sobre la URL pública." },
  ];

  const COMPARACION = [
    { d: "Intención", sin: "Vive en la cabeza de quien pidió y en un hilo de chat.", con: "Está escrita, versionada y aprobada antes de empezar." },
    { d: "Revisión", sin: "Se revisa un volcado grande de código al final.", con: "Se revisan cambios pequeños, cada uno trazado a una regla." },
    { d: "Control", sin: "El modelo decide en silencio cuándo seguir.", con: "Las decisiones de negocio y los puntos de confirmación humana están definidos." },
    { d: "Cambio", sin: "Cada ajuste es una conversación nueva y un riesgo nuevo.", con: "Se cambia la regla escrita y el agente actualiza plan, código y pruebas." },
    { d: "Evidencia", sin: "Funciona en la demostración.", con: "Casos de aceptación, pruebas e informe que cualquiera puede repetir." },
  ];

  const NIVELES = [
    { n: "Spec-first", t: "Se escribe una buena especificación para la tarea y después no se mantiene. Es donde empieza casi todo equipo, y es el nivel del reto de esta sesión." },
    { n: "Spec-anchored", t: "La especificación se conserva y evoluciona junto con el código. Sirve para mantener la funcionalidad en el tiempo." },
    { n: "Spec-as-source", t: "Las personas solo editan la especificación y el código se genera. Es una aspiración: hoy pocas herramientas lo sostienen." },
  ];

  const REGLAS = [
    { c: "RC1", t: "El proveedor existe en el maestro y está activo.", tipo: "bloqueo" },
    { c: "RC2", t: "La aprobación existe, dice \"Aprobado\" y viene de un aprobador del centro de costo.", tipo: "bloqueo" },
    { c: "RC3", t: "El valor no supera el tope del aprobador.", tipo: "bloqueo" },
    { c: "RC4", t: "La subárea pertenece al centro de costo.", tipo: "bloqueo" },
    { c: "RC5", t: "Cotización y solicitud difieren máximo 2 %.", tipo: "confirmacion" },
    { c: "RC6", t: "Si falta el IVA, se toma el del proveedor y se pide confirmar.", tipo: "confirmacion" },
    { c: "RC7", t: "Si faltan las condiciones de pago, se toman del proveedor y se informa.", tipo: "derivado" },
    { c: "RC8", t: "Factura anterior a la solicitud: compra retroactiva, se marca y se confirma.", tipo: "confirmacion" },
    { c: "RC9", t: "La aprobación no puede ser anterior a la solicitud.", tipo: "confirmacion" },
    { c: "RC10", t: "Cantidad por valor unitario debe dar el total.", tipo: "bloqueo" },
  ];

  const TIPO_TEXTO = { bloqueo: "Bloqueo", confirmacion: "Confirmación", derivado: "Derivado" };

  const CASOS = [
    { id: "sol-001", que: "Renovación de licencias de antivirus", valor: "$11.400.000", estado: "creada", sello: "Se crea sin intervención",
      detalle: "Proveedor activo, aprobación de la Gerente de Tecnología dentro de su tope de 50 millones, cotización igual a la solicitud.", activa: [],
      resultado: "Los diez controles pasan. Es la primera orden del SAP simulado: 4500000001. Si se pide crear de nuevo, devuelve el mismo número." },
    { id: "sol-002", que: "Licencia anual de herramienta de pruebas", valor: "$8.500.000", estado: "bloqueo", sello: "Bloqueada",
      detalle: "El proveedor de la solicitud no aparece en el maestro de proveedores.", activa: ["RC1"],
      resultado: "No se crea, ni siquiera confirmando. El agente sugiere solicitar la creación del proveedor." },
    { id: "sol-003", que: "Mobiliario para la nueva sede", valor: "$74.000.000", estado: "bloqueo", sello: "Bloqueada",
      detalle: "La compra es del centro de costo de Administración, pero quien aprueba es el líder de Comercial.", activa: ["RC2"],
      resultado: "No se crea. Hace falta la aprobación de un aprobador autorizado para ese centro de costo." },
    { id: "sol-004", que: "Bolsa de 100 horas de arquitectura de nube", valor: "$25.000.000", estado: "confirmacion", sello: "Requiere confirmación",
      detalle: "La cotización llegó por $26.500.000: 6 % por encima de la solicitud.", activa: ["RC5"],
      resultado: "El agente muestra ambos valores y pregunta. Solo crea la orden si la analista confirma." },
    { id: "sol-005", que: "Papelería y tóner del trimestre", valor: "$3.200.000", estado: "confirmacion", sello: "Requiere confirmación",
      detalle: "La factura es del 10 de agosto y la solicitud del 27 de agosto: la compra ya se había hecho.", activa: ["RC8"],
      resultado: "Se crea solo con confirmación y queda marcada como retroactiva en el registro de control." },
    { id: "sol-006", que: "Diademas para la mesa de soporte", valor: "$5.400.000", estado: "confirmacion", sello: "Requiere confirmación",
      detalle: "La solicitud llegó sin NIT, sin indicador de IVA y sin condiciones de pago.", activa: ["RC6", "RC7"],
      resultado: "El proveedor se resuelve por nombre. El agente propone IVA C1 y pago Z030 tomados del maestro, y pide confirmar el IVA." },
  ];

  const CHAT_GUION = [
    { tipo: "persona", texto: "Procesa la solicitud \"sol-004\". Muéstrame la OC como quedaría en SAP, qué validaciones pasó y cuáles no, y no la crees hasta que yo lo confirme." },
    { tipo: "herramienta", nombre: "oc_leer_paquete", args: "{ caso: \"sol-004\" }", res: "solicitud SOL-2026-004, cotización CA-2026-0310, aprobación de dgarcia@cordillera-demo.co" },
    { tipo: "herramienta", nombre: "oc_validar", args: "{ caso, paquete }", res: "apta: true, bloqueos: [], confirmaciones: [\"RC5\"], retroactiva: false" },
    { tipo: "herramienta", nombre: "oc_construir_payload", args: "{ caso, paquete, derivados }", res: "proveedor 100310 Cloud Andina S.A.S., posición 10: 100 H x $250.000, CC-1010 / Desarrollo, IVA C1, pago Z000" },
    { tipo: "herramienta", nombre: "oc_generar_evidencia", args: "{ caso: \"sol-004\" }", res: "out/sol-004/aprobacion.txt con su huella sha256" },
    { tipo: "agente", texto: "La solicitud es apta, pero hay una diferencia que debes revisar. La cotización es de $26.500.000 y la solicitud de $25.000.000: 6,0 % de diferencia, por encima del 2 % permitido (RC5). La orden quedaría con Cloud Andina S.A.S., 100 horas a $250.000, centro de costo CC-1010, IVA C1 y pago inmediato." },
  ];
  const CHAT_SI = [
    { tipo: "persona", texto: "Confirmo." },
    { tipo: "herramienta", nombre: "oc_crear", args: "{ caso: \"sol-004\", confirmado: true }", res: "numero_oc: \"4500000001\", idempotente: false" },
    { tipo: "agente", texto: "Orden 4500000001 creada en el SAP simulado. La excepción RC5 quedó registrada como confirmada por la analista y la evidencia está en out/sol-004/aprobacion.txt." },
  ];
  const CHAT_NO = [
    { tipo: "persona", texto: "No la crees." },
    { tipo: "agente", texto: "Entendido. No se creó ninguna orden y el intento quedó en el registro de control como pendiente de confirmación." },
  ];

  const MAPA_SOLUCION = [
    { n: "Chat", t: "Interfaz web hecha con Next.js. Muestra el historial, cada llamada a herramienta y resalta las confirmaciones." },
    { n: "Ciclo del agente", t: "El servidor conversa con el modelo, ejecuta las herramientas que pide y limita las iteraciones por turno." },
    { n: "Herramientas", t: "Cinco funciones tipadas con zod. Son la única fuente de valores que el agente puede afirmar." },
    { n: "SAP simulado", t: "Adaptador local con numeración desde 4500000001 e idempotencia. La integración real se diseña, no se implementa." },
    { n: "Modelo de lenguaje", t: "Proveedor intercambiable detrás de un adaptador propio. La clave vive en una variable de entorno del servidor." },
    { n: "Datos de referencia", t: "Maestros y seis solicitudes ficticias, de solo lectura." },
  ];

  const MAPA_CADENA = [
    { n: "PRD y datos", t: "La especificación del reto: reglas, casos y criterios de aceptación. Es el punto de partida y el árbitro." },
    { n: "GitHub", t: "Repositorio en la cuenta de SG Tech. Cada cambio queda en un commit trazable." },
    { n: "Claude Code", t: "El agente que planea, escribe, prueba y corrige, con puntos de aprobación humana." },
    { n: "Pruebas", t: "Seis casos de aceptación automatizados y una demo que corre sin modelo de lenguaje." },
    { n: "Vercel", t: "Cada push al repositorio genera un despliegue y una URL pública." },
    { n: "Chrome", t: "Claude prueba la aplicación publicada como lo haría la analista y deja un informe." },
  ];

  const FASES = ["Especificar", "Planear", "Tareas", "Implementar", "Verificar", "Publicar"];
  const TIPO_MEC = { orienta: "Orienta al modelo", impone: "Lo impone la herramienta", capacidad: "Capacidad" };
  const MECANISMOS = [
    { n: "Entrevista para la especificación", t: "Pregunta hasta tener lo necesario y escribe la especificación en un archivo.", f: ["Especificar"], tipo: "orienta" },
    { n: "CLAUDE.md", t: "Instrucciones del proyecto que lee al iniciar cada sesión. Es contexto, no una barrera.", f: ["Especificar", "Implementar"], tipo: "orienta" },
    { n: "Modo plan", t: "Lee y explora, escribe un plan y no edita el código fuente hasta que una persona lo aprueba.", f: ["Planear"], tipo: "impone" },
    { n: "Subagentes Explore y Plan", t: "Investigan en solo lectura, en un contexto aparte, y devuelven un resumen al agente principal.", f: ["Planear"], tipo: "impone" },
    { n: "Skills y comandos", t: "Procedimientos del equipo guardados en un archivo y disponibles como /comando.", f: ["Tareas", "Implementar"], tipo: "orienta" },
    { n: "Subagentes en paralelo", t: "Cada uno con su contexto, herramientas y permisos, incluso en copias aisladas del repositorio.", f: ["Implementar"], tipo: "capacidad" },
    { n: "Comprobación ejecutable", t: "Pruebas, compilación o linter. Hace el cambio, ejecuta la comprobación y corrige hasta que pase.", f: ["Implementar", "Verificar"], tipo: "orienta" },
    { n: "Hooks", t: "Comandos que la herramienta ejecuta siempre. Pueden impedir el cierre si la verificación falla.", f: ["Verificar"], tipo: "impone" },
    { n: "Revisor independiente", t: "Un subagente nuevo compara el resultado con la especificación, con herramientas de solo lectura.", f: ["Verificar"], tipo: "impone" },
    { n: "Claude en Chrome", t: "Abre la aplicación en un navegador real, la usa, lee la consola y puede grabar la sesión.", f: ["Verificar"], tipo: "capacidad" },
    { n: "Conectores", t: "Se conecta con GitHub, Vercel y otras herramientas para llevar el trabajo hasta producción.", f: ["Publicar"], tipo: "capacidad" },
  ];

  const ORQ_NODOS = [
    { id: "persona", n: "Persona", s: "Decide y aprueba", fila: 1 },
    { id: "principal", n: "Agente principal", s: "Conversa, coordina y responde", fila: 2 },
    { id: "explore", n: "Explore", s: "Solo lectura", fila: 3 },
    { id: "plan", n: "Plan", s: "Solo lectura", fila: 3 },
    { id: "impl1", n: "Implementador", s: "Reglas y herramientas", fila: 3 },
    { id: "impl2", n: "Implementador", s: "Interfaz de chat", fila: 3 },
    { id: "revisor", n: "Revisor", s: "Solo lectura", fila: 3 },
    { id: "chrome", n: "Chrome", s: "Navegador real", fila: 3 },
    { id: "conectores", n: "GitHub y Vercel", s: "Conectores", fila: 3 },
  ];
  const ORQ_PASOS = [
    { t: "Recibe la especificación", d: "Lee las instrucciones del proyecto (CLAUDE.md) y el PRD. Si algo es ambiguo, pregunta antes de avanzar.", a: ["persona", "principal"] },
    { t: "Explora sin tocar nada", d: "Delega la lectura de datos y maestros en un subagente de solo lectura. La salida extensa se queda en el contexto del subagente; al principal vuelve un resumen.", a: ["principal", "explore"] },
    { t: "Propone el plan", d: "En modo plan investiga y escribe el plan. No puede editar código hasta que la persona lo apruebe.", a: ["principal", "plan", "persona"], puerta: "La persona aprueba el plan" },
    { t: "Divide en tareas", d: "Convierte el plan en tareas pequeñas, cada una con la regla que cubre y la forma de comprobarla.", a: ["principal"] },
    { t: "Implementa en paralelo", d: "Reparte el trabajo independiente entre subagentes, cada uno con su propio contexto. Ejecuta las pruebas y corrige hasta que pasen.", a: ["principal", "impl1", "impl2"] },
    { t: "Verifica con otros ojos", d: "Un revisor que no escribió el código compara contra la especificación. Después se prueba la aplicación publicada en Chrome.", a: ["principal", "revisor", "chrome", "persona"], puerta: "La persona acepta el resultado" },
    { t: "Publica", d: "Sube el código al repositorio y Vercel despliega. La persona conserva la última palabra sobre lo que llega a producción.", a: ["principal", "conectores", "persona"] },
  ];

  const AGENDA = [
    { de: 0, a: 5, n: "Contexto", que: "Qué es SDD y qué vamos a construir, con este portal.", mirar: "La diferencia entre pedir código y acordar una especificación." },
    { de: 5, a: 8, n: "Repositorio y proyecto", que: "Claude conecta el repositorio de GitHub y crea el proyecto en Vercel.", mirar: "Todo queda trazado desde el primer commit." },
    { de: 8, a: 14, n: "Especificación, plan y tareas", que: "Claude lee el PRD, pregunta lo ambiguo, propone el plan y lo divide en tareas.", mirar: "Primer punto de decisión humana: aprobar el plan antes de que exista una línea de código.", decide: true },
    { de: 14, a: 32, n: "Implementación y pruebas", que: "Reglas, herramientas, ciclo del agente y chat. Las pruebas de los seis casos deben quedar en verde.", mirar: "Cada tarea cita la regla que cubre. Si una prueba falla, se corrige el código, no la especificación." },
    { de: 32, a: 36, n: "Despliegue", que: "Push al repositorio y despliegue automático en Vercel.", mirar: "De un commit a una URL pública sin pasos manuales." },
    { de: 36, a: 42, n: "Prueba manual en Chrome", que: "Claude usa la aplicación publicada como lo haría la analista: cinco pasos y un informe.", mirar: "Segundo punto de decisión humana: la confirmación de sol-004 dentro del chat.", decide: true },
    { de: 42, a: 45, n: "Cierre", que: "Qué pasó la prueba, qué quedó fuera y cuál es el siguiente paso.", mirar: "Tercer punto de decisión humana: aceptar o devolver la iteración.", decide: true },
  ];

  const FAQ = [
    { p: "¿Esto no es cascada con otro nombre?", r: "No en la práctica. La especificación cubre una funcionalidad acotada y el ciclo completo dura minutos u horas, no meses. Sí comparte un riesgo con cascada: planear de más. Por eso conviene mantener las especificaciones pequeñas y verificar pronto." },
    { p: "¿Qué pasa si la especificación está mal?", r: "El software saldrá mal, pero de forma visible: el error queda escrito en un documento que se puede revisar y corregir, no escondido en el código. Se corrige la regla y el agente actualiza lo demás." },
    { p: "¿Sirve para cambios pequeños?", r: "No siempre. Para corregir un error puntual, el flujo completo puede costar más que el cambio. Rinde donde hay reglas de negocio, riesgo o varias personas involucradas." },
    { p: "¿Quién escribe la especificación?", r: "Quien conoce el negocio, con ayuda del agente para detectar vacíos. La aprobación siempre es de una persona." },
    { p: "¿Reemplaza las pruebas o la revisión de código?", r: "No. Las vuelve más enfocadas: las pruebas salen de los casos de aceptación y la revisión compara contra reglas explícitas." },
    { p: "¿Funciona solo con Claude?", r: "No. La práctica no depende de una herramienta: GitHub Spec Kit, por ejemplo, funciona con varios agentes. En esta sesión usamos Claude Code por sus mecanismos de plan, subagentes y verificación." },
    { p: "¿El agente siempre obedece la especificación?", r: "No está garantizado. Las instrucciones escritas orientan al modelo. Lo que no admite excepción se asegura con pruebas, permisos y hooks." },
    { p: "¿Cuánto cuesta trabajar así?", r: "Depende del plan contratado y del uso. Planear, delegar en subagentes y verificar consumen más que pedir código directo; a cambio se reduce el retrabajo. Conviene medirlo en un piloto antes de generalizar." },
    { p: "¿Qué datos usa el reto?", r: "Solo datos ficticios de una empresa inventada. No hay credenciales ni información real de clientes." },
  ];

  /* ------------------------------------------------------------------ */
  /* Navegación entre hojas                                             */
  /* ------------------------------------------------------------------ */

  const hojas = $$(".hoja");
  const zonas = $("#zonas");
  let actual = 0;

  zonas.innerHTML = hojas
    .map((h, i) => `<a class="zona" href="#${h.id}" data-i="${i}" title="${h.dataset.titulo}" aria-label="Hoja ${i + 1}: ${h.dataset.titulo}"><span>${i + 1}</span></a>`)
    .join("");

  function marcar(i) {
    actual = i;
    $$(".zona", zonas).forEach((z, k) => {
      z.classList.toggle("es-actual", k === i);
      z.classList.toggle("es-vista", k < i);
      if (k === i) z.setAttribute("aria-current", "true"); else z.removeAttribute("aria-current");
    });
    $("#caj-num").textContent = `Hoja ${i + 1} de ${hojas.length}`;
    $("#caj-titulo").textContent = hojas[i].dataset.titulo;
    $("#btn-ant").disabled = i === 0;
    $("#btn-sig").disabled = i === hojas.length - 1;
  }

  function ir(i) {
    const destino = Math.max(0, Math.min(hojas.length - 1, i));
    hojas[destino].scrollIntoView({ behavior: sinMovimiento ? "auto" : "smooth", block: "start" });
  }

  const observador = new IntersectionObserver(
    (entradas) => entradas.forEach((e) => e.isIntersecting && marcar(hojas.indexOf(e.target))),
    { rootMargin: "-45% 0px -45% 0px" }
  );
  hojas.forEach((h) => observador.observe(h));

  zonas.addEventListener("click", (ev) => {
    const z = ev.target.closest(".zona");
    if (!z) return;
    ev.preventDefault();
    ir(Number(z.dataset.i));
  });
  $("#btn-ant").addEventListener("click", () => ir(actual - 1));
  $("#btn-sig").addEventListener("click", () => ir(actual + 1));

  function pantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  $("#btn-pantalla").addEventListener("click", pantallaCompleta);

  document.addEventListener("keydown", (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    const enCampo = /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName);
    if (enCampo) return;
    if (ev.key === "ArrowRight" || ev.key === "PageDown") { ev.preventDefault(); ir(actual + 1); }
    else if (ev.key === "ArrowLeft" || ev.key === "PageUp") { ev.preventDefault(); ir(actual - 1); }
    else if (ev.key === "f" || ev.key === "F") pantallaCompleta();
  });

  /* ------------------------------------------------------------------ */
  /* Hoja 1: la regla viva                                              */
  /* ------------------------------------------------------------------ */

  const DIFERENCIA = ((26500000 - 25000000) / 25000000) * 100; // 6 %
  let tolerancia = 2;

  function pintarRegla() {
    const texto = `${tolerancia} %`;
    $("#tol-valor").textContent = texto;
    $("#hero-tol").textContent = texto;
    const pasa = DIFERENCIA <= tolerancia;
    const sello = $("#hero-sello");
    sello.dataset.estado = pasa ? "creada" : "confirmacion";
    sello.textContent = pasa ? "Sigue sin preguntar" : "Se detiene y pide confirmación";
    $("#hero-json").textContent = pasa ? "confirmaciones: []" : "confirmaciones: [\"RC5\"]";
    $("#tol-menos").disabled = tolerancia <= 0;
    $("#tol-mas").disabled = tolerancia >= 10;
    sello.classList.remove("estampa");
    void sello.offsetWidth;
    sello.classList.add("estampa");
  }
  $("#tol-menos").addEventListener("click", () => { tolerancia = Math.max(0, tolerancia - 1); pintarRegla(); });
  $("#tol-mas").addEventListener("click", () => { tolerancia = Math.min(10, tolerancia + 1); pintarRegla(); });
  pintarRegla();

  /* ------------------------------------------------------------------ */
  /* Hoja 2: lo que la IA tuvo que adivinar                             */
  /* ------------------------------------------------------------------ */

  const vistas = new Set();
  function pintarAdivina(sel) {
    $("#adivina").innerHTML = ADIVINA.map((a, i) =>
      `<button type="button" class="adivina-p ${vistas.has(i) ? "es-vista" : ""}" aria-pressed="${i === sel}" data-i="${i}">${a.p}</button>`).join("");
    $("#adivina-panel").innerHTML = sel === null
      ? `<p class="md-pista">Ninguna de estas preguntas tiene respuesta en la instrucción. Todas la tienen en la especificación.</p>`
      : `<p class="adivina-r">${ADIVINA[sel].r}</p><span class="ref">${ADIVINA[sel].ref}</span>`;
    $("#adivina-progreso").textContent = vistas.size === ADIVINA.length
      ? "Revisaste las 8. Ninguna debería decidirla un modelo por su cuenta."
      : `Has revisado ${vistas.size} de ${ADIVINA.length} decisiones.`;
  }
  $("#adivina").addEventListener("click", (ev) => {
    const b = ev.target.closest(".adivina-p");
    if (!b) return;
    const i = Number(b.dataset.i);
    vistas.add(i);
    pintarAdivina(i);
    $(`.adivina-p[data-i="${i}"]`).focus();
  });
  pintarAdivina(null);

  /* ------------------------------------------------------------------ */
  /* Hoja 3: fases de SDD                                               */
  /* ------------------------------------------------------------------ */

  function pintarFlujo(i) {
    $("#flujo-pasos").innerHTML = FLUJO.map((f, k) => `
      <li><button type="button" role="tab" class="flujo-paso" aria-selected="${k === i}" data-i="${k}"><span class="flujo-num">${k + 1}</span>${f.n}</button></li>`).join("");
    const f = FLUJO[i];
    $("#flujo-detalle").innerHTML = `
      <div class="flujo-campo"><h3>Se produce</h3><p>${f.produce}</p></div>
      <div class="flujo-campo flujo-persona"><h3>Decide la persona</h3><p>${f.persona}</p></div>
      <div class="flujo-campo flujo-agente"><h3>Hace el agente</h3><p>${f.agente}</p></div>
      <div class="flujo-campo"><h3>En el reto</h3><p>${f.reto}</p></div>`;
  }
  $("#flujo-pasos").addEventListener("click", (ev) => {
    const b = ev.target.closest(".flujo-paso");
    if (!b) return;
    pintarFlujo(Number(b.dataset.i));
    $(`.flujo-paso[data-i="${b.dataset.i}"]`).focus();
  });
  pintarFlujo(0);

  /* ------------------------------------------------------------------ */
  /* Hoja 4: comparación y niveles                                      */
  /* ------------------------------------------------------------------ */

  function pintarComparacion(modo) {
    const dl = $("#comparacion");
    dl.dataset.modo = modo;
    dl.innerHTML = COMPARACION.map((c) => `<div><dt>${c.d}</dt><dd>${c[modo]}</dd></div>`).join("");
    $$(".conmutador-op").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.modo === modo)));
  }
  $$(".conmutador-op").forEach((b) => b.addEventListener("click", () => pintarComparacion(b.dataset.modo)));
  pintarComparacion("con");

  function pintarNivel(i) {
    $("#niveles").innerHTML = NIVELES.map((n, k) => `<button type="button" class="nivel" aria-pressed="${k === i}" data-i="${k}">${n.n}</button>`).join("");
    $("#nivel-texto").textContent = NIVELES[i].t;
  }
  $("#niveles").addEventListener("click", (ev) => {
    const b = ev.target.closest(".nivel");
    if (!b) return;
    pintarNivel(Number(b.dataset.i));
    $(`.nivel[data-i="${b.dataset.i}"]`).focus();
  });
  pintarNivel(0);

  /* ------------------------------------------------------------------ */
  /* Hoja 5: casos y reglas                                             */
  /* ------------------------------------------------------------------ */

  function pintarCaso(i) {
    const c = CASOS[i];
    $("#casos-lista").innerHTML = CASOS.map((x, k) => `
      <button type="button" role="tab" class="caso" aria-selected="${k === i}" data-i="${k}" data-estado="${x.estado}">
        <span class="caso-id">${x.id}</span><span class="caso-que">${x.que}</span>
      </button>`).join("");
    $("#casos-detalle").innerHTML = `
      <p class="caso-valor">${c.valor}</p>
      <h3>${c.que}</h3>
      <p>${c.detalle}</p>
      <p class="sello" data-estado="${c.estado}">${c.sello}</p>
      <p class="caso-resultado">${c.resultado}</p>`;
    $("#reglas").innerHTML = REGLAS.map((r) => {
      const activa = c.activa.includes(r.c);
      return `<li class="regla-fila ${activa ? "es-activa" : ""}" data-tipo="${r.tipo}">
        <span class="regla-cod">${r.c}</span><span class="regla-txt">${r.t}</span>
        <span class="regla-tipo">${activa ? TIPO_TEXTO[r.tipo] : "Cumple"}</span></li>`;
    }).join("");
  }
  $("#casos-lista").addEventListener("click", (ev) => {
    const b = ev.target.closest(".caso");
    if (!b) return;
    pintarCaso(Number(b.dataset.i));
    $(`.caso[data-i="${b.dataset.i}"]`).focus();
  });
  pintarCaso(3);

  /* ------------------------------------------------------------------ */
  /* Hoja 6: conversación simulada                                      */
  /* ------------------------------------------------------------------ */

  const hilo = $("#chat-hilo");
  const accion = $("#chat-accion");
  let turno = 0;

  function burbuja(m) {
    if (m.tipo === "herramienta") {
      return `<div class="msg msg-herramienta"><span class="msg-nombre">${m.nombre}</span><code>${m.args}</code><p>${m.res}</p></div>`;
    }
    return `<div class="msg msg-${m.tipo}"><span class="msg-quien">${m.tipo === "persona" ? "Analista" : "Agente"}</span><p>${m.texto}</p></div>`;
  }

  async function reproducir(mensajes, mio) {
    for (const m of mensajes) {
      if (mio !== turno) return false;
      await espera(m.tipo === "herramienta" ? 550 : 800);
      if (mio !== turno) return false;
      hilo.insertAdjacentHTML("beforeend", burbuja(m));
      hilo.scrollTop = hilo.scrollHeight;
    }
    return true;
  }

  function chatInicio() {
    turno += 1;
    hilo.innerHTML = `<p class="chat-vacio">Pulsa "Reproducir la conversación" para ver el caso sol-004 paso a paso.</p>`;
    accion.innerHTML = `<button type="button" class="btn" id="chat-play">Reproducir la conversación</button>`;
    $("#chat-play").addEventListener("click", async () => {
      const mio = ++turno;
      hilo.innerHTML = "";
      accion.innerHTML = `<p class="chat-estado">El agente está trabajando.</p>`;
      if (!(await reproducir(CHAT_GUION, mio))) return;
      accion.innerHTML = `
        <div class="confirmar">
          <p>¿Confirmas la creación por $25.000.000?</p>
          <div><button type="button" class="btn" id="chat-si">Confirmo</button>
          <button type="button" class="btn btn-sec" id="chat-no">No la crees</button></div>
        </div>`;
      const cerrar = async (guion) => {
        const m2 = ++turno;
        accion.innerHTML = `<p class="chat-estado">El agente está trabajando.</p>`;
        if (await reproducir(guion, m2)) accion.innerHTML = `<p class="chat-estado">Fin de la simulación.</p>`;
      };
      $("#chat-si").addEventListener("click", () => cerrar(CHAT_SI));
      $("#chat-no").addEventListener("click", () => cerrar(CHAT_NO));
    });
  }
  $("#chat-reiniciar").addEventListener("click", chatInicio);
  chatInicio();

  /* ------------------------------------------------------------------ */
  /* Hoja 7: mapas                                                      */
  /* ------------------------------------------------------------------ */

  const mapas = { "mapa-solucion": MAPA_SOLUCION, "mapa-cadena": MAPA_CADENA };
  let mapaSel = { id: "mapa-cadena", i: 2 };

  function pintarMapas() {
    Object.entries(mapas).forEach(([id, datos]) => {
      $(`#${id}`).innerHTML = datos.map((d, k) =>
        `<button type="button" class="nodo" data-mapa="${id}" data-i="${k}" aria-pressed="${mapaSel.id === id && mapaSel.i === k}">${d.n}</button>`).join("");
    });
    const d = mapas[mapaSel.id][mapaSel.i];
    $("#mapa-detalle").innerHTML = `<h3>${d.n}</h3><p>${d.t}</p>`;
  }
  $(".mapas").addEventListener("click", (ev) => {
    const b = ev.target.closest(".nodo");
    if (!b) return;
    mapaSel = { id: b.dataset.mapa, i: Number(b.dataset.i) };
    pintarMapas();
    $(`.nodo[data-mapa="${mapaSel.id}"][data-i="${mapaSel.i}"]`).focus();
  });
  pintarMapas();

  /* ------------------------------------------------------------------ */
  /* Hoja 8: mecanismos de Claude Code                                  */
  /* ------------------------------------------------------------------ */

  let fase = "Todas";
  function pintarMecanismos() {
    $("#filtro-fases").innerHTML = ["Todas", ...FASES].map((f) =>
      `<button type="button" class="chip" aria-pressed="${f === fase}" data-f="${f}">${f}</button>`).join("");
    const lista = MECANISMOS.filter((m) => fase === "Todas" || m.f.includes(fase));
    $("#mecanismos").innerHTML = lista.map((m) => `
      <li class="mec" data-tipo="${m.tipo}">
        <div class="mec-cab"><h3>${m.n}</h3><span class="mec-tipo">${TIPO_MEC[m.tipo]}</span></div>
        <p>${m.t}</p>
      </li>`).join("");
  }
  $("#filtro-fases").addEventListener("click", (ev) => {
    const b = ev.target.closest(".chip");
    if (!b) return;
    fase = b.dataset.f;
    pintarMecanismos();
    $(`.chip[data-f="${fase}"]`).focus();
  });
  pintarMecanismos();

  /* ------------------------------------------------------------------ */
  /* Hoja 9: orquestación de agentes                                    */
  /* ------------------------------------------------------------------ */

  let pasoOrq = 0;
  function pintarOrquesta() {
    const p = ORQ_PASOS[pasoOrq];
    $("#orquesta-mapa").innerHTML = [1, 2, 3].map((fila) => `
      <div class="orq-fila orq-fila-${fila}">${ORQ_NODOS.filter((n) => n.fila === fila).map((n) =>
        `<div class="orq-nodo ${p.a.includes(n.id) ? "es-activo" : ""}" data-id="${n.id}"><strong>${n.n}</strong><span>${n.s}</span></div>`).join("")}</div>`).join("");
    $("#orq-cuenta").textContent = `Paso ${pasoOrq + 1} de ${ORQ_PASOS.length}`;
    $("#orq-texto").innerHTML = `<h3>${p.t}</h3><p>${p.d}</p>${p.puerta ? `<p class="sello" data-estado="humano">${p.puerta}</p>` : ""}`;
    $("#orq-ant").disabled = pasoOrq === 0;
    $("#orq-sig").disabled = pasoOrq === ORQ_PASOS.length - 1;
  }
  $("#orq-ant").addEventListener("click", () => { pasoOrq = Math.max(0, pasoOrq - 1); pintarOrquesta(); });
  $("#orq-sig").addEventListener("click", () => { pasoOrq = Math.min(ORQ_PASOS.length - 1, pasoOrq + 1); pintarOrquesta(); });
  pintarOrquesta();

  /* ------------------------------------------------------------------ */
  /* Hoja 10: agenda                                                    */
  /* ------------------------------------------------------------------ */

  function pintarAgenda(i) {
    $("#agenda-barra").innerHTML = AGENDA.map((b, k) => `
      <button type="button" role="tab" class="bloque ${b.decide ? "es-decision" : ""} ${b.a - b.de < 6 ? "es-corto" : ""}" style="flex-grow:${b.a - b.de}" aria-selected="${k === i}" data-i="${k}" aria-label="${b.n}, minutos ${b.de} a ${b.a}">
        <span class="bloque-nombre">${b.n}</span><span class="bloque-min">${b.de}</span></button>`).join("") + `<span class="agenda-fin">45</span>`;
    const b = AGENDA[i];
    $("#agenda-detalle").innerHTML = `
      <p class="agenda-rango">Minutos ${b.de} a ${b.a}</p>
      <h3>${b.n}</h3>
      <div class="agenda-cols"><div><h4>Qué pasa</h4><p>${b.que}</p></div><div><h4>Qué mirar</h4><p>${b.mirar}</p></div></div>
      ${b.decide ? `<p class="sello" data-estado="humano">Aquí decide una persona</p>` : ""}`;
  }
  $("#agenda-barra").addEventListener("click", (ev) => {
    const b = ev.target.closest(".bloque");
    if (!b) return;
    pintarAgenda(Number(b.dataset.i));
    $(`.bloque[data-i="${b.dataset.i}"]`).focus();
  });
  pintarAgenda(2);

  /* ------------------------------------------------------------------ */
  /* Hoja 11: copiar la instrucción                                     */
  /* ------------------------------------------------------------------ */

  $("#btn-copiar").addEventListener("click", async () => {
    const boton = $("#btn-copiar");
    const texto = $("#prompt-inicial").textContent.trim();
    try {
      await navigator.clipboard.writeText(texto);
      boton.textContent = "Copiada";
    } catch {
      const sel = window.getSelection();
      const rango = document.createRange();
      rango.selectNodeContents($("#prompt-inicial"));
      sel.removeAllRanges();
      sel.addRange(rango);
      boton.textContent = "Seleccionada: copia con Ctrl+C";
    }
    setTimeout(() => (boton.textContent = "Copiar"), 2500);
  });

  /* ------------------------------------------------------------------ */
  /* Hoja 12: preguntas frecuentes                                      */
  /* ------------------------------------------------------------------ */

  const plano = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  function pintarFaq(filtro = "") {
    const f = plano(filtro.trim());
    const lista = FAQ.map((q, i) => ({ ...q, i })).filter((q) => !f || plano(q.p + " " + q.r).includes(f));
    $("#faq").innerHTML = lista.map((q) => `
      <li>
        <button type="button" class="faq-p" aria-expanded="false" aria-controls="faq-${q.i}">${q.p}</button>
        <div class="faq-r" id="faq-${q.i}" hidden><p>${q.r}</p></div>
      </li>`).join("");
    $("#faq-vacio").hidden = lista.length > 0;
  }
  $("#faq").addEventListener("click", (ev) => {
    const b = ev.target.closest(".faq-p");
    if (!b) return;
    const abierto = b.getAttribute("aria-expanded") === "true";
    b.setAttribute("aria-expanded", String(!abierto));
    $(`#${b.getAttribute("aria-controls")}`).hidden = abierto;
  });
  $("#faq-filtro").addEventListener("input", (ev) => pintarFaq(ev.target.value));
  pintarFaq();

  marcar(0);
})();
