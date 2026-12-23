/* ══════════════════════════════════════════════════════════════════
   Tanot — coding.js
   สอนเขียนโค้ด: JavaScript (kind 'js', รันจริงใน Web Worker แยก sandbox + ตรวจ test case
   อัตโนมัติ), HTML/CSS (kind 'html', พรีวิวสดในกรอบ iframe แบบ sandbox, ตรวจด้วย DOMParser),
   และ DOM manipulation (kind 'dom', รันโค้ด JS กับ "DOM จำลอง" ใน Web Worker แยกอีกตัว แล้ว
   serialize ผลลัพธ์กลับเป็น HTML ธรรมดาให้พรีวิว) — บทเรียนไล่ระดับ คำอธิบาย → แบบฝึกหัด
   ปลดล็อกตามลำดับเมื่อทำแบบฝึกหัดก่อนหน้าผ่าน

   ⚠️ ความปลอดภัย/กันลูปไม่รู้จบ: โค้ด JS ของผู้เรียน (ทั้ง kind 'js' และ 'dom') รันใน Web Worker
   แยก มี timeout + .terminate() ฆ่าลูปไม่รู้จบได้จริง — ดูรายละเอียดที่ code-runner-worker.js และ
   dom-runner-worker.js (แทร็ก DOM เคยลองรันโค้ดตรงๆ ใน <iframe sandbox="allow-scripts"> มาก่อน
   แล้วพบว่า "ผิด" — sandbox iframe แยกแค่สิทธิ์ ไม่แยก JS thread จากหน้าเว็บหลัก ลูปไม่รู้จบใน
   iframe บล็อก event loop ของ parent ไปด้วย ทำให้ตั้ง timeout ฝั่ง parent ไม่ได้ผลจริง จึงย้ายมา
   ใช้ Worker เหมือนแทร็ก JS ทั่วไป ดูรายละเอียดเหตุผลที่หัวไฟล์ dom-runner-worker.js)
   โค้ด HTML พรีวิวใน <iframe sandbox="allow-scripts"> (ไม่มี allow-same-origin จึงเข้าถึง
   cookie/localStorage ของหน้าเว็บหลักไม่ได้) ส่วนการตรวจแบบฝึกหัด HTML ใช้ DOMParser แยกต่างหาก
   (แค่ parse โครงสร้าง ไม่ execute อะไรเลย) — แทร็ก DOM ก็ไม่เคย execute อะไรใน iframe เลยเช่นกัน
   (iframe พรีวิวของแทร็ก DOM ได้แค่ HTML string ที่ serialize มาแล้วจาก Worker เท่านั้น)
   ══════════════════════════════════════════════════════════════════ */
