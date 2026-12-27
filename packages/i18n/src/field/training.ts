// The consultant app's training words, English and Spanish (VISIT-11).

const en = {
  title: "My training",
  backToTraining: "Back to My training",
  lede: "Short lessons from the office. Watch or read each one, then answer a few questions.",
  noCourses: "No courses for you",
  noCoursesText: "When the office gives you a course, it shows here and we email you.",
  /** D-131: the Status filter over the courses. */
  shown: "Which courses",
  course: "Course",
  given: "Given",
  status: "Status",
  filter: { all: "All courses", open: "To do", done: "Finished" },
  noneIn: { open: "No courses to do", done: "No finished courses" },
  noneInText: { open: "You finished every course the office gave you.", done: "A course shows here once you finish its last lesson." },
  finished: (course: string, day: string) => `You finished ${course} on ${day}`,
  finishedText: "The office can see that you finished. You can open any lesson again.",
  certificate: "Download your certificate",
  notSaved: "The lesson could not be saved. Try again.",
  notFound: "Not found",
  noCertificate: "There is no certificate yet: the course is not finished, or it was taken back.",
};

const es: typeof en = {
  title: "Mi capacitación",
  backToTraining: "Volver a Mi capacitación",
  lede: "Lecciones cortas de la oficina. Vea o lea cada una y luego conteste unas preguntas.",
  noCourses: "No tiene cursos",
  noCoursesText: "Cuando la oficina le asigne un curso, aparecerá aquí y le enviaremos un correo.",
  shown: "Qué cursos",
  course: "Curso",
  given: "Asignado",
  status: "Estado",
  filter: { all: "Todos los cursos", open: "Por hacer", done: "Terminados" },
  noneIn: { open: "No hay cursos por hacer", done: "No hay cursos terminados" },
  noneInText: { open: "Terminó todos los cursos que la oficina le dio.", done: "Un curso aparece aquí cuando termina su última lección." },
  finished: (course, day) => `Terminó ${course} el ${day}`,
  finishedText: "La oficina puede ver que terminó. Puede abrir cualquier lección de nuevo.",
  certificate: "Descargar su certificado",
  notSaved: "No se pudo guardar la lección. Intente de nuevo.",
  notFound: "No se encontró",
  noCertificate: "Aún no hay certificado: el curso no está terminado o se retiró.",
};

export const training = { en, es };
