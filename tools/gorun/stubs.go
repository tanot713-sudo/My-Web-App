package main

// ลายเซ็นของแพ็กเกจมาตรฐานเฉพาะที่ใช้เรียน (ให้ go/types ตรวจ) — ตัวจริงอยู่ใน symbols
var stubSrc = map[string]string{
	"errors": `package errors
func New(text string) error
func Is(err, target error) bool
func As(err error, target any) bool
func Unwrap(err error) error`,
	"fmt": `package fmt
type Stringer interface{ String() string }
func Println(a ...any) (n int, err error)
func Print(a ...any) (n int, err error)
func Printf(format string, a ...any) (n int, err error)
func Sprint(a ...any) string
func Sprintln(a ...any) string
func Sprintf(format string, a ...any) string
func Errorf(format string, a ...any) error`,
	"strings": `package strings
func ToUpper(s string) string
func ToLower(s string) string
func TrimSpace(s string) string
func Contains(s, substr string) bool
func HasPrefix(s, prefix string) bool
func HasSuffix(s, suffix string) bool
func Split(s, sep string) []string
func Fields(s string) []string
func Join(elems []string, sep string) string
func Repeat(s string, count int) string
func ReplaceAll(s, old, new string) string
func Index(s, substr string) int`,
	"strconv": `package strconv
func Itoa(i int) string
func Atoi(s string) (int, error)`,
	"sort": `package sort
func Ints(x []int)
func Strings(x []string)
func Slice(x any, less func(i, j int) bool)`,
	"sync": `package sync
type Mutex struct{ s int }
func (m *Mutex) Lock()
func (m *Mutex) Unlock()
type WaitGroup struct{ s int }
func (wg *WaitGroup) Add(delta int)
func (wg *WaitGroup) Done()
func (wg *WaitGroup) Wait()`,
	"time": `package time
type Duration int64
const ( Nanosecond Duration = 1; Microsecond = 1000 * Nanosecond; Millisecond = 1000 * Microsecond; Second = 1000 * Millisecond; Minute = 60 * Second; Hour = 60 * Minute )
func Sleep(d Duration)
func After(d Duration) <-chan int`,
}
