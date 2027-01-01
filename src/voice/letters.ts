// From letters to sounds, for words that are not in our list (words.ts). Our own rules, tried from top to bottom.
// One letter stands for one sound:
// vowels: i see, I sit, e day, E bed, a cat, A hot, c law, o go, U book, u too, V cup, R bird, @ about, Y my, W now, O boy
// consonants: p b t d k g f v s z h m n l r w, j yes, C chin, J jam, T thin, D this, S she, Z measure, N sing
// ' stands before the vowel with the main stress, , before one with a weaker stress.
export const VOWELS = "iIeEaAcoUuVR@YWO";
export const isVowel = (p: string) => p !== "" && VOWELS.includes(p);

// "before[letters]after=sounds". In before and after: V a vowel letter, C a consonant letter, ^ and $ the ends,
// # the ending of a word after which a long vowel stays long (e, ed, es, er, ing, y ...), ~ an e, i or y.
const RULES = `
[augh]t=c|[augh]=c|[aught]=ct|[au]=c|^[aw]a=@w|[aw]=c|[air]=Er|[ai]n$=e|[ai]=e|[ay]=e|[aye]=Y|[are]$=Er|[ar]#=Er|[arr]=Er|w[ar]C=cr|w[ar]$=cr|qu[ar]C=cr|[ar]V=Er|[ar]y$=Er|[ar]=Ar
[all]$=cl|[all]s=cl|[alk]=ck|[al]t=cl|[ald]=cld|[alm]$=Am|[alv]=av|^[al]ways=cl|[a]nge=e|[a]ste=e|[able]$=@b@l|[ach]e$=ek|[ae]=i|w[a]t=A|w[a]s=A|w[a]n=A|w[a]l=c|qu[a]l=A|qu[a]n=A|sh[a]ll=a|[ah]=A|[a]th#=e
[a]tion=e|[a]sion=e|[a]C#=e|[a]CC=a|[a]Cle$=e|[a]ble=e|[a]cious=e|[a]C$=a|[a]$=@|[a]VC=e|[a]=a
[bb]=b|m[b]$=|[b]t$=|[b]=b
[cch]=k|[cc]~=ks|[cc]=k|^[ch]r=k|[ch]r=k|s[ch]=k|[ch]em=k|^[ch]ar~=k|[ch]=C|[ck]=k|[cqu]=kw|[ci]a=S|[ci]o=S|[ci]en=S|s[c]~=|[c]~=s|[c]=k
[dd]=d|[dge]=J|[dg]=J|[d]=d
^[eau]=o|[eau]=o|[ear]C=R|[ear]=Ir|[ea]d$=E|[ea]lth=E|[ea]th=E|[ea]sure=E|[ea]nt=E|[ea]=i|[eer]=Ir|[ee]=i|[eigh]=e|[eir]=Er|[ei]n=e|[ei]=i|[ey]$=i|[ey]=e|[eur]=jUr|[eu]=u|[ew]=u|[eo]n$=@n|[eo]=io
[err]V=Er|[er]C=R|[er]$=R|[er]iC=Er|[er]i=Ir|[ere]$=Ir|[er]V=Er|^[e]C#=i|[e]C#=i|^[e]x=I|[e]$=|[e]CC=E|[e]Cle$=i|[e]=E
[ff]=f|[f]=f
[gg]=g|^[gh]=g|[gh]t=|[gh]=|^[gn]=n|[gn]$=n|[gn]s=n|[gu]e=g|^[gu]i=g|[gue]$=g|[ge]$=J|[gi]o=J|[g]e=J|[g]i=J|[g]y=J|[g]=g
^[h]o n=|V[h]C=|V[h]$=|[h]=h
[igh]=Y|[ign]$=Yn|[ign]m=Yn|[ier]$=iR|[ieu]=ju|[ie]f=i|[ie]ld=i|[ie]c=i|[ie]v=i|[ie]n=iE|^C[ie]$=Y|[ie]$=i|[ie]=i|[ire]=YR|[irr]=Ir|[ir]C=R|[ir]$=R|[ir]V=Ir|[i]nd$=Y|[i]ld$=Y|[i]gh=Y|[ique]$=ik|[i]sh=I|[i]sion=I|[i]tion=I|[ice]$=Ys|[ine]$=Yn|[ive]$=Iv|[i]C#=Y|[i]Cle$=Y|^b[i]C=Y|^[i]CV=Y|^C[i]V=Y|^CC[i]V=Y|[i]a=i|[i]o=i|[i]u=i|[i]$=i|[i]ety=Y|[i]=I
[j]=J
^[kn]=n|[kk]=k|[k]=k
[ll]=l|C[le]$=@l|[l]=l
^[mn]=n|[mn]$=m|th[m]$=@m|[mm]=m|[m]=m
[nn]=n|[ng]$=N|[nger]$=NR|[ng]C=Ng|[ng]s=N|[ng]th=N|[ng]a=Ng|[ng]o=Ng|[ng]u=Ng|[ng]l=Ng|[n]k=N|[n]x=N|[n]c$=N|[n]qu=N|[n]=n
[oor]=cr|[ook]=Uk|[ood]$=Ud|[oo]=u|[oar]=cr|[oa]=o|[oe]$=o|[oe]=i|[oi]=O|[oy]=O|[ought]=ct|[ough]=o|VCC[our]$=R|VC[our]$=R|[our]$=cr|[ourn]=Rn|[our]=cr|[ous]$=@s|[ould]=Ud|[oun]=Wn|[oup]=up|[ou]C$=W|[ou]s=W|[ou]=W|[ow]$=o|[ow]n$=W|[ow]er=W|[ow]d=W|[ow]s[ei]=W|[ow]l$=W|[ow]C=o|[ow]=o
w[or]k=R|w[or]C=R|[orr]=cr|[ore]=cr|[or]$=R|[or]=cr|[o]ld=o|[o]lt=o|[olk]=ok|[o]ll$=o|[o]st$=o|[o]ther=V|[o]ve=V|[o]ng=c|[o]ss=c|[o]ff=c|[o]ft=c|[o]g$=c|[on]ey=Vn|[o]C#=o|[o]tion=o|[o]Cle$=o|[o]$=o|[o]a=o|[o]es$=o|[o]V=o|[o]Cia=o|[o]=A
[pph]=f|[ph]=f|[pp]=p|^[pn]=n|^[ps]=s|^[pt]=t|[p]=p
[que]$=k|[qu]=kw|[q]=k
[rrh]=r|[rh]=r|[rr]=r|[r]=r
[sch]=sk|[sci]ou=S|[sc]~=s|[ssion]=S@n|[ssi]=S|[ss]ur=S|[ss]=s|V[si]on=Z|[si]on=S|V[s]ure=Z|[sh]=S|[sm]$=z@m|V[s]e$=z|V[s]V=z|[stl]=sl|[st]en=s|[s]=s
[tch]=C|[th]=T|[tt]=t|[ti]on=S|[ti]a=S|[ti]ou=S|[ti]en=S|[tu]re=CR|[tu]al=Cu|[t]=t
[uy]=Y|[ui]C=u|[ur]r=R|[ur]C=R|[ur]$=R|[ure]$=jUr|[ur]V=jUr|[ue]$=u|[u]ll$=U|^p[u]t=U|^p[u]sh=U|^[u]n=V|^[u]CV=ju|^[u]s#=ju|r[u]C#=u|l[u]C#=u|J[u]C#=u|s[u]C#=u|t[u]C#=u|d[u]C#=u|n[u]C#=u|[u]C#=ju|[u]CC=V|[u]Cle$=u|[u]CV=ju|[u]$=u|[u]V=u|[u]=V
[v]=v
[wh]o=h|[wh]=w|^[wr]=r|[w]=w
^[x]=z|[xc]~=ks|[x]i=kS|^e[x]V=gz|[x]=ks
^[y]=j|^C[y]$=Y|^CC[y]$=Y|[y]$=i|[y]C#=Y|^C[y]C=Y|[y]V=Y|f[y]$=Y|[y]=I
[zz]=z|[z]=z`;

