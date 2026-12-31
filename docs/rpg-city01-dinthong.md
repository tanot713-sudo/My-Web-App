<!-- สร้างจาก rpg-city01-dinthong.json ด้วย tools/rpg-script-md.mjs แก้ที่ไฟล์ .json -->
# บท ดินทอง · เมืองดิน

## ภารกิจ

| ชื่อ | ทำอะไร | ประสบการณ์ | ทอง |
|---|---|---|---|
| ควายที่ยืนรอ<br>The Buffalo That Waits | ไปถึงเมืองดินทอง แล้วช่วยควายขึ้นจากหล่ม<br>Reach Dinthong and help the buffalo out of the mud | 250 | 150 |
| เปลือกข้าวเปล่า<br>Empty Husks | ไล่ตุ่นดิน 8 ตัว<br>Drive off 8 Din Moles | 300 | 200 |
| สามที่ในนา<br>Three Places in the Field | สำรวจคันนาเก่า หุ่นไล่กา และหม้อดิน<br>Search the old dyke, the scarecrow and the clay pot | 350 | 200 |
| ที่ที่ข้าวยังมีชีวิต<br>Where the Rice Still Lives | ลงโพรงตุ่น ปลดปล่อยตุ่นเฒ่า<br>Enter the Mole Warren and free the Mole Elder | 500 | 300 |
| สัตย์เกี่ยวข้าว<br>Harvest Oath | นำแก่นดินให้ช่างครก<br>Bring the Earth Core to Krok | 350 | — |
| ผู้เฝ้าน้ำ<br>The One Who Kept the Water | ปลดปล่อยปูนายักษ์<br>Free the Great Field Crab | 600 | 400 |
| ข้าวปีที่ดีที่สุด<br>The Best Year | ฝ่าโถงยุ้งข้าว ชั้น 1<br>Clear the first floor of Granary Hall | 400 | 300 |
| ประตูที่เปิดอยู่<br>An Open Door | ปลดปล่อยผู้เฝ้าฤดูเกี่ยว แล้วกลับไปหาเฒ่าบุญ<br>Free the Harvest Warden, then return to Boon | 800 | 600 |
| ท่าที่สอง<br>The Second Stance | บททดสอบของครูพัน: ดึงศัตรูเข้ากลางวง 3 ครั้ง<br>Phan's trial: pull enemies into the ring 3 times | — | — |
| น้ำหนักของหัวใจ<br>The Weight of the Heart | ล้มเงาผู้เฝ้าฤดูเกี่ยวใน 90 วินาที<br>Defeat the Harvest Warden's shadow in 90 seconds | — | — |
| ดินสำหรับเตาเผา<br>Clay for the Kiln | เก็บดินเหนียว 6 ก้อน<br>Gather 6 lumps of clay | 300 | 250 |
| ด้ายแดง<br>The Red Thread | หาใบลาน 5 ใบ<br>Find 5 palm leaves | 300 | 150 |

## บทสนทนา

### เมฆ · คนดูแลม้า `m_go`

> ม้าข้าไม่ยอมเดินลงใต้ มันว่าดินทางนั้นไม่มีกลิ่น<br>*My horse won't go south. It says the soil there has no smell.*
>
> เมืองดินทองเคยส่งข้าวให้ทั้งป่า ไปดูด้วยกันหน่อยไหม<br>*Dinthong once fed the whole forest. Want to come and see?*

- **ไปกันเลย** / Let's go — เดินทาง
- **ทำไมต้องเป็นข้า** / Why me? → `m_why`
- **ไว้ก่อน** / Maybe later

### เมฆ · คนดูแลม้า `m_why`

> หมู่บ้านเราไม่มีธาตุติดตัวสักคน ธาตุไหนก็รั้งเจ้าไว้ไม่ได้<br>*Nobody here carries an element, so none can hold on to you.*
>
> อีกอย่าง คนอื่นเขามีงานทำ<br>*Besides, everyone else has work to do.*

- **ไปก็ไป** / Fine, let's go — เดินทาง
- **ขอเตรียมตัวก่อน** / Let me get ready first

### บุญ · ผู้เฒ่ายุ้งข้าว `b_hello`

> เดินดีๆ อย่าเหยียบคันนา นานี้ยังไม่พร้อม<br>*Mind your step. Stay off the dykes. This field isn't ready.*
>
> มาซื้อข้าวหรือ ยุ้งข้าปิด ปีหน้าค่อยมาใหม่<br>*Here for rice? My granary is shut. Come back next year.*

