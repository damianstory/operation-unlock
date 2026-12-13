# Buzzer Beater lock

The game plays its own CSS animation. The 1920 × 1080 comparison favoured the illustrated basketball. Its brass case and spring movement take cues from the Blender study. No Blender runtime or scene files ship with the website.

## Authoring only on the Mac

**Never render locally, including thumbnails, test frames or viewport previews.** The script uses a fresh background scene and disables file previews. It refuses to overwrite existing scenes. To author a second revision from the repository root, use a new filename.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
  --python art-source/basketball_lock.py -- art-source/basketball-lock-v2.blend
```

The supplied file was authored with Blender 5.3.1. Everything is procedural. The ball and seams are children of the rotating dial. The bolts move independently. Frames 1, 12, 15 and 22 show the start, overshoot, retraction and settle. At 30 fps the 22 frames take about 0.73 seconds.

## First Colab result · December 12, 2026

[Frame 22](proofs/basketball-lock-frame-22.png) shows the settled dial. The brass rim
and enamel catch the light well. The centre still reads as a flat badge. At game size the illustrated ball was easier to recognise, so the pilot ended after this frame.

The Colab scratchpad recreated the scene from `basketball_lock.py` using Linux Blender
5.3.1. Cycles reported only the NVIDIA L4 on OptiX. The 768 × 768 transparent PNG used
32 samples, AgX and OpenImageDenoise. The render took 4.79 seconds. Sampling every
150 ms showed a peak of 1,318 MiB of GPU memory and 80% GPU utilization.
At Colab's displayed 2.73 units per hour, roughly four minutes of session time cost
an estimated 0.18 compute units, including setup and download. The exact debit is unknown.
Colab reported zero active sessions after shutdown.

## Repeat on Colab only

1. Use Antigravity's configured colab-mcp connector and Colab GPU rule. Open the scratchpad without forcing an account in the URL. Confirm the intended Pro+ account and run `!nvidia-smi` first. If needed, use Runtime → Change runtime type → L4 GPU → Save in this scratchpad. Recheck the GPU. Stop on CPU or if the requested GPU is unavailable.
2. On the verified remote VM use compatible Linux Blender 5.3.1 and only this self-contained scene. The authoring script can also recreate it there without uploading any other project files.
3. Verify an active NVIDIA OptiX device and disable CPU devices. Use the scene camera, 768 × 768 transparent RGBA, 32 samples, AgX and denoising. Start with frame 22 only. Do not substitute local rendering on failure.
4. Inspect the frame against the game's midnight outlines, enamel, brass and basketball emblem. Record GPU, time, peak memory and compute use. Keep the connector response small. Returning the full inline image exceeded the 1 MiB connector limit. Use Colab's `files.download` for the original PNG and compare SHA-256 hashes. Disconnect and delete the scratch runtime after saving the files. Verify the session is gone.
5. If selected, check frames 1, 12 and 15 for silhouette, contrast, bolt clearance and bounce before exporting a sequence. Preserve game timing and the native fallback. Check loading cost before integration.
