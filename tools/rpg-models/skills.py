"""ท่าสกิลของตัวละครผู้เล่น: เพิ่มแอ็กชันลงโมเดลที่ปั้นเสร็จแล้ว โดยไม่แตะรูปทรง (Blender 5.x)

ใช้:  blender -b E:/rpg-build/models/anim31_game_f.blend -P tools/rpg-models/skills.py -- --out E:/rpg-build/models/anim32_game_f.blend [--only a_multi,a_power]
แล้วเรนเดอร์ด้วย render_sprites.py --anims a_multi,a_power,a_rain,a_focus --kind f_base_bow_sk

ท่าหนึ่ง = คีย์ [(เฟรม, ท่า, โค้ง)] + เวลาต่อเฟรม (ms) ที่ต้องตรงกับ RpgSprites.HERO.skills · เฟรม hit คือเฟรมที่ดาเมจออก
ทุกท่ามี 3 ช่วง: ง้าง → ออกท่า → คืนท่า · ผ้า ชายเสื้อ และผมไม่ต้องเขียนในท่า คำนวณแรงเฉื่อยให้จากการขยับของลำตัว (flow)
"""

import argparse
import json
import math
import sys
from itertools import pairwise
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
import body as B
import hands
import sculpt as S

B.shape("f")
G = dict(B.GUARD, held=0, spin=0.0, sway=0.0)
AROUND = ("off", "hr", "er", "blade", "hl", "el", "shield", "fl", "fr", "aim")  # หมุนรอบตัวไปพร้อมกันเมื่อ spin

# ---------- จักรพยัคฆ์ (k_cleave): ท่ากระบี่ ดาบทัดหู มือหน้ากันระยะ หมอบแบบเสือ → หมุนครบรอบแขนเหยียด → ไถลหยุดต่ำ มือหลังตั้งวง ----------
COIL = dict(G, off=(-0.04, 0.06, -0.24), hips=(10, 0, -30), spine=(8, 0, -14), chest=(6, 0, -22), neck=(-6, 0, 24), head=(-8, 0, 28), hr=(-0.38, 0.16, 1.5), er=(-0.8, 0.5, -0.1), blade=(-0.2, 0.95, 0.2),
            hl=(0.12, -0.52, 1.24), el=(0.7, -0.2, -0.6), fl=(0.26, -0.32, 0.095), fr=(-0.3, 0.26, 0.12), pl=(0, 0, 20), pr=(18, 0, -46))  # fmt: skip
WHIRL = dict(G, off=(0, -0.02, -0.24), hips=(6, 5, 0), spine=(4, 4, 6), chest=(2, 4, 10), neck=(-2, -4, 0), head=(-2, -6, 6), hr=(-0.56, -0.32, 1.16), er=(-0.5, 0.6, 0.5), blade=(-0.93, -0.36, 0.02),
             hl=(0.52, 0.16, 1.36), el=(0.5, 0.6, -0.2), shield=(0.6, 0.7, 0), fl=(0.24, -0.22, 0.095), fr=(-0.3, 0.26, 0.13), pl=(0, 0, 10), pr=(24, 0, -46))  # fmt: skip
SKID = dict(G, off=(0.06, -0.08, -0.36), hips=(14, 0, 10), spine=(8, 0, 12), chest=(6, 0, 20), neck=(-10, 0, -14), head=(-14, 0, -18), hr=(0.26, -0.5, 1.0), er=(-0.7, -0.2, -0.5), blade=(0.93, 0.05, 0.1),
            hl=(0.42, 0.34, 1.62), el=(0.7, 0.4, -0.3), fl=(0.34, -0.34, 0.095), fr=(-0.42, 0.3, 0.13), pl=(0, 0, 34), pr=(26, 0, -56))  # fmt: skip

# ---------- คชสารทลายทัพ (k_bash): ยกเข่าหน้าสูงแบบช้างยกเท้า ท่อนแขนตั้งเป็นงวง → กระทืบพุ่ง ไหล่ซ้ายนำ → ย่อเหลี่ยมค้างให้เห็นน้ำหนัก ----------
BRACE = dict(G, off=(-0.03, 0.16, -0.06), hips=(-8, 0, 24), spine=(0, 0, 12), chest=(2, 0, 18), neck=(-2, 0, -20), head=(-2, 0, -26), hl=(0.26, -0.16, 1.5), el=(0.8, 0.4, -0.4), shield=(0.6, -0.8, 0.1),
             hr=(-0.44, 0.0, 1.06), er=(-0.7, 0.7, -0.1), blade=(-0.55, 0.2, 0.8), fl=(0.18, -0.3, 0.56), fr=(-0.18, 0.26, 0.095), pl=(18, 0, 8), pr=(0, 0, -40))  # fmt: skip
