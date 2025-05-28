import os
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
import requests
from telegram import Update
from telegram.ext import ApplicationBuilder, CommandHandler, ContextTypes
from dotenv import load_dotenv

load_dotenv()
TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")

class HealthHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.end_headers()
        self.wfile.write(b"OK")

def start_health_server():
    port = int(os.getenv("PORT", "8000"))
    HTTPServer(("0.0.0.0", port), HealthHandler).serve_forever()

ASSETS = {
    "XRP": {"binance": "XRPUSDT", "okx": "XRP-USDT"},
    "ETH": {"binance": "ETHUSDT", "okx": "ETH-USDT"}
}
THRESHOLD = 0.005

def get_price_binance(symbol):
    r = requests.get(f"https://api.binance.com/api/v3/ticker/price?symbol={symbol}")
    r.raise_for_status()
    return float(r.json()["price"])

def get_price_okx(symbol):
    r = requests.get(f"https://www.okx.com/api/v5/market/ticker?instId={symbol}")
    r.raise_for_status()
    return float(r.json()["data"][0]["last"])

def compare_prices():
    output = []
    for asset, syms in ASSETS.items():
        p1 = get_price_binance(syms["binance"])
        p2 = get_price_okx(syms["okx"])
        diff = abs(p1 - p2) / min(p1, p2)
        flag = diff > THRESHOLD
        output.append(
            f"{asset}:\n"
            f" Binance: ${p1:.4f}\n"
            f" OKX: ${p2:.4f}\n"
            f" Diferença: {diff*100:.2f}% {'🚨 Oportunidade!' if flag else ''}"
        )
    return "\n\n".join(output)

async def precos(update: Update, context: ContextTypes.DEFAULT_TYPE):
    await update.message.reply_text(compare_prices())

if __name__ == "__main__":
    threading.Thread(target=start_health_server, daemon=True).start()
    app = ApplicationBuilder().token(TOKEN).build()
    app.add_handler(CommandHandler("precos", precos))
    app.run_polling()