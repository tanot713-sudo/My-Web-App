/* ══════════════════════════════════════════════════════════════════
   Tanot — coding-solutions.js
   เฉลยของแบบฝึกหัดแทร็กที่อยู่ใน repo (JS / HTML / DOM / Rust) — คีย์ = '<id แทร็ก>::<เลขข้อ เริ่ม 1>'
   coding.js ผสานเข้า exercise.solution ตอนโหลด (ปุ่ม "ดูเฉลย" แสดงเมื่อข้อมี solution)
   ทุกข้อต้องผ่านตัวตรวจจริงของหน้า — tests/coding-solutions.spec.js ไล่รันให้ (แทร็กเสริมจาก R2 มี solution ในข้อมูลเอง)
   ══════════════════════════════════════════════════════════════════ */
(function (root) {
'use strict';
var S = {};

/* ── JavaScript ── */
S['js-variables::1'] = 'let score = 10;\nconsole.log(score);';
S['js-variables::2'] = 'let count = 1;\ncount = count + 1;\ncount = count + 1;\nconsole.log(count);';
S['js-variables::3'] = 'const pi = 3.14;\nconsole.log(pi * 2);';
S['js-variables::4'] = 'let firstName = "สมชาย";\nlet lastName = "ใจดี";\nconsole.log(firstName + lastName);';

S['js-conditionals::1'] = 'let age = 20;\nif (age >= 18) {\n  console.log("ผู้ใหญ่");\n} else {\n  console.log("เด็ก");\n}';
S['js-conditionals::2'] = 'let num = 4;\nif (num % 2 === 0) {\n  console.log("เลขคู่");\n} else {\n  console.log("เลขคี่");\n}';
S['js-conditionals::3'] = 'let score = 85;\nif (score >= 80) {\n  console.log("A");\n} else if (score >= 60) {\n  console.log("B");\n} else {\n  console.log("C");\n}';
S['js-conditionals::4'] = 'let a = 9;\nlet b = 8;\nif (a > b) {\n  console.log("a มากกว่า");\n} else {\n  console.log("b มากกว่าหรือเท่ากับ");\n}';

S['js-loops::1'] = 'for (let i = 1; i <= 10; i++) {\n  console.log(i);\n}';
S['js-loops::2'] = 'let sum = 0;\nfor (let i = 1; i <= 5; i++) {\n  sum = sum + i;\n}\nconsole.log(sum);';
S['js-loops::3'] = 'let count = 3;\nwhile (count > 0) {\n  console.log(count);\n  count = count - 1;\n}';
S['js-loops::4'] = 'let num = 3;\nfor (let i = 1; i <= 5; i++) {\n  console.log(num * i);\n}';

S['js-functions::1'] = 'function sayHello() {\n  console.log("สวัสดี");\n}\nsayHello();';
S['js-functions::2'] = 'function square(n) {\n  return n * n;\n}\nconsole.log(square(5));';
S['js-functions::3'] = 'function add(a, b) {\n  return a + b;\n}\nconsole.log(add(3, 4));';
S['js-functions::4'] = 'function double(n) {\n  return n * 2;\n}\nlet result = double(5) + double(10);\nconsole.log(result);';

S['js-arrays::1'] = 'let fruits = ["แอปเปิ้ล", "กล้วย", "ส้ม"];\nconsole.log(fruits[1]);';
S['js-arrays::2'] = 'let numbers = [1, 2, 3];\nnumbers.push(4);\nnumbers.push(5);\nconsole.log(numbers.length);';
S['js-arrays::3'] = 'let colors = ["แดง", "เขียว", "น้ำเงิน"];\ncolors.push("เหลือง");\nfor (let i = 0; i < colors.length; i++) {\n  console.log(colors[i]);\n}';
S['js-arrays::4'] = 'let nums = [10, 20, 30];\nlet sum = 0;\nfor (let i = 0; i < nums.length; i++) {\n  sum = sum + nums[i];\n}\nconsole.log(sum);';

S['js-objects::1'] = 'let car = { brand: "Toyota", color: "แดง" };\nconsole.log(car.color);';
S['js-objects::2'] = 'let user = { name: "สมหญิง", score: 50 };\nuser.score = 100;\nconsole.log(user.score);';
S['js-objects::3'] = 'let book = { title: "นิยาย" };\nbook.pages = 200;\nconsole.log(book.pages);';
S['js-objects::4'] = 'let student = { name: "ปอ", grades: [80, 90, 70] };\nconsole.log(student.grades[1]);';

/* ── HTML / CSS ── */
S['html-basics::1'] = '<h1>ยินดีต้อนรับ</h1>';
S['html-basics::2'] = '<h1>ยินดีต้อนรับ</h1>\n<p>ยินดีที่ได้รู้จัก</p>';
S['html-basics::3'] = '<p>ข้อความนี้ <strong>สำคัญ</strong> มาก</p>';
S['html-basics::4'] = '<a href="https://www.google.com">ไปที่ Google</a>';

S['html-css::1'] = '<h1 style="color: red;">สวัสดี</h1>';
S['html-css::2'] = '<p style="background-color: yellow;">ข้อความนี้ควรมีพื้นหลังสีเหลือง</p>';
S['html-css::3'] = '<p style="font-size: 30px;">ข้อความนี้ควรตัวใหญ่ขึ้น</p>';
S['html-css::4'] = '<h1 style="text-align: center;">หัวข้อนี้ควรอยู่กึ่งกลาง</h1>';

S['html-flexbox::1'] = '<div style="display: flex;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n</div>';
S['html-flexbox::2'] = '<div style="display: flex; justify-content: center;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">กล่อง</div>\n</div>';
S['html-flexbox::3'] = '<div style="display: flex; height: 150px; align-items: center;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">กล่อง</div>\n</div>';
S['html-flexbox::4'] = '<div style="display: flex; gap: 16px;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n</div>';

S['html-grid::1'] = '<div style="display: grid;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n</div>';
S['html-grid::2'] = '<div style="display: grid; grid-template-columns: 1fr 1fr 1fr;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n  <div style="background:#17B26A;color:#fff;padding:10px;">3</div>\n</div>';
S['html-grid::3'] = '<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">\n  <div style="background:#2563EB;color:#fff;padding:10px;">1</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n</div>';
S['html-grid::4'] = '<div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 10px;">\n  <div id="wide" style="background:#2563EB;color:#fff;padding:10px; grid-column: span 2;">กว้างพิเศษ</div>\n  <div style="background:#06B6D4;color:#fff;padding:10px;">2</div>\n  <div style="background:#17B26A;color:#fff;padding:10px;">3</div>\n</div>';

S['html-responsive-forms::1'] = '<style>\n  .box { background: #2563EB; color: #fff; padding: 20px; }\n  @media (max-width: 600px) { .box { background: red; } }\n</style>\n<div class="box">กล่องนี้ควรเปลี่ยนสีตอนจอเล็ก</div>';
S['html-responsive-forms::2'] = '<label for="nameField">ชื่อ</label>\n<input type="text" id="nameField">';
S['html-responsive-forms::3'] = '<input type="email" placeholder="อีเมล" required>';
S['html-responsive-forms::4'] = '<select id="country">\n  <option>ไทย</option>\n  <option>ญี่ปุ่น</option>\n</select>';

/* ── DOM ── */
S['js-dom::1'] = 'document.getElementById("title").textContent = "สวัสดี DOM!";';
S['js-dom::2'] = 'document.getElementById("msg").style.color = "red";';
S['js-dom::3'] = 'document.getElementById("box").classList.add("active");';
S['js-dom::4'] = 'document.getElementById("btn").addEventListener("click", function () {\n  document.getElementById("result").textContent = "กดแล้ว!";\n});';

S['js-events-forms::1'] = 'document.getElementById("output").textContent = document.getElementById("nameInput").value;';
S['js-events-forms::2'] = 'document.getElementById("submitBtn").addEventListener("click", function () {\n  document.getElementById("result").textContent = document.getElementById("emailInput").value;\n});';
S['js-events-forms::3'] = 'document.getElementById("myForm").addEventListener("submit", function (e) {\n  e.preventDefault();\n  document.getElementById("status").textContent = "ส่งฟอร์มแล้ว!";\n});';
S['js-events-forms::4'] = 'document.getElementById("go").addEventListener("click", function () {\n  var first = document.getElementById("firstNameInput").value;\n  var last = document.getElementById("lastNameInput").value;\n  document.getElementById("fullName").textContent = first + last;\n});';

/* ── Async / localStorage ── */
S['js-async::1'] = 'function delay(ms) {\n  return new Promise(function (resolve) {\n    setTimeout(resolve, ms);\n  });\n}\ndelay(100).then(function () {\n  console.log("รอเสร็จแล้ว");\n});';
S['js-async::2'] = 'function fetchUser() {\n  return new Promise(function (resolve) {\n    setTimeout(function () {\n      resolve({ name: "สมชาย" });\n    }, 100);\n  });\n}\n\nasync function main() {\n  let user = await fetchUser();\n  console.log(user.name);\n}\nmain();';
S['js-async::3'] = 'function getNumber(n) {\n  return new Promise(function (resolve) {\n    setTimeout(function () {\n      resolve(n);\n    }, 50);\n  });\n}\n\nasync function main() {\n  let a = await getNumber(5);\n  let b = await getNumber(10);\n  console.log(a + b);\n}\nmain();';
S['js-async::4'] = 'function riskyTask() {\n  return new Promise(function (resolve, reject) {\n    setTimeout(function () {\n      reject("เกิดข้อผิดพลาด!");\n    }, 50);\n  });\n}\n\nasync function main() {\n  try {\n    await riskyTask();\n    console.log("สำเร็จ");\n  } catch (err) {\n    console.log("จับข้อผิดพลาดได้: " + err);\n  }\n}\nmain();';

S['js-localstorage::1'] = 'localStorage.setItem("username", "สมชาย");\nconsole.log(localStorage.getItem("username"));';
S['js-localstorage::2'] = 'localStorage.setItem("score", 100);\nlet saved = localStorage.getItem("score");\nconsole.log(Number(saved) + 1);';
S['js-localstorage::3'] = 'let user = { name: "สมหญิง", age: 30 };\nlocalStorage.setItem("user", JSON.stringify(user));\nlet raw = localStorage.getItem("user");\nlet loaded = JSON.parse(raw);\nconsole.log(loaded.name);';
S['js-localstorage::4'] = 'localStorage.setItem("temp", "ข้อมูลชั่วคราว");\nlocalStorage.removeItem("temp");\nconsole.log(localStorage.getItem("temp"));';

/* ── โปรเจกต์ ── */
S['project-landing-page::1'] = '<header style="display: flex; justify-content: space-between; padding: 16px; background: #1F2430; color: #fff;">\n  <div style="font-weight: 700;">MyBrand</div>\n</header>';
S['project-landing-page::2'] = '<section style="text-align: center; padding: 60px 20px;">\n  <h1>สร้างเว็บของคุณวันนี้</h1>\n  <p>เรียนเขียนโค้ดง่ายๆ ได้ที่นี่</p>\n  <button style="background: #2563EB; color: #fff; padding: 12px 24px; border: none; border-radius: 8px;">เริ่มเลย</button>\n</section>';
S['project-landing-page::3'] = '<div style="display: flex; gap: 16px; padding: 20px;">\n  <div style="flex: 1; background: #E8EFFE; padding: 16px; border-radius: 8px;">เร็ว</div>\n  <div id="card2" style="flex: 1; background: #E8EFFE; padding: 16px; border-radius: 8px;">ปลอดภัย</div>\n</div>';
S['project-landing-page::4'] = '<footer style="text-align: center; padding: 20px; color: #727C93;">\n  <p>ติดต่อเรา: contact@mybrand.com</p>\n</footer>';

S['project-todo-list::1'] = 'document.getElementById("addBtn").addEventListener("click", function () {\n  var li = document.createElement("li");\n  li.textContent = document.getElementById("taskInput").value;\n  document.getElementById("taskList").appendChild(li);\n});';
S['project-todo-list::2'] = 'document.getElementById("addBtn").addEventListener("click", function () {\n  var li = document.createElement("li");\n  li.textContent = document.getElementById("taskInput").value;\n  document.getElementById("taskList").appendChild(li);\n});';
S['project-todo-list::3'] = 'document.getElementById("doneBtn").addEventListener("click", function () {\n  document.getElementById("task1").classList.add("done");\n});';
S['project-todo-list::4'] = 'document.getElementById("delBtn").addEventListener("click", function () {\n  document.getElementById("task1").remove();\n});';

S['project-contact-form::1'] = 'document.getElementById("submitBtn").addEventListener("click", function () {\n  var email = document.getElementById("emailInput").value;\n  if (email === "") {\n    document.getElementById("errorMsg").textContent = "กรุณากรอกอีเมล";\n  }\n});';
S['project-contact-form::2'] = 'document.getElementById("submitBtn").addEventListener("click", function () {\n  var email = document.getElementById("emailInput").value;\n  if (!email.includes("@")) {\n    document.getElementById("errorMsg").textContent = "รูปแบบอีเมลไม่ถูกต้อง";\n  }\n});';
S['project-contact-form::3'] = 'document.getElementById("submitBtn").addEventListener("click", function () {\n  var email = document.getElementById("emailInput").value;\n  if (email === "" || !email.includes("@")) {\n    document.getElementById("errorMsg").textContent = "กรอกอีเมลให้ถูกต้อง";\n  } else {\n    document.getElementById("errorMsg").textContent = "ส่งสำเร็จ!";\n  }\n});';
S['project-contact-form::4'] = 'document.getElementById("submitBtn2").addEventListener("click", function () {\n  var name = document.getElementById("nameInput").value;\n  var email = document.getElementById("emailInput2").value;\n  if (name === "") {\n    document.getElementById("errorMsg2").textContent = "กรุณากรอกชื่อ";\n  } else if (!email.includes("@")) {\n    document.getElementById("errorMsg2").textContent = "อีเมลไม่ถูกต้อง";\n  } else {\n    document.getElementById("errorMsg2").textContent = "ส่งสำเร็จ!";\n  }\n});';

S['project-api-fetch::1'] = 'function fetchPosts() {\n  return new Promise(function (resolve) {\n    setTimeout(function () {\n      resolve([\n        { title: "โพสต์แรก" },\n        { title: "โพสต์ที่สอง" }\n      ]);\n    }, 100);\n  });\n}\n\nasync function main() {\n  let posts = await fetchPosts();\n  for (let i = 0; i < posts.length; i++) {\n    console.log(posts[i].title);\n  }\n}\nmain();';
S['project-api-fetch::2'] = 'function fetchUsers() {\n  return new Promise(function (resolve) {\n    setTimeout(function () {\n      resolve([\n        { name: "สมชาย", active: true },\n        { name: "สมหญิง", active: false },\n        { name: "สมศักดิ์", active: true }\n      ]);\n    }, 100);\n  });\n}\n\nasync function main() {\n  let users = await fetchUsers();\n  let activeUsers = users.filter(function (u) { return u.active; });\n  console.log(activeUsers.length);\n}\nmain();';
S['project-api-fetch::3'] = 'function fetchData() {\n  return new Promise(function (resolve, reject) {\n    setTimeout(function () {\n      reject("เซิร์ฟเวอร์ไม่ตอบสนอง");\n    }, 100);\n  });\n}\n\nasync function main() {\n  try {\n    let data = await fetchData();\n    console.log(data);\n  } catch (err) {\n    console.log("โหลดข้อมูลล้มเหลว: " + err);\n  }\n}\nmain();';
S['project-api-fetch::4'] = 'function fetchA() {\n  return new Promise(function (resolve) {\n    setTimeout(function () { resolve(5); }, 50);\n  });\n}\nfunction fetchB() {\n  return new Promise(function (resolve) {\n    setTimeout(function () { resolve(10); }, 50);\n  });\n}\n\nasync function main() {\n  let results = await Promise.all([fetchA(), fetchB()]);\n  console.log(results[0] + results[1]);\n}\nmain();';

/* ── Rust ── */
S['rust-variables::1'] = 'fn main() {\n    let score = 10;\n    println!("{}", score);\n}';
S['rust-variables::2'] = 'fn main() {\n    let mut count = 1;\n    count = count + 2;\n    println!("{}", count);\n}';
S['rust-variables::3'] = 'fn main() {\n    let x = 5;\n    let x = x * 2;\n    let x = x + 1;\n    println!("{}", x);\n}';
S['rust-variables::4'] = 'fn main() {\n    const PI: f64 = 3.14;\n    println!("{}", PI * 2.0);\n}';

S['rust-conditionals::1'] = 'fn main() {\n    let age = 20;\n    if age >= 18 {\n        println!("ผู้ใหญ่");\n    } else {\n        println!("เด็ก");\n    }\n}';
S['rust-conditionals::2'] = 'fn main() {\n    let num = 4;\n    if num % 2 == 0 {\n        println!("เลขคู่");\n    } else {\n        println!("เลขคี่");\n    }\n}';
S['rust-conditionals::3'] = 'fn main() {\n    let score = 85;\n    if score >= 80 {\n        println!("A");\n    } else if score >= 60 {\n        println!("B");\n    } else {\n        println!("C");\n    }\n}';
S['rust-conditionals::4'] = 'fn main() {\n    let day = 4;\n    match day {\n        1 => println!("จันทร์"),\n        2 => println!("อังคาร"),\n        3 => println!("พุธ"),\n        4 => println!("พฤหัสบดี"),\n        _ => println!("วันอื่น"),\n    }\n}';

S['rust-loops::1'] = 'fn main() {\n    for i in 1..=10 {\n        println!("{}", i);\n    }\n}';
S['rust-loops::2'] = 'fn main() {\n    let mut sum = 0;\n    for i in 1..=5 {\n        sum += i;\n    }\n    println!("{}", sum);\n}';
S['rust-loops::3'] = 'fn main() {\n    let mut count = 3;\n    while count > 0 {\n        println!("{}", count);\n        count -= 1;\n    }\n}';
S['rust-loops::4'] = 'fn main() {\n    let mut n = 0;\n    loop {\n        n += 1;\n        println!("{}", n);\n        if n == 3 {\n            break;\n        }\n    }\n}';
S['rust-loops::5'] = 'fn main() {\n    let mut product = 1;\n    for i in 1..=5 {\n        product *= i;\n    }\n    println!("{}", product);\n}';

S['rust-functions::1'] = 'fn say_hello() {\n    println!("สวัสดี");\n}\n\nfn main() {\n    say_hello();\n}';
S['rust-functions::2'] = 'fn square(n: i32) -> i32 {\n    n * n\n}\n\nfn main() {\n    println!("{}", square(5));\n}';
S['rust-functions::3'] = 'fn add(a: i32, b: i32) -> i32 {\n    a + b\n}\n\nfn main() {\n    println!("{}", add(3, 4));\n}';
S['rust-functions::4'] = 'fn double(n: i32) -> i32 {\n    n * 2\n}\n\nfn main() {\n    let result = double(5) + double(10);\n    println!("{}", result);\n}';

S['rust-ownership::1'] = 'fn main() {\n    let a = String::from("Rust");\n    let b = a.clone();\n    println!("{} {}", a, b);\n}';
S['rust-ownership::2'] = 'fn length(s: &String) -> usize {\n    s.len()\n}\n\nfn main() {\n    let word = String::from("hello");\n    let n = length(&word);\n    println!("{} {}", n, word);\n}';
S['rust-ownership::3'] = 'fn add_exclaim(s: &mut String) {\n    s.push_str("!");\n}\n\nfn main() {\n    let mut text = String::from("Rust");\n    add_exclaim(&mut text);\n    println!("{}", text);\n}';
S['rust-ownership::4'] = 'fn main() {\n    let x = 5;\n    let y = x + 1;\n    println!("{} {}", x, y);\n}';

S['rust-vectors::1'] = 'fn main() {\n    let fruits = vec!["แอปเปิ้ล", "กล้วย", "ส้ม"];\n    println!("{}", fruits[1]);\n}';
S['rust-vectors::2'] = 'fn main() {\n    let mut numbers = vec![1, 2, 3];\n    numbers.push(4);\n    numbers.push(5);\n    println!("{}", numbers.len());\n}';
S['rust-vectors::3'] = 'fn main() {\n    let mut colors = vec!["แดง", "เขียว", "น้ำเงิน"];\n    colors.push("เหลือง");\n    for c in &colors {\n        println!("{}", c);\n    }\n}';
S['rust-vectors::4'] = 'fn main() {\n    let nums = vec![10, 20, 30];\n    let mut sum = 0;\n    for n in &nums {\n        sum += *n;\n    }\n    println!("{}", sum);\n}';

S['rust-structs::1'] = 'struct Person {\n    name: String,\n    age: u32,\n}\n\nfn main() {\n    let p = Person { name: String::from("สมชาย"), age: 30 };\n    println!("{} {}", p.name, p.age);\n}';
S['rust-structs::2'] = 'struct Counter {\n    value: i32,\n}\n\nfn main() {\n    let mut c = Counter { value: 0 };\n    c.value = c.value + 1;\n    println!("{}", c.value);\n}';
S['rust-structs::3'] = 'struct Rect {\n    w: u32,\n    h: u32,\n}\n\nimpl Rect {\n    fn area(&self) -> u32 {\n        self.w * self.h\n    }\n}\n\nfn main() {\n    let r = Rect { w: 3, h: 4 };\n    println!("{}", r.area());\n}';

if (typeof module !== 'undefined' && module.exports) module.exports = S;
else root.TANOT_CODING_SOLUTIONS = S;
})(typeof self !== 'undefined' ? self : this);
