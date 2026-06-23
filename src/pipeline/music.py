#!/usr/bin/env python3
# Genera una cama musical con MusicGen.  uso: music.py "<prompt>" <segundos> <out.wav>
import sys, soundfile as sf, torch
from transformers import AutoProcessor, MusicgenForConditionalGeneration
prompt, secs, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
proc=AutoProcessor.from_pretrained("facebook/musicgen-small")
model=MusicgenForConditionalGeneration.from_pretrained("facebook/musicgen-small").to('cpu')
torch.manual_seed(7)
inp=proc(text=[prompt], padding=True, return_tensors="pt")
tokens=min(1500, int(secs*50)+20)   # tope ~30s; el orquestador loopea
with torch.no_grad():
    audio=model.generate(**inp, max_new_tokens=tokens, do_sample=True, guidance_scale=3.0)
sr=model.config.audio_encoder.sampling_rate
sf.write(out, audio[0,0].cpu().numpy().astype('float32'), sr)
print('MUSIC_OK', sr, len(audio[0,0])/sr, 's')
