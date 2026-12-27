package hdl

import (
	"fmt"
	"strconv"
	"strings"
)

type parser struct {
	tokens []token
	pos    int
	diags  []Diagnostic
}

func parse(src string) (*ChipAST, []Diagnostic) {
	tokens, lexDiags := tokenize(src)
	p := &parser{
		tokens: tokens,
		pos:    0,
		diags:  lexDiags,
	}

	ast := &ChipAST{
		Name:    "CustomChip",
		Node:    "7nm",
		Voltage: 0.85,
		Cores:   1,
		Arch:    "custom",
	}

	if p.curr().kind == tokEOF {
		p.addError(1, 1, "Kode SiliconHDL kosong.", "Mulai dengan: chip \"NamaChip\" { node: 7nm; input a; output y; y = NOT(a); }")
		return ast, p.diags
	}

	// Optional forgiving header: chip "Name" { ... }
	if p.curr().kind == tokIdent && strings.EqualFold(p.curr().lexeme, "chip") {
		p.advance()
		if p.curr().kind == tokString || p.curr().kind == tokIdent {
			ast.Name = strings.TrimSpace(p.curr().lexeme)
			if ast.Name == "" {
				ast.Name = "CustomChip"
			}
			p.advance()
		} else {
			p.addError(p.curr().line, p.curr().col, "Nama chip diharapkan setelah kata kunci 'chip'.", "Contoh: chip \"Garuda-X1\" { ... }")
		}
		if p.curr().kind == tokLBrace {
			p.advance()
		} else {
			p.addError(p.curr().line, p.curr().col, "Tanda '{' diharapkan untuk membuka blok chip.", "Contoh: chip \"Garuda-X1\" { ... }")
		}
	}

	for p.curr().kind != tokEOF && p.curr().kind != tokRBrace {
		p.parseStatement(ast)
	}

	if p.curr().kind == tokRBrace {
		p.advance()
	}

	return ast, p.diags
}

