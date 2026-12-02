# Remember The Milk

Lleva sus tareas de [Remember The Milk](https://www.rememberthemilk.com) a Gladys: contadores de tareas en un dispositivo, escenas que reaccionan cuando una tarea se añade, se completa o vence, acciones de escena que añaden y completan tareas, y un widget para el panel. Como en la integración de Home Assistant, una escena puede dar un identificador a la tarea que crea y completarla más tarde con el mismo identificador.

La integración usa la API en la nube de Remember The Milk (requiere acceso a Internet, funciona en todos los países). No está respaldada por Remember The Milk.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Remember The Milk** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

1. Solicite una clave de API gratuita en la [página de la API de Remember The Milk](https://www.rememberthemilk.com/services/api/keys.rtm) (uso no comercial). Recibirá una **clave de API** y un **secreto compartido**.
2. En la pestaña **Configuración** de la integración, introdúzcalos y guarde.
3. Haga clic en **Conectar** en la línea **Cuenta de Remember The Milk**: se abre la página de autorización de Remember The Milk. Autorice el acceso (la integración pide el permiso de _escritura_: añade, renombra y completa tareas, nunca borra nada).
4. Vuelva a Gladys: en unos segundos la cuenta queda vinculada y el estado pasa a conectado. Si tarda más de 10 minutos, vuelva a hacer clic en **Conectar**.
5. **Intervalo de actualización**: frecuencia de lectura de las tareas (5 minutos por defecto, 1 minuto como mínimo).

El botón **Probar la conexión** lee las tareas en el acto y muestra el nombre de la cuenta y los contadores.

Para desvincular la cuenta, revoque el acceso en los ajustes de Remember The Milk (**Apps**); para vincular otra cuenta, vuelva a hacer clic en **Conectar**.

## Uso

En la pestaña **Descubrimiento**, añada el dispositivo **Remember The Milk (su nombre)**. Tiene cuatro funciones (con nombre en inglés, renombrables):

- **Incomplete tasks** (pendientes), **Tasks due today** (para hoy), **Overdue tasks** (atrasadas): contadores, utilizables en las condiciones de escena;
- **Next task**: el nombre de la próxima tarea (vencimiento más cercano y luego prioridad más alta).

«Hoy» es el día de la zona horaria configurada en su cuenta de Remember The Milk. Una tarea sin hora vence desde el inicio de su día y está atrasada a partir del día siguiente.

## Escenas y paneles

**Disparadores** (categoría Integraciones del editor de escenas), cada uno filtrable por cuenta, lista (nombre exacto) y prioridad:

- **Tarea añadida**: se añadió una tarea desde la app, la web, un correo…;
- **Tarea completada**: se completó una tarea fuera de Gladys;
- **Tarea vencida**: una tarea alcanzó su fecha u hora de vencimiento (una vez por vencimiento; aplazarla la rearma).

Exponen a la escena `name`, `list`, `priority` (`high`, `medium`, `low`, `none`), `due` y `task_id`. Los cambios hechos por el propio Gladys nunca los disparan.

**Acciones**:

- **Añadir una tarea**: el nombre acepta la sintaxis Smart Add (`Vaciar la lavadora today !1 #Casa`). **Identificador** opcional: si una tarea creada con el mismo identificador sigue abierta, se renombra en su lugar. Salidas: `task_id`, `task_name`, `created`.
- **Completar una tarea**: por identificador (el dado al añadirla, o una variable `task_id`) o, si no, por nombre. Salidas: `completed` (falso si nada coincide), `task_id`, `task_name`.
- **Actualizar las tareas**: lee las tareas ahora. Salidas: `incomplete`, `due_today`, `overdue`, `next_task`.

Ejemplo (como en Home Assistant): cuando la lavadora termina, añadir «Vaciar la lavadora» con el identificador `lavadora`; cuando se abre la puerta, completar `lavadora`.

**Widget** «Remember The Milk»: los tres contadores, las 8 próximas tareas (fecha, lista y prioridad), un botón **Añadir tarea** que abre un formulario (nombre y lista) y un botón **Actualizar**. Su ajuste **Lista** muestra solo una lista.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una issue en el [repositorio de GitHub](https://github.com/prohand/gladys-remember-the-milk/issues).
