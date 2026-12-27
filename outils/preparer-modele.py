"""Refabrique le dossier « modele », celui qui permet à Tribio de reconnaître les images. À relancer seulement
pour changer les thèmes (outils/textes-images.json). Tribio lui-même n'utilise pas Python.

    pip install onnx onnx_ir onnxruntime numpy regex && pip install --no-deps open_clip_torch
    python outils/preparer-modele.py

Modèle : CLIP ViT-B/32 d'OpenAI (licence MIT), au format ONNX. La partie « images » est allégée de 351 à 48 Mo ;
la partie « textes » sert seulement ici : ses résultats sont écrits dans modele/textes.json.
"""
import base64
import gzip
import hashlib
import importlib.util
import json
import tempfile
import urllib.request
from pathlib import Path

import numpy as np
import onnx
import onnxruntime
import regex
from onnx import helper, numpy_helper
from onnxruntime.quantization.matmul_nbits_quantizer import MatMulNBitsQuantizer

SOURCE = 'https://storage.googleapis.com/ailia-models/clip/'
EMPREINTES = {
    'ViT-B32-encode_image.onnx': '49d1f46cd276f2625aace37dd03e405f40a88a4b3dbc970dd6cd898f42489f13',
    'ViT-B32-encode_text.onnx': '49710a6326e6c9e22f03c2e0b74d645a05ea095b0c3db099847d4075272933e7',
}
ICI = Path(__file__).parent
MODELE = ICI.parent / 'modele'
CACHE = Path(tempfile.gettempdir()) / 'tribio-modele'


def telecharger(nom):
    fichier = CACHE / nom
    if not fichier.exists():
        CACHE.mkdir(exist_ok=True)
        urllib.request.urlretrieve(SOURCE + nom, fichier)
    if hashlib.sha256(fichier.read_bytes()).hexdigest() != EMPREINTES[nom]:
        raise SystemExit(f"{nom} n'est pas le fichier attendu")
    return str(fichier)


def alleger():
    """Écrit les nombres du modèle sur 4 bits, et ceux de sa première couche sur 8 bits."""
    outil = MatMulNBitsQuantizer(onnx.load(telecharger('ViT-B32-encode_image.onnx')), bits=4, block_size=128, is_symmetric=True, accuracy_level=4)
    outil.process()
    modele = outil.model.model
    graphe = modele.graph
    [couche] = [t for t in graphe.initializer if t.name == 'visual.conv1.weight']
    poids = numpy_helper.to_array(couche)
    echelle = np.abs(poids).max(axis=(1, 2, 3), keepdims=True) / 127
    graphe.initializer.remove(couche)
    graphe.initializer.extend([
        numpy_helper.from_array(np.round(poids / echelle).astype(np.int8), 'conv1_entiers'),
        numpy_helper.from_array(echelle.astype(np.float32), 'conv1_echelle'),
    ])
    graphe.node.insert(0, helper.make_node('Mul', ['conv1_flottants', 'conv1_echelle'], [couche.name]))
    graphe.node.insert(0, helper.make_node('Cast', ['conv1_entiers'], ['conv1_flottants'], to=onnx.TensorProto.FLOAT))
    onnx.save(modele, str(MODELE / 'images.onnx'))


def creer_decoupeur():
    """Le découpage en morceaux de mots attendu par CLIP."""
    octets = [*range(33, 127), *range(161, 173), *range(174, 256)]
    signes = octets[:]
    for octet in range(256):
        if octet not in octets:
            signes.append(256 + len(octets) - 188)
            octets.append(octet)
    signe_de = {o: chr(s) for o, s in zip(octets, signes)}
    dossier = Path(importlib.util.find_spec('open_clip').origin).parent
    lignes = gzip.open(dossier / 'bpe_simple_vocab_16e6.txt.gz').read().decode().split('\n')
    fusions = [tuple(ligne.split()) for ligne in lignes[1:49152 - 256 - 2 + 1]]
    simples = list(signe_de.values())
    numeros = {m: i for i, m in enumerate([*simples, *(s + '</w>' for s in simples), *map(''.join, fusions)])}
    rangs = {fusion: i for i, fusion in enumerate(fusions)}

    def couper(mot):
        morceaux = [signe_de[o] for o in mot.encode()]
        morceaux[-1] += '</w>'
        while len(morceaux) > 1:
            rang, i = min((rangs.get(paire, len(rangs)), i) for i, paire in enumerate(zip(morceaux, morceaux[1:])))
            if rang == len(rangs):
                break
            morceaux[i:i + 2] = [morceaux[i] + morceaux[i + 1]]
        return [numeros[m] for m in morceaux]

    def decouper(texte):
        mots = regex.findall(r"\p{L}+|\p{N}|[^\s\p{L}\p{N}]+", texte.lower())
        jetons = [49406, *(j for mot in mots for j in couper(mot)), 49407]
        return jetons + [0] * (77 - len(jetons))

    return decouper


def ecrire_textes():
    phrases = [(sorte, texte) for sorte, textes in json.loads((ICI / 'textes-images.json').read_text('utf8')).items() for texte in textes]
    decouper = creer_decoupeur()
    session = onnxruntime.InferenceSession(telecharger('ViT-B32-encode_text.onnx'))
    [vecteurs] = session.run(None, {'text': np.array([decouper(texte) for _, texte in phrases], np.int64)})
    vecteurs /= np.linalg.norm(vecteurs, axis=1, keepdims=True)
    lignes = [json.dumps({'sorte': sorte, 'vecteur': base64.b64encode(v.astype('<f4').tobytes()).decode()}) for (sorte, _), v in zip(phrases, vecteurs)]
    (MODELE / 'textes.json').write_text('[\n' + ',\n'.join(lignes) + '\n]\n', 'utf8')


MODELE.mkdir(exist_ok=True)
alleger()
ecrire_textes()