(function () {
'use strict';

/* ══════════════════════════════════════════════════════════════════
   ข้อมูลบทเรียน — แต่ละ track มี kind ('js' หรือ 'html') กำหนดว่าจะใช้ตัวรัน/ตัวตรวจแบบไหน
   items[0] คือ "คำอธิบาย" (concept) ปลดล็อกเสมอ, items[1..] คือแบบฝึกหัด ปลดล็อกตามลำดับ
   ══════════════════════════════════════════════════════════════════ */
var TRACKS = [
  {
    id: 'js-variables', kind: 'js', label: 'ตัวแปร (JS)', labelEn: 'Variables (JS)',
    concept: {
      explain: 'ตัวแปร (variable) คือที่เก็บค่าไว้ใช้ภายหลัง สร้างด้วยคำว่า let แล้วตั้งชื่อ ตามด้วย = และค่าที่ต้องการเก็บ ปิดท้ายด้วย ; ถ้าค่าที่เก็บไม่ต้องเปลี่ยนอีกเลยให้ใช้ const แทน let — สั่งพิมพ์ค่าออกมาดูด้วย console.log(...)',
      example: 'let name = "สมชาย";\nlet age = 25;\nconsole.log(name);\nconsole.log(age);'
    },
    exercises: [
      {
        title: 'เปลี่ยนค่าตัวแปร',
        instructions: 'เปลี่ยนค่า score ให้เป็น 10 แล้วกด "รัน" — ผลลัพธ์ควรมีเลข 10 ปรากฏ',
        starter: 'let score = 0;\nconsole.log(score);',
        tests: [{ type: 'log-includes', expected: '10', label: 'console.log(score) ต้องออกมาเป็น 10' }]
      },
      {
        title: 'เพิ่มค่าตัวแปร',
        instructions: 'เพิ่มบรรทัด count = count + 1; อีก 2 ครั้งก่อน console.log — ผลลัพธ์ควรได้ 3',
        starter: 'let count = 1;\n\nconsole.log(count);',
        tests: [{ type: 'log-includes', expected: '3', label: 'console.log(count) ต้องออกมาเป็น 3' }]
      },
      {
        title: 'ใช้ const คำนวณ',
        instructions: 'แก้บรรทัดสุดท้ายให้เป็น console.log(pi * 2) แทน — ผลลัพธ์ควรได้ 6.28',
        starter: 'const pi = 3.14;\nconsole.log(pi);',
        tests: [{ type: 'log-includes', expected: '6.28', label: 'console.log(pi * 2) ต้องออกมาเป็น 6.28' }]
      },
      {
        title: 'รวมข้อความด้วย +',
        instructions: 'รวม firstName กับ lastName เข้าด้วยกันด้วย + แล้ว console.log ผลลัพธ์ — ควรเห็น "สมชายใจดี"',
        starter: 'let firstName = "สมชาย";\nlet lastName = "ใจดี";\nconsole.log(firstName);',
        tests: [{ type: 'log-includes', expected: 'สมชายใจดี', label: 'ต้อง console.log ออกมาเป็น "สมชายใจดี"' }]
      }
    ]
  },
  {
    id: 'js-conditionals', kind: 'js', label: 'เงื่อนไข (JS)', labelEn: 'Conditionals (JS)',
    concept: {
      explain: 'if/else ใช้ตัดสินใจว่าจะรันโค้ดส่วนไหนตามเงื่อนไขที่กำหนด — ถ้าเงื่อนไขในวงเล็บเป็นจริงจะรันส่วน if ถ้าไม่จริงจะรันส่วน else แทน ใช้ === เปรียบเทียบค่าเท่ากัน, >= มากกว่าหรือเท่ากับ, % หาเศษจากการหาร (เช็คเลขคู่/คี่ได้)',
      example: 'let age = 20;\nif (age >= 18) {\n  console.log("ผู้ใหญ่");\n} else {\n  console.log("เด็ก");\n}'
    },
    exercises: [
      {
        title: 'if / else พื้นฐาน',
        instructions: 'เปลี่ยนค่า age เป็น 20 แล้วรันดู — ควรเห็นคำว่า "ผู้ใหญ่"',
        starter: 'let age = 15;\nif (age >= 18) {\n  console.log("ผู้ใหญ่");\n} else {\n  console.log("เด็ก");\n}',
        tests: [{ type: 'log-includes', expected: 'ผู้ใหญ่', label: 'ต้อง console.log("ผู้ใหญ่")' }]
      },
      {
        title: 'เช็คเลขคู่/คี่',
        instructions: 'เปลี่ยนค่า num ให้เป็นเลขคู่ (เช่น 4) แล้วรันดู — ควรเห็นคำว่า "เลขคู่"',
        starter: 'let num = 7;\nif (num % 2 === 0) {\n  console.log("เลขคู่");\n} else {\n  console.log("เลขคี่");\n}',
        tests: [{ type: 'log-includes', expected: 'เลขคู่', label: 'ต้อง console.log("เลขคู่")' }]
      },
      {
        title: 'else if หลายเงื่อนไข',
        instructions: 'เปลี่ยนค่า score ให้ได้เกรด A (ตั้งแต่ 80 ขึ้นไป) แล้วรันดู',
        starter: 'let score = 55;\nif (score >= 80) {\n  console.log("A");\n} else if (score >= 60) {\n  console.log("B");\n} else {\n  console.log("C");\n}',
        tests: [{ type: 'log-includes', expected: 'A', label: 'ต้อง console.log("A")' }]
      },
      {
        title: 'เปรียบเทียบค่า',
        instructions: 'แก้ค่า a หรือ b ให้ a มากกว่า b แล้วรันดู — ควรเห็น "a มากกว่า"',
        starter: 'let a = 5;\nlet b = 8;\nif (a > b) {\n  console.log("a มากกว่า");\n} else {\n  console.log("b มากกว่าหรือเท่ากับ");\n}',
        tests: [{ type: 'log-includes', expected: 'a มากกว่า', label: 'ต้อง console.log("a มากกว่า")' }]
      }
    ]
  },
  {
    id: 'js-loops', kind: 'js', label: 'ลูป (JS)', labelEn: 'Loops (JS)',
    concept: {
      explain: 'ลูป (loop) ใช้วนทำงานซ้ำๆ โดยไม่ต้องเขียนโค้ดซ้ำหลายรอบ — for loop มี 3 ส่วนในวงเล็บ: ค่าเริ่มต้น (let i = 1), เงื่อนไขที่ต้องเป็นจริงถึงจะวนต่อ (i <= 5), และสิ่งที่ทำหลังแต่ละรอบ (i++ คือเพิ่มค่าทีละ 1) — ส่วน while loop จะวนต่อไปเรื่อยๆ ตราบใดที่เงื่อนไขในวงเล็บยังเป็นจริงอยู่',
      example: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}'
    },
    exercises: [
      {
        title: 'for loop พื้นฐาน',
        instructions: 'เปลี่ยน i <= 5 เป็น i <= 10 แล้วรันดู — ควรเห็นเลข 10 ปรากฏในผลลัพธ์ด้วย',
        starter: 'for (let i = 1; i <= 5; i++) {\n  console.log(i);\n}',
        tests: [{ type: 'log-includes', expected: '10', label: 'ผลลัพธ์ต้องมีเลข 10' }]
      },
      {
        title: 'รวมผลรวมด้วยลูป',
        instructions: 'เติมโค้ด sum = sum + i; ไว้ในลูป (บรรทัดว่างตรงกลาง) แล้วรันดู — ผลรวม 1+2+3+4+5 ควรได้ 15',
        starter: 'let sum = 0;\nfor (let i = 1; i <= 5; i++) {\n  \n}\nconsole.log(sum);',
        tests: [{ type: 'log-includes', expected: '15', label: 'console.log(sum) ต้องออกมาเป็น 15' }]
      },
      {
        title: 'while loop นับถอยหลัง',
        instructions: 'รันโค้ดนี้ดูก่อน สังเกตการทำงานของ while แล้วเปลี่ยนค่า count เริ่มต้นจาก 5 เป็น 3 — ควรเห็นเลข 3 ปรากฏเป็นตัวแรก',
        starter: 'let count = 5;\nwhile (count > 0) {\n  console.log(count);\n  count = count - 1;\n}',
        tests: [{ type: 'log-includes', expected: '3', label: 'ผลลัพธ์ต้องมีเลข 3 ปรากฏ' }]
      },
      {
        title: 'สูตรคูณด้วยลูป',
        instructions: 'เปลี่ยน i <= 3 เป็น i <= 5 เพื่อพิมพ์สูตรคูณแม่ 3 ตั้งแต่ 3×1 ถึง 3×5 — ผลลัพธ์ควรมีเลข 15 ปรากฏด้วย (3×5)',
        starter: 'let num = 3;\nfor (let i = 1; i <= 3; i++) {\n  console.log(num * i);\n}',
        tests: [{ type: 'log-includes', expected: '15', label: 'ผลลัพธ์ต้องมีเลข 15 (3×5)' }]
      }
    ]
  },
  {
    id: 'js-functions', kind: 'js', label: 'ฟังก์ชัน (JS)', labelEn: 'Functions (JS)',
    concept: {
      explain: 'ฟังก์ชัน (function) คือโค้ดที่ห่อรวมกันไว้ใช้ซ้ำได้ โดยไม่ต้องเขียนซ้ำทุกครั้ง — ประกาศด้วย function ตามด้วยชื่อ() {...} ข้างในวงเล็บใส่ "พารามิเตอร์" (ค่าที่จะรับเข้ามา) ได้ ส่วน return ใช้ "คืนค่า" ผลลัพธ์กลับออกไปให้ผู้เรียก — เรียกใช้ฟังก์ชันด้วยชื่อตามด้วยวงเล็บ เช่น ชื่อฟังก์ชัน(ค่าที่ส่งเข้าไป)',
      example: 'function square(n) {\n  return n * n;\n}\nconsole.log(square(4));'
    },
    exercises: [
      {
        title: 'เรียกใช้ฟังก์ชัน',
        instructions: 'เพิ่มบรรทัด sayHello(); ต่อท้ายโค้ด เพื่อเรียกใช้ฟังก์ชันที่ประกาศไว้ แล้วรันดู — ควรเห็นคำว่า "สวัสดี"',
        starter: 'function sayHello() {\n  console.log("สวัสดี");\n}\n',
        tests: [{ type: 'log-includes', expected: 'สวัสดี', label: 'ต้องเรียก sayHello() แล้วเห็นคำว่า "สวัสดี"' }]
      },
      {
        title: 'ส่งค่าเข้าฟังก์ชัน',
        instructions: 'เปลี่ยนค่าที่ส่งเข้า square จาก 4 เป็น 5 แล้วรันดู — ควรได้ 25',
        starter: 'function square(n) {\n  return n * n;\n}\nconsole.log(square(4));',
        tests: [{ type: 'log-includes', expected: '25', label: 'console.log(square(5)) ต้องได้ 25' }]
      },
      {
        title: 'return คืนค่า',
        instructions: 'เติม return a + b; ในฟังก์ชัน add (บรรทัดว่าง) แล้วรันดู — ควรได้ 7',
        starter: 'function add(a, b) {\n  \n}\nconsole.log(add(3, 4));',
        tests: [{ type: 'log-includes', expected: '7', label: 'console.log(add(3, 4)) ต้องได้ 7' }]
      },
      {
        title: 'ใช้ผลลัพธ์จากฟังก์ชัน',
        instructions: 'เปลี่ยน double(3) เป็น double(10) แล้วรันดู — ผลรวมควรได้ 30 (double(5)=10 บวก double(10)=20)',
        starter: 'function double(n) {\n  return n * 2;\n}\nlet result = double(5) + double(3);\nconsole.log(result);',
        tests: [{ type: 'log-includes', expected: '30', label: 'console.log(result) ต้องได้ 30' }]
      }
    ]
  },
  {
    id: 'js-arrays', kind: 'js', label: 'อาร์เรย์ (JS)', labelEn: 'Arrays (JS)',
    concept: {
      explain: 'อาร์เรย์ (array) คือตัวแปรที่เก็บค่าหลายๆ ค่าเรียงกันเป็นลิสต์ สร้างด้วยเครื่องหมาย [ ] คั่นแต่ละค่าด้วย , — เข้าถึงสมาชิกแต่ละตัวด้วย index (ลำดับ) โดยเริ่มนับจาก 0 เสมอ เช่น arr[0] คือตัวแรก — .length บอกจำนวนสมาชิกทั้งหมด, .push(ค่า) ใช้เพิ่มสมาชิกใหม่ต่อท้าย',
      example: 'let fruits = ["แอปเปิ้ล", "กล้วย", "ส้ม"];\nconsole.log(fruits[0]);\nconsole.log(fruits.length);'
    },
    exercises: [
      {
        title: 'เข้าถึงสมาชิกด้วย index',
        instructions: 'เปลี่ยน index จาก 0 เป็น 1 แล้วรันดู — ควรเห็นคำว่า "กล้วย" (index เริ่มนับจาก 0)',
        starter: 'let fruits = ["แอปเปิ้ล", "กล้วย", "ส้ม"];\nconsole.log(fruits[0]);',
        tests: [{ type: 'log-includes', expected: 'กล้วย', label: 'ต้อง console.log("กล้วย")' }]
      },
      {
        title: 'เพิ่มสมาชิกด้วย push',
        instructions: 'เพิ่มบรรทัด numbers.push(5); ต่อจากบรรทัดแรก แล้วรันดู — numbers.length ควรเป็น 5',
        starter: 'let numbers = [1, 2, 3];\nnumbers.push(4);\nconsole.log(numbers.length);',
        tests: [{ type: 'log-includes', expected: '5', label: 'console.log(numbers.length) ต้องได้ 5' }]
      },
      {
        title: 'วนลูปอาร์เรย์ด้วย for',
        instructions: 'เติม colors.push("เหลือง"); ในบรรทัดว่าง (ก่อนลูป) แล้วรันดู — ผลลัพธ์ควรมีคำว่า "เหลือง" ปรากฏด้วย',
        starter: 'let colors = ["แดง", "เขียว", "น้ำเงิน"];\n\nfor (let i = 0; i < colors.length; i++) {\n  console.log(colors[i]);\n}',
        tests: [{ type: 'log-includes', expected: 'เหลือง', label: 'ผลลัพธ์ต้องมีคำว่า "เหลือง"' }]
      },
      {
        title: 'รวมผลรวมของอาร์เรย์',
        instructions: 'เติม sum = sum + nums[i]; ในลูป (บรรทัดว่าง) แล้วรันดู — ผลรวม 10+20+30 ควรได้ 60',
        starter: 'let nums = [10, 20, 30];\nlet sum = 0;\nfor (let i = 0; i < nums.length; i++) {\n  \n}\nconsole.log(sum);',
        tests: [{ type: 'log-includes', expected: '60', label: 'console.log(sum) ต้องออกมาเป็น 60' }]
      }
    ]
  },
  {
    id: 'js-objects', kind: 'js', label: 'อ็อบเจกต์ (JS)', labelEn: 'Objects (JS)',
    concept: {
      explain: 'อ็อบเจกต์ (object) คือตัวแปรที่เก็บข้อมูลเป็นคู่ "ชื่อ: ค่า" (key: value) สร้างด้วยเครื่องหมาย { } เช่น { name: "สมชาย", age: 25 } — เข้าถึงค่าแต่ละ key ด้วยจุด (.) เช่น person.name — เปลี่ยนค่าหรือเพิ่ม key ใหม่ก็ทำได้ด้วยการกำหนดค่าตรงๆ เช่น person.age = 26;',
      example: 'let person = { name: "สมชาย", age: 25 };\nconsole.log(person.name);\nconsole.log(person.age);'
    },
    exercises: [
      {
        title: 'เข้าถึงค่าด้วย .property',
        instructions: 'เปลี่ยน car.brand เป็น car.color แล้วรันดู — ควรเห็นคำว่า "แดง"',
        starter: 'let car = { brand: "Toyota", color: "แดง" };\nconsole.log(car.brand);',
        tests: [{ type: 'log-includes', expected: 'แดง', label: 'ต้อง console.log("แดง")' }]
      },
      {
        title: 'เปลี่ยนค่า property',
        instructions: 'เพิ่มบรรทัด user.score = 100; ก่อน console.log แล้วรันดู — ควรได้ 100',
        starter: 'let user = { name: "สมหญิง", score: 50 };\nconsole.log(user.score);',
        tests: [{ type: 'log-includes', expected: '100', label: 'console.log(user.score) ต้องได้ 100' }]
      },
      {
        title: 'เพิ่ม property ใหม่',
        instructions: 'เพิ่มบรรทัด book.pages = 200; ก่อน console.log แล้วรันดู — ตอนนี้ book ยังไม่มี pages เลยได้ undefined ต้องเพิ่มก่อนถึงจะได้ 200',
        starter: 'let book = { title: "นิยาย" };\nconsole.log(book.pages);',
        tests: [{ type: 'log-includes', expected: '200', label: 'console.log(book.pages) ต้องได้ 200' }]
      },
      {
        title: 'อ็อบเจกต์ที่มีอาร์เรย์ข้างใน',
        instructions: 'เปลี่ยน index จาก 0 เป็น 1 แล้วรันดู — ควรได้ 90',
        starter: 'let student = { name: "ปอ", grades: [80, 90, 70] };\nconsole.log(student.grades[0]);',
        tests: [{ type: 'log-includes', expected: '90', label: 'console.log(student.grades[1]) ต้องได้ 90' }]
      }
    ]
  },
  {
    id: 'html-basics', kind: 'html', label: 'โครงสร้าง HTML', labelEn: 'HTML Basics',
    concept: {
      explain: 'HTML คือการ "ห่อ" ข้อความด้วยแท็ก (tag) เปิด-ปิด เช่น <h1>หัวข้อ</h1> — เบราว์เซอร์จะแปลแท็กเหล่านี้เป็นหน้าเว็บที่เห็นทางขวา ลองแก้โค้ดด้านล่างแล้วดูผลด้านขวาได้เลย เปลี่ยนแบบ real-time',
      example: '<h1>สวัสดี</h1>\n<p>นี่คือย่อหน้าแรกของฉัน</p>'
    },
    exercises: [
      {
        title: 'สร้างหัวข้อ',
        instructions: 'ใส่ข้อความ "ยินดีต้อนรับ" ไว้ในแท็ก <h1>...</h1>',
        starter: '<h1></h1>',
        tests: [{ type: 'html-text', selector: 'h1', includes: 'ยินดีต้อนรับ', label: '<h1> ต้องมีข้อความ "ยินดีต้อนรับ"' }]
      },
      {
        title: 'เพิ่มย่อหน้า',
        instructions: 'เพิ่มแท็ก <p>...</p> ต่อจาก h1 ใส่ข้อความอะไรก็ได้อย่างน้อย 1 ตัวอักษร',
        starter: '<h1>ยินดีต้อนรับ</h1>\n<p></p>',
        tests: [{ type: 'html-nonempty', selector: 'p', label: '<p> ต้องมีข้อความอยู่ข้างใน' }]
      },
      {
        title: 'ตัวหนา',
        instructions: 'แก้ <span> ให้เป็น <strong> (ทำให้คำว่า "สำคัญ" เป็นตัวหนา)',
        starter: '<p>ข้อความนี้ <span>สำคัญ</span> มาก</p>',
        tests: [{ type: 'html-text', selector: 'strong, b', includes: 'สำคัญ', label: 'ต้องมีแท็ก <strong> หรือ <b> ครอบคำว่า "สำคัญ"' }]
      },
      {
        title: 'สร้างลิงก์',
        instructions: 'สร้างลิงก์ไปที่ https://www.google.com ด้วยแท็ก <a href="...">ข้อความ</a>',
        starter: '<a></a>',
        tests: [{ type: 'html-attr', selector: 'a', attr: 'href', includes: 'google.com', label: '<a> ต้องมี href ที่มีคำว่า "google.com"' }]
      }
    ]
  },
  {
    id: 'html-css', kind: 'html', label: 'จัดรูปแบบด้วย CSS', labelEn: 'CSS Styling',
    concept: {
      explain: 'CSS ใช้กำหนดหน้าตา (สี ขนาด ระยะห่าง) ให้แท็ก HTML — วิธีง่ายสุดคือใส่ attribute style="..." ในแท็กโดยตรง เขียนเป็น property: value; คั่นด้วย ; ถ้ามีหลายอัน เช่น style="color: blue; font-size: 24px;"',
      example: '<h1 style="color: blue; font-size: 28px;">หัวข้อสีน้ำเงิน</h1>'
    },
    exercises: [
      {
        title: 'เปลี่ยนสีตัวอักษร',
        instructions: 'เพิ่ม style="color: red;" ในแท็ก h1 ให้ตัวอักษรเป็นสีแดง',
        starter: '<h1>สวัสดี</h1>',
        tests: [{ type: 'html-attr', selector: 'h1', attr: 'style', includes: 'red', label: '<h1> ต้องมี style ที่มีคำว่า "red"' }]
      },
      {
        title: 'ใส่สีพื้นหลัง',
        instructions: 'เพิ่ม style="background-color: yellow;" ให้ <p>',
        starter: '<p>ข้อความนี้ควรมีพื้นหลังสีเหลือง</p>',
        tests: [{ type: 'html-attr', selector: 'p', attr: 'style', includes: 'yellow', label: '<p> ต้องมี style ที่มีคำว่า "yellow"' }]
      },
      {
        title: 'ขยายขนาดตัวอักษร',
        instructions: 'เพิ่ม font-size: 30px; ใน style ของ <p> ให้ตัวอักษรใหญ่ขึ้น',
        starter: '<p style="">ข้อความนี้ควรตัวใหญ่ขึ้น</p>',
        tests: [{ type: 'html-attr', selector: 'p', attr: 'style', includes: 'font-size', label: '<p> ต้องมี font-size ใน style' }]
      },
      {
        title: 'จัดข้อความกึ่งกลาง',
        instructions: 'เพิ่ม text-align: center; ใน style ของ h1',
        starter: '<h1 style="">หัวข้อนี้ควรอยู่กึ่งกลาง</h1>',
        tests: [{ type: 'html-attr', selector: 'h1', attr: 'style', includes: 'center', label: '<h1> ต้องมี text-align: center ใน style' }]
      }
    ]
  },
  {
    id: 'html-flexbox', kind: 'html', label: 'จัดวางด้วย Flexbox', labelEn: 'Flexbox',
    concept: {
      explain: 'Flexbox ใช้จัดวางกล่องหลายกล่องให้เรียงกันสวยงาม — ใส่ display: flex; ให้กล่องที่ครอบ (container) แล้วกล่องลูกข้างในจะเรียงกันแนวนอนอัตโนมัติ — justify-content จัดตำแหน่งแนวนอน (เช่น center คือกึ่งกลาง), align-items จัดตำแหน่งแนวตั้ง, gap กำหนดระยะห่างระหว่างกล่อง',
      example: '<div style="display: flex; gap: 10px;">\n  <div style="background: #2563EB; color: #fff; padding: 10px;">กล่อง 1</div>\n  <div style="background: #06B6D4; color: #fff; padding: 10px;">กล่อง 2</div>\n</div>'
    },
    exercises: [
      {
        title: 'เปิดใช้งาน Flexbox',
        instructions: 'เพิ่ม display: flex; ใน style ของ div ครอบนอกสุด ให้กล่อง 1 และ 2 เรียงกันแนวนอน',
        starter: '<div style="">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n</div>',
        tests: [{ type: 'html-attr', selector: 'div', attr: 'style', includes: 'flex', label: 'div ครอบนอกต้องมี display: flex' }]
      },
      {
        title: 'จัดกึ่งกลางแนวนอน',
        instructions: 'เพิ่ม justify-content: center; ใน style ของ div ครอบนอก ให้กล่องอยู่กึ่งกลางแนวนอน',
        starter: '<div style="display: flex;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">กล่อง</div>\n</div>',
        tests: [{ type: 'html-attr', selector: 'div', attr: 'style', includes: 'justify-content', label: 'div ครอบนอกต้องมี justify-content' }]
      },
      {
        title: 'จัดกึ่งกลางแนวตั้ง',
        instructions: 'เพิ่ม align-items: center; ใน style ของ div ครอบนอก ให้กล่องอยู่กึ่งกลางแนวตั้งของกรอบสูง 150px',
        starter: '<div style="display: flex; height: 150px;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">กล่อง</div>\n</div>',
        tests: [{ type: 'html-attr', selector: 'div', attr: 'style', includes: 'align-items', label: 'div ครอบนอกต้องมี align-items' }]
      },
      {
        title: 'ระยะห่างระหว่างกล่อง',
        instructions: 'เพิ่ม gap: 16px; ใน style ของ div ครอบนอก ให้มีระยะห่างระหว่างกล่อง 1 กับ 2',
        starter: '<div style="display: flex;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n</div>',
        tests: [{ type: 'html-attr', selector: 'div', attr: 'style', includes: 'gap', label: 'div ครอบนอกต้องมี gap' }]
      }
    ]
  },
  {
    id: 'html-grid', kind: 'html', label: 'จัดวางด้วย Grid', labelEn: 'CSS Grid',
    concept: {
      explain: 'CSS Grid ใช้จัดวางเป็นตาราง (แถว+คอลัมน์) ต่างจาก Flexbox ที่จัดแนวเดียว — ใส่ display: grid; ให้ container แล้วกำหนด grid-template-columns เพื่อบอกว่าอยากได้กี่คอลัมน์ กว้างเท่าไหร่ เช่น 1fr 1fr 1fr คือ 3 คอลัมน์กว้างเท่ากัน (fr แปลว่าสัดส่วน) — gap กำหนดระยะห่างระหว่างช่อง เหมือน Flexbox — grid-column: span 2; ทำให้ 1 ช่องกินพื้นที่ 2 คอลัมน์รวด',
      example: '<div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;">\n  <div style="background: #2563EB; color: #fff; padding: 10px;">1</div>\n  <div style="background: #06B6D4; color: #fff; padding: 10px;">2</div>\n  <div style="background: #17B26A; color: #fff; padding: 10px;">3</div>\n</div>'
    },
    exercises: [
      {
        title: 'เปิดใช้งาน Grid',
        instructions: 'เพิ่ม display: grid; ใน style ของ div ครอบนอกสุด',
        starter: '<div style="">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n</div>',
        tests: [{ type: 'html-attr', selector: 'div', attr: 'style', includes: 'grid', label: 'div ครอบนอกต้องมี display: grid' }]
      },
      {
        title: 'กำหนดจำนวนคอลัมน์',
        instructions: 'เพิ่ม grid-template-columns: 1fr 1fr 1fr; ให้แบ่งเป็น 3 คอลัมน์เท่ากัน',
        starter: '<div style="display: grid;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n  <div style="background:#17B26A;color:#fff;padding:10px;">3</div>\n</div>',
        tests: [{ type: 'html-attr', selector: 'div', attr: 'style', includes: 'grid-template-columns', label: 'div ครอบนอกต้องมี grid-template-columns' }]
      },
      {
        title: 'ระยะห่างระหว่างช่อง',
        instructions: 'เพิ่ม gap: 12px; ให้มีระยะห่างระหว่างช่องแต่ละอัน',
        starter: '<div style="display: grid; grid-template-columns: 1fr 1fr;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n</div>',
        tests: [{ type: 'html-attr', selector: 'div', attr: 'style', includes: 'gap', label: 'div ครอบนอกต้องมี gap' }]
      },
      {
        title: 'ขยายช่องให้กินหลายคอลัมน์',
        instructions: 'เพิ่ม grid-column: span 2; ใน style ของกล่อง id="wide" ("กว้างพิเศษ") ให้มันกินพื้นที่ 2 คอลัมน์',
        starter: '<div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;">\n  <div id="wide" style="background:#2563EB;color:#fff;padding:10px;">กว้างพิเศษ</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n  <div style="background:#17B26A;color:#fff;padding:10px;">3</div>\n</div>',
        tests: [{ type: 'html-attr', selector: '#wide', attr: 'style', includes: 'grid-column', label: '#wide ต้องมี grid-column ใน style' }]
      }
    ]
  },
  {
    id: 'html-responsive-forms', kind: 'html', label: 'Responsive & Forms', labelEn: 'Responsive & Forms',
    concept: {
      explain: 'Responsive design ทำให้เว็บแสดงผลดีทั้งจอเล็ก (มือถือ) และจอใหญ่ (คอมพิวเตอร์) — ใช้ @media query กำหนด style ที่ใช้เฉพาะตอนจอเล็กกว่าค่าที่กำหนด เช่น @media (max-width: 600px) { ... } — ส่วนฟอร์ม (form) ควรใช้ <label> คู่กับ <input> เสมอ (เชื่อมด้วย for="id ของ input") เพื่อให้ผู้ใช้เข้าใจว่าต้องกรอกอะไร ใช้ attribute required บังคับกรอก, type="email" ให้เบราว์เซอร์ช่วยตรวจสอบรูปแบบเบื้องต้น',
      example: '<style>\n  .box { background: #2563EB; padding: 20px; }\n  @media (max-width: 600px) {\n    .box { background: red; }\n  }\n</style>\n<label for="email">อีเมล</label>\n<input id="email" type="email" required>'
    },
    exercises: [
      {
        title: 'เขียน media query พื้นฐาน',
        instructions: 'เพิ่ม @media (max-width: 600px) { .box { background: red; } } ต่อท้ายใน <style> แล้วรันดู',
        starter: '<style>\n  .box { background: #2563EB; color: #fff; padding: 20px; }\n</style>\n<div class="box">กล่องนี้ควรเปลี่ยนสีตอนจอเล็ก</div>',
        tests: [
          { type: 'html-text', selector: 'style', includes: '@media', label: '<style> ต้องมี @media' },
          { type: 'html-text', selector: 'style', includes: 'max-width', label: '<style> ต้องมี max-width' }
        ]
      },
      {
        title: 'เชื่อม label กับ input',
        instructions: 'เพิ่ม for="nameField" ในแท็ก <label> เพื่อเชื่อมโยงกับ input (ผู้ใช้กด label แล้วโฟกัสไปที่ input ได้เลย)',
        starter: '<label>ชื่อ</label>\n<input type="text" id="nameField">',
        tests: [{ type: 'html-attr', selector: 'label', attr: 'for', includes: 'nameField', label: '<label> ต้องมี for="nameField"' }]
      },
      {
        title: 'ตรวจสอบอีเมลและบังคับกรอก',
        instructions: 'เปลี่ยน type จาก "text" เป็น "email" แล้วเพิ่ม required ต่อท้าย (ไม่ต้องใส่ค่า พิมพ์แค่คำว่า required เฉยๆ) แล้วรันดู',
        starter: '<input type="text" placeholder="อีเมล">',
        tests: [
          { type: 'html-attr', selector: 'input', attr: 'type', includes: 'email', label: '<input> ต้องมี type="email"' },
          { type: 'html-has-attr', selector: 'input', attr: 'required', label: '<input> ต้องมี required' }
        ]
      },
      {
        title: 'เพิ่มตัวเลือกใน select',
        instructions: 'เพิ่ม <option>ญี่ปุ่น</option> อีกบรรทัดในแท็ก select แล้วรันดู — ควรมี option 2 อัน',
        starter: '<select id="country">\n  <option>ไทย</option>\n</select>',
        tests: [{ type: 'html-count', selector: '#country option', count: 2, label: '<select id="country"> ต้องมี <option> 2 อัน' }]
      }
    ]
  },
  {
    /* kind 'dom' — รันโค้ด JS ของผู้เรียนกับ "DOM จำลอง" (fake document) ใน Web Worker แยก
       (เหมือนแทร็ก 'js' ทุกประการ มี .terminate() ฆ่าลูปไม่รู้จบได้จริง) ต่างจาก 'js' ตรงที่ต้อง
       เตรียม document ปลอมให้โค้ดเรียก getElementById/querySelector ได้ ดูรายละเอียด+เหตุผลที่
       "ไม่ใช้ iframe จริง" (ลองแล้วพบว่า sandbox iframe บล็อก event loop หน้าเว็บหลักได้จริงถ้า
       โค้ดมีลูปไม่รู้จบ) ที่ dom-runner-worker.js — domSpec คือรายการ element เริ่มต้นแบบ declarative
       (ไม่ใช่ HTML string) ให้ worker สร้าง DOM จำลองจากมัน แล้ว serialize ผลลัพธ์สุดท้ายกลับเป็น
       HTML ธรรมดา (ไม่มีสคริปต์) ให้พรีวิว — ปลอดภัย 100% เพราะพรีวิวไม่ execute อะไรเลย */
    id: 'js-dom', kind: 'dom', label: 'DOM (JS)', labelEn: 'DOM (JS)',
    concept: {
      explain: 'DOM (Document Object Model) คือโครงสร้างของหน้าเว็บที่ JavaScript เข้าถึงและเปลี่ยนแปลงได้แบบ real-time — ใช้ document.getElementById("...") หรือ document.querySelector("...") เพื่อ "หา" องค์ประกอบ (element) บนหน้าเว็บ แล้วเปลี่ยนแปลงมันได้ เช่น .textContent (เปลี่ยนข้อความ), .style.xxx (เปลี่ยนสไตล์), .classList.add/remove (เพิ่ม/ลบ class) — พรีวิวด้านขวาจะอัปเดตทันทีเมื่อกดรัน นี่คือจุดเริ่มต้นของการทำเว็บโต้ตอบได้จริง',
      example: 'document.getElementById("demo").textContent = "เปลี่ยนข้อความแล้ว!";',
      domSpec: [{ tag: 'h1', id: 'demo', text: 'ข้อความเดิม' }]
    },
    exercises: [
      {
        title: 'เปลี่ยนข้อความด้วย textContent',
        instructions: 'เปลี่ยนค่าที่กำหนดให้เป็น "สวัสดี DOM!" แล้วรันดู — หัวข้อในพรีวิวด้านขวาจะเปลี่ยนทันที',
        domSpec: [{ tag: 'h1', id: 'title', text: 'ข้อความเดิม' }],
        starter: 'document.getElementById("title").textContent = "ข้อความเดิม";',
        tests: [{ type: 'dom-text', selector: '#title', includes: 'สวัสดี DOM', label: '#title ต้องมีข้อความ "สวัสดี DOM!"' }]
      },
      {
        title: 'เปลี่ยนสีด้วย style',
        instructions: 'เปลี่ยนค่าสีจาก "black" เป็น "red" แล้วรันดู — ข้อความในพรีวิวควรเปลี่ยนเป็นสีแดง',
        domSpec: [{ tag: 'p', id: 'msg', text: 'ข้อความนี้ควรเปลี่ยนสี' }],
        starter: 'document.getElementById("msg").style.color = "black";',
        tests: [{ type: 'dom-style', selector: '#msg', prop: 'color', includes: 'red', label: '#msg ต้องมีสีแดง (color: red)' }]
      },
      {
        title: 'เพิ่ม class ด้วย classList',
        instructions: 'เปลี่ยน "inactive" เป็น "active" แล้วรันดู — กล่องสี่เหลี่ยมในพรีวิวควรเปลี่ยนเป็นสีน้ำเงิน',
        domSpec: [{ tag: 'div', id: 'box', text: '', style: { width: '80px', height: '80px', background: '#ccc' } }],
        previewCss: '.active{background:#2563EB !important;}',
        starter: 'document.getElementById("box").classList.add("inactive");',
        tests: [{ type: 'dom-class', selector: '#box', class: 'active', label: '#box ต้องมี class "active"' }]
      },
      {
        title: 'จับเหตุการณ์คลิกด้วย addEventListener',
        instructions: 'เติมโค้ดในฟังก์ชัน ให้เปลี่ยน textContent ของ #result เป็น "กดแล้ว!" เมื่อคลิกปุ่ม แล้วรันดู (ระบบจะจำลองการคลิกปุ่มให้อัตโนมัติหลังรันเสร็จ)',
        domSpec: [{ tag: 'button', id: 'btn', text: 'กดฉัน' }, { tag: 'p', id: 'result', text: 'ยังไม่ได้กด' }],
        starter: 'document.getElementById("btn").addEventListener("click", function () {\n  \n});',
        preActions: [{ type: 'click', selector: '#btn' }],
        tests: [{ type: 'dom-text', selector: '#result', includes: 'กดแล้ว', label: 'หลังคลิกปุ่ม #result ต้องมีข้อความ "กดแล้ว"' }]
      }
    ]
  },
  {
    /* kind 'dom' เหมือน js-dom ทุกประการ (ใช้ dom-runner-worker.js ตัวเดียวกัน) — ต่อยอดความรู้
       addEventListener จากแทร็กก่อนหน้า มาใช้กับ input/form โดยเฉพาะ (.value, submit event,
       e.preventDefault()) domSpec รองรับ field "value" สำหรับ input/textarea แล้ว */
    id: 'js-events-forms', kind: 'dom', label: 'Events & Forms (JS)', labelEn: 'Events & Forms (JS)',
    concept: {
      explain: 'ฟอร์ม (form) และช่องกรอกข้อมูล (input) มี event พิเศษให้ใช้ — addEventListener("click", ...) ดักการคลิกปุ่ม, addEventListener("submit", ...) ดักการส่งฟอร์ม (ต้องเรียก e.preventDefault() กันหน้าเว็บโหลดใหม่) — อ่านค่าที่ผู้ใช้พิมพ์ในช่อง input ด้วย .value เช่น document.getElementById("name").value',
      example: 'let input = document.getElementById("nameInput");\nconsole.log(input.value);',
      domSpec: [{ tag: 'input', id: 'nameInput', value: 'สมชาย' }]
    },
    exercises: [
      {
        title: 'อ่านค่าจาก input ด้วย .value',
        instructions: 'เปลี่ยนบรรทัดนี้ให้ดึงค่าจากช่องกรอกด้วย document.getElementById("nameInput").value แทนข้อความคงที่ แล้วรันดู — ควรเห็นคำว่า "สมชาย"',
        domSpec: [{ tag: 'input', id: 'nameInput', value: 'สมชาย' }, { tag: 'p', id: 'output', text: 'ยังไม่แสดงชื่อ' }],
        starter: 'document.getElementById("output").textContent = "ยังไม่แสดงชื่อ";',
        tests: [{ type: 'dom-text', selector: '#output', includes: 'สมชาย', label: '#output ต้องแสดงชื่อจาก input' }]
      },
      {
        title: 'กดปุ่มแล้วอ่านค่าจาก input',
        instructions: 'เติมโค้ดในฟังก์ชัน ให้เปลี่ยน textContent ของ #result เป็นค่าจาก emailInput.value เมื่อกดปุ่ม แล้วรันดู (ระบบจะจำลองการคลิกปุ่มให้อัตโนมัติ)',
        domSpec: [{ tag: 'input', id: 'emailInput', value: 'test@email.com' }, { tag: 'button', id: 'submitBtn', text: 'ส่ง' }, { tag: 'p', id: 'result', text: 'ยังไม่ส่ง' }],
        starter: 'document.getElementById("submitBtn").addEventListener("click", function () {\n  \n});',
        preActions: [{ type: 'click', selector: '#submitBtn' }],
        tests: [{ type: 'dom-text', selector: '#result', includes: 'test@email.com', label: '#result ต้องแสดงอีเมลจาก emailInput' }]
      },
      {
        title: 'ป้องกันการส่งฟอร์มด้วย preventDefault',
        instructions: 'เติมโค้ดในฟังก์ชัน (บรรทัดว่าง) ให้เปลี่ยน textContent ของ #status เป็น "ส่งฟอร์มแล้ว!" แล้วรันดู (ระบบจะจำลองการส่งฟอร์มให้อัตโนมัติ) — e.preventDefault() ใช้กันไม่ให้หน้าเว็บโหลดใหม่ตอนส่งฟอร์มจริง',
        domSpec: [{ tag: 'form', id: 'myForm' }, { tag: 'p', id: 'status', text: 'รอส่งฟอร์ม' }],
        starter: 'document.getElementById("myForm").addEventListener("submit", function (e) {\n  e.preventDefault();\n  \n});',
        preActions: [{ type: 'submit', selector: '#myForm' }],
        tests: [{ type: 'dom-text', selector: '#status', includes: 'ส่งฟอร์มแล้ว', label: '#status ต้องมีข้อความ "ส่งฟอร์มแล้ว!"' }]
      },
      {
        title: 'รวมค่าจาก input หลายช่อง',
        instructions: 'แก้บรรทัดสุดท้ายในฟังก์ชันให้เป็น document.getElementById("fullName").textContent = first + last; (รวมชื่อกับนามสกุล) แล้วรันดู — ควรเห็น "สมชายใจดี"',
        domSpec: [{ tag: 'input', id: 'firstNameInput', value: 'สมชาย' }, { tag: 'input', id: 'lastNameInput', value: 'ใจดี' }, { tag: 'button', id: 'go', text: 'รวมชื่อ' }, { tag: 'p', id: 'fullName', text: '' }],
        starter: 'document.getElementById("go").addEventListener("click", function () {\n  var first = document.getElementById("firstNameInput").value;\n  var last = document.getElementById("lastNameInput").value;\n  document.getElementById("fullName").textContent = first;\n});',
        preActions: [{ type: 'click', selector: '#go' }],
        tests: [{ type: 'dom-text', selector: '#fullName', includes: 'สมชายใจดี', label: '#fullName ต้องเป็น "สมชายใจดี"' }]
      }
    ]
  },
  {
    /* kind 'js' เหมือนแทร็กอื่น (Worker + code-runner-worker.js) แต่แบบฝึกหัดทุกข้อมี settleMs
       (ดูเหตุผลที่หัวไฟล์ code-runner-worker.js) เพราะโค้ดเป็น async — console.log เกิดหลัง await
       ต้องให้ worker รอ "settle" ก่อนตรวจ tests ไม่งั้นจะตรวจเร็วเกินไปจนพลาดผลลัพธ์ที่ยังมาไม่ถึง */
    id: 'js-async', kind: 'js', label: 'Async/Fetch (JS)', labelEn: 'Async/Fetch (JS)',
    concept: {
      explain: 'Promise คือวัตถุที่แทน "ค่าที่จะได้ในอนาคต" (เช่น ผลจากการขอข้อมูลจากเซิร์ฟเวอร์ ซึ่งใช้เวลา ไม่ได้ค่ากลับทันที) — async/await คือไวยากรณ์ที่ทำให้เขียนโค้ดรอ Promise ได้อ่านง่ายเหมือนโค้ดปกติ: ใส่ async หน้าฟังก์ชัน แล้วใช้ await หน้า Promise ที่ต้องการรอผล โค้ดจะ "หยุดรอ" ตรงนั้นจนกว่าจะได้ค่ากลับมา (ระหว่างรอ หน้าเว็บไม่ค้าง ยังทำงานอย่างอื่นได้ปกติ) — fetch() คือฟังก์ชันจริงที่ใช้ขอข้อมูลจากเซิร์ฟเวอร์ผ่านอินเทอร์เน็ต ทำงานแบบเดียวกันนี้เป๊ะ',
      example: 'function delay(ms) {\n  return new Promise(function (resolve) {\n    setTimeout(resolve, ms);\n  });\n}\n\nasync function main() {\n  await delay(100);\n  console.log("รอเสร็จแล้ว");\n}\nmain();'
    },
    exercises: [
      {
        title: 'ใช้ .then() กับ Promise',
        instructions: 'เปลี่ยนข้อความใน console.log เป็น "รอเสร็จแล้ว" แล้วรันดู — ข้อความจะปรากฏหลังรอ 100 มิลลิวินาที (สังเกตว่าโค้ดไม่ค้างรอ แค่ "นัดหมาย" ให้ทำงานทีหลัง)',
        starter: 'function delay(ms) {\n  return new Promise(function (resolve) {\n    setTimeout(resolve, ms);\n  });\n}\ndelay(100).then(function () {\n  console.log("ยังไม่เสร็จ");\n});',
        settleMs: 400,
        tests: [{ type: 'log-includes', expected: 'รอเสร็จแล้ว', label: 'ต้อง console.log("รอเสร็จแล้ว")' }]
      },
      {
        title: 'async/await พื้นฐาน',
        instructions: 'เติมคำว่า await หน้า fetchUser() แล้วรันดู — ถ้าไม่มี await จะได้ user เป็น Promise object เฉยๆ (user.name จะเป็น undefined) ต้องมี await ถึงจะได้ค่าจริงจากใน Promise',
        starter: 'function fetchUser() {\n  return new Promise(function (resolve) {\n    setTimeout(function () {\n      resolve({ name: "สมชาย" });\n    }, 100);\n  });\n}\n\nasync function main() {\n  let user = fetchUser();\n  console.log(user.name);\n}\nmain();',
        settleMs: 400,
        tests: [{ type: 'log-includes', expected: 'สมชาย', label: 'ต้อง console.log(user.name) ออกมาเป็น "สมชาย"' }]
      },
      {
        title: 'รวมหลาย await ตามลำดับ',
        instructions: 'เปลี่ยนบรรทัดสุดท้ายในฟังก์ชันเป็น console.log(a + b); แล้วรันดู — ควรได้ 15 (รอ a แล้วรอ b ตามลำดับ ก่อนจะรวมกัน)',
        starter: 'function getNumber(n) {\n  return new Promise(function (resolve) {\n    setTimeout(function () {\n      resolve(n);\n    }, 50);\n  });\n}\n\nasync function main() {\n  let a = await getNumber(5);\n  let b = await getNumber(10);\n  console.log(a);\n}\nmain();',
        settleMs: 400,
        tests: [{ type: 'log-includes', expected: '15', label: 'ต้อง console.log(a + b) ออกมาเป็น 15' }]
      },
      {
        title: 'จัดการข้อผิดพลาดด้วย try/catch',
        instructions: 'เติม console.log("จับข้อผิดพลาดได้: " + err); ในบล็อก catch (บรรทัดว่าง) แล้วรันดู — เพราะ riskyTask() reject (ล้มเหลว) เสมอ โค้ดควรกระโดดไปที่ catch',
        starter: 'function riskyTask() {\n  return new Promise(function (resolve, reject) {\n    setTimeout(function () {\n      reject("เกิดข้อผิดพลาด!");\n    }, 50);\n  });\n}\n\nasync function main() {\n  try {\n    await riskyTask();\n    console.log("สำเร็จ");\n  } catch (err) {\n    \n  }\n}\nmain();',
        settleMs: 400,
        tests: [{ type: 'log-includes', expected: 'จับข้อผิดพลาดได้: เกิดข้อผิดพลาด!', label: 'ต้อง console.log("จับข้อผิดพลาดได้: เกิดข้อผิดพลาด!")' }]
      }
    ]
  },
  {
    /* kind 'js' เหมือนแทร็กอื่น แต่ code-runner-worker.js เตรียม localStorage ปลอมไว้ให้เป็น global
       (Worker จริงไม่มี localStorage เลย เป็น Window-only API — ยืนยันด้วยการทดสอบจริงว่า
       typeof localStorage เป็น undefined ใน Worker) เก็บข้อมูลแค่ในตัวแปรของ Worker เอง ไม่แตะ
       localStorage จริงของหน้าเว็บหลักเลย ปลอดภัย 100% — ดูรายละเอียดที่หัวไฟล์ code-runner-worker.js */
    id: 'js-localstorage', kind: 'js', label: 'localStorage (JS)', labelEn: 'localStorage (JS)',
    concept: {
      explain: 'localStorage เก็บข้อมูลไว้ในเบราว์เซอร์ของผู้ใช้ ข้อมูลจะยังอยู่ต่อแม้ปิดแท็บ/ปิดเบราว์เซอร์แล้วเปิดใหม่ (ต่างจากตัวแปรธรรมดาที่หายไปทันทีที่ปิดหน้าเว็บ) — localStorage.setItem("ชื่อคีย์", "ค่า") ใช้บันทึก, localStorage.getItem("ชื่อคีย์") ใช้ดึงค่ากลับ (เก็บได้แค่ string เท่านั้น ถ้าอยากเก็บ object/array ต้องแปลงด้วย JSON.stringify ก่อน แล้วแปลงกลับด้วย JSON.parse ตอนอ่าน) — localStorage.removeItem("ชื่อคีย์") ใช้ลบ',
      example: 'localStorage.setItem("username", "สมชาย");\nconsole.log(localStorage.getItem("username"));'
    },
    exercises: [
      {
        title: 'บันทึกและดึงค่าด้วย setItem/getItem',
        instructions: 'เปลี่ยน "nickname" ในบรรทัด getItem ให้เป็น "username" แล้วรันดู — ควรเห็นคำว่า "สมชาย"',
        starter: 'localStorage.setItem("username", "สมชาย");\nconsole.log(localStorage.getItem("nickname"));',
        tests: [{ type: 'log-includes', expected: 'สมชาย', label: 'ต้อง console.log("สมชาย")' }]
      },
      {
        title: 'localStorage เก็บได้แค่ string',
        instructions: 'รันโค้ดนี้ดูก่อน สังเกตว่า typeof ออกมาเป็น "string" ทั้งที่เซฟเป็นตัวเลข (100) เพราะ localStorage เก็บได้แค่ string เสมอ — ลองแก้บรรทัดสุดท้ายเป็น console.log(Number(saved) + 1); แล้วรันดู ควรได้ 101',
        starter: 'localStorage.setItem("score", 100);\nlet saved = localStorage.getItem("score");\nconsole.log(typeof saved);',
        tests: [{ type: 'log-includes', expected: '101', label: 'ต้อง console.log(Number(saved) + 1) ออกมาเป็น 101' }]
      },
      {
        title: 'เก็บ object ด้วย JSON.stringify/parse',
        instructions: 'เปลี่ยนบรรทัดสุดท้ายเป็น let loaded = JSON.parse(raw); console.log(loaded.name); แล้วรันดู — ควรเห็น "สมหญิง" (ต้องแปลงกลับด้วย JSON.parse ก่อนถึงจะอ่านค่า .name ได้ตรงๆ)',
        starter: 'let user = { name: "สมหญิง", age: 30 };\nlocalStorage.setItem("user", JSON.stringify(user));\nlet raw = localStorage.getItem("user");\nconsole.log(raw);',
        tests: [{ type: 'log-includes', expected: 'สมหญิง', label: 'ต้อง console.log(loaded.name) ออกมาเป็น "สมหญิง"' }]
      },
      {
        title: 'ลบข้อมูลด้วย removeItem',
        instructions: 'เพิ่ม localStorage.removeItem("temp"); ก่อนบรรทัด console.log แล้วรันดู — ควรได้ null เพราะข้อมูลถูกลบไปแล้ว',
        starter: 'localStorage.setItem("temp", "ข้อมูลชั่วคราว");\nconsole.log(localStorage.getItem("temp"));',
        tests: [{ type: 'log-includes', expected: 'null', label: 'console.log ต้องออกมาเป็น null หลังลบ' }]
      }
    ]
  },
  {
    /* ══ Track C: โปรเจกต์จบคอร์ส (capstone) — เอาความรู้ทุกแทร็กก่อนหน้ามารวมกันในโปรเจกต์จริง
       โปรเจกต์ที่ 1: Landing Page (kind 'html' เหมือนแทร็ก HTML/CSS/Flexbox/Grid ทั่วไป) */
    id: 'project-landing-page', kind: 'html', label: 'โปรเจกต์: Landing Page', labelEn: 'Project: Landing Page',
    concept: {
      explain: 'โปรเจกต์แรก: สร้างหน้า Landing Page ง่ายๆ ที่มีโครงสร้างเหมือนเว็บจริง — ส่วนหัว (header) มีชื่อแบรนด์, ส่วน hero มีข้อความโปรโมทกับปุ่มกดหลัก (CTA), การ์ดฟีเจอร์ด้วย Flexbox, และส่วนท้าย (footer) มีข้อมูลติดต่อ — นำความรู้ HTML+CSS+Flexbox ที่เรียนมาทั้งหมดมารวมกันในหน้าเดียว',
      example: '<header style="background:#1F2430;color:#fff;padding:16px;">MyBrand</header>\n<section style="text-align:center;padding:40px;">\n  <h1>สร้างเว็บของคุณวันนี้</h1>\n  <button style="background:#2563EB;color:#fff;padding:12px 24px;border:none;border-radius:8px;">เริ่มเลย</button>\n</section>'
    },
    exercises: [
      {
        title: 'ส่วนหัว (Header)',
        instructions: 'ใส่ชื่อแบรนด์ "MyBrand" ไว้ในกล่อง div ว่างๆ ในส่วนหัว แล้วรันดู',
        starter: '<header style="display: flex; justify-content: space-between; padding: 16px; background: #1F2430; color: #fff;">\n  <div style="font-weight: 700;"></div>\n</header>',
        tests: [{ type: 'html-text', selector: 'header div', includes: 'MyBrand', label: 'ส่วนหัวต้องมีคำว่า "MyBrand"' }]
      },
      {
        title: 'ส่วน Hero + ปุ่ม CTA',
        instructions: 'เพิ่ม style ให้ปุ่ม (background: #2563EB; color: #fff; padding: 12px 24px; border: none; border-radius: 8px;) แล้วรันดู',
        starter: '<section style="text-align: center; padding: 60px 20px;">\n  <h1>สร้างเว็บของคุณวันนี้</h1>\n  <p>เรียนเขียนโค้ดง่ายๆ ได้ที่นี่</p>\n  <button style="">เริ่มเลย</button>\n</section>',
        tests: [{ type: 'html-attr', selector: 'button', attr: 'style', includes: 'background', label: 'ปุ่มต้องมี background ใน style' }]
      },
      {
        title: 'การ์ดฟีเจอร์ด้วย Flexbox',
        instructions: 'เติมข้อความ "ปลอดภัย" ในกล่อง id="card2" ที่ยังว่างอยู่ แล้วรันดู',
        starter: '<div style="display: flex; gap: 16px; padding: 20px;">\n  <div style="flex: 1; background: #E8EFFE; padding: 16px; border-radius: 8px;">เร็ว</div>\n  <div id="card2" style="flex: 1; background: #E8EFFE; padding: 16px; border-radius: 8px;"></div>\n</div>',
        tests: [{ type: 'html-nonempty', selector: '#card2', label: '#card2 ต้องมีข้อความ' }]
      },
      {
        title: 'ส่วนท้าย (Footer)',
        instructions: 'ใส่ข้อความ "ติดต่อเรา: contact@mybrand.com" ในแท็ก p แล้วรันดู',
        starter: '<footer style="text-align: center; padding: 20px; color: #727C93;">\n  <p></p>\n</footer>',
        tests: [{ type: 'html-text', selector: 'footer p', includes: 'contact@mybrand.com', label: 'footer ต้องมีอีเมลติดต่อ' }]
      }
    ]
  },
  {
    /* โปรเจกต์ที่ 2: To-Do List App (kind 'dom' — ต้องมี createElement/appendChild/remove ของจริง
       ดูส่วนขยายที่ dom-runner-worker.js) */
    id: 'project-todo-list', kind: 'dom', label: 'โปรเจกต์: To-Do List', labelEn: 'Project: To-Do List',
    concept: {
      explain: 'โปรเจกต์ที่ 2: To-Do List App — แอปพื้นฐานที่รวมความรู้ DOM+Events เข้าด้วยกัน: เพิ่มรายการใหม่ด้วย document.createElement() + appendChild(), แสดงผลในลิสต์, ทำเครื่องหมายว่าเสร็จแล้วด้วย classList, และลบรายการด้วย .remove()',
      example: 'var li = document.createElement("li");\nli.textContent = "งานใหม่";\ndocument.getElementById("list").appendChild(li);',
      domSpec: [{ tag: 'ul', id: 'demoList', children: [{ tag: 'li', text: 'ตัวอย่างรายการ' }] }]
    },
    exercises: [
      {
        title: 'เพิ่มรายการใหม่ด้วย createElement',
        instructions: 'เติมโค้ดในฟังก์ชัน ให้สร้าง <li> ใหม่ด้วย document.createElement("li") ใส่ข้อความจาก taskInput.value แล้วเพิ่มเข้า #taskList ด้วย .appendChild() แล้วรันดู (ระบบจะกดปุ่มเพิ่มให้อัตโนมัติ)',
        domSpec: [{ tag: 'input', id: 'taskInput', value: 'ซื้อของ' }, { tag: 'button', id: 'addBtn', text: 'เพิ่ม' }, { tag: 'ul', id: 'taskList' }],
        starter: 'document.getElementById("addBtn").addEventListener("click", function () {\n  \n});',
        preActions: [{ type: 'click', selector: '#addBtn' }],
        tests: [
          { type: 'dom-count', selector: 'li', count: 1, label: '#taskList ต้องมี <li> 1 อันหลังกดเพิ่ม' },
          { type: 'dom-text', selector: 'li', includes: 'ซื้อของ', label: '<li> ต้องมีข้อความ "ซื้อของ"' }
        ]
      },
      {
        title: 'เพิ่มหลายรายการ (ดึงค่าจริงจาก input)',
        instructions: 'แก้ li.textContent = "งานใหม่"; ให้ดึงค่าจริงจาก document.getElementById("taskInput").value แทน แล้วรันดู — ควรได้ทั้งหมด 2 รายการ ("ซื้อของ" เดิม + "ทำการบ้าน" จาก input)',
        domSpec: [{ tag: 'input', id: 'taskInput', value: 'ทำการบ้าน' }, { tag: 'button', id: 'addBtn', text: 'เพิ่ม' }, { tag: 'ul', id: 'taskList', children: [{ tag: 'li', text: 'ซื้อของ' }] }],
        starter: 'document.getElementById("addBtn").addEventListener("click", function () {\n  var li = document.createElement("li");\n  li.textContent = "งานใหม่";\n  document.getElementById("taskList").appendChild(li);\n});',
        preActions: [{ type: 'click', selector: '#addBtn' }],
        tests: [{ type: 'dom-count', selector: 'li', count: 2, label: 'ต้องมี <li> ทั้งหมด 2 อัน (เดิม 1 + เพิ่มใหม่ 1)' }]
      },
      {
        title: 'ทำเครื่องหมายว่าเสร็จแล้ว (classList)',
        instructions: 'เติมโค้ดในฟังก์ชัน ให้เพิ่ม class "done" ให้กับ #task1 (ใช้ classList.add) เมื่อกดปุ่ม แล้วรันดู',
        domSpec: [{ tag: 'ul', id: 'taskList', children: [{ tag: 'li', id: 'task1', text: 'ซื้อของ' }] }, { tag: 'button', id: 'doneBtn', text: 'ทำเสร็จแล้ว' }],
        previewCss: '.done{text-decoration:line-through;color:#999;}',
        starter: 'document.getElementById("doneBtn").addEventListener("click", function () {\n  \n});',
        preActions: [{ type: 'click', selector: '#doneBtn' }],
        tests: [{ type: 'dom-class', selector: '#task1', class: 'done', label: '#task1 ต้องมี class "done" หลังกดปุ่ม' }]
      },
      {
        title: 'ลบรายการด้วย remove()',
        instructions: 'เติมโค้ดในฟังก์ชัน ให้ลบ #task1 ออกจากหน้าเว็บด้วย document.getElementById("task1").remove(); แล้วรันดู',
        domSpec: [{ tag: 'ul', id: 'taskList', children: [{ tag: 'li', id: 'task1', text: 'ลบฉันด้วย' }] }, { tag: 'button', id: 'delBtn', text: 'ลบ' }],
        starter: 'document.getElementById("delBtn").addEventListener("click", function () {\n  \n});',
        preActions: [{ type: 'click', selector: '#delBtn' }],
        tests: [{ type: 'dom-count', selector: 'li', count: 0, label: 'ต้องไม่เหลือ <li> เลยหลังลบ' }]
      }
    ]
  },
  {
    /* โปรเจกต์ที่ 3: ฟอร์มติดต่อพร้อม validation (kind 'dom') */
    id: 'project-contact-form', kind: 'dom', label: 'โปรเจกต์: ฟอร์มติดต่อ', labelEn: 'Project: Contact Form',
    concept: {
      explain: 'โปรเจกต์ที่ 3: ฟอร์มติดต่อพร้อม validation — ตรวจสอบว่าผู้ใช้กรอกครบไหม (required), ตรวจรูปแบบอีเมลง่ายๆ ด้วย .includes("@"), และแสดงข้อความแจ้งเตือน/สำเร็จ รวมความรู้ Events & Forms เข้ากับตรรกะเงื่อนไข',
      example: 'if (email === "") {\n  errorMsg.textContent = "กรุณากรอกอีเมล";\n} else if (!email.includes("@")) {\n  errorMsg.textContent = "รูปแบบไม่ถูกต้อง";\n} else {\n  errorMsg.textContent = "สำเร็จ!";\n}',
      domSpec: [{ tag: 'input', id: 'demoInput' }, { tag: 'p', id: 'demoMsg' }]
    },
    exercises: [
      {
        title: 'ตรวจสอบว่ากรอกครบหรือไม่',
        instructions: 'เติม document.getElementById("errorMsg").textContent = "กรุณากรอกอีเมล"; ในเงื่อนไข if (บรรทัดว่าง) แล้วรันดู (ระบบจะกดปุ่มส่งให้อัตโนมัติ — ช่องอีเมลว่างเปล่าอยู่)',
        domSpec: [{ tag: 'input', id: 'emailInput', value: '' }, { tag: 'button', id: 'submitBtn', text: 'ส่ง' }, { tag: 'p', id: 'errorMsg' }],
        starter: 'document.getElementById("submitBtn").addEventListener("click", function () {\n  var email = document.getElementById("emailInput").value;\n  if (email === "") {\n    \n  }\n});',
        preActions: [{ type: 'click', selector: '#submitBtn' }],
        tests: [{ type: 'dom-text', selector: '#errorMsg', includes: 'กรุณากรอกอีเมล', label: '#errorMsg ต้องแสดงข้อความเตือน' }]
      },
      {
        title: 'ตรวจสอบรูปแบบอีเมลด้วย includes',
        instructions: 'เติม document.getElementById("errorMsg").textContent = "รูปแบบอีเมลไม่ถูกต้อง"; ในเงื่อนไข (บรรทัดว่าง) แล้วรันดู (ช่องอีเมลมีค่า "notanemail" ที่ไม่มี @ อยู่)',
        domSpec: [{ tag: 'input', id: 'emailInput', value: 'notanemail' }, { tag: 'button', id: 'submitBtn', text: 'ส่ง' }, { tag: 'p', id: 'errorMsg' }],
        starter: 'document.getElementById("submitBtn").addEventListener("click", function () {\n  var email = document.getElementById("emailInput").value;\n  if (!email.includes("@")) {\n    \n  }\n});',
        preActions: [{ type: 'click', selector: '#submitBtn' }],
        tests: [{ type: 'dom-text', selector: '#errorMsg', includes: 'รูปแบบอีเมลไม่ถูกต้อง', label: '#errorMsg ต้องแสดงข้อความแจ้งรูปแบบผิด' }]
      },
      {
        title: 'แสดงข้อความสำเร็จเมื่อกรอกถูกต้อง',
        instructions: 'เติม document.getElementById("errorMsg").textContent = "ส่งสำเร็จ!"; ในส่วน else (บรรทัดว่าง) แล้วรันดู — เพราะอีเมลที่กรอกถูกต้องแล้ว',
        domSpec: [{ tag: 'input', id: 'emailInput', value: 'test@email.com' }, { tag: 'button', id: 'submitBtn', text: 'ส่ง' }, { tag: 'p', id: 'errorMsg' }],
        starter: 'document.getElementById("submitBtn").addEventListener("click", function () {\n  var email = document.getElementById("emailInput").value;\n  if (email === "" || !email.includes("@")) {\n    document.getElementById("errorMsg").textContent = "กรอกอีเมลให้ถูกต้อง";\n  } else {\n    \n  }\n});',
        preActions: [{ type: 'click', selector: '#submitBtn' }],
        tests: [{ type: 'dom-text', selector: '#errorMsg', includes: 'ส่งสำเร็จ', label: '#errorMsg ต้องแสดง "ส่งสำเร็จ!"' }]
      },
      {
        title: 'รวม validation หลายเงื่อนไข',
        instructions: 'เติม document.getElementById("errorMsg2").textContent = "ส่งสำเร็จ!"; ในส่วน else สุดท้าย (บรรทัดว่าง) แล้วรันดู — ทั้งชื่อและอีเมลกรอกถูกต้องแล้ว',
        domSpec: [{ tag: 'input', id: 'nameInput', value: 'สมชาย' }, { tag: 'input', id: 'emailInput2', value: 'a@b.com' }, { tag: 'button', id: 'submitBtn2', text: 'ส่ง' }, { tag: 'p', id: 'errorMsg2' }],
        starter: 'document.getElementById("submitBtn2").addEventListener("click", function () {\n  var name = document.getElementById("nameInput").value;\n  var email = document.getElementById("emailInput2").value;\n  if (name === "") {\n    document.getElementById("errorMsg2").textContent = "กรุณากรอกชื่อ";\n  } else if (!email.includes("@")) {\n    document.getElementById("errorMsg2").textContent = "อีเมลไม่ถูกต้อง";\n  } else {\n    \n  }\n});',
        preActions: [{ type: 'click', selector: '#submitBtn2' }],
        tests: [{ type: 'dom-text', selector: '#errorMsg2', includes: 'ส่งสำเร็จ', label: '#errorMsg2 ต้องแสดง "ส่งสำเร็จ!"' }]
      }
    ]
  },
  {
    /* โปรเจกต์ที่ 4: แอปดึงข้อมูลจาก API มาแสดง (kind 'js' — รวม async/await + array/object)
       ใช้ mock function จำลอง API ด้วย setTimeout-based Promise (ไม่พึ่ง fetch จริง เหตุผลเดียวกับ
       แทร็ก Async/Fetch: ต้องทำงานออฟไลน์ได้ ไม่มี backend จริงให้เรียก) */
    id: 'project-api-fetch', kind: 'js', label: 'โปรเจกต์: แอปดึงข้อมูล API', labelEn: 'Project: API Fetch App',
    concept: {
      explain: 'โปรเจกต์สุดท้าย: จำลองการดึงข้อมูลจาก API (เหมือนเว็บจริงที่ดึงข้อมูลสินค้า/โพสต์ ฯลฯ) แล้วแสดงผลออกมา — รวมความรู้ทั้งหมดที่เรียนมา: async/await, อาร์เรย์, อ็อบเจกต์, ลูป เข้าด้วยกันในโปรเจกต์เดียว',
      example: 'async function main() {\n  let posts = await fetchPosts();\n  for (let i = 0; i < posts.length; i++) {\n    console.log(posts[i].title);\n  }\n}\nmain();'
    },
    exercises: [
      {
        title: 'ดึงข้อมูลด้วย async/await แล้ววนลูปแสดงผล',
        instructions: 'เติม for loop ในฟังก์ชัน main (บรรทัดว่าง) ให้วน console.log(posts[i].title); ทุกโพสต์ แล้วรันดู — ควรเห็นทั้ง "โพสต์แรก" และ "โพสต์ที่สอง"',
        starter: 'function fetchPosts() {\n  return new Promise(function (resolve) {\n    setTimeout(function () {\n      resolve([\n        { title: "โพสต์แรก" },\n        { title: "โพสต์ที่สอง" }\n      ]);\n    }, 100);\n  });\n}\n\nasync function main() {\n  let posts = await fetchPosts();\n  \n}\nmain();',
        settleMs: 400,
        tests: [
          { type: 'log-includes', expected: 'โพสต์แรก', label: 'ต้องแสดง "โพสต์แรก"' },
          { type: 'log-includes', expected: 'โพสต์ที่สอง', label: 'ต้องแสดง "โพสต์ที่สอง"' }
        ]
      },
      {
        title: 'กรองข้อมูลด้วย filter',
        instructions: 'เปลี่ยน let activeUsers = users; เป็น let activeUsers = users.filter(function (u) { return u.active; }); แล้วรันดู — ควรได้ 2 (เฉพาะคนที่ active: true)',
        starter: 'function fetchUsers() {\n  return new Promise(function (resolve) {\n    setTimeout(function () {\n      resolve([\n        { name: "สมชาย", active: true },\n        { name: "สมหญิง", active: false },\n        { name: "สมศักดิ์", active: true }\n      ]);\n    }, 100);\n  });\n}\n\nasync function main() {\n  let users = await fetchUsers();\n  let activeUsers = users;\n  console.log(activeUsers.length);\n}\nmain();',
        settleMs: 400,
        tests: [{ type: 'log-includes', expected: '2', label: 'ต้อง console.log(activeUsers.length) ออกมาเป็น 2' }]
      },
      {
        title: 'จัดการข้อผิดพลาดตอนดึงข้อมูลล้มเหลว',
        instructions: 'เติม console.log("โหลดข้อมูลล้มเหลว: " + err); ในบล็อก catch (บรรทัดว่าง) แล้วรันดู',
        starter: 'function fetchData() {\n  return new Promise(function (resolve, reject) {\n    setTimeout(function () {\n      reject("เซิร์ฟเวอร์ไม่ตอบสนอง");\n    }, 100);\n  });\n}\n\nasync function main() {\n  try {\n    let data = await fetchData();\n    console.log(data);\n  } catch (err) {\n    \n  }\n}\nmain();',
        settleMs: 400,
        tests: [{ type: 'log-includes', expected: 'โหลดข้อมูลล้มเหลว: เซิร์ฟเวอร์ไม่ตอบสนอง', label: 'ต้อง console.log ข้อความ error ที่ถูกต้อง' }]
      },
      {
        title: 'ดึงหลาย endpoint พร้อมกันด้วย Promise.all',
        instructions: 'เปลี่ยนบรรทัดสุดท้ายในฟังก์ชันเป็น console.log(results[0] + results[1]); แล้วรันดู — ควรได้ 15 (Promise.all รอทุกตัวพร้อมกัน เร็วกว่าการ await ทีละตัว)',
        starter: 'function fetchA() {\n  return new Promise(function (resolve) {\n    setTimeout(function () { resolve(5); }, 50);\n  });\n}\nfunction fetchB() {\n  return new Promise(function (resolve) {\n    setTimeout(function () { resolve(10); }, 50);\n  });\n}\n\nasync function main() {\n  let results = await Promise.all([fetchA(), fetchB()]);\n  console.log(results[0]);\n}\nmain();',
        settleMs: 400,
        tests: [{ type: 'log-includes', expected: '15', label: 'ต้อง console.log(results[0] + results[1]) ออกมาเป็น 15' }]
      }
    ]
  },
  {
    /* ══ Track D: เนื้อหาสายอาชีพ (ไม่มีโค้ดให้เขียน) — kind 'reading' ต่างจากทุก kind ก่อนหน้า
       ตรงที่ไม่มี code editor/test เลย มีแค่เนื้อหาให้อ่าน + ปุ่ม "ทำเครื่องหมายว่าอ่านแล้ว"
       (เรียก handlePassFail(true) ตรงๆ) เพื่อปลดล็อกหัวข้อถัดไป — ดู UI wiring ส่วน
       runBtnLabel()/selectItem()/runBtn click handler สำหรับ branch ของ kind นี้ */
    id: 'career-path', kind: 'reading', label: 'สายอาชีพนักพัฒนา', labelEn: 'Career Path',
    concept: {
      explain: 'เขียนโค้ดเป็นแล้ว ต่อไปคือเอาไปใช้หารายได้จริง! หมวดนี้ไม่มีโค้ดให้เขียน แต่มีความรู้จริงที่ช่วยให้คุณก้าวจาก "เขียนโค้ดได้" ไปเป็น "หารายได้จากการเขียนโค้ด" — อ่านแต่ละหัวข้อแล้วกดทำเครื่องหมายว่าอ่านแล้วเพื่อปลดล็อกหัวข้อถัดไป'
    },
    exercises: [
      {
        title: 'สร้างพอร์ตโฟลิโอ (Portfolio)',
        content: 'พอร์ตโฟลิโอคือสิ่งแรกที่ลูกค้า/บริษัทจะดูก่อนตัดสินใจจ้างคุณ — ควรมีอย่างน้อย 3-5 โปรเจกต์ที่ทำเสร็จสมบูรณ์ (ใช้โปรเจกต์จากแทร็ก "โปรเจกต์จบคอร์ส" ในเว็บนี้ได้เลย เช่น Landing Page, To-Do List, ฟอร์มติดต่อ) แต่ละโปรเจกต์ควรมี:\n\n- ลิงก์ไปดูเว็บที่ deploy ไว้จริง (ไม่ใช่แค่โค้ด)\n- ลิงก์ไปดูซอร์สโค้ดบน GitHub\n- คำอธิบายสั้นๆ ว่าโปรเจกต์นี้ทำอะไร ใช้เทคโนโลยีอะไรบ้าง\n\nเว็บไซต์พอร์ตโฟลิโอที่ดีไม่จำเป็นต้องซับซ้อน — เพจเดียวที่มีลิงก์ไปโปรเจกต์ทั้งหมดก็เพียงพอสำหรับเริ่มต้น'
      },
      {
        title: 'หางานผ่านแพลตฟอร์ม Freelance',
        content: 'แพลตฟอร์มยอดนิยมสำหรับหางานฟรีแลนซ์สายเขียนโค้ด:\n\n- Fastwork.co — แพลตฟอร์มไทย เหมาะสำหรับเริ่มต้น มีลูกค้าไทยเยอะ\n- Upwork.com / Fiverr.com — แพลตฟอร์มระดับโลก งานเยอะกว่าแต่แข่งขันสูงกว่า\n\nเทคนิคเริ่มต้น:\n1. เริ่มจากงานราคาไม่แพงเพื่อสร้างรีวิว/เรตติ้งก่อน\n2. เขียนโปรไฟล์ให้ชัดเจนว่าทำอะไรได้บ้าง แนบพอร์ตโฟลิโอ\n3. ตอบงานที่ตรงกับทักษะจริงๆ ไม่รับงานเกินความสามารถ\n4. ส่งงานตรงเวลาเสมอ — ความน่าเชื่อถือสำคัญกว่าความเร็ว'
      },
      {
        title: 'Deploy เว็บของคุณด้วย GitHub Pages',
        content: 'GitHub Pages คือบริการฟรีที่ให้คุณเอาเว็บ HTML/CSS/JS ธรรมดา (ไม่ต้องมี backend) ขึ้นออนไลน์ได้จริง — เว็บ Tanot ที่คุณกำลังใช้อยู่นี้ก็ deploy ด้วยวิธีเดียวกันนี้!\n\nขั้นตอนคร่าวๆ:\n1. สร้าง repository บน GitHub แล้วอัปโหลดไฟล์เว็บของคุณ (index.html เป็นต้น)\n2. ไปที่ Settings → Pages ของ repository\n3. เลือก branch ที่จะ deploy (มักเป็น main) แล้วกด Save\n4. รอสักครู่ จะได้ลิงก์แบบ https://ชื่อผู้ใช้.github.io/ชื่อ-repo/ ที่เปิดดูได้จริงจากทุกที่\n\nข้อดี: ฟรี 100%, เชื่อมกับ GitHub ที่มีอยู่แล้ว, เหมาะมากสำหรับใส่ลิงก์ในพอร์ตโฟลิโอ'
      },
      {
        title: 'ก้าวต่อไป: เส้นทางสายอาชีพนักพัฒนา',
        content: 'หลังพื้นฐานแน่นแล้ว เส้นทางที่ไปต่อได้มีหลายสาย:\n\n- Front-end Developer — เชี่ยวชาญ React/Vue เพิ่มเติมจาก HTML/CSS/JS ที่มีอยู่แล้ว\n- Back-end Developer — เรียนภาษาฝั่งเซิร์ฟเวอร์ (Node.js ใช้ JS ตัวเดียวกับที่เรียนมาได้เลย) + ฐานข้อมูล\n- Full-stack Developer — ทำได้ทั้งสองฝั่ง เป็นที่ต้องการสูงในตลาด\n\nคำแนะนำ: อย่ารีบกระโดดไปเรียนทุกอย่างพร้อมกัน — ทำโปรเจกต์จริงต่อเนื่อง สร้างพอร์ตโฟลิโอที่แข็งแรง แล้วค่อยๆ ขยายทักษะตามงานที่อยากทำ ทักษะเขียนโค้ดพื้นฐานที่เรียนจบในคอร์สนี้คือรากฐานที่ใช้ได้กับทุกสายที่กล่าวมา'
      }
    ]
  }
];

/* ══════════════════════════════════════════════════════════════════
   แทร็ก Rust (kind 'rust') — รันจริงผ่าน Rust Playground (play.rust-lang.org) ดู runRustCode()
   โค้ดผู้เรียนเป็นโปรแกรมเต็ม (ต้องมี fn main) ตรวจจาก stdout ด้วย test 3 แบบ:
     'log-includes' stdout ต้องมีข้อความนี้ · 'log-equals' stdout (trim แล้ว) ต้องตรงทั้งก้อน
     'code-matches' ซอร์สโค้ดต้องตรง regex (pattern/flags) ไว้บังคับให้ใช้แนวคิดที่กำลังเรียนจริง
   ทุกแบบฝึกหัดออกแบบให้ starter "ยังไม่ผ่าน" และแก้เล็กน้อยก็ผ่าน เหมือนแทร็ก JS เดิม
   ══════════════════════════════════════════════════════════════════ */
function rs(lines) { return lines.join('\n'); }

var RUST_TRACKS = [
  {
    id: 'rust-variables', kind: 'rust', label: 'ตัวแปร (Rust)', labelEn: 'Variables (Rust)',
    concept: {
      explain: 'โปรแกรม Rust เริ่มทำงานที่ฟังก์ชัน fn main() ตัวแปรสร้างด้วย let และ "เปลี่ยนค่าไม่ได้" เป็นค่าเริ่มต้น (immutable) — ถ้าจะเปลี่ยนค่าทีหลังต้องเขียน let mut — println!(\"{}\", x) พิมพ์ค่าออกมา โดย {} คือช่องที่ค่าจะถูกแทนเข้าไป (ชื่อลงท้าย ! แปลว่าเป็น macro ไม่ใช่ฟังก์ชันธรรมดา) — const ใช้กับค่าคงที่และต้องระบุชนิด เช่น const PI: f64 = 3.14;',
      example: rs(['fn main() {', '    let name = "สมชาย";', '    let mut age = 25;', '    age = 26;', '    println!("{} อายุ {}", name, age);', '}'])
    },
    exercises: [
      {
        title: 'เปลี่ยนค่าตัวแปร',
        instructions: 'เปลี่ยนค่า score ให้เป็น 10 แล้วกด "รัน" — ผลลัพธ์ควรเป็น 10',
        hints: ['ตัวแปร score ตอนนี้เก็บค่าอะไรอยู่? ดูที่บรรทัดที่ขึ้นต้นด้วย let', 'ค่าที่ต้องเปลี่ยนคือตัวเลขหลังเครื่องหมาย =', 'เปลี่ยน let score = 0; ให้เป็น let score = 10;'],
        starter: rs(['fn main() {', '    let score = 0;', '    println!("{}", score);', '}']),
        tests: [{ type: 'log-equals', expected: '10', label: 'println! ต้องพิมพ์ 10' }]
      },
      {
        title: 'ตัวแปรที่เปลี่ยนค่าได้ (mut)',
        instructions: 'โค้ดนี้คอมไพล์ไม่ผ่านเพราะ count เปลี่ยนค่าไม่ได้ — เติม mut ต่อจาก let แล้วรัน ผลลัพธ์ควรเป็น 3',
        hints: ['ลองกดรันก่อน แล้วอ่านข้อความ error บรรทัดแรก มันพูดถึง count ว่าอย่างไร?', 'ตัวแปรใน Rust เปลี่ยนค่าไม่ได้เป็นค่าเริ่มต้น ต้องมีคำพิเศษ (mut) บอกว่าเปลี่ยนค่าได้', 'เขียนเป็น let mut count = 1;'],
        starter: rs(['fn main() {', '    let count = 1;', '    count = count + 2;', '    println!("{}", count);', '}']),
        tests: [
          { type: 'code-matches', pattern: 'let\\s+mut\\s+count', label: 'ต้องประกาศเป็น let mut count' },
          { type: 'log-equals', expected: '3', label: 'println! ต้องพิมพ์ 3' }
        ]
      },
      {
        title: 'Shadowing',
        instructions: 'Rust ให้ประกาศ let ชื่อเดิมซ้ำได้ (shadowing) เพื่อสร้างตัวแปรใหม่ที่ใช้ชื่อเดิม — เพิ่มบรรทัด let x = x + 1; ก่อน println! แล้วรัน ผลลัพธ์ควรเป็น 11',
        hints: ['Shadowing คือการประกาศ let ชื่อเดิมซ้ำเพื่อสร้างตัวแปรใหม่ที่ใช้ชื่อเดิม', 'บรรทัดว่างตรงกลางคือที่ให้เติมโค้ด ตอนนี้ x มีค่า 10 แล้ว (5 คูณ 2)', 'เติม let x = x + 1; แล้วผลลัพธ์จะเป็น 11'],
        starter: rs(['fn main() {', '    let x = 5;', '    let x = x * 2;', '    ', '    println!("{}", x);', '}']),
        tests: [{ type: 'log-equals', expected: '11', label: 'println! ต้องพิมพ์ 11' }]
      },
      {
        title: 'ค่าคงที่ const',
        instructions: 'เปลี่ยน println! ให้พิมพ์ PI * 2.0 แทน — ผลลัพธ์ควรเป็น 6.28',
        hints: ['PI เป็นค่าคงที่ที่เอาไปคำนวณต่อได้เหมือนตัวเลขทั่วไป', 'PI เป็นเลขทศนิยม (f64) ต้องคูณกับเลขทศนิยมด้วย เขียน 2.0 ไม่ใช่ 2', 'เปลี่ยนเป็น println!("{}", PI * 2.0);'],
        starter: rs(['fn main() {', '    const PI: f64 = 3.14;', '    println!("{}", PI);', '}']),
        tests: [{ type: 'log-equals', expected: '6.28', label: 'println! ต้องพิมพ์ 6.28' }]
      }
    ]
  },
  {
    id: 'rust-conditionals', kind: 'rust', label: 'เงื่อนไข (Rust)', labelEn: 'Conditionals (Rust)',
    concept: {
      explain: 'if/else ใน Rust ไม่ต้องใส่วงเล็บรอบเงื่อนไข แต่เงื่อนไขต้องเป็น bool เท่านั้น (ต่างจาก JS ที่เอาตัวเลขมาเป็นเงื่อนไขได้) — เทียบเท่ากันใช้ == (เครื่องหมายเท่ากับ 2 ตัว) — ส่วน match ใช้เทียบค่ากับหลายแบบ (แขน) และต้องครอบคลุมทุกกรณี โดยใช้ _ เป็นแขนสุดท้ายแทน "กรณีอื่นทั้งหมด"',
      example: rs(['fn main() {', '    let age = 20;', '    if age >= 18 {', '        println!("ผู้ใหญ่");', '    } else {', '        println!("เด็ก");', '    }', '}'])
    },
    exercises: [
      {
        title: 'if / else พื้นฐาน',
        instructions: 'เปลี่ยนค่า age เป็น 20 แล้วรันดู — ควรเห็นคำว่า "ผู้ใหญ่"',
        starter: rs(['fn main() {', '    let age = 15;', '    if age >= 18 {', '        println!("ผู้ใหญ่");', '    } else {', '        println!("เด็ก");', '    }', '}']),
        tests: [{ type: 'log-equals', expected: 'ผู้ใหญ่', label: 'ต้องพิมพ์ "ผู้ใหญ่"' }]
      },
      {
        title: 'เช็คเลขคู่/คี่',
        instructions: 'เปลี่ยนค่า num ให้เป็นเลขคู่ (เช่น 4) แล้วรันดู — ควรเห็นคำว่า "เลขคู่" (สังเกตว่า Rust ใช้ == ไม่ใช่ ===)',
        starter: rs(['fn main() {', '    let num = 7;', '    if num % 2 == 0 {', '        println!("เลขคู่");', '    } else {', '        println!("เลขคี่");', '    }', '}']),
        tests: [{ type: 'log-equals', expected: 'เลขคู่', label: 'ต้องพิมพ์ "เลขคู่"' }]
      },
      {
        title: 'else if หลายเงื่อนไข',
        instructions: 'เปลี่ยนค่า score ให้ได้เกรด A (ตั้งแต่ 80 ขึ้นไป) แล้วรันดู',
        starter: rs(['fn main() {', '    let score = 55;', '    if score >= 80 {', '        println!("A");', '    } else if score >= 60 {', '        println!("B");', '    } else {', '        println!("C");', '    }', '}']),
        tests: [{ type: 'log-equals', expected: 'A', label: 'ต้องพิมพ์ "A"' }]
      },
      {
        title: 'match หลายแขน',
        instructions: 'เพิ่มแขน 4 => println!("พฤหัสบดี"), ไว้ก่อนแขน _ แล้วเปลี่ยน day เป็น 4 — ควรเห็น "พฤหัสบดี"',
        starter: rs(['fn main() {', '    let day = 3;', '    match day {', '        1 => println!("จันทร์"),', '        2 => println!("อังคาร"),', '        3 => println!("พุธ"),', '        _ => println!("วันอื่น"),', '    }', '}']),
        tests: [
          { type: 'code-matches', pattern: '4\\s*=>', label: 'ต้องมีแขน 4 => ...' },
          { type: 'log-equals', expected: 'พฤหัสบดี', label: 'ต้องพิมพ์ "พฤหัสบดี"' }
        ]
      }
    ]
  },
  {
    id: 'rust-loops', kind: 'rust', label: 'ลูป (Rust)', labelEn: 'Loops (Rust)',
    concept: {
      explain: 'Rust มีลูป 3 แบบ: for ใช้วนตามช่วงตัวเลขหรือชุดข้อมูล — 1..5 คือ 1 ถึง 4 (ไม่รวมตัวท้าย) ส่วน 1..=5 คือ 1 ถึง 5 (รวมตัวท้าย) — while วนตราบใดที่เงื่อนไขเป็นจริง — loop วนไม่รู้จบจนกว่าจะสั่ง break — ตัวนับที่ต้องเปลี่ยนค่าในลูปต้องประกาศเป็น let mut และเพิ่มค่าด้วย += 1 (Rust ไม่มี i++)',
      example: rs(['fn main() {', '    for i in 1..=5 {', '        println!("{}", i);', '    }', '}'])
    },
    exercises: [
      {
        title: 'for loop พื้นฐาน',
        instructions: 'เปลี่ยน 1..=5 เป็น 1..=10 แล้วรันดู — ควรเห็นเลข 10 เป็นบรรทัดสุดท้าย',
        starter: rs(['fn main() {', '    for i in 1..=5 {', '        println!("{}", i);', '    }', '}']),
        tests: [{ type: 'log-equals', expected: '1\n2\n3\n4\n5\n6\n7\n8\n9\n10', label: 'ต้องพิมพ์เลข 1 ถึง 10 บรรทัดละตัว' }]
      },
      {
        title: 'รวมผลรวมด้วยลูป',
        instructions: 'เติม sum += i; ไว้ในลูป (บรรทัดว่างตรงกลาง) แล้วรันดู — ผลรวม 1+2+3+4+5 ควรได้ 15',
        starter: rs(['fn main() {', '    let mut sum = 0;', '    for i in 1..=5 {', '        ', '    }', '    println!("{}", sum);', '}']),
        tests: [
          { type: 'code-matches', pattern: 'sum\\s*\\+=', label: 'ต้องใช้ sum += ... ในลูป' },
          { type: 'log-equals', expected: '15', label: 'println! ต้องพิมพ์ 15' }
        ]
      },
      {
        title: 'while นับถอยหลัง',
        instructions: 'รันดูก่อน แล้วเปลี่ยนค่า count เริ่มต้นจาก 5 เป็น 3 — ควรเห็น 3, 2, 1 บรรทัดละตัว',
        starter: rs(['fn main() {', '    let mut count = 5;', '    while count > 0 {', '        println!("{}", count);', '        count -= 1;', '    }', '}']),
        tests: [{ type: 'log-equals', expected: '3\n2\n1', label: 'ต้องพิมพ์ 3, 2, 1 บรรทัดละตัว' }]
      },
      {
        title: 'loop และ break',
        instructions: 'ลูปนี้หยุดเมื่อ n ถึง 10 — เปลี่ยน 10 ใน if เป็น 3 เพื่อให้หยุดเร็วขึ้น ควรเห็น 1, 2, 3 บรรทัดละตัว',
        starter: rs(['fn main() {', '    let mut n = 0;', '    loop {', '        n += 1;', '        println!("{}", n);', '        if n == 10 {', '            break;', '        }', '    }', '}']),
        tests: [{ type: 'log-equals', expected: '1\n2\n3', label: 'ต้องพิมพ์ 1, 2, 3 แล้วหยุด' }]
      },
      {
        title: 'ผลคูณด้วยลูป',
        instructions: 'เติม product *= i; ในลูป (บรรทัดว่าง) แล้วรันดู — ผลคูณ 1×2×3×4×5 ควรได้ 120 (ตัวตั้งต้นของการคูณคือ 1 ไม่ใช่ 0 เพราะอะไรลองคิดดู)',
        hints: ['product ต้องถูกคูณด้วยเลขแต่ละตัวที่ลูปวนมา (i คือเลขที่วนอยู่ตอนนี้)', 'ข้อก่อนหน้าใช้ += บวกสะสม ข้อนี้ใช้เครื่องหมายคูณแทน', 'เติม product *= i; ในบรรทัดว่างกลางลูป'],
        starter: rs(['fn main() {', '    let mut product = 1;', '    for i in 1..=5 {', '        ', '    }', '    println!("{}", product);', '}']),
        tests: [
          { type: 'code-matches', pattern: 'product\\s*(\\*=|=\\s*product\\s*\\*)', label: 'ต้องคูณสะสมเข้า product ในลูป' },
          { type: 'log-equals', expected: '120', label: 'println! ต้องพิมพ์ 120' }
        ]
      }
    ]
  },
  {
    id: 'rust-functions', kind: 'rust', label: 'ฟังก์ชัน (Rust)', labelEn: 'Functions (Rust)',
    concept: {
      explain: 'ฟังก์ชันประกาศด้วย fn ชื่อ(พารามิเตอร์: ชนิด) -> ชนิดที่คืน { ... } — Rust บังคับให้ระบุชนิดของพารามิเตอร์ทุกตัวและชนิดที่คืนค่าเสมอ — การคืนค่าทำได้โดยเขียนนิพจน์สุดท้ายใน {} "โดยไม่ใส่ ;" (ถ้าใส่ ; จะกลายเป็นคำสั่งและไม่คืนค่า) หรือจะใช้ return ก็ได้',
      example: rs(['fn square(n: i32) -> i32 {', '    n * n', '}', '', 'fn main() {', '    println!("{}", square(4));', '}'])
    },
    exercises: [
      {
        title: 'เรียกใช้ฟังก์ชัน',
        instructions: 'เรียก say_hello(); ภายใน main (บรรทัดว่าง) แล้วรันดู — ควรเห็นคำว่า "สวัสดี"',
        starter: rs(['fn say_hello() {', '    println!("สวัสดี");', '}', '', 'fn main() {', '    ', '}']),
        tests: [{ type: 'log-equals', expected: 'สวัสดี', label: 'ต้องพิมพ์ "สวัสดี"' }]
      },
      {
        title: 'ส่งค่าเข้าฟังก์ชัน',
        instructions: 'เปลี่ยนค่าที่ส่งเข้า square จาก 4 เป็น 5 แล้วรันดู — ควรได้ 25',
        starter: rs(['fn square(n: i32) -> i32 {', '    n * n', '}', '', 'fn main() {', '    println!("{}", square(4));', '}']),
        tests: [{ type: 'log-equals', expected: '25', label: 'println! ต้องพิมพ์ 25' }]
      },
      {
        title: 'คืนค่าจากฟังก์ชัน',
        instructions: 'ฟังก์ชัน add บอกว่าจะคืน i32 แต่ยังไม่มีอะไรเลย — เติม a + b (ไม่ต้องมี ; ท้ายบรรทัด) ในตัวฟังก์ชัน แล้วรัน ควรได้ 7',
        starter: rs(['fn add(a: i32, b: i32) -> i32 {', '    ', '}', '', 'fn main() {', '    println!("{}", add(3, 4));', '}']),
        tests: [
          { type: 'code-matches', pattern: 'a\\s*\\+\\s*b', label: 'ต้องคำนวณด้วย a + b' },
          { type: 'log-equals', expected: '7', label: 'println! ต้องพิมพ์ 7' }
        ]
      },
      {
        title: 'ใช้ผลลัพธ์จากฟังก์ชัน',
        instructions: 'เปลี่ยน double(3) เป็น double(10) แล้วรันดู — ผลรวมควรได้ 30 (double(5)=10 บวก double(10)=20)',
        starter: rs(['fn double(n: i32) -> i32 {', '    n * 2', '}', '', 'fn main() {', '    let result = double(5) + double(3);', '    println!("{}", result);', '}']),
        tests: [{ type: 'log-equals', expected: '30', label: 'println! ต้องพิมพ์ 30' }]
      }
    ]
  },
  {
    id: 'rust-ownership', kind: 'rust', label: 'ความเป็นเจ้าของ (Rust)', labelEn: 'Ownership (Rust)',
    concept: {
      explain: 'จุดเด่นที่สุดของ Rust คือ ownership: ค่าแต่ละค่ามี "เจ้าของ" ได้คนเดียว เมื่อเอาค่าอย่าง String ไปใส่ตัวแปรอื่นหรือส่งเข้าฟังก์ชัน ค่านั้นจะ "ย้าย" (move) ไปให้เจ้าของใหม่ ตัวเดิมใช้ต่อไม่ได้ — ทางแก้มี 2 แบบ: .clone() ทำสำเนาใหม่ หรือ "ยืม" ด้วย & (อ่านอย่างเดียว) และ &mut (ยืมไปแก้ไขได้ ต้องเป็นตัวแปร mut) — ตัวเลขอย่าง i32 เป็นชนิดที่ถูกคัดลอกอัตโนมัติ จึงไม่มีปัญหาเรื่อง move',
      example: rs(['fn main() {', '    let a = String::from("สวัสดี");', '    let b = a.clone();', '    println!("{} {}", a, b);', '}'])
    },
    exercises: [
      {
        title: 'ค่าถูกย้าย (move)',
        instructions: 'โค้ดนี้คอมไพล์ไม่ผ่านเพราะ a ถูกย้ายไปให้ b แล้ว — เปลี่ยน let b = a; เป็น let b = a.clone(); ผลลัพธ์ควรเป็น "Rust Rust"',
        starter: rs(['fn main() {', '    let a = String::from("Rust");', '    let b = a;', '    println!("{} {}", a, b);', '}']),
        tests: [
          { type: 'code-matches', pattern: 'a\\.clone\\(\\)', label: 'ต้องใช้ a.clone()' },
          { type: 'log-equals', expected: 'Rust Rust', label: 'println! ต้องพิมพ์ "Rust Rust"' }
        ]
      },
      {
        title: 'ยืมด้วย &',
        instructions: 'ฟังก์ชัน length รับ String ไปทั้งก้อน ทำให้ word ถูกย้ายและใช้ต่อไม่ได้ — เปลี่ยนพารามิเตอร์เป็น s: &String และเรียกด้วย length(&word) ผลลัพธ์ควรเป็น "5 hello"',
        starter: rs(['fn length(s: String) -> usize {', '    s.len()', '}', '', 'fn main() {', '    let word = String::from("hello");', '    let n = length(word);', '    println!("{} {}", n, word);', '}']),
        tests: [
          { type: 'code-matches', pattern: 'length\\(\\s*&\\s*word\\s*\\)', label: 'ต้องเรียก length(&word)' },
          { type: 'log-equals', expected: '5 hello', label: 'println! ต้องพิมพ์ "5 hello"' }
        ]
      },
      {
        title: 'ยืมไปแก้ด้วย &mut',
        instructions: 'เติม s.push_str("!"); ในฟังก์ชัน add_exclaim (บรรทัดว่าง) เพื่อต่อเครื่องหมาย ! ท้ายข้อความที่ยืมมา — ผลลัพธ์ควรเป็น "Rust!"',
        starter: rs(['fn add_exclaim(s: &mut String) {', '    ', '}', '', 'fn main() {', '    let mut text = String::from("Rust");', '    add_exclaim(&mut text);', '    println!("{}", text);', '}']),
        tests: [{ type: 'log-equals', expected: 'Rust!', label: 'println! ต้องพิมพ์ "Rust!"' }]
      },
      {
        title: 'ตัวเลขถูกคัดลอก (Copy)',
        instructions: 'รันดูก่อน — ตัวเลขถูกคัดลอกให้ y จึงยังใช้ x ต่อได้ ไม่เกิด move แล้วเปลี่ยน let y = x; เป็น let y = x + 1; ผลลัพธ์ควรเป็น "5 6"',
        starter: rs(['fn main() {', '    let x = 5;', '    let y = x;', '    println!("{} {}", x, y);', '}']),
        tests: [{ type: 'log-equals', expected: '5 6', label: 'println! ต้องพิมพ์ "5 6"' }]
      }
    ]
  },
  {
    id: 'rust-vectors', kind: 'rust', label: 'เวกเตอร์ Vec (Rust)', labelEn: 'Vectors (Rust)',
    concept: {
      explain: 'Vec คือลิสต์ที่ขยายขนาดได้ (คล้าย array ของ JS) สร้างด้วย vec![1, 2, 3] — เข้าถึงสมาชิกด้วย index เริ่มที่ 0 เช่น v[0] — v.len() บอกจำนวนสมาชิก — v.push(ค่า) เพิ่มสมาชิกท้ายลิสต์ ซึ่งต้องประกาศเวกเตอร์เป็น let mut — วนอ่านทุกตัวด้วย for x in &v (ยืมอ่าน เลยใช้ v ต่อได้)',
      example: rs(['fn main() {', '    let fruits = vec!["แอปเปิ้ล", "กล้วย", "ส้ม"];', '    println!("{}", fruits[0]);', '    println!("{}", fruits.len());', '}'])
    },
    exercises: [
      {
        title: 'เข้าถึงสมาชิกด้วย index',
        instructions: 'เปลี่ยน index จาก 0 เป็น 1 แล้วรันดู — ควรเห็นคำว่า "กล้วย" (index เริ่มนับจาก 0)',
        starter: rs(['fn main() {', '    let fruits = vec!["แอปเปิ้ล", "กล้วย", "ส้ม"];', '    println!("{}", fruits[0]);', '}']),
        tests: [{ type: 'log-equals', expected: 'กล้วย', label: 'ต้องพิมพ์ "กล้วย"' }]
      },
      {
        title: 'เพิ่มสมาชิกด้วย push',
        instructions: 'คอมไพล์ไม่ผ่านเพราะลืม mut — เติม mut หลัง let แล้วเพิ่มบรรทัด numbers.push(5); อีกหนึ่งบรรทัด ผลลัพธ์ควรเป็น 5',
        starter: rs(['fn main() {', '    let numbers = vec![1, 2, 3];', '    numbers.push(4);', '    println!("{}", numbers.len());', '}']),
        tests: [
          { type: 'code-matches', pattern: 'let\\s+mut\\s+numbers', label: 'ต้องประกาศเป็น let mut numbers' },
          { type: 'log-equals', expected: '5', label: 'println! ต้องพิมพ์ 5' }
        ]
      },
      {
        title: 'วนลูปอ่านทุกตัว',
        instructions: 'เติม colors.push("เหลือง"); ในบรรทัดว่าง (ก่อนลูป) แล้วรันดู — ผลลัพธ์ควรมีคำว่า "เหลือง" เป็นบรรทัดสุดท้าย',
        starter: rs(['fn main() {', '    let mut colors = vec!["แดง", "เขียว", "น้ำเงิน"];', '    ', '    for c in &colors {', '        println!("{}", c);', '    }', '}']),
        tests: [{ type: 'log-equals', expected: 'แดง\nเขียว\nน้ำเงิน\nเหลือง', label: 'ต้องพิมพ์ 4 สี โดยมี "เหลือง" ต่อท้าย' }]
      },
      {
        title: 'รวมผลรวมของเวกเตอร์',
        instructions: 'เติม sum += *n; ในลูป (บรรทัดว่าง) — เครื่องหมาย * ใช้อ่านค่าที่ n อ้างอิงอยู่ เพราะ n มาจาก &nums ผลรวม 10+20+30 ควรได้ 60',
        starter: rs(['fn main() {', '    let nums = vec![10, 20, 30];', '    let mut sum = 0;', '    for n in &nums {', '        ', '    }', '    println!("{}", sum);', '}']),
        tests: [
          { type: 'code-matches', pattern: 'sum\\s*\\+=', label: 'ต้องใช้ sum += ... ในลูป' },
          { type: 'log-equals', expected: '60', label: 'println! ต้องพิมพ์ 60' }
        ]
      }
    ]
  },
  {
    id: 'rust-structs', kind: 'rust', label: 'โครงสร้าง struct (Rust)', labelEn: 'Structs (Rust)',
    concept: {
      explain: 'struct ใช้รวมข้อมูลหลายอย่างเป็นก้อนเดียว แต่ละช่องมีชื่อและชนิดของตัวเอง (คล้าย object ของ JS แต่กำหนดชนิดตายตัว) — สร้างค่าด้วย ชื่อ { ช่อง: ค่า } อ่านช่องด้วยจุด เช่น p.name — จะแก้ค่าในช่องได้ต้องประกาศตัวแปรเป็น let mut — ส่วน impl ใช้เพิ่มเมธอดให้ struct โดยพารามิเตอร์แรกเป็น &self (ยืมตัวเองมาอ่าน)',
      example: rs(['struct Person {', '    name: String,', '    age: u32,', '}', '', 'fn main() {', '    let p = Person { name: String::from("สมชาย"), age: 25 };', '    println!("{} {}", p.name, p.age);', '}'])
    },
    exercises: [
      {
        title: 'อ่านค่าจากช่องของ struct',
        instructions: 'เปลี่ยนค่า age จาก 25 เป็น 30 แล้วรันดู — ควรเห็น "สมชาย 30"',
        starter: rs(['struct Person {', '    name: String,', '    age: u32,', '}', '', 'fn main() {', '    let p = Person { name: String::from("สมชาย"), age: 25 };', '    println!("{} {}", p.name, p.age);', '}']),
        tests: [{ type: 'log-equals', expected: 'สมชาย 30', label: 'println! ต้องพิมพ์ "สมชาย 30"' }]
      },
      {
        title: 'แก้ค่าช่องด้วย mut',
        instructions: 'คอมไพล์ไม่ผ่านเพราะ c ไม่ใช่ mut — เติม mut หลัง let แล้วรัน ผลลัพธ์ควรเป็น 1',
        starter: rs(['struct Counter {', '    value: i32,', '}', '', 'fn main() {', '    let c = Counter { value: 0 };', '    c.value = c.value + 1;', '    println!("{}", c.value);', '}']),
        tests: [
          { type: 'code-matches', pattern: 'let\\s+mut\\s+c\\b', label: 'ต้องประกาศเป็น let mut c' },
          { type: 'log-equals', expected: '1', label: 'println! ต้องพิมพ์ 1' }
        ]
      },
      {
        title: 'เมธอดด้วย impl',
        instructions: 'เติม self.w * self.h (ไม่ต้องมี ; ท้ายบรรทัด) ในเมธอด area แล้วรัน — พื้นที่ 3×4 ควรได้ 12',
        starter: rs(['struct Rect {', '    w: u32,', '    h: u32,', '}', '', 'impl Rect {', '    fn area(&self) -> u32 {', '        ', '    }', '}', '', 'fn main() {', '    let r = Rect { w: 3, h: 4 };', '    println!("{}", r.area());', '}']),
        tests: [
          { type: 'code-matches', pattern: 'self\\.w\\s*\\*\\s*self\\.h', label: 'ต้องคำนวณด้วย self.w * self.h' },
          { type: 'log-equals', expected: '12', label: 'println! ต้องพิมพ์ 12' }
        ]
      }
    ]
  }
];

/* แทรกแทร็ก Rust ไว้ก่อนแทร็กสายอาชีพ (แทร็กสุดท้าย) — เมนูจัดกลุ่มตามลำดับที่เจอครั้งแรก
   จึงได้กลุ่ม "Rust" คั่นก่อน "สายอาชีพ" โดยไม่ต้องแก้ลำดับ TRACKS เดิม */
(function () {
  var at = TRACKS.length;
  for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === 'career-path') { at = i; break; }
  Array.prototype.splice.apply(TRACKS, [at, 0].concat(RUST_TRACKS));
})();