- **นาโล่งทั้งทุ่งเลยนะ** / The whole field is bare → `b_next`
- **ข้ามาช่วย** / I came to help → `b_help`

### บุญ · ผู้เฒ่ายุ้งข้าว `b_next`

> ข้าวปีนั้นรวงยาวเท่าแขน ข้าเก็บไว้เต็มยุ้ง<br>*That year the ears grew long as my arm. I filled the granary.*
>
> จะเอามาทำพันธุ์ก็เสียดาย ไว้ปีหน้าเถอะ<br>*Using it for seed feels like a waste. Next year, maybe.*

- **แล้วตอนนี้มีอะไรให้ช่วย** / Then what can I do now? → `b_help`

### บุญ · ผู้เฒ่ายุ้งข้าว `b_help`

> ว่างนักก็ไปช่วยพลอย ควายติดหล่มอยู่หน้าเมืองตั้งแต่เช้า<br>*If you're idle, help Ploy. A buffalo's been stuck since dawn.*

- **ข้าจะไปดู** / I'll take a look

### บุญ · ผู้เฒ่ายุ้งข้าว `b_wait`

> นายังไม่พร้อม ปีหน้าค่อยว่ากัน<br>*The field isn't ready. We'll talk next year.*

- **เข้าใจแล้ว** / I see

### พลอย · คนเลี้ยงควาย `p_buff`

> ขึ้นมาแล้ว! จริงๆ มันไม่ได้ติดหรอก มันไม่ยอมออกจากนา<br>*It's out! It wasn't stuck, really. It won't leave the field.*
>
> มันยืนรอคนมาไถทุกเช้า รอมาสามปีแล้ว<br>*It waits here every morning for the plough. Three years now.*

- **ไม่มีใครไถนาเลยหรือ** / Nobody ploughs at all? → `p_phan` — รับรางวัล **ควายที่ยืนรอ**
- **มันอดทนกว่าคนอีก** / More patient than people → `p_phan` — รับรางวัล **ควายที่ยืนรอ**

### พลอย · คนเลี้ยงควาย `p_phan`

> ไม่มีเมล็ดจะไถไปทำไม เฒ่าบุญไม่ยอมแบ่งให้ใคร<br>*Why plough with no seed? Boon won't share any.*
>
> ไปหาครูพันสิ ครูชอบคนที่เปื้อนโคลนมาก่อน<br>*Go and see Phan. Phan likes people who arrive muddy.*

- **ได้เลย** / I will

### พัน · ครูดิน `f_sealed`

> เจ้าเคยปิดอะไรไว้แน่นมาก มือเจ้ายังเกร็งอยู่เลย<br>*You shut something very tightly once. Your hands still show it.*

- **มองออกด้วยหรือ** / You can tell? → `f_first`

### พัน · ครูดิน `f_used`

> มีคนอื่นเดินมากับเจ้าด้วย ดินได้ยินฝีเท้าเกินสองข้าง<br>*Others walk with you. The ground hears more than two feet.*

- **มองออกด้วยหรือ** / You can tell? → `f_first`

### พัน · ครูดิน `f_first`

> ยืนเฉยๆ ทิ้งน้ำหนักลงไปให้ถึงดินข้างใต้<br>*Stand still. Let your weight sink to the soil below.*
>
> คนล้มเพราะฝืนยืน ต้นไม้ไม่ล้มเพราะมันยอมหยั่งราก<br>*People fall from forcing it. Trees stand because they take root.*

- **รู้สึกได้แล้ว** / I can feel it → `f_wind` — เรียนสกิลติดตั้ง

### พัน · ครูดิน `f_wind`

> ดินกับลมทำกันเจ็บทั้งคู่ เลือกของให้ดีก่อนไปเจอลม<br>*Earth and wind hurt each other. Choose your gear before you meet.*
>
> ส่วนดินกับดิน ตีกันไม่ค่อยเข้า ลองดูกับตุ่นในนาได้<br>*Earth barely scratches earth. Try it on the moles out there.*

- **ขอบคุณ** / Thank you

### พัน · ครูดิน `f_wait`

> ดินไม่รีบ เจ้าก็ไม่ต้องรีบ<br>*The earth isn't in a hurry. You needn't be either.*

