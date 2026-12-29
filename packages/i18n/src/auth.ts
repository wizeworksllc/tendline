// Sign-in words for the staff and consultant apps, English and Spanish (PLAT-01).
// The agency's name comes from its settings; nothing here names an agency.
import type { Lang } from "./index.ts";

/** A sentence that ends with the agency's name: "Golden Hour Group Home Training Co." already ends in a dot. */
const ending = (agency: string) => (agency.endsWith(".") ? agency : `${agency}.`);

/** PLAT-01 (D-60): the app a signed-out page belongs to, for the panel that says what it is for. */
export type AuthApp = "staff" | "field" | "portal";

export interface AuthWords {
  poweredBy: string;
  backToSignIn: string;
  workEmail: string;
  password: string;
  showPassword: string;
  hidePassword: string;
  /** The server could not be reached, or answered with a fault. */
  failed: string;
  tooMany: string;
  emailMissing: string;
  emailBad: string;
  passwordMissing: string;

  /** Sign in */
  signInTitle: string;
  signInLede: (agency: string) => string;
  forgotLink: string;
  signIn: string;
  badPassword: string;
  notHere: (agency: string) => string;
  switchedOff: (agency: string) => string;
  signedOutNote: string;
  /** PLAT-01 automatic logoff, on the sign-in page. */
  idleNote: (minutes: number) => string;
  lockedOutNote: (tries: number) => string;

  /** PLAT-01 automatic logoff: the warning a minute before. */
  idleTitle: string;
  idleBody: (seconds: number) => string;
  /** LMS-06: a video upload is running in this tab. */
  idleUploading: (percent: number) => string;
  idleUploadingText: string;
  stayIn: string;

  /** PLAT-01 app lock on the consultant app. */
  lockSetTitle: string;
  lockSetLede: (minutes: number) => string;
  lockNew: string;
  lockAgain: string;
  lockMismatch: string;
  lockTooEasy: string;
  lockSave: string;
  lockTitle: string;
  lockLede: (name: string) => string;
  lockCode: string;
  lockOpen: string;
  lockWrong: (left: number) => string;
  /** Beside the Sign out button on the lock screen. */
  lockForgot: string;
  lockSignOut: string;
  /** PLAT-01: changing the lock code from Me. */
  lockChange: string;
  lockChangeLede: string;
  lockCurrent: string;
  lockNewCode: string;
  lockKeep: string;
  lockChanged: string;

  /** The second step at sign-in */
  codeTitle: string;
  codeLede: (agency: string) => string;
  codeLabel: string;
  backupLabel: string;
  backupLede: string;
  useBackup: string;
  useApp: string;
  badCode: string;
  badBackup: string;
  verify: string;

  /** Forgot password */
  forgotTitle: string;
  forgotLede: string;
  sendLink: string;
  forgotSentTitle: string;
  forgotSent: (email: string, hours: number) => string;
  forgotNotGot: string;
  sendAgain: string;
  /** Beside the disabled Send it again button while it waits. */
  sendAgainIn: (seconds: number) => string;
  sentAgain: string;
  useOtherEmail: string;

  /** Set password (invite and reset) */
  setTitle: string;
  setLede: string;
  /** Under the heading when the link is good: whose password this sets. */
  setFor: (email: string) => string;
  newPassword: string;
  confirmPassword: string;
  setButton: string;
  tooShort: (min: number) => string;
  mismatch: string;
  /** The second box is empty. */
  againMissing: string;
  badLink: string;
  askAgain: string;
  setDoneTitle: string;
  setDoneBody: string;

  /** Two-step setup */
  twoStepTitle: string;
  twoStepLede: string;
  stepPassword: string;
  stepScan: string;
  stepCodes: string;
  confirmLede: string;
  wrongPassword: string;
  scanLede: string;
  qrLabel: string;
  manualKey: string;
  /** S02 F02 C02: on a phone the code cannot be scanned from its own screen; a button opens the authenticator app instead. */
  phoneLede: string;
  addToApp: string;
  addToAppHint: string;
  manualKeyPhone: string;
  copyKey: string;
  keyCopied: string;
  appCodeLabel: string;
  /** Next was pressed before all six digits were typed. */
  codeMissing: string;
  codesLede: string;
  copyCodes: string;
  copied: string;
  downloadCodes: string;
  codesFile: string;
  codesDone: string;
  /** D-174: after the last step, what happened and the button to go on. */
  onTitle: string;
  onText: string;
  onGo: string;

