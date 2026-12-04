# Manual de roles y funcionalidades

Dewatering Solutions S.A.C. usa la plataforma para recibir consultas técnicas, gestionar prospectos y cotizaciones, y entregar documentación de proyectos a sus clientes. Este manual recorre el flujo para una exposición universitaria con datos de demostración.

## Perfiles y acceso

| Perfil | Cuenta de demostración | Contraseña de demostración | Entrada habitual |
| --- | --- | --- | --- |
| Visitante | Sin cuenta | — | Inicio, catálogo, proyectos públicos, descargas y contacto |
| Administrador | `admin@dewatering.com` | `Admin@2026` | Panel Principal, CRM, Operaciones y Configuración |
| Operador | `operador@dewatering.com` | `Operator@2026` | Panel Principal, CRM y Operaciones |
| Cliente | `cliente@empresa.com` | `Client@2026` | Panel de cliente, proyectos, cotizaciones y documentos |

Estas cuentas corresponden al entorno de ejemplo. Usa únicamente un entorno de demostración autorizado con datos ficticios o aprobados para compartir con el jurado. Cada sesión se inicia desde **Portal Corporativo**. Una sesión activa abre **Ir a mi Panel** desde la web pública. La opción **Solicitar cuenta de cliente** crea una solicitud que un administrador debe aprobar antes del primer acceso.

La interfaz usa nombres en español. Los identificadores de permisos conservan los valores `SUPER_ADMIN`, `OPERATOR` y `CLIENT`. El JWT identifica al usuario y su rol. RBAC controla qué operaciones permite el rol. Los controles de propiedad limitan el acceso a los recursos de un cliente.

## Matriz de permisos

| Recurso o acción | Visitante | Administrador | Operador | Cliente |
| --- | --- | --- | --- | --- |
| Portal público, equipos, servicios, sucursales y casos de proyectos | Ver | Ver | Ver | Ver |
| Formulario de contacto y asistente de la web | Usar | Usar | Usar | Usar |
| Registro de cuenta de cliente | Solicitar acceso | Crear y gestionar cuentas | Sin administración de cuentas | Acceder tras aprobación |
| Panel Principal | Sin acceso | Resumen general, cuentas activas y accesos a auditoría | Resumen comercial y operativo | Panel de cliente |
| Prospectos | Enviar solicitud pública | Ver, crear, actualizar y eliminar | Ver, crear y actualizar | Sin acceso al módulo |
| Cotizaciones | Consultar enlaces vigentes de propuestas emitidas para prospectos sin cuenta | Ver, emitir, actualizar, descargar y eliminar | Ver, emitir, actualizar y descargar | Ver y descargar las cotizaciones asociadas. Aprobar o rechazar según el flujo de su portal |
| Proyectos | Ver casos públicos | Ver, crear, actualizar y eliminar | Ver, crear y actualizar | Ver sus proyectos asignados |
| Selector de clientes | Sin acceso | Ver cuentas de cliente activas | Ver cuentas de cliente activas | Sin acceso |
| Documentos de Operaciones | Consultar y descargar documentos públicos | Ver, registrar, subir, editar, descargar y eliminar | Ver, registrar, subir, editar y descargar | Listar y descargar documentación pública y entregables de sus proyectos |
| Inventario y sucursales | Consultar catálogo y sedes | Crear, actualizar y eliminar | Crear y actualizar | Consultar información pública |
| Solicitudes de acceso | Enviar | Aprobar o gestionar cuentas pendientes | Sin acceso al módulo | Consultar su situación intentando iniciar sesión |
| Roles y usuarios | Sin acceso | Crear y editar cuentas, asignar rol, activar, desactivar y eliminar cuentas permitidas | Acceso al selector reducido de clientes y estadísticas permitidas | Gestionar el perfil propio |
| Registro de Auditoría | Sin acceso | Consultar, filtrar y exportar | Sin acceso | Sin acceso |
| Mi Perfil | Sin acceso | Actualizar perfil, contraseña y verificación en dos pasos | Actualizar perfil, contraseña y verificación en dos pasos | Actualizar perfil, contraseña y verificación en dos pasos |

Las rutas privadas devuelven normalmente **401** cuando falta una sesión válida y **403** cuando el rol o la propiedad impiden la operación. En proyectos, la propiedad se identifica por `client_id`. En documentos privados, se obtiene a través del proyecto asociado. Un documento privado sin proyecto queda disponible para personal autorizado. La cotización se vincula al identificador de una cuenta activa. Al emitir un borrador, el personal confirma el destinatario. Las cotizaciones asignadas se descargan con la sesión del titular y no generan enlaces públicos.

## Recorrido por pantalla

### Principal

