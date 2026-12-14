const core = {
  common: {
    yes: 'Sí',
    no: 'No',
    empty: '—',
    changed: 'Cambió'
  },
  validation: {
    required: 'Este campo es obligatorio',
    invalid: 'Revisá este dato',
    maxLength: 'Usá hasta {max} caracteres',
    pattern: 'Revisá el formato de este dato',
    email: 'Ingresá un email válido',
    url: 'Ingresá una URL que empiece con https://',
    phone: 'Ingresá un teléfono válido',
    slug: 'Usá minúsculas, números y guiones',
    video: 'Pegá un link de YouTube o Vimeo',
    richText: 'Revisá este texto',
    number: 'Ingresá un número',
    min: 'El mínimo es {min}',
    max: 'El máximo es {max}',
    date: 'Elegí una fecha del calendario',
    option: 'Elegí una opción válida',
    color: 'Usá un color como #1f5fa8',
    maxOptions: 'Elegí hasta {max}',
    minOptions: 'Elegí al menos {min}',
    linkEntry: 'Elegí una página o un contenido del sitio',
    linkType: 'Elegí una de las opciones',
    linkInternal: 'La URL tiene que empezar con / (por ejemplo /contacto)',
    linkExternal: 'Ingresá una URL que empiece con https://',
    linkEmail: 'Ingresá un email válido',
    linkTel: 'Ingresá un teléfono válido',
    linkAnchor: 'La sección tiene que empezar con # (por ejemplo #contacto)',
    variant: 'Elegí una de las opciones',
    time: 'Usá el formato 09:30',
    timeOrder: 'El cierre no puede ser a la misma hora que la apertura',
    file: 'Elegí otro archivo',
    maxImages: 'Quitá imágenes: el máximo es {max}',
    minImages: 'Agregá imágenes: el mínimo es {min}',
    reference: 'El contenido elegido ya no está disponible. Elegí otro.',
    maxItems: 'Podés cargar hasta {max}',
    minItems: 'Cargá al menos {min}',
    blockType: 'Este bloque ya no existe: borralo para poder guardar.',
    maxBlocks: 'Borrá bloques: el máximo es {max}',
    minBlocks: { one: 'Cargá al menos {count} bloque', other: 'Cargá al menos {count} bloques' },
    translationMissing: 'Falta en {language}',
    altOf: 'Texto alternativo de {field}',
    posterOf: 'Portada del video de {field}',
    altMissing: 'Falta el texto alternativo en {language}',
    slugTaken: 'Ya hay otro contenido con esta URL',
    slugLive: 'En el sitio, "{title}" todavía usa esta URL. Publicá los dos juntos, o cambiá esta antes de publicar.'
  },
  errors: {
    invalidData: 'Revisá los datos ingresados.',
    network: 'No pudimos conectarnos. Revisá tu conexión y volvé a intentar.',
    forbidden: 'No tenés permiso para hacer esto.',
    unknownEntry: 'No encontramos este tipo de contenido. Recargá la página; si sigue pasando, avisá a soporte.',
    documents: {
      saveFailed: 'No pudimos guardar. Revisá tu conexión.',
      gone: 'El contenido ya no existe. Recargá la página.',
      busy: 'Hay muchos cambios a la vez. Esperá unos segundos y volvé a intentar.',
      createFailed: 'No pudimos crear el contenido. Intentá de nuevo.',
      updateFailed: 'No pudimos guardar el cambio. Intentá de nuevo.'
    },
    versions: {
      gone: 'Esa versión ya no existe.',
      notPublished: 'Este contenido todavía no se publicó.',
      slugTaken: 'Otro contenido usa ahora la URL de esa versión. Cambiá la URL de ese otro contenido y volvé a restaurarla.',
      failed: 'No pudimos restaurar. Intentá de nuevo.'
    },
    trash: {
      slugTaken: 'Otro contenido usa ahora su URL. Cambiá la URL de ese otro contenido y volvé a recuperarlo.',
      restoreFailed: 'Recargá la página y volvé a intentar; si sigue fallando, avisá a soporte.',
      notTrashed: 'Ya no está en la papelera (puede que alguien lo haya recuperado). Recargá la página.',
      stillPublished: 'Sigue publicado: publicá los cambios para quitarlo del sitio y después eliminalo.',
      purgeFailed: 'Recargá la página y volvé a intentar.'
    },
    publish: {
      stale: 'Hubo cambios mientras revisabas. Actualizá la lista y volvé a publicar.',
      nothing: 'No hay cambios para publicar.',
      forbidden: 'No tenés permiso para publicar. Pedíselo a un administrador.',
      slugTaken: 'Dos contenidos quedarían con la misma URL. Cambiá una de las dos y volvé a publicar.',
      invalidSlug: 'Una de las URLs nuevas no es válida. Revisala y volvé a publicar.',
      failed: 'No pudimos publicar. Intentá de nuevo.',
      building: 'El sitio todavía se está actualizando con la publicación anterior. Esperá a que termine y volvé a publicar.'
    },
    build: {
      target_missing: 'Falta configurar cómo se actualiza el sitio. Avisá a soporte: reintentar no lo resuelve.',
      hook_refused: 'El servicio que actualiza el sitio rechazó el pedido. Avisá a soporte: reintentar no lo resuelve.',
      hook_unreachable: 'No pudimos iniciar la actualización del sitio.',
      build_failed: 'Falló la actualización del sitio.',
      build_cancelled: 'La actualización del sitio se canceló antes de terminar.',
      unconfirmed: 'No recibimos la confirmación del sitio en 30 minutos.'
    },
    media: {
      altRequired: 'El texto alternativo es obligatorio para las imágenes.',
      invalidFolder: 'No pudimos procesar el archivo. Volvé a subirlo; si sigue fallando, avisá a soporte.',
      invalidType: 'Tipo de archivo no permitido.',
      tooLarge: 'El archivo supera los {max} MB.',
      invalidDimensions: 'No pudimos procesar el archivo. Volvé a subirlo; si sigue fallando, avisá a soporte.',
      invalidPreview: 'No pudimos procesar el archivo. Volvé a subirlo; si sigue fallando, avisá a soporte.',
      invalidFocalPoint: 'No pudimos guardar el encuadre. Volvé a intentar.',
      invalidPoster: 'La portada tiene que ser una imagen ya subida.',
      registerFailed: 'No pudimos guardar el archivo. Volvé a subirlo; si sigue fallando, avisá a soporte.',
      gone: 'El archivo ya no existe.',
      updateFailed: 'No pudimos guardar los cambios. Intentá de nuevo.',
      replaceTrashed: 'Recuperalo para poder reemplazarlo.',
      replaceType: 'Elegí un archivo del mismo tipo ({type}).',
      replaceFailed: 'No pudimos reemplazar el archivo. Volvé a intentar; si sigue fallando, avisá a soporte.'
    },
    users: {
      forbidden: 'No tenés permiso para gestionar a este usuario.',
      emailTaken: 'Ya existe un usuario con ese email.',
      emailRateLimit: 'Se alcanzó el límite de emails por hora. Intentá de nuevo más tarde.',
      inviteFailed: 'No pudimos enviar la invitación. Intentá de nuevo.',
      saveFailed: 'No pudimos guardar los cambios. Intentá de nuevo.',
      alreadySignedIn: 'Este usuario ya ingresó: puede usar "Olvidé mi contraseña".',
      deleteSignedIn: 'Este usuario ya ingresó: desactivalo en lugar de borrarlo.',
      deleteInviteFailed: 'No pudimos eliminar la invitación. Intentá de nuevo.',
      mfaResetFailed: 'No pudimos restablecer la verificación en dos pasos. Intentá de nuevo.'
    },
    account: {
      nameFailed: 'No pudimos guardar tu nombre. Intentá de nuevo.',
      invalidPhoto: 'La foto no es válida.',
      photoFailed: 'No pudimos guardar la foto. Intentá de nuevo.',
      wrongPassword: 'La contraseña actual no es correcta.',
      weakPassword: 'La contraseña es muy débil: usá al menos {min} caracteres con letras y números.',
      samePassword: 'La nueva contraseña tiene que ser distinta de la anterior.',
      passwordFailed: 'No pudimos guardar la contraseña. Intentá de nuevo.',
      toursFailed: 'No pudimos reiniciar las guías. Intentá de nuevo.'
    },
    auth: {
      rateLimit: 'Demasiados intentos. Esperá unos minutos.',
      inactive: 'Tu cuenta está desactivada. Contactá a un administrador.',
      wrongCredentials: 'Email o contraseña incorrectos.',
      linkRequired: 'Este paso solo funciona desde el link que te llegó por email. Pedí uno nuevo.',
      nameFailed: 'Guardamos tu contraseña, pero no tu nombre. Podés cambiarlo después.'
    }
  },
  forms: {
    emailRequired: 'Ingresá el email',
    emailInvalid: 'Ingresá un email válido',
    passwordRequired: 'Ingresá tu contraseña',
    currentPasswordRequired: 'Ingresá tu contraseña actual',
    newPasswordRequired: 'Ingresá una contraseña',
    passwordLength: 'Usá al menos {min} caracteres',
    passwordLetter: 'Incluí al menos una letra',
    passwordDigit: 'Incluí al menos un número',
    confirmRequired: 'Repetí la contraseña',
    confirmMismatch: 'Las contraseñas no coinciden',
    nameRequired: 'Ingresá el nombre',
    nameLength: 'Usá hasta {max} caracteres',
    roleRequired: 'Elegí un rol',
    codeRequired: 'Ingresá el código',
    codeFormat: 'El código tiene 6 números',
    deviceRequired: 'Elegí un celular'
  },
  diff: {
    otherFile: 'Otro archivo',
    images: { one: '{count} imagen', other: '{count} imágenes' },
    deleted: 'Contenido eliminado',
    openingHours: 'Horarios'
  },
  relations: {
    trashedTag: 'En la papelera',
    trashed: 'está en la papelera',
    hiddenTag: 'Oculto',
    hidden: 'está oculto',
    unpublishingTag: 'Se quita al publicar',
    unpublishing: 'se quita del sitio al publicar',
    newTag: 'Listo para publicar',
    new: 'todavía no está publicado: sale con la próxima publicación',
    missing: '{name} {reason}: no va a aparecer en el sitio.',
    notice: '{name} {reason}.',
    deleted: 'Un contenido elegido ya no existe: no va a aparecer en el sitio. Elegí otro o quitalo.',
    incomplete: '{name} no se publica hasta completar sus campos: no va a aparecer en el sitio.',
    notSelected: '{name} no está marcado para publicar: no va a aparecer en el sitio.',
    usedLive: 'Lo usa {name}, que sigue en el sitio: al publicar va a quedar sin esto.'
  },
  collection: {
    new: 'Crear {name}',
    untitled: '{name} sin título',
    copy: '{title} (copia)',
    copySlug: 'copia'
  },
  section: {
    hide: 'Ocultar esta sección'
  },
  seo: {
    label: 'Cómo aparece en Google y al compartir',
    help: 'Cómo se ve esta página en Google y al compartir el link.',
    title: 'Título para Google',
    titleHelp: 'Ideal hasta 60 caracteres.',
    titleHelpFallback: 'Ideal hasta 60 caracteres. Si lo dejás vacío, se usa el título.',
    description: 'Descripción para Google',
    descriptionHelpFallback: 'Si la dejás vacía, se usa el resumen.',
    image: 'Imagen al compartir',
    imageHelp: 'Se ve al compartir el link en WhatsApp o redes. Ideal 1200 × 630 px.'
  }
} as const

export default core
