import os

import telebot
from requests.exceptions import RequestException
from telebot.apihelper import ApiException


def crear_bot(token):
    bot = telebot.TeleBot(token)

    @bot.message_handler(commands=['start', 'help'])
    def enviar_bienvenida(message):
        bot.reply_to(
            message,
            '¡Hola! Soy tu chatbot de Telegram. Envíame un mensaje de texto y lo repetiré.',
        )

    @bot.message_handler(content_types=['text'], func=lambda message: not message.text.startswith('/'))
    def responder_texto(message):
        bot.reply_to(message, message.text)

    return bot


def main():
    token = os.getenv('TELEGRAM_BOT_TOKEN', '').strip()
    if not token:
        raise SystemExit('Configura TELEGRAM_BOT_TOKEN antes de iniciar el bot.')

    try:
        bot = crear_bot(token)
    except ValueError:
        raise SystemExit('TELEGRAM_BOT_TOKEN no tiene el formato esperado.') from None

    try:
        perfil = bot.user
    except (ApiException, RequestException):
        raise SystemExit('No se pudo verificar el bot en Telegram. Revisa el token y la conexión.') from None

    usuario = perfil.username
    nombre = ' '.join(perfil.first_name.split())
    print(f'Bot en ejecución: {nombre} (@{usuario}) | https://t.me/{usuario}', flush=True)
    bot.infinity_polling(allowed_updates=['message'])


if __name__ == '__main__':
    main()