- **เข้าใจแล้ว** / I see

### พลอย · คนเลี้ยงควาย `p_mole`

> ตุ่นดินขุดนาพรุนทุกคืน เหมือนมันหาอะไรอยู่<br>*Din Moles dig up the field nightly, like they're searching.*
>
> ไล่ให้สักแปดตัวได้ไหม ควายข้าจะขาหักเอา<br>*Chase off eight for me? My buffalo will break a leg.*

- **ได้ ข้าไปเอง** / I'll see to it
- **ขอพักก่อน** / Let me rest first

### พลอย · คนเลี้ยงควาย `p_mole_done`

> ดูในอุ้งเท้ามันสิ มีแต่เปลือกข้าวเปล่าๆ<br>*Look at their paws. Nothing but empty husks.*
>
> มันก็หิวเหมือนพวกเรานั่นแหละ<br>*They're hungry, same as us.*

- **แล้วเปลือกมาจากไหน** / Where did the husks come from? → `p_three` — รับรางวัล **เปลือกข้าวเปล่า**

### พลอย · คนเลี้ยงควาย `p_three`

> ไม่รู้สิ แต่มีสามที่ในนาที่เฒ่าบุญห้ามข้าเข้าใกล้<br>*No idea. But there are three spots Boon keeps me away from.*
>
> คันนาเก่า หุ่นไล่กา แล้วก็หม้อดินใต้ต้นตาล<br>*The old dyke, the scarecrow, and a clay pot under the palm.*

- **ข้าจะไปดูทั้งสามที่** / I'll look at all three

### พลอย · คนเลี้ยงควาย `p_wait`

> ควายข้าชอบเจ้านะ ปกติมันไม่มองหน้าใคร<br>*My buffalo likes you. It usually ignores everyone.*

- **ข้าก็ชอบมัน** / I like it too

### นาเก่า `s_dyke`

> ดินใต้หญ้ายังชุ่มเย็น เหมือนมีใครคอยปล่อยน้ำเข้ามา<br>*Under the grass the soil is cool and wet, as if someone waters it.*

- **จำไว้** / Remember this

### นาเก่า `s_crow`

> หุ่นไล่กาสวมงอบใบเล็ก ขอบงอบปักชื่อ “นิ่ม” ด้วยด้ายแดง<br>*The scarecrow wears a small hat. Red thread spells Nim on the brim.*

- **จำไว้** / Remember this

### นาเก่า `s_pot`

> หม้อดินแตก ก้นหม้อเป็นรูตุ่น เมล็ดข้าวข้างในหายหมด<br>*The pot is broken, a mole hole in its base. The seed is all gone.*

- **จำไว้** / Remember this

### บุญ · ผู้เฒ่ายุ้งข้าว `b_nim`

> นิ่มลูกข้าเอง ข้าวปีนั้นนิ่มปลูกเองทั้งทุ่ง<br>*Nim was my child. Nim planted that whole field alone.*
>
> พอข้าวออกรวง คนปลูกก็ไม่ได้อยู่เกี่ยวแล้ว<br>*When the rice came in, the one who sowed it was gone.*

- **ข้าวในยุ้งคือข้าวของนิ่ม** / The rice in there is Nim's → `b_last` — รับรางวัล **สามที่ในนา**
- **เสียใจด้วย** / I'm sorry → `b_last` — รับรางวัล **สามที่ในนา**

### บุญ · ผู้เฒ่ายุ้งข้าว `b_last`

> ปลูกแล้วมันก็หมดไป เก็บไว้อย่างนี้ ข้ายังมีของลูกเหลืออยู่<br>*Planted, it's gone. Kept, I still have something of Nim's.*
>
> อยากได้เมล็ดก็ไปทวงกับตุ่นในรูเอาเอง ข้าไม่ให้<br>*Want seed? Ask the moles down their hole. You'll get none here.*

- **ข้าจะลงไปดู** / I'll go down there

### โพรงตุ่น `w_nest`

> หลังตุ่นเฒ่ามีห้องเล็กๆ ดินอุ่น ข้าวกองหนึ่งงอกรากแล้ว<br>*Behind the old mole, a small warm room. A pile of rice has rooted.*
>
> มันไม่ได้ขโมยไปกิน มันเก็บไว้ในที่ที่ข้าวยังมีชีวิต<br>*It didn't steal to eat. It kept the rice where it could live.*

