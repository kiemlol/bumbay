"""Trại Hồ Thông. Model units are metres, +Y up. Run npm run models:lake."""
import os
import sys
from math import pi, sin, cos, tau
from random import Random
import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import kit
import arboretum
import pack
from kit import asset, box, detail, ell, lathe, mesh, post, ring, transform, tube, zero

wood, bark, heart = "a65a39", "693c36", "864b36"
gold, honey, iron, glaze = "ffcc6b", "c88135", "163c50", "167078"
red, white = "c94939", "fff2cc"


def lantern():
    # A six-sided beacon. The ribs follow each curved copper sheet into
    # an uplifted eave, and a perforated screen protects the lamp glass.
    asset("Beacon")
    lathe("48586a", zero, [(0, -.1), (1.24, -.1), (1.29, .18), (1.23, .28), (0, .28)], 12)
    for level in range(4):
        for i in range(12):
            with transform((0, .37 + level * .19, 0), (0, (i+level*.5)*tau/12, 0)):
                box(["94a199", "809597", "acb6a9"][(i*7+level)%3], (0, 0, .98-level*.042),
                    (.518-level*.021, .193, .33), .024)
    for r,y,h,c in [(1.15,1.06,.12,heart),(1.25,1.19,.14,red),(1.27,1.28,.06,gold),
                    (1.15,1.36,.11,iron),(.93,1.48,.21,bark),(.91,2.89,.25,red),(1,3,.1,gold)]:
        lathe(c, (0,y,0), [(0,0),(r,0),(r,.86*h),(r-.04,h),(0,h)],12)
    lathe("fff197", zero, [(0,1.5),(.87,1.51),(.87,2.98),(0,2.98)],6)
    for i in range(6):
        with transform(zero,(0,tau*i/6,0)):
            post(red, (0,.29,1.1),(0,1.22,.92), .12,.13,8)
            post(heart,(0,1.51,.9),(0,3.04,.9),.092,.086,8)
            post(wood,(0,2.72,.9),(0,3.31,1.48),.076,.09,7)
            for y in (1.59,2.82):
                post(gold,(0,y,.9),(0,y+.084,.9),.108,.106,8)
            with transform(zero,(0,pi/6,0)):
                for y in (1.74,2.69):
                    box(wood, (0,y,.78),(.85,.068,.07),.012)
                box(bark, (0,2.23,.78),(.044,1.3,.053),.01)
                with detail():
                    for x in [-.26,.26]:
                        box(wood,(x,2.23,.78),(.026,1.25,.05),.005)
                    tube(honey,[(0,2.58,.83),(.24,2.22,.83),(0,1.86,.83),(-.24,2.22,.83)],.03,6,True)
                    ell(red,(0,2.22,.84),(.13,.13,.038))
    def eave(i, u, v):
        a, b = tau*i/6, tau*(i+1)/6
        r=.18+v*1.65
        y=3.18+.97*(1-v)**2+.23*v**4*(2*u-1)**2
        return r*(sin(a)*(1-u)+sin(b)*u),y,r*(cos(a)*(1-u)+cos(b)*u)
    for i in range(6):
        for k in range(8):
            verts=[eave(i,(k+side)/8,t/9) for t in range(10) for side in (0,1)]
            mesh([glaze, "18606c", "277e7f", "236571"][k%4],verts,
                 [(q,q+1,q+3,q+2) for q in range(0,18,2)],True)
            with detail():
                tube("31908a",verts[::2],.018,5)
        tube(iron,[eave(i,j/12,1) for j in range(13)],.086,8)
        tube(gold,[eave(i,j/12,.963) for j in range(13)],.036,6)
        tube(honey,[eave(i,0,t/12) for t in range(13)],.059,7)
        with transform(eave(i,0,1)):
            ell(gold,zero,(.097,.112,.097))
            post(iron,(0,0,0),(0,-.23,0),.016)
            lathe(gold,zero,[(0,-.21),(.068,-.245),(.09,-.348),(.138,-.39),(.13,-.416),(0,-.39)],10)
            ell(red,(0,-.423,0),(.042,.055,.042),7,4)
    lathe(iron,zero,[(0,4),(.31,4),(.33,4.12),(.21,4.19),(.11,4.41),(0,4.41)],18)
    lathe(gold,zero,[(0,4.2),(.15,4.22),(.17,4.29),(.09,4.36),(.18,4.51),(.16,4.63),(0,4.92)],16)


def crown(name, seed):
    arboretum.isle_tree(name, seed)
    # Pendants on branches
    for i in range(5):
        a=i*2.4+seed
        with transform(((1.91-i*.131)*sin(a),2.65+i*.21,(1.91-i*.131)*cos(a))):
            post(bark,(0,0,0),(0,-.78,0),.016,n=5)
            lathe("fff197",zero,[(0,-.66),(.13,-.7),(.204,-.87),(.19,-1.04),(.115,-1.12),(0,-1.12)],12)
            for y in (-.69,-1.12):
                post(red,(0,y,0),(0,y-.061,0),.129,n=10)
            post(honey,(0,-1.18,0),(0,-1.33,0),.024,.061,7)
            with detail():
                for j in range(5): ring("f08043",(0,-.78-j*.062,0),.194,.011,n=12,sides=4)


def flowers():
    asset("Fireweed")
    rng=Random(114)
    for i in range(15):
        with transform((rng.uniform(-.4,.4),0,rng.uniform(-.37,.37)),(0,2.4*i,0)):
            h=rng.uniform(.33,.79)
            mesh(["579640","89ba38","417c41"][i%3],[(0,0,0),(-.091,h*.53,.1),(0,h,.33),(.091,h*.53,.1),(0,h*.53,.04)],
                 [(k,(k+1)%4,4) for k in range(4)])
            if i%3: continue
            post("397553",zero,(0,h,.06),.019,.01,n=5)
            with transform((0,h,.06),(.45,i,0)):
                ell("ffad2c",zero,(.054,.051,.054),7,4)
                for j in range(6):
                    with transform(zero,(0,tau*j/6,0)):
                        mesh([white,"ff749c","ffd54a"][i//3%3],[(0,0,0),(-.062,.026,.103),(-.041,.084,.152),(.041,.084,.152),(.062,.026,.103),(0,.01,.1)],
                             [(k,(k+1)%5,5) for k in range(5)])


bpy.ops.wm.read_factory_settings(use_empty=True)
lantern()
crown("Cherry", 2)
crown("Maple", 5)
arboretum.fir()
flowers()
pack.save(kit.models,kit.construct,binary_path="public/lake.bin",blend_path="models/Ho-Thong.blend")
