package hdl

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"unicode"
)

type vTokKind int

const (
	vtEOF vTokKind = iota
	vtIdent
	vtString
	vtNumber
	vtLParen
	vtRParen
	vtLBracket
	vtRBracket
	vtLBrace
	vtRBrace
	vtSemi
	vtComma
	vtColon
	vtQuestion
	vtEqual
	vtLEQ
	vtEQ
	vtNEQ
	vtLT
	vtGT
	vtGTE
	vtSHL
	vtSHR
	vtPlus
	vtMinus
	vtStar
	vtSlash
	vtAnd
	vtOr
	vtXor
	vtXnor
	vtTilde
	vtBang
	vtAt
	vtAttrOpen
	vtAttrClose
)

type vToken struct {
	kind   vTokKind
	lexeme string
	line   int
	col    int
}

type vLexer struct {
	src  string
	pos  int
	line int
	col  int
}

// isVerilogSource detects whether the input uses Verilog-2001 module syntax.
func isVerilogSource(src string) bool {
	reBlock := regexp.MustCompile(`(?s)/\*.*?\*/`)
	cleaned := reBlock.ReplaceAllString(src, " ")
	reLine := regexp.MustCompile(`//.*`)
	cleaned = reLine.ReplaceAllString(cleaned, " ")
	reMod := regexp.MustCompile(`\bmodule\s+[a-zA-Z_][a-zA-Z0-9_]*`)
	return reMod.MatchString(cleaned)
}

func tokenizeVerilog(src string) ([]vToken, []Diagnostic) {
	l := &vLexer{src: src, pos: 0, line: 1, col: 1}
	var tokens []vToken
	var diags []Diagnostic

	for l.pos < len(l.src) {
		ch := l.src[l.pos]

		if ch == ' ' || ch == '\t' || ch == '\r' || ch == '\n' {
			l.advance()
			continue
		}

		// Line comment
		if ch == '/' && l.peek(1) == '/' {
			for l.pos < len(l.src) && l.src[l.pos] != '\n' {
				l.advance()
			}
			continue
		}

		// Block comment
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

		line, col := l.line, l.col

		// Two-char tokens
		two := ""
		if l.pos+1 < len(l.src) {
			two = l.src[l.pos : l.pos+2]
		}
		switch two {
		case "(*":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtAttrOpen, "(*", line, col})
			continue
		case "*)":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtAttrClose, "*)", line, col})
			continue
		case "<=":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtLEQ, "<=", line, col})
			continue
		case "==":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtEQ, "==", line, col})
			continue
		case "!=":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtNEQ, "!=", line, col})
			continue
		case ">=":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtGTE, ">=", line, col})
			continue
		case "<<":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtSHL, "<<", line, col})
			continue
		case ">>":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtSHR, ">>", line, col})
			continue
		case "~^", "^~":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtXnor, two, line, col})
			continue
		case "&&":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtAnd, "&&", line, col})
			continue
		case "||":
			l.advance()
			l.advance()
			tokens = append(tokens, vToken{vtOr, "||", line, col})
			continue
		}

		switch ch {
		case '(':
			l.advance()
			tokens = append(tokens, vToken{vtLParen, "(", line, col})
		case ')':
			l.advance()
			tokens = append(tokens, vToken{vtRParen, ")", line, col})
		case '[':
			l.advance()
			tokens = append(tokens, vToken{vtLBracket, "[", line, col})
		case ']':
			l.advance()
			tokens = append(tokens, vToken{vtRBracket, "]", line, col})
		case '{':
			l.advance()
			tokens = append(tokens, vToken{vtLBrace, "{", line, col})
		case '}':
			l.advance()
			tokens = append(tokens, vToken{vtRBrace, "}", line, col})
		case ';':
			l.advance()
			tokens = append(tokens, vToken{vtSemi, ";", line, col})
		case ',':
			l.advance()
			tokens = append(tokens, vToken{vtComma, ",", line, col})
		case ':':
			l.advance()
			tokens = append(tokens, vToken{vtColon, ":", line, col})
		case '?':
			l.advance()
			tokens = append(tokens, vToken{vtQuestion, "?", line, col})
		case '=':
			l.advance()
			tokens = append(tokens, vToken{vtEqual, "=", line, col})
		case '<':
			l.advance()
			tokens = append(tokens, vToken{vtLT, "<", line, col})
		case '>':
			l.advance()
			tokens = append(tokens, vToken{vtGT, ">", line, col})
		case '+':
			l.advance()
			tokens = append(tokens, vToken{vtPlus, "+", line, col})
		case '-':
			l.advance()
			tokens = append(tokens, vToken{vtMinus, "-", line, col})
		case '*':
			l.advance()
			tokens = append(tokens, vToken{vtStar, "*", line, col})
		case '/':
			l.advance()
			tokens = append(tokens, vToken{vtSlash, "/", line, col})
		case '&':
			l.advance()
			tokens = append(tokens, vToken{vtAnd, "&", line, col})
		case '|':
			l.advance()
			tokens = append(tokens, vToken{vtOr, "|", line, col})
		case '^':
			l.advance()
			tokens = append(tokens, vToken{vtXor, "^", line, col})
		case '~':
			l.advance()
			tokens = append(tokens, vToken{vtTilde, "~", line, col})
		case '!':
			l.advance()
			tokens = append(tokens, vToken{vtBang, "!", line, col})
		case '@':
			l.advance()
			tokens = append(tokens, vToken{vtAt, "@", line, col})
		case '"':
			l.advance()
			var sb strings.Builder
			for l.pos < len(l.src) && l.src[l.pos] != '"' && l.src[l.pos] != '\n' {
				sb.WriteByte(l.src[l.pos])
				l.advance()
			}
			if l.pos < len(l.src) && l.src[l.pos] == '"' {
				l.advance()
			}
			tokens = append(tokens, vToken{vtString, sb.String(), line, col})
		case '`':
			// Skip preprocessor directives like `timescale 1ns/1ps
			for l.pos < len(l.src) && l.src[l.pos] != '\n' {
				l.advance()
			}
		default:
			if isDigit(ch) || ch == '\'' {
				var sb strings.Builder
				for l.pos < len(l.src) {
					c := l.src[l.pos]
					if isAlphaNum(c) || c == '\'' || c == '_' || c == '.' {
						sb.WriteByte(c)
						l.advance()
					} else {
						break
					}
				}
				tokens = append(tokens, vToken{vtNumber, sb.String(), line, col})
			} else if isIdentStart(ch) {
				var sb strings.Builder
				for l.pos < len(l.src) && (unicode.IsLetter(rune(l.src[l.pos])) || unicode.IsDigit(rune(l.src[l.pos])) || l.src[l.pos] == '_') {
					sb.WriteByte(l.src[l.pos])
					l.advance()
				}
				tokens = append(tokens, vToken{vtIdent, sb.String(), line, col})
			} else {
				l.advance()
			}
		}
	}

	tokens = append(tokens, vToken{vtEOF, "", l.line, l.col})
	return tokens, diags
}