RAM = dict(G, off=(0.02, -0.32, -0.32), hips=(18, 0, -30), spine=(8, 0, -14), chest=(8, 0, -18), neck=(-10, 0, 26), head=(-14, 0, 30), hl=(0.06, -0.74, 1.02), el=(0.8, 0, -0.6), shield=(0.2, -1, 0.1),
           hr=(-0.56, 0.16, 1.0), er=(-0.6, 0.8, 0.2), blade=(-0.62, 0.7, 0.3), fl=(0.18, -0.68, 0.095), fr=(-0.24, 0.44, 0.17), pl=(0, 0, 10), pr=(40, 0, -30))  # fmt: skip

# ---------- สีหนาทก้องภพ (k_cry): ห่อตัวเก็บแรง → ย่อเหลี่ยมยักษ์ ขากางเป็นสี่เหลี่ยม ลำตัวตั้งตรง ชูดาบ มือซ้ายตั้งวง ----------
GATHER = dict(G, off=(0, 0.02, -0.28), hips=(16, 0, 0), spine=(16, 0, 0), chest=(16, 0, 0), neck=(10, 0, 0), head=(16, 0, 0), hr=(-0.02, -0.34, 1.02), er=(-0.9, 0.1, 0), blade=(-0.55, -0.4, -0.72),
              hl=(0.04, -0.36, 1.16), el=(0.9, 0.1, 0), fl=(0.26, -0.08, 0.095), fr=(-0.28, 0.06, 0.095), pl=(0, 0, 36), pr=(0, 0, -40))  # fmt: skip
ROAR = dict(G, off=(0, 0, -0.33), hips=(0, 0, 0), spine=(-7, 0, 0), chest=(-10, 0, 0), neck=(2, 0, 0), head=(-6, 0, 0), hr=(-0.46, -0.04, 1.66), er=(-0.8, 0.3, 0.1), blade=(-0.12, -0.06, 0.99),
            hl=(0.58, -0.12, 1.4), el=(0.7, 0.3, -0.7), shield=(0.8, -0.6, 0.1), fl=(0.52, -0.04, 0.095), fr=(-0.52, 0.02, 0.095), pl=(0, 0, 66), pr=(0, 0, -66))  # fmt: skip

# ---------- พสุธากัมปนาท (k_slam): เงื้อสองมือเหนือหัว ยกเข่าแบบโขนลอยตัว → ปักลงพื้น ย่อต่ำขากว้าง ----------
LEAP = dict(G, off=(0, 0.02, 0.24), hips=(-10, 0, -6), spine=(-12, 0, -4), chest=(-14, 0, -4), neck=(8, 0, 4), head=(12, 0, 4), hr=(-0.09, 0.06, 2.02), er=(-0.9, 0.1, 0.3), blade=(0.04, 0.78, 0.4),
            hl=(0.03, 0.02, 1.94), el=(0.9, -0.1, 0.3), fl=(0.2, -0.24, 0.72), fr=(-0.16, 0.38, 0.5), pl=(24, 0, 14), pr=(60, 0, -10))  # fmt: skip
CHOP = dict(LEAP, off=(0, -0.08, 0.06), hips=(14, 0, 0), spine=(12, 0, 0), chest=(10, 0, 0), neck=(0, 0, 0), head=(-4, 0, 0), hr=(-0.06, -0.5, 1.7), blade=(0, -0.7, 0.7), hl=(0.03, -0.46, 1.62), fl=(0.2, -0.36, 0.26), fr=(-0.2, 0.3, 0.3), pl=(-6, 0, 6), pr=(46, 0, -16))  # fmt: skip
SPLIT = dict(G, off=(0, -0.16, -0.48), hips=(26, 0, 4), spine=(16, 0, 2), chest=(14, 0, 2), neck=(-16, 0, -2), head=(-20, 0, -4), hr=(-0.05, -0.62, 0.66), er=(-0.9, 0, 0.2), blade=(0.04, -0.86, -0.5),
             hl=(0.05, -0.56, 0.72), el=(0.9, 0, 0.2), fl=(0.3, -0.44, 0.095), fr=(-0.26, 0.32, 0.15), pl=(0, 0, 24), pr=(62, 0, -20))  # fmt: skip

