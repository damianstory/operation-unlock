# Buzzer Beater lock

The game plays its own CSS animation. The separate Blender study is a candidate for a later visual comparison. No Blender runtime or scene files ship with the website.

## Authoring only on the Mac

**Never render locally, including thumbnails, test frames or viewport previews.** The script uses a fresh background scene and disables file previews. It refuses to overwrite existing scenes. To author a second revision from the repository root, use a new filename.

```sh
blender --background --factory-startup --disable-autoexec --python-exit-code 1 \
  --python art-source/basketball_lock.py -- art-source/basketball-lock-v2.blend
```

The supplied file was authored with Blender 5.3.1. Everything is procedural. The ball and seams are children of the rotating dial. The bolts move independently. Frames 1, 12, 15 and 22 show the start, overshoot, retraction and settle. At 30 fps the 22 frames take about 0.73 seconds.

## First visual check on Colab only

1. Use Antigravity's configured colab-mcp connector and Colab GPU rule. In the remote scratchpad, run `!nvidia-smi` first. Stop on CPU or if the requested GPU is unavailable.
2. On the verified remote VM use compatible Linux Blender 5.3.1 and only this self-contained scene. The authoring script can also recreate it there without uploading any other project files.
3. Verify an active NVIDIA OptiX device and disable CPU devices. Use the scene camera, 768 × 768 transparent RGBA, 32 samples, AgX and denoising. Start with frame 22 only. Do not substitute local rendering on failure.
4. Inspect the frame against the game's midnight outlines, enamel, brass and basketball emblem. Record GPU, time, peak memory and compute use. Download the still before deleting the runtime.
5. If selected, check frames 1, 12 and 15 for silhouette, contrast, bolt clearance and bounce before exporting a sequence. Preserve game timing and the native fallback. Check loading cost before integration.