/* ══════════════════════════════════════════════════════════════════
   แทร็ก Python (kind 'python') — รันจริงด้วย Pyodide ใน Web Worker แยก (py-runner-worker.js, โหลด lazy ตอนกดรันครั้งแรก)
   ตรวจจากผลพิมพ์ (stdout) แบบเดียวกับ Rust: log-includes / log-equals / code-matches (ตัดคอมเมนต์ # ก่อนเช็ก code-matches)
   ทุกข้อมี hints 3 ระดับ + solution (เขียนเองทั้งหมด)
   ══════════════════════════════════════════════════════════════════ */
function py(lines) { return lines.join('\n'); }
var PY_TRACKS = [
  {
    id: 'py-basics', kind: 'python', label: 'พื้นฐาน Python', labelEn: 'Python Basics',
    concept: {
      explain: 'Python เขียนสั้นและอ่านง่าย — print() แสดงผลลัพธ์ ตัวแปรสร้างได้เลยด้วยชื่อ = ค่า (ไม่ต้องมี let) ข้อความอยู่ในเครื่องหมายคำพูด และใส่ค่าลงในข้อความได้ด้วย f"..." โดยเขียนชื่อตัวแปรไว้ในวงเล็บปีกกา {}  ย่อหน้า (การเว้นวรรคต้นบรรทัด) มีความหมายใน Python',
      example: py(['name = "มะลิ"', 'age = 7', 'print("สวัสดี")', 'print(f"{name} อายุ {age} ปี")'])
    },
    exercises: [
      {
        title: 'พิมพ์ข้อความ',
        instructions: 'แก้ข้อความใน print ให้เป็น สวัสดี Python แล้วรันดู',
        starter: py(['print("hello")']),
        hints: ['ข้อความที่แสดงอยู่ในเครื่องหมายคำพูดภายในวงเล็บของ print', 'แก้เฉพาะตัวอักษรระหว่างเครื่องหมายคำพูด', 'เขียนเป็น print("สวัสดี Python")'],
        solution: py(['print("สวัสดี Python")']),
        tests: [{ type: 'log-equals', expected: 'สวัสดี Python', label: 'ต้องพิมพ์ "สวัสดี Python"' }]
      },
      {
        title: 'คำนวณด้วยตัวแปร',
        instructions: 'ตั้งค่า total ให้เป็นราคา (price) คูณจำนวน (qty) แล้วรันดู — ควรได้ 120',
        starter: py(['price = 40', 'qty = 3', 'total = 0', 'print(total)']),
        hints: ['ตอนนี้ total เป็น 0 อยู่ — ต้องเปลี่ยนให้เป็นผลคำนวณ', 'เครื่องหมายคูณใน Python คือ *', 'เปลี่ยนบรรทัด total = 0 เป็น total = price * qty'],
        solution: py(['price = 40', 'qty = 3', 'total = price * qty', 'print(total)']),
        tests: [
          { type: 'code-matches', pattern: 'price\\s*\\*\\s*qty|qty\\s*\\*\\s*price', label: 'ต้องคำนวณจาก price และ qty' },
          { type: 'log-equals', expected: '120', label: 'print ต้องพิมพ์ 120' }
        ]
      },
      {
        title: 'แทรกค่าในข้อความด้วย f-string',
        instructions: 'แก้ print ให้ใช้ f-string พิมพ์ว่า มะลิ อายุ 7 ปี โดยดึงค่าจากตัวแปร name และ age',
        starter: py(['name = "มะลิ"', 'age = 7', 'print("")']),
        hints: ['ข้อความที่มีตัวแปรอยู่ข้างในเขียนขึ้นต้นด้วย f นำหน้าเครื่องหมายคำพูด', 'ใส่ชื่อตัวแปรไว้ในวงเล็บปีกกา เช่น {name}', 'เขียนเป็น print(f"{name} อายุ {age} ปี")'],
        solution: py(['name = "มะลิ"', 'age = 7', 'print(f"{name} อายุ {age} ปี")']),
        tests: [{ type: 'log-equals', expected: 'มะลิ อายุ 7 ปี', label: 'ต้องพิมพ์ "มะลิ อายุ 7 ปี"' }]
      },
      {
        title: 'หารเอาจำนวนเต็มและเศษ',
        instructions: 'แปลง 135 นาทีเป็นชั่วโมงกับนาทีที่เหลือ — ใช้ // (หารปัดเศษทิ้ง) กับ % (เศษ) ผลลัพธ์ควรเป็น 2 15',
        starter: py(['minutes = 135', 'hours = 0', 'left = 0', 'print(hours, left)']),
        hints: ['1 ชั่วโมงมี 60 นาที', 'hours ต้องเป็นจำนวนเต็ม ใช้ // 60 ส่วนนาทีที่เหลือคือเศษ ใช้ % 60', 'hours = minutes // 60 และ left = minutes % 60'],
        solution: py(['minutes = 135', 'hours = minutes // 60', 'left = minutes % 60', 'print(hours, left)']),
        tests: [{ type: 'log-equals', expected: '2 15', label: 'print ต้องพิมพ์ 2 15' }]
      }
    ]
  },
  {
    id: 'py-flow', kind: 'python', label: 'เงื่อนไขและลูป (Python)', labelEn: 'Conditions & Loops (Python)',
    concept: {
      explain: 'if / elif / else เลือกทางทำงานตามเงื่อนไข และบรรทัดที่อยู่ในเงื่อนไขหรือลูปต้องย่อหน้าเข้าไป (นิยม 4 ช่อง) ลูป for วนตามช่วงที่ range() สร้าง — range(1, 6) ได้ 1 ถึง 5 (ไม่รวมตัวท้าย) ส่วน while วนต่อไปตราบที่เงื่อนไขยังจริง',
      example: py(['for n in range(1, 4):', '    if n % 2 == 0:', '        print(n, "คู่")', '    else:', '        print(n, "คี่")'])
    },
    exercises: [
      {
        title: 'เลือกเกรดด้วย elif',
        instructions: 'เติม elif score >= 70: ให้ได้เกรด B (ต้องย่อหน้าบรรทัด grade ให้อยู่ใต้ elif) — score คือ 72 ผลลัพธ์ควรเป็น B',
        starter: py(['score = 72', 'if score >= 80:', '    grade = "A"', '# เติม elif ตรงนี้', 'else:', '    grade = "C"', 'print(grade)']),
        hints: ['ตอนนี้ 72 ตกไปที่ else จึงได้ C — ต้องมีทางแยกกลางระหว่าง A กับ C', 'elif อยู่ระหว่าง if กับ else และลงท้ายด้วยเครื่องหมาย :', 'เขียน elif score >= 70: แล้วบรรทัดใหม่ย่อหน้า 4 ช่อง grade = "B"'],
        solution: py(['score = 72', 'if score >= 80:', '    grade = "A"', 'elif score >= 70:', '    grade = "B"', 'else:', '    grade = "C"', 'print(grade)']),
        tests: [
          { type: 'code-matches', pattern: 'elif\\s+score', label: 'ต้องมี elif' },
          { type: 'log-equals', expected: 'B', label: 'print ต้องพิมพ์ B' }
        ]
      },
      {
        title: 'รวมเลขด้วย for',
        instructions: 'เอา pass ออกแล้วเติม total += n ในลูป เพื่อรวมเลข 1 ถึง 5 — ผลลัพธ์ควรเป็น 15',
        starter: py(['total = 0', 'for n in range(1, 6):', '    pass', 'print(total)']),
        hints: ['ลูปนี้วน n เป็น 1, 2, 3, 4, 5 ทีละรอบ', 'ต้องเอา n ไปบวกเข้า total ทุกรอบ', 'แทนบรรทัด pass ด้วย total += n (ย่อหน้า 4 ช่อง)'],
        solution: py(['total = 0', 'for n in range(1, 6):', '    total += n', 'print(total)']),
        tests: [{ type: 'log-equals', expected: '15', label: 'print ต้องพิมพ์ 15' }]
      },
      {
        title: 'while: หารสองให้หมด',
        instructions: 'ลูป while นี้ควรนับว่าหาร n ด้วย 2 ได้กี่ครั้งจนเหลือเลขคี่ (40 → 20 → 10 → 5) — ลบ break ออกแล้วเติมสองบรรทัดในลูป ผลลัพธ์ควรเป็น 3',
        starter: py(['n = 40', 'count = 0', 'while n % 2 == 0:', '    # เติมโค้ดตรงนี้', '    break', 'print(count)']),
        hints: ['ในแต่ละรอบต้องทำสองอย่าง: ลด n ลงครึ่งหนึ่ง และนับว่าทำไปแล้วกี่ครั้ง', 'หารครึ่งให้ได้จำนวนเต็มใช้ //', 'เขียน n //= 2 แล้ว count += 1 (ลบบรรทัด break ออก)'],
        solution: py(['n = 40', 'count = 0', 'while n % 2 == 0:', '    n //= 2', '    count += 1', 'print(count)']),
        tests: [{ type: 'log-equals', expected: '3', label: 'print ต้องพิมพ์ 3' }]
      },
      {
        title: 'ลูปกับเงื่อนไข: บูม',
        instructions: 'พิมพ์เลข 1 ถึง 6 บรรทัดละตัว แต่ถ้าหารด้วย 3 ลงตัวให้พิมพ์ บูม แทน — ผลลัพธ์ควรเป็น 1, 2, บูม, 4, 5, บูม',
        starter: py(['for i in range(1, 7):', '    print(i)']),
        hints: ['ในลูปต้องเช็กก่อนว่า i หารด้วย 3 ลงตัวหรือไม่', 'หารลงตัวคือเศษเป็น 0 — i % 3 == 0', 'if i % 3 == 0: พิมพ์ "บูม" มิฉะนั้น (else) พิมพ์ i'],
        solution: py(['for i in range(1, 7):', '    if i % 3 == 0:', '        print("บูม")', '    else:', '        print(i)']),
        tests: [{ type: 'log-equals', expected: '1\n2\nบูม\n4\n5\nบูม', label: 'ต้องพิมพ์ 1, 2, บูม, 4, 5, บูม บรรทัดละตัว' }]
      }
    ]
  },
  {
    id: 'py-data', kind: 'python', label: 'ลิสต์ ดิกชันนารี ฟังก์ชัน (Python)', labelEn: 'Lists, Dicts, Functions (Python)',
    concept: {
      explain: 'ลิสต์ [ ] เก็บของเรียงลำดับ (append เพิ่มท้าย, len นับจำนวน, sum รวมเลข) ดิกชันนารี { } เก็บคู่ "ชื่อ: ค่า" เรียกค่าด้วยชื่อ เช่น stock["ส้ม"] ฟังก์ชันสร้างด้วย def ตามด้วยชื่อ พารามิเตอร์ และ : แล้วใช้ return ส่งค่ากลับ',
      example: py(['prices = [30, 45]', 'prices.append(20)', 'print(len(prices), sum(prices))', '', 'def double(n):', '    return n * 2', '', 'print(double(21))'])
    },
    exercises: [
      {
        title: 'เพิ่มของลงในลิสต์',
        instructions: 'เพิ่มคะแนน 100 เข้าท้ายลิสต์ scores ก่อนบรรทัด print — ควรได้จำนวน 4 และผลรวม 345',
        starter: py(['scores = [70, 85, 90]', '', 'print(len(scores), sum(scores))']),
        hints: ['ลิสต์มีเมธอดสำหรับต่อท้ายของใหม่', 'ชื่อเมธอดคือ append และใส่ค่าไว้ในวงเล็บ', 'เติมบรรทัด scores.append(100) ในบรรทัดว่าง'],
        solution: py(['scores = [70, 85, 90]', 'scores.append(100)', 'print(len(scores), sum(scores))']),
        tests: [{ type: 'log-equals', expected: '4 345', label: 'print ต้องพิมพ์ 4 345' }]
      },
      {
        title: 'เพิ่มคู่ค่าในดิกชันนารี',
        instructions: 'เพิ่มกล้วย 8 ผลลงใน stock ก่อนบรรทัด print — ผลรวมผลไม้ทั้งหมดควรเป็น 16',
        starter: py(['stock = {"แอปเปิล": 5, "ส้ม": 3}', '', 'print(sum(stock.values()))']),
        hints: ['ดิกชันนารีเพิ่มรายการใหม่ได้ด้วยการกำหนดค่าให้ชื่อใหม่', 'รูปแบบ ชื่อดิกชันนารี["ชื่อ"] = ค่า', 'เติมบรรทัด stock["กล้วย"] = 8'],
        solution: py(['stock = {"แอปเปิล": 5, "ส้ม": 3}', 'stock["กล้วย"] = 8', 'print(sum(stock.values()))']),
        tests: [{ type: 'log-equals', expected: '16', label: 'print ต้องพิมพ์ 16' }]
      },
      {
        title: 'เขียนฟังก์ชันคืนค่า',
        instructions: 'เติมในฟังก์ชัน area ให้คืนพื้นที่สี่เหลี่ยม (กว้าง × สูง) แทน pass — area(3, 4) ควรได้ 12',
        starter: py(['def area(w, h):', '    pass', '', 'print(area(3, 4))']),
        hints: ['ตอนนี้ฟังก์ชันไม่ได้ส่งอะไรกลับ ผลจึงเป็น None', 'ใช้ return ตามด้วยนิพจน์ที่คำนวณ', 'แทน pass ด้วย return w * h'],
        solution: py(['def area(w, h):', '    return w * h', '', 'print(area(3, 4))']),
        tests: [
          { type: 'code-matches', pattern: 'return\\s+', label: 'ต้องใช้ return' },
          { type: 'log-equals', expected: '12', label: 'print ต้องพิมพ์ 12' }
        ]
      },
      {
        title: 'ฟังก์ชันนับเลขคู่',
        instructions: 'เติมเงื่อนไขในลูปให้ count_even นับจำนวนเลขคู่ในลิสต์ — [3, 8, 5, 6, 10, 7] ควรได้ 3',
        starter: py(['def count_even(nums):', '    count = 0', '    for n in nums:', '        pass', '    return count', '', 'print(count_even([3, 8, 5, 6, 10, 7]))']),
        hints: ['ลูปหยิบตัวเลขมาทีละตัวในตัวแปร n', 'เลขคู่คือเลขที่หารด้วย 2 แล้วเศษเป็น 0 — n % 2 == 0', 'แทน pass ด้วย if n % 2 == 0: และบรรทัดถัดไปย่อหน้าอีกชั้น count += 1'],
        solution: py(['def count_even(nums):', '    count = 0', '    for n in nums:', '        if n % 2 == 0:', '            count += 1', '    return count', '', 'print(count_even([3, 8, 5, 6, 10, 7]))']),
        tests: [{ type: 'log-equals', expected: '3', label: 'print ต้องพิมพ์ 3' }]
      }
    ]
  }
];
(function () {
  var at = TRACKS.length;
  for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === 'career-path') { at = i; break; }
  Array.prototype.splice.apply(TRACKS, [at, 0].concat(PY_TRACKS));
})();