# ---------- อัคนีผลาญภพ (m_fire): หัวคทาครูดพื้นด้านหลัง ตักไฟขึ้นมา → ตวัดเสยไปข้างหน้า ก้าวยาว มือซ้ายกางเป็นวงหลัง ----------
STOKE = dict(G, off=(-0.05, 0.12, -0.27), hips=(14, 0, -40), spine=(8, 0, -16), chest=(6, 0, -20), neck=(-8, 0, 28), head=(-8, 0, 34), hr=(-0.46, 0.36, 0.78), er=(-0.8, 0.5, 0.3), blade=(-0.3, 0.76, -0.56),
             hl=(0.1, -0.52, 1.3), el=(0.8, -0.1, -0.5), fl=(0.2, -0.34, 0.095), fr=(-0.28, 0.28, 0.1), pl=(0, 0, 12), pr=(6, 0, -52))  # fmt: skip
SCOOP = dict(G, off=(-0.01, 0.0, -0.3), hips=(18, 0, -16), spine=(10, 0, -4), chest=(8, 0, -6), neck=(-10, 0, 10), head=(-10, 0, 14), hr=(-0.48, -0.16, 0.88), er=(-0.8, 0.5, 0.2), blade=(-0.3, -0.42, -0.8),
             hl=(0.4, -0.3, 1.2), el=(0.8, 0.1, -0.5), fl=(0.2, -0.42, 0.11), fr=(-0.28, 0.28, 0.11), pl=(0, 0, 12), pr=(12, 0, -46))  # fmt: skip
BLAZE = dict(G, off=(0.03, -0.2, -0.24), hips=(2, 0, 16), spine=(-2, 0, 10), chest=(-6, 0, 14), neck=(2, 0, -14), head=(0, 0, -18), hr=(-0.12, -0.66, 1.5), er=(-0.8, 0.1, -0.5), blade=(0.0, -0.66, 0.75),
             hl=(0.52, 0.24, 1.42), el=(0.6, 0.6, -0.4), shield=(0.6, 0.6, 0.3), fl=(0.18, -0.6, 0.095), fr=(-0.26, 0.4, 0.15), pl=(0, 0, 8), pr=(34, 0, -34))  # fmt: skip

# ---------- หอกเหมันต์ (m_ice): เงื้อคทาแบบหอกซัดเหนือไหล่ เข่าหน้ายก → ซัดออก แขนเหยียดสุดขนานพื้น ขาหลังตึง ----------
POISE = dict(G, off=(-0.04, 0.14, -0.06), hips=(-8, 0, -44), spine=(-6, 0, -16), chest=(-8, 0, -22), neck=(4, 0, 32), head=(4, 0, 38), hr=(-0.36, 0.34, 1.6), er=(-0.7, 0.5, 0.4), blade=(0.12, -0.98, 0.04),
             hl=(0.08, -0.58, 1.5), el=(0.8, 0, -0.5), shield=(0.6, 0, 0.8), fl=(0.16, -0.32, 0.46), fr=(-0.18, 0.26, 0.095), pl=(14, 0, 6), pr=(0, 0, -56))  # fmt: skip
PIERCE = dict(G, off=(0.03, -0.3, -0.3), hips=(18, 0, 24), spine=(8, 0, 14), chest=(6, 0, 18), neck=(-12, 0, -22), head=(-14, 0, -30), hr=(-0.03, -0.84, 1.16), er=(-0.8, 0.1, -0.4), blade=(0.02, -1.0, 0.02),
              hl=(0.5, 0.36, 1.2), el=(0.6, 0.6, -0.3), shield=(0.5, 0.7, 0.2), fl=(0.18, -0.68, 0.095), fr=(-0.22, 0.48, 0.17), pl=(0, 0, 6), pr=(42, 0, -26))  # fmt: skip

# ---------- ประกายทิพย์ (m_heal): คทาตั้งแนบอก ก้มศีรษะแบบเทพพนม → ชูขึ้นฟ้า มือซ้ายตั้งวงบน กระดกเท้าหลังแบบนาฏศิลป์ไทย ----------
PRAY = dict(G, off=(0, 0.02, -0.2), hips=(8, 0, 0), spine=(8, 0, 0), chest=(8, 0, 0), neck=(8, 0, 0), head=(14, 0, 0), hr=(-0.06, -0.4, 1.16), er=(-0.9, 0.1, -0.2), blade=(0.03, -0.12, 0.99),
            hl=(0.05, -0.42, 1.34), el=(0.9, 0.1, -0.2), shield=(0.9, -0.3, 0.1), fl=(0.17, -0.12, 0.095), fr=(-0.2, 0.12, 0.095), pl=(0, 0, 20), pr=(0, 0, -26))  # fmt: skip
