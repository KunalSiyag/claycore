# Porting the look to Blender

The five pillars are the same. This is how to get them in Blender 5.x headless
(`blender -b -P script.py`).

## Surface

- Model with subdivided, slightly irregular meshes. Use a Displace modifier with a Clouds
  texture at low strength for lumpy silhouettes.
- Material: Principled BSDF with roughness about 0.45, subsurface weight about 0.15 with a
  warm radius, and a bump from a procedural node tree: a Voronoi (smooth F1, large scale) for
  thumbprint dents, a stretched noise for tool marks, a fine noise for grain. Keep the bump
  strength low.
- Two-tone blends: mix two base colours with a low-frequency noise factor through a Color
  Ramp.
- Felt: roughness 1.0, a sheen weight, and a noise bump. Cardboard: a wave texture for
  flutes. Cotton wool: a volume or high subsurface with a noise displacement.

## Boil

Drive the texture coordinate offset from the frame number stepped at 12 fps:

```python
def boil_offset(frame):
    pose = frame // 2          # on twos at 24 fps
    return (pose * 0.37, pose * 0.61, pose * 0.13)
```

Use a driver or a frame-change handler to set a Mapping node's location. Set the strength to
zero on set pieces that nobody touches.

## Stepped motion

- Render at 24 fps and keyframe poses on twos. In Blender, set the scene to 24 fps and put
  keys every 2 frames, with constant or linear interpolation. Or animate at 60 fps and use
  the Stepped Interpolation F-curve modifier with a step size of 5 frames.
- The camera uses normal smooth interpolation.

## Light and lens

- One area light as the key, soft shadows; a large cool area light as fill; a back area
  light as rim; a small spot or area light under the stage for the horizon glow.
- The default look is not a warm daylight key. Port the storm-dusk recipe: a cool key at
  low intensity (about `0.62, 0.76, 1.00` times 1.15), a cool fill (`0.32, 0.41, 0.58`), a
  cool rim, a near-black blue ambient (`0.050, 0.065, 0.095` linear), and one or more warm
  practicals (`1.0, 0.80, 0.46`) inside the frame. In Cycles the practicals are real point
  or spot lights, so they light every material for free.
- Camera: a long lens (about 28 degrees of field of view) from high above, tilted down at
  the set, as `references/camera-and-lens.md` describes. A camera at table height looking
  along the set is the side-scroller look.
- Cycles: enable depth of field on the camera with a low f-stop relative to the scene scale
  (the scene is miniature, so even f/8 is shallow). Add film grain and vignette in the
  compositor, or in a post pass.

## Rendering

- Cycles with a small sample count plus denoising is usually enough, but denoising can
  smooth the grain. Add grain after denoising.
- EEVEE is faster for animation tests. Check that soft shadows and depth of field are on.
