import type { Diagnostic, PortDecl } from "../types";
import { getNodeSpec } from "./specs";

export interface Expr {
  kind: "ident" | "literal" | "call";
  name: string;
  value: number;
  width: number;
  args: Expr[];
  line: number;
  column: number;
}

export interface Stmt {
  kind: "wire" | "reg" | "assign";
  name: string;
  width: number;
  expr: Expr;
  line: number;
  column: number;
}

export interface ChipAST {
  language: "siliconhdl" | "verilog";
  name: string;
  node: string;
  voltage: number;
  cores: number;
  arch: string;
  hasClock: boolean;
  hasReset: boolean;
  inputs: PortDecl[];
  outputs: PortDecl[];
  stmts: Stmt[];
}

export function isVerilogSource(src: string): boolean {
  const cleaned = src.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/\/\/.*/g, " ");
  return /\bmodule\s+[a-zA-Z_][a-zA-Z0-9_]*/.test(cleaned);
}

const isDigit = (c: string) => c >= "0" && c <= "9";
const isAlphaNum = (c: string) => /[a-zA-Z0-9]/.test(c);
const isIdentStart = (c: string) => /[a-zA-Z_]/.test(c);
const isIdentPart = (c: string) => /[a-zA-Z0-9_-]/.test(c);

function parseNumericLiteral(raw: string): { val: number; width: number } {
  const s = raw.toLowerCase().replace(/_/g, "").trim();
  if (s.startsWith("0b")) {
    const bits = s.slice(2);
    const val = parseInt(bits, 2) || 0;
    return { val: val >>> 0, width: Math.min(Math.max(bits.length, 1), 64) };
  }
  if (s.startsWith("0x")) {
    const hex = s.slice(2);
    const val = parseInt(hex, 16) || 0;
    return { val: val >>> 0, width: Math.min(Math.max(hex.length * 4, 1), 64) };
  }
  const val = parseInt(s, 10) || 0;
  let w = 1;
  while (Math.pow(2, w) <= val && w < 32) w++;
  return { val: val >>> 0, width: w };
}

function parseVerilogLiteral(raw: string): { val: number; width: number } {
  const s = raw.toLowerCase().replace(/_/g, "").trim();
  if (s.includes("'")) {
    const [wStr, body] = s.split("'", 2);
    const w = Math.max(1, Math.min(parseInt(wStr || "1", 10) || 1, 64));
    if (body && body.length >= 2) {
      const base = body[0];
      const digits = body.slice(1);
      const radix = base === "b" ? 2 : base === "h" ? 16 : base === "o" ? 8 : 10;
      const val = parseInt(digits, radix) || 0;
      return { val: val >>> 0, width: w };
    }
    return { val: 0, width: w };
  }
  return parseNumericLiteral(s);
}

interface STok {
  kind: "eof" | "ident" | "string" | "number" | "sym";
  lexeme: string;
  line: number;
  col: number;
}