func (l *vLexer) peek(offset int) byte {
	idx := l.pos + offset
	if idx >= len(l.src) {
		return 0
	}
	return l.src[idx]
}

func (l *vLexer) advance() {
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

type vParser struct {
	tokens    []vToken
	pos       int
	diags     []Diagnostic
	params    map[string]uint64
	inputSet  map[string]bool
	outputSet map[string]bool
	regSet    map[string]bool
	wireSet   map[string]bool
	widthMap  map[string]int
	tmpCount  int
	ast       *ChipAST
}

func parseVerilog(src string) (*ChipAST, []Diagnostic) {
	tokens, diags := tokenizeVerilog(src)
	ast := &ChipAST{
		Language: "verilog",
		Name:     "verilog_chip",
		Node:     "5nm",
		Voltage:  0,
		Cores:    1,
		Arch:     "custom",
	}

	// Parse optional comment pragmas: // @node 2nm, // @voltage 0.68V, // @cores 24, // @arch npu
	parseVerilogCommentDirectives(src, ast)

	p := &vParser{
		tokens:    tokens,
		pos:       0,
		diags:     diags,
		params:    map[string]uint64{},
		inputSet:  map[string]bool{},
		outputSet: map[string]bool{},
		regSet:    map[string]bool{},
		wireSet:   map[string]bool{},
		widthMap:  map[string]int{},
		ast:       ast,
	}

	// Leading synthesis attributes (* node = "2nm", ... *)
	for p.curr().kind == vtAttrOpen {
		p.parseAttributes()
	}

	if p.curr().kind == vtIdent && p.curr().lexeme == "module" {
		p.advance()
		if p.curr().kind == vtIdent {
			ast.Name = p.curr().lexeme
			p.advance()
		} else {
			p.addError(p.curr().line, p.curr().col, "Nama module Verilog diharapkan setelah 'module'.", "Contoh: module alu_8bit (input wire clk, ...);")
		}
		// Optional #(parameter ...)
		if p.curr().kind == vtLParen {
			p.parseModulePortList()
		}
		if p.curr().kind == vtSemi {
			p.advance()
		}
	} else {
		p.addError(1, 1, "Deklarasi 'module <nama>' tidak ditemukan.", "Mode Advance menggunakan sintaks Verilog-2001: module nama_chip (...); ... endmodule")
		return ast, p.diags
	}

	for p.curr().kind != vtEOF {
		if p.curr().kind == vtIdent && p.curr().lexeme == "endmodule" {
			p.advance()
			break
		}
		if p.curr().kind == vtAttrOpen {
			p.parseAttributes()
			continue
		}
		p.parseModuleItem()
	}

	if ast.Voltage == 0 {
		if spec, ok := GetNodeSpec(ast.Node); ok {
			ast.Voltage = spec.NominalVolt
		} else {
			ast.Voltage = 0.80
		}
	}

	return ast, p.diags
}

func parseVerilogCommentDirectives(src string, ast *ChipAST) {
	lines := strings.Split(src, "\n")
	reDir := regexp.MustCompile(`//\s*@([a-zA-Z]+)\s+([^\r\n]+)`)
	for _, line := range lines {
		m := reDir.FindStringSubmatch(line)
		if len(m) < 3 {
			continue
		}
		applyMetaAttr(ast, strings.ToLower(m[1]), strings.TrimSpace(m[2]))
	}
}

func applyMetaAttr(ast *ChipAST, key, val string) {
	clean := strings.Trim(strings.TrimSpace(val), "\"")
	switch strings.ToLower(key) {
	case "node":
		n := strings.ToLower(clean)
		if !strings.HasSuffix(n, "nm") && n != "" {
			n += "nm"
		}
		ast.Node = n
	case "voltage":
		vStr := strings.TrimSuffix(strings.ToUpper(clean), "V")
		if v, err := strconv.ParseFloat(strings.TrimSpace(vStr), 64); err == nil {
			ast.Voltage = v
		}
	case "cores":
		if c, err := strconv.Atoi(clean); err == nil {
			ast.Cores = c
		}
	case "arch":
		ast.Arch = strings.ToLower(clean)
	case "name":
		if clean != "" {
			ast.Name = clean
		}
	}
}

func (p *vParser) parseAttributes() {
	if p.curr().kind != vtAttrOpen {
		return
	}
	p.advance()
	for p.curr().kind != vtEOF && p.curr().kind != vtAttrClose {
		if p.curr().kind == vtIdent {
			k := p.curr().lexeme
			p.advance()
			if p.curr().kind == vtEqual {
				p.advance()
				val := p.curr().lexeme
				p.advance()
				applyMetaAttr(p.ast, k, val)
			}
		} else {
			p.advance()
		}
		if p.curr().kind == vtComma {
			p.advance()
		}
	}
	if p.curr().kind == vtAttrClose {
		p.advance()
	}
}

func isClockName(name string) bool {
	l := strings.ToLower(name)
	return l == "clk" || l == "clock" || l == "i_clk"
}

func isResetName(name string) bool {
	l := strings.ToLower(name)
	return l == "rst" || l == "rst_n" || l == "reset" || l == "reset_n" || l == "i_rst"
}

func (p *vParser) addPort(dir, name string, width int, isReg bool, line int) {
	if width <= 0 {
		width = 1
	}
	if isClockName(name) {
		p.ast.HasClock = true
		p.widthMap[name] = width
		return
	}
	if isResetName(name) {
		p.ast.HasReset = true
		p.widthMap[name] = width
		return
	}
	if dir == "input" {
		if !p.inputSet[name] {
			p.inputSet[name] = true
			p.widthMap[name] = width
			p.ast.Inputs = append(p.ast.Inputs, PortDecl{Name: name, Dir: "input", Width: width, Line: line})
		}
	} else {
		if !p.outputSet[name] {
			p.outputSet[name] = true
			p.widthMap[name] = width
			p.ast.Outputs = append(p.ast.Outputs, PortDecl{Name: name, Dir: "output", Width: width, Line: line})
		}
		if isReg {
			p.regSet[name] = true
		}
	}
}

func (p *vParser) parseModulePortList() {
	p.advance() // (
	lastDir := ""
	lastReg := false
	lastWidth := 1

	for p.curr().kind != vtEOF && p.curr().kind != vtRParen {
		if p.curr().kind == vtAttrOpen {
			p.parseAttributes()
			continue
		}
		kw := p.curr().lexeme
		if p.curr().kind == vtIdent && (kw == "input" || kw == "output" || kw == "inout") {
			lastDir = kw
			if lastDir == "inout" {
				lastDir = "input"
			}
			lastReg = false
			lastWidth = 1
			p.advance()
			if p.curr().kind == vtIdent && (p.curr().lexeme == "wire" || p.curr().lexeme == "reg" || p.curr().lexeme == "logic") {
				if p.curr().lexeme == "reg" {
					lastReg = true
				}
				p.advance()
			}
			if p.curr().kind == vtIdent && (p.curr().lexeme == "signed" || p.curr().lexeme == "unsigned") {
				p.advance()
			}
			if p.curr().kind == vtLBracket {
				lastWidth = p.parseRangeWidth()
			}
		}
		if p.curr().kind == vtIdent {
			nameTok := p.curr()
			p.advance()
			if lastDir != "" {
				p.addPort(lastDir, nameTok.lexeme, lastWidth, lastReg, nameTok.line)
			}
		}
		if p.curr().kind == vtComma {
			p.advance()
			continue
		}
		if p.curr().kind != vtRParen {
			p.advance()
		}
	}
	if p.curr().kind == vtRParen {
		p.advance()
	}
}

func (p *vParser) parseRangeWidth() int {
	if p.curr().kind != vtLBracket {
		return 1
	}
	p.advance() // [
	msb := int(p.evalConstInt())
	lsb := 0
	if p.curr().kind == vtColon {
		p.advance()
		lsb = int(p.evalConstInt())
	}
	if p.curr().kind == vtRBracket {
		p.advance()
	}
	w := msb - lsb + 1
	if w < 1 {
		w = lsb - msb + 1
	}
	if w < 1 || w > 256 {
		return 8
	}
	return w
}

func (p *vParser) evalConstInt() uint64 {
	var val uint64
	if p.curr().kind == vtNumber {
		v, _, _ := parseVerilogLiteral(p.curr().lexeme)
		val = v
		p.advance()
	} else if p.curr().kind == vtIdent {
		val = p.params[p.curr().lexeme]
		p.advance()
	}
	if p.curr().kind == vtMinus {
		p.advance()
		rhs := p.evalConstInt()
		if val >= rhs {
			return val - rhs
		}
		return 0
	}
	if p.curr().kind == vtPlus {
		p.advance()
		return val + p.evalConstInt()
	}
	return val
}

func (p *vParser) parseModuleItem() {
	tok := p.curr()
	if tok.kind == vtSemi {
		p.advance()
		return
	}
	if tok.kind != vtIdent {
		p.advance()
		return
	}

	kw := tok.lexeme
	switch kw {
	case "parameter", "localparam":
		p.advance()
		for p.curr().kind != vtEOF && p.curr().kind != vtSemi {
			if p.curr().kind == vtIdent {
				pName := p.curr().lexeme
				p.advance()
				if p.curr().kind == vtEqual {
					p.advance()
					p.params[pName] = p.evalConstInt()
				}
			} else {
				p.advance()
			}
			if p.curr().kind == vtComma {
				p.advance()
			}
		}
		p.consumeSemi()
	case "input", "output", "inout":
		dir := kw
		if dir == "inout" {
			dir = "input"
		}
		p.advance()
		isReg := false
		if p.curr().kind == vtIdent && (p.curr().lexeme == "wire" || p.curr().lexeme == "reg" || p.curr().lexeme == "logic") {
			isReg = p.curr().lexeme == "reg"
			p.advance()
		}
		if p.curr().kind == vtIdent && p.curr().lexeme == "signed" {
			p.advance()
		}
		w := 1
		if p.curr().kind == vtLBracket {
			w = p.parseRangeWidth()
		}
		for p.curr().kind != vtEOF && p.curr().kind != vtSemi {
			if p.curr().kind == vtIdent {
				nt := p.curr()
				p.advance()
				p.addPort(dir, nt.lexeme, w, isReg, nt.line)
			}
			if p.curr().kind == vtComma {
				p.advance()
				continue
			}
			break
		}
		p.consumeSemi()
	case "wire", "reg", "logic":
		isReg := kw == "reg"
		p.advance()
		if p.curr().kind == vtIdent && p.curr().lexeme == "signed" {
			p.advance()
		}
		w := 1
		if p.curr().kind == vtLBracket {
			w = p.parseRangeWidth()
		}
		for p.curr().kind != vtEOF && p.curr().kind != vtSemi {
			if p.curr().kind != vtIdent {
				break
			}
			nt := p.curr()
			p.advance()
			p.widthMap[nt.lexeme] = w
			if isReg {
				p.regSet[nt.lexeme] = true
			} else {
				p.wireSet[nt.lexeme] = true
			}
			if p.curr().kind == vtEqual {
				p.advance()
				expr := p.parseExpr()
				p.emitAssign(nt.lexeme, expr, isReg, w, nt.line, nt.col)
			}
			if p.curr().kind == vtComma {
				p.advance()
				continue
			}
			break
		}
		p.consumeSemi()
	case "assign":
		p.advance()
		if p.curr().kind != vtIdent {
			p.syncSemi()
			return
		}
		lhs := p.curr()
		p.advance()
		if p.curr().kind == vtLBracket {
			p.skipBrackets()
		}
		if p.curr().kind == vtEqual {
			p.advance()
			expr := p.parseExpr()
			w := p.widthMap[lhs.lexeme]
			if w <= 0 {
				w = 1
			}
			p.emitAssign(lhs.lexeme, expr, false, w, lhs.line, lhs.col)
		}
		p.consumeSemi()
	case "always":
		p.parseAlwaysBlock()
	case "and", "or", "xor", "xnor", "nand", "nor", "not":
		p.parseGatePrimitive(strings.ToUpper(kw), tok.line, tok.col)
	default:
		// Ignore unknown directives / skip to semicolon
		p.addError(tok.line, tok.col, fmt.Sprintf("Pernyataan Verilog '%s' tidak didukung.", kw), "Gunakan input/output/wire/reg/assign/always @(posedge clk)/gate primitive.")
		p.syncSemi()
	}
}

func (p *vParser) parseGatePrimitive(op string, line, col int) {
	p.advance() // gate keyword
	// Optional instance name: `xor g1 (sum, a, b);`
	if p.curr().kind == vtIdent {
		p.advance()
	}
	if p.curr().kind != vtLParen {
		p.addError(line, col, fmt.Sprintf("Tanda '(' diharapkan pada gate primitive '%s'.", strings.ToLower(op)), "Contoh: xor u1 (sum, a, b);")
		p.syncSemi()
		return
	}
	p.advance()
	var args []*Expr
	var outName string
	idx := 0
	for p.curr().kind != vtEOF && p.curr().kind != vtRParen {
		if idx == 0 && p.curr().kind == vtIdent {
			outName = p.curr().lexeme
			p.advance()
		} else {
			args = append(args, p.parseExpr())
		}
		idx++
		if p.curr().kind == vtComma {
			p.advance()
		}
	}
	if p.curr().kind == vtRParen {
		p.advance()
	}
	p.consumeSemi()
	if outName != "" && len(args) >= 1 {
		call := &Expr{Kind: "call", Name: op, Args: args, Line: line, Column: col}
		p.emitAssign(outName, call, false, 1, line, col)
	}
}

func (p *vParser) parseAlwaysBlock() {
	p.advance() // always
	isSeq := false
	if p.curr().kind == vtAt {
		p.advance()
		if p.curr().kind == vtLParen {
			p.advance()
			depth := 1
			for p.curr().kind != vtEOF && depth > 0 {
				if p.curr().kind == vtLParen {
					depth++
				} else if p.curr().kind == vtRParen {
					depth--
				} else if p.curr().kind == vtIdent && (p.curr().lexeme == "posedge" || p.curr().lexeme == "negedge") {
					isSeq = true
					p.ast.HasClock = true
				}
				p.advance()
			}
		} else {
			p.advance()
		}
	}
	p.parseProceduralStmt(isSeq)
}

func (p *vParser) parseProceduralStmt(isSeq bool) {
	tok := p.curr()
	if tok.kind == vtEOF {
		return
	}
	if tok.kind == vtIdent && tok.lexeme == "begin" {
		p.advance()
		// Optional block label `: label`
		if p.curr().kind == vtColon {
			p.advance()
			if p.curr().kind == vtIdent {
				p.advance()
			}
		}
		for p.curr().kind != vtEOF && !(p.curr().kind == vtIdent && p.curr().lexeme == "end") {
			p.parseProceduralStmt(isSeq)
		}
		if p.curr().kind == vtIdent && p.curr().lexeme == "end" {
			p.advance()
		}
		return
	}

	if tok.kind == vtIdent && tok.lexeme == "if" {
		p.advance()
		cond := p.parseParenExpr()
		// Detect reset branch: `if (rst) ... else ...` -> parse only else branch for datapath!
		if isResetCond(cond) {
			p.ast.HasReset = true
			p.skipSingleStmt()
			if p.curr().kind == vtIdent && p.curr().lexeme == "else" {
				p.advance()
				p.parseProceduralStmt(isSeq)
			}
			return
		}
		thenMap := p.captureAssignments(isSeq)
		elseMap := map[string]*Expr{}
		if p.curr().kind == vtIdent && p.curr().lexeme == "else" {
			p.advance()
			elseMap = p.captureAssignments(isSeq)
		}
		for name, tExpr := range thenMap {
			fExpr := elseMap[name]
			if fExpr == nil {
				fExpr = &Expr{Kind: "literal", Value: 0, Width: 1, Line: tok.line, Column: tok.col}
			}
			mux := &Expr{Kind: "call", Name: "MUX", Args: []*Expr{cond, fExpr, tExpr}, Line: tok.line, Column: tok.col}
			p.emitAssign(name, mux, isSeq, p.widthOr1(name), tok.line, tok.col)
		}
		return
	}

	if tok.kind == vtIdent && tok.lexeme == "case" {
		p.advance()
		sel := p.parseParenExpr()
		branches := map[string][]*Expr{}
		defaultMap := map[string]*Expr{}
		for p.curr().kind != vtEOF && !(p.curr().kind == vtIdent && p.curr().lexeme == "endcase") {
			isDef := false
			if p.curr().kind == vtIdent && p.curr().lexeme == "default" {
				isDef = true
				p.advance()
			} else {
				// Skip case label up to ':'
				for p.curr().kind != vtEOF && p.curr().kind != vtColon {
					p.advance()
				}
			}
			if p.curr().kind == vtColon {
				p.advance()
			}
			assigns := p.captureAssignments(isSeq)
			for k, ex := range assigns {
				if isDef {
					defaultMap[k] = ex
				} else {
					branches[k] = append(branches[k], ex)
				}
			}
		}
		if p.curr().kind == vtIdent && p.curr().lexeme == "endcase" {
			p.advance()
		}
		for name, list := range branches {
			args := []*Expr{sel}
			args = append(args, list...)
			if d, ok := defaultMap[name]; ok && len(args) < 9 {
				args = append(args, d)
			}
			if len(args) < 3 {
				args = append(args, &Expr{Kind: "literal", Value: 0, Width: 1})
			}
			if len(args) > 9 {
				args = args[:9]
			}
			mux := &Expr{Kind: "call", Name: "MUX", Args: args, Line: tok.line, Column: tok.col}
			p.emitAssign(name, mux, isSeq, p.widthOr1(name), tok.line, tok.col)
		}
		return
	}

	// Assignment: lhs <= expr; or lhs = expr;
	if tok.kind == vtIdent {
		lhs := tok
		p.advance()
		if p.curr().kind == vtLBracket {
			p.skipBrackets()
		}
		if p.curr().kind == vtLEQ || p.curr().kind == vtEqual {
			useReg := isSeq || p.curr().kind == vtLEQ
			p.advance()
			expr := p.parseExpr()
			p.consumeSemi()
			p.emitAssign(lhs.lexeme, expr, useReg, p.widthOr1(lhs.lexeme), lhs.line, lhs.col)
			return
		}
		p.syncSemi()
		return
	}
	p.advance()
}

func (p *vParser) captureAssignments(isSeq bool) map[string]*Expr {
	res := map[string]*Expr{}
	var walk func()
	walk = func() {
		tok := p.curr()
		if tok.kind == vtEOF {
			return
		}
		if tok.kind == vtIdent && tok.lexeme == "begin" {
			p.advance()
			for p.curr().kind != vtEOF && !(p.curr().kind == vtIdent && p.curr().lexeme == "end") {
				walk()
			}
			if p.curr().kind == vtIdent && p.curr().lexeme == "end" {
				p.advance()
			}
			return
		}
		if tok.kind == vtIdent && tok.lexeme == "if" {
			p.advance()
			cond := p.parseParenExpr()
			tm := p.captureAssignments(isSeq)
			em := map[string]*Expr{}
			if p.curr().kind == vtIdent && p.curr().lexeme == "else" {
				p.advance()
				em = p.captureAssignments(isSeq)
			}
			for k, te := range tm {
				fe := em[k]
				if fe == nil {
					fe = &Expr{Kind: "literal", Value: 0, Width: 1}
				}
				res[k] = &Expr{Kind: "call", Name: "MUX", Args: []*Expr{cond, fe, te}, Line: tok.line, Column: tok.col}
			}
			return
		}
		if tok.kind == vtIdent {
			lhs := tok.lexeme
			p.advance()
			if p.curr().kind == vtLBracket {
				p.skipBrackets()
			}
			if p.curr().kind == vtLEQ || p.curr().kind == vtEqual {
				p.advance()
				res[lhs] = p.parseExpr()
				p.consumeSemi()
				return
			}
			p.syncSemi()
			return
		}
		p.advance()
	}
	walk()
	return res
}

func (p *vParser) skipSingleStmt() {
	if p.curr().kind == vtIdent && p.curr().lexeme == "begin" {
		depth := 0
		for p.curr().kind != vtEOF {
			if p.curr().kind == vtIdent && p.curr().lexeme == "begin" {
				depth++
			} else if p.curr().kind == vtIdent && p.curr().lexeme == "end" {
				depth--
				p.advance()
				if depth <= 0 {
					return
				}
				continue
			}
			p.advance()
		}
		return
	}
	p.syncSemi()
}

func isResetCond(e *Expr) bool {
	if e == nil {
		return false
	}
	if e.Kind == "ident" && isResetName(e.Name) {
		return true
	}
	if e.Kind == "call" && e.Name == "NOT" && len(e.Args) == 1 && e.Args[0].Kind == "ident" && isResetName(e.Args[0].Name) {
		return true
	}
	return false
}

func (p *vParser) emitAssign(name string, expr *Expr, isReg bool, width, line, col int) {
	if expr == nil {
		return
	}
	if p.outputSet[name] {
		if isReg {
			// For sequential output register `output reg y`, synthesize an internal pipeline `reg` then drive `y`!
			p.tmpCount++
			tmpName := fmt.Sprintf("_ff_%s_%d", name, p.tmpCount)
			p.ast.Stmts = append(p.ast.Stmts, Stmt{
				Kind:   "reg",
				Name:   tmpName,
				Width:  width,
				Expr:   expr,
				Line:   line,
				Column: col,
			})
			p.ast.Stmts = append(p.ast.Stmts, Stmt{
				Kind:   "assign",
				Name:   name,
				Width:  width,
				Expr:   &Expr{Kind: "ident", Name: tmpName, Line: line, Column: col},
				Line:   line,
				Column: col,
			})
		} else {
			p.ast.Stmts = append(p.ast.Stmts, Stmt{
				Kind:   "assign",
				Name:   name,
				Width:  width,
				Expr:   expr,
				Line:   line,
				Column: col,
			})
		}
		return
	}
	kind := "wire"
	if isReg || p.regSet[name] {
		kind = "reg"
	}
	p.ast.Stmts = append(p.ast.Stmts, Stmt{
		Kind:   kind,
		Name:   name,
		Width:  width,
		Expr:   expr,
		Line:   line,
		Column: col,
	})
}

func (p *vParser) parseParenExpr() *Expr {
	if p.curr().kind == vtLParen {
		p.advance()
		e := p.parseExpr()
		if p.curr().kind == vtRParen {
			p.advance()
		}
		return e
	}
	return p.parseExpr()
}

// Expression parser with Verilog precedence: ternary -> bitwise -> shift -> cmp -> add -> mul -> unary -> primary
func (p *vParser) parseExpr() *Expr {
	return p.parseTernary()
}

func (p *vParser) parseTernary() *Expr {
	cond := p.parseBitOr()
	if p.curr().kind == vtQuestion {
		tok := p.curr()
		p.advance()
		tExpr := p.parseExpr()
		if p.curr().kind == vtColon {
			p.advance()
		}
		fExpr := p.parseExpr()
		return &Expr{Kind: "call", Name: "MUX", Args: []*Expr{cond, fExpr, tExpr}, Line: tok.line, Column: tok.col}
	}
	return cond
}

func (p *vParser) parseBitOr() *Expr {
	left := p.parseBitXor()
	for p.curr().kind == vtOr {
		tok := p.curr()
		p.advance()
		right := p.parseBitXor()
		left = &Expr{Kind: "call", Name: "OR", Args: []*Expr{left, right}, Line: tok.line, Column: tok.col}
	}
	return left
}

func (p *vParser) parseBitXor() *Expr {
	left := p.parseBitAnd()
	for p.curr().kind == vtXor || p.curr().kind == vtXnor {
		tok := p.curr()
		op := "XOR"
		if tok.kind == vtXnor {
			op = "XNOR"
		}
		p.advance()
		right := p.parseBitAnd()
		left = &Expr{Kind: "call", Name: op, Args: []*Expr{left, right}, Line: tok.line, Column: tok.col}
	}
	return left
}

func (p *vParser) parseBitAnd() *Expr {
	left := p.parseCmp()
	for p.curr().kind == vtAnd {
		tok := p.curr()
		p.advance()
		right := p.parseCmp()
		left = &Expr{Kind: "call", Name: "AND", Args: []*Expr{left, right}, Line: tok.line, Column: tok.col}
	}
	return left
}

func (p *vParser) parseCmp() *Expr {
	left := p.parseShift()
	for p.curr().kind == vtEQ || p.curr().kind == vtNEQ || p.curr().kind == vtLT || p.curr().kind == vtGT || p.curr().kind == vtGTE || p.curr().kind == vtLEQ {
		tok := p.curr()
		p.advance()
		right := p.parseShift()
		left = &Expr{Kind: "call", Name: "CMP", Args: []*Expr{left, right}, Line: tok.line, Column: tok.col}
	}
	return left
}

func (p *vParser) parseShift() *Expr {
	left := p.parseAdd()
	for p.curr().kind == vtSHL || p.curr().kind == vtSHR {
		tok := p.curr()
		op := "SHL"
		if tok.kind == vtSHR {
			op = "SHR"
		}
		p.advance()
		right := p.parseAdd()
		left = &Expr{Kind: "call", Name: op, Args: []*Expr{left, right}, Line: tok.line, Column: tok.col}
	}
	return left
}

func (p *vParser) parseAdd() *Expr {
	left := p.parseMul()
	for p.curr().kind == vtPlus || p.curr().kind == vtMinus {
		tok := p.curr()
		op := "ADD"
		if tok.kind == vtMinus {
			op = "SUB"
		}
		p.advance()
		right := p.parseMul()
		left = &Expr{Kind: "call", Name: op, Args: []*Expr{left, right}, Line: tok.line, Column: tok.col}
	}
	return left
}

func (p *vParser) parseMul() *Expr {
	left := p.parseUnary()
	for p.curr().kind == vtStar || p.curr().kind == vtSlash {
		tok := p.curr()
		op := "MUL"
		if tok.kind == vtSlash {
			op = "DIV"
		}
		p.advance()
		right := p.parseUnary()
		left = &Expr{Kind: "call", Name: op, Args: []*Expr{left, right}, Line: tok.line, Column: tok.col}
	}
	return left
}

func (p *vParser) parseUnary() *Expr {
	tok := p.curr()
	if tok.kind == vtTilde || tok.kind == vtBang {
		p.advance()
		operand := p.parseUnary()
		return &Expr{Kind: "call", Name: "NOT", Args: []*Expr{operand}, Line: tok.line, Column: tok.col}
	}
	return p.parsePrimary()
}

func (p *vParser) parsePrimary() *Expr {
	tok := p.curr()
	switch tok.kind {
	case vtNumber:
		p.advance()
		v, w, _ := parseVerilogLiteral(tok.lexeme)
		return &Expr{Kind: "literal", Value: v, Width: w, Line: tok.line, Column: tok.col}
	case vtIdent:
		p.advance()
		// Hard-IP Macro Call: e.g., TENSOR(a, b, mode)
		if p.curr().kind == vtLParen {
			p.advance()
			var args []*Expr
			if p.curr().kind != vtRParen {
				for {
					args = append(args, p.parseExpr())
					if p.curr().kind == vtComma {
						p.advance()
						continue
					}
					break
				}
			}
			if p.curr().kind == vtRParen {
				p.advance()
			}
			return &Expr{Kind: "call", Name: strings.ToUpper(tok.lexeme), Args: args, Line: tok.line, Column: tok.col}
		}
		if p.curr().kind == vtLBracket {
			p.skipBrackets()
		}
		if v, ok := p.params[tok.lexeme]; ok {
			return &Expr{Kind: "literal", Value: v, Width: 8, Line: tok.line, Column: tok.col}
		}
		return &Expr{Kind: "ident", Name: tok.lexeme, Line: tok.line, Column: tok.col}
	case vtLParen:
		p.advance()
		e := p.parseExpr()
		if p.curr().kind == vtRParen {
			p.advance()
		}
		return e
	case vtLBrace:
		p.advance()
		var args []*Expr
		for p.curr().kind != vtEOF && p.curr().kind != vtRBrace {
			args = append(args, p.parseExpr())
			if p.curr().kind == vtComma {
				p.advance()
			}
		}
		if p.curr().kind == vtRBrace {
			p.advance()
		}
		if len(args) == 1 {
			return args[0]
		}
		return &Expr{Kind: "call", Name: "CONCAT", Args: args, Line: tok.line, Column: tok.col}
	default:
		if tok.kind != vtEOF && tok.kind != vtSemi {
			p.advance()
		}
		return &Expr{Kind: "literal", Value: 0, Width: 1, Line: tok.line, Column: tok.col}
	}
}

func parseVerilogLiteral(raw string) (uint64, int, error) {
	s := strings.ReplaceAll(strings.ToLower(strings.TrimSpace(raw)), "_", "")
	if strings.Contains(s, "'") {
		parts := strings.SplitN(s, "'", 2)
		w := 1
		if parts[0] != "" {
			if pw, err := strconv.Atoi(parts[0]); err == nil && pw > 0 {
				w = pw
			}
		}
		body := parts[1]
		if len(body) >= 2 {
			base := body[0]
			digits := body[1:]
			var val uint64
			var err error
			switch base {
			case 'b':
				val, err = strconv.ParseUint(digits, 2, 64)
			case 'h':
				val, err = strconv.ParseUint(digits, 16, 64)
			case 'o':
				val, err = strconv.ParseUint(digits, 8, 64)
			default:
				val, err = strconv.ParseUint(digits, 10, 64)
			}
			return val, clampInt(w, 1, 64), err
		}
		return 0, clampInt(w, 1, 64), nil
	}
	return parseNumericLiteral(s)
}

func (p *vParser) skipBrackets() {
	if p.curr().kind != vtLBracket {
		return
	}
	depth := 0
	for p.curr().kind != vtEOF {
		if p.curr().kind == vtLBracket {
			depth++
		} else if p.curr().kind == vtRBracket {
			depth--
			p.advance()
			if depth <= 0 {
				return
			}
			continue
		}
		p.advance()
	}
}

func (p *vParser) widthOr1(name string) int {
	if w, ok := p.widthMap[name]; ok && w > 0 {
		return w
	}
	return 1
}

func (p *vParser) curr() vToken {
	if p.pos >= len(p.tokens) {
		return p.tokens[len(p.tokens)-1]
	}
	return p.tokens[p.pos]
}

func (p *vParser) advance() {
	if p.pos < len(p.tokens)-1 {
		p.pos++
	}
}

func (p *vParser) consumeSemi() {
	if p.curr().kind == vtSemi {
		p.advance()
	}
}

func (p *vParser) syncSemi() {
	for p.curr().kind != vtEOF && p.curr().kind != vtSemi {
		p.advance()
	}
	if p.curr().kind == vtSemi {
		p.advance()
	}
}

func (p *vParser) addError(line, col int, msg, hint string) {
	p.diags = append(p.diags, Diagnostic{
		Line:     line,
		Column:   col,
		Severity: "error",
		Message:  msg,
		Hint:     hint,
	})
}