- **หยิบแก่นดินกับเมล็ดหนึ่งกำ** / Take the Earth Core and one handful — รับรางวัล **ที่ที่ข้าวยังมีชีวิต**
- **หยิบแก่นดิน ไม่แตะเมล็ด** / Take the Earth Core, leave the seed — รับรางวัล **ที่ที่ข้าวยังมีชีวิต**

### พัน · ครูดิน `f_half`

> ลงไปใต้ดินแล้วกลับขึ้นมาได้ งั้นเจ้าพร้อมเรียนท่าที่สอง<br>*You went under and came back. You're ready for the second stance.*
>
> ดินไม่วิ่งไล่ใคร มันแค่ดึงทุกอย่างกลับมาหา<br>*Earth chases no one. It only draws everything back to itself.*

- **สอนข้าที** / Teach me — เริ่มบททดสอบ **ท่าที่สอง**
- **ไว้ก่อน** / Maybe later

### พัน · ครูดิน `f_fail`

> ลุกขึ้นมา ดินไม่นับหรอกว่าเจ้าล้มกี่ครั้ง<br>*Get up. The earth doesn't count how often you fall.*

- **เอาใหม่** / Again
- **ขอพักก่อน** / Let me rest first

### พัน · ครูดิน `f_half_done`

> ดี เจ้าดึงมันเข้ามาได้โดยไม่ต้องก้าวเท้าเลย<br>*Good. You drew them in without taking a step.*
>
> แต่ถ้าดึงแล้วไม่ยอมปล่อย ดินก็เป็นได้แค่หลุมศพ<br>*But if you draw in and never let go, earth is only a grave.*

- **เหมือนเฒ่าบุญหรือเปล่า** / Like Boon? → `f_boon` — รับรางวัล **ท่าที่สอง** · เรียนสกิลต่อสู้
- **ข้าจะจำไว้** / I'll remember — รับรางวัล **ท่าที่สอง** · เรียนสกิลต่อสู้

### พัน · ครูดิน `f_boon`

> บุญเคยเรียนกับข้า ครึ่งแรกเก่งกว่าเจ้าด้วยซ้ำ<br>*Boon studied with me. Better than you at the first half.*

- **แล้วครึ่งหลังล่ะ** / And the second half?

### ครก · ช่างเตา `k_wait`

> ไม่มีแก่นดินก็ไม่มีงาน ข้าเลยปั้นหม้อรอ<br>*No Earth Core, no work. So I'm making pots.*

- **หม้อสวยดี** / Nice pots

### ครก · ช่างเตา `k_core`

> แก่นดินก้อนนี้ยังอุ่น เหมือนเพิ่งยกออกจากเตาใครสักคน<br>*This Earth Core is still warm, like it just left someone's stove.*
>
> เหล็กข้ามีพร้อม ขอรู้แค่ว่าเจ้าจะเอาไปทำอะไร<br>*I have the iron. I only ask what you mean to do with it.*

- **เปิดยุ้งข้าว** / Open the granary → `k_make` — รับรางวัล **สัตย์เกี่ยวข้าว** · ได้อาวุธเมือง
- **ดูแลนา** / Look after the field → `k_make` — รับรางวัล **สัตย์เกี่ยวข้าว** · ได้อาวุธเมือง

### ครก · ช่างเตา `k_make`

> เล่มนี้ชื่อสัตย์เกี่ยวข้าว คนเก่าให้คำสัตย์กันตอนเกี่ยวข้าว<br>*It's called Harvest Oath, after what the old folk swore at harvest.*
>
> เกี่ยวเท่าที่กิน เหลือเท่าที่ปลูก นึกถึงมันก่อนฟันใคร<br>*Reap what you eat, leave what you'll sow. Think on it, then swing.*

- **ข้าให้สัตย์** / I swear it

### ครก · ช่างเตา `k_full`

> กระเป๋าเจ้าเต็ม ข้าวางไว้บนทั่งให้ ว่างเมื่อไรค่อยมาเอา<br>*Your bag is full. It's on the anvil. Fetch it when you have room.*

- **เดี๋ยวกลับมา** / I'll be back

### พลอย · คนเลี้ยงควาย `p_crab`

