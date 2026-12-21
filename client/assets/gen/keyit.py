#!/usr/bin/env python3
"""Chroma-key a generated JPG: flood-fill background from borders, soft edge, write transparent PNG."""
import sys
import numpy as np
from PIL import Image


def key(src, dst, tol=90, ring=3):
    im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32)
    h, w, _ = im.shape
    border = np.concatenate([im[0, :, :], im[-1, :, :], im[:, 0, :], im[:, -1, :]])
    bg = np.median(border, axis=0)
    dist = np.sqrt(((im - bg) ** 2).sum(axis=2))
    near = dist < tol
    # flood fill from borders (iterative dilation)
    mask = np.zeros((h, w), dtype=bool)
    mask[0, :] = near[0, :]
    mask[-1, :] = near[-1, :]
    mask[:, 0] = near[:, 0]
    mask[:, -1] = near[:, -1]
    while True:
        grow = mask.copy()
        grow[1:, :] |= mask[:-1, :]
        grow[:-1, :] |= mask[1:, :]
        grow[:, 1:] |= mask[:, :-1]
        grow[:, :-1] |= mask[:, 1:]
        grow &= near
        if (grow == mask).all():
            break
        mask = grow
    alpha = np.where(mask, 0.0, 255.0)
    # soft ring: dilate mask, ramp alpha by distance
    dil = mask.copy()
    for _ in range(ring):
        g = dil.copy()
        g[1:, :] |= dil[:-1, :]
        g[:-1, :] |= dil[1:, :]
        g[:, 1:] |= dil[:, :-1]
        g[:, :-1] |= dil[:, 1:]
        dil = g
    zone = dil & ~mask
    lo, hi = tol * 0.55, tol * 1.5
    t = np.clip((dist - lo) / (hi - lo), 0, 1)
    alpha[zone] = t[zone] * 255.0
    # despill: pull pinkish remaining pixels toward neutral in the zone
    spill = zone & (dist < hi)
    im[spill] = im[spill] * 0.85 + bg * 0.0  # darken slightly toward less-saturated
    out = np.dstack([np.clip(im, 0, 255).astype(np.uint8), alpha.astype(np.uint8)])
    Image.fromarray(out, 'RGBA').save(dst)
    print(f"{src} -> {dst} bg={tuple(int(v) for v in bg)} removed={mask.mean()*100:.1f}%")


if __name__ == '__main__':
    key(sys.argv[1], sys.argv[2], tol=float(sys.argv[3]) if len(sys.argv) > 3 else 90)