# Chatbot de Telegram

Bot de texto para ejecutar en local. Responde a `/start` y `/help` con un saludo y devuelve el texto que recibe en mensajes ordinarios.

## Acceso en Telegram

[Abre @ADSOSofkaBot](https://t.me/ADSOSofkaBot) o búscalo por su usuario en Telegram. Pulsa **Iniciar** y envía un mensaje de texto. Para la ejecución local, el bot responde mientras el proceso esté activo.

## Preparar el bot

1. Abre [BotFather](https://t.me/BotFather) en Telegram y envía `/newbot`.
2. Asigna un nombre y un usuario que termine en `bot`. Conserva el token que entrega BotFather.
3. Desde la raíz del repositorio, instala la dependencia en el entorno `.venv`.

```powershell
.\.venv\Scripts\python.exe -m pip install -r .\ml_models\chatbot\requirements.txt
```

## Ejecutar en local

En el Explorador de archivos, haz clic derecho en `iniciar_bot.ps1` y elige **Ejecutar con PowerShell**. Pega el token de BotFather cuando se solicite. PowerShell oculta el valor y el script comprueba la conexión con Telegram antes de mostrar el nombre del bot, su `@usuario` y el enlace al chat. Después de cerrar esa ventana, el bot continúa ejecutándose en segundo plano.

Para detenerlo, haz clic derecho en `cerrar_bot.ps1` y elige **Ejecutar con PowerShell**.

También puedes iniciar o detener el bot desde PowerShell, ubicado en la raíz del repositorio.

```powershell
.\ml_models\chatbot\iniciar_bot.ps1 -SinPausa
```

```powershell
.\ml_models\chatbot\cerrar_bot.ps1 -SinPausa
```

El token se usa en el proceso del bot. El registro de arranque se guarda en `.venv/chatbot-telegram.log` y los errores en `.venv/chatbot-telegram-error.log`.

## Probar en Telegram

Abre un chat con el usuario de tu bot. Envía `/start`, `/help` y un mensaje como `Hola`. Los comandos devuelven el saludo y el mensaje de prueba devuelve `Hola`.

[Guía del ejercicio](https://app.notion.com/p/Desarrollo-de-un-Chatbot-para-Telegram-42777e4d98fb8068a531edd7f9eb997d) · [Manual de Telegram](https://core.telegram.org/bots/tutorial)
