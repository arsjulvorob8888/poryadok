// Read only the main Word XML. No macros, external links or embedded objects.
async function documentXML(file:File){
 if(file.size>24*1024*1024)throw Error('Слишком большой файл')
 const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer)
 const u=(i:number)=>view.getUint16(i,true),n=(i:number)=>view.getUint32(i,true)
 const decode=(a:Uint8Array)=>new TextDecoder().decode(a)
 let end=bytes.length-22
 while(end>=Math.max(0,bytes.length-65557)&&n(end)!==0x06054b50)end--
 if(end<0||n(end)!==0x06054b50)throw Error()
 for(let i=0,p=n(end+16);i<u(end+10)&&i<4096;i++){
  if(n(p)!==0x02014b50)break
  if(decode(bytes.subarray(p+46,p+46+u(p+28)))==='word/document.xml'){
   const q=n(p+42),start=q+30+u(q+26)+u(q+28)
   if(n(q)!==0x04034b50||n(p+24)>3000000||start+n(p+20)>bytes.length)throw Error()
   const packed=bytes.slice(start,start+n(p+20))
   if(u(p+10)===0&&packed.length===n(p+24))return decode(packed)
   if(u(p+10)!==8)throw Error()
   const reader=new Blob([packed]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
   const out=new Uint8Array(n(p+24));let offset=0
   for(;;){const {done,value}=await reader.read();if(done)break
    if(offset+value.length>out.length){await reader.cancel();throw Error()}
    out.set(value,offset);offset+=value.length}
   if(offset!==out.length)throw Error()
   return decode(out)
  }
  p+=46+u(p+28)+u(p+30)+u(p+32)
 }
 throw Error()
}
export const chapters=['Начало','Иерархия целей','Приоритеты','Связь приложений','План на полгода','Пять лет','Время и работа','Итоги недели']
export const ranges=[0,14,20,28,38,44,56,68,83]
export const tables=[18,23,33,41,48,59,77]
export type Book={cells:string[][][],uid:string}
export function valid(b:Book){
 return !!b&&typeof b.uid==='string'&&Array.isArray(b.cells)&&b.cells.length===83&&
 b.cells.every((rows,i)=>Array.isArray(rows)&&rows.length>0&&rows.length<100&&
 rows.every(row=>Array.isArray(row)&&row.length===(i===16?10:[41,59].includes(i)?3:tables.includes(i)?2:1)&&row.every(x=>typeof x==='string')))
}
export async function parse(file:File){
 const xml=await documentXML(file)
 if(/<!DOCTYPE/i.test(xml))throw Error()
 const doc=new DOMParser().parseFromString(xml,'application/xml')
 const child=(el:Element,name:string)=>Array.from(el.children).filter(x=>x.localName===name)
 const text=(el:Element)=>Array.from(el.getElementsByTagNameNS('*','t')).map(x=>x.textContent).join('').trim()
 const body=doc.getElementsByTagNameNS('*','body')[0]
 const cells=Array.from(body.children).filter(x=>['p','tbl'].includes(x.localName)).map(x=>x.localName==='p'?[[text(x)]]:child(x,'tr').map(r=>child(r,'tc').map(text)))
 if(cells.length!==83||cells[0][0][0].toUpperCase()!=='ЗАМЫСЕЛ'||cells[16][0][0])throw Error()
 cells[16]=[['Здоровье и энергия','Финансовая независимость','Дисциплина и управление временем','Личная свобода','Развитие собственного интеллекта','Освоение современных технологий','Создание интеллектуальных систем','Воспитание и развитие детей','Развитие интеллекта других людей','Вклад в эволюцию разума']]
 const book={cells,uid:crypto.randomUUID()}
 if(!valid(book)||cells[41].length!==10)throw Error()
 return book
}