> น้ำทั้งทุ่งกั้นไว้ที่คันใหญ่ มีปูตัวเท่าเรือนนั่งทับอยู่<br>*The water's held at the big dyke. A crab big as a house sits on it.*
>
> ไม่มีใครกล้าขยับมันมาสามปีแล้ว<br>*Nobody's dared to move it in three years.*

- **ข้าจะไปคุยกับมัน** / I'll have a word with it
- **ตัวเท่าเรือนเลยหรือ** / Big as a house?

### พลอย · คนเลี้ยงควาย `p_crab_done`

> มันไม่ได้หวงน้ำ มันค่อยๆ ปล่อยทีละนิดให้ดินชุ่ม<br>*It wasn't hoarding the water. It let out a little at a time.*
>
> สามปีมานี้ มันดูแลนาแทนพวกเราทั้งเมือง<br>*For three years it kept the field for all of us.*

- **ทีนี้ก็เหลือแค่เมล็ด** / Now all we need is seed — รับรางวัล **ผู้เฝ้าน้ำ**
- **น่าจะขอบคุณมัน** / We should have thanked it — รับรางวัล **ผู้เฝ้าน้ำ**

### บุญ · ผู้เฒ่ายุ้งข้าว `b_door`

> ข้าได้ยินเรื่องปูแล้ว... เอากุญแจไป ข้าไม่เข้าไปด้วย<br>*I heard about the crab. Take the key. I won't go in with you.*
>
> ตั้งแต่วันที่ปิดยุ้ง ข้าไม่เคยเปิดดูเลย<br>*I haven't looked inside since the day I shut it.*

- **ทำไมถึงไม่ดู** / Why not? → `b_fear`
- **ข้าจะเข้าไป** / I'll go in

### บุญ · ผู้เฒ่ายุ้งข้าว `b_fear`

> ถ้ายังไม่เปิด มันก็ยังเป็นข้าวปีที่ดีที่สุดอยู่<br>*As long as it's shut, it's still the best year we ever had.*

- **ข้าจะเข้าไป** / I'll go in

### โถงยุ้งข้าว `h_rot`

> กระสอบแรกแตกออก ข้าวข้างในดำเป็นผง<br>*The first sack splits. The rice inside is black dust.*
>
> กระสอบถัดไปก็เหมือนกัน ทุกกระสอบเหมือนกันหมด<br>*The next is the same. Every sack is the same.*

- **ขึ้นไปข้างบน** / Go upstairs — รับรางวัล **ข้าวปีที่ดีที่สุด**

### โถงยุ้งข้าว `h_heart`

> ในอกมันมีหัวใจสีดิน เต้นช้าและหนักเหมือนเสียงตำข้าว<br>*In its chest, an earthen heart beats slow and heavy as a pestle.*
>
> พอยกออก ลมก็เข้ามาในยุ้งเป็นครั้งแรกในรอบสามปี<br>*Lift it out, and wind enters the granary for the first time in years.*

- **เอาไปให้เฒ่าบุญดู** / Take it to Boon

### บุญ · ผู้เฒ่ายุ้งข้าว `b_open`

> เน่าหมดเลยสินะ... ข้ารู้ ข้ารู้ตั้งแต่ปีแรกแล้ว<br>*All rotten, isn't it. I knew. I've known since the first year.*
>
> ข้าแค่ไม่อยากเป็นคนบอกนิ่ม<br>*I just didn't want to be the one to tell Nim.*

- **เมล็ดของนิ่มยังมีชีวิตอยู่** / Nim's seed is still alive → `b_hand` — รับรางวัล **ประตูที่เปิดอยู่**
- **ตุ่นเก็บเมล็ดของนิ่มไว้ให้** / The moles kept Nim's seed → `b_hole` — รับรางวัล **ประตูที่เปิดอยู่**

### บุญ · ผู้เฒ่ายุ้งข้าว `b_hand`

> กำเดียวเองหรือ... กำเดียวก็ปลูกได้ทั้งทุ่ง ถ้าให้เวลามัน<br>*Just a handful? A handful can fill the field, given time.*

- **ดินรออยู่แล้ว** / The soil is waiting → `b_ask`

### บุญ · ผู้เฒ่ายุ้งข้าว `b_hole`

> งอกรากอยู่ในรูนั่นหรือ... งั้นข้าจะไปขอมันดีๆ สักกำ<br>*Rooted, down in that hole? Then I'll go and ask them nicely.*

