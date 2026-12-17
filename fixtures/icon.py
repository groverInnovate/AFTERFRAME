"""Rasterize the original film gate mark at web app icon sizes."""
from PIL import Image, ImageDraw
image = Image.new('RGB', (1024,1024), '#101113')
draw = ImageDraw.Draw(image)
for x,step in [(218,1),(806,-1)]:
    draw.line([(x+140*step,290),(x,290),(x,734),(x+140*step,734)],fill='#ffb561',width=54)
for i,h in enumerate((54,112,174,94,46)):
    x = 374+i*69
    draw.rounded_rectangle((x-20,512-h,x+20,512+h),radius=20,fill='#f6f3ea')
for size in [180,192,512]:
    image.resize((size,size),Image.Resampling.LANCZOS).save(f'public/frame-{size}.png')
