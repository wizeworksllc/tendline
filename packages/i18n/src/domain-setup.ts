// The guided "add a web address" steps (@tendline/ui/domain-setup), English
// and Spanish (TEN-02, TEN-06). Written for an Owner who has never seen a DNS
// record: what to type, what to copy where, and what the status means. The
// staff app's Settings: Domains and the console's Tenant page use the same words.
import type { DomainKind, DomainProblem, DomainState } from "@tendline/contracts";
import type { Lang } from "./index.ts";

export interface DomainSetupWords {
  /** Table and list. */
  caption: string;
  address: string;
  opens: string;
  status: string;
  main: string;
  none: string;
  /** The badge in the table: one or two words (D-62). */
  badge: Record<DomainState, string>;
  /** The open address's status, as a sentence. */
  stateLine: Record<DomainState, string>;
  /** What a check found, with the fix. `found` is what DNS answers; `want` is the value to set. */
  problem: Record<DomainProblem, (found: string, want: string) => string>;
  ourAddress: string;
  lastChecked: (when: string) => string;
  notChecked: string;
  autoCheck: string;
  checkNow: string;
  checking: string;

  /** Step 1: the address and its app. */
  add: string;
  addTitle: string;
  addLede: string;
  hostLabel: string;
  hostHint: string;
  kindLabel: string;
  kindHelp: Record<DomainKind, string>;
  cancel: string;
  adding: string;

  /** Step 2: the records. */
  recordsTitle: string;
  recordsLede: (count: number) => string;
  type: string;
  name: string;
  value: string;
  purpose: { route: string; own: string };
  fullName: (fqdn: string) => string;
  copy: string;
  copied: string;
  copyFailed: string;

  /** Step 3: where the DNS settings are at common hosts. */
  hostsTitle: string;
  hostsLede: string;
  hosts: { name: string; text: string }[];

  /** Step 4: send the steps to someone else. */
  sendTitle: string;
  sendLede: string;
  emailLabel: string;
  send: string;
  sending: string;
  sent: (email: string) => string;

  /** Remove and make main. */
  remove: string;
  removeTitle: (host: string) => string;
  removeConfirm: string;
  removing: string;
  keep: string;
  removeStops: { result: string; detail: string };
  removeNotYet: { result: string; detail: string };
  removeMainMoves: { result: string; detail: string };
  removeNothingElse: { result: string; detail: string };
  makeMain: string;
  readOnly: string;
}

