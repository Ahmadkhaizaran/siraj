/**
 * Reads a student list in the browser: an Excel file (.xlsx), a CSV file, or rows
 * pasted straight from Excel. No library and nothing is uploaded: the file is read
 * on the device and each student is then added through the normal students API.
 */
export type Cell=string;
export type Table=Cell[][];

const u16=(b:Uint8Array,o:number)=>b[o]|(b[o+1]<<8);
const u32=(b:Uint8Array,o:number)=>(b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;

async function inflate(data:Uint8Array):Promise<Uint8Array>{
 if(typeof DecompressionStream==='undefined')throw Error('هالمتصفّح ما بيقرا ملفات Excel. احفظ الملف بصيغة CSV أو انسخ الجدول والصقه.');
 const stream=new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat));
 return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** The files inside a .xlsx (a zip). Only the entries asked for are unpacked. */
async function unzip(buf:ArrayBuffer,wanted:(name:string)=>boolean):Promise<Record<string,string>>{
 const b=new Uint8Array(buf);let end=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-66000);i--)if(u32(b,i)===0x06054b50){end=i;break}
 if(end<0)throw Error('الملف مش ملف Excel صالح (xlsx)');
 const count=u16(b,end+10);let p=u32(b,end+16);const out:Record<string,string>={};const dec=new TextDecoder('utf-8');
 for(let n=0;n<count;n++){
  if(u32(b,p)!==0x02014b50)throw Error('الملف تالف');
  const method=u16(b,p+10),size=u32(b,p+20),nameLen=u16(b,p+28),extraLen=u16(b,p+30),commentLen=u16(b,p+32),local=u32(b,p+42);
  const name=dec.decode(b.subarray(p+46,p+46+nameLen));p+=46+nameLen+extraLen+commentLen;
  if(!wanted(name))continue;
  if(u32(b,local)!==0x04034b50)throw Error('الملف تالف');
  const start=local+30+u16(b,local+26)+u16(b,local+28),raw=b.subarray(start,start+size);
  if(size>20_000_000)throw Error('الملف كبير كتير');
  out[name]=dec.decode(method===0?raw:method===8?await inflate(raw):(()=>{throw Error('صيغة ضغط غير مدعومة')})());
 }
 return out;
}

const colIndex=(ref:string)=>{const m=/^[A-Z]+/.exec(ref)?.[0]||'A';let n=0;for(const c of m)n=n*26+c.charCodeAt(0)-64;return n-1};

export async function readXlsx(buf:ArrayBuffer):Promise<Table>{
 const files=await unzip(buf,n=>n==='xl/workbook.xml'||n==='xl/_rels/workbook.xml.rels'||n==='xl/sharedStrings.xml'||/^xl\/worksheets\/sheet\d+\.xml$/.test(n));
 const xml=(s:string)=>new DOMParser().parseFromString(s,'application/xml');
 let sheet='xl/worksheets/sheet1.xml';
 try{
  const wb=xml(files['xl/workbook.xml']),first=wb.getElementsByTagName('sheet')[0];
  const rid=first?.getAttribute('r:id')||first?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');
  const rel=[...xml(files['xl/_rels/workbook.xml.rels']).getElementsByTagName('Relationship')].find(r=>r.getAttribute('Id')===rid);
  const target=rel?.getAttribute('Target');if(target){const t=target.replace(/^\/?(xl\/)?/,'xl/');if(files[t])sheet=t}
 }catch{}
 if(!files[sheet]){const any=Object.keys(files).find(k=>k.startsWith('xl/worksheets/'));if(!any)throw Error('ما لقينا ورقة بالملف');sheet=any}
 const shared=files['xl/sharedStrings.xml']?[...xml(files['xl/sharedStrings.xml']).getElementsByTagName('si')].map(si=>[...si.getElementsByTagName('t')].map(t=>t.textContent||'').join('')):[];
 const table:Table=[];
 for(const row of [...xml(files[sheet]).getElementsByTagName('row')]){
  const cells:Cell[]=[];
  for(const c of [...row.getElementsByTagName('c')]){
   const type=c.getAttribute('t'),v=c.getElementsByTagName('v')[0]?.textContent??'';
   const value=type==='s'?shared[Number(v)]??'':type==='inlineStr'?[...c.getElementsByTagName('t')].map(t=>t.textContent||'').join(''):v;
   cells[colIndex(c.getAttribute('r')||'')]=value;
  }
  table.push(Array.from(cells,x=>(x??'').trim()));
  if(table.length>2000)break;
 }
 return table;
}