  signOut: string;

  /** PLAT-01 (D-60): what the app is for, at the top of the panel beside the form. */
  aboutTitle: (app: AuthApp, agency: string) => string;
  aboutBody: Record<AuthApp, string>;
  /** PLAT-01 (D-60): the help beside or under the sign-in form. */
  helpTitle: string;
  helpBody: string;
  phoneTitle: string;
  phoneBody: string;
  phoneLink: string;
  /** The other language's own name, for the language switch on a signed-out page. */
  otherLanguage: string;
}

const en: AuthWords = {
  poweredBy: "Powered by",
  backToSignIn: "Back to sign in",
  workEmail: "Work email",
  password: "Password",
  showPassword: "Show password",
  hidePassword: "Hide password",
  failed: "We could not reach the server. Check your connection, then try again.",
  tooMany: "Too many tries. Wait a minute, then try again.",
  emailMissing: "Type your work email.",
  emailBad: "Type a full email address, such as name@example.com.",
  passwordMissing: "Type your password.",

  signInTitle: "Sign in",
  signInLede: (agency) => `Staff sign-in for ${ending(agency)}`,
  forgotLink: "Forgot your password?",
  signIn: "Sign in",
  badPassword: "That email and password don't match. Check them, then try again.",
  notHere: (agency) => `This account can't sign in to ${agency}. Use the address your agency gave you.`,
  switchedOff: (agency) => `Your account at ${agency} is switched off. If you still work there, ask your office to turn it back on.`,
  signedOutNote: "You signed out.",
  idleNote: (minutes) => `You were signed out after ${minutes} minutes without use. Sign in again to go on.`,
  lockedOutNote: (tries) => `You were signed out after ${tries} wrong lock codes. Sign in again, then choose a new lock code.`,

  idleTitle: "Are you still there?",
  idleBody: (seconds) => `For privacy, you will be signed out in ${seconds} seconds.`,
  idleUploading: (percent) => `Your video is still uploading (${percent}%).`,
  idleUploadingText: "If you are signed out, it stops. You can finish it after you sign in again.",
  stayIn: "Stay signed in",

  lockSetTitle: "Choose a lock code",
  lockSetLede: (minutes) => `The app locks after ${minutes} minutes without use. These 6 digits open it again on this phone. Don't use your phone's own code.`,
  lockNew: "Lock code",
  lockAgain: "Type it again",
  lockMismatch: "The two codes are not the same. Type them again.",
  lockTooEasy: "Choose a code that is not one digit 6 times or a run such as 123456.",
  lockSave: "Save lock code",
  lockTitle: "The app is locked",
  lockLede: (name) => `Signed in as ${name}. Type your lock code to go on.`,
  lockCode: "Lock code",
  lockOpen: "Open app",
  lockWrong: (left) => (left === 1 ? "That code is wrong. 1 try left, then you are signed out." : `That code is wrong. ${left} tries left.`),
  lockForgot: "Forgot your code?",
  lockSignOut: "Sign out",
  lockChange: "Change lock code",
  lockChangeLede: "Type the code you use now, then the new one twice. Wrong codes here count toward the same tries as the lock.",
  lockCurrent: "Lock code now",
  lockNewCode: "New lock code",
  lockKeep: "Keep my code",
  lockChanged: "Lock code changed",

  codeTitle: "Enter your code",
  codeLede: (agency) => `Open your authenticator app and type the 6-digit code for ${ending(agency)}`,
  codeLabel: "6-digit code",
  backupLabel: "Backup code",
  backupLede: "Type one of the backup codes you saved when you turned on two-step sign-in. Each code works once.",
  useBackup: "Use a backup code instead",
  useApp: "Use your authenticator app instead",
  badCode: "That code didn't work. Codes change every 30 seconds, so type the newest one.",
  badBackup: "That backup code didn't work. Check it, or use another one.",
  verify: "Continue",

  forgotTitle: "Reset your password",
  forgotLede: "Type your work email. We'll send you a link to set a new password.",
  sendLink: "Send link",
  forgotSentTitle: "Check your email",
  forgotSent: (email, hours) => `If ${email} has an account here, a link is on its way. It works for ${hours} hours.`,
  forgotNotGot: "Didn't get it? Check your spam folder, or send it again.",
  sendAgain: "Send it again",
  sendAgainIn: (seconds) => `You can send it again in ${seconds} s.`,
  sentAgain: "We sent another link.",
  useOtherEmail: "Use another email",

  setTitle: "Set your password",
  setLede: "A short sentence is easy to remember and hard to guess.",
  setFor: (email) => `For ${email}`,
  newPassword: "New password",
  confirmPassword: "Type it again",
  setButton: "Set password",
  tooShort: (min) => `Use at least ${min} characters.`,
  mismatch: "The two passwords don't match.",
  againMissing: "Type the password again.",
  badLink: "This link has expired or was already used.",
  askAgain: "Get new link",
  setDoneTitle: "Password set",
  setDoneBody: "Sign in with your email and your new password.",

  twoStepTitle: "Turn on two-step sign-in",
  twoStepLede: "Each sign-in needs your password and a code from an app on your phone. This keeps the records of the people you serve safe if someone learns your password.",
  stepPassword: "Confirm your password",
  stepScan: "Scan the code",
  stepCodes: "Save backup codes",
  confirmLede: "Type your password to start.",
  wrongPassword: "That password is not right. Try again.",
  scanLede: "Open an authenticator app, such as Google Authenticator, Microsoft Authenticator or 1Password. Add an account, then scan this code.",
  qrLabel: "QR code to add this account to your authenticator app",
  manualKey: "Can't scan it? Type this key in the app:",
  phoneLede: "Install an authenticator app, such as Google Authenticator, Microsoft Authenticator or 1Password. Then tap Add to app.",
  addToApp: "Add to app",
  addToAppHint: "Opens your authenticator app with this account.",
  manualKeyPhone: "Nothing opened? Copy this key into the app:",
  copyKey: "Copy key",
  keyCopied: "Copied",
  appCodeLabel: "Code from the app",
  codeMissing: "Type the 6-digit code from your app.",
  codesLede: "If you lose your phone, each of these codes lets you sign in once. Keep them somewhere safe, away from this computer. You will not see them again.",
  copyCodes: "Copy codes",
  copied: "Copied",
  downloadCodes: "Download",
  codesFile: "backup-codes.txt",
  codesDone: "I saved them",
  onTitle: "Two-step sign-in is on",
  onText: "Each time you sign in, type your password, then the code from your app. If you lose your phone, use one of your backup codes.",
  onGo: "Continue",

  signOut: "Sign out",

  aboutTitle: (app, agency) =>
    app === "staff" ? `${agency} staff app` : app === "field" ? `${agency} consultant app` : `${agency} portal for families and home staff`,
  aboutBody: {
    staff: "For the office and supervisors: individuals, plans, visits, approvals and billing.",
    field: "Check in at each visit, write the clinical note and log your miles, on your phone.",
    portal: "Read and sign the plans sent to you, and finish the training you are given.",
  },
  helpTitle: "Can't sign in?",
  helpBody: "Call or email your office. If you lost your phone, sign in with one of your backup codes.",
  phoneTitle: "On your phone?",
  phoneBody: "Visits, notes and check-in are in the consultant app.",
  phoneLink: "Open the consultant app",
  otherLanguage: "Español",
};