const en: DomainSetupWords = {
  caption: "Web addresses",
  address: "Address",
  opens: "Opens",
  status: "Status",
  main: "Main",
  none: "No web addresses yet. Add one to use your agency's own name, like app.youragency.org.",
  badge: { connected: "Connected", waiting: "Waiting", wrong: "Fix needed" },
  stateLine: {
    connected: "Connected. The address opens your app.",
    waiting: "Waiting for the change. This can take up to an hour.",
    wrong: "Something is wrong. The fix is below.",
  },
  problem: {
    pointer_missing: () => "We don't see the record that sends visitors to Tendline yet.",
    token_missing: () => "We don't see the TXT record yet.",
    pointer_other: (found, want) => `Your address points to ${found}, not to Tendline. Change that record to ${want}.`,
    token_other: (found, want) => `The TXT record has a different value: ${found}. Change it to ${want}.`,
    taken: () => "This address can't be connected here. If it is yours, contact Tendline support.",
    no_edge: () => "This server has no address to point at yet. Contact Tendline support.",
  },
  ourAddress: "Tendline set up this address and looks after it. Nothing to add.",
  lastChecked: (when) => `Last checked ${when}.`,
  notChecked: "Not checked yet.",
  autoCheck: "Checked again every 30 seconds while this page is open.",
  checkNow: "Check now",
  checking: "Checking…",

  add: "Add address",
  addTitle: "Add a web address",
  addLede: "Next you add two records where you bought the address. We show you exactly what to type.",
  hostLabel: "Web address",
  hostHint: "The web address you want, like app.youragency.org. Without https://.",
  kindLabel: "Which app it opens",
  kindHelp: {
    app: "Where office staff sign in.",
    field: "Where consultants check in and write notes, on their phones.",
    portal: "Where families and home staff sign in.",
    website: "Your public website, with the referral form.",
    card: "The page a visit code opens when a phone camera scans it.",
  },
  cancel: "Cancel",
  adding: "Adding…",

  recordsTitle: "Add these records",
  recordsLede: (count) =>
    count === 1 ? "Add this record where you bought your web address." : `Add these ${count} records where you bought your web address. Copy each value exactly.`,
  type: "Type",
  name: "Name or host",
  value: "Value",
  purpose: { route: "Sends visitors to Tendline", own: "Shows the address is yours" },
  fullName: (fqdn) => `Some hosts want the full name: ${fqdn}`,
  copy: "Copy",
  copied: "Copied",
  copyFailed: "Couldn't copy. Select the text and copy it.",

  hostsTitle: "Where to find the DNS settings",
  hostsLede: "Pick the company where you bought the address.",
  hosts: [
    { name: "GoDaddy", text: "Sign in, open My Products, then DNS beside the domain. Choose Add New Record." },
    { name: "Cloudflare", text: "Open the domain, then DNS, then Records, and choose Add record. Set Proxy status to DNS only (grey cloud)." },
    { name: "Namecheap", text: "Open Domain List, choose Manage beside the domain, then Advanced DNS. Choose Add new record." },
    { name: "Squarespace (and former Google Domains)", text: "Open Domains, choose the domain, then DNS, then DNS settings. Add the records under Custom records." },
    { name: "Somewhere else", text: "Look for DNS, DNS settings or Zone editor in your account, or send these steps to whoever looks after it." },
  ],

  sendTitle: "Someone else looks after it?",
  sendLede: "We email them these steps, with your agency's name. It names no one you serve.",
  emailLabel: "Their email",
  send: "Send to IT",
  sending: "Sending…",
  sent: (email) => `Sent to ${email}.`,

  remove: "Remove…",
  removeTitle: (host) => `Remove ${host}?`,
  removeConfirm: "Remove address",
  removing: "Removing…",
  keep: "Keep it",
  removeStops: { result: "The address stops working", detail: "Anyone who opens it, or follows an old link to it, sees an unknown address page." },
  removeNotYet: { result: "Nothing stops working", detail: "The address was not connected yet, so nobody uses it." },
  removeMainMoves: { result: "Links use another address", detail: "Emails and pages link to the app's next address from now on." },
  removeNothingElse: { result: "Nothing else changes", detail: "Your other addresses and all your records stay as they are. You can add it again later." },
  makeMain: "Make main",
  readOnly: "Only an Owner can add or remove addresses.",
};