BLESS = dict(G, off=(0.05, 0.0, -0.02), hips=(-2, 4, -10), spine=(-5, 3, 0), chest=(-8, 3, 4), neck=(0, -3, 2), head=(-14, -6, 4), hr=(-0.36, -0.06, 1.9), er=(-0.95, 0.4, -0.1), blade=(-0.02, -0.12, 0.99),
             hl=(0.56, -0.18, 1.62), el=(0.8, 0.4, -0.5), shield=(0.4, -0.2, 0.9), fl=(0.1, -0.06, 0.095), fr=(-0.14, 0.42, 0.5), pl=(0, 0, 18), pr=(82, 0, -14))  # fmt: skip

# ---------- ดาราดับโลกา (m_meteor): เก็บแรงต่ำ วาดคทาขึ้นชี้ดาว แอ่นอกเรียกค้าง → ฟาดคทาลงชี้จุดตก คุกย่อ แขนซ้ายกางเป็นปีก ----------
HUSH = dict(G, off=(0, 0.04, -0.3), hips=(18, 0, -20), spine=(12, 0, -8), chest=(12, 0, -10), neck=(-2, 0, 12), head=(4, 0, 16), hr=(-0.3, -0.42, 0.86), er=(-0.8, 0.3, 0.2), blade=(0.4, -0.7, -0.45),
            hl=(0.2, -0.46, 0.98), el=(0.9, 0.1, 0), fl=(0.28, -0.16, 0.095), fr=(-0.28, 0.14, 0.095), pl=(0, 0, 30), pr=(0, 0, -44))  # fmt: skip
CALL = dict(G, off=(0, 0.06, -0.1), hips=(-8, 0, -8), spine=(-10, 0, -2), chest=(-14, 0, -4), neck=(-4, 0, 4), head=(-22, 0, 6), hr=(-0.36, 0.02, 1.98), er=(-0.95, 0.35, -0.1), blade=(0.1, -0.1, 0.99),
            hl=(0.44, -0.22, 1.86), el=(0.8, 0.3, -0.4), shield=(0.2, -0.2, 0.95), fl=(0.32, -0.16, 0.095), fr=(-0.32, 0.16, 0.095), pl=(0, 0, 34), pr=(0, 0, -50))  # fmt: skip
DOOM = dict(G, off=(0.02, -0.22, -0.42), hips=(26, 0, 14), spine=(12, 0, 8), chest=(10, 0, 10), neck=(-16, 0, -12), head=(-20, 0, -16), hr=(-0.08, -0.74, 0.92), er=(-0.8, 0.1, 0.2), blade=(0.02, -0.86, -0.42),
            hl=(0.54, 0.36, 1.36), el=(0.5, 0.6, 0.3), shield=(0.5, 0.6, 0.5), fl=(0.24, -0.56, 0.095), fr=(-0.26, 0.38, 0.16), pl=(0, 0, 16), pr=(54, 0, -24))  # fmt: skip

# ---------- พรานไพร: ถือธนูจริงทุกเฟรม (hold = คันตั้งตามทิศ aim, draw = มือขวาอยู่ที่สาย, pull = ระยะน้าว) ----------
SLACK = {"draw": 0, "arrow": 0, "pull": -B.BRACE}  # สายดีดกลับ ลูกออกไปแล้ว
BOW = dict(B.HOLD, pull=0.598, spin=0.0, sway=0.0)
REST = dict(G, held=1)  # ท่ายืนของตัวถือธนู: คันพักข้างตัว
# ศรวายุกระหน่ำ (a_multi): ย่อกว้างหันข้าง ยิงรัวไม่ขยับเท้า ลำตัวโยกตามแรงดีด → จบด้วยท่าแผลงศรแบบโขน กระดกเท้าหลัง
GALE = dict(BOW, off=(0.02, -0.02, -0.27), hips=(2, 0, -46), chest=(1, 0, -16), hl=(-0.02, -0.68, 1.27), fl=(0.17, -0.5, 0.095), fr=(-0.26, 0.42, 0.095), pl=(0, 0, 6), pr=(0, 0, -78))
GALE_OUT = dict(GALE, **SLACK, off=(0.02, 0.03, -0.25), chest=(-6, 0, -24), hr=(-0.42, 0.34, 1.44), er=(-0.6, 0.7, 0.2), blade=(-0.4, 0.5, 0.76))
PLAENG = dict(GALE_OUT, off=(0.03, -0.12, -0.03), hips=(-3, 4, -38), spine=(-3, 0, -10), chest=(-8, 0, -18), neck=(2, 0, 24), head=(-2, -5, 34), hl=(0.0, -0.76, 1.6), hr=(-0.5, 0.26, 1.72), er=(-0.7, 0.5, -0.5), blade=(-0.1, 0.3, 0.95),
              fl=(0.1, -0.12, 0.095), fr=(-0.12, 0.42, 0.48), pl=(0, 0, 6), pr=(80, 0, -40))  # fmt: skip
