// -----------------------------------------------------------------------------
// User-facing texts shown by the code (connection status, action results), in
// the four languages of the manifest. Gladys picks the user's language and
// falls back to `en`.
// -----------------------------------------------------------------------------

export const STATUS = {
  NEED_CREDENTIALS: {
    en: 'Enter your Remember The Milk API key and shared secret.',
    fr: "Saisissez la clé d'API et le secret partagé Remember The Milk.",
    de: 'Geben Sie Ihren Remember The Milk API-Schlüssel und Ihr Shared Secret ein.',
    es: 'Introduzca la clave de API y el secreto compartido de Remember The Milk.',
  },
  NEED_LINK: {
    en: 'Click "Connect" to link your Remember The Milk account.',
    fr: 'Cliquez sur « Connecter » pour lier votre compte Remember The Milk.',
    de: 'Klicken Sie auf „Verbinden“, um Ihr Remember The Milk-Konto zu verknüpfen.',
    es: 'Haga clic en «Conectar» para vincular su cuenta de Remember The Milk.',
  },
  REVOKED: {
    en: 'Access refused by Remember The Milk: click "Connect" again.',
    fr: 'Accès refusé par Remember The Milk : cliquez de nouveau sur « Connecter ».',
    de: 'Zugriff von Remember The Milk verweigert: Klicken Sie erneut auf „Verbinden“.',
    es: 'Acceso rechazado por Remember The Milk: vuelva a hacer clic en «Conectar».',
  },
  UNREACHABLE: {
    en: 'Remember The Milk is unreachable, retrying at the next refresh.',
    fr: 'Remember The Milk est injoignable, nouvel essai au prochain rafraîchissement.',
    de: 'Remember The Milk ist nicht erreichbar, neuer Versuch bei der nächsten Aktualisierung.',
    es: 'Remember The Milk no responde, se reintentará en la próxima actualización.',
  },
  LINK_EXPIRED: {
    en: 'The authorization was not approved in time: click "Connect" again.',
    fr: "L'autorisation n'a pas été validée à temps : cliquez de nouveau sur « Connecter ».",
    de: 'Die Autorisierung wurde nicht rechtzeitig bestätigt: Klicken Sie erneut auf „Verbinden“.',
    es: 'La autorización no se aprobó a tiempo: vuelva a hacer clic en «Conectar».',
  },
};

export function connectedAs(user, summary) {
  const who = user.fullname || user.username;
  const n = summary.incomplete;
  return {
    en: `Connected as ${who}: ${n} incomplete task(s), ${summary.overdue} overdue.`,
    fr: `Connecté en tant que ${who} : ${n} tâche(s) à faire, ${summary.overdue} en retard.`,
    de: `Verbunden als ${who}: ${n} offene Aufgabe(n), ${summary.overdue} überfällig.`,
    es: `Conectado como ${who}: ${n} tarea(s) pendiente(s), ${summary.overdue} atrasada(s).`,
  };
}

export const NOT_LINKED = {
  en: 'No Remember The Milk account is linked yet.',
  fr: "Aucun compte Remember The Milk n'est encore lié.",
  de: 'Es ist noch kein Remember The Milk-Konto verknüpft.',
  es: 'Todavía no hay ninguna cuenta de Remember The Milk vinculada.',
};

export function taskAdded(name) {
  return {
    en: `Task added: ${name}`,
    fr: `Tâche ajoutée : ${name}`,
    de: `Aufgabe hinzugefügt: ${name}`,
    es: `Tarea añadida: ${name}`,
  };
}

export const REFRESHED = {
  en: 'Tasks refreshed.',
  fr: 'Tâches rafraîchies.',
  de: 'Aufgaben aktualisiert.',
  es: 'Tareas actualizadas.',
};

/** Keep a toast under the 200 characters the core allows. */
export function shorten(text, max) {
  return text.length <= max ? text : `${text.slice(0, max - 1)}…`;
}
