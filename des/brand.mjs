import * as pe from 'pe-library';import * as re from 'resedit';import fs from 'node:fs'
const exe=pe.NtExecutable.from(fs.readFileSync('win/electron.exe'),{ignoreCert:true}),res=pe.NtExecutableResource.from(exe)
const ico=re.Data.IconFile.from(fs.readFileSync('des/orbit.ico'))
for(const g of re.Resource.IconGroupEntry.fromEntries(res.entries))re.Resource.IconGroupEntry.replaceIconsForResource(res.entries,g.id,g.lang,ico.icons.map(i=>i.data))
const v=re.Resource.VersionInfo.fromEntries(res.entries)[0]
v.setFileVersion(2,2,0,0,1033);v.setProductVersion(2,2,0,0,1033)
v.setStringValues({lang:1033,codepage:1200},{FileDescription:'Порядок',ProductName:'Порядок',InternalName:'Poryadok',OriginalFilename:'Poryadok.exe',CompanyName:'',LegalCopyright:'Electron and Chromium licenses included'})
v.outputToResourceEntries(res.entries);res.outputResource(exe);fs.writeFileSync('win/Poryadok.exe',Buffer.from(exe.generate()))