const es: DomainSetupWords = {
  caption: "Direcciones web",
  address: "Dirección",
  opens: "Abre",
  status: "Estado",
  main: "Principal",
  none: "Aún no hay direcciones web. Agregue una para usar el nombre de su agencia, como app.suagencia.org.",
  badge: { connected: "Conectada", waiting: "En espera", wrong: "Por corregir" },
  stateLine: {
    connected: "Conectada. La dirección abre su aplicación.",
    waiting: "Esperando el cambio. Puede tardar hasta una hora.",
    wrong: "Algo está mal. La solución está abajo.",
  },
  problem: {
    pointer_missing: () => "Aún no vemos el registro que envía a los visitantes a Tendline.",
    token_missing: () => "Aún no vemos el registro TXT.",
    pointer_other: (found, want) => `Su dirección apunta a ${found}, no a Tendline. Cambie ese registro a ${want}.`,
    token_other: (found, want) => `El registro TXT tiene otro valor: ${found}. Cámbielo a ${want}.`,
    taken: () => "Esta dirección no se puede conectar aquí. Si es suya, comuníquese con el soporte de Tendline.",
    no_edge: () => "Este servidor aún no tiene una dirección a la cual apuntar. Comuníquese con el soporte de Tendline.",
  },
  ourAddress: "Tendline configuró esta dirección y la cuida. No hay nada que agregar.",
  lastChecked: (when) => `Revisada por última vez ${when}.`,
  notChecked: "Aún no se ha revisado.",
  autoCheck: "Se revisa de nuevo cada 30 segundos mientras esta página está abierta.",
  checkNow: "Revisar ahora",
  checking: "Revisando…",

  add: "Agregar dirección",
  addTitle: "Agregar una dirección web",
  addLede: "Después agrega dos registros donde compró la dirección. Le mostramos exactamente qué escribir.",
  hostLabel: "Dirección web",
  hostHint: "La dirección web que quiere, como app.suagencia.org. Sin https://.",
  kindLabel: "Qué aplicación abre",
  kindHelp: {
    app: "Donde el personal de oficina inicia sesión.",
    field: "Donde los consultores registran su llegada y escriben notas, en su teléfono.",
    portal: "Donde las familias y el personal del hogar inician sesión.",
    website: "Su sitio web público, con el formulario de referidos.",
    card: "La página que abre un código de visita al escanearlo con la cámara de un teléfono.",
  },
  cancel: "Cancelar",
  adding: "Agregando…",

  recordsTitle: "Agregue estos registros",
  recordsLede: (count) =>
    count === 1 ? "Agregue este registro donde compró su dirección web." : `Agregue estos ${count} registros donde compró su dirección web. Copie cada valor tal como está.`,
  type: "Tipo",
  name: "Nombre o host",
  value: "Valor",
  purpose: { route: "Envía a los visitantes a Tendline", own: "Muestra que la dirección es suya" },
  fullName: (fqdn) => `Algunos proveedores piden el nombre completo: ${fqdn}`,
  copy: "Copiar",
  copied: "Copiado",
  copyFailed: "No se pudo copiar. Seleccione el texto y cópielo.",

  hostsTitle: "Dónde están los ajustes de DNS",
  hostsLede: "Elija la empresa donde compró la dirección.",
  hosts: [
    { name: "GoDaddy", text: "Inicie sesión, abra My Products y luego DNS junto al dominio. Elija Add New Record." },
    { name: "Cloudflare", text: "Abra el dominio, luego DNS y Records, y elija Add record. Ponga Proxy status en DNS only (nube gris)." },
    { name: "Namecheap", text: "Abra Domain List, elija Manage junto al dominio y luego Advanced DNS. Elija Add new record." },
    { name: "Squarespace (y el antiguo Google Domains)", text: "Abra Domains, elija el dominio, luego DNS y DNS settings. Agregue los registros en Custom records." },
    { name: "En otro lugar", text: "Busque DNS, ajustes de DNS o editor de zona en su cuenta, o envíe estos pasos a quien la administra." },
  ],

  sendTitle: "¿Otra persona la administra?",
  sendLede: "Le enviamos estos pasos por correo, con el nombre de su agencia. No nombra a nadie que ustedes atienden.",
  emailLabel: "Su correo",
  send: "Enviar a TI",
  sending: "Enviando…",
  sent: (email) => `Enviado a ${email}.`,

  remove: "Quitar…",
  removeTitle: (host) => `¿Quitar ${host}?`,
  removeConfirm: "Quitar dirección",
  removing: "Quitando…",
  keep: "Conservarla",
  removeStops: { result: "La dirección deja de funcionar", detail: "Quien la abra, o siga un enlace antiguo, verá una página de dirección desconocida." },
  removeNotYet: { result: "Nada deja de funcionar", detail: "La dirección aún no estaba conectada, así que nadie la usa." },
  removeMainMoves: { result: "Los enlaces usan otra dirección", detail: "Los correos y las páginas enlazan a la siguiente dirección de la aplicación desde ahora." },
  removeNothingElse: { result: "Nada más cambia", detail: "Sus otras direcciones y todos sus registros quedan igual. Puede agregarla de nuevo más tarde." },
  makeMain: "Hacer principal",
  readOnly: "Solo un Propietario puede agregar o quitar direcciones.",
};

export const domainSetupWords = (lang: Lang): DomainSetupWords => (lang === "es" ? es : en);
