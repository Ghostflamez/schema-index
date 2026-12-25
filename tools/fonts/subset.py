"""Build the offline title face. Requires fonttools[woff] and Noto Sans SC VF."""
import io
import json
import os
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

web = Path(__file__).resolve().parents[2] / 'web'
assets = web / 'assets/fonts'
target = assets / 'noto-sans-sc/NotoSansSC-900.woff2'


def repertoire():
    items = json.loads((web / 'data/app-data.json').read_text('utf8'))['items']
    text = ''.join(item.get('zh') or '' for item in items)
    for file in [web / 'index.html', *sorted((web / 'src').rglob('*.js'))]:
        text += file.read_text('utf8')
    return {ord(c) for c in text if '\u3000' <= c <= '\u9fff' or '\uff01' <= c <= '\uff60'}


def validate(font, codes):
    missing = codes.difference(font.getBestCmap())
    if missing:
        raise ValueError('Missing characters: ' + ''.join(map(chr, sorted(missing))))
    if font['OS/2'].usWeightClass != 900 or 'fvar' in font:
        raise ValueError('Expected a static Black face')


def generate(codes):
    file = Path(os.getenv('NOTO_SANS_SC', 'C:/Windows/Fonts/NotoSansSC-VF.ttf'))
    if not file.exists():
        # A checkout with an up-to-date subset can be released on other OSes.
        if not target.exists():
            raise FileNotFoundError('Set NOTO_SANS_SC to NotoSansSC-VF.ttf')
        validate(TTFont(target), codes)
        return target.read_bytes()
    font = TTFont(file, recalcTimestamp=False)
    if font['name'].getDebugName(1) != 'Noto Sans SC':
        raise ValueError('NOTO_SANS_SC must point to Noto Sans SC')
    options = subset.Options()
    options.hinting = False
    options.layout_features = []
    options.name_IDs += [13, 14]
    sub = subset.Subsetter(options)
    sub.populate(unicodes=codes)
    sub.subset(font)
    instantiateVariableFont(font, {'wght': 900}, inplace=True)
    font.flavor = 'woff2'
    output = io.BytesIO()
    font.save(output)
    output.seek(0)
    validate(TTFont(output), codes)
    return output.getvalue()


if __name__ == '__main__':
    codes = repertoire()
    data = generate(codes)
    others = [file for file in assets.rglob('*.woff2') if file != target]
    total = len(data) + sum(p.stat().st_size for p in others)
    preload = sum(p.stat().st_size for p in others if p.parent.name in ('maratype', 'departure-mono'))
    print(f'Noto Sans SC 900: {len(codes)} characters, {len(data)} bytes. Fonts: {total} bytes, preload: {preload} bytes.')
    if len(data) > 400000 or total > 500000 or preload > 80000:
        sys.exit('Font budget exceeded')
    (Path(sys.argv[1]) if len(sys.argv) > 1 else target).write_bytes(data)
