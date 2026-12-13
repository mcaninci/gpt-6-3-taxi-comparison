import {readFileSync,writeFileSync} from 'node:fs'
const html=readFileSync('dist/index.html','utf8')
const packed=html.replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/,(_,src)=>'<script type="module">'+readFileSync('dist'+src,'utf8').replaceAll('</script>', '<\\/script>')+'</script>')
if(packed===html)throw Error('Bundle missing')
writeFileSync('Bogaz-Taksi.html',packed)
