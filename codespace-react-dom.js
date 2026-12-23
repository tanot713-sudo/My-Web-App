/* codespace-react-dom.js — DOM จำลองขนาดเล็กให้ react-dom ตัวจริงทำงานใน Web Worker (ไม่มีหน้าเว็บจริง โค้ดผู้เรียนจึงแตะเว็บไม่ได้และปิดทิ้งได้เมื่อวนไม่จบ) · ใช้ใน codespace-react-worker.js และเทสต์ · กฎ: docs/rules/codespace.md */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.CodeSpaceReactDom = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function Node(type, name, doc) { this.nodeType = type; this.nodeName = name; this.ownerDocument = doc; this.childNodes = []; this.parentNode = null; this.ears = []; }
  Node.prototype = {
    constructor: Node,
    get firstChild() { return this.childNodes[0] || null; }, get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; },
    get nextSibling() { var p = this.parentNode; return p ? p.childNodes[p.childNodes.indexOf(this) + 1] || null : null; },
    insertBefore: function (n, at) { if (n.parentNode) n.parentNode.removeChild(n); var i = at ? this.childNodes.indexOf(at) : this.childNodes.length; this.childNodes.splice(i, 0, n); n.parentNode = this; return n; },
    appendChild: function (n) { return this.insertBefore(n, null); },
    removeChild: function (n) { this.childNodes.splice(this.childNodes.indexOf(n), 1); n.parentNode = null; return n; },
    get textContent() { return this.nodeType === 3 ? this.nodeValue : this.childNodes.map(function (c) { return c.textContent; }).join(''); },
    set textContent(t) { if (this.nodeType === 3) { this.nodeValue = String(t); return; } this.childNodes = []; if (t !== '') this.appendChild(this.ownerDocument.createTextNode(t)); },
    setAttribute: function (k, v) { this.attrs[k] = String(v); }, removeAttribute: function (k) { delete this.attrs[k]; }, getAttribute: function (k) { return k in this.attrs ? this.attrs[k] : null; }, hasAttribute: function (k) { return k in this.attrs; },
    addEventListener: function (k, fn, o) { this.ears.push([k, fn, o === true || !!(o && o.capture)]); }, removeEventListener: function (k, fn) { this.ears = this.ears.filter(function (e) { return e[0] !== k || e[1] !== fn; }); },
    contains: function (n) { while (n && n !== this) n = n.parentNode; return !!n; }, focus: function () {}, blur: function () {}
  };
  function make(scope) { // ติดตั้ง document/window จำลองใน scope → ฟังก์ชันเปิดกล่องใหม่ {box, fire, tree}
    var doc = new Node(9, '#document', null); doc.defaultView = scope; doc.activeElement = doc.oninput = null; // oninput: react-dom ดูว่าเบราว์เซอร์รู้จักเหตุการณ์ input
   
    doc.createElement = function (n) { var e = new Node(1, n.toUpperCase(), doc); e.tagName = e.nodeName; e.localName = n; e.attrs = {}; e.type = n === 'input' ? 'text' : ''; e.style = { setProperty: function (k, v) { this[k] = v; } }; e.namespaceURI = 'http://www.w3.org/1999/xhtml'; return e; };
    doc.createElementNS = function (ns, n) { var e = doc.createElement(n); e.namespaceURI = ns; return e; };
    doc.createTextNode = function (t) { var e = new Node(3, '#text', doc); e.nodeValue = String(t); return e; }; doc.createComment = function (t) { var e = new Node(8, '#comment', doc); e.nodeValue = t; return e; };
    doc.documentElement = doc.appendChild(doc.createElement('html')); doc.body = doc.documentElement.appendChild(doc.createElement('body'));
    scope.window = scope; scope.document = doc; scope.HTMLIFrameElement = scope.HTMLIFrameElement || function () {};
    return function () {
    var box = doc.body.appendChild(doc.createElement('div'));
    function fire(node, type) { // React ฟังเหตุการณ์ที่กล่องราก: ส่งรอบลงก่อนแล้วรอบขึ้น
      var stop = false, ev = { type: type, target: node, bubbles: true, cancelable: true, timeStamp: Date.now(), button: 0, defaultPrevented: false, preventDefault: function () { this.defaultPrevented = true; }, stopPropagation: function () { stop = true; } };
      [true, false].forEach(function (cap) { box.ears.slice().forEach(function (e) { if (!stop && e[0] === type && e[2] === cap) e[1].call(box, ev); }); });
    }
    /* → [แท็ก, แอตทริบิวต์, ลูก] หรือข้อความ · ข้อความติดกันรวมเป็นก้อนเดียว · i = ลำดับชิ้น ใช้อ้างตอนกด */
    function tree() {
      var all = [];
      function walk(n) { var a = Object.assign({}, n.attrs), kids = [], me = { tag: n.localName, attrs: a, kids: kids, i: all.push(n) - 1 }; if (n.localName === 'input') { delete a.value; me.value = String(n.value == null ? n.attrs.value || '' : n.value); }
        if (n.disabled) a.disabled = ''; n.childNodes.forEach(function (c) { if (c.nodeType === 3) { if (typeof kids[kids.length - 1] === 'string') kids[kids.length - 1] += c.nodeValue; else if (c.nodeValue) kids.push(c.nodeValue); } else if (c.nodeType === 1) kids.push(walk(c)); }); return me; }
      return { kids: walk(box).kids, all: all };
    }
    return { box: box, fire: fire, tree: tree };
    };
  }
  return { make: make };
});
