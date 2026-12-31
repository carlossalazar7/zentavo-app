// Textos legales. La misma fuente alimenta la pantalla de la app y la página pública de docs/.
// Si cambia lo que la app hace con los datos, hay que actualizar esto y correr `npm run privacy`.

export const DEVELOPER = 'Carlos Salazar';
export const CONTACT_EMAIL = 'carlossalazar2228@gmail.com';
export const CONTACT_URL = `mailto:${CONTACT_EMAIL}`;
export const UPDATED = '30 de diciembre de 2026';

export interface Section {
  title: string;
  paragraphs: string[];
}

export function privacyPolicy(ai = false): Section[] {
  return [
    {
      title: 'En resumen',
      paragraphs: [
        `Zentavo es una app de finanzas personales publicada por ${DEVELOPER}. Lo que anotas se guarda en tu teléfono. No vendemos tus datos, no hay anuncios y no usamos herramientas de seguimiento.`,
      ],
    },
    {
      title: 'Qué datos maneja la app',
      paragraphs: [
        'Los que tú escribes o importas: nombres de perfiles, ingresos, gastos, categorías, deudas, metas de ahorro, topes y notas. Se guardan en una base de datos dentro de tu teléfono. No necesitas crear una cuenta.',
      ],
    },
    {
      title: 'Qué recibimos',
      paragraphs: [
        ai
          ? 'La app no envía tus datos por su cuenta. Solo las funciones de IA envían información, y piden tu permiso antes.'
          : 'Nada. Esta versión no envía tus datos a nuestros servidores ni a terceros.',
        'Google Play puede mostrarnos estadísticas y reportes de fallos agregados si en tu teléfono aceptaste compartir diagnósticos con Google.',
      ],
    },
    ...(ai
      ? [{
          title: 'Funciones de IA',
          paragraphs: [
            'Si las usas y das permiso, Zentavo envía a su servidor y a Google Gemini lo que escribas, la foto del ticket o tus montos de ingresos, gastos y deudas, para generar la respuesta. Puedes reportar una respuesta desde la app; el reporte incluye tu comentario y esa respuesta.',
          ],
        }]
      : []),
    {
      title: 'Cuándo salen datos de tu teléfono',
      paragraphs: [
        'Cuando tú compartes una copia de seguridad o un archivo CSV, el archivo va al destino que elijas. Ese archivo no va cifrado, así que guárdalo en un lugar de confianza.',
        'Según los ajustes de tu teléfono, Android puede incluir los datos de la app en la copia de seguridad de tu cuenta de Google. Esa copia la administra Google y puedes desactivarla en los ajustes del teléfono.',
      ],
    },
    {
      title: 'Permisos',
      paragraphs: [
        ai
          ? 'La cámara se pide solo si eliges leer un ticket. Para importar un respaldo se abre el selector de archivos y la app lee únicamente el archivo que elijas.'
          : 'La app no pide cámara, micrófono, ubicación ni contactos. Para importar un respaldo se abre el selector de archivos y la app lee únicamente el archivo que elijas.',
        'Si activas los avisos de pago, el recordatorio diario o el de una meta de ahorro, la app pide permiso para mostrar notificaciones. Se programan en tu teléfono, sin pasar por ningún servidor. Los avisos de pago muestran el nombre de la deuda, y los de ahorro, el de la meta.',
        'Si pones el widget de Zentavo en tu pantalla de inicio, muestra cuánto puedes gastar hoy a quien vea tu pantalla. Con el bloqueo de la app activado, el monto se oculta.',
      ],
    },
    {
      title: 'Cómo se protegen',
      paragraphs: [
        'Los datos quedan en el espacio privado de la app, protegido por Android y por el bloqueo de tu teléfono. La app no agrega cifrado propio.',
        'Puedes pedir que la app se abra solo con tu huella o el PIN del teléfono. Android hace la comprobación: la app nunca recibe ni guarda tu huella. Con el bloqueo activado, la app también se oculta en las capturas de pantalla y en la lista de apps recientes.',
      ],
    },
    {
      title: 'Conservación y borrado',
      paragraphs: [
        'Tus datos se conservan hasta que los borres. En Perfil y ajustes puedes usar "Vaciar este perfil" o "Borrar todo". También se borran al desinstalar la app.',
        'Cuando borras un solo gasto o una deuda, deja de verse, pero queda marcado en la base de datos del teléfono hasta que vacíes el perfil o borres todo.',
        'Las copias que hayas compartido y las copias de seguridad de Google se borran desde el lugar donde quedaron guardadas.',
      ],
    },
    {
      title: 'Cambios a esta política',
      paragraphs: [
        'Si la app empieza a tratar tus datos de otra forma, por ejemplo con cuentas o funciones de IA, actualizaremos esta página antes y pediremos tu permiso cuando corresponda.',
      ],
    },
    {
      title: 'Contacto',
      paragraphs: [`Para consultas sobre privacidad, escribe a ${DEVELOPER} a ${CONTACT_EMAIL}`],
    },
  ];
}

export const TERMS: Section[] = [
  {
    title: 'No es asesoría financiera',
    paragraphs: [
      'Los cálculos de Zentavo son estimaciones a partir de lo que anotas. Los montos oficiales de tus deudas, intereses y fechas son los de tu banco o acreedor. Las decisiones sobre tu dinero son tuyas.',
    ],
  },
  {
    title: 'Tus datos y tus copias',
    paragraphs: [
      'Como la información vive en tu teléfono, si lo pierdes o borras la app no podemos recuperarla. Guarda una copia de seguridad de vez en cuando.',
    ],
  },
  {
    title: 'Sobre el servicio',
    paragraphs: ['La app se ofrece tal como está y puede tener errores. Si encuentras uno, avísanos.'],
  },
];

const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Página pública que pide Google Play: una dirección web abierta, sin iniciar sesión. */
export function privacyHtml(ai = false): string {
  const linked = (text: string) => escape(text).replace(CONTACT_EMAIL, `<a href="${CONTACT_URL}">${CONTACT_EMAIL}</a>`);
  const paragraphs = (section: Section) => section.paragraphs.map((p) => `<p>${linked(p)}</p>`).join('\n');
  const block = (sections: Section[]) =>
    sections.map((s) => `<h3>${escape(s.title)}</h3>\n${paragraphs(s)}`).join('\n');
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Política de privacidad de Zentavo</title>
<style>
body{font-family:system-ui,sans-serif;max-width:40rem;margin:0 auto;padding:1.5rem 1rem;line-height:1.55;color:#231A45}
h1{color:#5B3FD6;font-size:1.6rem}h2{color:#5B3FD6;margin-top:2.5rem}a{color:#5B3FD6;overflow-wrap:anywhere}
</style>
</head>
<body>
<h1>Política de privacidad de Zentavo</h1>
<p>Última actualización: ${UPDATED}</p>
${block(privacyPolicy(ai))}
<h2>Condiciones de uso</h2>
${block(TERMS)}
</body>
</html>
`;
}