/** CSV or pasted text. Picks the separator the text uses most: tab, comma or semicolon. */
export function readDelimited(text:string):Table{
 text=text.replace(/^\ufeff/,'');
 const firstLine=text.split(/\r?\n/,1)[0]||'';
 const sep=['\t',',',';'].map(s=>[s,firstLine.split(s).length] as const).sort((a,b)=>b[1]-a[1])[0][0];
 const rows:Table=[];let row:Cell[]=[],cell='',quoted=false;
 for(let i=0;i<text.length;i++){
  const ch=text[i];
  if(quoted){if(ch==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=ch;continue}
  if(ch==='"'&&cell==='')quoted=true;
  else if(ch===sep){row.push(cell.trim());cell=''}
  else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell.trim());rows.push(row);row=[];cell='';if(rows.length>2000)break}
  else cell+=ch;
 }
 if(cell||row.length){row.push(cell.trim());rows.push(row)}
 return rows.filter(r=>r.some(c=>c));
}

export async function readFile(file:File):Promise<Table>{
 if(file.size>10*1024*1024)throw Error('الملف أكبر من ١٠ ميغابايت');
 const name=file.name.toLowerCase();
 if(name.endsWith('.xls'))throw Error('هالصيغة القديمة (xls) ما بتنقرا. افتحه بـ Excel واحفظه xlsx أو CSV.');
 if(name.endsWith('.xlsx'))return (await readXlsx(await file.arrayBuffer())).filter(r=>r.some(c=>c));
 const buf=await file.arrayBuffer();let text=new TextDecoder('utf-8').decode(buf);
 if(text.includes('\ufffd')){try{text=new TextDecoder('windows-1256').decode(buf)}catch{}}
 return readDelimited(text);
}

/** Column headings Siraj understands, Arabic or English, in any order. */
export const COLUMNS={
 name:['اسم الطالب','اسم الطالبة','الاسم','الاسم بالعربي','الاسم الكامل','name','arabic name','student name'],
 english_name:['الاسم بالإنجليزي','الاسم بالانجليزي','الاسم بالانكليزي','الاسم بالإنكليزي','الاسم الإنجليزي','english name','english','name in english'],
 age:['العمر','السن','age'],
 contact:['رقم التواصل','رقم الهاتف','الهاتف','الموبايل','رقم الأهل','phone','mobile','contact'],
 nationality:['الجنسية','nationality'],
 circle:['الحلقة','اسم الحلقة','circle','halaqa'],
 quran_level:['مستوى القرآن','مستوى الحفظ','المحفوظ','quran level','level'],
 joined_on:['تاريخ الانضمام','تاريخ التسجيل','joined','joined on','join date'],
 notes:['ملاحظات','الملاحظات','notes'],
} as const;
export type Field=keyof typeof COLUMNS;
const norm=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\u064B-\u065F\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/[^\p{L}\p{N}]+/gu,' ').trim();

/** Finds the heading row (within the first 5 rows) and which column holds each field. */
export function findColumns(table:Table):{header:number;columns:Partial<Record<Field,number>>}{
 let best={header:-1,columns:{} as Partial<Record<Field,number>>,score:0};
 for(let r=0;r<Math.min(5,table.length);r++){
  const columns:Partial<Record<Field,number>>={};
  table[r].forEach((h,i)=>{const k=norm(h);for(const [field,names] of Object.entries(COLUMNS) as [Field,readonly string[]][])if(columns[field]===undefined&&names.some(n=>norm(n)===k))columns[field]=i});
  const score=Object.keys(columns).length;if(score>best.score)best={header:r,columns,score};
 }
 return {header:best.header,columns:best.columns};
}

const DIGITS:Record<string,string>={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9','۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
export const westernDigits=(s:string)=>s.replace(/[٠-٩۰-۹]/g,d=>DIGITS[d]);

/** A date written as 2026-09-01, 1/9/2026 (day first), or an Excel date number. */
export function readDate(v:string):string|null{
 const s=westernDigits(v.trim());if(!s)return null;
 if(/^\d{5}(\.\d+)?$/.test(s)){const d=new Date(Math.round((Number(s)-25569)*86400000));return isNaN(+d)?null:d.toISOString().slice(0,10)}
 let m=/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(s);if(m)return valid(+m[1],+m[2],+m[3]);
 m=/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(s);if(m)return valid(+m[3],+m[2],+m[1]);
 return null;
 function valid(y:number,mo:number,d:number){const iso=`${y}-${String(mo).padStart(2,'0')}-${String(d).padStart(2,'0')}`;return new Date(iso+'T00:00:00Z').toISOString().slice(0,10)===iso?iso:null}
}

/** A downloadable empty template that opens in Excel with Arabic headings. */
export function templateCsv(_circles:string[]=[]){
 const head=['اسم الطالب','الاسم بالإنجليزي','العمر','رقم التواصل','الجنسية','الحلقة','مستوى القرآن','تاريخ الانضمام','ملاحظات'];
 const q=(v:string)=>'"'+v.replace(/"/g,'""')+'"';
 return '\ufeff'+[head].map(r=>r.map(q).join(',')).join('\r\n')+'\r\n';
}