# ศรทะลวงเวหา (a_power): เอนถอยน้าวสุดตัว ขาหน้าเหยียดยัน → ปล่อย แรงดีดพาไถลถอย แขนขวากระชากเปิดเป็นปีก
PIERCE_IN = dict(BOW, off=(0.02, 0.08, -0.29), hips=(-1, 0, -52), spine=(-4, 0, -14), chest=(-5, 0, -14), neck=(4, 0, 30), head=(4, 0, 40), hl=(-0.03, -0.58, 1.3), fl=(0.15, -0.52, 0.095), fr=(-0.26, 0.42, 0.095), pl=(0, 0, 2), pr=(0, 0, -84))
PIERCE_OUT = dict(PIERCE_IN, **SLACK, off=(0.02, -0.12, -0.34), hips=(8, 0, -50), chest=(2, 0, -26), hl=(-0.02, -0.8, 1.26), hr=(-0.5, 0.52, 1.36), er=(-0.4, 0.6, 0.6), blade=(-0.3, 0.9, 0.3), fl=(0.16, -0.54, 0.095), fr=(-0.28, 0.5, 0.15), pr=(34, 0, -66))
# พิรุณพันศร (a_rain): คุกต่ำพาดศร → แอ่นอกน้าวขึ้นฟ้า ปล่อย → ลดคัน ยกมือขวาเรียกฝนค้างไว้ระหว่างศรตก
SEED = dict(BOW, off=(0, 0.02, -0.36), hips=(12, 0, -36), spine=(8, 0, -8), chest=(6, 0, -12), neck=(0, 0, 18), head=(0, 0, 26), aim=(0, -0.94, 0.34), hl=(0.02, -0.6, 1.12), pull=0.36, fl=(0.2, -0.36, 0.095), fr=(-0.24, 0.32, 0.15), pl=(0, 0, 12), pr=(46, 0, -44))
SKY = dict(BOW, off=(0.02, 0.04, -0.12), hips=(-8, 0, -36), spine=(-10, 0, -10), chest=(-14, 0, -14), neck=(-4, 0, 18), head=(-20, 0, 30), aim=(0, -0.72, 0.69), hl=(0.0, -0.5, 1.88), pull=0.58, fl=(0.18, -0.34, 0.095), fr=(-0.24, 0.32, 0.095), pl=(0, 0, 8), pr=(0, 0, -66))
SKY_OUT = dict(SKY, **SLACK, off=(0.02, 0.05, -0.09), hl=(0.0, -0.52, 1.92), hr=(-0.44, 0.36, 1.3), er=(-0.6, 0.7, 0.1), blade=(-0.4, 0.5, 0.7))
MONSOON = dict(SKY_OUT, off=(0.02, -0.02, -0.22), hips=(0, 0, -14), spine=(-4, 0, -4), chest=(-8, 0, -4), neck=(0, 0, 8), head=(-6, 0, 12), aim=(0.3, -0.94, 0.1), hl=(0.36, -0.52, 1.24), hr=(-0.5, -0.2, 1.9), er=(-0.9, 0.3, -0.4), blade=(-0.1, -0.2, 0.97),
               fl=(0.26, -0.34, 0.095), fr=(-0.3, 0.26, 0.095), pl=(0, 0, 22), pr=(0, 0, -56))  # fmt: skip
# เนตรครุฑ (a_focus): ตั้งคันธนูกลางหน้า หลับตาก้ม → ย่อเหลี่ยมกางแขนเป็นปีกแบบครุฑยุดนาค เชิดหน้า
CALM = dict(BOW, **SLACK, off=(0, 0.02, -0.16), hips=(6, 0, -6), spine=(6, 0, 0), chest=(6, 0, 0), neck=(6, 0, 0), head=(14, 0, 4), hl=(0.12, -0.46, 1.28), el=(0.9, 0.2, -0.3), hr=(-0.08, -0.36, 1.26), er=(-0.9, 0.2, -0.2), blade=(0.15, -0.2, 0.96),
            fl=(0.2, -0.08, 0.095), fr=(-0.2, 0.08, 0.095), pl=(0, 0, 24), pr=(0, 0, -28))  # fmt: skip
