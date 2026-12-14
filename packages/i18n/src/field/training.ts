// The consultant app's training words, English and Spanish (VISIT-11).

const en = {
  title: "My training",
  backToMe: "Back to Me",
  backToTraining: "Back to My training",
  lede: "Courses the office gave you. Each lesson is short: watch it or read it, then answer a few questions.",
  noCourses: "No courses for you",
  noCoursesText: "When the office gives you a course, it shows here and we email you.",
  finished: (course: string, day: string) => `You finished ${course} on ${day}`,
  finishedText: "The office can see that you finished. You can open any lesson again.",
  certificate: "Download your certificate",
  notSaved: "The lesson could not be saved. Try again.",
  notFound: "Not found",
  noCertificate: "There is no certificate yet: the course is not finished, or it was taken back.",
};

const es: typeof en = {
  title: "Mi capacitación",
  backToMe: "Volver a Yo",
  backToTraining: "Volver a Mi capacitación",
  lede: "Cursos que le asignó la oficina. Cada lección es corta: véala o léala, y luego conteste unas preguntas.",
  noCourses: "No tiene cursos",
  noCoursesText: "Cuando la oficina le asigne un curso, aparecerá aquí y le enviaremos un correo.",
  finished: (course, day) => `Terminó ${course} el ${day}`,
  finishedText: "La oficina puede ver que terminó. Puede abrir cualquier lección de nuevo.",
  certificate: "Descargar su certificado",
  notSaved: "No se pudo guardar la lección. Intente de nuevo.",
  notFound: "No se encontró",
  noCertificate: "Aún no hay certificado: el curso no está terminado o se retiró.",
};

export const training = { en, es };