/* เฉลยของแทร็กที่อยู่ใน repo มาจาก coding-solutions.js (โหลดก่อนไฟล์นี้) — แทร็กเสริมจาก R2 มี solution ในข้อมูลเอง */
(function () {
  var S = null;
  try { S = (typeof module !== 'undefined' && module.exports && typeof require === 'function') ? require('./coding-solutions.js') : (typeof window !== 'undefined' ? window.TANOT_CODING_SOLUTIONS : null); } catch (e) { S = null; }
  if (!S) return;
  TRACKS.forEach(function (tr) {
    (tr.exercises || []).forEach(function (ex, i) { var sol = S[tr.id + '::' + (i + 1)]; if (sol && !ex.solution) ex.solution = sol; });
  });
})();

/* ══════════════════════════════════════════════════════════════════
   ตัวรันโค้ด Rust — ส่งไปคอมไพล์/รันที่ Rust Playground (ต้องต่ออินเทอร์เน็ต)
   คืนค่าเป็น Promise เดียวเสมอ: { success, stdout, stderr } หรือ { timeout } / { networkError } /
   { rateLimited } — จำผลของโค้ดเดิมไว้ใน memory (ไม่ยิงซ้ำถ้าโค้ดเหมือนเดิมเป๊ะ ช่วยลดภาระบริการฟรี)
   ══════════════════════════════════════════════════════════════════ */