KHRUT = dict(CALM, off=(0, 0, -0.3), hips=(0, 0, 0), spine=(-6, 0, 0), chest=(-10, 0, 0), neck=(0, 0, 0), head=(-6, 0, 0), aim=(0.5, -0.86, 0), hl=(0.58, -0.12, 1.6), el=(0.75, 0.35, -0.6), hr=(-0.58, -0.08, 1.66), er=(-0.75, 0.35, -0.6), blade=(-0.45, -0.1, 0.88),
             fl=(0.48, -0.06, 0.095), fr=(-0.48, 0.02, 0.095), pl=(0, 0, 64), pr=(0, 0, -64))  # fmt: skip

T = B.tweak
# ชื่อท่า: (เวลาต่อเฟรม ms, เฟรมดาเมจ, คีย์)
SKILLS = {
    "k_cleave": ((44, 28, 28, 34, 36, 40, 50, 64, 64, 58, 56, 54), 3, [
        (0, COIL, 1), (1, dict(B.mix(COIL, WHIRL, 0.6), spin=6), 1), (2, dict(WHIRL, spin=84), 1), (3, dict(WHIRL, spin=176), 1), (4, dict(WHIRL, spin=262), 1),
        (5, dict(B.mix(WHIRL, SKID, 0.35), spin=326), 1), (6, dict(SKID, spin=358), 1), (7, dict(T(SKID, off=(0, 0, -0.02)), spin=368), 1), (8, dict(SKID, spin=364), 1), (11, dict(G, spin=360), 2)]),
    "k_bash": ((42, 38, 76, 64, 60, 56, 56, 54, 54), 2, [
        (0, BRACE, 1), (1, dict(B.mix(BRACE, RAM, 0.5), off=(0, -0.06, -0.24)), 1), (2, RAM, 1), (3, T(RAM, off=(0, -0.05, -0.03), hl=(0, 0.03, 0.03)), 1), (5, T(RAM, off=(0, 0.02, 0.02)), 1), (8, G, 2)]),
    "k_cry": ((56, 56, 44, 60, 100, 100, 100, 70, 60, 56, 54), 3, [
        (0, B.mix(G, GATHER, 0.75), 1), (1, GATHER, 1), (2, B.mix(GATHER, ROAR, 0.6), 1), (3, T(ROAR, off=(0, 0, 0.05), hr=(0, 0, 0.04)), 1), (4, ROAR, 1), (5, T(ROAR, chest=(-2, 0, 2), head=(-2, 0, 3), off=(0, 0, -0.015)), 1),
        (6, T(ROAR, chest=(1, 0, -2), head=(1, 0, -3)), 1), (10, G, 2)]),
    "k_slam": ((44, 28, 28, 90, 110, 90, 64, 60, 56, 54, 54), 3, [
        (0, LEAP, 1), (1, B.mix(LEAP, CHOP, 0.45), 1), (2, CHOP, 1), (3, SPLIT, 1), (4, T(SPLIT, off=(0, 0, 0.025)), 1), (5, SPLIT, 1), (7, T(B.mix(SPLIT, G, 0.35), hr=(0, 0.04, 0.05)), 2), (10, G, 2)]),
    "m_fire": ((44, 28, 28, 72, 76, 66, 60, 56, 54, 54), 3, [
        (0, STOKE, 1), (1, SCOOP, 1), (2, dict(B.mix(SCOOP, BLAZE, 0.5), hr=(-0.32, -0.56, 0.98), blade=(-0.12, -0.96, -0.1)), 1), (3, BLAZE, 1), (4, T(BLAZE, hr=(0.02, 0.05, 0.08), blade=(0, 0.3, 0.1), chest=(-3, 0, 4)), 1),
        (5, T(BLAZE, hr=(0.02, 0.05, 0.06), blade=(0, 0.25, 0.08)), 1), (9, G, 2)]),
    "m_ice": ((38, 26, 26, 84, 80, 66, 60, 56, 54, 54), 3, [
        (0, POISE, 1), (1, dict(B.mix(POISE, PIERCE, 0.4), hr=(-0.26, -0.1, 1.62)), 1), (2, dict(B.mix(POISE, PIERCE, 0.75), hr=(-0.14, -0.52, 1.42)), 1), (3, PIERCE, 1), (4, T(PIERCE, off=(0, -0.04, -0.02), hr=(0, -0.03, -0.02)), 1),
        (5, PIERCE, 1), (9, G, 2)]),
    "m_heal": ((56, 52, 48, 64, 110, 120, 110, 72, 60, 56, 54), 3, [
        (0, B.mix(G, PRAY, 0.8), 1), (1, PRAY, 1), (2, B.mix(PRAY, BLESS, 0.55), 1), (3, T(BLESS, off=(0, 0, 0.03), hr=(0, 0, 0.03)), 1), (4, BLESS, 1), (5, T(BLESS, chest=(-2, 1, 2), head=(-2, 0, 2), hl=(0.02, 0, 0.03)), 1),
        (6, BLESS, 1), (10, G, 2)]),
    "m_meteor": ((56, 60, 70, 90, 90, 70, 44, 40, 100, 120, 100, 70, 60, 56, 54), 8, [
        (0, B.mix(G, HUSH, 0.8), 1), (1, HUSH, 1), (2, dict(B.mix(HUSH, CALL, 0.6), hr=(-0.42, -0.36, 1.5), blade=(-0.2, -0.6, 0.76)), 1), (3, CALL, 1), (4, T(CALL, off=(0, 0, 0.02), chest=(-2, 0, 2), hr=(0, 0.02, 0.02)), 1),
        (5, T(CALL, off=(0, 0.03, 0.03), chest=(-4, 0, -2), hr=(0, 0.06, 0.02), blade=(0, 0.25, 0)), 1), (6, dict(B.mix(CALL, DOOM, 0.4), hr=(-0.18, -0.42, 1.78), blade=(0, -0.55, 0.83)), 1),
        (7, dict(B.mix(CALL, DOOM, 0.8), hr=(-0.12, -0.72, 1.34), blade=(0, -0.98, 0.15)), 1), (8, DOOM, 1), (9, T(DOOM, off=(0, 0, 0.02)), 1), (10, DOOM, 1), (14, G, 2)]),
    "a_multi": ((30, 24, 26, 24, 26, 24, 56, 90, 100, 70, 60, 56, 54), 3, [
        (0, GALE, 1), (1, GALE_OUT, 1), (2, T(GALE, pull=-0.12, chest=(0, 0, 4)), 1), (3, T(GALE_OUT, chest=(-2, 0, -4), hr=(0.02, 0.03, 0.05)), 1), (4, T(GALE, pull=-0.1, off=(0, -0.02, -0.02)), 1),
        (5, T(GALE_OUT, off=(0, 0.03, 0.02), chest=(-3, 0, -6), hr=(-0.02, 0.04, 0.08)), 1), (6, B.mix(GALE_OUT, PLAENG, 0.6), 1), (7, T(PLAENG, off=(0, 0, 0.02)), 1), (8, PLAENG, 1), (11, T(REST, hl=(0.09, -0.04, 0)), 2), (12, REST, 1)]),
    "a_power": ((32, 28, 40, 76, 90, 80, 64, 60, 56, 54), 3, [
        (0, T(PIERCE_IN, pull=-0.05, off=(0, -0.04, 0.03)), 1), (1, PIERCE_IN, 1), (2, PIERCE_OUT, 1), (3, T(PIERCE_OUT, off=(0, 0.1, 0.02), chest=(-6, 0, -4), hr=(-0.02, 0.04, 0.12)), 1),
        (4, T(PIERCE_OUT, off=(0, 0.12, 0.02), chest=(-7, 0, -4), hr=(-0.02, 0.03, 0.14)), 1), (5, T(PIERCE_OUT, off=(0, 0.1, 0.03), chest=(-6, 0, 0), hr=(0, 0, 0.1)), 1), (8, T(REST, hl=(0.09, -0.04, 0)), 2), (9, REST, 1)]),
    "a_rain": ((36, 34, 50, 60, 90, 110, 120, 110, 110, 70, 60, 56, 54), 4, [
        (0, SEED, 1), (1, SKY, 1), (2, SKY_OUT, 1), (3, T(SKY_OUT, off=(0, 0.01, -0.02), hr=(-0.02, -0.1, 0.12)), 1), (4, B.mix(SKY_OUT, MONSOON, 0.65), 1), (5, T(MONSOON, hr=(0, 0, 0.03)), 1), (6, MONSOON, 1),
        (7, T(MONSOON, off=(0, 0, -0.02), chest=(-2, 0, 2), hr=(0.02, 0, 0.02)), 1), (8, MONSOON, 1), (11, T(REST, hl=(0.09, -0.04, 0)), 2), (12, REST, 1)]),
    "a_focus": ((56, 56, 48, 64, 110, 120, 120, 90, 64, 60, 56, 54), 3, [
        (0, dict(B.mix(REST, CALM, 0.75), hold=0.8), 1), (1, CALM, 1), (2, B.mix(CALM, KHRUT, 0.5), 1), (3, T(KHRUT, off=(0, 0, 0.05), hr=(0, 0, 0.05), hl=(0, 0, 0.05)), 1), (4, KHRUT, 1),
        (5, T(KHRUT, off=(0, 0, -0.015), chest=(-2, 0, 0), head=(-2, 0, 0), hr=(-0.01, 0, 0.03), hl=(0.01, 0, 0.03)), 1), (6, KHRUT, 1), (7, T(KHRUT, off=(0, 0, 0.01)), 1), (10, T(REST, hl=(0.09, -0.04, 0)), 2), (11, REST, 1)]),
}  # fmt: skip


