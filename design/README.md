# Sunny Studio mascots

The app displays twelve original portraits from `studio/mascots/`. No 3D software is required to run Sunny Studio. The models are built using Blender geometry and procedural materials. Each character has a separate collection and a parent object for posing. The MIT license in the project root covers these original assets and the generator.

## Rebuild

In an isolated Python 3.11 environment, install `bpy==4.3.0` and `numpy<2`. From the repository root run the following PowerShell commands.

```powershell
$env:CAST_SIZE = "1024"
$env:CAST_SAMPLES = "20"
$env:SAVE_CAST = "1"
python design/mascots.py
```

The scene is saved in `out/mascot-tools/Sunny-Cast.blend`. Transparent PNGs are in `out/mascot-tools/renders/`. For a faster preview, set `CAST_SIZE` to 368 and `CAST_SAMPLES` to 10. To render selected roles, set `ONLY` to comma-separated slugs from `studio/cast.mjs`.

Use FFmpeg to create the application portraits. For example, to replace the Director's portrait, run

```powershell
ffmpeg -y -i out/mascot-tools/renders/director.png -vf "scale=320:320:flags=lanczos,format=bgra" -c:v libwebp -quality 96 -compression_level 6 studio/mascots/director.webp
```

Rebuild the studio by restarting its server and check both the sidebar and the team dialog.
