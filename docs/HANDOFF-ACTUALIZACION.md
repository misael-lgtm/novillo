# CRM Wayfarer: todo lo que se hizo después del HANDOFF (1/10 al 5/10/2026)

Esto va **después** de `docs/HANDOFF.md`, que se pasó cuando estaba mergeado hasta el PR #10 (modo oscuro y estética). Este archivo junta todo lo que vino después: los **PRs #11 a #28** y los cambios hechos directo en la base de producción.

**Cómo leerlo:**
- **Primero** "Estado actual". Es lo que vale hoy.
- **Después**, si hace falta el detalle, las secciones 1 a 19. Están en orden de cómo se hicieron, y algunas reglas se cambiaron más adelante; cada sección dice si quedó reemplazada.

---

## Estado actual (5/10/2026)

### Producción y forma de trabajo
- `main` = `1243c7c` (merge del PR #28). Vercel publica solo desde `main`.
- El status "Vercel" del commit se ve con `gh api repos/misael-lgtm/novillo/commits/<sha>/status`.
- vercel.app y tiendanube.com/github.io están bloqueados por el proxy del contenedor, así que **no se puede mirar la app en producción desde acá**.
- **Rama de trabajo:** `claude/awesome-gauss-1hybhb`. Siempre se trabajó igual: commit, PR a `main`, merge. El usuario no revisa los PRs: quiere que quede publicado.
- **Migraciones:** se aplican en producción con la herramienta de Supabase `apply_migration` (proyecto `hhjkhhtqueaprjyviufb`) **antes** de mergear el código que las usa. El archivo también va en `supabase/migrations/`.
  - Ya aplicadas: **0001 a 0009**.
  - Nuevas en este tramo:

| Migración | Qué agrega |
|---|---|
| 0004 | notas en la tarjeta |
| 0005 | objetivos |
| 0006 | `month_sales_tienda`, ya no se usa |
| 0007 | avatar |
| 0008 | promo bancaria |
| 0009 | clientes de Tiendanube |

### Qué hace hoy el CRM (lo nuevo desde el HANDOFF)

**Tablero**
- Mover muchas tarjetas: "☑️ Seleccionar" (§2) y "Pasar todas a…" por columna (§3).
- Compró y Sin causa muestran todo, de a 50, con "Ver más" (§3).
- Botón **"✏️ Nota"** en cada tarjeta; la última nota se ve en la tarjeta (§7).

**Clientes**
- Una tarjeta activa por cliente: los duplicados se archivaron (§1.2).
- El mail del contacto nuevo se pide pero es **opcional** (§2.3, cambiado por el PR #13).
- Un cliente puede tener **solo mail**: alcanza con IG, celular o mail (§19).
- Importación de **clientes de Tiendanube** con un botón en `/tiendanube` (§19). **Falta que el usuario la corra.**

**Pedidos**
- **Promo bancaria** opcional al pasar a Compró y en "Datos del pedido": BNA, Provincia, Naranja, BBVA, Galicia (§18).

**Objetivos del mes** (barra arriba de todas las páginas; carga en Equipo, solo admin)
- **Qué cuenta, con Tiendanube conectada** (§13, la regla final, que reemplaza a §10, §11 y §12):
  - solo pedidos **pagados y no cancelados** con **"off/Nombre" en las notas** del pedido (`owner_note` / `note`), por ejemplo `off/fabricio/wsp / comp ICBC`;
  - se toman por fecha de pago;
  - el vendedor sale **solo** del nombre de la marca ("Mariano" → Marian, "fabri" → Fabricio). Si el nombre no es de nadie del equipo, queda "sin asignar".
  - **No** cuentan las tarjetas del CRM.
- **Sin Tiendanube o si falla:** cuentan las tarjetas que pasaron a Compró en el mes.
- **Tiendanube:** está **conectada en producción**. El usuario confirmó que los números ahora dan bien. `/tiendanube` tiene la revisión pedido por pedido.
- **Ritmo por día** (§14): necesario = objetivo / días del mes; promedio = vendido / días transcurridos, hoy incluido.
  - Verde ≥100%, amarillo ≥80%, rojo <80%.
  - Se ve en el equipo, en cada vendedor y en "Vos".
- **Fondo de todo el CRM** con el color del ritmo **del equipo** (§15):
  - verde `emerald-50`, amarillo `amber-200`, rojo `rose-200`;
  - el usuario pidió más intensos el amarillo y el rojo.
- **Acumulado a la fecha** (§16): "deberíamos llevar / llevamos (+/−)", en el equipo y en cada vendedor.
- "Faltan N días" cuenta hoy (el 5/10 dice 27).
- **Fotito (emoji) de cada vendedor** (§17): Fabricio 👶, Marian 🥸, Bruno 🐺. Se edita en Equipo.
- **Actualización:**
  - la barra se recalcula al recargar o al guardar algo;
  - los pedidos de Tiendanube se cachean 10 minutos.

### Variables de entorno en Vercel (solo servidor)
- `TIENDANUBE_APP_ID` (45055), `TIENDANUBE_CLIENT_SECRET`, `TIENDANUBE_STORE_ID` y `TIENDANUBE_TOKEN`. Ya están cargadas: la tienda funciona.
- Opcional: `TIENDANUBE_OFF_ORIGINS`.
- `TIENDANUBE_API_URL` es **solo para pruebas** con un mock.

### Pendientes
1. **El usuario tiene que correr la importación de clientes de Tiendanube** (§19). Si aparecen errores, ver la captura que mande.
2. **Seguridad:** el `client_secret` de Tiendanube apareció en una captura del chat. Se le recomendó generar uno nuevo y reemplazarlo en Vercel. No está confirmado si invalida el token actual: hay que verificarlo antes.
3. **Unificar tarjetas con historial de compras (productos con talle)**, frenado (§8):
   - están traídas 25 de 2.208 compras de ClickUp en `imp.cerrados_info`;
   - se espera un CSV de ClickUp **con las tareas cerradas**, o un "seguí" para seguir de a una;
   - sigue sin respuesta si un "Nuevo pedido" para un cliente con tarjeta debe reusar esa tarjeta.
4. **Sin respuesta:** ¿renombrar en ClickUp el estado "cerrado" a "Compró"?
5. **Opcionales:**
   - README desactualizado;
   - borrar `public.clickup_import` y el schema `imp` (ojo: `imp.cerrados_info` se usa para el punto 3);
   - la columna "Hablar de nuevo", que está vacía;
   - una búsqueda en el servidor para las columnas finales.

### Cómo probar localmente (el contenedor se reinicia seguido)
- `bash /var/tmp/e2e/up-off.sh` levanta todo, si `/var/tmp/e2e` sigue existiendo: postgres, la base con todas las migraciones, PostgREST, el gateway, el Tiendanube de mentira (`tnmock.mjs`, puerto 4010), Next y datos de ejemplo.
- Esos scripts **no están en el repo**. Si se perdieron, ver `HANDOFF.md` §8 para rearmarlos.
- **Trampas:**
  - después de agregar una columna, correr `notify pgrst, 'reload schema'`;
  - borrar `.next/cache/fetch-cache` al cambiar el mock;
  - `pkill -f` con un patrón que aparezca en la misma línea de comando mata al propio shell;
  - en Playwright, esperar a que la página esté hidratada antes de elegir opciones en un `<select>`.

---

## 1. Cambios en la base de producción (por SQL, a pedido del usuario)

Ninguno de estos cambios tiene una migración en `supabase/migrations/`: son cambios de datos, no de esquema. Todo es reversible porque se archivó, no se borró. En el CRM no se borra nada: hay un trigger `prevent_delete`.

### 1.1 "Hablar de nuevo" → "Más adelante"

El usuario pidió vaciar "Hablar de nuevo".

- Se movieron los 2 pedidos que había: **#8459** (@karinacarr76, Fabricio) y **#8584** (+5492234394707, Misael).
- Se hizo lo mismo que hace la app al mover:
  - se cerraron (`done_at`) sus tareas automáticas viejas;
  - se creó para cada uno la tarea "Volver a contactar (#N)" con vencimiento el 31/10/2026, asignada al vendedor y con `auto_stage='mas_adelante'`.
- **Ojo:** `tasks.created_by` es NOT NULL y no tiene default útil desde SQL, así que se cargó `created_by='misael@wayfarerarg.com'`.
- La columna "Hablar de nuevo" **sigue existiendo** en el tablero, vacía. El usuario no pidió sacarla.

### 1.2 Limpieza de duplicados: una tarjeta activa por cliente

El usuario pidió "borrá duplicados y dejá siempre la mejor tarjeta; la mejor es la que ya compró", y después "sí, una sola".

**Antes:** 224 clientes tenían más de un pedido activo, con 259 tarjetas de más. No había clientes duplicados: IG y celular tienen índice único, así que los duplicados eran **pedidos** del mismo cliente.

**Paso 1** (134 archivadas, `archived_at = now()`):
- Si el cliente tenía alguna compra (`compro`), se archivó todo lo que no era compra: 132 tarjetas de "Sin causa".
- Si no tenía compras, quedó la más avanzada y reciente: 2 clientes con dos "Enviar nuevamente" cada uno, y se archivó la más vieja.
- Orden usado para elegir: `(stage='compro') desc, (stage<>'sin_causa') desc, stage_changed_at desc, number desc`.
- Se archivaron también sus 2 tareas abiertas (`tasks.archived_at`).

**Paso 2** (125 archivadas):
- De los 110 clientes que compraron varias veces (en fechas distintas, o sea ventas reales), quedó **solo la compra más reciente** y se archivaron las 125 compras viejas.
- No tenían tareas abiertas.

**Resultado** (verificado): **9.542 clientes = 9.542 tarjetas activas**, ningún cliente con más de una.

| Etapa | Tarjetas activas |
|---|---|
| Compró | 2.083 |
| Sin causa | 7.415 |
| Enviar nuevamente | 21 |
| Interesado | 16 |
| Más adelante | 3 |
| Promo del finde | 2 |
| Avanzado | 1 |
| Esperando pago | 1 |

**Consecuencias:**
- Si se cuentan ventas con `stage='compro' and archived_at is null`, da 2.083 y no 2.208. Para contar todas las ventas históricas, **no** hay que filtrar por `archived_at`.
- Lo archivado se ve en gris en la ficha del cliente (`clientes/[id]` muestra los archivados con `opacity-50` y la etiqueta "Archivado") y en `/archivo` (últimos 100).
- **Para revertir:** filtrar por `archived_at` de 1/10/2026 alrededor de las 19:3x UTC y poner `archived_at = null`. Ojo, que pueden haberse archivado otras cosas a mano después.

> El usuario **no** quiere tarjetas de más por cliente. Si se agrega algo que crea pedidos en lote (por ejemplo, otra importación), hay que mantener "una tarjeta activa por cliente".

---

## 2. PR #11: seleccionar y mover muchas tarjetas + mail obligatorio

### 2.1 Modo selección en el tablero (`src/components/Board.tsx`)

- **Botón "☑️ Seleccionar":** está en la barra de arriba, al lado del buscador. Cuando está activo dice "Listo".
- **Mientras se selecciona:**
  - Las tarjetas se renderizan con `SelectCard`: un `<button role="checkbox">` que envuelve a `CardFace` con `asLink={false}`, así tocarla la elige y no abre el pedido.
  - En ese modo no hay arrastrar y soltar.
  - Cada columna tiene "Elegir todas (N)" / "Desmarcar todas". N es la cantidad de tarjetas **cargadas** de esa columna.
- **Barra fija abajo:** clase `card fixed inset-x-4 bottom-20 md:bottom-4 z-40`. En el celu queda arriba de la barra de navegación.
  - Contenido: "N elegidos", un `<select aria-label="Pasar a">` y los botones "Mover" y "Desmarcar".
  - Si la etapa elegida es "Sin causa", aparece un input "Motivo (para los que no tienen)".
- **Al mover:**
  - Pide `confirm()`.
  - Llama a `moveOrders({ orderIds }, etapa, motivo)`.
  - Actualiza el estado local con los ids que devolvió el servidor y muestra el mensaje en un banner verde (`notice`).
- `CardFace` ahora acepta `asLink` (por defecto `true`) y usa el helper `Wrap`, que es un `Link` o un `div`.

### 2.2 Server action `moveOrders` (`src/app/actions.ts`)

Firma final, después del PR #12:

```ts
moveOrders(from: { orderIds: string[] } | { fromStage: string }, stage: string, cancelReason?: string)
  : Promise<ActionResult<{ moved: string[] }>>
```

- **Si recibe `orderIds`:** lee esos pedidos de a 200 (`chunks()`), solo los no archivados y que no estén ya en la etapa destino.
- **Si recibe `fromStage`:** lee **toda** la etapa, paginando de a 1000 (el máximo de filas de la API de Supabase), ordenando por `id`.
- **Para cada pedido aplica `missingForStage`**, la misma regla que al mover de a uno:
  - El que no cumple **no se mueve** y queda en `skipped`. El mensaje lista hasta 10 números: "N no se movieron porque les faltan datos (#…)".
  - Para `sin_causa`, a los pedidos sin `cancel_reason` se les pone el motivo enviado. Si no se manda motivo, esos quedan sin mover.
- **Updates:** de a 200 ids.
- **Tareas:** `createFollowUps(moved, target)`, en lote y de a 200. Cierra las tareas automáticas abiertas de esos pedidos y crea la de seguimiento de la etapa (`STAGES[].followUp`).
- **Mensaje cuando no se mueve ninguno:** "No se movió ninguno a X".
- `createFollowUp` (singular) ahora llama a `createFollowUps`.
- Nuevo helper `chunks(xs, size=200)`.

### 2.3 Mail para contactos nuevos (después pasó a opcional, PR #13)

> **Actualización 2/10:** el usuario pidió que se pida pero **no sea obligatorio**. Ya no existe el error "Poné el mail" y el campo no tiene `required`; solo se valida el formato si lo ponen. Lo que sigue describe la versión original.

- **Formulario** (`src/components/NewOrderForm.tsx`, en la sección "Es un cliente nuevo"): nuevo campo **Mail** (`name="new_email"`, `type="email"`, obligatorio). El texto de ayuda dice "Mail siempre, y además Instagram o celular."
- **Servidor** (`createOrder` en `actions.ts`):
  - Si el cliente es nuevo y falta el mail, devuelve "Poné el mail"; si está mal escrito, "Mail inválido. Ej: juana@gmail.com".
  - Lo guarda en minúsculas.
  - La regex se movió a la constante `EMAIL_RE`, que también usa `updateCustomer`.
- `CustomerInput` tiene `email?`. `findOrCreateCustomer` hace dos cosas:
  - lo inserta junto con el cliente nuevo;
  - si el cliente ya existía (por IG o celular) y **no tenía mail**, se lo completa (`.is("email", null)`).
- **No** es obligatorio en la base: no hay CHECK, porque los ~9.500 clientes importados de ClickUp no tienen mail.
- En la ficha del cliente (`CustomerEditForm`) el mail sigue siendo **opcional**.
- El usuario fue avisado de que a muchos clientes de IG les puede faltar el mail. Si pide que sea opcional, alcanza con sacar la validación en `createOrder` y el `required` del campo.

---

## 3. PR #12: "Pasar todas a…" por columna + Compró/Sin causa completos

### 3.1 Compró y Sin causa muestran todo (antes, solo los últimos 14 días)

El usuario quiere ver todos esos contactos en el tablero.

- **`src/app/(app)/tablero/page.tsx`** hace tres consultas en paralelo:
  - Etapas abiertas: todas las no archivadas, `limit 500`, ordenadas por `stage_changed_at` ascendente.
  - Por cada etapa final (`FINAL_STAGES = compro, sin_causa`): las primeras `FINAL_PAGE` (50) por `stage_changed_at` **descendente**, con `count: "exact"`.
  - Le pasa al `Board` `initialRemaining = { compro: total-50, sin_causa: total-50 }`.
- **`src/lib/queries.ts`:** `export const FINAL_PAGE = 50`.
- **Nueva server action `loadMoreOrders(stage, offset)`:** trae la siguiente página de 50.
- **Board:**
  - Lleva el estado `remaining` y `fetched` por etapa (`countByStage`).
  - Al final de la columna muestra el botón "Ver más (quedan N)". Al agregar tarjetas descarta las repetidas por id.
  - El contador de la columna es `items.length + remaining` (el total real, con formato es-AR, por ejemplo "7.415"). Si hay filtro ("Solo los míos" o búsqueda), muestra solo `items.length`.
  - En las etapas finales las tarjetas se ordenan de más nueva a más vieja; en las abiertas, de más vieja a más nueva, para atender primero las que esperan hace más.
- **Limitaciones conocidas:**
  - El buscador del tablero y "Elegir todas" solo cubren las tarjetas **cargadas**. Para buscar un contacto puntual: Clientes.
  - Mover una tarjeta de a una llama a `refresh()` (revalidatePath), que recarga el tablero y pierde las páginas extra que se cargaron con "Ver más".

### 3.2 "Pasar todas a… →" en cada columna

- **Botón** arriba de cada columna, fuera del modo selección, solo si la columna tiene tarjetas.
- **Abre `src/components/MoveAllDialog.tsx`** (usa `Modal` de `./ui`):
  - "Vas a mover las N tarjetas de X. ¿A qué etapa?" con un `<select aria-label="Etapa nueva">` sin la etapa de origen.
  - Si el destino es Sin causa, pide motivo (`required`).
  - Si el destino es Compró o Esperando pago, avisa que las que no tengan monto (o medio de pago) se quedan donde están.
  - El botón dice "Mover N".
- Llama a `moveOrders({ fromStage }, destino, motivo)`, que mueve la **etapa entera, incluidas las tarjetas que no están cargadas**, y después `router.refresh()`.
- N es el total real de la columna (cargadas + `remaining`).

---

## 4. Cómo se probó (sesión anterior)

- `npx tsc --noEmit` y `npx vitest run` (54 tests) OK.
- **Playwright contra la base local** (ver `HANDOFF.md` §8 para levantarla).
  - Arranque de la base local: postgres en `/var/tmp/crmpg` (puerto 5439) se inicia con `su postgres -s /bin/bash -c "/usr/lib/postgresql/16/bin/pg_ctl -D /var/tmp/crmpg/data -l /var/tmp/crmpg/log -o '-k /var/tmp/crmpg -p 5439' start"`. Después `bash /var/tmp/e2e/reset.sh`, `node /var/tmp/e2e/gateway.mjs &` y `next dev`.
  - Los scripts de `/var/tmp/e2e/` son del contenedor efímero y **no están en el repo**.
  - En la base local tampoco se puede `delete`: para empezar de cero se usa `reset.sh`.
- **Casos verificados:**
  - Elegir todas (4) → Más adelante; tareas creadas.
  - Compró con 2 de 4 sin monto: se movieron 2 y el mensaje avisó de las otras 2.
  - Sin causa con motivo.
  - Elegir de a una y "Listo".
  - Mail: sin mail no crea el contacto; con mail lo guarda en minúsculas.
  - Celu (390px).
  - Con 1.300 pedidos:
    - Sin causa trae 50, el contador muestra "1.199" y "Ver más" trae 50 más;
    - "Pasar todas" con las 101 de Interesado;
    - "Pasar todas" con las 1.199 de Sin causa, cuando solo había 100 cargadas;
    - Compró sin monto: no movió ninguna.
- **Trampas de los tests:**
  - `getByLabel("Pasar a")` choca con el botón del tema ("Pasar a modo oscuro"): usar `{ exact: true }`.
  - `[name=description]` choca con `<meta name="description">`: usar `textarea#description`.
  - Crear un pedido **no redirige**: se queda en `/pedidos/nuevo` y muestra un mensaje.

---

## 5. Pendientes y preguntas abiertas (de ese momento; los vigentes están en "Estado actual")

- **Sin respuesta del usuario:** ¿cambiar también en **ClickUp** el nombre del estado "cerrado" por "Compró"? (En el CRM ya se llama Compró.)
- **Confirmar** que la publicación del PR #12 en Vercel terminó bien. No se pudo ver desde el contenedor: el proxy bloquea vercel.app.
- **Opcionales que ya estaban en el HANDOFF:**
  - las 92 ventas de ClickUp que se saltearon por no tener contacto;
  - borrar `public.clickup_import` y el schema `imp`;
  - actualizar el README (todavía describe las 5 etapas viejas);
  - el artifact viejo `app-vendedores`.
- **Posibles mejoras** (no pedidas):
  - sacar la columna vacía "Hablar de nuevo" si el usuario ya no la usa;
  - una búsqueda en el servidor para las columnas finales.

## 6. Recordatorios para trabajar con el usuario (Misael)

- Responder siempre en **castellano rioplatense**, corto y concreto. El usuario no es programador.
- Pide cosas cortas y a veces ambiguas ("seleccionar toda la lista", "sigo sin verlo"). Una captura suele aclarar más que preguntar.
- Antes de cambios grandes en datos de producción, mostrar los números ("son 134, ninguna compra") y hacerlo de forma reversible: archivar, nunca borrar.
- No guardar la contraseña de la base que haya pegado el usuario. No poner la anon key en el código.


---

## 7. PR #14 (5/10): notas en la tarjeta del tablero

- **Pedido del usuario:** "que puedan escribir en la tarjeta los chicos".
- **Botón "✏️ Nota"** en cada tarjeta (al lado de "Pasar a…"). Abre un textarea en la misma tarjeta.
  - Enter guarda, Shift+Enter hace un salto de línea y Esc cancela.
  - Los botones y el textarea frenan el `pointerdown` y el `touchstart`, así no arrancan un arrastre.
- **Cómo se ve la nota:** la tarjeta muestra la **última nota** en un recuadro ámbar: "💬 texto — Quién, hace N días".
- **Server action:** `addCardNote(orderId, message)` envuelve a `addNote`, así que la nota queda en `activity_log` como `kind='note'`, igual que en la página del pedido.
- **Migración `0004_card_notes.sql`** (ya aplicada en producción con `apply_migration` y verificada):
  - columnas nuevas `orders.last_note`, `last_note_at` y `last_note_by`;
  - trigger `activity_last_note`, que copia ahí cada nota nueva de un pedido, venga de la tarjeta o de la página del pedido, salvo las "Importado de ClickUp…";
  - `log_changes()` ignora esas columnas para no ensuciar el historial;
  - se rellenaron las notas que ya había (6 pedidos).
- **Probado con Playwright local:**
  - escribir y guardar, y que siga al recargar;
  - una nota escrita en la página del pedido también aparece en la tarjeta;
  - el historial no suma entradas "updated";
  - arrastrar sigue funcionando.

## 8. Unificar tarjetas con historial de compras (EN CURSO, frenado)

- **Pedido del usuario:** una tarjeta por cliente, con una descripción que diga qué productos compró (con talles) y cuánto lleva vendido.
- **Lo que hay:**
  - Ya hay una tarjeta activa por cliente (ver §1.2).
  - Las compras importadas de ClickUp dicen solo "Compra importada de ClickUp".
  - El producto y el talle están en cada tarea de ClickUp: en `text_content` (por ejemplo "perth L") y en los custom fields "Informacion de contacto" (familia, por ejemplo "alaska" o "glasgow") y "Modelo del producto".
  - El listado de ClickUp (`filter_tasks`) **no** trae la descripción. Hay que pedir las tareas de a una con `clickup_get_task` e `include: ["custom_fields"]`, y no hay operador en lote.
- **Montos:** ClickUp **no tiene montos**. El "total vendido" solo puede salir de lo cargado en el CRM. Se le avisó al usuario.
- **Avance:**
  - Tabla `imp.cerrados_info(task_id, ref, info, modelo, contenido)` con **25 de 2.208** compras.
  - Las pendientes salen con: `imp.cerrados c join orders o on o.source_ref=c.ref and o.source='clickup' where not exists (select 1 from imp.cerrados_info i where i.task_id=c.task_id)`.
- **Esperando al usuario:**
  - que exporte de ClickUp un CSV **con las tareas cerradas incluidas**. El CSV de antes (`public.clickup_import`) no tiene ninguna cerrada;
  - o que diga "seguí" para seguir de a una (unas 2 a 3 horas).
- **Sin respuesta:** si al cargar un "Nuevo pedido" para un cliente con tarjeta se reusa esa tarjeta en vez de crear otra.


## 9. PR #15 (5/10): objetivos del mes

- **Pedido del usuario:** "un contador de cómo venimos con el objetivo arriba del CRM y uno por vendedor; yo cargo manual por mes".
- **Barra arriba de todas las páginas** (`src/components/GoalBar.tsx`, en `(app)/layout.tsx` debajo del `Nav`):
  - Muestra "🎯 Objetivo de octubre de 2026", una barra de progreso, "$ X de $ Y · N% · K ventas · faltan D días (hoy cuenta: el 5/10 faltan 27; el último día dice "último día")" y "Vos: N%" si el que mira tiene objetivo.
  - Es un `<details>`: al tocarlo se abre la lista por vendedor con su barra (verde cuando llega al 100%).
  - Si el mes no tiene objetivo, el admin ve un aviso con link a `/equipo#objetivos` y los demás no ven nada.
- **Carga** (`GoalsForm` en `src/components/Team.tsx`, en `/equipo`, solo admin):
  - Se elige el mes (`?mes=YYYY-MM`) y se cargan el objetivo del equipo y el de cada vendedor, en pesos.
  - Si un campo queda vacío, se borra ese objetivo.
  - Si no hay objetivo del equipo, se usa la suma de los vendedores.
  - Server action `saveGoals`.
- **Cómo se mide** (función SQL `month_sales(p_month)`): pedidos con `stage='compro'` y `stage_changed_at` dentro del mes en hora argentina, agrupados por `assigned_to`, sumando `total`.
  - Incluye los archivados.
  - Si una tarjeta sale de Compró, deja de contar.
- **Migración `0005_monthly_goals.sql`**, ya aplicada en producción:
  - tabla `monthly_goals(month, scope, amount)`, con `scope` = `'equipo'` o el email del vendedor;
  - RLS: leen todos los del equipo; insert, update y delete solo el admin.
- **Lógica nueva** en `src/lib/goals.ts`: `monthStart`, `monthLabel`, `getGoalSummary` y `percent`.
- **Board:** el alto de las columnas pasó a `max-h-[calc(100dvh-25rem)] md:max-h-[calc(100dvh-19rem)]` para que entre la barra.
- **Estado al aplicarlo (5/10):** octubre ya tenía 12 ventas cargadas en el CRM, por $2.087.697. Todavía no hay objetivos cargados: los carga el usuario.
- **Probado con Playwright local:**
  - aviso al admin cuando falta el objetivo;
  - un monto inválido no guarda nada;
  - guardar, ver los porcentajes y el "Vos";
  - vaciar un monto saca ese objetivo y otro mes arranca vacío;
  - una vendedora ve la barra pero no entra a Equipo;
  - el tablero sigue entrando en 900px.


## 10. PR #17 (5/10): ventas de la tienda online (Tiendanube) en el objetivo — reemplazado por §13

- **Pedido del usuario:** que el objetivo cuente las ventas de la tienda y no solo lo cargado en el CRM.
- **Decisiones del usuario:**
  - conectar con la API de Tiendanube, no cargar el número a mano;
  - contar cada venta **una sola vez**.
- **Regla de conteo:**
  - **Objetivo del equipo** = CRM (Compró del mes) − CRM con `channel='tienda_online'` + pedidos de Tiendanube del mes.
  - **Objetivo de cada vendedor:** sigue contando solo sus tarjetas, incluidas las de canal Tienda online.
  - Si la tienda no está conectada o da error, el equipo usa solo el CRM y la barra avisa del error.
- **`src/lib/tiendanube.ts`:**
  - `storeSalesForMonth(month)` hace `GET {API}/{store_id}/orders`, con:
    - `created_at_min` = día 1 a las 00:00 -03:00 y `created_at_max` = fin de mes;
    - `payment_status=paid`, `status=any`, `per_page=200`, paginando;
    - el header `Authentication: bearer TOKEN` (así lo pide Tiendanube) y un `User-Agent` "Wayfarer CRM (…)".
  - Saltea los `cancelled` y suma `total`, que incluye el envío.
  - Un 404 se toma como página vacía. Se cachea 10 minutos (`next.revalidate=600`).
  - `exchangeCode(code)` hace `POST https://www.tiendanube.com/apps/authorize/token`.
  - `TIENDANUBE_API_URL` existe **solo para pruebas** con un mock.
- **Variables de entorno en Vercel** (solo servidor; documentadas en `.env.example`): `TIENDANUBE_APP_ID`, `TIENDANUBE_CLIENT_SECRET`, `TIENDANUBE_STORE_ID` y `TIENDANUBE_TOKEN`.
- **Página `/tiendanube`** (solo admin, con acceso desde Equipo, "🛒 Tienda online"):
  - Muestra el estado de la conexión, o el paso a paso para crear la app en partners.tiendanube.com: permiso de lectura de órdenes y redirect `https://wayfarer-crm.vercel.app/tiendanube`.
  - Pide cargar APP_ID y CLIENT_SECRET, y después muestra el botón "Autorizar en mi tienda".
  - Cuando Tiendanube vuelve con `?code`, la página hace el canje y **muestra en pantalla STORE_ID y TOKEN** para que el admin los copie a Vercel y haga Redeploy. El token no se guarda en la base.
- **Migración `0006_store_sales.sql`:** `month_sales_tienda(p_month)`. **Ya aplicada en producción.**
- **Barra:** en "Ver detalle" se muestra "Incluye la tienda online: $X (N pedidos pagados)…" o el aviso de error.
- **Ojo:** no se pudo leer la documentación oficial (la red del contenedor bloquea tiendanube.github.io), así que se armó con lo conocido de la API v1. Si al conectar algo falla, el error queda visible en `/tiendanube` y en la barra.
- **Probado con Playwright y un Tiendanube de mentira** (`/var/tmp/e2e/tnmock.mjs`, no está en el repo):
  - la suma da 70% y no hay doble conteo;
  - excluye los cancelados;
  - el vendedor sigue con su tarjeta;
  - los parámetros, el header y el User-Agent son los esperados;
  - con token malo cae a solo CRM y avisa;
  - sin conectar, muestra el paso a paso.
- **Estado:** el usuario tiene que crear la app en Tiendanube y cargar las variables. Todavía **no está conectada**.


## 11. PR #18 (5/10): los objetivos cuentan solo las ventas off de Tiendanube — reemplazado por §13

- **Qué pidió el usuario**, corrigiendo el §10: "para el CRM, que tome las ventas de off" (eligió *pedidos manuales en Tiendanube*), y "lo mismo para los vendedores".
- **Regla nueva**, con Tiendanube conectada:
  - **Equipo** = suma de los pedidos pagados del mes con `storefront` en `OFF_ORIGINS` (por defecto `form`, los pedidos manuales), sin cancelados.
  - **No cuentan:** las compras en la web (`store`) y **tampoco las tarjetas del CRM**.
  - **Cada vendedor**, en este orden:
    1. su nombre (el primer nombre, sin importar tildes ni mayúsculas) aparece en `owner_note`/`note` del pedido;
    2. si no, el celular (`contact_phone`/`customer.phone`, normalizado) o el mail del pedido coincide con un cliente del CRM, y va al `assigned_to` de su tarjeta más reciente no archivada;
    3. si no, queda "sin asignar": suma solo al equipo y la barra lo muestra con la sugerencia de poner el nombre en la nota.
  - **Sin Tiendanube** (o si falla): todo sigue como antes, con Compró del CRM.
- **`TIENDANUBE_OFF_ORIGINS`** (variable de entorno opcional, ej. `form,pos`) permite cambiar qué orígenes cuentan **sin tocar código**.
  - Ojo: que los pedidos manuales tengan `storefront='form'` es lo que se sabe de la API, pero **no está verificado con la tienda real**.
  - `/tiendanube` muestra los pedidos pagados del mes **por origen**, con ✔ en los que cuentan. Con eso se confirma o corrige.
- **Código:**
  - `storeSalesForMonth` devuelve `{ off: TnSale[], byOrigin }`.
  - La asignación está en `attributeStoreSales` (`src/lib/goals.ts`).
  - `getGoalSummary` devuelve también `unassigned`.
- `month_sales_tienda` (migración 0006) **ya no se usa**. Se dejó en la base: no molesta.
- **Probado con Playwright y el Tiendanube de mentira:**
  - una compra web, tres manuales (una con "Marián" en la nota, una con el celular de un cliente de Bruno y una sin datos) y una cancelada;
  - resultado: equipo $160.000 (16%), Marian 10%, Bruno 80% y $30.000 sin asignar;
  - la venta de Misael cargada solo en el CRM ya no cuenta;
  - `/tiendanube` muestra el detalle por origen.
- **Estado:** el usuario estaba conectando la tienda. Tiendanube le mostró un `curl` con el `code` en vez de redirigir.
  - Se le indicó abrir `https://wayfarer-crm.vercel.app/tiendanube?code=…` dentro de los 5 minutos, con APP_ID y CLIENT_SECRET ya cargados en Vercel.
  - El `client_secret` quedó visible en una captura del chat: se le recomendó regenerarlo después de conectar.


## 12. PR #19 (5/10): marca "OFF/Nombre" — ajustado en §13

- **Cómo marcan los chicos sus ventas en Tiendanube:** "OFF/Mariano", "OFF/Fabricio", etc.
- **Regla `OFF_MARK`** (`/\bOFF\s*[\/|\-]\s*(nombre)/i`): se busca en `owner_note`, `note`, `customer.name`, `contact_name` y `billing_name`.
- **Es venta off** todo pedido pagado y no cancelado que tenga la marca, venga de donde venga, más los de origen manual (`OFF_ORIGINS`, por defecto `form`).
- **Vendedor:** sale del nombre de la marca, comparando el principio sin tildes y con al menos 4 letras ("Mariano" → Marian, "Fabri" → Fabricio).
  - Si el nombre no está en el equipo (ej. "Brian"), se sigue con las otras reglas: nombre en la nota, después celular o mail del cliente del CRM, y si nada sirve, "sin asignar".
- **`/tiendanube`** resume "Ventas off que cuentan: $X (N pedidos, K con OFF/Nombre)" y debajo muestra todos los pedidos pagados por origen.
- **Probado con el mock:**
  - "OFF/Mariano" en el nombre del cliente de una compra web → Marian;
  - "OFF - bruno" en la nota → Bruno;
  - "OFF/Brian" y un manual sin datos → sin asignar;
  - la compra web sin marca y el cancelado no cuentan.


## 13. PR #20 (5/10): solo "off/Nombre" en las notas, y revisión pedido por pedido

- **Lo que reportó el usuario, ya con la tienda conectada en producción:** el CRM mostraba más de $6.000.000 vendidos y lo real era unos $4.700.000. La diferencia estaba toda en Fabricio; Mariano y Bruno daban bien.
- **Ejemplo real de cómo cargan:** nota del vendedor `off/fabricio/wsp / comp ICBC`.
- **Causa probable:**
  1. Se contaban también los pedidos de origen manual (`form`) **sin** marca.
  2. Se asignaban "por cliente" (celular o mail de una tarjeta del CRM). Fabricio tenía muchas tarjetas importadas de ClickUp, así que se llevaba ventas ajenas.
- **Regla final:**
  - **Solo** cuenta un pedido pagado y no cancelado con `off/Nombre` en `owner_note` o `note`. Ya no se mira el resto del pedido.
  - Se toma por **fecha de pago** (`paid_at`; si no tiene, `created_at`) dentro del mes. Se piden los pedidos con `updated_at_min` = día 1, así entran los creados antes y cobrados este mes.
  - El vendedor sale **solo** del nombre de la marca. Si no coincide con nadie del equipo, queda "sin asignar". Ya no hay asignación por cliente.
- **`/tiendanube` → "Revisar pedido por pedido":** tabla con #, fecha, marca, monto y ✔ vendedor, o ✗ motivo: pago pendiente, cancelado, sin "off/Nombre" o nombre que no es del equipo. Sirve para comparar contra lo que el usuario ve en Tiendanube.
- **`OFF_ORIGINS`:** ahora solo sirve para listar en la revisión los manuales sin marca; no los cuenta.
- **Cache:** `storeSalesForMonth` usa la caché de fetch de Next (10 minutos). En desarrollo local hay que borrar `.next/cache/fetch-cache` al cambiar el mock.
- **Pendiente:** que el usuario compare la tabla con Tiendanube. Si la diferencia sigue, revisar si su número "real" incluye el envío (se suma `total`, que incluye envío) o si filtra por fecha de creación en vez de fecha de pago.


## 14. PR #21 (5/10): color según el ritmo por día

- **Pedido del usuario:** el color tiene que depender de cómo vienen por día: verde si van igual o arriba del promedio necesario, amarillo si van hasta 20% abajo, rojo si van más de 20% abajo. Lo mismo para cada vendedor.
- **Cálculo** (`pace(line, today)` en `src/lib/goals.ts`):
  - necesario por día = objetivo / días del mes;
  - promedio = vendido / días que pasaron, **hoy incluido**;
  - `ratio ≥ 1` da verde, `≥ 0,8` da amarillo y menos que eso, rojo.
  - Tiene tests en `src/lib/goals.test.ts`; vitest corre 59 tests.
- **Barra (`GoalBar`):**
  - la barra del equipo y la de cada vendedor se pintan emerald-500, amber-400 o rose-500;
  - chip "🟢 Al día · $X/día de $Y" para el equipo;
  - "Vos" con el color de su ritmo;
  - cada vendedor muestra un punto de color y "$X/día · necesita $Y/día".
- **Ojo:** el día 1 a la mañana todos arrancan en rojo, porque hoy cuenta como día transcurrido. Si molesta, se puede no contar hoy hasta cierta hora.


## 15. PR #22 (5/10): todo el fondo del CRM con el color del ritmo

- **Pedido del usuario:** "que cambie todo el fondo del CRM por el color del objetivo", con colores suaves, para tener el objetivo siempre presente.
- **Cómo está hecho:** `GoalBar` dibuja un `div aria-hidden pointer-events-none fixed inset-0 -z-10` con `bg-emerald-50`, `bg-amber-200` o `bg-rose-200` (amarillo y rojo más fuertes, a pedido; las etiquetas en -300), según el ritmo **del equipo** (`pace(total)`).
  - Queda detrás de todo el contenido (el fondo del `body` sigue siendo `bg-stone-50`) y no bloquea clicks.
  - En modo oscuro esas clases se invierten solas a los 950, que son tonos oscuros.
- Si el mes no tiene objetivo, el fondo queda como siempre.
- Se usa el ritmo del equipo, no el de cada vendedor. Si se pide que cada uno vea el suyo, alcanza con usar `minePace ?? teamPace`.


## 16. PR #25 (5/10): acumulado a la fecha

- **Pedido del usuario:** "el acumulado diario: cuánto deberíamos venir y cuánto vamos", también abajo de cada vendedor.
- **Cálculo:** `pace()` ahora también devuelve:
  - `expected` = objetivo / días del mes × día de hoy (hoy incluido);
  - `diff` = vendido − expected;
  - `day`.
  - Hay un test nuevo; vitest corre 60.
- **Barra:** el componente `Accumulated` muestra:
  - en el equipo: "Acumulado al día N: deberíamos llevar $X · llevamos $Y (+/−$Z)", en una segunda línea dentro del `summary`;
  - en cada vendedor: "debería llevar / lleva", debajo de "$/día · necesita $/día".
  - La diferencia sale en verde si es positiva y en rojo si es negativa.


## 17. PR #26 (5/10): "fotito" de cada vendedor

- **Pedido del usuario:** una fotito al lado de cada vendedor en los objetivos.
- **Por qué emoji:** para "Freddie Mercury" no se usa una foto real (derechos de imagen), así que se usan emojis.
- **Migración `0007_member_avatar.sql`:** `team_members.avatar` (texto, hasta 16 caracteres). **Ya aplicada en producción**, con estos valores:

| Vendedor | Avatar |
|---|---|
| Fabricio | 👶 |
| Marian | 🥸 (carita con bigotes, la pidió el usuario) |
| Bruno | 🐺 |

- **Dónde se ve:** en la lista por vendedor de la barra de objetivos (al lado del punto de color) y en el chip "Vos".
- **Cómo se cambia:** el admin la edita en **Equipo**, en el cuadradito a la izquierda de cada persona. Se pega un emoji y se guarda al salir del campo (`setMemberAvatar`).
- `MEMBER_COLS` incluye `avatar` y el tipo `TeamMember.avatar` también.
- **Para probar en local:** después de agregar una columna hay que avisarle a PostgREST con `notify pgrst, 'reload schema'`.


## 18. PR #27 (5/10): promo bancaria opcional

- **Pedido del usuario:** al pasar a Compró, además de Mercado Pago / Transferencia, botones Promo BNA / Provincia / Naranja / BBVA / Galicia, **no obligatorios**.
- **Migración `0008_bank_promo.sql`:** `orders.bank_promo` (`bna|provincia|naranja|bbva|galicia`, o null). **Ya aplicada en producción.**
- **`config.ts`:** `BANK_PROMOS`, `BANK_PROMO_IDS` y `bankPromoLabel()`.
- **`rules.ts`:** `OrderFields.bank_promo` existe pero está fuera de `RequiredField`, así que nunca se exige.
- **`readOrderFields`** lee `bank_promo`; lo usan `moveOrder` y `updateOrder`.
- **Dónde se elige:**
  - `StageMoveDialog`: debajo del medio de pago aparece "Promo bancaria (opcional)", con "Sin promo" elegido por defecto. `RadioGroup` tiene la opción `optional` para esto.
  - `OrderEditForm`: un select "Promo bancaria" para ponerla o cambiarla después.
- **Historial (`Timeline`):** muestra "la promo bancaria" con su nombre.
- **Limitación:** si la tarjeta ya tiene monto y medio de pago, pasarla a Compró no abre el diálogo, así que la promo se elige desde la página del pedido. Lo mismo al mover en lote.


## 19. PR #28 (5/10): importar los clientes de Tiendanube

- **Pedido del usuario:** "sumá toda la base de datos de TN a clientes".
- **El token de la tienda solo está en Vercel**, así que la importación es un botón en `/tiendanube`. Lo ve solo el admin y solo con la tienda conectada: "👥 Clientes de la tienda → Importar clientes de Tiendanube".
  - La pantalla pide las páginas de a una (200 clientes cada una) con la server action `importTiendanubeCustomers(page)` hasta `done`, y muestra el avance.
- **`fetchCustomersPage(page)`** (`src/lib/tiendanube.ts`) hace `GET /customers?per_page=200&page=N`.
  - Toma `name`, `email`, el celular (`phone`, si no `billing_phone`, si no `default_address.phone`), la ciudad y `total_spent`.
- **Por cada cliente:**
  - Si ya está su `tn_customer_id`, cuenta como "ya estaban".
  - Si no, busca por celular normalizado o por mail en minúscula. Si lo encuentra, lo une: le guarda `tn_customer_id` y completa mail, celular y ciudad que falten.
  - Si no existía, lo crea con `source='tiendanube'`, `tn_customer_id` y `notes` "Importado de Tiendanube (gastó $X)".
  - Si no tiene mail ni celular válido, se saltea.
  - Se puede repetir sin duplicar.
- **Migración `0009_tiendanube_customers.sql`** (**ya aplicada en producción**):
  - `customers.source` acepta `'tiendanube'`;
  - columna nueva `tn_customer_id` con índice único;
  - `customers_contact_required` ahora pide **IG, celular o mail**;
  - los mails pasan a minúscula, con índice único `lower(email)`.
- **App:**
  - `validateCustomer` acepta solo mail ("Poné el Instagram, el celular o el mail");
  - `findOrCreateCustomer` también busca por mail;
  - `friendly()` traduce el error de mail duplicado.
- **Probado con el mock (450 clientes en 3 páginas):**
  - 447 nuevos, 1 unido por celular (con su mail completado), 1 salteado y 1 mail repetido no duplicado;
  - repetir la importación no duplica nada;
  - la ficha de un cliente con solo mail abre bien.
- **Estado:** falta que el usuario apriete el botón en producción. No se corrió desde acá porque el token está solo en Vercel.


## 20. PR #30 (7/10): WhatsApp de los locales adentro del CRM (por QR, sin API)

- **Qué pidió el usuario:** pestañas "Teléfono Carritos / Güemes / Palermo" con QR para vincular el WhatsApp Business de cada local y ver los chats **dentro del CRM**, "como Kommo", **sin la API oficial** y **sin contratar un servidor**.
- **Solución:** un **conector** (`wa-conector/`) que corre en **una compu del local que queda prendida** (o un Android con Termux) y usa **Baileys 7** (`baileys@7.0.0-rc14`, protocolo de "Dispositivos vinculados").
  - Un solo conector maneja los 3 teléfonos.
  - Habla con el CRM **a través de la base**, con la service key, y Vercel no participa.
  - Se le avisó al usuario que **no es la vía oficial**: hay riesgo de bloqueo si se usa para mensajes masivos.
- **Base (migración `0010_whatsapp.sql`, ya aplicada en producción):**

| Objeto | Qué guarda o hace |
|---|---|
| `wa_lines` | Estado, `qr`, `phone`, `command='desvincular'` y `seen_at` (latido cada 30 s) |
| `wa_chats` | `last_message`, `last_at`, `read_at` |
| `wa_messages` | Mensajes; PK `(line, id)` |
| `wa_outbox` | Cola de lo que se manda desde el CRM |
| `wa_chat_list` | Vista con la cantidad de sin leer |
| `wa_touch_chat()` | Actualiza el chat sin pisar el último mensaje con historial viejo; solo la usa `service_role` |

  - RLS: el equipo lee; marcar leído lo puede hacer cualquier miembro; insertar en la cola, cualquier miembro con `created_by = current_member()`; desvincular, solo el admin.
  - Las **credenciales de WhatsApp quedan en la compu** (`wa-conector/sesiones/`, en el gitignore), no en la base.
- **Conector:**
  - `conector.mjs`:
    - escribe el QR en `wa_lines`, guarda los mensajes (`messages.upsert` y `messaging-history.set` de los últimos `DIAS_DE_HISTORIAL`=30) y actualiza los chats;
    - cada 2 s manda lo pendiente de `wa_outbox` y atiende "desvincular";
    - si lo desvinculan, borra la sesión y pide un QR nuevo, y si se corta, reconecta.
  - `mensajes.mjs` traduce el contenido (texto, 📷, 🎤, etc.). Ignora grupos, estados, canales y reacciones. Si el `@lid` trae `remoteJidAlt`, usa el número real.
  - Tests: `node --test wa-conector/mensajes.test.mjs`. Ahora `npm test` corre también estos.
  - Archivos para el local: `iniciar.bat` (instala la primera vez y reinicia solo si se cae), `.env.ejemplo` (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `LINEAS` opcional) y `LEEME.txt`.
  - Se le mandó al usuario `wa-conector.zip` (sin claves).
- **CRM:**
  - `src/app/wa-actions.ts`: `getWaLine`, `getWaMessages` (marca leído e incluye lo que está en la cola), `sendWaMessage`, `startWaChat` (todavía sin uso en la interfaz) y `unlinkWaLine`.
  - `src/components/WaInbox.tsx`, con 4 estados:
    - "conector apagado", si `seen_at` tiene más de 2 minutos;
    - QR (con la librería `qrcode`);
    - "conectando";
    - bandeja: lista de chats con búsqueda y sin leer, conversación, mandar (Enter), link a la ficha si el número coincide con un cliente y "Desvincular" para el admin.
    - Se actualiza cada 3 s mientras la pestaña está a la vista.
  - Rutas: `/telefonos/[linea]` (tabs) y `/telefonos/conector` (instructivo para Windows y Android).
  - Menú: "📱 Teléfonos" en la compu y 📱 arriba en el celu. `PHONE_LINES` está en `config.ts`.
- **Probado:**
  - el parser con node:test (7 tests);
  - la interfaz con Playwright, simulando lo que escribe el conector: QR, conector apagado, chats, unir con el cliente, marcar leído, mandar a la cola, que llegue un mensaje nuevo y la vista de celu.
  - **No se pudo probar la conexión real con WhatsApp**: el proxy del contenedor bloquea whatsapp.com. La primera prueba real es en la compu del local.
- **Pendiente:**
  - el usuario tiene que instalar el conector: Node LTS, el zip, cargar la service_role en `.env` e `iniciar.bat`;
  - después, escanear los 3 QR desde el CRM.


## 21. PR #31 (7/10): instalador de una línea para Android

- **Por qué:** al usuario se le complicaba instalar en el celu paso a paso.
- **Cómo es ahora:** en Termux se pega una sola línea: `curl -fsSL https://wayfarer-crm.vercel.app/conector/android.sh | bash`.
- **Qué hace el script** (`public/conector/android.sh`):
  - instala nodejs-lts sin preguntas;
  - baja `public/conector/wa-conector.zip` y lo descomprime (si ya había `.env`, lo respeta);
  - corre `npm install`;
  - pide la service_role una sola vez (leyéndola de `/dev/tty`);
  - crea `~/conector.sh` (wake-lock y reinicio si se cae) y lo copia en `~/.termux/boot/` para Termux:Boot;
  - y arranca el conector.
- **Ruta pública:** `/conector/` es pública, el middleware la excluye del login. Contiene solo el instalador y el zip, sin claves.
- **Ojo con el zip:** `public/conector/wa-conector.zip` hay que **regenerarlo a mano** si cambia `wa-conector/`. Lleva conector.mjs, mensajes.mjs, package.json, package-lock.json, .env.ejemplo, `.env` en blanco, iniciar.bat y LEEME.txt.
- **Instructivo:** `/telefonos/conector` ahora tiene la línea para copiar y el link directo al zip para PC.
- **Probado:** el instalador se corrió en el contenedor con apt/pkg/termux simulados. Llega hasta "No cierres esta ventana", y se probó aparte que guarda la clave. **No se probó en un Android real.**

## 22. PR siguiente (7/10): fotos, etiquetas y número en los chats de WhatsApp

- **Pedidos del usuario:** "no me deja mandar fotos por conversación", "quiero ver las listas o etiquetas y poder etiquetar yo" y que en la lista de chats aparezca el número (casi todos decían "Sin nombre").
- **Migración `0011_whatsapp_fotos_etiquetas.sql`** (ya aplicada en producción):
  - `wa_outbox.media_path` (tiene que empezar con `out/`) y `media_type`; el body puede quedar vacío si hay foto. `wa_messages.media_path`.
  - Bucket privado `wa-media` en Storage (máx. 10 MB, jpg/png/webp). Políticas: el equipo lee todo y sube solo a `out/`. El conector usa la service key, así que sube a `in/`.
  - `wa_labels` (las etiquetas de cada teléfono), `wa_chat_labels` (qué chat tiene cuál) y `wa_label_ops` (cola de poner/sacar desde el CRM). La vista `wa_chat_list` ahora trae `labels text[]`.
  - `wa_touch_chat` ya no pisa el nombre que tiene el chat: el agendado en el celu le gana al que se puso la persona.
- **CRM:**
  - `sendWaPhoto(FormData)` sube la foto a `out/<línea>/<uuid>.jpg` y la deja en la cola. Antes, el navegador la achica a máx. 1600 px, JPG 0.82. `serverActions.bodySizeLimit` está en 5mb.
  - Botón 📷; también se puede pegar una imagen con Ctrl+V. La foto queda en vista previa y el texto pasa a ser el epígrafe.
  - `/api/wa-media?p=...` sirve las fotos del bucket, solo para el equipo y con caché privada.
  - Etiquetas: filtros arriba de la lista de chats, chips en cada chat, y un botón "🏷️ Etiquetar" en la conversación que abre checkboxes. `setWaChatLabel` deja el pedido en la cola, y la etiqueta se ve al toque aunque esté pendiente.
  - En la lista se ve el número debajo del nombre; si no hay nombre, el número es el título.
- **Conector:**
  - **Fotos:** las de la cola se bajan del bucket y salen con `sendMessage({image, caption})`. Las que llegan en vivo se bajan con `downloadMediaMessage` y se suben a `in/`; las del historial no.
  - **Números:** los chats `@lid` sin número se completan con `lidMapping.getPNsForLIDs`, y también con `lid-mapping.update` y los contactos.
  - **Nombres:** salen de `contacts.upsert/update` y de los chats/contactos del historial.
  - **Etiquetas:** llegan con `labels.edit` / `labels.association`. Las de la cola se aplican con `addChatLabel` / `removeChatLabel`, usando el `@lid` si se conoce.
  - **Resincronización:** se hace una sola vez por teléfono, 20 s después de conectar, borrando las versiones de app-state y llamando `resyncAppState(ALL, true)`. Hace falta porque las etiquetas y los contactos de antes no se habían guardado. Deja la marca `sesiones/<línea>/crm-resync-1`.
- **Zip:** `public/conector/wa-conector.zip` está regenerado. `android.sh` ahora cierra el conector viejo antes de arrancar, para que actualizar sea pegar la misma línea en una sesión nueva de Termux.
- **Probado:**
  - Playwright con Storage simulado en el gateway: número en la lista, filtro por etiqueta, foto recibida, etiquetar, mandar foto con y sin texto, y vista de celu;
  - políticas de Storage y checks en SQL;
  - 9 tests del parser y 60 de vitest.
  - **No probado contra WhatsApp real** (bloqueado desde el contenedor). Lo más incierto: si `addChatLabel` con el jid elegido se refleja en el celu, y si la resincronización trae todas las etiquetas y nombres.

## 23. PR siguiente (7/10): arreglo de etiquetas por chat

- **Bug:** en Baileys, el tipo de asociación de chat es `"label_jid"`, no `"chat"`. Por eso `wa_chat_labels` quedaba vacía, aunque las etiquetas (`wa_labels`) sí llegaban.
- **Arreglo:** se corrige el chequeo y la marca pasa a `crm-resync-2`, así la resincronización se repite una vez más y trae qué chat tiene cada etiqueta.
- **Estado en producción antes del arreglo:**
  - etiquetas: 23 en Carritos y 21 en Güemes;
  - chats con número: 337 en Carritos y 269 en Güemes (de 60 y 1 que había antes);
  - sin número: 171 en Carritos y 1548 en Güemes. Son chats `@lid` cuyo número WhatsApp no le pasó al conector; se completan cuando la persona escribe de nuevo;
  - una foto mandada desde el CRM salió bien.
- **En el mismo PR:**
  - **Hasta 30 fotos juntas:** el selector permite varias y se pueden pegar varias. Hay vista previa con ✕ por foto y "Sacar todas". Se suben de a una, con el texto solo en la primera; si una falla, quedan las que faltan. El conector deja 1 s entre foto y foto.
  - **Número como título del chat:** a pedido del usuario. El nombre va chiquito abajo; si no se sabe el número, el título es el nombre.

## 24. PR siguiente (7/10): fotos más rápidas

- **Por qué:** el usuario preguntó "¿por qué tiene un delay?". La foto salía de la cola hacia WhatsApp en 2 o 3 s, pero cada subida pasaba por el server action de Vercel, de a una, y tardaba de 4 a 6 s.
- **Cómo es ahora:**
  - el navegador sube directo a Storage (`createClient()` de `supabase/client`), de a 4 a la vez y con un reintento, a `out/<línea>/<uuid>.jpg`. La política `wa_media_upload` lo permite;
  - después `queueWaPhotos(line, jid, caption, paths)` valida las rutas y mete todas en la cola de una. Cada una lleva 1 ms más de `created_at`, así salen en orden;
  - se sacó `sendWaPhoto` y `next.config.ts` volvió a estar vacío.

## 25. PR siguiente (7/10): diseño nuevo de Teléfonos

- **Por qué:** el usuario pidió "que la estética fuera más copada".
- **Qué cambió en `WaInbox`:**
  - fotitos con iniciales y color fijo por chat (o 👤 si no hay nombre);
  - buscador redondo y filtros en verde;
  - fila con no leídos en negrita y la hora en verde;
  - fondo del chat con puntitos;
  - globitos con colita, hora y ✓✓ adentro, agrupados por remitente, con separadores "Hoy" / "Ayer" / fecha;
  - barra de escribir redonda, con ícono de foto y botón verde de enviar;
  - menú de etiquetas más lindo y una pantalla vacía con 💬.
- **Modo oscuro:** sale solo por la inversión de la paleta. Lo que va sobre fondo negro fijo usa `text-[#fff]`.

## 26. PR siguiente (7/10): respuestas rápidas, emojis, stickers, audios/videos/documentos y modo oscuro por defecto

- **Pedido:** "todas las funciones de wsp: respuestas rápidas con atajo de /, emojis, gif, sticker etc" y "ponelo modo oscuro".
- **Migración `0012_whatsapp_rapidas_stickers.sql`** (ya aplicada en producción):
  - `wa_quick_replies` (`shortcut` único en minúscula, `body`), la misma para los 3 teléfonos; el equipo puede leer, crear, editar y borrar;
  - `wa_outbox.media_kind` ('foto' | 'sticker') y `media_path` ahora puede ser `in/` u `out/` (los stickers se reenvían desde los que llegaron);
  - el bucket `wa-media` pasa a 16 MB y acepta audio, video, PDF y octet-stream.
- **Conector:**
  - `mediaOf()` (en mensajes.mjs, con tests) y `saveMedia()` bajan foto, sticker, audio, video y documento de los mensajes en vivo y los guardan en `in/<línea>/<id>.<ext>`; los documentos raros van como `.bin`;
  - la cola manda stickers con `sendMessage({sticker})`;
  - hay que actualizar el celu (pegar la línea de Termux).
- **CRM:**
  - `WaPicker.tsx` (botón 😊 en la barra de escribir) con tres pestañas:
    - Emojis: `src/lib/emojis.ts`, con recientes en localStorage;
    - Stickers: los últimos 60 que llegaron (`getWaStickers` / `queueWaSticker`);
    - Respuestas rápidas: crear, editar y borrar.
  - Escribir `/` y el atajo muestra sugerencias: ↑↓ para elegir, Enter o Tab pone el texto (no lo manda).
  - `MediaView` muestra stickers sin globito, `<audio>`, `<video>` y una tarjeta para documentos. `/api/wa-media` acepta las extensiones nuevas.
- **Modo oscuro por defecto:** `src/lib/theme.ts` usa la clave nueva `crm_tema`; todos arrancan en oscuro y ☀️ lo pasa a claro.
- **Qué no se hizo:**
  - las respuestas rápidas guardadas en el celu no se pueden leer: Baileys no emite el evento `quickReplyAction`;
  - GIFs: hace falta una API key de Giphy o Tenor;
  - mandar audios o videos desde el CRM.

## 27. PR siguiente (7/10): festejo en pantalla por cada venta off nueva

- **Pedido:** que pase un emoji por la pantalla cada vez que entra una venta off/. Después, que aparezca "ese sticker de Messi sin el fondo rojo".
- **Cómo funciona:**
  - `SaleCelebration` (en el layout) llama cada 60 s a `getOffSalesFeed()` (en `src/app/goal-actions.ts`), que devuelve las ventas off del mes con su vendedor;
  - los ids ya vistos se guardan en localStorage (`crm_ventas_off_vistas`). La primera vez y al cambiar de mes solo se anotan;
  - si hay una venta nueva: vuelan 36 emojis, sube la imagen del festejo desde abajo a la derecha y aparece el cartel "¡Venta off de X! $monto" durante 5,5 s. Después hace `router.refresh()` para que la barra del objetivo sume la venta;
  - con `prefers-reduced-motion` se ve solo el cartel.
- **Tiendanube:** la caché de los pedidos bajó de 10 a 2 minutos y se puede cambiar con `TIENDANUBE_REVALIDATE_SECONDS`.
- **Imagen del festejo:**
  - la carga el admin en Equipo → "🎉 Festejo de ventas" (`CelebrationImageForm`);
  - el fondo liso se saca en el navegador: se rellena desde los bordes con el color de las esquinas y se frena en el borde blanco del sticker. Después se recorta y se achica a 420 px como máximo;
  - se guarda como PNG en data URL en la tabla nueva `app_settings` (migración `0013`, ya aplicada): el equipo puede leerla y solo el admin escribirla.
  - **Ojo:** el usuario mandó el sticker de Messi como imagen en el chat. No se puede extraer de ahí, así que lo tiene que subir él. Se le saca solo el fondo; la marca de la tienda que hizo el sticker queda.

## 28. PR siguiente (7/10): iniciar chats nuevos

- **Pedido:** "agregá poder iniciar charlas, que no me está dejando".
- **Cómo es:**
  - botón "+ Nuevo chat" al lado del buscador en Teléfonos: se escribe el número en cualquier formato (pasa por `normalizePhoneAR`) y "Abrir chat";
  - `openWaChatByPhone`: si ya hay un chat con ese celular (aunque esté guardado como @lid), abre ese; si no, abre uno vacío con `549…@s.whatsapp.net`, que se crea con el primer mensaje;
  - también hay link directo: `/telefonos/<línea>?numero=1123456789`.
- **Conector:** antes de mandar a un número sin chat, revisa con `onWhatsApp` que tenga WhatsApp. Si no tiene, el mensaje queda con el error "Ese número no tiene WhatsApp". Está en el zip; hace falta actualizar el celu para tenerlo, pero lo demás anda igual sin actualizar.

## 29. PR siguiente (7/10): velocidad

- **Pedido:** "está bastante lento en general el CRM".
- **Causa 1, región:** la base está en Supabase `sa-east-1` (San Pablo) y las funciones de Vercel corrían en `iad1` (EE. UU.), así que cada consulta cruzaba el continente. Ahora `vercel.json` tiene `regions: ["gru1"]` (San Pablo).
- **Causa 2, permisos fila por fila:** las políticas RLS llamaban `is_team_member()` / `is_admin()` / `current_member()` una vez por fila. La migración `0014_rls_rapido.sql` (ya aplicada) las reescribe todas como `(select public.fn())`, así se calculan una sola vez por consulta. Las reglas son las mismas. La consulta del tablero (9585 pedidos con su cliente) bajó de 408 a 216 ms en la base. Se agregaron los 3 índices de FK que marcaban los avisos.
- **Si sigue lento:** el tablero trae todos los pedidos de una (el usuario pidió ver todas las tarjetas de Compró y Sin causa). La próxima mejora sería cargar esas columnas de a partes.
- **Ojo con las pruebas:** `schema_test` pasa. Los scripts Playwright viejos (`e2e.mjs`, `board.mjs`, …) fallan también sin este cambio, porque dependen de datos sembrados que ya no están o de textos que cambiaron.

## 30. PR siguiente (7/10): las conversaciones de WhatsApp no cargaban

- **Causa:** las server actions de Next salen de a una, en fila. La lista de chats (cada 3 s), los mensajes (cada 3 s) y el festejo (Tiendanube, que puede tardar varios segundos) eran todas server actions, así que al abrir un chat el pedido de mensajes quedaba esperando detrás de las otras.
- **Arreglo:**
  - esas lecturas ahora son rutas GET y van en paralelo: `/api/wa/chats`, `/api/wa/mensajes` y `/api/ventas-off`. Usan las mismas funciones de `wa-actions.ts` / `goal-actions.ts`;
  - `usePoll` no larga otra consulta si la anterior no volvió;
  - mientras carga, la conversación muestra "Cargando mensajes…" (antes decía "Sin mensajes todavía").
  - Las escrituras (mandar, etiquetar) siguen siendo server actions.

## 31. PR siguiente (7/10): conversación completa

- **Pedido:** "no estoy viendo la conversación completa".
- **Causas:**
  - el historial inicial solo trae lo reciente: en producción Güemes tiene desde el 26/9 y Carritos desde el 7/9, y el conector además guardaba solo 30 días;
  - algunas personas quedaron con dos chats (el número y un @lid): 4 en Carritos y 3 en Güemes;
  - solo se mostraban los últimos 200 mensajes.
- **Arreglo:**
  - **Una conversación por celular:** `sameChatJids` junta los chats con el mismo `phone` en esa línea, tanto en la lista (`getWaLine` deja uno solo y suma no leídos y etiquetas) como en los mensajes (`getWaMessages`, ahora hasta 500).
  - **"⬆️ Traer mensajes anteriores":** botón arriba de la conversación, que se dispara solo si el chat tiene menos de 30 mensajes (una vez por chat y por pestaña). Crea una fila en `wa_history_requests` (migración `0015`, ya aplicada).
  - **Conector:** toma el mensaje más viejo guardado y llama `sock.fetchMessageHistory(50, key, ts)` por el número y por el @lid. Lo que vuelve llega por `messaging-history.set` con `syncType ON_DEMAND` y se guarda sin el límite de días. Hay que actualizar el celu para tenerlo.
- **No probado contra WhatsApp real:** si el celu responde al pedido ON_DEMAND con el jid que se manda.

## 32. PR siguiente (7/10): tildes de visto como en WhatsApp

- **Pedido:** que marque cuando lo vieron (celeste) y cuando no (gris).
- **Base:** migración `0016_wa_vistos` (ya aplicada): `wa_messages.status` (2 enviado, 3 entregado, 4 visto, 5 escuchado) y `wa_mark_status(line, ids[], status)`, que nunca baja el estado y solo la puede usar la service key.
- **Conector:**
  - `statusOf()` en mensajes.mjs (con test) traduce el estado;
  - `markStatus()` se llama con los eventos `messages.update` (los avisos de llegó y visto), con lo que entra por `messages.upsert` y el historial, y con 2 apenas sale un mensaje de la cola.
  - Hay que actualizar el celu para que llegue.
- **CRM:** `Ticks` muestra ✓ gris si está enviado, ✓✓ gris si se entregó o no hay dato (mensajes viejos) y ✓✓ `text-sky-500` si lo vieron. Además el botón "Traer mensajes anteriores" pasó arriba de todo y se agrandó el hueco de la hora.

## 33. PR siguiente (7/10): carritos abandonados de Tiendanube

- **Pedido:** traer al CRM los carritos abandonados que muestra la tienda.
- **Página `/carritos`** (en el menú "🛒 Carritos"; en el celu es el 🛒 de arriba):
  - `abandonedCarts()` en `src/lib/tiendanube.ts` lee `GET /checkouts` de los últimos 30 días, con caché de 2 min;
  - filtro de 3, 7 o 30 días y buscador;
  - cada tarjeta muestra nombre, celular (normalizado), mail, productos con talle y cantidad, monto y hace cuánto;
  - marca si la persona ya está en el CRM, si tiene una tarjeta abierta y si tiene chat en el Teléfono Carritos.
- **Acciones:**
  - "💬 Escribirle": abre `/telefonos/carritos?numero=…&texto=…` con el mensaje armado (nombre, productos y link), así que `WaInbox` acepta `initialText`;
  - "🔗 Link": copia `abandoned_checkout_url`;
  - "➕ Al tablero": `createCartOrder(cartId)` vuelve a buscar el carrito en el servidor, crea o encuentra al cliente y crea la tarjeta en Interesado, con canal tienda online, el total y la descripción con lo que dejó.
- **Ojo:** si la app de Tiendanube no tiene permiso para los checkouts, la página lo avisa (401/403).

## 34. PR siguiente (7/10): aviso de carrito abandonado nuevo

- **Pedido:** una alerta cada vez que entra un carrito abandonado nuevo.
- **`CartAlerts`** (en el layout) revisa `/api/carritos-nuevos` cada 60 s. Esa ruta devuelve los carritos de las últimas 48 h, usando la misma consulta de 30 días que la página, así comparten la caché.
  - Los ids ya vistos quedan en localStorage (`crm_carritos_vistos`); la primera vez solo se anotan.
  - Si entra uno nuevo: suena un "ding" (WebAudio, sin archivos) y aparece abajo a la derecha una tarjeta con nombre, monto, productos y los botones "💬 Escribirle" (abre el chat con el mensaje armado) y "Ver" (va a `/carritos` filtrado). Se muestran hasta 3 juntos.
- `abandonedCarts` redondea `created_at_min` al día, para que la URL (y la caché) sea la misma todo el día.
- `cartMessage()` arma el mensaje y lo usan la página y el aviso.

## 35. PR siguiente (7/10): contador de mensajes de anuncios (pauta a mensajes)

- **Pedido:** contar los mensajes que entran desde la pauta dirigida a mensajes. Por día, que se reinicie a las 00 y con un cuadrito "Ayer".
- **Conector:**
  - `adOf()` en mensajes.mjs (con tests) detecta en el `contextInfo` del mensaje: `externalAdReply.sourceType === "ad"` o `ctwaClid`, o `conversionSource` / `entryPointConversionSource` con la palabra "ad"/"ads". No cuenta `click_to_chat_link` (los wa.me) ni "broadcast".
  - `toRow` agrega `ad_id`, `ad_title` y `ad_url` solo en los mensajes que nos mandan desde un anuncio, y el chat se marca con `wa_chats.from_ad_at` y `ad_title`.
  - Las filas se guardan agrupadas por columnas, para que un lote mixto no pise con vacío la foto o el anuncio que ya estaban.
- **Base:** migración `0017` (ya aplicada, por partes). La vista `wa_chat_list` se rehízo con `create or replace` y columnas explícitas (las nuevas al final), porque el `drop view` se colgaba con el CRM leyéndola todo el tiempo. Quedó una vista sobrante, `wa_chat_list_new`, que no se usa: borrarla cuando se pueda.
- **CRM:**
  - `getWaAdStats(line)` (ruta `/api/wa/anuncios`) cuenta hoy y ayer, con el día cortado a las 00 de Argentina, una vez por persona y por día, y separado por anuncio;
  - en Teléfonos, `AdCounter` muestra "📣 Anuncios hoy: N" con el cuadrito "Ayer N" y, al tocarlo, el detalle por anuncio;
  - en la lista de chats se ve el chip "📣 Anuncio".
- **Arranca de cero:** solo cuenta desde que el celu tenga el conector actualizado.

## 36. PR siguiente (8/10): sin leer al lado de cada teléfono

- **Pedido:** que al lado de cada número figuren los mensajes sin leer.
- **Qué se ve:**
  - las pestañas Teléfono Carritos, Güemes y Palermo muestran un circulito verde con la cantidad de **chats** sin leer;
  - "📱 Teléfonos" en el menú muestra el total (en el celu, sobre el 📱).
- **Cómo:** `UnreadBadge` / `useUnread` (`src/components/UnreadBadges.tsx`) pide `/api/wa/no-leidos` cada 20 s y lo comparte entre las pestañas y el menú. La ruta cuenta una vez por persona, juntando el número y el @lid.
- **Cambio en "sin leer"** (migración `0018`, ya aplicada con `create or replace`): ahora cuenta lo que el cliente escribió después de la última respuesta nuestra (desde el CRM o desde el celu) y después de abrirlo en el CRM. Antes contaba todo lo que no se había abierto en el CRM, y por eso Carritos daba 390 chats; con la regla nueva son unos 52.

## 37. PR siguiente (8/10): filtro "No leídos"

- **Pedido:** al lado de las listas/etiquetas, un "No leídos" para ver solo los chats sin leer.
- **Cómo:** en la fila de filtros quedó Todos · No leídos · etiquetas, y ahora se muestra aunque el teléfono no tenga etiquetas. El filtro especial `"no-leidos"` (`UNREAD_FILTER`) hace que `getWaLine` filtre con `unread > 0` en vez de buscar por etiqueta. Si no hay ninguno, dice "No hay chats sin leer 🎉".

## 38. PR siguiente (9/10): mensaje automático a las transferencias pendientes

- **Pedido:** a toda transferencia nueva, hablarle a los 30 minutos. Automático, desde el Teléfono Güemes y con el texto de /pendiente que pasó el usuario.
- **Cómo:**
  - **Reloj:** `pg_cron` en Supabase (migración `0019b`) llama cada 5 minutos a `GET /api/auto/transferencias?key=…`.
  - **Clave:** se genera sola y vive en `crm_private.secrets`, a la que nadie tiene acceso. La ruta es pública en el middleware y la valida con `auto_check_key`.
  - **Ruta:** `pendingTransferOrders()` en `tiendanube.ts` trae los pedidos creados en las últimas 3 horas con pago pendiente, que no estén cancelados y que sean por transferencia (`gateway_name`, `payment_details.method` o `gateway` con transfer, depósito, cbu, alias o wire). Toma los que tengan entre 30 y 180 minutos.
  - **Cola:** por cada pedido con celular, `auto_queue_transfer(...)` (security definer) lo anota en `wa_auto_messages` (uno por pedido) y deja el mensaje en `wa_outbox`, con `created_by = 'automático'`.
- **Configuración:** `AUTO_TRANSFER` en `src/lib/config.ts` (teléfono, minutos y texto).
- **En el chat:** los mensajes automáticos llevan un 🤖 al lado de la hora.
- **Probado** con una Tiendanube de prueba: manda solo los pedidos por transferencia pendientes de entre 30 min y 3 h, no repite, y rechaza la clave equivocada.
- **No probado:** contra la Tiendanube real, por cómo nombra el medio de pago. Si no detecta los pedidos, revisar qué devuelve `/api/auto/transferencias` (`pendientes`).

## 39. PR siguiente (10/10): el objetivo lee las ventas guardadas en la base

- **Pedido:** "sigo viendo sin actualizar el CRM". El CRM mostraba $10.535.419 y Tiendanube $11.020.263. El diagnóstico (`/api/auto/diagnostico`, la ruta con la clave del reloj) confirmó que las ventas off reales eran exactamente $11.020.262,68, así que el CRM estaba mostrando un dato viejo de la caché de fetch.
- **Arreglo:** `store_sales_snapshot` (migración `0020`, ya aplicada).
  - El reloj (`/api/auto/transferencias`, cada 5 min) llama además a `storeSalesForMonth(mes, { fresh: true })`, sin caché, y lo guarda con `save_store_snapshot(key, …)`.
  - `getStoreSales(supabase, mes)` en `goals.ts` lee lo guardado si tiene menos de 15 minutos; si no, consulta Tiendanube como antes.
  - Lo usan la barra del objetivo y el festejo. Además las páginas cargan más rápido porque no esperan a Tiendanube.
- El cron ahora tiene 60 s de timeout y la ruta `maxDuration = 60`.

## 40. PR siguiente (10/10): pestaña Locales con objetivos de Palermo y Güemes

- **Pedido:** pestaña "Locales" con el objetivo de Palermo y el de Güemes; abajo, los vendedores; mostrar facturación, cantidad de ventas y ticket promedio. El usuario carga cantidad de ventas y ticket promedio, y la facturación objetivo es ventas × ticket.
- **Ventas:** las de Tiendanube con "local/Nombre/Palermo" o "local/Nombre/Güemes" en la nota (`localOf` / `LOCAL_MARK` en `tiendanube.ts`), pagadas en el mes y con total mayor a 0 (los cambios de $0 no cuentan). Van en `StoreSales.local` y en el snapshot del reloj.
- **Vendedores:** `summarizeLocals` (`src/lib/locales.ts`) busca a la persona del equipo por prefijo común de 4 o más letras ("fabrico" → Fabricio, "misa" → Misael). Si no es del equipo, aparece con su nombre (ej. Luana) y la clave `nombre:<nombre>`.
- **Objetivos:** tabla `local_goals` (migración `0021`, ya aplicada): `month`, `local`, `seller` ('' = el local entero) y `sales_count` / `avg_ticket`. Solo el admin escribe, con `saveLocalGoal` y el editor `LocalGoalEditor`, directo en `/locales`.
- **Colores:** la facturación y las ventas usan el mismo ritmo diario que el objetivo general (`pace`). El ticket queda verde si llega, amarillo si está hasta 10% abajo y rojo si está más abajo.
- **Menú:** "🏬 Locales" (en el celu, el 🏬 de arriba).
- **Ojo:** después de una migración que crea funciones o tablas nuevas, correr `notify pgrst, 'reload schema'`. Con `save_store_snapshot` hizo falta: el RPC fallaba en silencio hasta recargar el esquema.
- **Agregado (pedido "que marque cuánto abajo vienen en todo"):** en cada número de Locales (facturación, ventas y ticket), debajo del objetivo:
  - en facturación y ventas, "a hoy deberían llevar X · ±diferencia", con lo esperado según `pace().expected`;
  - en el ticket, "contra el objetivo · ±$ por venta";
  - cuando la diferencia es 0, dice "al día ✓".

## §41 Bloquear gente desde el CRM

- Migración `0025_bloqueos`: `wa_blocked` (lista de bloqueados por teléfono, la mantiene el conector) y `wa_block_ops` (pedidos de bloquear/desbloquear desde el CRM).
- Conector: aplica `wa_block_ops` con `sock.updateBlockStatus`, y al conectarse (y con `blocklist.update`) baja la lista con `fetchBlocklist()` (los @lid se pasan a número si se conoce).
- CRM: botón "🚫 Bloquear" / "Desbloquear" en el encabezado del chat (pide confirmación al bloquear) y cartel "🚫 Bloqueado".
- Hay que actualizar el conector en el celu (`curl -fsSL https://wayfarer-crm.vercel.app/conector/android.sh | bash` en una sesión nueva de Termux). El zip está regenerado.
- También: `0024_carrito_etiqueta_auto` (el mensaje con "carrito armado" etiqueta el chat como "Carrito abandonado"), `0023` (mensaje de transferencia sin repetir a la misma persona en 24 h), página `/transferencias`, audio del festejo (`public/festejo/ankara-messi.mp3`, `app_settings.festejo_audio`).

## §42 App para Android (PWA) y cambios de la semana

- `src/app/manifest.ts` + íconos en `public/app-icons/` (generados con sharp desde la "W"): el CRM se instala desde Chrome ("Instalar app") y abre a pantalla completa. `/manifest.webmanifest` está en `PUBLIC_PATHS` del middleware. Sin service worker (a propósito: nada de caché vieja).
- Ventas del mes: cron `ventas-cada-minuto` (`/api/auto/transferencias?parte=ventas`); mensajes automáticos siguen cada 5 min (`parte=mensajes`). Locales se refresca sola (`AutoRefresh`).
- Mensaje automático a carritos abandonados (0027/0028: una vez por persona), etiqueta de pauta automática (0026), bloqueos (0025), carritos sin vacíos ni compradores.
- `localOf` acepta la nota en cualquier orden (P/G); `localChecks` en el snapshot para revisar diferencias.
- Diseño: fondo #121212, barra de arriba siempre clara (`force-light`), colores fijos del ritmo (`pace-*`), pestañas de teléfonos verde WhatsApp, chats claros.
- "Para llegar, por día" por canal (`toReachPerDay`) en el recuadro del objetivo y en Locales.

## §43 Cambios desde el §42 (fines de octubre – noviembre 2026)

**Incidente Vercel (27/10):** el proyecto quedó pausado ("402 Payment required / DEPLOYMENT_DISABLED") por consumo del plan gratis. La causa fue el cron `ventas-cada-minuto` (~30 s de función cada minuto). Misael pasó Vercel a **Pro**. Arreglos:
- Migración `0030_reloj_cada_5_minutos`: se borró `ventas-cada-minuto`; queda **un solo cron** `auto-transferencias` cada 5 min que hace todo (ventas del mes + mensajes de transferencias + carritos), sin parámetro `parte`.
- Migración `0031_snapshot_parcial` (aplicada): `merge_store_snapshot(p_key, p_month, p_seen, p_data)` y `store_snapshot_updated_at(p_key, p_month)`. El reloj lee de Tiendanube **solo los pedidos actualizados desde la última vez** (−5 min de margen) y los mezcla (reemplaza por id en `off`, `local`, `checks`, `localChecks`). Relee el mes entero si es la primera vuelta de cada hora (minuto UTC < 5), si hace +30 min que no se guardaba o con `?todo=1`. `storeSalesForMonth(month, { fresh, updatedSince })` devuelve `seen` (ids leídos), que no se guarda.
- **Pendiente:** migración `0032_realtime` (archivo en el repo, **NO aplicada**: el MCP de Supabase pidió una confirmación al usuario y no llegó). Crea `live_ping` + trigger en `store_sales_snapshot` y agrega `wa_messages`, `wa_chats`, `wa_chat_labels`, `live_ping` a la publicación `supabase_realtime`. El cliente ya tiene `src/lib/live.ts` (`onLive(tablas, fn, fallbackMs, withoutLiveMs)`), usado por WaInbox, UnreadBadges, SaleCelebration, AutoRefresh y el contador de anuncios. Está con `LIVE_READY = false`, así que se sigue preguntando como antes (chats cada 3 s, no leídos 20 s, festejo y Locales 60 s). Para el ahorro: aplicar 0032 y poner `LIVE_READY = true` (chats pasan a 30 s de respaldo, el resto a 2–10 min). CartAlerts quedó en 3 min y Locales usa `AutoRefresh seconds={600}`.

**Carritos abandonados:** `AUTO_CART.afterMinutes = 0` (el mensaje sale apenas aparece el carrito; la cola de carritos corre en cada vuelta del reloj, `queueCarts()` en la ruta). Sigue una vez por persona (0028) y sin compradores/vacíos.

**Ventas que cuentan:** `payment_status` `paid`, `partially_refunded` y `partially_paid` (no cancelado) cuentan como venta en off y locales (facturación, cantidad y ticket). Se usa el `total` del pedido.

**Diagnóstico** (`/api/auto/diagnostico`, con la clave del reloj vía pg_net):
- `?solo=compradores&q=<regex>&desde=&hasta=&pagina=&paginas=` → compradores pagados de un producto (`productBuyers`). Tiendanube corta en 10.000 resultados: partir por mes.
- `?solo=retiros&q=<regex>&desde=&hasta=&pagina=&paginas=` → pedidos cuyo envío/retiro coincide (ej. `g(u|ü)emes`) con pago, estado y nota (`pickupOrders`). Ojo: Tiendanube por local cuenta todo lo que se retira ahí (incluye off y web); el CRM solo cuenta "local/Nombre/Local".
- `?solo=depositos` → muestra de stock por depósito (la app no tiene permiso `read_locations`, faltan los nombres; el stock del depósito México sigue pendiente).

**Locales:** botón "📋 Copiar los objetivos de <mes anterior>" cuando el mes no tiene objetivos (`copyLocalGoals`, solo admin, no pisa) y "➕ Cargar objetivo de otro vendedor" en cada local (miembros del equipo sin ventas ni objetivo ese mes).

**Respuestas rápidas cargadas en la base:** `/transfe` (datos bancarios: alias wayfarer.hg2026, CVU, CUIT, titular GR&MA INVESTMENTS SA) y `/carrito` (mensaje de Fabri con 5% OFF).

**Datos sueltos entregados:** planilla de compradores de Pantalón Tom (ene 2025 – may 2026: 176 personas / 216 pedidos; las ventas de Tom arrancan en oct 2025). Quedaron tablas auxiliares `crm_private.tmp_tom` y `crm_private.tmp_tom2` sin borrar (la base no respondió al DROP); se pueden borrar.

## 44. (25-26/11): packs y conjuntos en el PDV de Tiendanube + conjunto Camisa & Pantalón Tom

**Qué pidió:** que en el PDV (punto de venta) de Tiendanube sea más fácil encontrar packs y conjuntos. **No lo quiere en el CRM.**

**Cómo están cargados:** cada pack/conjunto es un producto con una opción "Combinacion" (ej. "Camisa Ladrillo + Bermuda Negra", "Negro + Off White", "Todo Negro") + "Talle". Hasta 325 variantes por producto. Todas tienen SKU (muchos raros, tipo `HV746LIBSR2U140--L`), ninguna tiene código de barras. El stock del conjunto se carga **a mano**, aparte del de las prendas sueltas. La web tiene un selector propio con circulitos de color y "Armá tu conjunto" que lee "Combinacion": **no cambiar esa opción en los productos reales**.

**Lo que se probó y NO sirve:**
- Separar la variante en 3 opciones (Camisa / Bermuda / Talle): el PDV igual muestra una lista plana de variantes. Se probó con un producto oculto y se borró.
- Buscar por SKU en el PDV: Misael probó código completo, cortado y parcial; no le sirvió.
- El PDV no se puede personalizar.

**Ideas que quedaron ofrecidas, sin respuesta:** cargar códigos de barras a las variantes + hoja catálogo para escanear; página aparte (no CRM) con circulitos que diga el nombre exacto de la variante.

**Hecho:** se creó en Tiendanube, **oculto y con stock 0**, "Conjunto Lino | Camisa & Pantalón Tom" (id 383746616): 10 colores de camisa × 5 de Tom × 5 talles = 250 variantes, $187.990 (20% off sobre $109.990 + $124.990), SKUs `CONJ-TOM-<CAMISA>-<PANTALON>-<TALLE>`. Falta que Misael le cargue fotos y stock y lo publique. Se crea con `/api/auto/crear-conjunto-tom?key=…` (no duplica si ya existe); la lista de colores está en `src/lib/conjunto-tom.ts`.

**Diagnóstico nuevo:** `/api/auto/diagnostico?solo=productos&q=<regex>` lista productos con variantes, SKU, precio y stock.

**Permisos:** la app de Tiendanube **ya puede editar productos** (crear y borrar funcionó).

## §45 Fines de noviembre 2026

- **Corte de Supabase (25/11):** "exceed_egress_quota" en el plan Free. El CRM y el conector no andaban. El 26/11 ya respondía. Causa probable: polling de chats cada 3 s. Solución lista: 0032_realtime + `LIVE_READY = true` (pendiente).
- **Proyecto `cuentas-rio`** (`ttddwphmlunavnljhohm`) en la misma organización: es de la página `/rio` (gastos de un viaje familiar, PR #95/#96). No borrarlo.
- **"Para llegar, por día"** ya no cuenta el día de hoy (`toReachPerDay`, PR #104).
- **Revisión de notas de noviembre** con `solo=retiros&q=%5E`: 5 notas mal escritas por $ 1.064.239 y varios pedidos "KOMMO" sin marca; lista pasada a Misael.
- **Unificación con el CRM de Juani:** ver `docs/KNOW-HOW.md` §6.
- `docs/KNOW-HOW.md` actualizado al 30/11.

## §46 (1/12): Cambios en los locales → `/locales/cambios`

**El problema:** en un cambio, los chicos hacen una orden del PDV con lo que se lleva el cliente (eso baja el stock del local) y anotan lo que dejó solo en la nota ("local/cambio/g orden 52057 dejo camisa habano en L"). Lo que dejó **nunca volvía a sumar**: entre el 17/10 y el 30/11 hubo unas 57 órdenes así.

**Cómo anda (sin cambiarles la forma de trabajar):**
- Al abrir la pantalla, el CRM revisa los pedidos de Tiendanube y guarda los de los locales con "cambi" en la nota, no cancelados (`exchangeOf` en `src/lib/cambios.ts`; el local sale de `localOf()` y, si la nota no lo dice, de la location del retiro). Se toman los cambios **desde el 2/12/2026** (`SCAN_FROM`; Misael pidió arrancar de ahí, sin lo anterior), de a 10 días, y después solo desde 3 días antes de la última revisión, nunca antes del 2/12. Si se revisó hace menos de 5 minutos, no vuelve a mirar (el botón "Buscar nuevas" sí). Hasta dónde se revisó: `local_exchange_sync`.
- **Por identificar:** el vendedor toca la orden, busca la prenda que dejó (si la frase no trae nada, busca palabra por palabra: "honey blanco" → Honey) y elige el talle. O la **cierra** con un motivo si no suma stock (descuento por falla, no era un cambio…).
- **Ingresos para Ecomm-App:** lo identificado, por local, con Excel (`/api/cambios/ingresos?local=`, CSV con `;`) y "✓ Cargado, cerrar" por fila o todo junto. El stock lo maneja Ecomm-App, que lo sincroniza con Tiendanube: por eso no se escribe en TN. Misael tiene "API Pública" en Ecomm-App pero todavía no tiene acceso: con eso este paso se puede automatizar.
- **Historial:** identificadas y cerradas. Se puede **reabrir** mientras nada se haya cargado en Ecomm-App (los ingresos se anulan con `voided_at`, no se borran).
- Lo que se llevó el cliente no se toca nunca (ya lo descontó la orden). Depósito México no entra.

**Base:** migración `0033_cambios_locales.sql`: `local_exchanges`, `local_exchange_items`, `local_exchange_sync`, funciones `identify_local_exchange` y `reopen_local_exchange` (los mensajes de error salen de ahí, código P0001). Test: `supabase/tests/cambios_test.sql` (lo corre `run.sh`).

**Ojo con `run.sh`:** ya fallaba antes de esto en un Postgres local porque 0029/0030 usan `cron.job` (pg_cron). Para probar, correr las migraciones salteando esas.

**Acceso:** botón "🔄 Cambios" en `/locales`, con la cantidad por identificar.