var RUST_PLAYGROUND_URL = 'https://play.rust-lang.org/execute';
var RUST_TIMEOUT_MS = 20000;
var rustCache = {};
var rustCacheKeys = [];

function runRustCode(code) {
  if (rustCache[code]) return Promise.resolve(rustCache[code]);
  return new Promise(function (resolve) {
    var ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
    var settled = false;
    function finish(r) { if (settled) return; settled = true; clearTimeout(timer); resolve(r); }
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); finish({ timeout: true }); }, RUST_TIMEOUT_MS);
    fetch(RUST_PLAYGROUND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channel: 'stable', mode: 'debug', edition: '2021', crateType: 'bin', tests: false, backtrace: false, code: code }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) {
      if (r.status === 429 || r.status === 503) { finish({ rateLimited: true }); return null; }
      return r.json();
    }).then(function (data) {
      if (!data) return;
      if (data.error && data.success === undefined) { finish({ networkError: true }); return; }
      var out = { success: !!data.success, stdout: data.stdout || '', stderr: data.stderr || '' };
      rustCache[code] = out;
      rustCacheKeys.push(code);
      if (rustCacheKeys.length > 40) delete rustCache[rustCacheKeys.shift()];
      finish(out);
    }).catch(function () { finish({ networkError: true }); });
  });
}

/* ══════════════════════════════════════════════════════════════════
   ตัวรัน Python — Pyodide ใน Web Worker ตัวเดียวที่คงไว้ข้ามการรัน (โหลดครั้งแรก ~12 MB จาก jsDelivr แล้วค้างในแคชเบราว์เซอร์)
   ลูปไม่รู้จบ = timeout แล้วปิด Worker ทิ้ง (รอบถัดไปสร้างใหม่) · ไม่ได้โหลดจนกว่าจะกดรัน/เปิดข้อ Python บนจอใหญ่
   คืน Promise เดียว: { success, stdout, stderr } | { timeout } | { loadError }
   ══════════════════════════════════════════════════════════════════ */
var PY_RUN_TIMEOUT_MS = 8000;
var PY_LOAD_TIMEOUT_MS = 180000;
var pyWorker = null, pyReady = null, pyProgressCb = null, pyJob = 0, pyPending = {};
function pyKill() {
  if (pyWorker) { try { pyWorker.terminate(); } catch (e) {} }
  pyWorker = null; pyReady = null;
  Object.keys(pyPending).forEach(function (k) { var f = pyPending[k]; delete pyPending[k]; f({ timeout: true }); });
}
function pyEnsure() {
  if (pyReady) return pyReady;
  pyReady = new Promise(function (resolve, reject) {
    var w;
    try { w = new Worker('./py-runner-worker.js'); } catch (e) { pyReady = null; reject(e); return; }
    pyWorker = w;
    var timer = setTimeout(function () { if (pyWorker === w) { pyKill(); reject(new Error('timeout')); } }, PY_LOAD_TIMEOUT_MS);
    w.onmessage = function (e) {
      var m = e.data || {};
      if (m.type === 'progress') { if (pyProgressCb) pyProgressCb(m); }
      else if (m.type === 'ready') { clearTimeout(timer); resolve(w); }
      else if (m.type === 'loadError') { clearTimeout(timer); if (pyWorker === w) pyKill(); reject(new Error(m.message || 'load')); }
      else if (m.type === 'result') { var f = pyPending[m.jobId]; if (f) { delete pyPending[m.jobId]; f({ success: m.success, stdout: m.stdout, stderr: m.stderr }); } }
    };
    w.onerror = function () { clearTimeout(timer); if (pyWorker === w) pyKill(); reject(new Error('worker')); };
    w.postMessage({ type: 'init' });
  });
  pyReady.catch(function () { pyReady = null; });
  return pyReady;
}
function runPyCode(code, onProgress) {
  pyProgressCb = onProgress || null;
  return pyEnsure().then(function (w) {
    pyProgressCb = null;
    return new Promise(function (resolve) {
      var id = ++pyJob;
      var timer = setTimeout(function () { if (pyPending[id]) { pyKill(); } }, PY_RUN_TIMEOUT_MS);
      pyPending[id] = function (r) { clearTimeout(timer); resolve(r); };
      w.postMessage({ type: 'run', jobId: id, code: code });
    });
  }, function () { pyProgressCb = null; return { loadError: true }; });
}
/* ตัด traceback ให้เหลือส่วนของโค้ดผู้เรียน (ตั้งแต่ File "<exec>") */
function cleanPyStderr(stderr) {
  var s = String(stderr || '').trim();
  var i = s.indexOf('File "<exec>"');
  if (i >= 0) s = s.slice(i);
  return s.length > 3000 ? s.slice(0, 3000) + '\n…' : s;
}

/* stderr จาก Playground มีบรรทัดของ cargo ปนมาด้วย (Compiling/Finished/Running) ตัดทิ้งให้เหลือแต่
   ข้อความ error/panic ที่ผู้เรียนต้องอ่านจริง */
function cleanRustStderr(stderr) {
  return String(stderr || '').split('\n').filter(function (line) {
    return !/^\s*(Compiling|Finished|Running)\b/.test(line) && !/^\s*Updating\b/.test(line);
  }).join('\n').trim();
}

/* คำใบ้ภาษาไทย/อังกฤษสำหรับ error ที่ผู้เริ่มเจอบ่อย — จับจากรหัส error[E....] ของ rustc */
var RUST_HINTS = {
  E0384: { th: 'ตัวแปรที่ประกาศด้วย let เปลี่ยนค่าไม่ได้ — ถ้าต้องการเปลี่ยนค่า ให้เติม mut หลัง let (let mut ...)', en: 'Variables declared with let are immutable. Add mut after let (let mut ...) if you need to change the value.' },
  E0596: { th: 'ยืมไปแก้ค่าไม่ได้เพราะตัวแปรไม่ใช่ mut — ประกาศตัวแปรด้วย let mut', en: 'You cannot borrow this as mutable because the variable is not mut. Declare it with let mut.' },
  E0382: { th: 'ค่านี้ถูก "ย้าย" (move) ไปให้ตัวแปรหรือฟังก์ชันอื่นแล้ว จึงใช้ซ้ำไม่ได้ — ลองทำสำเนาด้วย .clone() หรือส่งแบบยืมด้วย &', en: 'This value was moved elsewhere, so it cannot be used again. Try .clone() or pass a borrow with &.' },
  E0499: { th: 'ยืมแบบแก้ไข (&mut) ได้ทีละตัวเท่านั้น — ให้ตัวแรกใช้เสร็จก่อนค่อยยืมใหม่', en: 'Only one &mut borrow is allowed at a time. Finish with the first before borrowing again.' },
  E0502: { th: 'ห้ามยืมแบบอ่านอย่างเดียว (&) ปนกับยืมแบบแก้ไข (&mut) ในเวลาเดียวกัน', en: 'You cannot hold a & borrow and a &mut borrow at the same time.' },
  E0308: { th: 'ชนิดข้อมูลไม่ตรงกัน — เช็คชนิดที่ประกาศไว้กับค่าที่ใส่จริง และถ้าฟังก์ชันต้องคืนค่า อย่าใส่ ; ท้ายนิพจน์สุดท้าย', en: 'Types do not match. Compare the declared type with the value, and if a function must return a value, leave off the ; on the last expression.' },
  E0277: { th: 'ชนิดข้อมูลนี้ทำสิ่งที่สั่งไม่ได้ (เช่น บวกชนิดต่างกัน หรือพิมพ์ struct ด้วย {}) — ตรวจชนิดของแต่ละฝั่งอีกครั้ง', en: 'This type cannot do what you asked (e.g. adding different types, or printing a struct with {}). Check the types on each side.' },
  E0425: { th: 'หาชื่อตัวแปรหรือฟังก์ชันนี้ไม่เจอ — ตรวจตัวสะกด และดูว่าประกาศไว้ก่อนใช้และอยู่ใน scope เดียวกัน', en: 'Cannot find this name. Check the spelling and that it is declared before use and in scope.' },
  E0599: { th: 'ชนิดข้อมูลนี้ไม่มีเมธอดชื่อนี้ — ตรวจตัวสะกดและชนิดของตัวแปร', en: 'This type has no method with that name. Check the spelling and the type.' },
  E0061: { th: 'ส่งอาร์กิวเมนต์ให้ฟังก์ชันไม่ครบหรือเกินจำนวนที่ประกาศไว้', en: 'The function was called with the wrong number of arguments.' },
  E0381: { th: 'ใช้ตัวแปรที่ยังไม่มีค่า — กำหนดค่าเริ่มต้นก่อนนำไปใช้', en: 'This variable is used before it has a value. Give it an initial value first.' }
};
function rustHintFor(stderr) {
  var m = /error\[(E\d{4})\]/.exec(stderr || '');
  if (m && RUST_HINTS[m[1]]) { var h = RUST_HINTS[m[1]]; return getUILang() === 'en' ? h.en : h.th; }
  if (/expected `;`/.test(stderr || '')) return getUILang() === 'en' ? 'A ; is missing at the end of a statement.' : 'ลืมใส่ ; ท้ายคำสั่ง';
  return '';
}

/* ตรวจผลแบบฝึกหัด Rust จาก stdout/ซอร์ส — ตัดคอมเมนต์ // ออกก่อนเช็ค code-matches
   กันผู้เรียนพิมพ์คำตอบไว้ในคอมเมนต์แล้วผ่านเฉยๆ */
function checkOutputTests(code, stdout, tests, commentRe) {
  var out = String(stdout || '').replace(/\r\n/g, '\n');
  var src = String(code || '').replace(commentRe, '');
  return (tests || []).map(function (test) {
    var pass = false;
    try {
      if (test.type === 'log-includes') pass = out.indexOf(test.expected) !== -1;
      else if (test.type === 'log-equals') pass = out.trim() === String(test.expected).trim();
      else if (test.type === 'code-matches') pass = new RegExp(test.pattern, test.flags || '').test(src);
    } catch (e) { pass = false; }
    return { label: test.label, pass: pass };
  });
}
function checkRustTests(code, stdout, tests) { return checkOutputTests(code, stdout, tests, /\/\/.*$/gm); }
/* Python: ตัดคอมเมนต์ # (ไม่ตัด // เพราะเป็นตัวหารปัดเศษ) */
function checkPyTests(code, stdout, tests) { return checkOutputTests(code, stdout, tests, /#.*$/gm); }

/* ══════════════════════════════════════════════════════════════════
   แทร็กเสริมที่อิงแหล่งภายนอก (หนังสือของ KongRuksiam, CC BY-NC) — เนื้อหาไม่อยู่ใน repo (public)
   เก็บใน R2 แล้วโหลดผ่าน /api/content?id=coding-extra (หลัง Access) เฉพาะ *.pages.dev
   หรือ window.TANOT_CONTENT={enabled:true} ในเทสต์ · ได้แล้วจำไว้ใน localStorage 'tanot:coding:extra'
   (kind cache) ให้เปิดออฟไลน์/ครั้งถัดไปได้ทันที · ข้อมูลภายนอก → cleanExtra ทุกครั้ง
   รูปแบบ: {v:1, source:{name,url,license}, js:[track], html:[track]} — track แบบเดียวกับ TRACKS
   ══════════════════════════════════════════════════════════════════ */
var EXTRA_KEY = 'tanot:coding:extra';
var EXTRA_ANCHOR = { js: 'js-objects', html: 'html-responsive-forms' };

/* แทรกแทร็กใหม่ต่อท้ายกลุ่มเดิมของมัน (เมนูจัดกลุ่มตามแทร็กที่เรียงติดกัน จึงต้องวางให้ติดกลุ่ม):
   JS ใหม่ต่อจาก js-objects (จบกลุ่ม "JavaScript พื้นฐาน") · HTML/CSS ใหม่ต่อจาก html-responsive-forms */
function insertTracksAfter(afterId, newTracks) {
  var at = -1;
  for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === afterId) { at = i + 1; break; }
  if (at < 0) at = TRACKS.length;
  Array.prototype.splice.apply(TRACKS, [at, 0].concat(newTracks));
}

function isStr(s, max) { return typeof s === 'string' && s.length <= (max || 20000); }
function cleanExtraTrack(t, kind, source, taken) {
  if (!t || typeof t !== 'object' || t.kind !== kind) return null;
  if (!isStr(t.id, 60) || !/^[a-z0-9-]+$/.test(t.id) || taken[t.id]) return null;
  if (!isStr(t.label, 120) || !isStr(t.labelEn, 120)) return null;
  if (!t.concept || !isStr(t.concept.explain) || !isStr(t.concept.example)) return null;
  if (!Array.isArray(t.exercises) || !t.exercises.length || t.exercises.length > 40) return null;
  var ok = t.exercises.every(function (e) {
    return e && isStr(e.title, 200) && isStr(e.instructions) && isStr(e.starter) && Array.isArray(e.tests) && e.tests.length &&
      e.tests.every(function (x) { return x && typeof x === 'object' && isStr(x.type, 40); }) &&
      (e.hints == null || (Array.isArray(e.hints) && e.hints.every(function (h) { return isStr(h, 2000); }))) &&
      (e.solution == null || isStr(e.solution));
  });
  if (!ok) return null;
  taken[t.id] = true;
  var out = JSON.parse(JSON.stringify(t));
  out.source = source;
  return out;
}
/* คืน {js:[...], html:[...]} ที่ผ่านการตรวจ หรือ null — ทิ้งทั้งแทร็กที่ผิดรูป ไม่แก้ทีละช่อง */
function cleanExtra(data) {
  if (!data || typeof data !== 'object' || data.v !== 1) return null;
  var s = data.source;
  if (!s || !isStr(s.name, 200) || !isStr(s.license, 60) || !isStr(s.url, 300) || !/^https:\/\//.test(s.url)) return null;
  var source = { name: s.name, url: s.url, license: s.license };
  var taken = {};
  TRACKS.forEach(function (tr) { taken[tr.id] = true; });
  var out = { js: [], html: [] };
  ['js', 'html'].forEach(function (k) {
    (Array.isArray(data[k]) ? data[k] : []).forEach(function (t) {
      var c = cleanExtraTrack(t, k, source, taken);
      if (c) out[k].push(c);
    });
  });
  return out.js.length || out.html.length ? out : null;
}
function insertExtra(clean) {
  insertTracksAfter(EXTRA_ANCHOR.js, clean.js);
  insertTracksAfter(EXTRA_ANCHOR.html, clean.html);
}
function extraEnabled() {
  if (typeof location === 'undefined') return false;
  return /\.pages\.dev$/.test(location.hostname) || !!(typeof window !== 'undefined' && window.TANOT_CONTENT && window.TANOT_CONTENT.enabled);
}
var extraLoaded = false;
/* ของที่จำไว้ในเครื่องแทรกทันที (ก่อนหน้าเริ่ม จึงกลับไปข้อล่าสุดได้) แล้วค่อยถามเซิร์ฟเวอร์
   shortcut: ฉบับใหม่จากเซิร์ฟเวอร์ใช้ตอนเปิดหน้าครั้งถัดไป (ไม่แทนแทร็กที่แสดงอยู่) — ถ้าต้องอัปเดตทันทีค่อยทำ */
(function loadExtra() {
  if (!extraEnabled() || typeof localStorage === 'undefined') return;
  var cached = null;
  try { cached = cleanExtra(JSON.parse(localStorage.getItem(EXTRA_KEY) || 'null')); } catch (e) { cached = null; }
  if (cached) { insertExtra(cached); extraLoaded = true; }
  if (typeof fetch !== 'function') return;
  fetch('/api/content?id=coding-extra', { credentials: 'same-origin', cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('content ' + r.status); return r.text(); })
    .then(function (text) {
      var clean = cleanExtra(JSON.parse(text));
      if (!clean) return;
      try { localStorage.setItem(EXTRA_KEY, text); } catch (e) { /* เต็ม/ปิด storage: ใช้ได้เฉพาะรอบนี้ */ }
      if (extraLoaded) return;
      insertExtra(clean); extraLoaded = true;
      window.dispatchEvent(new Event('tanot:coding-tracks'));
    })
    .catch(function () { /* ออฟไลน์/ยังไม่อัปโหลด: ใช้ของที่จำไว้ (ถ้ามี) — ไม่มีก็แค่ไม่มีแทร็กเสริม */ });
})();


function trackById(id) { for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i]; return TRACKS[0]; }

/* ══════════════════════════════════════════════════════════════════
   ความคืบหน้า + ปลดล็อกตามลำดับ (แพทเทิร์นเดียวกับ typing.js)
   itemIndex: 0 = คำอธิบาย (ปลดล็อกเสมอ), 1..N = แบบฝึกหัด
   ══════════════════════════════════════════════════════════════════ */
var PROGRESS_KEY = 'tanot:coding:progress';
function loadProgress() { try { return JSON.parse(localStorage.getItem(PROGRESS_KEY)) || {}; } catch (e) { return {}; } }
function saveProgress(p) { try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(p)); } catch (e) {} }
function progressKey(trackId, itemIndex) { return trackId + '::' + itemIndex; }

