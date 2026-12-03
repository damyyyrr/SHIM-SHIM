"""Optional fixtures. Requires Pillow. Downloads only three public Nutrition5k RGB images."""
import csv, io, json, pathlib, sys, urllib.request
from PIL import Image, ImageDraw, ImageFont

root=pathlib.Path(sys.argv[1] if len(sys.argv)>1 else 'qa/evaluation').resolve()
(root/'nutrition5k').mkdir(parents=True,exist_ok=True)
base='https://storage.googleapis.com/nutrition5k_dataset/nutrition5k_dataset/'
ids=['dish_1556572657','dish_1561662054','dish_1562008979']
records={}
for cafe in [1,2]:
    data=urllib.request.urlopen(base+f'metadata/dish_metadata_cafe{cafe}.csv',timeout=30).read(15_000_000).decode()
    for row in csv.reader(io.StringIO(data)):
        if row and row[0] in ids:
            records[row[0]]={'dishId':row[0],'calories':float(row[1]),'grams':float(row[2]),'fat':float(row[3]),'carbs':float(row[4]),'protein':float(row[5]),'ingredientNames':[row[k] for k in range(7 if row[6].startswith('ingr_') else 8,len(row),7)]}
for key in ids:
    url=base+f'imagery/realsense_overhead/{key}/rgb.png'
    file=root/'nutrition5k'/(key+'.png')
    payload=urllib.request.urlopen(url,timeout=30).read(2_000_001)
    if len(payload)>2_000_000:raise ValueError('Image exceeds fixture limit')
    file.write_bytes(payload);records[key].update(image=str(file),url=url)
(root/'nutrition5k'/'references.json').write_text(json.dumps([records[k]for k in ids],indent=2),encoding='utf-8')
font_file=pathlib.Path('C:/Windows/Fonts/arial.ttf')
font=ImageFont.truetype(str(font_file) if font_file.exists() else 'DejaVuSans.ttf',36)
image=Image.new('RGB',(1000,760),'white');draw=ImageDraw.Draw(image)
for i,line in enumerate(['AVENA DE PRUEBA','Contenido neto: 500 g','Informacion nutricional POR 100 g','Energia: 380 kcal','Proteinas: 13 g','Carbohidratos: 64 g','Grasas totales: 7 g','Porcion: 40 g']):
    draw.text((45,35+i*85),line,font=font,fill='black')
image.save(root/'label-fixture.png')
print(f'Fixtures prepared at {root}. Nutrition5k: Thames et al. CVPR 2021, CC BY 4.0. No provider calls made.')