def at(keys, i):
    for (a, p, _), (b, q, ease) in pairwise(keys):
        if i <= b:
            k = (i - a) / (b - a)
            return B.mix(p, q, k * k * (3 - 2 * k) if ease == 2 else k)
    return keys[-1][1]


def spun(p):
    """หมุนทั้งตัวรอบแกนตั้ง spin องศา: จุดวางมือเท้าและทิศทุกตัวหมุนตามสะโพก"""
    m = Matrix.Rotation(math.radians(p["spin"]), 3, "Z")
    out = dict(p)
    for n in AROUND:
        out[n] = tuple(m @ Vector(p[n]))
    x, y, z = p["hips"]
    r = m @ Matrix.Rotation(math.radians(z), 3, "Z") @ Matrix.Rotation(math.radians(y), 3, "Y") @ Matrix.Rotation(math.radians(x), 3, "X")
    e = r.to_euler("XYZ")
    out["hips"] = tuple(math.degrees(v) for v in e)
    for n in ("pl", "pr"):
        out[n] = (p[n][0], p[n][1], p[n][2] + p["spin"])
    return out


def flow(poses, ms):
    """แรงเฉื่อยของผ้าและผม: สปริงหน่วงที่ถูกลากด้วยความเร็วลำตัว → เติม cape front plume sway"""

    def heading(p):
        return p["spin"] + p["hips"][2] + p["spine"][2] + p["chest"][2]

    lift = vlift = side = vside = 0.0
    out, before = [], dict(G)
    for p, dt in zip(poses, ms):
        t = dt / 1000
        turn = (heading(p) - heading(before)) / t  # องศา/วิ
        go = -(p["off"][1] - before["off"][1]) / t  # พุ่งหน้า = ผ้าไปหลัง
        fall = -(p["off"][2] - before["off"][2]) / t  # ตก = ผ้าลอยขึ้น
        want = max(-20, min(46, abs(turn) * 0.022 + go * 9 + fall * 9))
        want_side = max(-34, min(34, -turn * 0.02))
        n = 8
        for _ in range(n):
            h = t / n
            vlift += ((want - lift) * 420 - vlift * 17) * h
            vside += ((want_side - side) * 380 - vside * 15) * h
            lift, side = lift + vlift * h, side + vside * h
        q = dict(p)
        q["cape"] = (3 + 0.4 * lift, 3 + 0.8 * lift, 4 + 0.9 * lift)
        q["front"] = (max(-42, -3 - 0.75 * lift), 2 + 0.3 * lift)
        q["plume"] = max(-40, min(18, -1.1 * lift))
        q["sway"] = side
        out.append(q)
        before = p
    return out