- **Panel Principal.** `GET /api/dashboard` devuelve estadísticas de usuarios, prospectos, cotizaciones, proyectos, sedes y auditoría. `GET /api/products` y `GET /api/stores` complementan el panel. Proyectos activos incluye planificación y ejecución. Cotizaciones emitidas excluye borradores. Las tarjetas enlazan a cada módulo y Configuración se muestra según el rol.
- **Mi Perfil.** `GET /api/auth/profile` carga los datos, `PUT /api/auth/profile` guarda cambios y `POST /api/auth/change-password` cambia la contraseña. La configuración de doble verificación utiliza `POST /api/auth/mfa/setup`, `/enable` y `/disable` bajo la misma ruta.

### CRM / Comercial

- **Tablero de Prospectos.** `GET /api/leads` carga el tablero. **Nuevo Prospecto** registra empresa, contacto, correo, teléfono, interés, origen, prioridad y mensaje mediante `POST /api/leads`. El tablero actualiza la etapa mediante `PUT /api/leads/:id`. El detalle permite generar una cotización y contactar por correo o WhatsApp. **Eliminar prospecto** llama a `DELETE /api/leads/:id` con una sesión de Administrador.
- **Solicitudes Web.** Consulta prospectos con `GET /api/leads` y muestra las solicitudes recibidas para seguimiento. Administrador y Operador revisan y trabajan las solicitudes. El Administrador puede eliminar los registros permitidos.
- **Gestión de Cotizaciones.** `GET /api/quotations` lista las propuestas y `GET /api/leads` aporta los contactos para emitir una nueva. `POST /api/quotations` guarda la cotización. El listado filtra borradores, emitidas, vistas, pendientes, aprobadas, rechazadas y vencidas. `GET /api/quotations/:id/pdf` entrega el PDF con QR. La interfaz permite abrir WhatsApp para compartir la propuesta y el Administrador puede eliminarla mediante `DELETE /api/quotations/:id`.

### Operaciones

- **Proyectos y Entregables.** `GET /api/projects` carga la lista. El buscador filtra por título, código o cliente. `GET /api/users/clients` devuelve identificador, nombre, correo y empresa de clientes activos para el selector. **Nuevo Proyecto** guarda la descripción, cliente, estado y fechas mediante `POST /api/projects`. **Cambiar estado** ejecuta `PUT /api/projects/:id`. Los estados principales son Planificación, En Ejecución y Liberado. Solo Administrador dispone de `DELETE /api/projects/:id`.
- **Subir Entregable o Dossier PDF.** El formulario envía el archivo y sus metadatos a `POST /api/documents/upload` con `multipart/form-data`. Asocia el archivo al proyecto y permite elegir si es público. El servidor registra la carga y guarda el archivo en S3 cuando está configurado y disponible. El entorno local de pruebas guarda el archivo en disco. `GET /api/documents` carga la tabla y `GET /api/documents/:id/pdf` comprueba el acceso antes de entregar el archivo. El Administrador puede eliminarlo con `DELETE /api/documents/:id`. Al eliminar un proyecto, sus entregables quedan desvinculados.
- **Inventario.** `GET /api/products` carga equipos. `POST /api/products` crea uno y `PUT /api/products/:id` actualiza sus datos. La dirección del equipo se calcula con el nombre al crear y se conserva al editar. `DELETE /api/products/:id` requiere Administrador.
- **Sucursales.** `GET /api/stores` lista las sedes. `POST /api/stores` y `PUT /api/stores/:id` guardan cambios. El Administrador puede eliminar una sede mediante `DELETE /api/stores/:id`.

### Configuración

- **Solicitudes de Acceso.** El registro público entra por `POST /api/auth/register` como cuenta de cliente pendiente. La administración consulta `GET /api/users` y habilita la cuenta mediante el cambio de estado del usuario.
- **Roles y Usuarios.** `GET /api/users` muestra las cuentas. `POST /api/users` crea una, `PUT /api/users/:id` modifica el perfil y rol, y las rutas de estado y contraseña permiten administrarla. `DELETE /api/users/:id` elimina cuentas cuando el flujo lo permite.
- **Registro de Auditoría.** `GET /api/audit` y `GET /api/audit/stats` cargan eventos y recuentos. Filtra por módulo o acción y exporta la vista a CSV. Para el recorrido del proyecto, muestra creación, actualización, carga y descarga registradas. La interfaz identifica la trazabilidad del sistema. La generación de un PDF o el despliegue en S3 por sí solos no acreditan una firma digital.

### Área del Cliente

- **Panel de Cliente.** Resume proyectos y cotizaciones a partir de los endpoints disponibles para el usuario.
- **Mis Proyectos.** `GET /api/projects` devuelve los proyectos asignados. Un intento de abrir el detalle de otro cliente devuelve **403**.
- **Mis Cotizaciones.** `GET /api/quotations` lista las asociadas, `GET /api/quotations/:id/pdf` descarga el PDF y `PATCH /api/quotations/:id/status` comunica la aprobación o rechazo permitido. El equipo de Operaciones crea el proyecto posteriormente desde su pantalla.
- **Mis Documentos.** `GET /api/documents` devuelve documentos públicos y los entregables de los proyectos asignados. El botón de descarga solicita `GET /api/documents/:id/pdf`. Un archivo privado de otro proyecto queda fuera del listado y las rutas individuales también comprueban la propiedad.

