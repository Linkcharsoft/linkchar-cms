const status = {
  documentStatus: {
    hidden: 'Oculto',
    new: 'Listo para publicar',
    incomplete: 'Incompleto',
    published: 'Publicado',
    changed: 'Cambios sin publicar',
    changedIncomplete: 'Publicado · falta completar',
    unpublishing: 'Se quita al publicar'
  },
  documentStatusHelp: {
    hidden: 'No aparece en el sitio. Para mostrarlo, activá "Mostrar en el sitio".',
    new: 'Todavía no está en el sitio. Sale en la próxima publicación.',
    incomplete: 'Todavía no está en el sitio: faltan campos obligatorios para publicarlo.',
    published: 'Está en el sitio, igual que acá.',
    changed: 'Está en el sitio. Los cambios salen en la próxima publicación.',
    changedIncomplete: 'Está en el sitio como estaba. Los cambios no salen hasta completar lo que falta.',
    unpublishing: 'Está en el sitio y se quita en la próxima publicación.'
  },
  publishStatus: {
    building: 'Publicando',
    buildingStarted: 'Publicando · recién empezó',
    buildingFor: 'Publicando · hace {minutes} min',
    deploying: 'Publicando · casi listo',
    success: 'Publicada',
    failed: 'Falló la publicación',
    unconfirmed: 'Sin confirmar'
  },
  publishStatusHelp: {
    building: 'El sitio se está actualizando. Suele tardar unos 5 minutos.',
    deploying: 'Los cambios ya están preparados y se están poniendo en línea. Suele tardar 2 o 3 minutos más; no hace falta reintentar.',
    success: 'El sitio ya muestra estos cambios.',
    failed: 'No pudimos actualizar el sitio, que sigue mostrando la versión anterior. Reintentá desde Publicar; si vuelve a fallar, avisá a soporte.',
    failedNoPublish: 'No pudimos actualizar el sitio, que sigue mostrando la versión anterior. Un administrador puede reintentarlo desde Publicar.',
    failedHere: 'No pudimos actualizar el sitio, que sigue mostrando la versión anterior. Reintentalo; si vuelve a fallar, avisá a soporte.',
    unconfirmed: 'No recibimos la confirmación de que el sitio se actualizó. Revisá el sitio: si no ves los cambios, avisá a soporte.'
  },
  roles: {
    editor: 'Editor',
    admin: 'Administrador',
    superadmin: 'Equipo técnico'
  },
  roleHelp: {
    editor: 'Puede editar contenido; publicar, solo si se lo permitís.',
    admin: 'Puede editar, publicar, ver la actividad y gestionar usuarios.',
    superadmin: 'Todo, incluidos los ajustes técnicos. Solo para el equipo que mantiene el sitio.'
  },
  userStatus: {
    active: 'Activo',
    invited: 'Invitación pendiente',
    inactive: 'Desactivado'
  }
} as const

export default status
