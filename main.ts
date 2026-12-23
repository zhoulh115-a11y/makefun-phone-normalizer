import { readdirSync, readFileSync, writeFileSync } from "fs";

// Normalize messy phone numbers to E.164, or INVALID, following
// the kit's seven steps exactly. One pass per line: cut the
// extension tail, keep only digits and a leading +, then read
// the prefix, calling code, trunk and national number.

// Calling code table from the kit: code -> [trunk?, length mask]
// (bit n of the mask is set when a national number of n digits
// is allowed for that code).
const T: Record<string, [number, number]> = {};
const add = (code: string, trunk: number, lens: number[]) => {
  let m = 0;
  for (const n of lens) m |= 1 << n;
  T[code] = [trunk, m];
};
add("1", 0, [10]); add("20", 1, [8, 9, 10]); add("27", 1, [9]);
add("30", 0, [10]); add("31", 1, [9]); add("32", 1, [8, 9]);
add("33", 1, [9]); add("34", 0, [9]); add("39", 0, [6, 7, 8, 9, 10, 11]);
add("40", 1, [9]); add("41", 1, [9]); add("44", 1, [9, 10]);
add("45", 0, [8]); add("46", 1, [7, 8, 9]); add("47", 0, [8]);
add("48", 0, [9]); add("49", 1, [6, 7, 8, 9, 10, 11]);
add("51", 1, [8, 9]); add("52", 0, [10]); add("55", 1, [10, 11]);
add("56", 0, [9]); add("60", 1, [8, 9, 10]); add("61", 1, [9]);
add("64", 1, [8, 9, 10]); add("65", 0, [8]); add("66", 1, [8, 9]);
add("81", 1, [9, 10]); add("82", 1, [8, 9, 10]); add("84", 1, [9, 10]);
add("86", 1, [10, 11]); add("90", 1, [10]); add("91", 1, [10]);
add("92", 1, [9, 10]); add("94", 1, [9]); add("212", 1, [9]);
add("234", 1, [8, 10]); add("254", 1, [9]); add("351", 0, [9]);
add("353", 1, [7, 8, 9]); add("380", 1, [9]); add("420", 0, [9]);
add("852", 0, [8]); add("886", 1, [8, 9]); add("966", 1, [9]);
add("971", 1, [8, 9]); add("972", 1, [8, 9]);

const EXT = /^(?:x|ext\.?|extension|#)[ \t]*\d{1,6}[ \t]*$/i;
const BAD = /[^0-9+ \t\-./()]/;

function norm(line: string): string {
  if (line === "") return "INVALID";
  // Step 1: the first letter or # starts the tail; it must be
  // a well-formed extension or the line is INVALID. A hand
  // scan beats a regex search on these short lines.
  let cut = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line.charCodeAt(i);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 35) { cut = i; break; }
  }
  let num = line;
  if (cut >= 0) {
    if (!EXT.test(line.slice(cut))) return "INVALID";
    num = line.slice(0, cut);
  }
  // Step 2: only digits, one +, and noise may stand in the
  // number part; a + after any digit, or a second +, is INVALID.
  if (BAD.test(num)) return "INVALID";
  let plus = false, seenDigit = false, d = "";
  for (let i = 0; i < num.length; i++) {
    const c = num[i];
    if (c >= "0" && c <= "9") { seenDigit = true; d += c; }
    else if (c === "+") {
      if (plus || seenDigit) return "INVALID";
      plus = true;
    }
  }
  if (!seenDigit) return "INVALID";
  // Step 3: the international prefix, first fitting case wins.
  let intl: string;
  if (plus) intl = d;
  else if (d.startsWith("00")) intl = d.slice(2);
  else if (d.startsWith("011")) intl = d.slice(3);
  else if (d[0] === "0") return "INVALID";
  else if (d.length === 10 && d[0] >= "2" && d[0] <= "9") return "+1" + d;
  else intl = d;
  // Step 4: the calling code (no code prefixes another).
  let code = "", info: [number, number] | undefined;
  for (const len of [3, 2, 1]) {
    const cand = intl.slice(0, len);
    if (T[cand]) { code = cand; info = T[cand]; break; }
  }
  if (!info) return "INVALID";
  let nat = intl.slice(code.length);
  // Step 5: drop one trunk 0 where the table gives one.
  if (info[0] && nat[0] === "0") nat = nat.slice(1);
  // Step 6: length, and the first-digit rules.
  if (nat.length > 31 || !(info[1] & (1 << nat.length))) return "INVALID";
  if (nat[0] === "0" && code !== "39") return "INVALID";
  if (code === "1" && (nat[0] < "2" || nat[0] > "9")) return "INVALID";
  // Step 7: the answer.
  return "+" + code + nat;
}

let f = readdirSync("/input")[0];
let text = readFileSync("/input/" + f, "utf8");
let lines = text.split("\n");
if (lines.length && lines[lines.length - 1] === "") lines.pop();
let out = new Array<string>(lines.length);
for (let i = 0; i < lines.length; i++) {
  let l = lines[i];
  if (l.endsWith("\r")) l = l.slice(0, -1);
  out[i] = norm(l);
}
writeFileSync("/output/" + f.slice(0, -2) + "out", out.join("\n") + "\n");