- **มันน่าจะยอม** / I think they'll agree → `b_ask`

### บุญ · ผู้เฒ่ายุ้งข้าว `b_ask`

> เจ้าว่าข้าควรปลูกให้หมด หรือเก็บไว้ดูสักเมล็ด<br>*Should I plant it all, or keep one grain to look at?*

- **ปลูกให้หมด** / Plant it all → `b_man`
- **เก็บไว้หนึ่งเมล็ด** / Keep one grain → `b_man`

### บุญ · ผู้เฒ่ายุ้งข้าว `b_man`

> หัวใจดวงนั้น คนสวมเกราะดำเอามาฝากหลังนิ่มตายไม่นาน<br>*That heart came from someone in black armor, soon after Nim died.*
>
> ท่าทางเหนื่อยมาก พูดสุภาพ บอกว่าเก็บไว้ จะได้ไม่มีอะไรหาย<br>*So tired, so polite. Keep it, they said, and nothing will be lost.*

- **คนนั้นชื่ออะไร** / What was their name? → `b_name`

### บุญ · ผู้เฒ่ายุ้งข้าว `b_name`

> ข้าถามแล้ว ได้คำตอบว่าไม่มีคนเหลือให้เรียกชื่อนั้นแล้ว<br>*I asked. The answer was that no one is left to call it.*

- **ข้าจะจำไว้** / I'll remember that → `d_end`

### ดินทอง · เมืองดิน `d_end`

> เช้าวันถัดมา ทั้งเมืองลงนา ควายของพลอยเดินนำหน้า<br>*Next morning the whole town goes to the field, the buffalo in front.*
>
> ประตูยุ้งเปิดทิ้งไว้ ข้างในว่าง และไม่มีใครต้องเฝ้า<br>*The granary stands open and empty. No one has to guard it.*

- **จบเรื่องของดินทอง** / End of Dinthong

### พัน · ครูดิน `f_ult`

> เจ้ายกหัวใจออกมาได้ แต่ยังไม่รู้ว่ามันหนักแค่ไหน<br>*You lifted the heart out, but you don't yet know its weight.*
>
> เงาของผู้เฝ้าฤดูเกี่ยวยังอยู่ ล้มมันให้ได้ก่อนธูปหมดดอก<br>*The Warden's shadow remains. Fell it before this incense burns out.*

- **เริ่มเลย** / Begin — เริ่มบททดสอบ **น้ำหนักของหัวใจ**
- **ไว้ก่อน** / Maybe later

### พัน · ครูดิน `f_ult_done`

> ได้ยินไหม แผ่นดินขานรับเจ้าแล้ว<br>*Hear that? The land is answering you.*
>
> ใช้เมื่อจำเป็น แล้ววางลง อย่าเก็บไว้กับตัว<br>*Use it when you must, then set it down. Don't hold on to it.*

- **ข้าจะวางลง** / I'll set it down — รับรางวัล **น้ำหนักของหัวใจ** · เรียนสกิลอัลติ

### ครก · ช่างเตา `k_clay`

> หม้อเก็บเมล็ดของนิ่มแตก ข้าอยากปั้นใบใหม่ให้เหมือนเดิม<br>*Nim's seed pot is broken. I want to make one just like it.*
>
> ขอดินเหนียวจากรูตุ่นสักหกก้อน ดินแถวนั้นเนื้อดีที่สุด<br>*Bring me six lumps of clay from the mole holes. Best there is.*

- **ข้าจะหามาให้** / I'll get it
- **ไว้ก่อน** / Maybe later

### ครก · ช่างเตา `k_clay_done`

> ดูก้นหม้อสิ ข้าเจาะรูเล็กๆ ไว้ เผื่อตุ่นมันจะแวะมาอีก<br>*See the base? I left a small hole, in case the moles drop by.*

- **ใบนี้สวยที่สุดเลย** / This one's your best — รับรางวัล **ดินสำหรับเตาเผา**

### พลอย · คนเลี้ยงควาย `p_hat`

> งอบของนิ่มขาดหมดแล้ว ข้าเย็บเป็นนะ นิ่มเป็นคนสอน<br>*Nim's hat is in tatters. I can sew. Nim taught me.*
>
> ช่วยหาใบลานริมนามาให้ข้าสักห้าใบได้ไหม<br>*Could you find me five palm leaves by the field?*