def apply(po, p):
    B.apply(po, spun(p))
    po.turn("tail", 4 - p["plume"] * 1.2, 0, p["sway"])
    for i, x in enumerate(p["front"]):
        po.turn(f"front{i + 1}", x, 0, p["sway"] * 0.5)
    for i, x in enumerate(p["cape"]):
        po.turn(f"cape{i + 1}", x, 0, p["sway"] * 0.4)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", required=True)
    ap.add_argument("--only", default="")
    a = ap.parse_args(sys.argv[sys.argv.index("--") + 1 :])
    rig = next(o for o in bpy.data.objects if o.type == "ARMATURE" and "himavanta_anims" in o)
    po = S.Poser(rig, {n: b for n, b in B.BONES.items() if not hands.is_finger(n)})
    more = [x for x in json.loads(rig.get("himavanta_more", "[]")) if x[0] not in SKILLS or (a.only and x[0] not in a.only.split(","))]
    for name, (ms, _, keys) in SKILLS.items():
        if a.only and name not in a.only.split(","):
            continue
        if name in bpy.data.actions:
            bpy.data.actions.remove(bpy.data.actions[name])
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        rig.animation_data.action = act
        for i, p in enumerate(flow([at(keys, i) for i in range(len(ms))], ms)):
            apply(po, p)
            po.key(1 + i)
        more.append([name, len(ms), 1])
    rig["himavanta_more"] = json.dumps(more)
    rig.animation_data.action = bpy.data.actions["idle"]
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(a.out).resolve()))
    print("ท่าสกิล:", ", ".join(x[0] for x in more))


if __name__ == "__main__":
    main()
