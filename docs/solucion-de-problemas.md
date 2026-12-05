# Los participantes no pueden entrar al ejercicio

[English](troubleshooting.md)

**Revisá la dirección.** En la computadora del facilitador, abrí la sala y mirá la dirección junto al código de acceso. Comparala con una de las direcciones que imprime `npm start` en las líneas `Network:`. Pedile a un participante que abra esa dirección en el navegador, incluido el puerto. En un teléfono, `localhost` apunta al propio teléfono. Si el servidor solo escucha en `127.0.0.1`, reinicialo con el valor predeterminado `HOST=0.0.0.0`.

**Si solo funciona en la computadora del facilitador**, conectá ambos dispositivos a la misma red local de confianza. En Windows, permití Node.js en el Firewall de Windows Defender para el perfil de red privada. En macOS, abrí Configuración del Sistema → Red → Firewall → Opciones y permití las conexiones entrantes para el ejecutable de Node que corre el ejercicio. Mantené el firewall activado.

**Si los dispositivos siguen sin comunicarse**, algunas redes corporativas o de invitados aíslan a los clientes aunque usen el mismo Wi-Fi. Una VPN también puede cambiar la dirección que muestra la sala o las redes a las que se puede acceder. Usá una red autorizada que permita la comunicación entre dispositivos. También podés conectar ambos a un punto de acceso del teléfono que permita ese tráfico.

**Para participantes remotos**, alojá la aplicación en una máquina virtual detrás de un proxy inverso con HTTPS. Antes de iniciar Node, configurá `ADMIN_KEY` y asigná a `PUBLIC_URL` la dirección HTTPS externa. Esto cambia la dirección que se anuncia, pero no crea un túnel. Restringí el acceso directo al servidor, configurá el proxy para que establezca la cabecera con la IP del cliente y usá `TRUST_PROXY=1`. Si la sala abre pero las novedades llegan todas juntas, desactivá el almacenamiento intermedio de respuestas para el flujo de eventos de la sesión (`proxy_buffering off` en la ubicación correspondiente de nginx).

**Si la computadora del facilitador entra en reposo**, dejan de llegar novedades y aparece el aviso de reconexión. Reactivá la computadora y restablecé la red. Dejá abierta la pestaña del participante para que vuelva a conectarse. Si cambió la dirección, revisá la sala y la terminal y compartí la nueva dirección y el código.
