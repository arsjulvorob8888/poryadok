import {useSyncExternalStore} from 'react'
const listen=f=>{window.addEventListener('hashchange',f);return ()=>window.removeEventListener('hashchange',f)}
export function useRouterState({select}){
 const [pathname,q]=useSyncExternalStore(listen,()=>location.hash.slice(1)||'/zamysel').split('?')
 return select({location:{pathname,search:Object.fromEntries(new URLSearchParams(q))}})
}
export const Link=({to,search,children,...rest})=><a {...rest} href={'#'+to+(search?'?'+new URLSearchParams(search):'')}>{children}</a>