export function parseSiliconHDL(src: string): { ast: ChipAST; diags: Diagnostic[] } {
  const toks: STok[] = [];
  const diags: Diagnostic[] = [];
  let pos = 0;
  let line = 1;
  let col = 1;

  const adv = () => {
    if (src[pos] === "\n") {
      line++;
      col = 1;
    } else {
      col++;
    }
    pos++;
  };

  while (pos < src.length) {
    const ch = src[pos];
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      adv();
      continue;
    }
    if (ch === "/" && src[pos + 1] === "/") {
      while (pos < src.length && src[pos] !== "\n") adv();
      continue;
    }
    if (ch === "#") {
      while (pos < src.length && src[pos] !== "\n") adv();
      continue;
    }
    if (ch === "/" && src[pos + 1] === "*") {
      adv();
      adv();
      while (pos < src.length) {
        if (src[pos] === "*" && src[pos + 1] === "/") {
          adv();
          adv();
          break;
        }
        adv();
      }
      continue;
    }

    const sl = line;
    const sc = col;
    if ("{}()[]:;,=".includes(ch)) {
      toks.push({ kind: "sym", lexeme: ch, line: sl, col: sc });
      adv();
      continue;
    }
    if (ch === '"') {
      adv();
      let buf = "";
      let closed = false;
      while (pos < src.length) {
        if (src[pos] === '"') {
          adv();
          closed = true;
          break;
        }
        if (src[pos] === "\n") break;
        buf += src[pos];
        adv();
      }
      if (!closed) {
        diags.push({
          line: sl,
          column: sc,
          severity: "error",
          message: 'String tidak ditutup dengan tanda kutip (").',
          hint: 'Contoh: chip "Nusantara-X1" { ... }',
        });
      }
      toks.push({ kind: "string", lexeme: buf, line: sl, col: sc });
      continue;
    }
    if (isDigit(ch)) {
      let buf = "";
      while (pos < src.length && (isAlphaNum(src[pos]) || src[pos] === "." || src[pos] === "_")) {
        buf += src[pos];
        adv();
      }
      toks.push({ kind: "number", lexeme: buf, line: sl, col: sc });
      continue;
    }
    if (isIdentStart(ch)) {
      let buf = "";
      while (pos < src.length && isIdentPart(src[pos])) {
        buf += src[pos];
        adv();
      }
      toks.push({ kind: "ident", lexeme: buf, line: sl, col: sc });
      continue;
    }
    diags.push({
      line: sl,
      column: sc,
      severity: "error",
      message: `Karakter tidak dikenal: '${ch}'`,
      hint: "Hapus karakter ini atau gunakan komentar //.",
    });
    adv();
  }
  toks.push({ kind: "eof", lexeme: "", line, col });

  const ast: ChipAST = {
    language: "siliconhdl",
    name: "CustomChip",
    node: "7nm",
    voltage: 0.85,
    cores: 1,
    arch: "custom",
    hasClock: false,
    hasReset: false,
    inputs: [],
    outputs: [],
    stmts: [],
  };

  let p = 0;
  const curr = () => toks[Math.min(p, toks.length - 1)];
  const peek = (o: number) => toks[Math.min(p + o, toks.length - 1)];
  const next = () => {
    const t = curr();
    if (p < toks.length - 1) p++;
    return t;
  };
  const consumeSemi = () => {
    if (curr().lexeme === ";") next();
  };
  const syncSemi = () => {
    while (curr().kind !== "eof" && curr().lexeme !== ";" && curr().lexeme !== "}") next();
    consumeSemi();
  };
  const parseOptWidth = () => {
    if (curr().lexeme !== "[") return 0;
    next();
    const t = next();
    const v = parseInt(t.lexeme, 10);
    if (curr().lexeme === "]") next();
    return Number.isFinite(v) && v >= 1 && v <= 256 ? v : 1;
  };
  const parseExpr = (): Expr => {
    const t = curr();
    if (t.kind === "number") {
      next();
      const { val, width } = parseNumericLiteral(t.lexeme);
      return { kind: "literal", name: "", value: val, width, args: [], line: t.line, column: t.col };
    }
    if (t.kind === "ident") {
      next();
      if (curr().lexeme === "(") {
        next();
        const args: Expr[] = [];
        if (curr().lexeme !== ")") {
          while (curr().kind !== "eof") {
            args.push(parseExpr());
            if (curr().lexeme === ",") {
              next();
              continue;
            }
            break;
          }
        }
        if (curr().lexeme === ")") next();
        return { kind: "call", name: t.lexeme.toUpperCase(), value: 0, width: 1, args, line: t.line, column: t.col };
      }
      return { kind: "ident", name: t.lexeme, value: 0, width: 1, args: [], line: t.line, column: t.col };
    }
    diags.push({ line: t.line, column: t.col, severity: "error", message: `Ekspresi diharapkan, ditemukan '${t.lexeme}'.` });
    if (t.kind !== "eof" && t.lexeme !== ";" && t.lexeme !== "}") next();
    return { kind: "literal", name: "", value: 0, width: 1, args: [], line: t.line, column: t.col };
  };

  if (curr().kind === "eof") {
    diags.push({ line: 1, column: 1, severity: "error", message: "Kode SiliconHDL kosong." });
    return { ast, diags };
  }

  if (curr().kind === "ident" && curr().lexeme.toLowerCase() === "chip") {
    next();
    if (curr().kind === "string" || curr().kind === "ident") {
      ast.name = next().lexeme.trim() || "CustomChip";
    }
    if (curr().lexeme === "{") next();
  }

  while (curr().kind !== "eof" && curr().lexeme !== "}") {
    const t = curr();
    if (t.lexeme === ";") {
      next();
      continue;
    }
    if (t.kind !== "ident") {
      diags.push({ line: t.line, column: t.col, severity: "error", message: `Token tidak terduga '${t.lexeme}'.` });
      syncSemi();
      continue;
    }
    const kw = t.lexeme.toLowerCase();
    if (peek(1).lexeme === ":") {
      next();
      next();
      const vt = next();
      const raw = vt.lexeme.replace(/^"|"$/g, "").trim();
      if (kw === "node") {
        const n = raw.toLowerCase();
        ast.node = n.endsWith("nm") ? n : `${n}nm`;
      } else if (kw === "voltage") {
        const v = parseFloat(raw.toUpperCase().replace(/V$/, ""));
        if (Number.isFinite(v)) ast.voltage = v;
        else diags.push({ line: vt.line, column: vt.col, severity: "error", message: `Voltage tidak valid: '${vt.lexeme}'.` });
      } else if (kw === "cores") {
        const c = parseInt(raw, 10);
        if (Number.isFinite(c)) ast.cores = c;
        else diags.push({ line: vt.line, column: vt.col, severity: "error", message: `Cores tidak valid: '${vt.lexeme}'.` });
      } else if (kw === "arch") {
        ast.arch = raw.toLowerCase();
      } else if (kw === "name") {
        ast.name = raw;
      }
      consumeSemi();
      continue;
    }

    if (kw === "input") {
      next();
      while (curr().kind === "ident") {
        const nt = next();
        const w = parseOptWidth() || 1;
        ast.inputs.push({ name: nt.lexeme, dir: "input", width: w, line: nt.line });
        if (curr().lexeme === ",") {
          next();
          continue;
        }
        break;
      }
      consumeSemi();
      continue;
    }
    if (kw === "output") {
      next();
      if (curr().kind !== "ident") {
        syncSemi();
        continue;
      }
      const nt = next();
      const w = parseOptWidth();
      if (curr().lexeme === "=") {
        next();
        ast.stmts.push({ kind: "assign", name: nt.lexeme, width: w, expr: parseExpr(), line: nt.line, column: nt.col });
      } else {
        ast.outputs.push({ name: nt.lexeme, dir: "output", width: w || 1, line: nt.line });
        while (curr().lexeme === ",") {
          next();
          if (curr().kind !== "ident") break;
          const ot = next();
          ast.outputs.push({ name: ot.lexeme, dir: "output", width: parseOptWidth() || 1, line: ot.line });
        }
      }
      consumeSemi();
      continue;
    }
    if (kw === "wire" || kw === "reg") {
      next();
      if (curr().kind !== "ident") {
        syncSemi();
        continue;
      }
      const nt = next();
      const w = parseOptWidth();
      if (curr().lexeme !== "=") {
        diags.push({ line: nt.line, column: nt.col, severity: "error", message: `Tanda '=' diharapkan pada ${kw} '${nt.lexeme}'.` });
        syncSemi();
        continue;
      }
      next();
      ast.stmts.push({ kind: kw, name: nt.lexeme, width: w, expr: parseExpr(), line: nt.line, column: nt.col });
      consumeSemi();
      continue;
    }
    if (peek(1).lexeme === "=") {
      const nt = next();
      next();
      ast.stmts.push({ kind: "assign", name: nt.lexeme, width: 0, expr: parseExpr(), line: nt.line, column: nt.col });
      consumeSemi();
      continue;
    }
    diags.push({ line: t.line, column: t.col, severity: "error", message: `Pernyataan tidak dikenal: '${t.lexeme}'.` });
    syncSemi();
  }

  return { ast, diags };
}