func (p *parser) parseStatement(ast *ChipAST) {
	tok := p.curr()
	if tok.kind == tokSemi {
		p.advance()
		return
	}
	if tok.kind != tokIdent {
		p.addError(tok.line, tok.col, fmt.Sprintf("Token tidak terduga '%s'.", tok.lexeme), "Gunakan deklarasi node, voltage, cores, input, output, wire, reg, atau assignment.")
		p.syncToSemi()
		return
	}

	kw := strings.ToLower(tok.lexeme)
	next := p.peek(1)

	// Property statements: key: value;
	if next.kind == tokColon {
		p.advance() // key
		p.advance() // :
		valTok := p.curr()
		switch kw {
		case "node":
			raw := strings.ToLower(strings.TrimSpace(valTok.lexeme))
			raw = strings.Trim(raw, "\"")
			if !strings.HasSuffix(raw, "nm") && raw != "" {
				raw += "nm"
			}
			ast.Node = raw
			p.advance()
		case "voltage":
			raw := strings.ToUpper(strings.TrimSpace(valTok.lexeme))
			raw = strings.TrimSuffix(raw, "V")
			raw = strings.Trim(raw, "\"")
			v, err := strconv.ParseFloat(raw, 64)
			if err != nil {
				p.addError(valTok.line, valTok.col, fmt.Sprintf("Nilai voltage tidak valid: '%s'.", valTok.lexeme), "Gunakan angka seperti 0.85V atau 0.75.")
			} else {
				ast.Voltage = v
			}
			p.advance()
		case "cores":
			raw := strings.Trim(strings.TrimSpace(valTok.lexeme), "\"")
			c, err := strconv.Atoi(raw)
			if err != nil {
				p.addError(valTok.line, valTok.col, fmt.Sprintf("Nilai cores tidak valid: '%s'.", valTok.lexeme), "Gunakan bilangan bulat antara 1 sampai 64.")
			} else {
				ast.Cores = c
			}
			p.advance()
		case "arch":
			ast.Arch = strings.ToLower(strings.Trim(strings.TrimSpace(valTok.lexeme), "\""))
			p.advance()
		case "name":
			ast.Name = strings.Trim(strings.TrimSpace(valTok.lexeme), "\"")
			p.advance()
		default:
			p.addWarning(tok.line, tok.col, fmt.Sprintf("Properti '%s' tidak dikenal dan diabaikan.", tok.lexeme), "Properti yang didukung: node, voltage, cores, arch.")
			p.advance()
		}
		p.consumeOptionalSemi()
		return
	}

	switch kw {
	case "input":
		p.advance()
		p.parsePortList(ast, "input")
		p.consumeOptionalSemi()
		return
	case "output":
		p.advance()
		// Could be `output y = EXPR;` or `output y[8] = EXPR;` or `output a, b[8];`
		if p.curr().kind != tokIdent {
			p.addError(p.curr().line, p.curr().col, "Nama output diharapkan setelah 'output'.", "Contoh: output sum[8]; atau output sum = ADD(a, b);")
			p.syncToSemi()
			return
		}
		nameTok := p.curr()
		p.advance()
		width := p.parseOptionalWidth()
		if p.curr().kind == tokEqual {
			p.advance()
			expr := p.parseExpr()
			ast.Stmts = append(ast.Stmts, Stmt{
				Kind:   "assign",
				Name:   nameTok.lexeme,
				Width:  width,
				Expr:   expr,
				Line:   nameTok.line,
				Column: nameTok.col,
			})
		} else {
			w := width
			if w == 0 {
				w = 1
			}
			ast.Outputs = append(ast.Outputs, PortDecl{Name: nameTok.lexeme, Dir: "output", Width: w, Line: nameTok.line})
			for p.curr().kind == tokComma {
				p.advance()
				if p.curr().kind != tokIdent {
					p.addError(p.curr().line, p.curr().col, "Nama output diharapkan setelah ','.", "")
					break
				}
				nt := p.curr()
				p.advance()
				pw := p.parseOptionalWidth()
				if pw == 0 {
					pw = 1
				}
				ast.Outputs = append(ast.Outputs, PortDecl{Name: nt.lexeme, Dir: "output", Width: pw, Line: nt.line})
			}
		}
		p.consumeOptionalSemi()
		return
	case "wire", "reg":
		p.advance()
		if p.curr().kind != tokIdent {
			p.addError(p.curr().line, p.curr().col, fmt.Sprintf("Nama sinyal diharapkan setelah '%s'.", kw), fmt.Sprintf("Contoh: %s tmp[8] = ADD(a, b);", kw))
			p.syncToSemi()
			return
		}
		nameTok := p.curr()
		p.advance()
		width := p.parseOptionalWidth()
		if p.curr().kind != tokEqual {
			p.addError(p.curr().line, p.curr().col, fmt.Sprintf("Tanda '=' diharapkan pada deklarasi %s '%s'.", kw, nameTok.lexeme), fmt.Sprintf("Contoh: %s %s = ADD(a, b);", kw, nameTok.lexeme))
			p.syncToSemi()
			return
		}
		p.advance()
		expr := p.parseExpr()
		ast.Stmts = append(ast.Stmts, Stmt{
			Kind:   kw,
			Name:   nameTok.lexeme,
			Width:  width,
			Expr:   expr,
			Line:   nameTok.line,
			Column: nameTok.col,
		})
		p.consumeOptionalSemi()
		return
	default:
		// Plain output assignment: name = EXPR;
		if next.kind == tokEqual {
			nameTok := p.curr()
			p.advance()
			p.advance() // =
			expr := p.parseExpr()
			ast.Stmts = append(ast.Stmts, Stmt{
				Kind:   "assign",
				Name:   nameTok.lexeme,
				Expr:   expr,
				Line:   nameTok.line,
				Column: nameTok.col,
			})
			p.consumeOptionalSemi()
			return
		}
		p.addError(tok.line, tok.col, fmt.Sprintf("Pernyataan tidak dikenal: '%s'.", tok.lexeme), "Gunakan node:, voltage:, cores:, input, output, wire, reg, atau name = EXPR;.")
		p.syncToSemi()
	}
}

func (p *parser) parsePortList(ast *ChipAST, dir string) {
	for {
		if p.curr().kind != tokIdent {
			p.addError(p.curr().line, p.curr().col, fmt.Sprintf("Nama %s diharapkan.", dir), fmt.Sprintf("Contoh: %s a[8], b[8];", dir))
			return
		}
		nt := p.curr()
		p.advance()
		w := p.parseOptionalWidth()
		if w == 0 {
			w = 1
		}
		port := PortDecl{Name: nt.lexeme, Dir: dir, Width: w, Line: nt.line}
		if dir == "input" {
			ast.Inputs = append(ast.Inputs, port)
		} else {
			ast.Outputs = append(ast.Outputs, port)
		}
		if p.curr().kind == tokComma {
			p.advance()
			continue
		}
		break
	}
}

func (p *parser) parseOptionalWidth() int {
	if p.curr().kind != tokLBracket {
		return 0
	}
	p.advance()
	tok := p.curr()
	val, err := strconv.Atoi(tok.lexeme)
	if err != nil || val < 1 || val > 256 {
		p.addError(tok.line, tok.col, fmt.Sprintf("Lebar bit tidak valid: '%s'.", tok.lexeme), "Gunakan angka 1 sampai 256, misalnya a[8] atau bus[32].")
		val = 1
	}
	p.advance()
	if p.curr().kind == tokRBracket {
		p.advance()
	} else {
		p.addError(p.curr().line, p.curr().col, "Tanda ']' diharapkan untuk menutup lebar bit.", "")
	}
	return val
}

