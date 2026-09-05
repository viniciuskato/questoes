from pathlib import Path

from PIL import Image
import pillow_heif


pillow_heif.register_heif_opener()

source = Path(r"C:\Users\vinic\OneDrive\Dados\Educação\PUC\Ligas\LANCCILO")
target = Path(r"C:\Users\vinic\OneDrive\Questões\_banco\imagens\neurologia\tumores-snc")
target.mkdir(parents=True, exist_ok=True)

slides = {
    "IMG_7460.HEIC": ("histologia-celulas-snc.jpg", (980, 840, 2880, 2010)),
    "IMG_7473.HEIC": ("granulacao-aracnoidea.jpg", (960, 760, 2880, 1950)),
    "IMG_7479.HEIC": ("rm-schwannoma-vestibular.jpg", (1870, 1070, 2610, 1900)),
}

for source_name, (target_name, crop_box) in slides.items():
    with Image.open(source / source_name) as image:
        image.crop(crop_box).convert("RGB").save(target / target_name, quality=90, optimize=True)