### Portal Web Público

- **Inicio.** Consulta `GET /api/services` y `GET /api/products` para mostrar contenido destacado. Las tarjetas de ingeniería abren Equipos o Servicios con la categoría seleccionada en la URL.
- **Equipos.** Carga `GET /api/products`, permite buscar por nombre o especificación y abre una ficha técnica sin salir del catálogo. **Solicitar cotización** abre Contacto con el equipo en el mensaje.
- **Servicios.** Usa `GET /api/services` para integrar servicios registrados en tres áreas. Al solicitar uno, Contacto recibe el servicio de interés.
- **Proyectos públicos.** Muestra casos corporativos por país. Esta página presenta referencias públicas. El avance de proyectos asignados se consulta en el portal privado.
- **Descargas.** Consulta `GET /api/documents/public` y abre el PDF disponible en `GET /api/documents/:id/pdf`.
- **Contacto.** Envía `POST /api/leads/public`. La solicitud aparece en el flujo comercial.
- **Ingeniero Virtual.** Usa `POST /api/chat`. El chat público acepta consultas de texto y guarda como borrador las solicitudes de cotización que identifica. Los adjuntos y el historial se usan desde el asistente del panel privado. Para un recorrido predecible, utiliza el formulario de contacto como punto de partida y presenta el chat como un segundo canal.

## Orden de demostración ante el jurado

1. Abre Inicio como visitante. Selecciona **Filtración a Presión**, comprueba el filtro aplicado y abre una ficha técnica. Desde ella abre Contacto y verifica el equipo precargado.
2. Envía una consulta ficticia con el correo de la cuenta **Cliente** y el mismo nombre de empresa de esa cuenta. Usa un título o mensaje reconocible para identificar el prospecto.
3. En una sesión de **Operador**, localiza el prospecto, emite una cotización y abre el PDF con QR. Muestra el filtro de cotizaciones emitidas. También puedes crear un prospecto manual para explicar el origen comercial.
4. En otra sesión local de **Cliente**, abre **Mis Cotizaciones**, descarga el PDF y aprueba la propuesta de demo. Regresa al panel del Operador para mostrar el nuevo estado.
5. Como **Operador**, crea el proyecto para la cuenta de demostración, cámbialo a **Liberado** y sube un PDF ficticio como entregable privado. Comprueba que la documentación y el proyecto estén vinculados.
6. Como **Cliente**, localiza el proyecto y descarga el archivo desde **Mis Documentos**. Si dispones de una segunda cuenta de cliente de prueba, verifica que el entregable no figure en esa sesión.
7. Entra como **Administrador**. Filtra auditoría por **Proyectos** y **Documentos Técnicos**. Muestra el historial del proyecto y del entregable, las opciones de eliminación exclusivas del Administrador y el flujo de solicitudes de acceso.
8. Cierra explicando qué se verificó. La suite local valida el circuito HTTP y el aislamiento con datos en memoria y almacenamiento en disco. Para una exhibición en nube, verifica previamente la conectividad, las cuentas y la descarga de un PDF ficticio en el entorno de demostración autorizado.

## Demostración del aislamiento del asistente

Abre el despliegue de AWS preparado para la exposición. Usa cuentas y documentos ficticios sobre PostgreSQL, la API de la plataforma y el almacenamiento S3. Confirma que el despliegue incluye la migración antes de iniciar el recorrido.

1. Como visitante, pide un cálculo y verifica que la interfaz invita a entrar al panel para adjuntar documentos.
2. Como cliente, abre el asistente privado y adjunta un CSV ficticio con una referencia única. Verifica que aparece en tu respuesta y en el historial al volver a abrir el panel.
3. Desde otra cuenta, pide esa referencia y revisa su historial. La conversación anterior pertenece al titular.
4. Solicita una cotización explícita desde el chat. Muéstrala como **Borrador** en el panel comercial y confirma el destinatario con **Emitir borrador**. La cotización asignada aparece en la cuenta del titular después de emitirla.
5. En **Mis Documentos**, descarga el entregable real subido durante la demo. El servidor entrega sus bytes originales. Los PDFs generados a partir de una plantilla tienen marca de demostración.

Los PDF con texto y las hojas de cálculo se procesan en el backend de AWS. El análisis de imágenes en el asistente privado usa un proveedor de visión si está autorizado y configurado en ese despliegue. El adjunto original se usa durante la consulta y el historial privado se guarda en PostgreSQL.
