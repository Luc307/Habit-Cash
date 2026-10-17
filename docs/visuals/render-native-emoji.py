"""Render the installed native Windows color emoji for documentation only.
Requires blackrenderer/fontTools in the selected Python tool environment.
"""
from pathlib import Path
from blackrenderer.render import renderText

renderText(
    "C:/Windows/Fonts/seguiemj.ttf",
    chr(0x1F525) + chr(0xFE0F),
    str(Path(__file__).with_name("native-fire.svg")),
    fontSize=160,
    margin=8,
    backendName="svg",
)