const isClockName = (n: string) => ["clk", "clock", "i_clk"].includes(n.toLowerCase());
const isResetName = (n: string) => ["rst", "rst_n", "reset", "reset_n", "i_rst"].includes(n.toLowerCase());

export function parseVerilog(src: string): { ast: ChipAST; diags: Diagnostic[] } {
  const toks: { kind: string; lexeme: string; line: number; col: number }[] = [];
  const diags: Diagnostic[] = [];
  let pos = 0;
  let line = 1;
  let col = 1;

  const adv = () => {
    if (src[pos] === "\n") {
      line++;
      col = 1;
    } else {
      col++;
    }
    pos++;
  };

  while (pos < src.length) {
    const ch = src[pos];
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      adv();
      continue;
    }
    if (ch === "/" && src[pos + 1] === "/") {
      while (pos < src.length && src[pos] !== "\n") adv();
      continue;
    }
    if (ch === "/" && src[pos + 1] === "*") {
      adv();
      adv();
      while (pos < src.length) {
        if (src[pos] === "*" && src[pos + 1] === "/") {
          adv();
          adv();
          break;
        }
        adv();
      }
      continue;
    }
    if (ch === "`") {
      while (pos < src.length && src[pos] !== "\n") adv();
      continue;
    }

    const sl = line;
    const sc = col;
    const two = src.slice(pos, pos + 2);
    if (["(*", "*)", "<=", "==", "!=", ">=", "<<", ">>", "~^", "^~", "&&", "||"].includes(two)) {
      toks.push({ kind: "sym", lexeme: two, line: sl, col: sc });
      adv();
      adv();
      continue;
    }
    if ("()[]:;,?=<>{}+-*/&|^~!@".includes(ch)) {
      toks.push({ kind: "sym", lexeme: ch, line: sl, col: sc });
      adv();
      continue;
    }
    if (ch === '"') {
      adv();
      let buf = "";
      while (pos < src.length && src[pos] !== '"' && src[pos] !== "\n") {
        buf += src[pos];
        adv();
      }
      if (src[pos] === '"') adv();
      toks.push({ kind: "string", lexeme: buf, line: sl, col: sc });
      continue;
    }
    if (isDigit(ch) || ch === "'") {
      let buf = "";
      while (pos < src.length && (isAlphaNum(src[pos]) || src[pos] === "'" || src[pos] === "_" || src[pos] === ".")) {
        buf += src[pos];
        adv();
      }
      toks.push({ kind: "number", lexeme: buf, line: sl, col: sc });
      continue;
    }
    if (isIdentStart(ch)) {
      let buf = "";
      while (pos < src.length && (isAlphaNum(src[pos]) || src[pos] === "_")) {
        buf += src[pos];
        adv();
      }
      toks.push({ kind: "ident", lexeme: buf, line: sl, col: sc });
      continue;
    }
    adv();
  }
  toks.push({ kind: "eof", lexeme: "", line, col });

  const ast: ChipAST = {
    language: "verilog",
    name: "verilog_chip",
    node: "5nm",
    voltage: 0,
    cores: 1,
    arch: "custom",
    hasClock: false,
    hasReset: false,
    inputs: [],
    outputs: [],
    stmts: [],
  };

  const applyAttr = (k: string, v: string) => {
    const clean = v.replace(/^"|"$/g, "").trim();
    const kl = k.toLowerCase();
    if (kl === "node") {
      const n = clean.toLowerCase();
      ast.node = n.endsWith("nm") ? n : `${n}nm`;
    } else if (kl === "voltage") {
      const num = parseFloat(clean.toUpperCase().replace(/V$/, ""));
      if (Number.isFinite(num)) ast.voltage = num;
    } else if (kl === "cores") {
      const c = parseInt(clean, 10);
      if (Number.isFinite(c)) ast.cores = c;
    } else if (kl === "arch") {
      ast.arch = clean.toLowerCase();
    } else if (kl === "name" && clean) {
      ast.name = clean;
    }
  };

  // Comment directives // @node 2nm
  for (const l of src.split("\n")) {
    const m = l.match(/\/\/\s*@([a-zA-Z]+)\s+([^\r\n]+)/);
    if (m) applyAttr(m[1], m[2]);
  }

  let p = 0;
  const params = new Map<string, number>();
  const inputSet = new Set<string>();
  const outputSet = new Set<string>();
  const regSet = new Set<string>();
  const widthMap = new Map<string, number>();
  let tmpCount = 0;

  const curr = () => toks[Math.min(p, toks.length - 1)];
  const next = () => {
    const t = curr();
    if (p < toks.length - 1) p++;
    return t;
  };
  const consumeSemi = () => {
    if (curr().lexeme === ";") next();
  };
  const syncSemi = () => {
    while (curr().kind !== "eof" && curr().lexeme !== ";") next();
    consumeSemi();
  };
  const skipBrackets = () => {
    if (curr().lexeme !== "[") return;
    let d = 0;
    while (curr().kind !== "eof") {
      if (curr().lexeme === "[") d++;
      else if (curr().lexeme === "]") {
        d--;
        next();
        if (d <= 0) return;
        continue;
      }
      next();
    }
  };
  const parseAttrs = () => {
    if (curr().lexeme !== "(*") return;
    next();
    while (curr().kind !== "eof" && curr().lexeme !== "*)") {
      if (curr().kind === "ident") {
        const k = next().lexeme;
        if (curr().lexeme === "=") {
          next();
          applyAttr(k, next().lexeme);
        }
      } else {
        next();
      }
      if (curr().lexeme === ",") next();
    }
    if (curr().lexeme === "*)") next();
  };
  const evalConst = (): number => {
    let v = 0;
    if (curr().kind === "number") v = parseVerilogLiteral(next().lexeme).val;
    else if (curr().kind === "ident") v = params.get(next().lexeme) ?? 0;
    if (curr().lexeme === "-") {
      next();
      return Math.max(0, v - evalConst());
    }
    if (curr().lexeme === "+") {
      next();
      return v + evalConst();
    }
    return v;
  };
  const parseRangeWidth = (): number => {
    if (curr().lexeme !== "[") return 1;
    next();
    const msb = evalConst();
    let lsb = 0;
    if (curr().lexeme === ":") {
      next();
      lsb = evalConst();
    }
    if (curr().lexeme === "]") next();
    const w = Math.abs(msb - lsb) + 1;
    return w >= 1 && w <= 256 ? w : 8;
  };
  const addPort = (dir: "input" | "output", name: string, width: number, isReg: boolean, ln: number) => {
    const w = width > 0 ? width : 1;
    if (isClockName(name)) {
      ast.hasClock = true;
      widthMap.set(name, w);
      return;
    }
    if (isResetName(name)) {
      ast.hasReset = true;
      widthMap.set(name, w);
      return;
    }
    if (dir === "input") {
      if (!inputSet.has(name)) {
        inputSet.add(name);
        widthMap.set(name, w);
        ast.inputs.push({ name, dir: "input", width: w, line: ln });
      }
    } else {
      if (!outputSet.has(name)) {
        outputSet.add(name);
        widthMap.set(name, w);
        ast.outputs.push({ name, dir: "output", width: w, line: ln });
      }
      if (isReg) regSet.add(name);
    }
  };
  const emitAssign = (name: string, expr: Expr, isReg: boolean, width: number, ln: number, cl: number) => {
    if (outputSet.has(name)) {
      if (isReg) {
        tmpCount++;
        const tmp = `_ff_${name}_${tmpCount}`;
        ast.stmts.push({ kind: "reg", name: tmp, width, expr, line: ln, column: cl });
        ast.stmts.push({
          kind: "assign",
          name,
          width,
          expr: { kind: "ident", name: tmp, value: 0, width, args: [], line: ln, column: cl },
          line: ln,
          column: cl,
        });
      } else {
        ast.stmts.push({ kind: "assign", name, width, expr, line: ln, column: cl });
      }
      return;
    }
    ast.stmts.push({ kind: isReg || regSet.has(name) ? "reg" : "wire", name, width, expr, line: ln, column: cl });
  };

  const parsePrimary = (): Expr => {
    const t = curr();
    if (t.kind === "number") {
      next();
      const { val, width } = parseVerilogLiteral(t.lexeme);
      return { kind: "literal", name: "", value: val, width, args: [], line: t.line, column: t.col };
    }
    if (t.kind === "ident") {
      next();
      if (curr().lexeme === "(") {
        next();
        const args: Expr[] = [];
        if (curr().lexeme !== ")") {
          while (curr().kind !== "eof") {
            args.push(parseExpr());
            if (curr().lexeme === ",") {
              next();
              continue;
            }
            break;
          }
        }
        if (curr().lexeme === ")") next();
        return { kind: "call", name: t.lexeme.toUpperCase(), value: 0, width: 1, args, line: t.line, column: t.col };
      }
      if (curr().lexeme === "[") skipBrackets();
      if (params.has(t.lexeme)) {
        return { kind: "literal", name: "", value: params.get(t.lexeme)!, width: 8, args: [], line: t.line, column: t.col };
      }
      return { kind: "ident", name: t.lexeme, value: 0, width: 1, args: [], line: t.line, column: t.col };
    }
    if (t.lexeme === "(") {
      next();
      const e = parseExpr();
      if (curr().lexeme === ")") next();
      return e;
    }
    if (t.lexeme === "{") {
      next();
      const args: Expr[] = [];
      while (curr().kind !== "eof" && curr().lexeme !== "}") {
        args.push(parseExpr());
        if (curr().lexeme === ",") next();
      }
      if (curr().lexeme === "}") next();
      return args.length === 1
        ? args[0]
        : { kind: "call", name: "CONCAT", value: 0, width: 1, args, line: t.line, column: t.col };
    }
    if (t.kind !== "eof" && t.lexeme !== ";") next();
    return { kind: "literal", name: "", value: 0, width: 1, args: [], line: t.line, column: t.col };
  };
  const parseUnary = (): Expr => {
    if (curr().lexeme === "~" || curr().lexeme === "!") {
      const t = next();
      return { kind: "call", name: "NOT", value: 0, width: 1, args: [parseUnary()], line: t.line, column: t.col };
    }
    return parsePrimary();
  };
  const parseMul = (): Expr => {
    let left = parseUnary();
    while (curr().lexeme === "*" || curr().lexeme === "/") {
      const t = next();
      left = { kind: "call", name: t.lexeme === "/" ? "DIV" : "MUL", value: 0, width: 1, args: [left, parseUnary()], line: t.line, column: t.col };
    }
    return left;
  };
  const parseAdd = (): Expr => {
    let left = parseMul();
    while (curr().lexeme === "+" || curr().lexeme === "-") {
      const t = next();
      left = { kind: "call", name: t.lexeme === "-" ? "SUB" : "ADD", value: 0, width: 1, args: [left, parseMul()], line: t.line, column: t.col };
    }
    return left;
  };
  const parseShift = (): Expr => {
    let left = parseAdd();
    while (curr().lexeme === "<<" || curr().lexeme === ">>") {
      const t = next();
      left = { kind: "call", name: t.lexeme === ">>" ? "SHR" : "SHL", value: 0, width: 1, args: [left, parseAdd()], line: t.line, column: t.col };
    }
    return left;
  };
  const parseCmp = (): Expr => {
    let left = parseShift();
    while (["==", "!=", "<", ">", ">=", "<="].includes(curr().lexeme)) {
      const t = next();
      left = { kind: "call", name: "CMP", value: 0, width: 1, args: [left, parseShift()], line: t.line, column: t.col };
    }
    return left;
  };
  const parseBitAnd = (): Expr => {
    let left = parseCmp();
    while (curr().lexeme === "&" || curr().lexeme === "&&") {
      const t = next();
      left = { kind: "call", name: "AND", value: 0, width: 1, args: [left, parseCmp()], line: t.line, column: t.col };
    }
    return left;
  };
  const parseBitXor = (): Expr => {
    let left = parseBitAnd();
    while (curr().lexeme === "^" || curr().lexeme === "~^" || curr().lexeme === "^~") {
      const t = next();
      left = { kind: "call", name: t.lexeme === "^" ? "XOR" : "XNOR", value: 0, width: 1, args: [left, parseBitAnd()], line: t.line, column: t.col };
    }
    return left;
  };
  const parseBitOr = (): Expr => {
    let left = parseBitXor();
    while (curr().lexeme === "|" || curr().lexeme === "||") {
      const t = next();
      left = { kind: "call", name: "OR", value: 0, width: 1, args: [left, parseBitXor()], line: t.line, column: t.col };
    }
    return left;
  };
  const parseExpr = (): Expr => {
    const cond = parseBitOr();
    if (curr().lexeme === "?") {
      const t = next();
      const te = parseExpr();
      if (curr().lexeme === ":") next();
      const fe = parseExpr();
      return { kind: "call", name: "MUX", value: 0, width: 1, args: [cond, fe, te], line: t.line, column: t.col };
    }
    return cond;
  };
  const parseParenExpr = (): Expr => {
    if (curr().lexeme === "(") {
      next();
      const e = parseExpr();
      if (curr().lexeme === ")") next();
      return e;
    }
    return parseExpr();
  };
  const isResetCond = (e: Expr) =>
    (e.kind === "ident" && isResetName(e.name)) ||
    (e.kind === "call" && e.name === "NOT" && e.args[0]?.kind === "ident" && isResetName(e.args[0].name));

  const skipSingle = () => {
    if (curr().lexeme === "begin") {
      let d = 0;
      while (curr().kind !== "eof") {
        if (curr().lexeme === "begin") d++;
        else if (curr().lexeme === "end") {
          d--;
          next();
          if (d <= 0) return;
          continue;
        }
        next();
      }
      return;
    }
    syncSemi();
  };

  const captureAssigns = (isSeq: boolean): Record<string, Expr> => {
    const out: Record<string, Expr> = {};
    const walk = () => {
      const t = curr();
      if (t.kind === "eof") return;
      if (t.lexeme === "begin") {
        next();
        while (curr().kind !== "eof" && curr().lexeme !== "end") walk();
        if (curr().lexeme === "end") next();
        return;
      }
      if (t.lexeme === "if") {
        next();
        const cond = parseParenExpr();
        const tm = captureAssigns(isSeq);
        let em: Record<string, Expr> = {};
        if (curr().lexeme === "else") {
          next();
          em = captureAssigns(isSeq);
        }
        for (const [k, te] of Object.entries(tm)) {
          const fe = em[k] ?? { kind: "literal", name: "", value: 0, width: 1, args: [], line: t.line, column: t.col };
          out[k] = { kind: "call", name: "MUX", value: 0, width: 1, args: [cond, fe, te], line: t.line, column: t.col };
        }
        return;
      }
      if (t.kind === "ident") {
        const lhs = next().lexeme;
        if (curr().lexeme === "[") skipBrackets();
        if (curr().lexeme === "<=" || curr().lexeme === "=") {
          next();
          out[lhs] = parseExpr();
          consumeSemi();
          return;
        }
        syncSemi();
        return;
      }
      next();
    };
    walk();
    return out;
  };

  const parseProc = (isSeq: boolean) => {
    const t = curr();
    if (t.kind === "eof") return;
    if (t.lexeme === "begin") {
      next();
      if (curr().lexeme === ":") {
        next();
        if (curr().kind === "ident") next();
      }
      while (curr().kind !== "eof" && curr().lexeme !== "end") parseProc(isSeq);
      if (curr().lexeme === "end") next();
      return;
    }
    if (t.lexeme === "if") {
      next();
      const cond = parseParenExpr();
      if (isResetCond(cond)) {
        ast.hasReset = true;
        skipSingle();
        if (curr().lexeme === "else") {
          next();
          parseProc(isSeq);
        }
        return;
      }
      const tm = captureAssigns(isSeq);
      let em: Record<string, Expr> = {};
      if (curr().lexeme === "else") {
        next();
        em = captureAssigns(isSeq);
      }
      for (const [k, te] of Object.entries(tm)) {
        const fe = em[k] ?? { kind: "literal", name: "", value: 0, width: 1, args: [], line: t.line, column: t.col };
        emitAssign(k, { kind: "call", name: "MUX", value: 0, width: 1, args: [cond, fe, te], line: t.line, column: t.col }, isSeq, widthMap.get(k) ?? 1, t.line, t.col);
      }
      return;
    }
    if (t.lexeme === "case") {
      next();
      const sel = parseParenExpr();
      const branches: Record<string, Expr[]> = {};
      const defaults: Record<string, Expr> = {};
      while (curr().kind !== "eof" && curr().lexeme !== "endcase") {
        let isDef = false;
        if (curr().lexeme === "default") {
          isDef = true;
          next();
        } else {
          while (curr().kind !== "eof" && curr().lexeme !== ":") next();
        }
        if (curr().lexeme === ":") next();
        const assigns = captureAssigns(isSeq);
        for (const [k, ex] of Object.entries(assigns)) {
          if (isDef) defaults[k] = ex;
          else {
            branches[k] = branches[k] ?? [];
            branches[k].push(ex);
          }
        }
      }
      if (curr().lexeme === "endcase") next();
      for (const [k, list] of Object.entries(branches)) {
        const args = [sel, ...list];
        if (defaults[k] && args.length < 9) args.push(defaults[k]);
        while (args.length < 3) args.push({ kind: "literal", name: "", value: 0, width: 1, args: [], line: t.line, column: t.col });
        emitAssign(k, { kind: "call", name: "MUX", value: 0, width: 1, args: args.slice(0, 9), line: t.line, column: t.col }, isSeq, widthMap.get(k) ?? 1, t.line, t.col);
      }
      return;
    }
    if (t.kind === "ident") {
      const lhs = next();
      if (curr().lexeme === "[") skipBrackets();
      if (curr().lexeme === "<=" || curr().lexeme === "=") {
        const useReg = isSeq || curr().lexeme === "<=";
        next();
        emitAssign(lhs.lexeme, parseExpr(), useReg, widthMap.get(lhs.lexeme) ?? 1, lhs.line, lhs.col);
        consumeSemi();
        return;
      }
      syncSemi();
      return;
    }
    next();
  };

  while (curr().lexeme === "(*") parseAttrs();
  if (curr().lexeme === "module") {
    next();
    if (curr().kind === "ident") ast.name = next().lexeme;
    if (curr().lexeme === "(") {
      next();
      let lastDir: "input" | "output" | "" = "";
      let lastReg = false;
      let lastW = 1;
      while (curr().kind !== "eof" && curr().lexeme !== ")") {
        if (curr().lexeme === "(*") {
          parseAttrs();
          continue;
        }
        const kw = curr().lexeme;
        if (curr().kind === "ident" && (kw === "input" || kw === "output" || kw === "inout")) {
          lastDir = kw === "output" ? "output" : "input";
          lastReg = false;
          lastW = 1;
          next();
          if (curr().kind === "ident" && ["wire", "reg", "logic"].includes(curr().lexeme)) {
            lastReg = curr().lexeme === "reg";
            next();
          }
          if (curr().kind === "ident" && ["signed", "unsigned"].includes(curr().lexeme)) next();
          if (curr().lexeme === "[") lastW = parseRangeWidth();
        }
        if (curr().kind === "ident") {
          const nt = next();
          if (lastDir) addPort(lastDir, nt.lexeme, lastW, lastReg, nt.line);
        }
        if (curr().lexeme === ",") {
          next();
          continue;
        }
        if (curr().lexeme !== ")") next();
      }
      if (curr().lexeme === ")") next();
    }
    consumeSemi();
  } else {
    diags.push({ line: 1, column: 1, severity: "error", message: "Deklarasi 'module <nama>' tidak ditemukan." });
    return { ast, diags };
  }

  while (curr().kind !== "eof") {
    const t = curr();
    if (t.lexeme === "endmodule") break;
    if (t.lexeme === "(*") {
      parseAttrs();
      continue;
    }
    if (t.lexeme === ";") {
      next();
      continue;
    }
    const kw = t.lexeme;
    if (kw === "parameter" || kw === "localparam") {
      next();
      while (curr().kind !== "eof" && curr().lexeme !== ";") {
        if (curr().kind === "ident") {
          const pn = next().lexeme;
          if (curr().lexeme === "=") {
            next();
            params.set(pn, evalConst());
          }
        } else next();
        if (curr().lexeme === ",") next();
      }
      consumeSemi();
    } else if (kw === "input" || kw === "output" || kw === "inout") {
      const dir: "input" | "output" = kw === "output" ? "output" : "input";
      next();
      let isReg = false;
      if (["wire", "reg", "logic"].includes(curr().lexeme)) {
        isReg = curr().lexeme === "reg";
        next();
      }
      if (curr().lexeme === "signed") next();
      const w = curr().lexeme === "[" ? parseRangeWidth() : 1;
      while (curr().kind === "ident") {
        const nt = next();
        addPort(dir, nt.lexeme, w, isReg, nt.line);
        if (curr().lexeme === ",") {
          next();
          continue;
        }
        break;
      }
      consumeSemi();
    } else if (kw === "wire" || kw === "reg" || kw === "logic") {
      const isReg = kw === "reg";
      next();
      if (curr().lexeme === "signed") next();
      const w = curr().lexeme === "[" ? parseRangeWidth() : 1;
      while (curr().kind === "ident") {
        const nt = next();
        widthMap.set(nt.lexeme, w);
        if (isReg) regSet.add(nt.lexeme);
        if (curr().lexeme === "=") {
          next();
          emitAssign(nt.lexeme, parseExpr(), isReg, w, nt.line, nt.col);
        }
        if (curr().lexeme === ",") {
          next();
          continue;
        }
        break;
      }
      consumeSemi();
    } else if (kw === "assign") {
      next();
      if (curr().kind === "ident") {
        const lhs = next();
        if (curr().lexeme === "[") skipBrackets();
        if (curr().lexeme === "=") {
          next();
          emitAssign(lhs.lexeme, parseExpr(), false, widthMap.get(lhs.lexeme) ?? 1, lhs.line, lhs.col);
        }
      }
      consumeSemi();
    } else if (kw === "always") {
      next();
      let isSeq = false;
      if (curr().lexeme === "@") {
        next();
        if (curr().lexeme === "(") {
          next();
          let d = 1;
          while (curr().kind !== "eof" && d > 0) {
            if (curr().lexeme === "(") d++;
            else if (curr().lexeme === ")") d--;
            else if (curr().lexeme === "posedge" || curr().lexeme === "negedge") {
              isSeq = true;
              ast.hasClock = true;
            }
            next();
          }
        } else next();
      }
      parseProc(isSeq);
    } else if (["and", "or", "xor", "xnor", "nand", "nor", "not"].includes(kw)) {
      const op = kw.toUpperCase();
      next();
      if (curr().kind === "ident") next(); // optional instance name
      if (curr().lexeme === "(") {
        next();
        let outName = "";
        const args: Expr[] = [];
        let idx = 0;
        while (curr().kind !== "eof" && curr().lexeme !== ")") {
          if (idx === 0 && curr().kind === "ident") outName = next().lexeme;
          else args.push(parseExpr());
          idx++;
          if (curr().lexeme === ",") next();
        }
        if (curr().lexeme === ")") next();
        if (outName && args.length >= 1) {
          emitAssign(outName, { kind: "call", name: op, value: 0, width: 1, args, line: t.line, column: t.col }, false, 1, t.line, t.col);
        }
      }
      consumeSemi();
    } else {
      syncSemi();
    }
  }

  if (ast.voltage === 0) {
    ast.voltage = getNodeSpec(ast.node)?.nominalVolt ?? 0.8;
  }
  return { ast, diags };
}