/* เปิดข้อไหนก่อนก็ได้ (เลิกล็อกทีละข้อ 2026-12) — รายการยังโชว์ว่าข้อไหนผ่านแล้ว */

/* ข้อที่เปิดล่าสุด (ต่อเครื่อง, kind local) — เปิดหน้าใหม่กลับมาที่เดิมแทนแทร็กแรก */
var UI_KEY = 'tanot:coding:ui';
function loadLastPos() {
  try {
    var v = JSON.parse(localStorage.getItem(UI_KEY));
    if (!v || typeof v.track !== 'string') return null;
    for (var i = 0; i < TRACKS.length; i++) {
      if (TRACKS[i].id === v.track) {
        var item = parseInt(v.item, 10);
        return { track: v.track, item: (item >= 0 && item <= TRACKS[i].exercises.length) ? item : 0 };
      }
    }
  } catch (e) {}
  return null;
}
function saveLastPos(trackId, item) { try { localStorage.setItem(UI_KEY, JSON.stringify({ v: 1, track: trackId, item: item })); } catch (e) {} }

/* บันทึกโค้ดที่พิมพ์ค้างไว้ต่อ item กันหายตอนรีเฟรช/สลับหน้า (แยกจากสถานะผ่าน/ไม่ผ่าน) */
var DRAFT_KEY = 'tanot:coding:draft';
function loadDrafts() { try { return JSON.parse(localStorage.getItem(DRAFT_KEY)) || {}; } catch (e) { return {}; } }
function saveDraft(trackId, itemIndex, code) {
  try {
    var d = loadDrafts();
    d[progressKey(trackId, itemIndex)] = code;
    localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
  } catch (e) {}
}

/* ══════════════════════════════════════════════════════════════════
   ตัวรันโค้ด JS — spawn Worker ใหม่ทุกครั้ง + timeout ฆ่าลูปไม่รู้จบ (เหตุผลดูใน
   code-runner-worker.js) คืนค่าเป็น Promise เดียว ไม่ว่าจะจบแบบไหน (สำเร็จ/error/timeout)
   ══════════════════════════════════════════════════════════════════ */
var RUN_TIMEOUT_MS = 5000;
var jobSeq = 0;
function runJsCode(code, tests, settleMs) {
  return new Promise(function (resolve) {
    var worker;
    try { worker = new Worker('./code-runner-worker.js'); }
    catch (e) { resolve({ runtimeError: 'สร้าง Worker ไม่สำเร็จ: ' + (e && e.message ? e.message : e) }); return; }
    var jobId = ++jobSeq;
    var done = false;
    var timer = setTimeout(function () {
      if (done) return;
      done = true;
      worker.terminate();
      resolve({ timeout: true });
    }, RUN_TIMEOUT_MS);
    worker.onmessage = function (e) {
      if (!e.data || e.data.jobId !== jobId || done) return;
      done = true;
      clearTimeout(timer);
      worker.terminate();
      resolve(e.data);
    };
    worker.onerror = function (e) {
      if (done) return;
      done = true;
      clearTimeout(timer);
      worker.terminate();
      resolve({ runtimeError: (e && e.message) || 'เกิดข้อผิดพลาดไม่ทราบสาเหตุ' });
    };
    worker.postMessage({ jobId: jobId, code: code, tests: tests || [], settleMs: settleMs || 0 });
  });
}

/* ตรวจแบบฝึกหัด HTML ด้วย DOMParser — parse โครงสร้างเฉยๆ ไม่ execute อะไรเลย (ไม่ต้องพึ่ง
   iframe ที่ render จริง ซึ่งจะติดข้อจำกัด cross-origin เวลาพยายามอ่านค่ากลับจากฝั่ง parent
   เพราะตั้งใจไม่ใส่ allow-same-origin ให้ iframe พรีวิว) */
function checkHtmlTests(code, tests) {
  var doc;
  try { doc = new DOMParser().parseFromString(code, 'text/html'); }
  catch (e) { return (tests || []).map(function (t) { return { label: t.label, pass: false }; }); }
  return (tests || []).map(function (test) {
    try {
      if (test.type === 'html-count') return { label: test.label, pass: doc.querySelectorAll(test.selector).length === test.count };
      var el = doc.querySelector(test.selector);
      if (!el) return { label: test.label, pass: false };
      if (test.type === 'html-text') return { label: test.label, pass: (el.textContent || '').indexOf(test.includes) !== -1 };
      if (test.type === 'html-nonempty') return { label: test.label, pass: (el.textContent || '').trim().length > 0 };
      if (test.type === 'html-attr') return { label: test.label, pass: ((el.getAttribute(test.attr) || '')).indexOf(test.includes) !== -1 };
      if (test.type === 'html-has-attr') return { label: test.label, pass: el.hasAttribute(test.attr) };
      return { label: test.label, pass: false };
    } catch (e) { return { label: test.label, pass: false }; }
  });
}

/* ══════════════════════════════════════════════════════════════════
   ตัว serialize DOM จำลอง (ดู dom-runner-worker.js) กลับเป็น HTML string ธรรมดา — ใช้ 2 ที่:
   (1) แสดงสถานะ "ก่อนรัน" ในพรีวิว (จาก domSpec ตรงๆ ยังไม่มีการรันโค้ดอะไรเลย)
   (2) ก็อปปี้ตรรกะเดียวกันไว้ใน dom-runner-worker.js เพื่อ serialize สถานะ "หลังรัน" (จาก DOM
   จำลองที่โค้ดผู้เรียนแก้ไขแล้ว) — จงใจก็อปแทนแชร์ฟังก์ชันเดียวกันข้าม Worker/main thread
   (ธรรมเนียมเดิมของโปรเจกต์นี้: clone-and-adapt แทน shared abstraction ข้ามไฟล์ที่โหลดคนละบริบท)
   ══════════════════════════════════════════════════════════════════ */