- **ได้เลย** / Of course
- **ไว้ก่อน** / Maybe later

### พลอย · คนเลี้ยงควาย `p_hat_done`

> เสร็จแล้ว ด้ายแดงเส้นเดิมเลย ข้าควรเอาไปให้ใครดี<br>*Done, with the same red thread. Who should have it?*

- **คืนให้หุ่นไล่กา** / Give it back to the scarecrow → `p_hat_crow` — รับรางวัล **ด้ายแดง**
- **เอาไปให้เฒ่าบุญ** / Take it to Boon → `p_hat_boon` — รับรางวัล **ด้ายแดง**

### พลอย · คนเลี้ยงควาย `p_hat_crow`

> งั้นหุ่นจะได้เฝ้านาต่อ แบบที่นิ่มเคยทำ<br>*Then it can go on watching the field, the way Nim did.*

- **ดีแล้ว** / Good

### พลอย · คนเลี้ยงควาย `p_hat_boon`

> เฒ่าบุญรับไปแล้วไม่พูดอะไรสักคำ แต่ใส่อยู่ทั้งวันเลย<br>*Boon took it without a word, then wore it all day.*

- **ดีแล้ว** / Good

### บุญ · ผู้เฒ่ายุ้งข้าว `b_after_plant`

> ต้นกล้าขึ้นแล้ว ข้าลงไปนับทุกเช้า ปีนี้ข้าจะนับออกเสียง<br>*The seedlings are up. I count them every morning, out loud now.*

- **นิ่มคงดีใจ** / Nim would be glad

### บุญ · ผู้เฒ่ายุ้งข้าว `b_after_keep`

> ข้าเก็บไว้หนึ่งเมล็ดจริงๆ แต่วางไว้ริมหน้าต่างที่เปิดอยู่<br>*I did keep one grain. It sits by a window I leave open.*

- **นิ่มคงดีใจ** / Nim would be glad

### พลอย · คนเลี้ยงควาย `p_after`

> ควายข้าไม่มายืนรอแล้ว ตอนเช้ามันนอนตื่นสายเป็นด้วย<br>*My buffalo doesn't wait here now. It even sleeps in.*

- **มันสมควรได้พัก** / It's earned a rest

### พัน · ครูดิน `f_after`

> ธาตุอื่นจะสอนให้เจ้าไป ดินสอนให้รู้ว่าเคยยืนตรงไหน<br>*Other elements teach you to go. Earth recalls where you stood.*

- **ข้าจะกลับมา** / I'll come back

### ครก · ช่างเตา `k_after`

> คนสั่งเคียวเต็มมือเลย ข้าไม่ได้ปั้นหม้อมาสามวันแล้ว<br>*Everyone wants sickles. I haven't made a pot in three days.*

- **งานดีสิ** / Good business

### เมฆ · คนดูแลม้า `m_next`

> ม้าข้าได้กลิ่นเกลือแล้ว เมืองต่อไปอยู่บนน้ำ ข้าไม่ชอบเลย<br>*My horse smells salt. The next town stands on water. I hate it.*
>
> เขาว่าที่สมุทรวารี เรือออกไปแล้วไม่มีลำไหนกลับเข้าฝั่ง<br>*They say no boat that leaves Samut Wari ever comes home.*

- **ไปกันเลย** / Let's go — เดินทาง
- **ขออยู่ที่นี่ก่อน** / I'll stay a while

## คำพูดบอส

| บอส | ตอนเริ่ม | ตอนล้ม |
|---|---|---|
| ตุ่นเฒ่า<br>Mole Elder | อย่าเหยียบ... มันกำลังงอก<br>Don't step there. It's sprouting. | เอาไปเถอะ... แต่ต้องปลูกนะ<br>Take it, then. But plant it. |
| ปูนายักษ์<br>Great Field Crab | ยังไม่ถึงเวลาปล่อยน้ำ<br>It isn't time to let the water go. | ดินพร้อมแล้ว... พร้อมมานานแล้ว<br>The soil is ready. It has been for years. |
| ผู้เฝ้าฤดูเกี่ยว<br>Harvest Warden | ห้ามหยิบ ห้ามนับ ห้ามเปิด<br>Do not take. Do not count. Do not open. | นายบอกให้เฝ้า... ไม่ได้บอกว่าถึงเมื่อไร<br>I was told to guard. I was never told how long. |
