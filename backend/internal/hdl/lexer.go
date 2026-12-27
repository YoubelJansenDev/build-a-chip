package hdl

import (
	"fmt"
	"strings"
	"unicode"
)

type tokenKind int

const (
	tokEOF tokenKind = iota
	tokIdent
	tokString
	tokNumber
	tokLBrace
	tokRBrace
	tokLParen
	tokRParen
	tokLBracket
	tokRBracket
	tokColon
	tokSemi
	tokComma
	tokEqual
)

type token struct {
	kind   tokenKind
	lexeme string
	line   int
	col    int
}

type lexer struct {
	src  string
	pos  int
	line int
	col  int
}

func tokenize(src string) ([]token, []Diagnostic) {
	l := &lexer{src: src, pos: 0, line: 1, col: 1}
	var tokens []token
	var diags []Diagnostic

	for l.pos < len(l.src) {
		ch := l.src[l.pos]

		// Whitespace
		if ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n' {
			l.advance()
			continue
		}

		// Line comment //
		if ch == '/' && l.peek(1) == '/' {
			for l.pos < len(l.src) && l.src[l.pos] != '\n' {
				l.advance()
			}
			continue
		}

		// Hash comment #
		if ch == '#' {
			for l.pos < len(l.src) && l.src[l.pos] != '\n' {
				l.advance()
			}
			continue
		}

		// Block comment /* ... */
		if ch == '/' && l.peek(1) == '*' {
			l.advance()
			l.advance()
			for l.pos < len(l.src) {
				if l.src[l.pos] == '*' && l.peek(1) == '/' {
					l.advance()
					l.advance()
					break
				}
				l.advance()
			}
			continue
		}

		startLine, startCol := l.line, l.col

		switch ch {
		case '{':
			l.advance()
			tokens = append(tokens, token{tokLBrace, "{", startLine, startCol})
		case '}':
			l.advance()
			tokens = append(tokens, token{tokRBrace, "}", startLine, startCol})
		case '(':
			l.advance()
			tokens = append(tokens, token{tokLParen, "(", startLine, startCol})
		case ')':
			l.advance()
			tokens = append(tokens, token{tokRParen, ")", startLine, startCol})
		case '[':
			l.advance()
			tokens = append(tokens, token{tokLBracket, "[", startLine, startCol})
		case ']':
			l.advance()
			tokens = append(tokens, token{tokRBracket, "]", startLine, startCol})
		case ':':
			l.advance()
			tokens = append(tokens, token{tokColon, ":", startLine, startCol})
		case ';':
			l.advance()
			tokens = append(tokens, token{tokSemi, ";", startLine, startCol})
		case ',':
			l.advance()
			tokens = append(tokens, token{tokComma, ",", startLine, startCol})
		case '=':
			l.advance()
			tokens = append(tokens, token{tokEqual, "=", startLine, startCol})
		case '"':
			l.advance()
			var sb strings.Builder
			closed := false
			for l.pos < len(l.src) {
				c := l.src[l.pos]
				if c == '"' {
					l.advance()
					closed = true
					break
				}
				if c == '\n' {
					break
				}
				sb.WriteByte(c)
				l.advance()
			}
			if !closed {
				diags = append(diags, Diagnostic{
					Line:     startLine,
					Column:   startCol,
					Severity: "error",
					Message:  "String tidak ditutup dengan tanda kutip (\").",
					Hint:     "Contoh: chip \"Nusantara-X1\" { ... }",
				})
			}
			tokens = append(tokens, token{tokString, sb.String(), startLine, startCol})
		default:
			if isDigit(ch) {
				var sb strings.Builder
				for l.pos < len(l.src) && (isAlphaNum(l.src[l.pos]) || l.src[l.pos] == '.' || l.src[l.pos] == '_') {
					sb.WriteByte(l.src[l.pos])
					l.advance()
				}
				tokens = append(tokens, token{tokNumber, sb.String(), startLine, startCol})
			} else if isIdentStart(ch) {
				var sb strings.Builder
				for l.pos < len(l.src) && isIdentPart(l.src[l.pos]) {
					sb.WriteByte(l.src[l.pos])
					l.advance()
				}
				tokens = append(tokens, token{tokIdent, sb.String(), startLine, startCol})
			} else {
				diags = append(diags, Diagnostic{
					Line:     startLine,
					Column:   startCol,
					Severity: "error",
					Message:  fmt.Sprintf("Karakter tidak dikenal: '%c'", ch),
					Hint:     "Hapus karakter ini atau gunakan komentar // untuk catatan.",
				})
				l.advance()
			}
		}
	}

	tokens = append(tokens, token{tokEOF, "", l.line, l.col})
	return tokens, diags
}

func (l *lexer) peek(offset int) byte {
	idx := l.pos + offset
	if idx >= len(l.src) {
		return 0
	}
	return l.src[idx]
}

func (l *lexer) advance() {
	if l.pos >= len(l.src) {
		return
	}
	if l.src[l.pos] == '\n' {
		l.line++
		l.col = 1
	} else {
		l.col++
	}
	l.pos++
}

func isDigit(b byte) bool {
	return b >= '0' && b <= '9'
}

func isIdentStart(b byte) bool {
	return unicode.IsLetter(rune(b)) || b == '_'
}

func isIdentPart(b byte) bool {
	return unicode.IsLetter(rune(b)) || unicode.IsDigit(rune(b)) || b == '_' || b == '-'
}

func isAlphaNum(b byte) bool {
	return unicode.IsLetter(rune(b)) || unicode.IsDigit(rune(b))
}