function escapeHtmlText(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function elementSpecToHtml(el) {
  var styleStr = Object.keys(el.style || {}).map(function (k) {
    var cssProp = k.replace(/[A-Z]/g, function (m) { return '-' + m.toLowerCase(); });
    return cssProp + ': ' + el.style[k] + ';';
  }).join(' ');
  var classes = el.classes ? (Array.isArray(el.classes) ? el.classes : Object.keys(el.classes).filter(function (c) { return el.classes[c]; })) : [];
  var classStr = classes.join(' ');
  var attrsStr = Object.keys(el.attrs || {}).map(function (k) { return ' ' + k + '="' + escapeHtmlText(el.attrs[k]) + '"'; }).join('');
  var valueStr = (el.tag === 'input' || el.tag === 'textarea') && el.value ? ' value="' + escapeHtmlText(el.value) + '"' : '';
  var childrenHtml = (el.children || []).map(elementSpecToHtml).join('');
  return '<' + el.tag +
    (el.id ? ' id="' + el.id + '"' : '') +
    (classStr ? ' class="' + classStr + '"' : '') +
    (styleStr ? ' style="' + styleStr + '"' : '') +
    valueStr + attrsStr + '>' + escapeHtmlText(el.text) + childrenHtml + '</' + el.tag + '>';
}
function domSpecToHtml(domSpec, previewCss) {
  var body = (domSpec || []).map(elementSpecToHtml).join('\n');
  return (previewCss ? '<style>' + previewCss + '</style>\n' : '') + body;
}

/* ══════════════════════════════════════════════════════════════════
   ภาษา UI (ไทย/อังกฤษ)
   ══════════════════════════════════════════════════════════════════ */
var UI_LANG_KEY = 'ome:lang'; /* จุดกลางเดียวทั้งเว็บ (เดิม 'tanot:codinglang') */
function getUILang() { try { return localStorage.getItem(UI_LANG_KEY) === 'en' ? 'en' : 'th'; } catch (e) { return 'th'; } }
function setUILang(l) { try { localStorage.setItem(UI_LANG_KEY, l); } catch (e) {} }

var I18N = {
  th: {
    pageTitle: 'การเขียนโค้ด', gameBtn: 'เกมเขียนโค้ด', crumbResp: 'งานที่รับผิดชอบ', crumbCoding: 'การเขียนโค้ด',
    conceptLabel: 'คำอธิบาย', runBtn: 'รัน', running: 'กำลังรัน…',
    outputLabel: 'ผลลัพธ์ (console.log)', previewLabel: 'พรีวิว', testsLabel: 'ผลตรวจ',
    noOutput: '(ยังไม่มีผลลัพธ์ — ลองกดรันดู)', timeoutMsg: 'โค้ดรันนานเกินไป (อาจมีลูปไม่รู้จบ) — ระบบหยุดให้แล้ว ลองตรวจสอบเงื่อนไขการวนซ้ำดูอีกครั้ง',
    allPassed: 'ผ่านหมดทุกข้อ!', notAllPassed: 'ยังไม่ผ่านครบทุกข้อ ลองแก้โค้ดแล้วรันใหม่อีกครั้ง',
    notAllPassedN: 'ยังไม่ผ่าน {n} จาก {total} ข้อตรวจ — แก้โค้ดแล้วรันใหม่',
    expectedLabel: 'ควรได้', gotLabel: 'ได้', noLogs: '(ไม่มีผลลัพธ์)',
    prevItem: 'ข้อก่อนหน้า', nextItem: 'ข้อถัดไป', pickItem: 'เลือกข้อ',
    symbolBar: 'แทรกสัญลักษณ์', tabKey: 'ย่อหน้า (Tab)',
    exerciseTitle: 'แบบฝึกหัด {n}',
    openFullBtn: 'เปิดดูเต็มจอ',
    toastTrackDone: 'จบแทร็ก "{track}" แล้ว!', toastBadge: 'ได้เหรียญตรา "{badge}"!',
    toastLevelUp: 'เลเวลอัป! ระดับ {level} — {title}',
    markReadBtn: 'ทำเครื่องหมายว่าอ่านแล้ว',
    outputLabelRust: 'ผลลัพธ์ (println!)', outputLabelPy: 'ผลลัพธ์ (print)', compiling: 'กำลังคอมไพล์ Rust… (ครั้งแรกอาจใช้เวลา 2–5 วินาที)',
    rustNetworkErr: 'ติดต่อ Rust Playground ไม่ได้ — ตรวจสอบอินเทอร์เน็ตแล้วกดรันใหม่อีกครั้ง',
    rustBusyErr: 'Rust Playground มีคนใช้เยอะหรือจำกัดความถี่ — รอสักครู่แล้วกดรันใหม่',
    rustTimeout: 'รอผลคอมไพล์นานเกินไป — กดรันใหม่อีกครั้ง',
    compileFailed: 'โปรแกรมยังรันไม่สำเร็จ — อ่านคำใบ้และข้อความ error ด้านล่าง แล้วแก้โค้ด',
    hintTitle: 'คำใบ้', hintBtn: 'ขอคำใบ้ ({n}/{total})', hintsAllUsed: 'ใช้คำใบ้ครบแล้ว',
    reviewBtn: 'ทบทวนข้อเก่า (สุ่ม)', resetBtn: 'รีเซ็ตโค้ด', resetConfirm: 'กดอีกครั้งเพื่อยืนยัน',
    nextExercise: 'ข้อต่อไป', nextTrack: 'แทร็กถัดไป', progressOf: 'ผ่านแล้ว {done}/{total} ข้อ',
    solutionBtn: 'ดูเฉลย',
    solutionConfirm: 'ใส่เฉลยลงในตัวแก้โค้ด? โค้ดที่คุณพิมพ์ไว้จะถูกแทนที่ (กด Ctrl/⌘ + Z ย้อนกลับได้) และเมื่อผ่านข้อนี้จะได้ XP ครึ่งเดียว',
    solutionOk: 'ใส่เฉลย', solutionApplied: 'ใส่เฉลยแล้ว — กดรันเพื่อตรวจ (ผ่านแล้วได้ XP ครึ่งเดียว)',
    pyLoading: 'กำลังโหลด Python… {mb} / ~{total} MB (ครั้งแรกครั้งเดียว)', pyStarting: 'กำลังเริ่ม Python…',
    pyLoadFailed: 'โหลด Python ไม่สำเร็จ — ตรวจอินเทอร์เน็ตแล้วกดรันใหม่', pyRunning: 'กำลังรัน Python…'
  },
  en: {
    pageTitle: 'Coding', gameBtn: 'Coding game', crumbResp: 'Responsibilities', crumbCoding: 'Coding',
    conceptLabel: 'Explanation', runBtn: 'Run', running: 'Running…',
    outputLabel: 'Output (console.log)', previewLabel: 'Preview', testsLabel: 'Test Results',
    noOutput: '(No output yet — try clicking Run)', timeoutMsg: 'Your code took too long to run (possibly an infinite loop) — it was stopped automatically. Check your loop condition.',
    allPassed: 'All tests passed!', notAllPassed: "Not all tests passed yet — fix your code and run again.",
    notAllPassedN: '{n} of {total} checks still failing — fix your code and run again.',
    expectedLabel: 'Expected', gotLabel: 'Got', noLogs: '(no output)',
    prevItem: 'Previous', nextItem: 'Next', pickItem: 'Choose an item',
    symbolBar: 'Insert a symbol', tabKey: 'Indent (Tab)',
    exerciseTitle: 'Exercise {n}',
    openFullBtn: 'Open Fullscreen',
    toastTrackDone: 'Track "{track}" complete!', toastBadge: 'Badge earned: "{badge}"!',
    toastLevelUp: 'Level up! Level {level} — {title}',
    markReadBtn: 'Mark as Read',
    outputLabelRust: 'Output (println!)', outputLabelPy: 'Output (print)', compiling: 'Compiling Rust… (the first run can take 2–5 seconds)',
    rustNetworkErr: 'Could not reach the Rust Playground — check your connection and run again.',
    rustBusyErr: 'The Rust Playground is busy or rate-limiting — wait a moment and run again.',
    rustTimeout: 'Waiting for the compiler took too long — run again.',
    compileFailed: 'The program did not run successfully — read the hint and error below, then fix your code.',
    hintTitle: 'Hint', hintBtn: 'Get a hint ({n}/{total})', hintsAllUsed: 'All hints used',
    reviewBtn: 'Review a past exercise (random)', resetBtn: 'Reset code', resetConfirm: 'Click again to confirm',
    nextExercise: 'Next exercise', nextTrack: 'Next track', progressOf: '{done}/{total} passed',
    solutionBtn: 'Show solution',
    solutionConfirm: 'Put the solution into the editor? Your current code is replaced (Ctrl/⌘ + Z brings it back) and passing this exercise earns half XP.',
    solutionOk: 'Show solution', solutionApplied: 'Solution is in the editor — run it to check (half XP on pass).',
    pyLoading: 'Loading Python… {mb} / ~{total} MB (first time only)', pyStarting: 'Starting Python…',
    pyLoadFailed: 'Could not load Python — check your connection and run again.', pyRunning: 'Running Python…'
  }
};
function t(key, vars) {
  var l = getUILang();
  var s = (I18N[l] && I18N[l][key] !== undefined) ? I18N[l][key] : (I18N.th[key] !== undefined ? I18N.th[key] : key);
  if (vars) Object.keys(vars).forEach(function (k) { s = s.replace('{' + k + '}', vars[k]); });
  return s;
}

/* ══════════════════════════════════════════════════════════════════
   Gamification — เลเวล/XP/สตรีค/เหรียญตรา (ผู้ใช้ขอ "ทำให้เหมือนเล่นเกม")
   ให้รางวัลเฉพาะตอน "ผ่านครั้งแรก" ของแต่ละแบบฝึกหัด (เช็คจาก progress เดิมก่อนบันทึกทับ)
   กันไม่ให้ฟาร์ม XP ด้วยการกดรันซ้ำข้อเดิมที่ผ่านไปแล้ว
   ══════════════════════════════════════════════════════════════════ */
var XP_KEY = 'tanot:coding:xp';
var STREAK_KEY = 'tanot:coding:streak';
var BADGES_KEY = 'tanot:coding:badges';
var XP_PER_EXERCISE = 20;
var XP_PER_TRACK_BONUS = 50;

/* ── เฉลย + บันทึกความพยายามต่อข้อ + การ์ดทบทวน (ตรรกะล้วน — ทดสอบใน tests/coding-solutions.spec.js) ──
   กฎ: ปุ่ม "ดูเฉลย" โผล่เมื่อข้อมี solution และ (รันไม่ผ่าน ≥ 3 ครั้ง หรือเปิดคำใบ้ครบทุกระดับของข้อนั้น)
   ผ่านข้อที่เปิดเฉลยแล้วนับว่าผ่าน (ปลดล็อกข้อต่อไป/เหรียญแทร็กตามเดิม) แต่ได้ XP ครึ่งเดียว (ปัดลง)
   ข้อที่เคยรันไม่ผ่านหรือเปิดเฉลยก่อนผ่านครั้งแรก = ได้การ์ดใน tanot:coding:cards ให้ทบทวนใน review.html */
var SOLUTION_AFTER_FAILS = 3;
function solutionUnlocked(ex, fails, hintsShown) {
  if (!ex || typeof ex.solution !== 'string' || !ex.solution) return false;
  var total = Array.isArray(ex.hints) ? ex.hints.length : 0;
  return (fails | 0) >= SOLUTION_AFTER_FAILS || (total > 0 && (hintsShown | 0) >= total);
}
function xpForPass(viaSolution) { return viaSolution ? Math.floor(XP_PER_EXERCISE / 2) : XP_PER_EXERCISE; }
function clipText(v, n) { v = String(v == null ? '' : v); return v.length > n ? v.slice(0, n - 1) + '…' : v; }
/* การ์ดทบทวนของข้อหนึ่ง: ด้านหน้า = โจทย์ ด้านหลัง = เฉลย (ไม่มีเฉลย = ชื่อข้อ) · แทร็กเสริมจากแหล่งภายนอก (track.source)
   เก็บแค่ชื่อข้อกับเฉลย ไม่คัดเนื้อโจทย์ซ้ำ · id ตายตัวต่อข้อ → ผ่านซ้ำ/2 เครื่อง = แถวเดียว · ถึงกำหนดพรุ่งนี้ */
function makeCodingCard(track, n, ex, now) {
  var front = track.source ? ex.title : ex.title + '\n' + ex.instructions;
  return {
    id: 'cc-' + track.id + '-' + n, trackId: track.id, n: n, subject: track.label,
    front: clipText(front, 500), back: clipText(ex.solution || ex.title, 900),
    createdAt: now, dueAt: now + 86400000
  };
}
var TRIES_KEY = 'tanot:coding:tries';
function loadTries() { try { var v = JSON.parse(localStorage.getItem(TRIES_KEY)); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (e) { return {}; } }
function triesOf(key) { var v = loadTries()[key]; return { f: v && v.f > 0 ? v.f | 0 : 0, s: !!(v && v.s) }; }
function bumpTries(key, patch) {
  try {
    var all = loadTries(), cur = triesOf(key);
    if (patch.fail) cur.f++;
    if (patch.solution) cur.s = true;
    all[key] = { f: cur.f, s: cur.s ? 1 : 0 };
    localStorage.setItem(TRIES_KEY, JSON.stringify(all));
    return cur;
  } catch (e) { return triesOf(key); }
}
function addCodingCard(card) {
  if (!window.TanotData || !TanotData.update) return;
  TanotData.update('tanot:coding:cards', function (rows) {
    rows = Array.isArray(rows) ? rows : [];
    for (var i = 0; i < rows.length; i++) if (rows[i] && rows[i].id === card.id) return rows; /* มีแล้ว — ไม่ล้าง FSRS */
    rows.push(card);
    return rows;
  });
}
var XP_PER_LEVEL = 50;

function loadXp() { try { return parseInt(localStorage.getItem(XP_KEY), 10) || 0; } catch (e) { return 0; } }
function saveXp(xp) { try { localStorage.setItem(XP_KEY, String(xp)); } catch (e) {} }
function levelFromXp(xp) { return 1 + Math.floor(xp / XP_PER_LEVEL); }
function xpIntoLevel(xp) { return xp % XP_PER_LEVEL; }
function levelTitle(level) {
  var th = ['มือใหม่หัดโค้ด', 'นักเรียนโค้ด', 'นักเขียนโค้ดฝึกหัด', 'โค้ดเดอร์รุ่นเยาว์', 'โค้ดเดอร์มือโปร', 'เซียนโค้ด'];
  var en = ['Code Newbie', 'Code Student', 'Junior Coder', 'Rising Coder', 'Pro Coder', 'Code Master'];
  var idx = Math.min(Math.floor((level - 1) / 2), th.length - 1);
  return getUILang() === 'en' ? en[idx] : th[idx];
}

/* วันที่แบบ local (ไม่ใช้ ISO/UTC) กันวันเลื่อนข้ามคืนผิดโซนเวลาไทย */
function todayStr() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function dateStrOffset(days) { var d = new Date(); d.setDate(d.getDate() + days); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function loadStreak() { try { return JSON.parse(localStorage.getItem(STREAK_KEY)) || { count: 0, lastDate: '' }; } catch (e) { return { count: 0, lastDate: '' }; } }
function saveStreak(s) { try { localStorage.setItem(STREAK_KEY, JSON.stringify(s)); } catch (e) {} }
function bumpStreak() {
  var s = loadStreak();
  var today = todayStr();
  if (s.lastDate === today) return s; /* วันนี้ทำแบบฝึกหัดผ่านไปแล้ว ไม่นับซ้ำ */
  s.count = (s.lastDate === dateStrOffset(-1)) ? s.count + 1 : 1;
  s.lastDate = today;
  saveStreak(s);
  return s;
}

function loadBadges() { try { return JSON.parse(localStorage.getItem(BADGES_KEY)) || []; } catch (e) { return []; } }
function saveBadges(b) { try { localStorage.setItem(BADGES_KEY, JSON.stringify(b)); } catch (e) {} }

var BADGE_DEFS = [
  { id: 'first-pass', icon: '', th: 'ก้าวแรก', en: 'First Step' },
  { id: 'track-js-variables', icon: '', th: 'เจ้าแห่งตัวแปร', en: 'Variable Master' },
  { id: 'track-js-conditionals', icon: '', th: 'เซียนเงื่อนไข', en: 'Logic Master' },
  { id: 'track-js-loops', icon: '', th: 'นักวนซ้ำ', en: 'Loop Master' },
  { id: 'track-js-functions', icon: '', th: 'เจ้าฟังก์ชัน', en: 'Function Master' },
  { id: 'track-js-arrays', icon: '', th: 'นักอาร์เรย์', en: 'Array Master' },
  { id: 'track-js-objects', icon: '', th: 'นักอ็อบเจกต์', en: 'Object Master' },
  { id: 'track-html-basics', icon: '', th: 'สถาปนิก HTML', en: 'HTML Architect' },
  { id: 'track-html-css', icon: '', th: 'ดีไซเนอร์ CSS', en: 'CSS Designer' },
  { id: 'track-html-flexbox', icon: '', th: 'นักจัดวาง Flexbox', en: 'Flexbox Layout Pro' },
  { id: 'track-html-grid', icon: '', th: 'นักจัดวาง Grid', en: 'Grid Layout Pro' },
  { id: 'track-html-responsive-forms', icon: '', th: 'นักออกแบบตอบสนอง', en: 'Responsive Pro' },
  { id: 'track-js-dom', icon: '', th: 'เจ้าแห่ง DOM', en: 'DOM Master' },
  { id: 'track-js-events-forms', icon: '', th: 'นักฟอร์ม', en: 'Forms Master' },
  { id: 'track-js-async', icon: '⏳', th: 'เจ้าแห่ง Async', en: 'Async Master' },
  { id: 'track-js-localstorage', icon: '', th: 'นักเก็บข้อมูล', en: 'Storage Master' },
  { id: 'track-js-operators', icon: '📘', th: 'ตัวดำเนินการ', en: 'Operators' },
  { id: 'track-js-types', icon: '📘', th: 'ชนิดข้อมูล', en: 'Data Types' },
  { id: 'track-js-switch-ternary', icon: '📘', th: 'switch & ternary', en: 'switch & ternary' },
  { id: 'track-js-array-methods', icon: '📘', th: 'เมธอดอาร์เรย์', en: 'Array Methods' },
  { id: 'track-js-special-values', icon: '📘', th: 'ค่าพิเศษ', en: 'Special Values' },
  { id: 'track-js-scope-methods', icon: '📘', th: 'ขอบเขต & เมธอด', en: 'Scope & Methods' },
  { id: 'track-html-lists-tables', icon: '🌐', th: 'ลิสต์ & ตาราง', en: 'Lists & Tables' },
  { id: 'track-html-semantic', icon: '🌐', th: 'Semantic', en: 'Semantic HTML' },
  { id: 'track-css-variables-selectors', icon: '🎨', th: 'CSS Variables', en: 'CSS Variables' },
  { id: 'track-css-transitions', icon: '🎨', th: 'Transition', en: 'Transitions' },
  { id: 'track-rust-variables', icon: '🦀', th: 'Rust: ตัวแปร', en: 'Rust: Variables' },
  { id: 'track-rust-conditionals', icon: '🦀', th: 'Rust: เงื่อนไข', en: 'Rust: Conditionals' },
  { id: 'track-rust-loops', icon: '🦀', th: 'Rust: ลูป', en: 'Rust: Loops' },
  { id: 'track-rust-functions', icon: '🦀', th: 'Rust: ฟังก์ชัน', en: 'Rust: Functions' },
  { id: 'track-rust-ownership', icon: '🦀', th: 'Rust: ความเป็นเจ้าของ', en: 'Rust: Ownership' },
  { id: 'track-rust-vectors', icon: '🦀', th: 'Rust: เวกเตอร์', en: 'Rust: Vectors' },
  { id: 'track-rust-structs', icon: '🦀', th: 'Rust: struct', en: 'Rust: Structs' },
  { id: 'all-rust', icon: '🦀', th: 'Rustacean!', en: 'Rustacean!' },
  { id: 'track-project-landing-page', icon: '', th: 'นักสร้าง Landing Page', en: 'Landing Page Builder' },
  { id: 'track-project-todo-list', icon: '', th: 'นักสร้างแอป To-Do', en: 'To-Do App Builder' },
  { id: 'track-project-contact-form', icon: '', th: 'นักสร้างฟอร์ม', en: 'Form Builder' },
  { id: 'track-project-api-fetch', icon: '', th: 'นักสร้างแอป API', en: 'API App Builder' },
  { id: 'track-career-path', icon: '', th: 'พร้อมหารายได้!', en: 'Career Ready!' },
  { id: 'track-py-basics', icon: '', th: 'งูเห่าตัวใหม่', en: 'Python Beginner' },
  { id: 'track-py-flow', icon: '', th: 'นักวนลูป Python', en: 'Python Flow Master' },
  { id: 'track-py-data', icon: '', th: 'นักจัดข้อมูล Python', en: 'Python Data Handler' },
  { id: 'streak-3', icon: '', th: 'ขยัน 3 วันติด', en: '3-Day Streak' },
  { id: 'streak-7', icon: '', th: 'สัปดาห์นักสู้', en: '7-Day Streak' },
  { id: 'all-tracks', icon: '', th: 'จบคอร์สแรก!', en: 'Course Complete!' }
];
function badgeLabel(def) { return getUILang() === 'en' ? def.en : def.th; }

function trackCompleted(track, progress) {
  return track.exercises.every(function (ex, i) { return !!progress[progressKey(track.id, i + 1)]; });
}
function allTracksCompleted(progress) { return TRACKS.every(function (tr) { return tr.kind === 'rust' || tr.kind === 'python' || trackCompleted(tr, progress); }); } /* "จบคอร์สแรก" = ไม่นับแทร็ก Rust (เป็นคอร์สเสริม) */
function allRustCompleted(progress) {
  var any = false;
  var all = TRACKS.every(function (tr) { if (tr.kind !== 'rust') return true; any = true; return trackCompleted(tr, progress); });
  return any && all;
}

function checkAwardBadges(progress, streak) {
  var earned = loadBadges();
  var newly = [];
  function award(id) { if (earned.indexOf(id) === -1) { earned.push(id); newly.push(id); } }
  award('first-pass');
  TRACKS.forEach(function (tr) { if (trackCompleted(tr, progress)) award('track-' + tr.id); });
  if (streak.count >= 3) award('streak-3');
  if (streak.count >= 7) award('streak-7');
  if (allTracksCompleted(progress)) award('all-tracks');
  if (allRustCompleted(progress)) award('all-rust');
  if (newly.length) saveBadges(earned);
  return newly;
}

/* ══════════════════════════════════════════════════════════════════
   UI wiring
   ══════════════════════════════════════════════════════════════════ */
if (typeof document !== 'undefined' && document.getElementById('codingRoot')) {
  var $ = function (id) { return document.getElementById(id); };
  var trackMenuBtn = $('trackMenuBtn'), trackMenuPanel = $('trackMenuPanel'), currentTrackLabel = $('currentTrackLabel'),
      cxWork = $('cxWork'), itemMenuBtn = $('itemMenuBtn'), itemMenuLabel = $('itemMenuLabel'), itemMenuPanel = $('itemMenuPanel'), prevItemBtn = $('prevItemBtn'), nextItemBtn = $('nextItemBtn'), symbolBar = $('symbolBar'),
      instructionsBox = $('instructionsBox'), codeTextarea = $('codeTextarea'), runBtn = $('runBtn'),
      outputPanel = $('outputPanel'), outputLog = $('outputLog'), htmlPreviewWrap = $('htmlPreviewWrap'),
      htmlPreview = $('htmlPreview'), testsPanel = $('testsPanel'), testsList = $('testsList'),
      resultBanner = $('resultBanner'), outputLabel = $('outputLabelEl'),
      itemHeading = $('itemHeading'), openFullBtn = $('openFullBtn'),
      levelNumEl = $('levelNum'), levelTitleEl = $('levelTitleEl'), xpFillEl = $('xpFill'),
      streakCountEl = $('streakCount'), badgeRowEl = $('badgeRow'), toastWrap = $('toastWrap'),
      confettiLayer = $('confettiLayer'), editorWrapEl = $('editorWrap'),
      resetBtn = $('resetBtn'), nextBtn = $('nextBtn'), langChipEl = $('langChip'),
      rustHint = $('rustHint'), trackProgressText = $('trackProgressText'), trackProgressFill = $('trackProgressFill'),
      hintBtn = $('hintBtn'), hintBox = $('hintBox'), reviewBtn = $('reviewBtn'), solutionBtn = $('solutionBtn');

  var lastPos = loadLastPos();
  var state = { trackId: lastPos ? lastPos.track : TRACKS[0].id, itemIndex: 0, busy: false };
  var cm = null; /* CodeMirror instance ถ้าโหลดสำเร็จ — ไม่งั้น fallback ไปใช้ textarea ธรรมดา */

  /* โหมดไฮไลต์ + ขนาดย่อหน้าของตัวแก้ไขตามชนิดแทร็ก (Rust ใช้ 4 ช่องตามธรรมเนียมของภาษา) */
  function editorModeFor(track) { return track.kind === 'html' ? 'htmlmixed' : (track.kind === 'rust' ? 'rust' : (track.kind === 'python' ? 'python' : 'javascript')); }
  function applyEditorSettings(track) {
    if (!cm) return;
    var unit = (track.kind === 'rust' || track.kind === 'python') ? 4 : 2;
    cm.setOption('mode', editorModeFor(track));
    cm.setOption('indentUnit', unit);
    cm.setOption('tabSize', unit);
  }
  function kindLabel(track) { return track.kind === 'html' ? 'HTML / CSS' : (track.kind === 'rust' ? 'Rust' : (track.kind === 'python' ? 'Python' : (track.kind === 'reading' ? '' : 'JavaScript'))); }
  /* Ctrl/⌘ + Enter = กดรัน (ทั้งใน CodeMirror และ textarea สำรอง) */
  /* ผ่านแล้วและยังไม่ได้แก้โค้ดต่อ = Ctrl/⌘ + Enter ไปข้อต่อไปเลย (ปุ่ม "ข้อต่อไป" เป็นปุ่มหลักตอนนั้น) */
  var passedCode = null;
  function runFromKeyboard() {
    if (nextBtn && nextBtn._action && passedCode !== null && getCode() === passedCode) { nextBtn._action(); return; }
    if (!runBtn.disabled && state.itemIndex >= 0) runBtn.click();
  }
  codeTextarea.addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); runFromKeyboard(); }
  });

  /* แถบสัญลักษณ์ (จอสัมผัส — CSS ซ่อนบนเครื่องที่มีเมาส์): แป้นมือถือต้องสลับหน้าหาวงเล็บ/เครื่องหมาย
     pointerdown + preventDefault = ตัวแก้ไม่เสียโฟกัส แป้นพิมพ์ไม่หุบ */
  var SYMBOL_SETS = {
    js: ['TAB', '(', ')', '{', '}', '[', ']', ';', '"', "'", '`', '=', '>', '.', ',', ':', '+', '-', '!', '&', '|', '$'],
    html: ['TAB', '<', '>', '/', '=', '"', "'", ':', ';', '#', '.', '-', '%', '(', ')', '{', '}', ',', '@'],
    rust: ['TAB', '&', ':', ';', '!', '{', '}', '(', ')', '[', ']', '<', '>', '"', "'", '=', '.', ',', '_', '-', '+', '*'],
    python: ['TAB', ':', '"', "'", '=', '#', '_', '(', ')', '[', ']', '{', '}', '.', ',', '+', '-', '*', '/', '%', '!', '<', '>']
  };
  function symbolSetFor(kind) { return SYMBOL_SETS[kind === 'dom' ? 'js' : kind] || SYMBOL_SETS.js; }
  function insertText(txt) {
    if (cm) { cm.replaceSelection(txt); cm.focus(); return; }
    var a = codeTextarea.selectionStart, b = codeTextarea.selectionEnd;
    codeTextarea.setRangeText(txt, a, b, 'end');
    codeTextarea.focus();
    saveDraft(state.trackId, state.itemIndex, getCode());
  }
  var symbolKind = null;
  function buildSymbols(kind) {
    if (!symbolBar || kind === symbolKind) return;
    symbolKind = kind;
    symbolBar.textContent = '';
    symbolSetFor(kind).forEach(function (sym) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn sm cx-sym';
      b.textContent = sym === 'TAB' ? '⇥' : sym;
      if (sym === 'TAB') b.setAttribute('data-tab', '');
      b.addEventListener('pointerdown', function (e) { e.preventDefault(); });
      b.addEventListener('click', function () {
        insertText(sym === 'TAB' ? (/^(rust|python)$/.test(trackById(state.trackId).kind) ? '    ' : '  ') : sym);
      });
      symbolBar.appendChild(b);
    });
    labelSymbolBar();
  }
  function labelSymbolBar() {
    if (!symbolBar) return;
    symbolBar.setAttribute('aria-label', t('symbolBar'));
    var tab = symbolBar.querySelector('[data-tab]');
    if (tab) tab.setAttribute('aria-label', t('tabKey'));
  }


  /* ตัวแสดงคำอธิบาย/โจทย์: ชื่อโค้ดในข้อความ → <code>, ข้อความตัดที่ " — " เป็นย่อหน้านำ + รายการ (เฉพาะคำอธิบาย) ·
     ทำที่ตัวแสดงผลอย่างเดียว จึงใช้กับแทร็กเสริมจาก R2 ได้เหมือนกัน (textContent/createElement ล้วน ไม่แทรก HTML ดิบ) */
  var CODE_WORDS = /^(let|const|var|if|else|elif|for|while|loop|function|def|return|fn|mut|match|struct|impl|break|continue|async|await|print|println|vec|String|bool|i32|f64|true|false|null|range|len|sum|append|push|class|import|display|flex|grid|gap|center|required|submit|click|value|textContent|innerHTML|classList|self)$/;
  var CODE_RE = new RegExp([
    '`[^`\\n]+`',
    '[fr]?"[^"\\n]*"',
    '</?[A-Za-z][^>\\s]*>',
    '[A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)*!?\\([^()\\n]*\\)',
    '\\.[A-Za-z_$][\\w$]*(?:\\([^()\\n]*\\))?',
    '[A-Za-z_$][\\w$]*(?:\\.[A-Za-z_$][\\w$]*)+',
    '[A-Za-z_$][\\w$]*\\[[^\\]\\n]*\\]',
    '[A-Za-z_-]+="[^"]*"',
    '(?:===|!==|>=|<=|\\+=|\\.\\.=?|->|&mut|&)(?=[\\s,)]|$)',
    '[{\\[(]\\s?[}\\])]',
    '@media\\b|[A-Za-z][\\w-]*:\\s?[\\w#.%-]+;?(?=[\\s,)—]|$)',
    '[A-Za-z_$][\\w$]*(?:/[A-Za-z_$][\\w$]*)+',
    '\\b[a-z]+(?:-[a-z]+)+\\b',
    '\\b[A-Za-z_$][\\w$]*\\b'
  ].join('|'), 'g');
  function appendWithCode(parent, text) {
    var last = 0, m;
    CODE_RE.lastIndex = 0;
    while ((m = CODE_RE.exec(text))) {
      var tok = m[0];
      if (/^[A-Za-z_$][\w$]*$/.test(tok) && !CODE_WORDS.test(tok)) continue;
      if (tok === 'real-time') continue; /* คำอังกฤษทั่วไป (HTML, Flexbox, Promise) ไม่ใช่โค้ด */
      if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
      var c = document.createElement('code');
      c.textContent = tok.charAt(0) === '`' ? tok.slice(1, -1) : tok;
      parent.appendChild(c);
      last = m.index + tok.length;
    }
    if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
  }
  function renderExplain(box, text, kind, split) {
    box.textContent = '';
    text = String(text == null ? '' : text);
    if (kind === 'reading') { box.textContent = text; return; }
    if (!split) {
      var p0 = document.createElement('p'); appendWithCode(p0, text); box.appendChild(p0); return;
    }
    var parts = text.split(/\s+—\s+|\s{2,}/).map(function (x) { return x.trim(); }).filter(Boolean);
    var lead = document.createElement('p'); lead.className = 'cx-lead';
    appendWithCode(lead, parts[0] || '');
    box.appendChild(lead);
    var rest = parts.slice(1);
    if (rest.length === 1) { var p1 = document.createElement('p'); appendWithCode(p1, rest[0]); box.appendChild(p1); }
    else if (rest.length > 1) {
      var ul = document.createElement('ul'); ul.className = 'cx-points';
      rest.forEach(function (r) { var li = document.createElement('li'); appendWithCode(li, r); ul.appendChild(li); });
      box.appendChild(ul);
    }
  }

  function getCode() { return cm ? cm.getValue() : codeTextarea.value; }
  function setCode(v) { if (cm) cm.setValue(v); else codeTextarea.value = v; }

  function initEditor() {
    if (window.CodeMirror && !cm) {
      cm = window.CodeMirror.fromTextArea(codeTextarea, {
        lineNumbers: true, mode: editorModeFor(trackById(state.trackId)), indentUnit: 2, tabSize: 2,
        matchBrackets: true, autoCloseBrackets: true, viewportMargin: Infinity, spellcheck: false, autocorrect: false, autocapitalize: false,
        extraKeys: {
          'Ctrl-Enter': runFromKeyboard, 'Cmd-Enter': runFromKeyboard,
          Tab: function (c) { if (c.somethingSelected()) c.indentSelected('add'); else c.execCommand('insertSoftTab'); },
          'Shift-Tab': function (c) { c.indentSelected('subtract'); }
        }
      });
      applyEditorSettings(trackById(state.trackId));
      cm.on('change', function () { saveDraft(state.trackId, state.itemIndex, getCode()); });
    }
  }
  /* CodeMirror โหลดผ่าน CDN แบบ async — ถ้าโหลดไม่ทันตอนหน้าเว็บพร้อม ให้ลองเช็คซ้ำเรื่อยๆ
     (ผู้เรียนพิมพ์ในกล่อง textarea ธรรมดาไปพลางๆ ได้ปกติ ไม่ต้องรอ ใช้งานได้จริงแม้ CDN ช้า/ล่ม) */
  var cmCheckCount = 0;
  var cmCheckTimer = setInterval(function () {
    cmCheckCount++;
    if (window.CodeMirror) { clearInterval(cmCheckTimer); initEditor(); }
    else if (cmCheckCount > 40) { clearInterval(cmCheckTimer); } /* เลิกลองหลัง ~20 วิ ใช้ textarea ต่อไป */
  }, 500);

  function applyI18n() {
    document.documentElement.lang = getUILang();
    document.title = t('pageTitle') + ' | Tanot';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.getAttribute('data-i18n')); });
    runBtn.textContent = runBtnLabel();
    labelSymbolBar();
    if (itemMenuBtn) {
      itemMenuBtn.setAttribute('aria-label', t('pickItem'));
      prevItemBtn.setAttribute('aria-label', t('prevItem')); prevItemBtn.title = t('prevItem');
      nextItemBtn.setAttribute('aria-label', t('nextItem')); nextItemBtn.title = t('nextItem');
    }
    renderGamifyBar();
  }

  /* ปุ่มหลักเปลี่ยนความหมายตาม kind ของแทร็ก: kind ปกติ = "รัน" โค้ด, kind 'reading' (แทร็กสาย
     อาชีพ ไม่มีโค้ดให้เขียน) = "ทำเครื่องหมายว่าอ่านแล้ว" เพื่อปลดล็อกหัวข้อถัดไป */
  function runBtnLabel() {
    var track = trackById(state.trackId);
    return track.kind === 'reading' ? t('markReadBtn') : t('runBtn');
  }

  function renderGamifyBar() {
    var xp = loadXp();
    var level = levelFromXp(xp);
    if (levelNumEl) levelNumEl.textContent = String(level);
    if (levelTitleEl) levelTitleEl.textContent = levelTitle(level);
    if (xpFillEl) xpFillEl.style.width = Math.round((xpIntoLevel(xp) / XP_PER_LEVEL) * 100) + '%';
    var streak = loadStreak();
    if (streakCountEl) streakCountEl.textContent = String(streak.count);
    if (badgeRowEl) {
      var earned = loadBadges();
      badgeRowEl.innerHTML = '';
      BADGE_DEFS.forEach(function (def) {
        var b = document.createElement('div');
        b.className = 'cx-badge' + (earned.indexOf(def.id) !== -1 ? ' earned' : '');
        b.textContent = def.icon;
        b.title = badgeLabel(def);
        badgeRowEl.appendChild(b);
      });
    }
  }

  /* คิวขึ้น toast ทีละอัน (แจ้งเลเวลอัป/เหรียญตราใหม่/จบแทร็ก) — กันข้อความซ้อนกันเวลามีหลาย
     event เกิดพร้อมกันในการผ่านครั้งเดียว (เช่น ผ่านข้อสุดท้ายของแทร็ก + ได้เหรียญตรา + เลเวลอัป) */
  var toastQueueState = [];
  var toastBusy = false;
  function showToastQueue(items) {
    if (!items || !items.length) return;
    toastQueueState = toastQueueState.concat(items);
    if (!toastBusy) processToastQueue();
  }
  function processToastQueue() {
    if (!toastQueueState.length) { toastBusy = false; return; }
    toastBusy = true;
    var item = toastQueueState.shift();
    var el = document.createElement('div');
    el.className = 'cx-toast';
    if (item.icon === '⭐') {
      el.innerHTML = '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-star"/></svg>';
      el.appendChild(document.createTextNode(item.text));
    } else {
      el.textContent = item.icon + ' ' + item.text;
    }
    if (toastWrap) toastWrap.appendChild(el);
    setTimeout(function () {
      el.classList.add('leaving');
      setTimeout(function () { el.remove(); processToastQueue(); }, 300);
    }, 2200);
  }

  /* confetti — ก็อปแพทเทิร์นจาก typing.js (spawnConfetti) ปรับสีให้เข้าธีมฟ้า-ฟ้าอมเขียวของหน้านี้ */
  var CONFETTI_COLORS = ['var(--ome-chart-1)', 'var(--ome-chart-2)', 'var(--ome-chart-3)', 'var(--ome-chart-4)', 'var(--ome-chart-5)'];
  function spawnConfetti() {
    if (!confettiLayer) return;
    confettiLayer.innerHTML = '';
    for (var i = 0; i < 18; i++) {
      var piece = document.createElement('span');
      piece.className = 'cx-confetti-piece';
      piece.style.left = Math.round(Math.random() * 100) + '%';
      piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      piece.style.animationDuration = (900 + Math.random() * 700) + 'ms';
      piece.style.animationDelay = Math.round(Math.random() * 200) + 'ms';
      confettiLayer.appendChild(piece);
    }
  }

  function awardForPass(progress, viaSolution) {
    var track = trackById(state.trackId);
    var xp = loadXp();
    var prevLevel = levelFromXp(xp);
    var gain = xpForPass(viaSolution);
    xp += gain;
    var trackJustCompleted = trackCompleted(track, progress);
    if (trackJustCompleted) xp += XP_PER_TRACK_BONUS;
    if (window.LearnCore) window.LearnCore.award('coding', gain + (trackJustCompleted ? XP_PER_TRACK_BONUS : 0));
    saveXp(xp);
    var streak = bumpStreak();
    var newBadges = checkAwardBadges(progress, streak);
    var newLevel = levelFromXp(xp);
    renderGamifyBar();

    var toastQueue = [];
    if (trackJustCompleted) {
      toastQueue.push({ icon: '', text: t('toastTrackDone', { track: getUILang() === 'en' ? track.labelEn : track.label }) });
    }
    newBadges.forEach(function (id) {
      var def = null;
      for (var i = 0; i < BADGE_DEFS.length; i++) if (BADGE_DEFS[i].id === id) { def = BADGE_DEFS[i]; break; }
      if (def) toastQueue.push({ icon: def.icon, text: t('toastBadge', { badge: badgeLabel(def) }) });
    });
    if (newLevel > prevLevel) toastQueue.push({ icon: '⭐', text: t('toastLevelUp', { level: newLevel, title: levelTitle(newLevel) }) });
    showToastQueue(toastQueue);
  }

  /* จัดกลุ่มแทร็กในเมนู hamburger ตาม id/kind — ไม่ต้องเติม field ใหม่ในแต่ละ track object
     (derive จากข้อมูลที่มีอยู่แล้ว) ลำดับกลุ่มเรียงตามลำดับที่พบครั้งแรกใน TRACKS array */
  function trackGroupLabel(tr) {
    if (tr.id === 'career-path') return { th: 'สายอาชีพ', en: 'Career Path' };
    if (tr.id.indexOf('project-') === 0) return { th: 'โปรเจกต์จบคอร์ส', en: 'Capstone Projects' };
    if (tr.kind === 'rust') return { th: 'Rust', en: 'Rust' };
    if (tr.kind === 'python') return { th: 'Python', en: 'Python' };
    if (tr.kind === 'html') return { th: 'HTML / CSS', en: 'HTML / CSS' };
    if (tr.id === 'js-dom' || tr.id === 'js-events-forms' || tr.id === 'js-async' || tr.id === 'js-localstorage') {
      return { th: 'JavaScript ขั้นสูง', en: 'Advanced JavaScript' };
    }
    return { th: 'JavaScript พื้นฐาน', en: 'JavaScript Basics' };
  }

  function closeTrackMenu() {
    trackMenuPanel.classList.remove('open');
    trackMenuBtn.classList.remove('open', 'on');
    trackMenuBtn.setAttribute('aria-expanded', 'false');
  }
  function toggleTrackMenu() {
    var opening = !trackMenuPanel.classList.contains('open');
    if (opening) renderTrackTabs(); /* รีเฟรชตัวเลขความคืบหน้าทุกครั้งที่เปิดเมนู */
    trackMenuPanel.classList.toggle('open', opening);
    trackMenuBtn.classList.toggle('open', opening); trackMenuBtn.classList.toggle('on', opening);
    trackMenuBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
  }
  trackMenuBtn.addEventListener('click', function (e) { e.stopPropagation(); if (typeof closeItemMenu === 'function') closeItemMenu(); toggleTrackMenu(); });
  trackMenuPanel.addEventListener('click', function (e) { e.stopPropagation(); });
  document.addEventListener('click', function () { closeTrackMenu(); });
  window.addEventListener('tanot:coding-tracks', function () { renderTrackTabs(); });

  function renderTrackTabs() {
    var lang = getUILang();
    var track = trackById(state.trackId);
    currentTrackLabel.textContent = lang === 'en' ? track.labelEn : track.label;

    trackMenuPanel.innerHTML = '';
    var progressAll = loadProgress();
    var lastGroup = null;
    TRACKS.forEach(function (tr) {
      var group = trackGroupLabel(tr);
      var groupText = lang === 'en' ? group.en : group.th;
      if (groupText !== lastGroup) {
        var groupEl = document.createElement('div');
        groupEl.className = 'cx-track-group-label';
        groupEl.textContent = groupText;
        trackMenuPanel.appendChild(groupEl);
        lastGroup = groupText;
      }
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn ghost item cx-track-menu-item' + (tr.id === state.trackId ? ' active' : '');
      var btnLabel = document.createElement('span');
      btnLabel.textContent = lang === 'en' ? tr.labelEn : tr.label;
      var passedCount = 0;
      tr.exercises.forEach(function (ex, i) { if (progressAll[progressKey(tr.id, i + 1)]) passedCount++; });
      var prog = document.createElement('span');
      prog.className = 'cx-track-prog' + (passedCount === tr.exercises.length ? ' done' : '');
      prog.textContent = passedCount === tr.exercises.length ? '✓' : passedCount + '/' + tr.exercises.length;
      btn.appendChild(btnLabel); btn.appendChild(prog);
      btn.addEventListener('click', function () { selectTrack(tr.id); closeTrackMenu(); });
      trackMenuPanel.appendChild(btn);
    });
  }

  function renderItemList() {
    var track = trackById(state.trackId);
    var progress = loadProgress();
    var passedNow = 0;
    track.exercises.forEach(function (ex, i) { if (progress[progressKey(track.id, i + 1)]) passedNow++; });
    if (trackProgressText) trackProgressText.textContent = t('progressOf', { done: passedNow, total: track.exercises.length });
    if (trackProgressFill) trackProgressFill.style.width = Math.round((passedNow / track.exercises.length) * 100) + '%';
    if (reviewBtn) reviewBtn.style.display = passedExercises().length ? 'inline-flex' : 'none';
    renderItemNav(track, progress);
  }

  /* แถบ ‹ [เลือกข้อ] › ในแถบบน (ทุกจอ) — แทนรายการข้อทางซ้ายเดิม */
  function itemLabel(track, idx) { return idx === 0 ? t('conceptLabel') : idx + '. ' + track.exercises[idx - 1].title; }
  function renderItemNav(track, progress) {
    if (!itemMenuBtn) return;
    itemMenuLabel.textContent = itemLabel(track, state.itemIndex);
    itemMenuPanel.innerHTML = '';
    for (var idx = 0; idx <= track.exercises.length; idx++) {
      var b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'menuitem');
      b.className = 'btn ghost item cx-track-menu-item' + (idx === state.itemIndex ? ' active' : '');
      b.setAttribute('data-item', String(idx));
      var lab = document.createElement('span'); lab.textContent = itemLabel(track, idx); b.appendChild(lab);
      if (idx > 0 && progress[progressKey(track.id, idx)]) b.insertAdjacentHTML('beforeend', '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-circle-check"/></svg>');
      itemMenuPanel.appendChild(b);
    }
    prevItemBtn.disabled = state.itemIndex <= 0;
    nextItemBtn.disabled = state.itemIndex >= track.exercises.length;
  }
  function closeItemMenu() {
    if (!itemMenuPanel) return;
    itemMenuPanel.classList.remove('open');
    itemMenuBtn.classList.remove('open', 'on');
    itemMenuBtn.setAttribute('aria-expanded', 'false');
  }
  if (itemMenuBtn) {
    itemMenuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      var opening = !itemMenuPanel.classList.contains('open');
      closeTrackMenu();
      itemMenuPanel.classList.toggle('open', opening);
      itemMenuBtn.classList.toggle('open', opening); itemMenuBtn.classList.toggle('on', opening);
      itemMenuBtn.setAttribute('aria-expanded', opening ? 'true' : 'false');
      if (opening) { var act = itemMenuPanel.querySelector('.active'); if (act) { act.scrollIntoView({ block: 'nearest' }); act.focus(); } }
    });
    itemMenuPanel.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('[data-item]');
      if (!b) return;
      closeItemMenu();
      selectItem(parseInt(b.getAttribute('data-item'), 10) || 0);
      itemMenuBtn.focus();
    });
    document.addEventListener('click', closeItemMenu);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && itemMenuPanel.classList.contains('open')) { closeItemMenu(); itemMenuBtn.focus(); }
    });
    prevItemBtn.addEventListener('click', function () { if (state.itemIndex > 0) selectItem(state.itemIndex - 1); });
    nextItemBtn.addEventListener('click', function () { if (state.itemIndex < trackById(state.trackId).exercises.length) selectItem(state.itemIndex + 1); });
  }

  function selectTrack(trackId) {
    state.trackId = trackId;
    state.itemIndex = 0;
    renderTrackTabs();
    renderItemList();
    var track = trackById(trackId);
    applyEditorSettings(track);
    selectItem(0);
  }

  function selectItem(idx) {
    state.itemIndex = idx;
    passedCode = null;
    saveLastPos(state.trackId, idx);
    renderItemList();
    var track = trackById(state.trackId);
    resultBanner.style.display = 'none';
    resultBanner.className = 'cx-result-banner';
    testsPanel.style.display = 'none';
    outputLog.innerHTML = '';
    var isHtml = track.kind === 'html';
    var isDom = track.kind === 'dom';
    var isReading = track.kind === 'reading';
    var isRust = track.kind === 'rust';
    var isPy = track.kind === 'python';
    htmlPreviewWrap.style.display = (isHtml || isDom) ? 'block' : 'none';
    outputPanel.style.display = (isHtml || isReading) ? 'none' : 'block'; /* คอนโซล log ไม่เกี่ยวกับแทร็ก HTML/reading เลย ซ่อนไปเลยแทนโชว์เปล่าๆ — DOM ยังโชว์ต่อ เผื่อ debug ด้วย console.log */
    if (openFullBtn) openFullBtn.style.display = isHtml ? 'inline-flex' : 'none'; /* แทร็ก DOM ไม่โชว์ปุ่มนี้ เพราะโค้ดที่พิมพ์เป็น JS ไม่ใช่ HTML แบบ standalone ที่เปิดตรงๆ ได้ */
    if (cxWork) cxWork.classList.toggle('solo', isReading); /* reading ไม่มีตัวแก้ → โจทย์เต็มความกว้าง */
    if (editorWrapEl) editorWrapEl.style.display = isReading ? 'none' : 'block'; /* แทร็ก reading (สายอาชีพ) ไม่มีโค้ดให้เขียน ซ่อนกล่องแก้ไขทั้งหมด */
    runBtn.textContent = runBtnLabel();
    var outKey = isRust ? 'outputLabelRust' : (isPy ? 'outputLabelPy' : 'outputLabel');
    outputLabel.setAttribute('data-i18n', outKey);
    outputLabel.textContent = t(outKey);
    buildSymbols(track.kind);
    if (rustHint) { rustHint.style.display = 'none'; rustHint.textContent = ''; }
    if (langChipEl) langChipEl.textContent = kindLabel(track);
    updateNextBtn();
    renderHints();
    if (isPy && isWideScreen()) pyEnsure().catch(function () {}); /* จอใหญ่โหลด Python รอไว้ก่อน (มือถือโหลดตอนกดรัน เพื่อไม่กินเน็ตโดยไม่ตั้งใจ) */

    var drafts = loadDrafts();
    var draftKey = progressKey(state.trackId, idx);

    if (idx === 0) {
      itemHeading.textContent = t('conceptLabel');
      renderExplain(instructionsBox, track.concept.explain, track.kind, true);
      setCode(isReading ? '' : (drafts[draftKey] !== undefined ? drafts[draftKey] : track.concept.example));
    } else {
      var ex = track.exercises[idx - 1];
      itemHeading.textContent = t('exerciseTitle', { n: idx }) + ': ';
      var exTitle = document.createElement('span'); exTitle.setAttribute('data-i18n-skip', ''); exTitle.textContent = ex.title; itemHeading.appendChild(exTitle);
      if (isReading) instructionsBox.textContent = ex.content; else renderExplain(instructionsBox, ex.instructions, track.kind, false);
      setCode(isReading ? '' : (drafts[draftKey] !== undefined ? drafts[draftKey] : ex.starter));
    }
    if (isHtml) updateHtmlPreview();
    else if (isDom) updateDomPreviewIdle();
  }

  /* คำใบ้ 3 ระดับ (ทางเลือก): exercise.hints = ['ทิศทาง', 'โครงโค้ด', 'เกือบเฉลย'] — กดทีละขั้น
     ข้อที่ไม่มี hints จะไม่โชว์ปุ่ม จึงเติมทีละข้อได้เรื่อยๆ ไม่กระทบข้ออื่น (เก็บแค่ในหน้าจอ ไม่ลง localStorage) */
  var hintsShown = {};
  var failedRuns = {};
  /* ปุ่ม "ดูเฉลย": โผล่ตามกฎ solutionUnlocked (ดูหัวไฟล์ส่วนเฉลย) · กดแล้วถามยืนยัน → ใส่เฉลยลงตัวแก้ (ย้อนด้วย Ctrl+Z / รีเซ็ต) */
  function renderSolutionBtn(track, ex, hkey, shown) {
    if (!solutionBtn) return;
    var fails = triesOf(hkey).f;
    var show = !!ex && track.kind !== 'reading' && solutionUnlocked(ex, fails, shown);
    solutionBtn.style.display = show ? 'inline-flex' : 'none';
  }
  if (solutionBtn) solutionBtn.addEventListener('click', async function () {
    var track = trackById(state.trackId);
    var ex = state.itemIndex > 0 ? track.exercises[state.itemIndex - 1] : null;
    if (!ex || !ex.solution) return;
    var ok = window.tanotConfirm ? await window.tanotConfirm(t('solutionConfirm'), { okLabel: t('solutionOk') }) : true;
    if (!ok) return;
    var key = progressKey(state.trackId, state.itemIndex);
    bumpTries(key, { solution: true });
    setCode(ex.solution);
    saveDraft(state.trackId, state.itemIndex, ex.solution);
    if (track.kind === 'html') updateHtmlPreview();
    resultBanner.textContent = t('solutionApplied');
    resultBanner.className = 'cx-result-banner';
    resultBanner.style.display = 'block';
  });
  function renderHints() {
    if (!hintBtn || !hintBox) return;
    var track = trackById(state.trackId);
    var ex = state.itemIndex > 0 ? track.exercises[state.itemIndex - 1] : null;
    var hints = (ex && track.kind !== 'reading' && ex.hints) || null;
    hintBox.innerHTML = '';
    var hkey = progressKey(track.id, state.itemIndex);
    var shown = hintsShown[hkey] || 0;
    /* ปุ่มคำใบ้โผล่หลังรันไม่ผ่านครั้งแรก (ให้ลองเองก่อน) — เปิดคำใบ้ไปแล้วก็ยังโชว์ต่อ */
    renderSolutionBtn(track, ex, hkey, shown, hints ? hints.length : 0);
    if (!hints || !hints.length || (!shown && !failedRuns[hkey])) { hintBtn.style.display = 'none'; hintBox.style.display = 'none'; return; }
    hintBtn.style.display = 'inline-flex';
    hintBtn.disabled = shown >= hints.length;
    hintBtn.textContent = shown >= hints.length ? t('hintsAllUsed') : t('hintBtn', { n: shown, total: hints.length });
    for (var i = 0; i < shown; i++) {
      var row = document.createElement('div');
      row.className = 'cx-hint-item';
      row.setAttribute('data-i18n-skip', ''); /* คำใบ้เป็นเนื้อหาบทเรียน (ไทยล้วน) */
      row.textContent = (i + 1) + '. ' + hints[i];
      hintBox.appendChild(row);
    }
    hintBox.style.display = shown ? 'block' : 'none';
  }
  if (hintBtn) hintBtn.addEventListener('click', function () {
    var key = progressKey(state.trackId, state.itemIndex);
    hintsShown[key] = (hintsShown[key] || 0) + 1;
    renderHints();
  });

  /* ทบทวนข้อเก่า: สุ่มข้อที่เคยผ่านแล้ว (ไม่นับแทร็ก reading) — ผ่านซ้ำไม่ให้ XP ซ้ำอยู่แล้ว */
  function passedExercises() {
    var progress = loadProgress(), list = [];
    TRACKS.forEach(function (tr) {
      if (tr.kind === 'reading') return;
      tr.exercises.forEach(function (ex, i) { if (progress[progressKey(tr.id, i + 1)]) list.push({ trackId: tr.id, idx: i + 1 }); });
    });
    return list;
  }
  if (reviewBtn) reviewBtn.addEventListener('click', function () {
    var list = passedExercises().filter(function (p) { return !(p.trackId === state.trackId && p.idx === state.itemIndex); });
    if (!list.length) list = passedExercises();
    if (!list.length) return;
    var pick = list[Math.floor(Math.random() * list.length)];
    selectTrack(pick.trackId);
    selectItem(pick.idx);
  });

  /* ปุ่ม "ข้อต่อไป/แทร็กถัดไป" โผล่เมื่อข้อปัจจุบันผ่านแล้ว — ไม่ต้องกลับไปหาในรายการด้านข้าง */
  function updateNextBtn() {
    if (!nextBtn) return;
    var track = trackById(state.trackId);
    var idx = state.itemIndex;
    var passed = idx > 0 && !!loadProgress()[progressKey(track.id, idx)];
    nextBtn.style.display = 'none';
    nextBtn._action = null;
    nextBtn.classList.remove('primary');
    runBtn.classList.add('primary');
    if (!passed) return;
    if (idx < track.exercises.length) {
      nextBtn.textContent = t('nextExercise');
      nextBtn._action = function () { selectItem(idx + 1); };
    } else {
      var ti = TRACKS.indexOf(track);
      if (ti >= TRACKS.length - 1) return;
      var nextTrack = TRACKS[ti + 1];
      nextBtn.textContent = t('nextTrack');
      nextBtn._action = function () { selectTrack(nextTrack.id); };
    }
    nextBtn.style.display = 'inline-flex';
    nextBtn.classList.add('primary');
    runBtn.classList.remove('primary');
  }
  if (nextBtn) nextBtn.addEventListener('click', function () { if (nextBtn._action) nextBtn._action(); });

  /* รีเซ็ตโค้ดกลับเป็นโค้ดตั้งต้นของข้อนี้ — กดสองครั้งเพื่อยืนยัน กันลบงานที่พิมพ์ไว้โดยไม่ตั้งใจ */
  if (resetBtn) {
    resetBtn.addEventListener('click', function () {
      if (!resetBtn._armed) {
        resetBtn._armed = true;
        resetBtn.textContent = t('resetConfirm');
        clearTimeout(resetBtn._timer);
        resetBtn._timer = setTimeout(function () { resetBtn._armed = false; resetBtn.textContent = t('resetBtn'); }, 3000);
        return;
      }
      clearTimeout(resetBtn._timer);
      resetBtn._armed = false;
      resetBtn.textContent = t('resetBtn');
      var track = trackById(state.trackId);
      var original = state.itemIndex === 0 ? track.concept.example : track.exercises[state.itemIndex - 1].starter;
      setCode(original || '');
      saveDraft(state.trackId, state.itemIndex, original || '');
      if (track.kind === 'html') updateHtmlPreview();
    });
  }

  function updateHtmlPreview() {
    /* sandbox="allow-scripts" ไม่มี allow-same-origin -> iframe อยู่คนละ origin (opaque) เข้าถึง
       cookie/localStorage ของหน้าเว็บหลักไม่ได้ — ฝั่ง parent ก็อ่าน contentDocument กลับไม่ได้
       เช่นกัน (ตั้งใจ) การตรวจแบบฝึกหัด HTML จึงใช้ DOMParser แยกต่างหาก ไม่ใช้ iframe นี้เลย */
    htmlPreview.srcdoc = getCode();
  }

  /* โชว์สถานะเริ่มต้นของ DOM (ก่อนกดรัน) ในพรีวิว — ใช้ domSpec ของแบบฝึกหัด/คำอธิบายปัจจุบัน
     เฉยๆ ยังไม่รันโค้ดอะไรทั้งนั้น (แค่ให้เห็นจุดตั้งต้นก่อนโค้ดจะเปลี่ยนอะไร) เป็น static HTML ล้วน
     ไม่มีสคริปต์เลย ปลอดภัย 100% */
  function updateDomPreviewIdle() {
    var track = trackById(state.trackId);
    var item = state.itemIndex === 0 ? track.concept : track.exercises[state.itemIndex - 1];
    htmlPreview.srcdoc = domSpecToHtml(item.domSpec, item.previewCss);
  }

  /* รันโค้ด JS ของผู้เรียนกับ "DOM จำลอง" ใน Web Worker แยก (dom-runner-worker.js) — เหตุผลที่ไม่ใช้
     iframe จริงรันโค้ดตรงๆ (ลองแล้วเจอปัญหาจริง: ลูปไม่รู้จบในสคริปต์ของ sandboxed iframe บล็อก
     event loop ของหน้าเว็บหลักไปด้วย ทำให้ตั้ง timeout ฝั่ง parent ไม่ได้ผล) ดูรายละเอียดที่หัวไฟล์
     dom-runner-worker.js — โครงสร้าง Promise/timeout/terminate เหมือน runJsCode() ทุกประการ */
  var domJobSeq = 0;
  function runDomCode(domSpec, jsCode, tests, preActions, previewCss) {
    return new Promise(function (resolve) {
      var worker;
      try { worker = new Worker('./dom-runner-worker.js'); }
      catch (e) { resolve({ runtimeError: 'สร้าง Worker ไม่สำเร็จ: ' + (e && e.message ? e.message : e) }); return; }
      var jobId = ++domJobSeq;
      var done = false;
      var timer = setTimeout(function () {
        if (done) return;
        done = true;
        worker.terminate();
        resolve({ timeout: true });
      }, RUN_TIMEOUT_MS);
      worker.onmessage = function (e) {
        if (!e.data || e.data.jobId !== jobId || done) return;
        done = true;
        clearTimeout(timer);
        worker.terminate();
        resolve(e.data);
      };
      worker.onerror = function (e) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        worker.terminate();
        resolve({ runtimeError: (e && e.message) || 'เกิดข้อผิดพลาดไม่ทราบสาเหตุ' });
      };
      worker.postMessage({ jobId: jobId, domSpec: domSpec, code: jsCode, tests: tests || [], preActions: preActions || [], previewCss: previewCss });
    });
  }

  function renderOutput(logs) {
    outputLog.innerHTML = '';
    if (!logs || !logs.length) {
      var empty = document.createElement('div');
      empty.className = 'cx-output-empty';
      empty.textContent = t('noOutput');
      outputLog.appendChild(empty);
      return;
    }
    logs.forEach(function (l) {
      var line = document.createElement('div');
      line.className = 'cx-output-line';
      line.textContent = l;
      outputLog.appendChild(line);
    });
  }

  /* ข้อตรวจที่ไม่ผ่าน: บอก "ควรได้ / ได้" ถ้ารู้ค่า (ผลพิมพ์ console.log/stdout, ค่าที่ฟังก์ชันคืน)
     results[i] ตรงกับ tests[i] เสมอ (ตัวตรวจทุกตัว map ตามลำดับ tests) */
  function clip(s, n) { s = String(s); return s.length > n ? s.slice(0, n) + '…' : s; }
  function testDetail(test, r, logs) {
    if (!test || r.pass) return null;
    if (test.type === 'log-includes' || test.type === 'log-equals') {
      var lines = (logs || []).filter(function (l) { return String(l).trim() !== ''; });
      return { expected: String(test.expected), got: lines.length ? clip(lines.slice(-3).join(' · '), 160) : t('noLogs') };
    }
    if (test.type === 'call') {
      var got = r.error ? r.error : (r.actual === undefined ? 'undefined' : JSON.stringify(r.actual));
      return { expected: JSON.stringify(test.expected), got: clip(got, 160) };
    }
    return null;
  }
  function renderTests(results, tests, logs) {
    if (!results || !results.length) { testsPanel.style.display = 'none'; return; }
    testsPanel.style.display = 'block';
    testsList.innerHTML = '';
    results.forEach(function (r, i) {
      var row = document.createElement('div');
      row.className = 'cx-test-row ' + (r.pass ? 'pass' : 'fail');
      row.innerHTML = '<svg class="ome-icon" aria-hidden="true"><use href="icons.svg#i-' + (r.pass ? 'circle-check' : 'circle-x') + '"/></svg>';
      var body = document.createElement('div'); body.className = 'cx-test-body';
      var lbl = document.createElement('span'); lbl.setAttribute('data-i18n-skip', ''); lbl.textContent = r.label; body.appendChild(lbl); /* คำอธิบายข้อตรวจเป็นเนื้อหาบทเรียน */
      var d = testDetail(tests && tests[i], r, logs);
      if (d) {
        var dl = document.createElement('dl'); dl.className = 'cx-test-diff';
        [[t('expectedLabel'), d.expected], [t('gotLabel'), d.got]].forEach(function (pair) {
          var dt = document.createElement('dt'); dt.textContent = pair[0];
          var dd = document.createElement('dd'); dd.setAttribute('data-i18n-skip', ''); dd.textContent = pair[1];
          dl.appendChild(dt); dl.appendChild(dd);
        });
        body.appendChild(dl);
      }
      row.appendChild(body);
      testsList.appendChild(row);
    });
  }

  /* แสดงผลการรัน Rust: ปัญหาเครือข่าย → แบนเนอร์, คอมไพล์/รันไม่ผ่าน → error + คำใบ้ (ไม่แสดงผลตรวจ
     เพราะแดงทั้งแผงไม่ช่วยอะไร), รันผ่าน → stdout + ผลตรวจตามปกติ */
  function showRustResult(res, code, ex) {
    var netKey = res.networkError ? 'rustNetworkErr' : (res.rateLimited ? 'rustBusyErr' : (res.timeout ? 'rustTimeout' : null));
    if (netKey) {
      renderOutput([]);
      resultBanner.textContent = t(netKey);
      resultBanner.className = 'cx-result-banner fail';
      resultBanner.style.display = 'block';
      return;
    }
    var stdoutLines = String(res.stdout || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
    renderOutput(stdoutLines === '' ? [] : stdoutLines.split('\n'));
    if (!res.success) {
      var errText = cleanRustStderr(res.stderr);
      if (errText.length > 3000) errText = errText.slice(0, 3000) + '\n…';
      if (errText) {
        var errEl = document.createElement('div');
        errEl.className = 'cx-output-line err';
        errEl.textContent = errText;
        outputLog.appendChild(errEl);
      }
      var hint = rustHintFor(errText);
      if (hint && rustHint) {
        rustHint.textContent = t('hintTitle') + ': ' + hint;
        rustHint.style.display = 'block';
      }
      if (ex) {
        handlePassFail(false);
        resultBanner.textContent = t('compileFailed');
      }
      return;
    }
    if (!ex) return; /* หน้าคำอธิบาย: ดูผลลัพธ์เฉยๆ ไม่มีข้อตรวจ */
    var results = checkRustTests(code, res.stdout, ex.tests);
    renderTests(results, ex.tests, stdoutLines === '' ? [] : stdoutLines.split(/\n/));
    handlePassFail(results.length > 0 && results.every(function (r) { return r.pass; }));
  }

  function isWideScreen() {
    var c = navigator.connection;
    return window.innerWidth > 820 && !(c && c.saveData);
  }
  /* ผลรัน Python: ติดต่อ/โหลดไม่ได้ → แบนเนอร์, timeout → ข้อความลูปไม่รู้จบ, error ของโค้ด → traceback + ไม่ผ่าน, ผ่านรัน → ตรวจ stdout */
  function showPyResult(res, code, ex) {
    if (res.loadError || res.timeout) {
      renderOutput([]);
      resultBanner.textContent = t(res.loadError ? 'pyLoadFailed' : 'timeoutMsg');
      resultBanner.className = 'cx-result-banner fail';
      resultBanner.style.display = 'block';
      return;
    }
    var stdoutLines = String(res.stdout || '').replace(/\r\n/g, '\n').replace(/\n$/, '');
    var lines = stdoutLines === '' ? [] : stdoutLines.split('\n');
    renderOutput(lines);
    if (!res.success) {
      var errText = cleanPyStderr(res.stderr);
      if (errText) {
        var errEl = document.createElement('div');
        errEl.className = 'cx-output-line err';
        errEl.textContent = errText;
        outputLog.appendChild(errEl);
      }
      if (ex) handlePassFail(false);
      return;
    }
    if (!ex) return;
    var results = checkPyTests(code, res.stdout, ex.tests);
    renderTests(results, ex.tests, lines);
    handlePassFail(results.length > 0 && results.every(function (r) { return r.pass; }));
  }

  function setBusy(b) {
    state.busy = b;
    runBtn.disabled = b;
    runBtn.textContent = b ? t('running') : runBtnLabel();
  }

  runBtn.addEventListener('click', async function () {
    if (state.busy) return;
    var track = trackById(state.trackId);

    if (track.kind === 'reading') {
      if (state.itemIndex === 0) return; /* หน้าภาพรวมไม่มีอะไรให้ "ทำเครื่องหมายว่าอ่านแล้ว" แยกจากการเลือกหัวข้อถัดไปเอง */
      handlePassFail(true);
      return;
    }

    var code = getCode();
    saveDraft(state.trackId, state.itemIndex, code);
    resultBanner.style.display = 'none';

    if (track.kind === 'html') {
      updateHtmlPreview();
      if (state.itemIndex > 0) {
        var ex = track.exercises[state.itemIndex - 1];
        var results = checkHtmlTests(code, ex.tests);
        renderTests(results);
        handlePassFail(results.every(function (r) { return r.pass; }));
      }
      return;
    }

    if (track.kind === 'dom') {
      if (state.itemIndex === 0) { updateDomPreviewIdle(); return; } /* หน้าคำอธิบายไม่มี tests ให้รัน แค่โชว์ base */
      var exd = track.exercises[state.itemIndex - 1];
      setBusy(true);
      outputLog.innerHTML = '<div class="cx-output-empty">' + t('running') + '</div>';
      var resd = await runDomCode(exd.domSpec, code, exd.tests, exd.preActions, exd.previewCss);
      setBusy(false);
      if (resd.timeout) {
        renderOutput([]);
        resultBanner.textContent = t('timeoutMsg');
        resultBanner.className = 'cx-result-banner fail';
        resultBanner.style.display = 'block';
        return;
      }
      renderOutput(resd.logs);
      if (resd.runtimeError) {
        var errLineD = document.createElement('div');
        errLineD.className = 'cx-output-line err';
        errLineD.textContent = '' + resd.runtimeError;
        outputLog.appendChild(errLineD);
      }
      if (resd.previewHtml !== undefined) htmlPreview.srcdoc = resd.previewHtml;
      renderTests(resd.testResults);
      handlePassFail(!resd.runtimeError && resd.testResults && resd.testResults.length > 0 && resd.testResults.every(function (r) { return r.pass; }));
      return;
    }

    if (track.kind === 'python') {
      var exp = state.itemIndex > 0 ? track.exercises[state.itemIndex - 1] : null;
      setBusy(true);
      testsPanel.style.display = 'none';
      outputLog.innerHTML = '<div class="cx-output-empty">' + t('pyStarting') + '</div>';
      var resp = await runPyCode(code, function (m) {
        var st = outputLog.firstChild;
        if (!st || !st.classList || !st.classList.contains('cx-output-empty')) return;
        st.textContent = m.total ? t('pyLoading', { mb: (m.loaded / 1048576).toFixed(1), total: Math.round(m.total / 1048576) }) : t('pyStarting');
      });
      setBusy(false);
      showPyResult(resp, code, exp);
      return;
    }

    if (track.kind === 'rust') {
      var exr = state.itemIndex > 0 ? track.exercises[state.itemIndex - 1] : null;
      setBusy(true);
      rustHint.style.display = 'none';
      testsPanel.style.display = 'none';
      outputLog.innerHTML = '<div class="cx-output-empty">' + t('compiling') + '</div>';
      var resr = await runRustCode(code);
      setBusy(false);
      showRustResult(resr, code, exr);
      return;
    }

    setBusy(true);
    outputLog.innerHTML = '<div class="cx-output-empty">' + t('running') + '</div>';
    var currentEx = state.itemIndex > 0 ? track.exercises[state.itemIndex - 1] : null;
    var res = await runJsCode(code, currentEx && currentEx.tests, currentEx && currentEx.settleMs);
    setBusy(false);

    if (res.timeout) {
      renderOutput([]);
      resultBanner.textContent = t('timeoutMsg');
      resultBanner.className = 'cx-result-banner fail';
      resultBanner.style.display = 'block';
      return;
    }
    renderOutput(res.logs);
    if (res.runtimeError) {
      var errLine = document.createElement('div');
      errLine.className = 'cx-output-line err';
      errLine.textContent = '' + res.runtimeError;
      outputLog.appendChild(errLine);
    }
    if (state.itemIndex > 0) {
      renderTests(res.testResults, currentEx && currentEx.tests, res.logs);
      handlePassFail(!res.runtimeError && res.testResults && res.testResults.length > 0 && res.testResults.every(function (r) { return r.pass; }));
    }
  });

  function handlePassFail(allPass) {
    if (state.itemIndex === 0) return;
    var progress = loadProgress();
    var key = progressKey(state.trackId, state.itemIndex);
    var alreadyPassed = !!progress[key];
    var tries = triesOf(key);
    if (allPass) {
      progress[key] = alreadyPassed ? progress[key] : (tries.s ? { passed: true, at: Date.now(), sol: 1 } : { passed: true, at: Date.now() });
      saveProgress(progress);
      passedCode = getCode();
      resultBanner.textContent = t('allPassed');
      resultBanner.className = 'cx-result-banner pass';
      renderItemList();
      updateNextBtn();
      if (!alreadyPassed) {
        awardForPass(progress, tries.s); spawnConfetti();
        if (tries.f > 0 || tries.s) {
          var trk = trackById(state.trackId);
          addCodingCard(makeCodingCard(trk, state.itemIndex, trk.exercises[state.itemIndex - 1], Date.now()));
        }
      }
    } else {
      bumpTries(key, { fail: true });
      var failN = testsList ? testsList.querySelectorAll('.cx-test-row.fail').length : 0;
      var totalN = testsList ? testsList.querySelectorAll('.cx-test-row').length : 0;
      resultBanner.textContent = (testsPanel.style.display !== 'none' && failN) ? t('notAllPassedN', { n: failN, total: totalN }) : t('notAllPassed');
      resultBanner.className = 'cx-result-banner fail';
      if (!failedRuns[key]) failedRuns[key] = true;
      renderHints();
    }
    resultBanner.style.display = 'block';
  }

  /* เปิดหน้า HTML ที่พิมพ์อยู่เป็นแท็บใหม่เต็มจอ — ใช้ Blob URL แทน data: URI ตรงๆ เพราะเบราว์เซอร์
     สมัยใหม่บางตัว (โดยเฉพาะบนมือถือ) เริ่มบล็อกการ navigate ไป data: URL ตรงๆ ด้วยเหตุผลความ
     ปลอดภัย แต่ blob: URL ยังเปิดผ่าน window.open ได้ปกติทุกเบราว์เซอร์ — เหมาะกับใช้ดูหน้าตาเว็บ
     ที่พิมพ์แบบเต็มจอจริงบนมือถือ (กรอบพรีวิวเล็กในหน้านี้อาจดูยากบนจอเล็ก) */
  if (openFullBtn) {
    openFullBtn.addEventListener('click', function () {
      /* บั๊กที่เจอจริง (ผู้ใช้รายงาน): เปิดแล้วภาษาไทยกลายเป็นตัวอักษรมั่วๆ ("เธชเธงเธฑเธชเธ”เธต")
         เพราะโค้ดที่ผู้เรียนพิมพ์เป็นแค่ชิ้นส่วน HTML (เช่น <h1>สวัสดี</h1>) ไม่มี <meta charset>
         ของตัวเอง เบราว์เซอร์เลยต้องเดา encoding เอง (เดาผิดเป็น Latin-1/Windows-1252 แทน UTF-8)
         แก้ 2 ชั้น: (1) ระบุ charset=utf-8 ตรงๆ ใน MIME type ของ Blob (2) แทรก <meta charset="utf-8">
         นำหน้าโค้ดเสมอถ้ายังไม่มี — กันไว้สองชั้นเผื่อบางเบราว์เซอร์ไม่อ่าน charset จาก Blob type */
      var code = getCode();
      var hasCharsetMeta = /<meta[^>]+charset/i.test(code);
      var fullHtml = hasCharsetMeta ? code : '<meta charset="utf-8">\n' + code;
      var blob = new Blob([fullHtml], { type: 'text/html;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      window.open(url, '_blank');
    });
  }

  window.OME_PAGE_LIVE_LANG = true;
  OME_LANG.onChange(function () { applyI18n(); renderTrackTabs(); renderItemList(); selectItem(state.itemIndex); });

  applyI18n();
  renderTrackTabs();
  selectTrack(state.trackId);
  if (lastPos && lastPos.item) selectItem(lastPos.item);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TRACKS: TRACKS, cleanExtra: cleanExtra, checkHtmlTests: checkHtmlTests, domSpecToHtml: domSpecToHtml, checkRustTests: checkRustTests, checkPyTests: checkPyTests, cleanPyStderr: cleanPyStderr, solutionUnlocked: solutionUnlocked, xpForPass: xpForPass, makeCodingCard: makeCodingCard, XP_PER_EXERCISE: XP_PER_EXERCISE, cleanRustStderr: cleanRustStderr, rustHintFor: rustHintFor };
}
})();