const es: AuthWords = {
  poweredBy: "Con tecnología de",
  backToSignIn: "Volver a entrar",
  workEmail: "Correo del trabajo",
  password: "Contraseña",
  showPassword: "Mostrar contraseña",
  hidePassword: "Ocultar contraseña",
  failed: "No pudimos conectar con el servidor. Revise su conexión e inténtelo de nuevo.",
  tooMany: "Demasiados intentos. Espere un minuto e inténtelo de nuevo.",
  emailMissing: "Escriba su correo del trabajo.",
  emailBad: "Escriba un correo completo, como nombre@ejemplo.com.",
  passwordMissing: "Escriba su contraseña.",

  signInTitle: "Entrar",
  signInLede: (agency) => `Acceso del personal de ${ending(agency)}`,
  forgotLink: "¿Olvidó su contraseña?",
  signIn: "Entrar",
  badPassword: "El correo y la contraseña no coinciden. Revíselos e inténtelo de nuevo.",
  notHere: (agency) => `Esta cuenta no puede entrar a ${agency}. Use la dirección que le dio su agencia.`,
  switchedOff: (agency) => `Su cuenta en ${agency} está desactivada. Si todavía trabaja ahí, pídale a su oficina que la vuelva a activar.`,
  signedOutNote: "Cerró la sesión.",
  idleNote: (minutes) => `Se cerró su sesión después de ${minutes} minutos sin uso. Entre otra vez para seguir.`,
  lockedOutNote: (tries) => `Se cerró su sesión después de ${tries} códigos de bloqueo incorrectos. Entre otra vez y elija un código nuevo.`,

  idleTitle: "¿Sigue ahí?",
  idleBody: (seconds) => `Por privacidad, su sesión se cerrará en ${seconds} segundos.`,
  idleUploading: (percent) => `Su video se sigue subiendo (${percent}%).`,
  idleUploadingText: "Si se cierra su sesión, se detiene. Puede terminarlo cuando vuelva a entrar.",
  stayIn: "Seguir en la sesión",

  lockSetTitle: "Elija un código de bloqueo",
  lockSetLede: (minutes) => `La aplicación se bloquea después de ${minutes} minutos sin uso. Estos 6 dígitos la abren otra vez en este teléfono. No use el código de su teléfono.`,
  lockNew: "Código de bloqueo",
  lockAgain: "Escríbalo otra vez",
  lockMismatch: "Los dos códigos no son iguales. Escríbalos otra vez.",
  lockTooEasy: "Elija un código que no sea un dígito 6 veces ni una serie como 123456.",
  lockSave: "Guardar código",
  lockTitle: "La aplicación está bloqueada",
  lockLede: (name) => `Sesión de ${name}. Escriba su código de bloqueo para seguir.`,
  lockCode: "Código de bloqueo",
  lockOpen: "Abrir la aplicación",
  lockWrong: (left) => (left === 1 ? "Ese código no es correcto. Le queda 1 intento; después se cierra la sesión." : `Ese código no es correcto. Le quedan ${left} intentos.`),
  lockForgot: "¿Olvidó el código?",
  lockSignOut: "Cerrar sesión",
  lockChange: "Cambiar código de bloqueo",
  lockChangeLede: "Escriba el código que usa ahora y luego el nuevo dos veces. Los códigos incorrectos aquí cuentan para los mismos intentos que el bloqueo.",
  lockCurrent: "Código actual",
  lockNewCode: "Código nuevo",
  lockKeep: "Conservar mi código",
  lockChanged: "Código de bloqueo cambiado",

  codeTitle: "Escriba su código",
  codeLede: (agency) => `Abra su aplicación de autenticación y escriba el código de 6 dígitos de ${ending(agency)}`,
  codeLabel: "Código de 6 dígitos",
  backupLabel: "Código de respaldo",
  backupLede: "Escriba uno de los códigos de respaldo que guardó al activar el acceso en dos pasos. Cada código funciona una vez.",
  useBackup: "Usar un código de respaldo",
  useApp: "Usar la aplicación de autenticación",
  badCode: "Ese código no funcionó. Los códigos cambian cada 30 segundos; escriba el más reciente.",
  badBackup: "Ese código de respaldo no funcionó. Revíselo o use otro.",
  verify: "Continuar",

  forgotTitle: "Restablecer la contraseña",
  forgotLede: "Escriba su correo del trabajo. Le enviaremos un enlace para crear una contraseña nueva.",
  sendLink: "Enviar enlace",
  forgotSentTitle: "Revise su correo",
  forgotSent: (email, hours) => `Si ${email} tiene una cuenta aquí, le enviamos un enlace. Funciona durante ${hours} horas.`,
  forgotNotGot: "¿No le llegó? Revise la carpeta de correo no deseado, o envíelo otra vez.",
  sendAgain: "Enviar otra vez",
  sendAgainIn: (seconds) => `Puede enviarlo otra vez en ${seconds} s.`,
  sentAgain: "Le enviamos otro enlace.",
  useOtherEmail: "Usar otro correo",

  setTitle: "Cree su contraseña",
  setLede: "Una frase corta es fácil de recordar y difícil de adivinar.",
  setFor: (email) => `Para ${email}`,
  newPassword: "Contraseña nueva",
  confirmPassword: "Escríbala otra vez",
  setButton: "Guardar contraseña",
  tooShort: (min) => `Use al menos ${min} caracteres.`,
  mismatch: "Las dos contraseñas no coinciden.",
  againMissing: "Escriba la contraseña otra vez.",
  badLink: "Este enlace venció o ya se usó.",
  askAgain: "Pedir un enlace nuevo",
  setDoneTitle: "Contraseña guardada",
  setDoneBody: "Entre con su correo y su contraseña nueva.",

  twoStepTitle: "Active el acceso en dos pasos",
  twoStepLede: "Cada vez que entre necesitará su contraseña y un código de una aplicación en su teléfono. Así los expedientes de las personas que atienden siguen seguros aunque alguien conozca su contraseña.",
  stepPassword: "Confirme su contraseña",
  stepScan: "Escanee el código",
  stepCodes: "Guarde los códigos de respaldo",
  confirmLede: "Escriba su contraseña para empezar.",
  wrongPassword: "Esa contraseña no es correcta. Inténtelo de nuevo.",
  scanLede: "Abra una aplicación de autenticación, como Google Authenticator, Microsoft Authenticator o 1Password. Agregue una cuenta y escanee este código.",
  qrLabel: "Código QR para agregar esta cuenta a su aplicación de autenticación",
  manualKey: "¿No puede escanearlo? Escriba esta clave en la aplicación:",
  phoneLede: "Instale una aplicación de autenticación, como Google Authenticator, Microsoft Authenticator o 1Password. Luego toque Agregar a la app.",
  addToApp: "Agregar a la app",
  addToAppHint: "Abre su aplicación de autenticación con esta cuenta.",
  manualKeyPhone: "¿No se abrió nada? Copie esta clave en la aplicación:",
  copyKey: "Copiar clave",
  keyCopied: "Copiada",
  appCodeLabel: "Código de la aplicación",
  codeMissing: "Escriba el código de 6 dígitos de su aplicación.",
  codesLede: "Si pierde su teléfono, cada uno de estos códigos le permite entrar una vez. Guárdelos en un lugar seguro, lejos de esta computadora. No los volverá a ver.",
  copyCodes: "Copiar códigos",
  copied: "Copiados",
  downloadCodes: "Descargar",
  codesFile: "codigos-de-respaldo.txt",
  codesDone: "Ya los guardé",
  onTitle: "El acceso en dos pasos está activado",
  onText: "Cada vez que entre, escriba su contraseña y luego el código de su aplicación. Si pierde su teléfono, use uno de sus códigos de respaldo.",
  onGo: "Continuar",

  signOut: "Salir",

  aboutTitle: (app, agency) =>
    app === "staff"
      ? `Aplicación del personal de ${agency}`
      : app === "field"
        ? `Aplicación de consultores de ${agency}`
        : `Portal de ${agency} para familias y personal del hogar`,
  aboutBody: {
    staff: "Para la oficina y los supervisores: personas atendidas, planes, visitas, aprobaciones y facturación.",
    field: "Registre su llegada a cada visita, escriba la nota de la sesión y anote sus millas, en su teléfono.",
    portal: "Lea y firme los planes que le envían y termine la capacitación que le asignan.",
  },
  helpTitle: "¿No puede entrar?",
  helpBody: "Llame o escriba a su oficina. Si perdió su teléfono, entre con uno de sus códigos de respaldo.",
  phoneTitle: "¿Está en su teléfono?",
  phoneBody: "Las visitas, las notas y el registro de llegada están en la aplicación de consultores.",
  phoneLink: "Abrir la aplicación de consultores",
  otherLanguage: "English",
};

export function authWords(lang: Lang): AuthWords {
  return lang === "es" ? es : en;
}
