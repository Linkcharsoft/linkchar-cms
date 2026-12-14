const cli = {
  emails: {
    invite: {
      subject: 'Te invitaron al panel de contenido',
      subjectFor: 'Te invitaron al panel de contenido de {product}',
      title: 'Te invitaron al panel de contenido',
      body: 'Para crear tu cuenta, elegí tu contraseña desde este link:',
      action: 'Crear mi cuenta',
      copyLink: 'Si el botón no funciona, copiá este link y pegalo en el navegador: {url}',
      expires: 'Si el link venció, pedile a quien te invitó que te reenvíe la invitación.',
      ignore: 'Si no esperabas esta invitación, ignorá este email.'
    },
    recovery: {
      subject: 'Elegí una contraseña nueva',
      subjectFor: 'Elegí una contraseña nueva para el panel de {product}',
      title: 'Elegí una contraseña nueva',
      body: 'Pediste recuperar la contraseña del panel de contenido. Entrá desde este link para elegir una nueva:',
      action: 'Elegir una contraseña nueva',
      copyLink: 'Si el botón no funciona, copiá este link y pegalo en el navegador: {url}',
      expires: 'Si el link venció, pedí uno nuevo desde "Olvidé mi contraseña".',
      ignore: 'Si no fuiste vos, ignorá este email: tu contraseña no cambia.'
    }
  },
  starter: {
    settings: 'Datos del sitio',
    siteName: 'Nombre del sitio',
    tagline: 'Descripción corta',
    shareImage: 'Imagen al compartir',
    home: 'Inicio',
    hero: 'Portada',
    title: 'Título',
    intro: 'Introducción',
    folder: 'Sitio',
    notFound: 'No encontramos esta página'
  }
} as const

export default cli
