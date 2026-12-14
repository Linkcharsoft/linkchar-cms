const editor = {
  editor: {
    preview: 'Vista previa',
    previewNeedsUrl: 'Completá la URL para ver la vista previa',
    previewNeedsUrlIn: 'Completá la URL en {language} para ver la vista previa',
    reviewAndPublish: 'Revisar y publicar',
    seeMissing: 'Ver qué falta',
    noChangesToPublish: 'Sin cambios para publicar',
    closePreview: 'Cerrar vista previa',
    moreActions: 'Más acciones',
    missing: 'Para publicar falta completar:',
    missingMore: ' y {count} más',
    resolveFirst: 'Hay cambios que todavía no se guardaron. Esperá a que diga "Guardado" (o tocá Reintentar) y volvé a intentar.',
    session: {
      title: 'Tu sesión venció',
      body: 'Tus cambios siguen en pantalla, pero no se guardan hasta que vuelvas a entrar.',
      account: 'Entrás como {email}',
      submit: 'Entrar y guardar',
      verify: 'Verificar y guardar',
      copyFirst: 'Sin la verificación no podemos guardar: copiá lo que escribiste antes de salir.',
      wrongPassword: 'La contraseña no es correcta.',
      inactive: 'Tu cuenta está desactivada, así que no podemos guardar. Copiá lo que escribiste y contactá a un administrador.',
      network: 'No pudimos conectarnos. Revisá tu conexión y volvé a intentar.',
      otherOpen: 'En este navegador ahora está abierta la cuenta {other}. Para guardar estos cambios, volvé a entrar como {email}.',
      leaveHeader: '¿Salir sin guardar?',
      leaveMessage: 'Tu sesión venció y los últimos cambios no se guardaron. Si salís, se pierden.',
      leave: 'Salir sin guardar',
      otherHeader: '¿Usar otra cuenta?',
      otherMessage: 'Los cambios sin guardar de esta pantalla se pierden. Si los necesitás, copialos antes.',
      back: 'Volver',
      saved: 'Guardamos tus cambios'
    },
    trashedWhileEditing: {
      title: 'No pudimos guardar: lo mandaron a la papelera',
      detail: 'Lo último que escribiste sigue en pantalla, pero no se guardó: copialo antes de salir. Para seguir editando, recuperalo desde {trash}.'
    },
    unsavedOnLeave: {
      title: { one: 'No se guardó {fields} en "{title}"', other: 'No se guardaron {fields} en "{title}"' },
      detail: { one: '{reason} Abrilo de nuevo y volvé a cargarlo.', other: 'Abrilo de nuevo y volvé a cargarlos.' }
    },
    someoneSaved: 'Otra persona guardó cambios',
    reloadAndRetry: 'Recargá la página y volvé a intentar.',
    couldNotFinish: 'No pudimos terminar',
    language: 'Idioma',
    languageHelp: 'Los textos se cargan por idioma. Imágenes y archivos usan los originales salvo que elijas otros; links y opciones son iguales en todos.',
    languageMissing: { one: 'falta {count}', other: 'faltan {count}' },
    languageComplete: 'completo',
    discardSection: {
      header: 'Volver a lo publicado: {label}',
      message: '{label} vuelve a ser igual a lo publicado. El resto de la página no cambia y lo que hay ahora queda guardado en el historial.',
      accept: 'Volver a lo publicado',
      done: '{label}: cambios descartados'
    },
    autosave: {
      idle: 'Todo guardado',
      pending: 'Cambios sin guardar',
      saving: 'Guardando…',
      saved: 'Guardado',
      savedAt: 'Guardado a las {time}',
      partial: 'Guardado, salvo la URL: ya la usa otro contenido',
      invalid: 'Hay campos para corregir',
      conflict: 'Otra persona guardó cambios',
      trashed: 'En la papelera: ya no se guarda',
      signedOut: 'Sesión vencida: sin guardar',
      signIn: 'Volver a entrar',
      error: 'No pudimos guardar',
      retry: 'Reintentar'
    },
    conflict: {
      header: 'Otra persona guardó cambios',
      loadCurrent: 'Cargar la versión actual',
      text: 'Mientras editabas, alguien más guardó cambios{parts}{time}. Para no pisar su trabajo, tus últimos cambios no se aplicaron.',
      parts: ' en {parts}',
      time: ' ({time})',
      kept: 'Tu versión quedó guardada en el historial del contenido, así que no se pierde nada.',
      textNamed: '{name} guardó cambios{parts}{time} mientras editabas. Para no pisar su trabajo, tus últimos cambios no se aplicaron.',
      seeMine: 'Ver mi versión en el historial'
    },
    document: {
      thisContent: 'Este contenido',
      visibilityFailed: 'No pudimos cambiar si se muestra en el sitio. Revisá tu conexión y volvé a intentar.',
      willShow: 'Se va a mostrar en el sitio',
      willHide: 'Se va a ocultar del sitio',
      nextPublish: 'El cambio se aplica en la próxima publicación.',
      trashHeader: 'Mandar a la papelera',
      trashMessage: '{name} se va a la papelera. Podés recuperarlo desde ahí durante 30 días. Si está publicado, se quita del sitio en la próxima publicación.',
      usedBy: 'Lo usan estos contenidos, que al publicar van a quedar sin él:',
      trashFailed: 'No pudimos mandarlo a la papelera. Revisá tu conexión y volvé a intentar.',
      trashed: 'Se mandó a la papelera',
      duplicateFailed: 'No pudimos duplicarlo',
      duplicate: 'Duplicar',
      duplicateNamed: 'Duplicar {name}',
      trash: 'Papelera',
      trashNamed: 'Mandar {name} a la papelera',
      showOnSite: 'Mostrar en el sitio'
    },
    page: {
      backToPublished: 'Volver a lo publicado',
      outline: 'Secciones de la página',
      outlineTitle: 'En esta página',
      goTo: 'Ir a una sección',
      goToLabel: 'Ir a una sección de la página',
      missing: 'Falta completar',
      changed: 'Con cambios',
      changedUnpublished: 'Con cambios sin publicar',
      hidden: 'Oculta',
      hiddenOnSite: 'Oculta en el sitio',
      marksMissing: 'falta completar',
      missingIn: { one: 'falta {count} en {language}', other: 'faltan {count} en {language}' },
      marksChanged: 'con cambios',
      marksHidden: 'oculta',
      hiddenNotice: 'Esta sección no se muestra en el sitio. Activá "Mostrar en el sitio" para volver a mostrarla.',
      usesBefore: 'También muestra contenido de ',
      usesAfter: ', que se edita aparte.',
      and: ' y '
    },
    previewPane: {
      size: 'Tamaño de pantalla',
      resize: 'Ancho de la vista previa',
      open: 'Abrir en otra pestaña',
      frame: 'Vista previa del sitio con los cambios sin publicar',
      frameIn: 'Vista previa del sitio en {language} con los cambios sin publicar',
      devices: { desktop: 'Escritorio', tablet: 'Tablet', mobile: 'Celular' }
    },
    seoPreview: {
      group: 'Vista previa en Google',
      label: 'Así se vería en Google',
      titleMissing: 'Falta el título',
      descriptionMissing: 'Google va a elegir un texto de la página.',
      fallback: 'Lo que dejes vacío se completa con el contenido de la página.'
    },
    history: {
      open: 'Historial',
      now: 'Ahora',
      version: 'Versión',
      reasons: {
        publish: 'Versión publicada',
        restore: 'Borrador antes de restaurar',
        discard: 'Borrador antes de descartar cambios',
        conflict: 'Tu versión, guardada aparte (otra persona editó a la vez)',
        checkpoint: 'Guardado automático'
      },
      thePage: 'La página',
      theDraft: 'El borrador',
      restorePageHeader: 'Restaurar toda la página',
      restoreHeader: 'Restaurar versión',
      restoreMessage: '{scope} vuelve a la versión del {date}. Lo que hay ahora queda guardado en el historial.',
      restore: 'Restaurar',
      restoreAll: 'Restaurar todo',
      restored: 'Versión restaurada en el borrador',
      restoreSectionHeader: 'Restaurar {label}',
      restoreSectionMessage: '{label} vuelve a la versión del {date}. El resto de la página no cambia y lo que hay ahora queda guardado en el historial.',
      restoreSection: 'Restaurar sección',
      sectionRestored: '{label}: versión restaurada en el borrador',
      discardHeader: 'Descartar cambios',
      discardMessage: '{scope} vuelve a ser igual a lo publicado. Lo que hay ahora queda guardado en el historial.',
      discard: 'Descartar cambios',
      discarded: 'Cambios descartados',
      unpublished: 'Hay cambios sin publicar.',
      empty: 'Todavía no hay versiones.',
      emptyHelp: 'Se guarda una al publicar y otra cada 15 minutos mientras editás.',
      showChanges: 'Ver cambios',
      loadMore: 'Cargar más',
      loadFailed: 'No pudimos cargar el historial.',
      retryLoad: 'Reintentar',
      same: 'Es igual al borrador actual.',
      today: 'Hoy',
      yesterday: 'Ayer'
    }
  },
  fields: {
    locale: {
      shared: 'Igual en todos los idiomas',
      sharedItems: 'Agregar, quitar u ordenar elementos cambia todos los idiomas; acá traducís sus textos.',
      originalEmpty: 'Sin texto en {language}.',
      showAll: 'Ver completo',
      showLess: 'Ver menos'
    },
    chooseOne: 'Elegí una opción',
    chooseMany: 'Elegí una o más opciones',
    allOptions: 'Todas las opciones',
    regenerateSlug: 'Generar de nuevo',
    slugPublished: 'Esta URL ya está publicada: si la cambiás, quien entre por la anterior llega igual a la nueva.',
    issues: { one: '{count} campo por revisar', other: '{count} campos por revisar' },
    counter: '{count} de {max} caracteres',
    placeholders: {
      url: 'https://',
      video: 'https://www.youtube.com/watch?v=…',
      phone: '+54 9 351 …',
      color: '#1f5fa8'
    },
    color: {
      pick: 'Elegir {label} con el selector',
      presets: 'Colores sugeridos para {label}',
      preset: 'Usar {value}'
    },
    cards: 'Opciones de {label}',
    button: {
      text: 'Texto del botón',
      style: 'Estilo',
      target: 'Destino'
    },
    link: {
      kinds: {
        entry: 'Página del sitio',
        internal: 'URL del sitio',
        external: 'Sitio externo',
        email: 'Email',
        tel: 'Teléfono',
        anchor: 'Sección de esta página'
      },
      placeholders: {
        internal: '/contacto',
        external: 'https://',
        email: 'hola@tusitio.com',
        tel: '+54 9 351 …',
        anchor: '#contacto'
      },
      typeOf: 'Tipo de link de {label}',
      targetOf: 'Destino de {label}',
      documentOf: 'Contenido de {label}',
      sectionOf: 'Sección de {label}',
      pickEntry: 'Elegí una página o un contenido',
      wholePage: 'Toda la página',
      newTab: 'Abrir en una pestaña nueva'
    },
    list: {
      add: 'Agregar',
      addItem: 'Agregar {item}',
      count: '{count} de {max}',
      countMin: '{count}, mínimo {min}',
      countRange: '{count} de {max}, mínimo {min}',
      item: '{label} {number}',
      full: 'Ya hay {max}: quitá uno para agregar otro',
      atMin: 'Tiene que haber al menos {min}',
      expandAll: 'Abrir todo',
      collapseAll: 'Cerrar todo',
      removeHeader: 'Borrar elemento',
      removeMessage: '¿Borrar "{title}"?',
      remove: 'Borrar'
    },
    blocks: {
      add: 'Agregar bloque',
      removeHeader: 'Borrar bloque',
      removeMessage: '¿Borrar el bloque "{title}"?',
      empty: 'Sin contenido todavía',
      fallback: 'Bloque',
      unknownTitle: 'Bloque que ya no se usa',
      removeUnknownMessage: '¿Borrar el bloque que ya no se usa?',
      unknown: 'El sitio ya no lo muestra y no se puede editar. Podés borrarlo.'
    },
    sortable: {
      move: 'Mover {title}',
      duplicate: 'Duplicar {title}',
      remove: 'Borrar {title}',
      dragStart: 'Moviendo {label}, posición {position} de {total}.',
      dragOver: '{label} pasa a la posición {position}.',
      dragEnd: '{label} quedó en la posición {position}.',
      dragCancel: 'Se canceló el movimiento de {label}.',
      instructions: 'Para mover, presioná espacio o enter. Usá las flechas para cambiar la posición y espacio o enter para soltar. Escape cancela.'
    }
  }
} as const

export default editor