type Rule = { at: string; before: RegExp | null; after: RegExp | null; out: string };
const part = (s: string) => s.replace(/C#/g, "(?:[bcdfgjklmnprstvz]|[tcs]h)#").replace(/C/g, "[bcdfghjklmnpqrstvwxz]").replace(/V/g, "[aeiouy]").replace(/~/g, "[eiy]").replace(/#/g, "(?:e[drs]?|ers?|ing|ings|y|ely|en|ement|eful|eless|est)$");
let table: Map<string, Rule[]> | null = null;
function rules(): Map<string, Rule[]> {
  if (table) return table;
  table = new Map();
  for (const line of RULES.split(/[|\n]/)) {
    const m = /^(.*)\[(.+)\](.*)=(.*)$/.exec(line); if (!m) continue;
    const list = table.get(m[2][0]) ?? []; table.set(m[2][0], list);
    list.push({ at: m[2], before: m[1] ? new RegExp(`${part(m[1])}$`) : null, after: m[3] ? new RegExp(`^${part(m[3])}`) : null, out: m[4] });
  }
  return table;
}

// Letters to sounds without stress.
export function plain(word: string): string {
  let out = "";
  for (let i = 0; i < word.length;) {
    const left = word.slice(0, i), list = rules().get(word[i]) ?? [];
    const r = list.find((x) => word.startsWith(x.at, i) && (!x.before || x.before.test(left)) && (!x.after || x.after.test(word.slice(i + x.at.length))));
    if (!r) { i++; continue; }
    out += r.out; i += r.at.length;
  }
  return out.replace(/([bdfgklmnprstvzSTJ])\1/g, "$1").replace(/([szSJCTrl]|^n|[^k]t|d)ju/g, "$1u");
}

const WEAK = /^(a[bcdfgpst]|be|de|dis|em|en|ex|im|in|ob|per|pre|re|se|sub|sup|sus|sur|un|com|con|cor|trans|mis)(?=[a-z]*[aeiouy])[a-z]+$/;
// Which vowel carries the stress. The end of the word decides first, then a weak beginning, then its weight.
export function stressed(word: string, sounds: string): string {
  const at = [...sounds].flatMap((p, i) => (isVowel(p) ? [i] : [])), n = at.length;
  if (!n) return sounds;
  let main = 0;
  const from = (end: number) => Math.max(0, n - end);
  if (n === 1) main = 0;
  else if (/(ee|eer|ese|ette|ique|esque|oon|aire)s?$/.test(word)) main = n - 1;
  else if (/(tion|sion|cian|cious|tious|cial|tial|ic|ics|gion|cient)s?$/.test(word)) main = from(2);
  else if (/(ity|ety|ical|ically|ify|logy|graphy|nomy|cracy|ular|ual|ious|eous|ian|ial|ium|ia|io|ient|ience|itive|inal|imal|ulous)s?$/.test(word)) main = from(/(ically|ient|ience|ial|ian|ious|eous|ia|io|ium)s?$/.test(word) ? 3 : 3);
  else if (n > 2 && /(ate|ize|ise|ary|ory|ude|ute|acy|ony)[sd]?$/.test(word)) main = from(/(ary|ory|ony)$/.test(word) ? 4 : 3);
  else if (n === 2) main = WEAK.test(word) && !/(age|ice|ish|ing|en|er|le|et|ness|and|ard|ic|y|ow|ix|us|is|el|id|on|ot|an|ator)$/.test(word) || /^(de|re|be|se|pre|pro|com|con|im|ap|sup|al|o|ex|sur|as|en|dis)[a-z]*(er|or|y)$/.test(word) && /(ny|ly|oy|ay|ow|[uo]r[mts]?er|[iuao][a-z]er)$/.test(word) || /(ade|ade|[iu]ne|een|ain|oo|ect|ept|ose|eem|eal)$/.test(word) && !/^(pro|ob|sub|as|eng|imag)/.test(word) ? 1 : 0;
  else { // three or more: a weak beginning passes it on; then the last but one when it is heavy, else the one before
    const last = at[n - 2], after = sounds.slice(last + 1, at[n - 1]), heavy = after.length > 1 && !/^.[rl]$/.test(after) || "ieoYWOu".includes(sounds[last]);
    if (n === 3) main = WEAK.test(word) && !/(ate|ite|ure|ary|ory|ness|ly)$/.test(word) || /[aou]$/.test(word) || heavy && /(al|ent|ant|ence|ance|ive|er|or|um|us|is|ment)$/.test(word) ? 1 : 0;
    else main = /[aou]$/.test(word) ? n - 2 : heavy && /(al|ent|ant|ence|ance|ive|er|or|um|us|is)$/.test(word) ? n - 2 : n - 3;
  }
  let out = "", k = 0;
  for (const p of sounds) {
    if (!isVowel(p)) { out += p; continue; }
    const far = Math.abs(k - main);
    if (k === main) out += `'${p}`;
    else if (far >= 2 && k < main && !"@iI".includes(p)) out += `,${p}`;
    else out += weak(p, k, n, main);
    k++;
  }
  return out;
}
// A vowel without stress gets short and dull, except the long ones and a clear i or o at the end.
const weak = (p: string, k: number, n: number, main: number) => {
  if ("iuYWOoR".includes(p)) return p;
  if (p === "I" || (p === "E" && k < main)) return "I";
  if (p === "e") return k === n - 1 ? ",e" : "@";
  return "@";
};

export const bySpelling = (word: string) => stressed(word, plain(word));
