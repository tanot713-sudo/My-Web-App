//go:build js && wasm

// ตัวรัน Go ของเกม Homeward: ตรวจด้วย go/types ของจริง แล้วรันด้วย yaegi · อ่าน globalThis.goSrc → เรียก goOut(ข้อความ) ทุกครั้งที่พิมพ์ แล้ว goDone(JSON) ตอนจบ
package main

import (
	"encoding/json"
	"fmt"
	"go/ast"
	"go/parser"
	"go/scanner"
	"go/token"
	"go/types"
	"io"
	"sort"
	"strings"
	"syscall/js"

	"github.com/traefik/yaegi/interp"
)

type result struct {
	Kind string `json:"kind,omitempty"` // syntax | type | panic | later (ถูกตามภาษา แต่ตัวรันนี้ทำไม่ได้)
	Msg  string `json:"msg,omitempty"`
	Line int    `json:"line,omitempty"`
}

type stubs struct {
	fset *token.FileSet
	have map[string]*types.Package
}

func (s *stubs) Import(path string) (*types.Package, error) {
	if p := s.have[path]; p != nil {
		return p, nil
	}
	src, ok := stubSrc[path]
	if !ok {
		return nil, fmt.Errorf("later %s", path)
	}
	f, err := parser.ParseFile(s.fset, path+".go", src, 0)
	if err != nil {
		return nil, err
	}
	p, err := (&types.Config{IgnoreFuncBodies: true, Importer: s}).Check(path, s.fset, []*ast.File{f}, nil)
	if err == nil {
		s.have[path] = p
	}
	return p, err
}

type page struct{ n int }

func (c *page) Write(p []byte) (int, error) {
	if c.n += len(p); c.n > 20000 {
		panic("too much output")
	}
	js.Global().Call("goOut", string(p))
	return len(p), nil
}

func run(src string) (r result) {
	fset := token.NewFileSet()
	f, err := parser.ParseFile(fset, "main.go", src, 0)
	if err != nil {
		if l, ok := err.(scanner.ErrorList); ok && len(l) > 0 {
			return result{Kind: "syntax", Msg: l[0].Msg, Line: l[0].Pos.Line}
		}
		return result{Kind: "syntax", Msg: err.Error()}
	}
	var first *types.Error
	conf := types.Config{Importer: &stubs{fset, map[string]*types.Package{}}, Error: func(e error) {
		if t, ok := e.(types.Error); ok && t.Msg[0] != '\t' && (first == nil || fset.Position(t.Pos).Line < fset.Position(first.Pos).Line) {
			first = &t
		}
	}}
	conf.Check("main", fset, []*ast.File{f}, nil)
	if first != nil {
		return result{Kind: "type", Msg: first.Msg, Line: fset.Position(first.Pos).Line}
	}
	defer func() {
		if p := recover(); p != nil {
			r = result{Kind: "later", Msg: fmt.Sprint(p)}
		}
	}()
	i := interp.New(interp.Options{Stdout: &page{}, Stderr: io.Discard})
	i.Use(symbols)
	if _, err = i.Eval(fill(src, fset, f)); err != nil {
		r = result{Kind: "later", Msg: err.Error()}
		if p, ok := err.(interp.Panic); ok {
			r = result{Kind: "panic", Msg: fmt.Sprint(p.Value)} // yaegi บอกบรรทัดที่พังไม่แม่น จึงไม่ส่ง
		}
	}
	return r
}

// yaegi หลุดออกจากลูปที่ข้างในว่าง จึงใส่คำสั่งที่ไม่ทำอะไรให้ (บรรทัดไม่เลื่อน)
func fill(src string, fset *token.FileSet, f *ast.File) string {
	var at []int
	ast.Inspect(f, func(n ast.Node) bool {
		var b *ast.BlockStmt
		switch s := n.(type) {
		case *ast.ForStmt:
			b = s.Body
		case *ast.RangeStmt:
			b = s.Body
		}
		if b != nil && len(b.List) == 0 {
			at = append(at, fset.Position(b.Lbrace).Offset+1)
		}
		return true
	})
	sort.Ints(at)
	for i := len(at) - 1; i >= 0; i-- {
		src = src[:at[i]] + " _ = 0; " + src[at[i]:]
	}
	return src
}

func main() {
	r := run(js.Global().Get("goSrc").String())
	r.Msg = strings.TrimSpace(r.Msg)
	b, _ := json.Marshal(r)
	js.Global().Call("goDone", string(b))
}