func (p *parser) parseExpr() *Expr {
	tok := p.curr()
	switch tok.kind {
	case tokNumber:
		p.advance()
		v, w, err := parseNumericLiteral(tok.lexeme)
		if err != nil {
			p.addError(tok.line, tok.col, fmt.Sprintf("Angka tidak valid: '%s'.", tok.lexeme), "Gunakan desimal (0, 5), biner (0b1010), atau hex (0xFF).")
			return &Expr{Kind: "literal", Value: 0, Width: 1, Line: tok.line, Column: tok.col}
		}
		return &Expr{Kind: "literal", Value: v, Width: w, Line: tok.line, Column: tok.col}
	case tokIdent:
		p.advance()
		if p.curr().kind == tokLParen {
			p.advance()
			var args []*Expr
			if p.curr().kind != tokRParen {
				for {
					args = append(args, p.parseExpr())
					if p.curr().kind == tokComma {
						p.advance()
						continue
					}
					break
				}
			}
			if p.curr().kind == tokRParen {
				p.advance()
			} else {
				p.addError(p.curr().line, p.curr().col, fmt.Sprintf("Tanda ')' diharapkan untuk menutup fungsi '%s'.", tok.lexeme), "")
			}
			return &Expr{
				Kind:   "call",
				Name:   strings.ToUpper(tok.lexeme),
				Args:   args,
				Line:   tok.line,
				Column: tok.col,
			}
		}
		return &Expr{Kind: "ident", Name: tok.lexeme, Line: tok.line, Column: tok.col}
	default:
		p.addError(tok.line, tok.col, fmt.Sprintf("Ekspresi diharapkan, ditemukan '%s'.", tok.lexeme), "Contoh: XOR(a, b) atau ADD(x, y).")
		if tok.kind != tokEOF && tok.kind != tokSemi && tok.kind != tokRBrace {
			p.advance()
		}
		return &Expr{Kind: "literal", Value: 0, Width: 1, Line: tok.line, Column: tok.col}
	}
}

func parseNumericLiteral(raw string) (uint64, int, error) {
	s := strings.ReplaceAll(strings.ToLower(strings.TrimSpace(raw)), "_", "")
	if strings.HasPrefix(s, "0b") {
		bits := s[2:]
		if bits == "" {
			return 0, 1, fmt.Errorf("empty binary literal")
		}
		v, err := strconv.ParseUint(bits, 2, 64)
		w := len(bits)
		if w > 64 {
			w = 64
		}
		return v, w, err
	}
	if strings.HasPrefix(s, "0x") {
		hexStr := s[2:]
		if hexStr == "" {
			return 0, 1, fmt.Errorf("empty hex literal")
		}
		v, err := strconv.ParseUint(hexStr, 16, 64)
		w := len(hexStr) * 4
		if w > 64 {
			w = 64
		}
		return v, w, err
	}
	v, err := strconv.ParseUint(s, 10, 64)
	w := 1
	for (uint64(1) << uint(w)) <= v && w < 32 {
		w++
	}
	return v, w, err
}

func (p *parser) curr() token {
	if p.pos >= len(p.tokens) {
		return p.tokens[len(p.tokens)-1]
	}
	return p.tokens[p.pos]
}

func (p *parser) peek(offset int) token {
	idx := p.pos + offset
	if idx >= len(p.tokens) {
		return p.tokens[len(p.tokens)-1]
	}
	return p.tokens[idx]
}

func (p *parser) advance() {
	if p.pos < len(p.tokens)-1 {
		p.pos++
	}
}

func (p *parser) consumeOptionalSemi() {
	if p.curr().kind == tokSemi {
		p.advance()
	}
}

func (p *parser) syncToSemi() {
	for p.curr().kind != tokEOF && p.curr().kind != tokSemi && p.curr().kind != tokRBrace {
		p.advance()
	}
	if p.curr().kind == tokSemi {
		p.advance()
	}
}

func (p *parser) addError(line, col int, msg, hint string) {
	p.diags = append(p.diags, Diagnostic{
		Line:     line,
		Column:   col,
		Severity: "error",
		Message:  msg,
		Hint:     hint,
	})
}

func (p *parser) addWarning(line, col int, msg, hint string) {
	p.diags = append(p.diags, Diagnostic{
		Line:     line,
		Column:   col,
		Severity: "warning",
		Message:  msg,
		Hint:     hint,
	})
}
