#!/usr/bin/env bash
# Instala todo lo necesario para reel-forge. Requiere: Google Chrome, node, python3.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"

echo "[1/4] apt: ffmpeg, fuentes, xvfb"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y ffmpeg fonts-jetbrains-mono libsndfile1 xvfb || true

echo "[2/4] node deps (playwright; usa Google Chrome del sistema)"
npm install

echo "[3/4] Piper TTS + voces"
mkdir -p tools/piper
if [ ! -x tools/piper/piper ]; then
  curl -sL https://github.com/rhasspy/piper/releases/download/2023.11.14-2/piper_linux_x86_64.tar.gz -o /tmp/piper.tgz
  tar xzf /tmp/piper.tgz -C tools && rm -f /tmp/piper.tgz
fi
( cd tools/piper
  for V in en/en_US/amy/medium/en_US-amy-medium en/en_US/lessac/medium/en_US-lessac-medium; do
    base="https://huggingface.co/rhasspy/piper-voices/resolve/main/$V"; fn=$(basename "$V")
    [ -f "$fn.onnx" ]      || curl -sL "$base.onnx"      -o "$fn.onnx"
    [ -f "$fn.onnx.json" ] || curl -sL "$base.onnx.json" -o "$fn.onnx.json"
  done )

echo "[4/4] venv python (MusicGen)"
python3 -m venv .venv
. .venv/bin/activate
pip install -q --upgrade pip
pip install -q numpy scipy soundfile
pip install -q torch --index-url https://download.pytorch.org/whl/cpu
pip install -q "transformers>=4.40" accelerate

echo "OK ✓  Probá:  npm run demo   (o:  node bin/make-reel.mjs configs/agora.json)"
